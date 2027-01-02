/*
  場面1〜4の糸と、場面2〜4の紙を、スクロールの位置に合わせて動かす。
  位置の計算は paper-layout.ts、文章と置き場所は sections/PaperFilm.astro にある。

  しくみ：
  ・measure() で、画面の大きさと絵の位置をはかる（読み込み時・幅が変わったとき）
  ・render() で、いまのスクロール位置の絵を描く
  絵はスクロール位置だけで決まる。上に戻しても、途中で読み込み直しても、同じ場所なら同じ絵になる。

  ※作りかけ: スマホの紙と、「動きを減らす」設定の静止画は、次の区切りで足す
*/
import { NOTES, PAPERS, YARN_IN, YARN_OUT, YARN_SHAPES, cut, noteState, paperState, toPath, yarnPoints, type PaperState } from './paper-layout';
import { clamp, lerp, n, seg, smooth, type Point } from './thread';

/* data-thread="名前" をつけた要素を探す */
const find = <T extends Element = HTMLElement>(name: string) =>
  document.querySelector<T>(`[data-thread="${name}"]`);

const POINTS = 420; // 糸1本を、いくつの点で描くか

/* 線の上に、等しい間隔で点を打つ */
function sample(d: string): Point[] {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  const length = path.getTotalLength();
  return Array.from({ length: POINTS }, (_, i) => {
    const p = path.getPointAtLength((length * i) / (POINTS - 1));
    return [p.x, p.y];
  });
}

export function startPapers() {
  const fv = find('fv');
  const fvHeading = document.getElementById('first-view-heading');
  const illust = document.querySelector<SVGSVGElement>('.untangle');
  const film = find('film');
  const stage = find('stage');
  const canvas = find('canvas');
  const cards = find('cards');
  const problems = find('problems');
  const changes = find('changes');
  const tools = find('tools');
  const threadFv = find<SVGPathElement>('thread-fv');
  const yarn = find<SVGPathElement>('yarn');
  const tail = find<SVGPathElement>('tail');
  const tailSpace = find('tail-space');
  /* 1つでも欠けていたら何もしない。文章はそのまま読める */
  if (!fv || !fvHeading || !illust || !film || !stage || !canvas || !cards || !problems || !changes || !tools) return;
  if (!threadFv || !yarn || !tail || !tailSpace) return;

  /* 動きを減らす設定。描き終わった静止画を見せる */
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const papers = [...cards.querySelectorAll<HTMLElement>('[data-paper]')]; // 紙5枚、ふせん2枚の順
  /* 場面ごとの言葉。head：見出し　caps：項目 */
  const wordsOf = (scene: HTMLElement) => ({
    head: scene.querySelector<HTMLElement>('.film-head')!,
    caps: [...scene.querySelectorAll<HTMLElement>('.film-cap')],
  });
  const problemWords = wordsOf(problems);
  const changeWords = wordsOf(changes);
  const toolWords = wordsOf(tools);
  const note = tools.querySelector<HTMLElement>('.film-note')!;
  const allWords = [problemWords, changeWords, toolWords].flatMap(({ head, caps }) => [head, ...caps]).concat(note);
  const shapes = YARN_SHAPES.map(sample);

  /* 画面を留める見せ方かどうか。条件は CSS の @media だけに書き、ここでは結果を読む */
  const isPinned = () => getComputedStyle(stage).position === 'sticky';

  /* 線を端から k（0〜1）のところまで見せる（SVG 側の pathLength="1" と組で使う） */
  const draw = (el: SVGPathElement, k: number) => {
    el.style.strokeDashoffset = String(1 - k);
    el.style.opacity = k > 0.001 ? '1' : '0'; // 0 のときに、線の丸い端が点になって残るのを防ぐ
  };

  /* 「高さ y まで見せるには、線の何割を描けばよいか」を調べる表を作る */
  const reveal = (el: SVGPathElement) => {
    const total = el.getTotalLength();
    const table: number[] = [];
    let low = -Infinity;
    for (let i = 0; i <= 160; i++) table.push((low = Math.max(low, el.getPointAtLength((total * i) / 160).y)));
    return (y: number) => {
      const i = table.findIndex((v) => v > y);
      if (i < 0) return 1;
      return i === 0 ? 0 : (i - 1 + seg(y, table[i - 1], table[i])) / 160;
    };
  };

  /* 文字の出し入れ。読み上げソフトにはいつも伝わるように、visibility ではなく透明度だけを変える */
  const fade = (el: HTMLElement, k: number, distance = 10) => {
    const v = smooth(clamp(k));
    el.style.opacity = String(v);
    el.style.transform = `translateY(${n(distance * (1 - v))}px)`;
  };

  /* ===== 位置をはかる ===== */
  const measure = () => {
    const W = document.documentElement.clientWidth;
    const V = innerHeight;
    const pinned = isPinned();
    const stageBox = stage.getBoundingClientRect();
    const canvasBox = canvas.getBoundingClientRect();
    const fvBox = fv.getBoundingClientRect();
    const art = illust.getBoundingClientRect();

    /* 下絵（1440×900）の座標を、画面の座標に直す。倍率は CSS（--u）が決めた大きさから読む */
    const scale = canvasBox.width / 1440;
    const ox = canvasBox.left - stageBox.left;
    const oy = canvasBox.top - stageBox.top;
    const margin = W - 12; // スマホで糸が通る、右の余白

    /*
      場面1で糸が下りる位置。
      1280px 以上：絵と縦書きの見出しの間
      960〜1279px：1列に並ぶので、文章の右、絵の右端のあたり
      960px 未満：右の余白
    */
    const x1 =
      W < 960
        ? margin
        : W >= 1280
          ? (art.right + fvHeading.getBoundingClientRect().left) / 2
          : Math.min(art.right, margin);
    const x2 = pinned ? ox + YARN_IN * scale : margin;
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

    /* 場面4のあとの糸。余白の4分の3まで下りて止まる */
    const x3 = pinned ? ox + YARN_OUT * scale : margin;
    tail.setAttribute('d', `M${n(x3)} 0L${n(x3)} ${n(tailSpace.offsetHeight * 0.75)}`);

    return {
      V,
      pinned,
      scale,
      ox,
      oy,
      margin,
      stageH: stageBox.height,
      filmH: film.getBoundingClientRect().height,
      fvH: H,
      /* 糸の3つの形を、画面の座標に直しておく */
      yarns: shapes.map((shape) => shape.map(([x, y]): Point => [ox + x * scale, oy + y * scale])),
      reachFv: reveal(threadFv),
      reachTail: reveal(tail),
    };
  };
  let place: ReturnType<typeof measure>;

  /* 紙を1枚、計算した位置に置く。値は下絵の座標なので、画面の倍率をかける */
  const putPaper = (card: HTMLElement, state: PaperState) => {
    const { scale } = place;
    const faces = [...card.children] as HTMLElement[];
    const front = Math.min(faces.length - 1, Math.round(state.turn)); // いま見えている面
    faces.forEach((face, i) => (face.hidden = i !== front));
    const flip = (state.turn - Math.round(state.turn)) * 180; // 横向きに回す角度
    card.style.transform =
      `translate(${n(state.x * scale)}px,${n(state.y * scale)}px) rotate(${state.tilt.toFixed(2)}deg) scale(${(state.scale * scale).toFixed(4)})` +
      (Math.abs(flip) > 0.2 ? ` perspective(1400px) rotateY(${n(flip)}deg)` : '');
    card.style.zIndex = String(state.z);
    card.style.opacity = String(state.opacity);
    card.style.visibility = state.opacity < 0.01 ? 'hidden' : '';
  };

  /*
    絵が終わったあと、糸が自分で伸びる進み具合。
    grown：場面1の糸（0〜1）
    allowed：場面2より下で、描いてよい高さ（px）。絵が終わる前に速くスクロールされても、
             場面1の糸を飛ばして下の糸だけが出ることがないように、上から順に許していく
  */
  let grown = still ? 1 : 0;
  let allowed = still ? Infinity : 0;

  /* スクロールの勢いで糸がはじかれる揺れ（px）と、その速さ。止まると、だんだん収まる */
  let swing = 0;
  let swingSpeed = 0;

  /* ===== スクロールの位置 s（場面2の上端が、画面の上端に着いてからの px）を、絵にする ===== */
  const render = (s: number) => {
    const { V, pinned, margin, stageH, filmH, fvH, yarns, reachFv, reachTail } = place;
    /* 糸の先端は、いつも画面の上から約8割のところ。場面2の上端からの高さで表す */
    const tip = still ? Infinity : Math.min(s + V * 0.82, allowed);

    draw(threadFv, still ? 1 : grown * reachFv(V + s + fvH)); // 場面1の糸は、画面の下端まで
    draw(tail, reachTail(tip - filmH));
    tail.style.stroke = pinned ? 'var(--color-accent)' : ''; // ※仮: スマホの糸を染めるのは、紙と一緒に作る

    if (!pinned) {
      /* ※仮: スマホは、右の余白をまっすぐ下りるだけ（最後の区切りで、紙と一緒に作る） */
      const end = Math.min(tip, stageH);
      yarn.setAttribute('d', end > 0 ? `M${n(margin)} 0L${n(margin)} ${n(end)}` : '');
      return;
    }

    /* 場面2に入る。すべり込みは、場面2の上端が画面の下から 38% に見えたころに始まる */
    const progress = {
      enter: seg(s, -V * 0.62, V * 0.05),
      tidy: seg(s, V * 0.3, V * 1.4), // 場面2→3。このあと 1.85V まで、読む時間として止まる
      tools: seg(s, V * 1.85, V * 3.1), // 場面3→4。このあと 3.4V で、画面を留めるのが終わる
    };
    const { enter, tidy, tools: shift } = progress;
    PAPERS.forEach((_, i) => putPaper(papers[i], paperState(i, progress)));
    NOTES.forEach((_, i) => putPaper(papers[PAPERS.length + i], noteState(i, progress)));

    /* 糸が張りきるところで、はじいたように震える。スクロールの勢い（swing）でも少し揺れる */
    const snap = seg(tidy, 0.66, 1);
    const pluck = swing * 0.5 + 9 * Math.sin(snap * Math.PI * 4) * (1 - snap);
    /*
      場面2では、画面の上端で場面1の糸につながるように切る。
      引かれ始めたら両端とも画面の外へ出るので、上は切らない。
      場面4の形になりきったら、画面の下端で次の糸につながるように切る（この形の点は下から上へ並ぶので、逆にして切る）
    */
    const points = yarnPoints(yarns, progress, pluck);
    const line =
      tidy === 0
        ? cut(points, 0, Math.min(tip, stageH))
        : shift === 1
          ? cut([...points].reverse(), -Infinity, Math.min(tip, stageH))
          : cut(points, -Infinity, tip);
    yarn.setAttribute('d', toPath(line));
    /* 張るのに合わせて、檳榔子染から浅縹に染まる */
    const dye = smooth(seg(tidy, 0.45, 0.85)) * 100;
    yarn.style.stroke = `color-mix(in srgb, var(--color-accent) ${n(dye)}%, var(--color-text))`;

    /* 言葉は、前の場面の文が消えてから次の文を出す。紙がそろうのに合わせて、左から順に出る */
    fade(problemWords.head, 1 - seg(tidy, 0.02, 0.22), -8);
    problemWords.caps.forEach((el, i) =>
      fade(el, Math.min(seg(enter, 0.45 + i * 0.12, 0.7 + i * 0.12), 1 - seg(tidy, 0.02, 0.18)), 8),
    );
    const leave = 1 - seg(shift, 0, 0.16);
    fade(changeWords.head, Math.min(seg(tidy, 0.5, 0.7), leave));
    changeWords.caps.forEach((el, i) => fade(el, Math.min(seg(tidy, 0.66 + i * 0.1, 0.8 + i * 0.1), leave)));
    fade(toolWords.head, seg(shift, 0.28, 0.5));
    /* 道具の言葉は、その道具が広がり終わるころに出る。数字は出る順番（広がるのは テンプレートが最初） */
    [3, 0, 1, 2].forEach((order, i) => fade(toolWords.caps[i], seg(shift, 0.7 + order * 0.06, 0.84 + order * 0.05)));
    fade(note, seg(shift, 0.92, 1));
  };

  /* ===== 動かす ===== */
  const scrollPosition = () => -film.getBoundingClientRect().top;
  let current = 0; // 絵にしている位置。実際の位置を少し遅れて追いかける
  let running = false;
  let released = false; // 場面1の絵が終わったか
  let time = 0;
  let last = scrollPosition(); // 前のコマの位置。スクロールの勢いを知るため

  const tick = (now: number) => {
    const s = scrollPosition();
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

    current += (s - current) * (1 - 0.8 ** f); // 少しだけ遅れて追いかけ、手触りをやわらかくする
    if (Math.abs(s - current) < 0.3) current = s;

    /* ばねの計算。勢いに引っぱられ、少し行き過ぎてから戻る */
    const pull = place.pinned ? clamp(((s - last) / f) * 0.5, -16, 16) : 0;
    last = s;
    swingSpeed = (swingSpeed + (pull - swing) * 0.16 * f) * 0.82 ** f;
    swing += swingSpeed * f;
    const swinging = Math.abs(swing) > 0.05 || Math.abs(swingSpeed) > 0.05;
    if (!swinging) swing = swingSpeed = 0;
    render(current);

    const growing = released && (grown < 1 || allowed !== Infinity);
    if (growing || swinging || current !== s) requestAnimationFrame(tick);
    else {
      running = false; // 止まったら計算をやめて、電池を使わない
      delete cards.dataset.moving;
    }
  };
  const wake = () => {
    if (running) return;
    running = true;
    time = 0;
    cards.dataset.moving = ''; // 動いている間だけ、紙をなめらかに動かす指定を効かせる（PaperFilm.astro）
    requestAnimationFrame(tick);
  };

  const relayout = () => {
    /* 位置をはかる前に、出し入れの途中の見え方を消して、CSS の状態に戻す */
    for (const el of allWords) {
      el.style.opacity = '';
      el.style.transform = '';
    }
    place = measure();
    yarn.style.stroke = ''; // 画面を留めない見せ方に変わったとき、染まった色を残さない
    current = last = scrollPosition();
    render(current);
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
  film.dataset.ready = ''; // 紙を置き終わった印。それまでは紙を隠しておく（PaperFilm.astro）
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
  document.fonts.ready.then(relayout); // 書体が届くと文字の高さが変わるので、はかり直す
}
