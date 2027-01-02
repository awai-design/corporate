/*
  場面6から最後まで、糸と絵を、スクロールの位置に合わせて動かす。画面は留めず、ふつうに流す。
  場面1〜5は paper-scroll.ts、文章と置き場所は sections/ の各部品にある。

  しくみ：
  ・measure() で、糸が通る場所の要素の位置をはかり、1本の線にする
  ・render() で、いまのスクロール位置の絵を描く
  画面の横へ出た糸は、見えないところを下って、次の場面で同じ側から戻ってくる。
  絵はスクロール位置だけで決まる。上に戻しても、途中で読み込み直しても、同じ場所なら同じ絵になる。
*/
import { holdState } from './hold';
import { clamp, lerp, n, seg, smooth } from './thread';

const find = <T extends Element = HTMLElement>(name: string) =>
  document.querySelector<T>(`[data-thread="${name}"]`);

const STEPS = 400; // 「この高さまでに、線の何割を描くか」の表の細かさ

export function startRest() {
  const film = find('film');
  const rest = find('rest');
  const tail = find<SVGPathElement>('tail');
  const aboutHeading = document.getElementById('about-heading');
  const hold = find<SVGSVGElement>('hold');
  const works = find('works');
  const faq = find('faq');
  const cta = find('cta');
  const sheet = find('sheet');
  const button = find('button');
  const paper = find('paper');
  /* 1つでも欠けていたら何もしない。文章と絵はそのまま見える */
  if (!film || !rest || !tail || !aboutHeading || !hold || !works || !faq || !cta || !sheet || !button || !paper) return;
  const [memo, left, right] = ['memo', 'left', 'right'].map(
    (name) => hold.querySelector<SVGGElement>(`[data-hold="${name}"]`)!,
  );
  const cards = [...works.children] as HTMLElement[];
  const hands = ['left', 'right'].map((side) => document.querySelector<SVGGElement>(`[data-final="${side}"]`)!);

  /* 動きを減らす設定。描き終わった糸と、動き終わった絵を見せる */
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ===== 位置をはかる ===== */
  const measure = () => {
    const W = document.documentElement.clientWidth;
    const V = innerHeight;
    const origin = rest.getBoundingClientRect();
    /* 場面6の上端からの位置 */
    const at = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top - origin.top, bottom: r.bottom - origin.top, width: r.width, height: r.height };
    };
    const wide = W >= 960; // 並べ方が変わる幅。各部品の @media と同じ値
    const fromMargin = getComputedStyle(film).getPropertyValue('--mode').trim() === 'flow'; // 場面5の糸が、右の余白を下りてきたか
    const margin = W - 12; // 右の余白の、糸が通る位置
    const art = at(hold);
    const list = at(works);

    /* 場面7・8で糸が通る場所 */
    /*
      見出しの列は、広い画面ではスクロールについて動く（StickyColumns.astro）。
      見出しの位置をそのままはかると、途中で質問を開いたときに糸の道がずれるので、
      動かない親の上端から、列の中での見出しの位置だけ下げて求める
    */
    const faqHeading = faq.querySelector('h2')!;
    const column = faqHeading.closest('.sticky-columns-heading')!;
    const faqTop = at(column.parentElement!).top + at(faqHeading).top - at(column).top;
    const end = at(cta);
    const b = at(button.firstElementChild!);
    const by = b.top + b.height / 2;
    /* 手が糸をつまむ点（左、右） */
    const sheetBox = at(paper);
    const gripL = sheetBox.left + (W >= 1280 ? 196 : 150);
    const gripR = Math.min(b.left + b.width + 150, W - 175);
    const grip = wide
      ? [[gripL, by + 2], [gripR, by - 2]]
      : [[W / 2 - 66, b.top - 126], [W / 2 + 66, b.top - 134]];

    let d: string;
    if (wide) {
      const out = W + 40; // 画面の右の外
      const size = art.width / 470; // 絵の下絵に対する倍率
      const x = (v: number) => n(art.left + v * size);
      const y = (v: number) => n(art.top + v * size);
      const heading = at(aboutHeading);
      const turn = Math.min(art.left + 640 * size, heading.left - 28); // 見出しのすぐ左を下りる
      const dip = Math.min(art.left + 540 * size, turn - 30);
      /* 表紙のまん中の高さ。表紙は動くので、動かない一覧の箱からはかる */
      const cover = cards[0].querySelector<HTMLElement>('[data-cover]')!;
      const line = list.top + parseFloat(getComputedStyle(works).paddingTop) + cover.offsetHeight / 2;
      d =
        /* 右から戻ってきて、見出しの上を回り、手と紙の後ろを通って、左へ抜ける */
        (fromMargin ? `M${margin} 0C${margin} ${n(heading.top * 0.5)}` : `M${out} ${n(-V * 0.1)}C${out - 150} -20`) +
        ` ${n(turn + 14)} ${n(heading.top - 110)} ${n(turn)} ${n(heading.top + 20)}` +
        `S${n(dip + 20)} ${y(150)} ${x(470)} ${y(165)}S${x(140)} ${y(215)} ${x(40)} ${y(172)}` +
        `S${n(art.left * 0.5)} ${y(40)} -40 ${y(80)}L-40 ${n(line)}` +
        /* 左から戻ってきて、表紙の後ろで横に張り、右へ抜ける */
        `C${n(W * 0.2)} ${n(line - 5)} ${n(W * 0.43)} ${n(line + 4)} ${n(W * 0.62)} ${n(line - 2)}` +
        `S${n(W * 0.9)} ${n(line + 2)} ${out} ${n(line - 1)}`;
      /* 右から戻ってきて、よくある質問の見出しと質問の間を、まっすぐ下りる */
      const left7 = at(faqHeading).left;
      const gap = W >= 1280 ? (left7 + 300 + at(faq.querySelector('details')!).left) / 2 : W - 20;
      const over = faqTop - 110;
      d += W >= 1280
        ? `L${out} ${n(over - 60)}C${n(W * 0.84)} ${n(over - 24)} ${n(gap + 420)} ${n(over - 52)} ${n(gap + 190)} ${n(over - 20)}` +
          `C${n(gap + 60)} ${n(over - 2)} ${n(gap)} ${n(over + 60)} ${n(gap)} ${n(faqTop + 40)}L${n(gap)} ${n(end.top - 60)}`
        : `L${out} ${n(over - 60)}C${out} ${n(over)} ${gap} ${n(over - 10)} ${gap} ${n(faqTop)}L${gap} ${n(end.top - 60)}`;
      /* 机の上。紙の外側を下りて、手の後ろから紙の上へ出る。左手、ボタンの後ろ、右手の順に通る（狭い画面は右手から） */
      const [[lx, ly], [rx, ry]] = grip;
      const mid = lerp(end.top, by, 0.5);
      if (W >= 1280) {
        const outer = Math.max(26, sheetBox.left - 46);
        d +=
          `C${n(gap)} ${n(end.top + 64)} ${n(outer + 10)} ${n(end.top - 10)} ${n(outer)} ${n(mid)}` +
          `C${n(outer - 8)} ${n(by - 30)} ${n(lx - 150)} ${n(ly + 26)} ${n(lx)} ${n(ly)}` +
          `Q${n((lx + b.left) / 2)} ${n(by + 14)} ${n(b.left + 4)} ${n(by)}L${n(b.left + b.width - 4)} ${n(by)}` +
          `Q${n((rx + b.left + b.width) / 2)} ${n(by + 9)} ${n(rx)} ${n(ry)}`;
      } else {
        d +=
          `L${gap} ${n(mid)}C${gap} ${n(by - 30)} ${n(rx + 120)} ${n(ry + 24)} ${n(rx)} ${n(ry)}` +
          `Q${n((rx + b.left + b.width) / 2)} ${n(by + 9)} ${n(b.left + b.width - 4)} ${n(by)}L${n(b.left + 4)} ${n(by)}` +
          `Q${n((lx + b.left) / 2)} ${n(by + 14)} ${n(lx)} ${n(ly)}`;
      }
    } else {
      /* 右の余白をまっすぐ下りる。作品の一覧は横に動くので、そこだけ画面の外を通る */
      const out = W + 20;
      d =
        `M${margin} 0L${margin} ${n(list.top - 90)}C${margin} ${n(list.top - 40)} ${out} ${n(list.top - 50)} ${out} ${n(list.top)}` +
        `L${out} ${n(list.bottom)}C${out} ${n(list.bottom + 50)} ${margin} ${n(list.bottom + 40)} ${margin} ${n(list.bottom + 90)}` +
        `L${margin} ${n(end.top + 20)}`;
      /* 紙の上。右手、左手の順に渡ってから、ボタンの左端へ */
      const edge = Math.max(10, b.left - 26);
      d +=
        `L${margin} ${n(grip[1][1] - 130)}C${margin} ${n(grip[1][1] - 50)} ${n(grip[1][0] + 50)} ${n(grip[1][1] - 24)} ${n(grip[1][0])} ${n(grip[1][1])}` +
          `Q${n(W / 2)} ${n(grip[0][1] + 16)} ${n(grip[0][0])} ${n(grip[0][1])}` +
          `C${n(grip[0][0] - 34)} ${n(grip[0][1] - 8)} ${n(edge - 6)} ${n(by - 60)} ${n(edge)} ${n(by - 22)}S${n(b.left - 10)} ${n(by)} ${n(b.left)} ${n(by)}`;
    }
    tail.setAttribute('d', d);

    /*
      線の端から順に「ここを描くのは、先端がどの高さに来たときか」を並べる。
      高さだけで決めると、横に走るところが一気に出る。線の長さの4分の1ずつは、必ずスクロールを使う
    */
    const total = tail.getTotalLength();
    const table: number[] = [];
    let low = -Infinity;
    for (let i = 0; i <= STEPS; i++) {
      low = Math.max(low + (i ? (total / STEPS) * 0.25 : 0), tail.getPointAtLength((total * i) / STEPS).y);
      table.push(low);
    }
    /* ページの最後まで送ったとき、かならず描き終わるようにする */
    const limit = document.documentElement.scrollHeight - scrollY - origin.top - V * (fromMargin ? 0.18 : 0.15) - 30;
    for (let i = STEPS; i >= 0 && table[i] > limit - (STEPS - i) * 1.5; i--) table[i] = limit - (STEPS - i) * 1.5;
    const reach = (tip: number) => {
      const i = table.findIndex((v) => v > tip);
      if (i < 0) return 1;
      return i === 0 ? 0 : (i - 1 + seg(tip, table[i - 1], table[i])) / STEPS;
    };
    return { V, wide, fromMargin, art, list, reach, end, grip, limit };
  };
  let place: ReturnType<typeof measure>;

  /* ===== 画面の下端の高さ bottom（場面6の上端からの px）を、絵にする ===== */
  const render = (bottom: number) => {
    const { V, wide, fromMargin, art, list, reach } = place;
    /* 糸の先は、画面の上から 85%。スマホでは場面5の糸（82%）とつながるように、そろえる */
    const drawn = still ? 1 : reach(bottom - V * (fromMargin ? 0.18 : 0.15));
    tail.style.strokeDashoffset = String(1 - drawn);
    tail.style.opacity = drawn > 0.001 ? '1' : '0'; // 0 のときに、線の丸い端が点になって残るのを防ぐ
    /* 動かない縦並びでは、場面5までの糸が染まらないままなので、色をそろえる */
    tail.style.stroke = still && fromMargin ? '' : 'var(--color-accent)';

    /* 両手が、左右から相談メモへ寄る。狭い画面では、見出しにかからないように動く距離を短くする */
    const start = art.top + art.height * 0.25;
    const pose = holdState(still ? 1 : smooth(seg(bottom, start, start + V * 0.5)), wide ? 150 : 60);
    memo.setAttribute('transform', pose.memo);
    left.setAttribute('transform', pose.left);
    right.setAttribute('transform', pose.right);
    memo.style.opacity = String(pose.memoOpacity);
    left.style.opacity = right.style.opacity = String(pose.handOpacity);

    /*
      亜麻色の机が、120px せり上がる。
      狭い画面は、机の端から紙までが 52px しかない。120px だと、机より先に紙のふちだけが見えてしまうので、24px にする
    */
    const { end, grip, limit } = place;
    const up = still ? 1 : smooth(seg(bottom, end.top, end.top + V * 0.75));
    sheet.style.transform = `translateY(${n((wide ? 120 : 24) * (1 - up))}px)`;
    /*
      iPhone の Safari は、アドレスバーの後ろを <body> の地の色で塗る。
      画面の上から下まで亜麻色の机になったあとだけ、地も同じ色にして、下に生成りの帯が出るのを防ぐ。
      そのとき地は机に隠れているので、見えているところの色は変わらない（20px は、机の端のゆがみの分）
    */
    document.body.style.backgroundColor = bottom > end.top + V + 20 ? 'var(--color-amairo)' : '';
    /* 両手が左右から寄って、糸をつまむ。最後の translate は、つまむ指先を原点に合わせるため */
    const last = limit + V * (fromMargin ? 0.18 : 0.15);
    /* 縦の短い画面では、ページの最後まで待つと手が画面の外へ出てしまうので、上から2割の高さに来るまでにつまみ終える */
    const held = Math.min(last - 40, grip[0][1] + V * 0.8);
    const near = still ? 1 : smooth(seg(bottom, Math.min(end.top + V * 0.45, held + 40 - V * 0.45), held));
    hands.forEach((hand, i) => {
      const dir = i ? 1 : -1;
      const size = wide ? 1.45 : 1.02;
      const travel = (wide ? 190 : 110) * (1 - near) * dir;
      hand.setAttribute(
        'transform',
        `translate(${n(grip[i][0] + travel)} ${n(grip[i][1] - end.top + 26 * (1 - near))}) rotate(${(-6 * dir * (1 - near)).toFixed(2)}) scale(${size * dir} ${size}) translate(-271 -152)`,
      );
      hand.style.opacity = String(clamp(near * 3));
    });

    /* 表紙が、右から順に糸へ並ぶ */
    cards.forEach((card, i) => {
      const from = list.top + 40 + i * V * 0.06;
      const k = still ? 1 : smooth(seg(bottom, from, from + V * 0.45));
      card.style.transform = k < 1 ? `translateX(${n(90 * (1 - k))}px) rotate(${(2.5 * (1 - k)).toFixed(2)}deg)` : '';
      card.style.opacity = String(clamp(k * 2.5));
    });
  };

  /* ===== 動かす ===== */
  const position = () => place.V - rest.getBoundingClientRect().top;
  let current = 0; // 絵にしている位置。実際の位置を少し遅れて追いかける（場面1〜5と同じ手触り）
  let running = false;
  let time = 0;
  const tick = (now: number) => {
    const target = position();
    const f = clamp(time ? (now - time) / (1000 / 60) : 1, 0.25, 3); // 前のコマから何コマぶん進んだか
    time = now;
    current = lerp(target, current, 0.8 ** f);
    if (Math.abs(target - current) < 0.3) current = target;
    render(current);
    if (current !== target) requestAnimationFrame(tick);
    else running = false; // 止まったら計算をやめて、電池を使わない
  };
  const wake = () => {
    if (running) return;
    running = true;
    time = 0;
    requestAnimationFrame(tick);
  };
  const relayout = () => {
    place = measure();
    current = position();
    render(current);
  };

  relayout();
  addEventListener('scroll', wake, { passive: true });
  /* 画面の幅、書体の読み込みなどで、場面の大きさが変わったらはかり直す */
  new ResizeObserver(relayout).observe(rest);
  addEventListener('resize', () => {
    /* スマホのアドレスバーの出入りだけなら、はかり直さない（糸が跳ねるのを防ぐ） */
    if (Math.abs(innerHeight - place.V) >= 140 || place.wide) relayout();
  });
}
