/*
  場面1〜4をつなぐ「一本の糸」の形の計算
  動きの元：Kota さんと合意した試作（2026-12-29 の引き継ぎ）

  計算だけのファイルで、画面には触らない（untangle.ts と同じ分け方）。
  画面の位置をはかって糸を描く処理は、thread-scroll.ts にある。
*/

export type Point = [number, number];

/* ----- 小さな道具 ----- */
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k; // a と b の間を k（0〜1）で取る
export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v)); // 範囲におさめる
export const seg = (v: number, from: number, to: number) => clamp((v - from) / (to - from)); // v が from〜to のどこまで進んだか
export const smooth = (k: number) => k * k * (3 - 2 * k); // ゆっくり始まり、ゆっくり止まる
export const n = (v: number) => v.toFixed(1); // SVG に書く数字。小数第1位まで

/* ===== 場面4：手描きらしく、少しだけゆがんだ丸 ===== */
const wobble = (r: number, t: number) =>
  r + Math.min(r * 0.015, 2.2) * (Math.sin(2 * t + 0.6) + 0.5 * Math.sin(3 * t));

/* 丸の縁の、角度 t のところにある点。0 が右、−π/2 が上、π が左 */
export const onRing = ([cx, cy]: Point, r: number, t: number): Point => [
  cx + wobble(r, t) * Math.cos(t),
  cy + wobble(r, t) * Math.sin(t),
];

/* 角度 start から1周する線。dir は 1 で時計回り、−1 で反時計回り */
export function ringPath(center: Point, r: number, start: number, dir: 1 | -1) {
  const points: string[] = [];
  for (let i = 0; i < 140; i++) {
    points.push(onRing(center, r, start + dir * (i / 140) * Math.PI * 2).map(n).join(' '));
  }
  return `M${points.join('L')}Z`;
}

/* ===== 場面2・3：よれた糸 ===== */
/* よれの中心（x, y）、上下の広がりの半分（half）、輪の大きさ（size） */
export interface Knot {
  x: number;
  y: number;
  half: number;
  size: number;
}

/*
  3つの輪。at：上から下のどこに置くか（0〜1）　r：大きさ　dx：中心の左右のずれ
  r と dx は knot.size に対する割合。
  ※要確認: 輪の形は、本物の画面で見て微調整する
*/
const LOOPS = [
  { at: 0.12, r: 0.84, dx: 0.02 },
  { at: 0.42, r: 1, dx: 0 },
  { at: 0.76, r: 0.7, dx: -0.02 },
];

interface YarnOptions {
  progress: number; // 0 でよれた状態、1 でまっすぐ
  tip: number; // いま描いてよい高さ（糸の先端）
  sway: number; // スクロールの勢いによる、ごく小さな揺れ
  x: number; // 糸が通る横の位置
  height: number; // 糸を描く箱の高さ
  knot: Knot;
}

/*
  縦の線の途中に輪を3つ置き、上から順に小さく締めていくと、糸を引いてほどいたように見える。
  輪は縦の線にぴったり沿って始まり、沿って終わるので、大きさが変わっても角ができない。
*/
export function yarnPath({ progress, tip, sway, x, height, knot }: YarnOptions) {
  if (tip <= 0) return '';
  const from = knot.y - knot.half;
  const to = knot.y + knot.half;

  const loops = LOOPS.map((loop, i) => {
    const size = 1 - smooth(seg(progress, i * 0.2, i * 0.2 + 0.5)); // 上の輪から順に締まる
    const raw = knot.size * loop.r * size;
    const r = raw < 2.5 ? 0 : raw; // 点に見えるほど小さくなったら、線に戻す
    return {
      y: lerp(from, to, loop.at),
      r,
      x: knot.size * loop.dx * size - r,
      drift: Math.max(1, r * 0.78), // 1周するあいだに下へ進む量
      out: r * 0.2, // 1周し終わったときの横のずれ
    };
  });

  /* 輪の終わりから次の輪の始まりまで、なめらかに横へ移る */
  const stops = [
    { y: from - 70, x: 0 },
    ...loops.flatMap((o) => [
      { y: o.y, x: o.x },
      { y: o.y + o.drift, x: o.x + o.out },
    ]),
    { y: to + 50, x: 0 },
  ];
  const side = (y: number) => {
    const i = stops.findIndex((o) => o.y > y);
    if (i <= 0) return 0;
    return lerp(stops[i - 1].x, stops[i].x, smooth(seg(y, stops[i - 1].y, stops[i].y)));
  };
  /* 通り道とよれの中心がずれているとき（スマホ）は、よれの前後でなめらかに寄って戻る */
  const base = (y: number) => {
    const near = smooth(seg(y, from - 110, from + 40)) * (1 - smooth(seg(y, to - 40, to + 110)));
    return lerp(x, knot.x, near) + side(y) + sway * 0.35 * Math.sin((y / height) * Math.PI);
  };

  const points: Point[] = [];
  const walk = (y0: number, y1: number) => {
    for (let y = y0; y < y1; y += 5) points.push([base(y), y]);
  };

  walk(0, from);
  const knotStart = points.length;
  let y = from;
  for (const o of loops) {
    walk(y, o.y);
    for (let i = 0; i <= 56; i++) {
      const t = (i / 56) * Math.PI * 2;
      const dx = o.r * (1 - Math.cos(t));
      const v = o.y + (o.drift * i) / 56;
      /* 少し傾けて、手で描いた形に寄せる */
      points.push([base(v) + dx * 1.06, v + o.r * 0.9 * Math.sin(t) + dx * 0.16]);
    }
    y = o.y + o.drift;
  }
  walk(y, to);
  const knotEnd = points.length - 1;
  walk(to, height);
  points.push([base(height), height]);

  /* 先端より先を切る。よれの中は糸が長いので、高さではなく長さの割合で進める */
  let end = points.length;
  if (tip < from) end = points.findIndex((p) => p[1] > tip);
  else if (tip < to) end = Math.round(lerp(knotStart, knotEnd, seg(tip, from, to)));
  else if (tip < height) end = knotEnd + points.slice(knotEnd).findIndex((p) => p[1] > tip);

  return `M${points
    .slice(0, Math.max(2, end))
    .map((p) => `${n(p[0])} ${n(p[1])}`)
    .join('L')}`;
}
