/*
  場面1〜4をつなぐ「一本の糸」を、スクロールの位置に合わせて描く。
  糸の形の計算は thread.ts、文章と置き場所は各セクションの部品にある。

  しくみ：
  ・measure() で、文字や絵の位置をはかって糸の通り道を決める（読み込み時・幅が変わったとき）
  ・render() で、いまのスクロール位置の絵を描く
  絵はスクロール位置だけで決まる。上に戻しても、途中で読み込み直しても、同じ場所なら同じ絵になる。
*/
import { clamp, lerp, n, onRing, ringPath, seg, smooth, yarnPath, type Knot, type Point } from './thread';

/* data-thread="名前" をつけた要素を探す */
const find = <T extends Element = HTMLElement>(name: string) =>
  document.querySelector<T>(`[data-thread="${name}"]`);

export function startThread() {
  const fv = find('fv');
  const fvHeading = document.getElementById('first-view-heading');
  const illust = document.querySelector<SVGSVGElement>('.untangle');
  const film = find('film');
  const stage = find('stage');
  const before = find('before');
  const after = find('after');
  const system = find('system');
  const systemHeading = document.getElementById('system-heading');
  const hub = find('hub');
  const threadFv = find<SVGPathElement>('thread-fv');
  const yarn = find<SVGPathElement>('yarn');
  const lead = find<SVGPathElement>('lead');
  const ring = find<SVGPathElement>('ring');
  const disc = find<SVGPathElement>('disc');
  /* 1つでも欠けていたら何もしない。文章はそのまま読める */
  if (!fv || !fvHeading || !illust || !film || !stage || !before || !after || !system) return;
  if (!systemHeading || !hub || !threadFv || !yarn || !lead || !ring || !disc) return;

  /* 動きを減らす設定。描き終わった静止画を見せる */
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const heads = [before, after].map((el) => el.querySelector<HTMLElement>('.film-head')!);
  const words = [before, after].map((el) => [...el.querySelectorAll<HTMLElement>('dd')]);
  const rows = before.querySelector<HTMLElement>('dl')!;

  /* 画面を留める見せ方かどうか。条件は CSS の @media だけに書き、ここでは結果を読む */
  const isPinned = () => getComputedStyle(stage).position === 'sticky';

  /* 線を端から k（0〜1）のところまで見せる（SVG 側の pathLength="1" と組で使う） */
  const draw = (el: SVGPathElement, k: number) => {
    el.style.strokeDashoffset = String(1 - k);
    el.style.opacity = k > 0.001 ? '1' : '0'; // 0 のときに、線の丸い端が点になって残るのを防ぐ
  };

  /*
    「高さ y まで見せるには、線の何割を描けばよいか」を調べる表を作る。
    lastFrom を渡すと、そこから先は高さではなく線の長さに合わせて進める
    （横に長く進むところで、糸が一気に飛び出すのを防ぐ）
  */
  const reveal = (el: SVGPathElement, lastFrom?: { length: number; y: number }) => {
    const total = el.getTotalLength();
    const endY = el.getPointAtLength(total).y;
    const table: number[] = [];
    let low = -Infinity;
    for (let i = 0; i <= 160; i++) {
      const at = (total * i) / 160;
      const y =
        lastFrom && at > lastFrom.length
          ? lerp(lastFrom.y, endY, (at - lastFrom.length) / (total - lastFrom.length))
          : el.getPointAtLength(at).y;
      table.push((low = Math.max(low, y)));
    }
    return (y: number) => {
      const i = table.findIndex((v) => v > y);
      if (i < 0) return 1;
      return i === 0 ? 0 : (i - 1 + seg(y, table[i - 1], table[i])) / 160;
    };
  };

  /* 文字が実際に始まる左端と、終わる右端。箱の幅ではなく、文字そのものをはかる */
  const textEdge = (el: Element) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const rects = [...range.getClientRects()];
    return { left: Math.min(...rects.map((r) => r.left)), right: Math.max(...rects.map((r) => r.right)) };
  };

  /* ===== 位置をはかる ===== */
  const measure = () => {
    const W = document.documentElement.clientWidth;
    const V = innerHeight;
    const pinned = isPinned();
    const wide = W >= 1280; // ほかのセクションが、デスクトップの並べ方になる幅

    const stageBox = stage.getBoundingClientRect();
    const filmBox = film.getBoundingClientRect();
    const fvBox = fv.getBoundingClientRect();
    const systemBox = system.getBoundingClientRect();
    const art = illust.getBoundingClientRect();
    const hubBox = hub.getBoundingClientRect();
    const rowsBox = rows.getBoundingClientRect();

    /* 画面を留めないときは、文字の右の余白を通る。とても広い画面でも、文字から離れすぎないようにする */
    const margin = Math.min(W - 12, rowsBox.right + 40);

    /* 場面2での通り道：見出しと3語の間 */
    const headRight = Math.max(...heads.map((el) => textEdge(el.querySelector('h2')!).right));
    const x2 = pinned ? (headRight + rowsBox.left) / 2 : margin;

    /*
      場面1で糸が下りる位置。
      1280px 以上：絵と縦書きの見出しの間
      960〜1279px：1列に並ぶので、文章（幅 560px まで）の右、絵の右端のあたり
      960px 未満：右の余白
    */
    const x1 =
      W < 960 ? W - 12 : wide ? (art.right + fvHeading.getBoundingClientRect().left) / 2 : Math.min(art.right, W - 12);

    /* よれの中心と大きさ。文字に触れない幅におさめる */
    const knot: Knot = pinned
      ? {
          x: x2,
          y: (rowsBox.top + rowsBox.bottom) / 2 - stageBox.top - 10,
          half: 170,
          size: Math.min(82, (rowsBox.left - headRight) * 0.33),
        }
      : {
          x: W / 2,
          y: (rowsBox.bottom + heads[1].getBoundingClientRect().top) / 2 - stageBox.top,
          half: 130,
          size: 56,
        };

    /*
      場面1の糸：三角の右下の角（絵の座標で 549, 278）から出て、下の余白で場面2の通り道へ移る。
      30 と 600×360 は、絵の viewBox の値
    */
    const sx = art.left + (549 / 600) * art.width;
    const sy = art.top - fvBox.top + ((278 - 30) / 360) * art.height;
    const H = fvBox.height;
    const y1 = Math.max(sy + 90, H - parseFloat(getComputedStyle(fv).paddingBottom));
    threadFv.setAttribute(
      'd',
      `M${n(sx)} ${n(sy)}C${n(lerp(sx, x1, 0.7))} ${n(sy + 6)} ${n(x1)} ${n(sy + (y1 - sy) * 0.25)} ${n(x1)} ${n(y1)}` +
        `C${n(x1)} ${n(lerp(y1, H, 0.62))} ${n(x2)} ${n(lerp(y1, H, 0.38))} ${n(x2)} ${n(H)}`,
    );

    /* 場面4の入口：見出しをよけて下り、丸の縁に沿って入る */
    const headingBox = systemHeading.parentElement!.getBoundingClientRect(); // ラベルも含めた見出しの箱
    const edge = textEdge(systemHeading);
    const center: Point = [hubBox.left + hubBox.width / 2, hubBox.top + hubBox.height / 2 - systemBox.top];
    /* 丸の大きさ。1280px 以上は半径 120px（図の点線の端まで、中心から約 148px） */
    const radius = hubBox.width * (wide ? 0.4 : 0.42);
    const fromLeft = x2 < center[0]; // 糸が見出しの左と右のどちらを通るか
    const x3 = fromLeft ? Math.min(x2, edge.left - 48) : wide ? Math.min(x2, edge.right + 48) : x2;
    const headTop = headingBox.top - systemBox.top;
    const headBottom = headingBox.bottom - systemBox.top;
    /*
      丸への入り方。
      1280px 以上：左右に点線と「ルール」などの文字があるので、見出しと図の間を通って上から入る
      1280px 未満：点線がなく、4つの項目は丸の下に並ぶので、横から入る
    */
    const angle = wide ? -Math.PI / 2 : fromLeft ? Math.PI : 0;
    const dir = wide === fromLeft ? 1 : -1; // 糸が来た向きのまま、角を作らずに回りはじめる
    const p = onRing(center, radius, angle);
    const down =
      `M${n(x2)} 0C${n(x2)} ${n(headTop * 0.55)} ${n(x3)} ${n(headTop * 0.45)} ${n(x3)} ${n(headTop)}` +
      `L${n(x3)} ${n(headBottom)}`;
    /* 0.2 と 0.7 は、図の点線から約 30px 離れる曲がり方。大きくすると点線に近づく */
    const into = wide
      ? `C${n(x3)} ${n(lerp(headBottom, p[1], 0.2))} ${n(lerp(x3, p[0], 0.7))} ${n(p[1])} ${n(p[0])} ${n(p[1])}`
      : `C${n(x3)} ${n(lerp(headBottom, center[1], 0.6))} ${n(p[0])} ${n(lerp(headBottom, center[1], 0.45))} ${n(p[0])} ${n(p[1])}`;
    lead.setAttribute('d', down);
    const downLength = lead.getTotalLength();
    lead.setAttribute('d', down + into);
    const circle = ringPath(center, radius, angle, dir);
    ring.setAttribute('d', circle);
    disc.setAttribute('d', circle);

    return {
      V,
      pinned,
      x2,
      knot,
      stageH: stageBox.height,
      filmH: filmBox.height,
      fvH: H,
      ringY: p[1],
      reachFv: reveal(threadFv),
      reachLead: reveal(lead, { length: downLength, y: headBottom }),
    };
  };
  let place: ReturnType<typeof measure>;

  /* 文の入れ替え。前の文が消えてから次の文が出るので、2つの文は重ならない */
  const swap = (from: HTMLElement, to: HTMLElement, k: number) => {
    const out = smooth(seg(k, 0, 0.45));
    const come = smooth(seg(k, 0.55, 1));
    from.style.opacity = String(1 - out);
    from.style.transform = `translateY(${n(-6 * out)}px)`;
    to.style.opacity = String(come);
    to.style.transform = `translateY(${n(8 * (1 - come))}px)`;
  };

  /*
    絵が終わったあと、糸が自分で伸びる進み具合。
    grown：場面1の糸（0〜1）
    allowed：場面2より下で、描いてよい高さ（px）。絵が終わる前に速くスクロールされても、
             場面1の糸を飛ばして下の糸だけが出ることがないように、上から順に許していく
  */
  let grown = still ? 1 : 0;
  let allowed = still ? Infinity : 0;

  /* ===== スクロールの位置 s（場面2の上端が、画面の上端に着いてからの px）を、絵にする ===== */
  const render = (s: number, sway: number) => {
    const { V, pinned, x2, knot, stageH, filmH, fvH, ringY, reachFv, reachLead } = place;
    /* 糸の先端は、いつも画面の上から8割のところ。場面2の上端からの高さで表す */
    const tip = still ? Infinity : Math.min(s + V * 0.8, allowed);

    /* 場面1の糸は、画面の下端まで */
    draw(threadFv, still ? 1 : grown * reachFv(V + s + fvH));

    /*
      ほどける進み具合。
      画面を留めるときは留めている間に、留めないときは、よれが画面を通る間に進む。
      留めないとき（スマホ）は、よれの中心が画面の上から 60% に来たら始まり、5% で終わる。
      試作の「20% で終わる」は実機で速く感じたので、約1.4倍の長さに伸ばした（2026-12-30）
      ※要確認: ほどける速さは、本物の画面で見て微調整する
    */
    const k = still ? 0 : pinned ? seg(s, V * 0.1, V * 1.05) : seg(s, knot.y - V * 0.6, knot.y - V * 0.05);
    /* よれを描き終わったあとの糸は、箱の下端まで伸びる（画面を留めるときは、箱が画面と一緒に止まっている） */
    yarn.setAttribute('d', yarnPath({ progress: k, tip, sway, x: x2, height: stageH, knot }));

    /* 最後に、糸だけが浅縹に染まる。色は tokens.css の変数を混ぜて作る */
    const dye = smooth(seg(k, 0.7, 1)) * 100;
    const color = `color-mix(in srgb, var(--color-accent) ${n(dye)}%, var(--color-text))`;
    for (const el of [yarn, lead, ring]) el.style.stroke = color;

    if (pinned) {
      swap(heads[0], heads[1], seg(k, 0.06, 0.28));
      words[0].forEach((el, i) => swap(el, words[1][i], seg(k, 0.22 + i * 0.2, 0.46 + i * 0.2)));
    }

    /* 場面4の入口：糸が下りて丸を描き、描き終わりに色がつく */
    const y = tip - filmH;
    draw(lead, reachLead(y));
    const turn = seg(y, ringY, ringY + V * 0.32);
    draw(ring, turn);
    disc.style.opacity = String(smooth(seg(turn, 0.75, 1)));
  };

  /* ===== 動かす ===== */
  const scrollPosition = () => -film.getBoundingClientRect().top;
  let current: number | null = null; // 絵にしている位置。実際の位置を少し遅れて追いかける
  let previous = 0;
  let speed = 0;
  let sway = 0;
  let running = false;
  let released = false; // 絵が終わったか
  let time = 0;

  const tick = (now: number) => {
    const s = scrollPosition();
    if (current === null) {
      current = s;
      previous = s;
    }
    /* 前のコマから何コマぶん進んだか（60コマ／秒が基準）。120コマの画面でも同じ速さにする */
    const f = clamp(time ? (now - time) / (1000 / 60) : 1, 0.25, 3);
    time = now;

    if (released) {
      grown = Math.min(1, grown + f / 90); // 1.5秒で画面の下まで
      if (grown === 1 && allowed !== Infinity) {
        allowed += f * 45;
        if (allowed > s + place.V) allowed = Infinity; // 追いついたら、あとはスクロールに合わせる
      }
    }

    current += (s - current) * (1 - 0.78 ** f); // 少しだけ遅れて追いかけ、手触りをやわらかくする
    speed += (clamp(((s - previous) / f) * 0.5, -16, 16) - sway) * 0.16 * f; // スクロールの勢いで糸をはじく
    speed *= 0.82 ** f;
    sway += speed * f; // 揺れはだんだん収まる
    previous = s;
    if (Math.abs(s - current) < 0.3) current = s;
    render(current, still ? 0 : sway);

    const growing = released && (grown < 1 || allowed !== Infinity);
    if (growing || current !== s || Math.abs(sway) > 0.05 || Math.abs(speed) > 0.05) requestAnimationFrame(tick);
    else running = false; // 止まったら計算をやめて、電池を使わない
  };
  const wake = () => {
    if (running) return;
    running = true;
    time = 0;
    requestAnimationFrame(tick);
  };

  const relayout = () => {
    /* 位置をはかる前に、入れ替えの途中の見え方を消して、CSS の状態に戻す */
    for (const el of [...heads, ...words.flat()]) {
      el.style.opacity = '';
      el.style.transform = '';
    }
    place = measure();
    current = scrollPosition();
    previous = current;
    render(current, 0);
    wake();
  };

  /*
    絵の終わりの合図（UntangleIllust.astro が出す）を受けて、糸を伸ばす。
    絵がもう画面の上に通り過ぎているとき（途中で読み込み直したときなど）は、伸びる動きを省く
  */
  const release = () => {
    if (released) return;
    released = true;
    if (illust.getBoundingClientRect().bottom < 0) {
      grown = 1;
      allowed = Infinity;
    }
    wake();
  };

  relayout();
  document.documentElement.dataset.threadReady = ''; // 図の仮の丸を隠す合図（System.astro）
  if (illust.dataset.done !== undefined) release();
  else illust.addEventListener('untangle:done', release, { once: true });

  addEventListener('scroll', wake, { passive: true });
  let lastWidth = innerWidth;
  let lastHeight = innerHeight;
  addEventListener('resize', () => {
    /* スマホのアドレスバーの出入りだけなら、はかり直さない（糸が跳ねるのを防ぐ） */
    const barOnly = innerWidth === lastWidth && Math.abs(innerHeight - lastHeight) < 140;
    if (barOnly && !place.pinned && !isPinned()) return;
    lastWidth = innerWidth;
    lastHeight = innerHeight;
    relayout();
  });
  document.fonts.ready.then(relayout); // 書体が届くと文字の幅が変わるので、はかり直す
}
