/*
  場面1〜5の糸と、場面2〜5の紙を、スクロールの位置に合わせて動かす。
  位置の計算は paper-layout.ts、文章と置き場所は sections/PaperFilm.astro にある。

  しくみ：
  ・measure() で、画面の大きさと絵の位置をはかる（読み込み時・幅が変わったとき）
  ・render() で、いまのスクロール位置の絵を描く
  絵はスクロール位置だけで決まる。上に戻しても、途中で読み込み直しても、同じ場所なら同じ絵になる。

  見せ方は3つ（film・still・flow）。違いと切り替えの条件は PaperFilm.astro に書いてある
*/
import {
  KEEPS,
  NOTES,
  PAPERS,
  PILE,
  PILE_HEIGHT,
  PILE_WIDTH,
  STACKS,
  YARN_IN,
  YARN_SHAPES,
  cut,
  keepState,
  noteState,
  paperState,
  pileState,
  singleState,
  stackState,
  toPath,
  yarnPoints,
  type PaperState,
  type Progress,
} from './paper-layout';
import { clamp, lerp, n, seg, smooth, type Point } from './thread';

/* data-thread="名前" をつけた要素を探す */
const find = <T extends Element = HTMLElement>(name: string) =>
  document.querySelector<T>(`[data-thread="${name}"]`);

const POINTS = 420; // 糸1本を、いくつの点で描くか

/* 場面4→5へ移り始める位置と、移り終わる位置（画面の高さの何倍か） */
const PLANS_FROM = 3.55;
const PLANS_TO = 4.95;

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
  const pile = find('pile');
  const problems = find('problems');
  const changes = find('changes');
  const tools = find('tools');
  const plans = find('plans');
  const threadFv = find<SVGPathElement>('thread-fv');
  const yarn = find<SVGPathElement>('yarn');
  /* 1つでも欠けていたら何もしない。文章はそのまま読める */
  if (!fv || !fvHeading || !illust || !film || !stage || !canvas || !cards || !pile || !problems || !changes || !tools || !plans) return;
  if (!threadFv || !yarn) return;

  /* 動きを減らす設定。描き終わった絵を、動かさずに見せる */
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const papersIn = (el: Element) => [...el.querySelectorAll<HTMLElement>('[data-paper]')];
  const papers = papersIn(cards); // 紙5枚、ふせん2枚、手元に残る紙2枚の順
  const pilePapers = papersIn(pile);
  const singles = [...canvas.querySelectorAll<HTMLElement>('[data-single]')]; // スマホで言葉に添える紙の置き場所
  const stacks = [...plans.querySelectorAll<HTMLElement>('[data-stack]')]; // 同じく、場面5の紙の置き場所
  /* 場面ごとの言葉。head：見出し　caps：項目　note：補足（場面4と5だけ） */
  const wordsOf = (scene: HTMLElement) => ({
    head: scene.querySelector<HTMLElement>('.film-head')!,
    caps: [...scene.querySelectorAll<HTMLElement>('.film-cap')],
    note: scene.querySelector<HTMLElement>('.film-note'),
  });
  const problemWords = wordsOf(problems);
  const changeWords = wordsOf(changes);
  const toolWords = wordsOf(tools);
  const planWords = wordsOf(plans);
  const allWords = [problemWords, changeWords, toolWords, planWords].flatMap(({ head, caps, note }) =>
    note ? [head, ...caps, note] : [head, ...caps],
  );
  const shapes = YARN_SHAPES.map(sample);

  /* いまの見せ方（film・still・flow）。条件は CSS の @media だけに書き、ここでは結果を読む */
  const readMode = () => getComputedStyle(film).getPropertyValue('--mode').trim();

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

  /* 糸を檳榔子染から浅縹へ染める。k は 0〜1 */
  const dyeYarn = (k: number) => {
    yarn.style.stroke = `color-mix(in srgb, var(--color-accent) ${n(k * 100)}%, var(--color-text))`;
  };

  /* 文字の出し入れ。読み上げソフトにはいつも伝わるように、visibility ではなく透明度だけを変える */
  const fade = (el: HTMLElement | null, k: number, distance = 10) => {
    if (!el) return;
    const v = smooth(clamp(k));
    el.style.opacity = String(v);
    el.style.transform = `translateY(${n(distance * (1 - v))}px)`;
  };

  /* ===== 位置をはかる ===== */
  const measure = () => {
    const W = document.documentElement.clientWidth;
    const V = innerHeight;
    const mode = readMode();
    const wide = mode !== 'flow'; // 1440×900 の下絵を使う見せ方か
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
    const x2 = wide ? ox + YARN_IN * scale : margin;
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

    /*
      スマホの糸：右の余白を下り、紙の山の後ろでだけよれて、あとはまっすぐ。
      x(0.5) は「山の幅の半分の位置」、y(0.5) は「山の高さの半分の位置」
    */
    const pileBox = pile.getBoundingClientRect();
    const x = (k: number) => n(pileBox.left - stageBox.left + pileBox.width * k);
    const y = (k: number, shift = 0) => n(pileBox.top - stageBox.top + pileBox.height * k + shift);
    yarn.classList.toggle('thread-draw', !wide); // 少しずつ描く指定（global.css）。pathLength="1" と組で使う
    if (wide) yarn.removeAttribute('pathLength');
    else {
      yarn.setAttribute('pathLength', '1');
      yarn.setAttribute(
        'd',
        `M${n(margin)} 0L${n(margin)} ${y(0, -60)}C${n(margin)} ${y(0, 20)} ${x(0.75)} ${y(0, -10)} ${x(0.5)} ${y(0.12)}` +
          `S${x(0.1)} ${y(0.38)} ${x(0.45)} ${y(0.46)}S${x(0.98)} ${y(0.42)} ${x(0.8)} ${y(0.62)}` +
          `S${x(0.3)} ${y(0.96)} ${x(0.62)} ${y(1)}S${n(margin)} ${y(1.02)} ${n(margin)} ${y(1, 90)}L${n(margin)} ${n(stageBox.height)}`,
      );
    }

    return {
      V,
      mode,
      scale,
      ox,
      oy,
      stageH: stageBox.height,
      fvH: H,
      /* 糸の4つの形を、画面の座標に直しておく */
      yarns: shapes.map((shape) => shape.map(([x, y]): Point => [ox + x * scale, oy + y * scale])),
      reachFv: reveal(threadFv),
      /* ここから下はスマホ用 */
      reachYarn: wide ? null : reveal(yarn),
      pileTop: pileBox.top - stageBox.top,
      pileScale: pileBox.width / PILE_WIDTH,
      singles: wide
        ? []
        : singles.map((box) => {
            const area = box.getBoundingClientRect();
            const card = papersIn(box)[0];
            const [before, after] = [...card.children].map((face) => {
              const { width, height } = (face as HTMLElement).style; // 面の元の大きさ（PaperCard.astro が書いた値）
              return { w: parseFloat(width), h: parseFloat(height) };
            });
            return {
              card,
              top: area.top - stageBox.top,
              scale: area.width / after.w,
              size: {
                ...after,
                from: Math.min(1, after.w / before.w, after.h / before.h),
                lean: box.dataset.single === 'tool' ? 1.2 : 0,
              },
            };
          }),
      stacks: wide
        ? []
        : stacks.map((box, group) => {
            const area = box.getBoundingClientRect();
            return { box, cards: papersIn(box), top: area.top - stageBox.top, scale: area.width / STACKS[group].w };
          }),
    };
  };
  let place: ReturnType<typeof measure>;

  /*
    紙を1枚、計算した位置に置く。値は下絵の座標なので、画面での倍率 scale をかける。
    bold：紙を小さく置くときに、線を何倍まで太らせるか（もとの太さのままだと、線が細くて見えにくい）
  */
  const putPaper = (card: HTMLElement, state: PaperState, scale: number, bold = clamp(0.72 / state.scale, 1, 1.7)) => {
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
    /* 紙の中の線をすべて引き直すことになるので、変わったときだけ書く */
    const t = bold.toFixed(1);
    if (card.style.getPropertyValue('--t') !== t) card.style.setProperty('--t', t);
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

  /* 場面2〜5の紙9枚（ふせんと、手元に残る紙を含む）を、進み具合に合わせて置く */
  const putPapers = (cards: HTMLElement[], progress: Progress) => {
    PAPERS.forEach((_, i) => putPaper(cards[i], paperState(i, progress), place.scale));
    NOTES.forEach((_, i) => putPaper(cards[PAPERS.length + i], noteState(i, progress), place.scale));
    KEEPS.forEach((_, i) =>
      putPaper(cards[PAPERS.length + NOTES.length + i], keepState(i, progress), place.scale),
    );
  };

  /*
    「動きを減らす」設定の、広い画面。紙と糸の写しを場面ごとに作り、止まった絵を4枚並べる。
    画面の幅が変わるたびに、前の写しを消して作り直す
  */
  let copies: Element[] = [];
  const freeze = () => {
    copies.forEach((el) => el.remove());
    copies = [];
    if (place.mode !== 'still') return;
    const { scale, yarns } = place;
    [problems, changes, tools, plans].forEach((scene, i) => {
      const progress = { enter: 1, tidy: i > 0 ? 1 : 0, tools: i > 1 ? 1 : 0, plans: i > 2 ? 1 : 0 };
      const thread = yarn.parentElement!.cloneNode(true) as SVGElement;
      const line = thread.querySelector('path')!;
      line.removeAttribute('data-thread');
      /* 場面の中の座標に直す（yarns は、場面2の左上ではなく画面の左端が基準なので） */
      const points = yarnPoints(yarns, progress, 0).map(([x, y]): Point => [x - place.ox, y]);
      const ordered = i === 2 ? points.reverse() : points; // 場面4の糸は、点が下から上へ並んでいる
      /* 場面2と4の糸は縦に抜けるので、場面の高さで切る。3と5は横に抜けるので、切らない */
      line.setAttribute('d', toPath(i % 2 ? ordered : cut(ordered, 0, 960 * scale)));
      line.style.stroke = i > 0 ? 'var(--color-accent)' : '';
      const sheet = cards.cloneNode(true) as HTMLElement;
      sheet.removeAttribute('data-thread');
      putPapers(papersIn(sheet), progress);
      scene.prepend(thread, sheet);
      copies.push(thread, sheet);
    });
  };

  /* ===== スクロールの位置 s（場面2の上端が、画面の上端に着いてからの px）を、絵にする ===== */
  const render = (s: number) => {
    const { V, mode, fvH, reachFv } = place;
    /* 糸の先端は、いつも画面の上から約8割のところ。場面2の上端からの高さで表す */
    const tip = still ? Infinity : Math.min(s + V * 0.82, allowed);

    draw(threadFv, still ? 1 : grown * reachFv(V + s + fvH)); // 場面1の糸は、画面の下端まで

    if (mode === 'film') renderFilm(s, tip);
    if (mode === 'flow') renderFlow(s, tip);
  };

  /* スマホ：画面に入ってきた紙から、すべり込み、裏返る */
  const renderFlow = (s: number, tip: number) => {
    const { V, reachYarn, pileTop, pileScale } = place;
    draw(yarn, reachYarn!(tip));
    /*
      糸は、紙の山を抜けたところから、画面半分ぶんかけて染まる。
      動かない縦並びでは染まる途中を見せられないので、最後まで檳榔子染のままにする
    */
    const pileEnd = pileTop + PILE_HEIGHT * pileScale;
    dyeYarn(still ? 0 : smooth(seg(tip, pileEnd, pileEnd + V * 0.5)));

    const bottom = s + V; // 画面の下端の高さ
    PILE.forEach(({ at }, i) => {
      const start = pileTop + at[1] * pileScale * 0.5 + i * 12;
      putPaper(pilePapers[i], pileState(i, still ? 1 : seg(bottom, start, start + V * 0.35)), pileScale);
    });
    /* 紙の上端が画面の下から 22% に来たら裏返り始め、60% で終わる */
    place.singles.forEach(({ card, top, scale, size }, i) => {
      putPaper(card, singleState(i, still ? 1 : seg(bottom, top + V * 0.22, top + V * 0.6), size), scale);
    });
    /* 場面5の紙は、重なった状態から開く。とても小さく置くので、線を多めに太らせる */
    place.stacks.forEach(({ box, cards, top, scale }, group) => {
      const k = still ? 1 : seg(bottom, top + V * 0.1, top + V * 0.45);
      /* 1枚ずつ透かすと、重なった紙が透けて見えるので、置き場所ごと透かす */
      box.style.opacity = String(Math.min(1, smooth(k) * 4));
      cards.forEach((card, i) => {
        const state = stackState(group, i, k);
        putPaper(card, state, scale, clamp(0.5 / (state.scale * scale), 1, 2.4));
      });
    });
  };

  /* 広い画面：画面を留めたまま、同じ紙と糸が形を変える */
  const renderFilm = (s: number, tip: number) => {
    const { V, stageH, yarns } = place;
    /* 場面2に入る。すべり込みは、場面2の上端が画面の下から 38% に見えたころに始まる */
    const progress = {
      enter: seg(s, -V * 0.62, V * 0.05),
      tidy: seg(s, V * 0.3, V * 1.4), // 場面2→3。このあと 1.85V まで、読む時間として止まる
      tools: seg(s, V * 1.85, V * 3.1), // 場面3→4。このあと 3.55V まで止まる
      plans: seg(s, V * PLANS_FROM, V * PLANS_TO), // 場面4→5。このあと 5.25V で、画面を留めるのが終わる
    };
    const { enter, tidy, tools: shift, plans: climb } = progress;
    putPapers(papers, progress);

    /* 糸が張りきるところで、はじいたように震える。スクロールの勢い（swing）でも少し揺れる */
    const snap = seg(tidy, 0.66, 1);
    const pluck = swing * 0.5 + 9 * Math.sin(snap * Math.PI * 4) * (1 - snap);
    /*
      場面2では、画面の上端で場面1の糸につながるように切る。
      引かれ始めたら両端とも画面の外へ出るので、切らない
    */
    const points = yarnPoints(yarns, progress, pluck);
    yarn.setAttribute('d', toPath(tidy === 0 ? cut(points, 0, Math.min(tip, stageH)) : points));
    /* 張るのに合わせて染まる */
    dyeYarn(smooth(seg(tidy, 0.45, 0.85)));

    /* 言葉は、前の場面の文が消えてから次の文を出す。紙がそろうのに合わせて、左から順に出る */
    fade(problemWords.head, 1 - seg(tidy, 0.02, 0.22), -8);
    problemWords.caps.forEach((el, i) =>
      fade(el, Math.min(seg(enter, 0.45 + i * 0.12, 0.7 + i * 0.12), 1 - seg(tidy, 0.02, 0.18)), 8),
    );
    const leave = 1 - seg(shift, 0, 0.16);
    fade(changeWords.head, Math.min(seg(tidy, 0.5, 0.7), leave));
    changeWords.caps.forEach((el, i) => fade(el, Math.min(seg(tidy, 0.66 + i * 0.1, 0.8 + i * 0.1), leave)));
    const leaveTools = 1 - seg(climb, 0, 0.16);
    fade(toolWords.head, Math.min(seg(shift, 0.28, 0.5), leaveTools));
    /* 道具の言葉は、その道具が広がり終わるころに出る。数字は出る順番（広がるのは テンプレートが最初） */
    [3, 0, 1, 2].forEach((order, i) =>
      fade(toolWords.caps[i], Math.min(seg(shift, 0.7 + order * 0.06, 0.84 + order * 0.05), leaveTools)),
    );
    fade(toolWords.note, Math.min(seg(shift, 0.92, 1), leaveTools));

    /* プランは、紙が階段に載り終わるころに、下の段から順に出る */
    fade(planWords.head, seg(climb, 0.3, 0.5));
    planWords.caps.forEach((el, i) => fade(el, seg(climb, 0.7 + i * 0.06, 0.82 + i * 0.06)));
    fade(planWords.note, seg(climb, 0.9, 1));
    /* 見えていないリンクを、押せないようにする */
    plans.toggleAttribute('data-shown', climb > 0.95);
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
    const pull = place.mode === 'film' ? clamp(((s - last) / f) * 0.5, -16, 16) : 0;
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
      delete film.dataset.moving;
    }
  };
  const wake = () => {
    if (running) return;
    running = true;
    time = 0;
    film.dataset.moving = ''; // 動いている間だけ、紙をなめらかに動かす指定を効かせる（PaperFilm.astro）
    requestAnimationFrame(tick);
  };

  const relayout = () => {
    /* 位置をはかる前に、出し入れの途中の見え方を消して、CSS の状態に戻す */
    for (const el of allWords) {
      el.style.opacity = '';
      el.style.transform = '';
    }
    /* 見せ方が変わったとき、前の見せ方の紙と糸を残さない */
    for (const el of papers) el.removeAttribute('style');
    yarn.removeAttribute('style');
    yarn.removeAttribute('d');
    place = measure();
    freeze();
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
  /*
    キーボードの Tab で場面5のリンクに入ったとき、まだ場面5が見えていなければ、見える位置まで送る。
    画面を留めている間は、どの場面の要素も「画面の中にある」ことになり、ブラウザが自分では送ってくれないため
  */
  plans.addEventListener('focusin', () => {
    const shown = place.V * (PLANS_TO + 0.05);
    if (place.mode === 'film' && scrollPosition() < shown) scrollBy(0, shown - scrollPosition());
  });
  let lastWidth = innerWidth;
  let lastHeight = innerHeight;
  addEventListener('resize', () => {
    /* スマホのアドレスバーの出入りだけなら、はかり直さない（糸が跳ねるのを防ぐ） */
    const barOnly = innerWidth === lastWidth && Math.abs(innerHeight - lastHeight) < 140;
    if (barOnly && place.mode === 'flow' && readMode() === 'flow') return;
    lastWidth = innerWidth;
    lastHeight = innerHeight;
    relayout();
  });
  document.fonts.ready.then(relayout); // 書体が届くと文字の高さが変わるので、はかり直す
}
