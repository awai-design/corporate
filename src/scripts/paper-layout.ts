/*
  場面2〜5の、紙と糸の位置の計算
  動きの元：Kota さんと合意した試作（2027-01-02 の引き継ぎ）

  計算だけのファイルで、画面には触らない（untangle.ts と同じ分け方）。
  座標は 1440×900 の下絵のもので、Figma と同じ。画面の大きさに合わせるのは paper-scroll.ts。
*/
import type { FaceName } from '../components/papers/faces';
import { lerp, n, seg, smooth, type Point } from './thread';

/* 紙の中心 x, y、傾き（度）、倍率 */
type Pose = [x: number, y: number, tilt: number, scale: number];

interface PaperPlan {
  faces: FaceName[]; // 場面2 → 3 → 4 の面。場面4の面がない紙は、ほかの道具の下に隠れて消える
  at: [Pose, Pose, Pose, Pose]; // 場面2、3、4、5での位置
  gather: Point; // 場面3と4の間で、いったん1か所に重なるときの位置
  bundle: Pose; // 場面4と5の間で、いったん束になるときの位置
  z: [number, number, number, number]; // 重なりの順番。大きいほど手前
}

/* 紙は最後まで、この5枚を使い回す（ワンカットに見せるため。場面ごとに出し入れしない） */
export const PAPERS: PaperPlan[] = [
  {
    faces: ['messyProposal', 'proposal', 'template'],
    at: [[740, 200, -7, 1], [270, 471, 0, 1], [885, 440, 2, 0.9], [1115, 290, 2, 0.43]],
    gather: [715, 595],
    bundle: [925, 440, 2, 0.71],
    z: [1, 5, 8, 9],
  },
  {
    faces: ['messyFile', 'plan'],
    at: [[930, 390, 4, 1], [330, 411, 0, 1], [800, 560, 0, 0.9], [800, 560, 0, 0.9]],
    gather: [745, 565],
    bundle: [800, 560, 0, 0.9],
    z: [2, 3, 1, 1],
  },
  {
    faces: ['messyCompany', 'company', 'guide'],
    at: [[1010, 165, 6, 1], [300, 441, 0, 1], [912, 701, 3, 0.9], [1145, 262, 7, 0.41]],
    gather: [730, 580],
    bundle: [985, 400, 7, 0.67],
    z: [3, 4, 7, 6],
  },
  {
    faces: ['messyScreen', 'parts', 'rules'],
    at: [[860, 690, -4, 1], [780, 446, 0, 1], [520, 500, -3, 0.9], [1060, 262, -6, 0.46]],
    gather: [760, 570],
    bundle: [850, 430, -6, 0.76],
    z: [5, 2, 6, 7],
  },
  {
    faces: ['messyDraft', 'prototype', 'flow'],
    at: [[240, 665, -6, 1], [1152, 467, 0, 0.9], [532, 735, -2, 0.9], [1130, 296, -3, 0.41]],
    gather: [775, 560],
    bundle: [945, 480, -3, 0.67],
    z: [7, 1, 9, 8],
  },
];

/* ふせん。場面3へ移るときに、はがれて消える */
export const NOTES: { face: FaceName; at: [x: number, y: number, tilt: number]; z: number }[] = [
  { face: 'noteLatest', at: [1095, 330, 9], z: 4 },
  { face: 'noteColor', at: [1085, 745, 7], z: 6 },
];

/* 場面5で足す、手元に残る紙。道具の束の後ろからすべり出て、そのまま階段に載る */
export const KEEPS: { face: FaceName; bundle: Pose; at: Pose; z: number }[] = [
  { face: 'memo', bundle: [430, 540, -8, 1], at: [205, 548, -3, 0.74], z: 2 },
  { face: 'report', bundle: [620, 510, 4, 1], at: [665, 408, 2, 0.74], z: 3 },
];
const KEEP_FROM: Pose = [915, 450, 0, 0.9]; // 束の真後ろ

/* 紙1枚の、いまの見え方。turn は 0→1→2 と進むと、面が1枚ずつ裏返る */
export interface PaperState {
  x: number;
  y: number;
  tilt: number;
  scale: number;
  turn: number;
  z: number;
  opacity: number;
}

/* 場面の進み具合（どれも 0〜1）。enter：場面2に入る　tidy：場面2→3　tools：場面3→4　plans：場面4→5 */
export interface Progress {
  enter: number;
  tidy: number;
  tools: number;
  plans: number;
}

export function paperState(i: number, { enter, tidy, tools, plans }: Progress): PaperState {
  const { faces, at, gather, bundle, z } = PAPERS[i];
  const [messy, neat, tool, step] = at;
  const hasTool = faces.length > 2;
  /* 紙ごとに少しずつ遅らせて、順番に動いて見せる */
  const rise = smooth(seg(enter, i * 0.09, i * 0.09 + 0.55)); // 下からすべり込む
  const align = smooth(seg(tidy, 0.08 + i * 0.07, 0.62 + i * 0.07)); // そろう
  const stack = smooth(seg(tools, i * 0.02, 0.38 + i * 0.02)); // 1か所に重なる
  const spread = smooth(seg(tools, 0.4 + i * 0.05, 0.78 + i * 0.05)); // 道具になって広がる
  const tie = smooth(seg(plans, i * 0.02, 0.34 + i * 0.02)); // もう一度重なって、束になる
  const land = smooth(seg(plans, 0.5 + i * 0.03, 0.84 + i * 0.03)); // 階段のいちばん上に載る

  const mix = (k: 0 | 1 | 2 | 3) => {
    const middle = k === 0 || k === 1 ? gather[k] : neat[k];
    const spreadOut = lerp(lerp(lerp(messy[k], neat[k], align), middle, stack), tool[k], spread);
    return lerp(lerp(spreadOut, bundle[k], tie), step[k], land);
  };
  /* 動いている間だけ、持ち上げたように少し大きくする */
  const lift = 1 + 0.05 * Math.sin(Math.PI * align) + 0.05 * Math.sin(Math.PI * spread);

  return {
    x: mix(0),
    y: mix(1) + (1 - rise) * 420,
    tilt: mix(2) + (1 - rise) * (i % 2 ? 10 : -10),
    scale: mix(3) * lift,
    turn: smooth(seg(align, 0.2, 0.8)) + (hasTool ? smooth(seg(spread, 0.1, 0.75)) : 0),
    z: tie > 0.5 ? z[3] : spread > 0.42 ? z[2] : align > 0.5 ? z[1] : z[0],
    opacity: hasTool ? 1 : 1 - seg(spread, 0.55, 0.9),
  };
}

export function noteState(i: number, { enter, tidy }: Progress): PaperState {
  const { at, z } = NOTES[i];
  const stick = smooth(seg(enter, 0.5 + i * 0.1, 0.9 + i * 0.1)); // 紙より遅れて貼られる
  const peel = smooth(seg(tidy, 0.02 + i * 0.05, 0.3 + i * 0.05)); // はがれて消える
  return {
    x: at[0] + 50 * peel,
    y: at[1] - 70 * peel - 40 * (1 - stick),
    tilt: at[2] + 14 * peel,
    scale: 1,
    turn: 0,
    z,
    opacity: stick * (1 - peel),
  };
}

export function keepState(i: number, { plans }: Progress): PaperState {
  const { bundle, at, z } = KEEPS[i];
  const late = (1 - i) * 0.06; // レポートが先、メモがあと
  const slide = smooth(seg(plans, 0.22 + late, 0.5 + late)); // 束の後ろから、すべり出る
  const land = smooth(seg(plans, 0.5 + i * 0.03, 0.82 + i * 0.03)); // 階段に載る
  const mix = (k: 0 | 1 | 2 | 3) => lerp(lerp(KEEP_FROM[k], bundle[k], slide), at[k], land);
  return { x: mix(0), y: mix(1), tilt: mix(2), scale: mix(3), turn: 0, z, opacity: slide > 0 ? 1 : 0 };
}

/* ===== スマホ ===== */
/*
  場面2の紙の山。幅 780・高さ 850 の下絵での、中心の位置と傾き。
  画面の幅に合わせて小さくするのは paper-scroll.ts
*/
export const PILE_WIDTH = 780;
export const PILE_HEIGHT = 850;
export const PILE: { face: FaceName; at: [x: number, y: number, tilt: number] }[] = [
  { face: 'messyProposal', at: [200, 150, -7] },
  { face: 'messyFile', at: [420, 330, 4] },
  { face: 'messyCompany', at: [560, 150, 6] },
  { face: 'noteLatest', at: [660, 320, 9] },
  { face: 'messyScreen', at: [510, 620, -4] },
  { face: 'noteColor', at: [680, 740, 7] },
  { face: 'messyDraft', at: [150, 530, -6] },
];

/* 山の紙。k（0〜1）で、下からすべり込む */
export function pileState(i: number, k: number): PaperState {
  const [x, y, tilt] = PILE[i].at;
  const rest = 1 - smooth(k);
  return {
    x,
    y: y + rest * 160,
    tilt: tilt + rest * (i % 2 ? 9 : -9),
    scale: 1,
    turn: 0,
    z: i,
    opacity: Math.min(1, (1 - rest) * 3),
  };
}

/* 場面3と4の、言葉ごとに1枚ある紙。k（0〜1）で、傾きが直りながら裏返る */
export function singleState(i: number, k: number, size: { w: number; h: number; from: number; lean: number }): PaperState {
  const t = smooth(k);
  const side = i % 2 ? 1 : -1;
  return {
    x: size.w / 2,
    y: size.h / 2,
    tilt: side * lerp(5.5, size.lean, t), // 場面4の道具は、少しだけ傾いたまま置く
    scale: lerp(size.from, 1, t), // 裏返る前の面が大きくても、はみ出さないようにする
    turn: t,
    z: 0,
    opacity: 1,
  };
}

/*
  場面5で、言葉の左に置く紙。メモ、レポート、道具4枚の束（広い画面の階段のいちばん上と、同じ重なり方）。
  w・h は、束ごとの下絵の大きさ。k（0〜1）で、重なった状態から開く
*/
const TOOLS = PAPERS.filter(({ faces }) => faces.length > 2).sort((a, b) => a.z[3] - b.z[3]);
export const STACKS: { w: number; h: number; papers: { face: FaceName; at: Pose }[] }[] = [
  { w: 216, h: 264, papers: [{ face: 'memo', at: [108, 132, -3, 1] }] },
  { w: 266, h: 286, papers: [{ face: 'report', at: [133, 143, 2, 1] }] },
  {
    w: 284,
    h: 212,
    /* 階段の上の束を、左上が (0, 0) の下絵に移す */
    papers: TOOLS.map(({ faces, at: { 3: [x, y, tilt, scale] } }) => ({
      face: faces[2],
      at: [x - 976, y - 158, tilt, scale],
    })),
  },
];
export function stackState(group: number, i: number, k: number): PaperState {
  const { w, h, papers } = STACKS[group];
  const [x, y, tilt, scale] = papers[i].at;
  const t = smooth(k);
  return {
    x: lerp(w / 2, x, t),
    y: lerp(h / 2, y, t) + (1 - t) * h * 0.3,
    tilt: tilt * t,
    scale,
    turn: 0,
    z: i,
    opacity: 1, // 現れるときの透明度は、束ごとにまとめて変える（paper-scroll.ts）
  };
}

/* ===== 糸 ===== */
/*
  場面2（紙の後ろでよれる）・場面3（横に張る）・場面4（下から上へ抜ける）・場面5（階段）の形。
  階段の最後の小さな輪は「04 見直す」を表す。
  両端は画面のずっと外（FAR）に置く。形が変わる途中でも、糸の端が画面に入ってこない
*/
const FAR = 900;
export const YARN_SHAPES = [
  `M600 ${-FAR}L600 0C600 90 470 60 560 190S1010 120 1040 260S690 330 710 450S1110 470 1080 590S690 540 650 660S700 790 720 900L720 ${900 + FAR}`,
  `M${-FAR} 306L${1440 + FAR} 306`,
  `M720 ${900 + FAR}L720 900C720 810 620 700 700 560S940 290 1030 190S1300 130 1300 0L1300 ${-FAR}`,
  `M${-FAR} 640L0 640C150 646 360 652 455 640C530 628 470 512 560 506C690 500 800 516 905 504C985 492 915 372 1010 366` +
    `C1120 360 1230 376 1305 352C1385 322 1372 228 1310 236C1252 246 1290 330 1440 322L${1440 + FAR} 322`,
];
/* 糸が、場面2で画面の上端を通る横の位置 */
export const YARN_IN = 600;

/*
  いまの糸の形。4つの形の、同じ番号の点どうしの間を取る（4つとも点の数は同じ）。
  pluck：張った糸を、指ではじいたときの揺れの大きさ（px）。よれているときは効かない
*/
export function yarnPoints([messy, tight, loose, stairs]: Point[][], { tidy, tools, plans }: Progress, pluck: number): Point[] {
  const pull = smooth(seg(tidy, 0.05, 0.72)); // 両側へ引かれて張る
  const release = smooth(seg(tools, 0.1, 0.85)); // ゆるんで、下から上へ抜ける形になる
  const climb = smooth(seg(plans, 0.3, 0.84)); // 階段になる
  const points = messy.map((p, i): Point => {
    const wave = pluck * pull * (1 - release) * Math.sin((i / (messy.length - 1)) * Math.PI * 3);
    return [
      lerp(lerp(lerp(p[0], tight[i][0], pull), loose[i][0], release), stairs[i][0], climb),
      lerp(lerp(lerp(p[1], tight[i][1], pull), loose[i][1], release), stairs[i][1], climb) + wave,
    ];
  });
  /*
    階段に変わる途中は、2つの形の角が混ざって、糸がとがって見えるところができる。
    前後の点との平均を取って丸める。変わり始めと変わり終わりでは 0 なので、形は変わらない
  */
  const reach = Math.round(9 * Math.sin(Math.PI * climb));
  if (!reach) return points;
  return points.map((p, i) => {
    const r = Math.min(reach, i, points.length - 1 - i);
    if (!r) return p;
    let x = 0;
    let y = 0;
    for (let j = i - r; j <= i + r; j++) {
      x += points[j][0];
      y += points[j][1];
    }
    return [x / (2 * r + 1), y / (2 * r + 1)];
  });
}

/* 点をつないだ線にする */
export const toPath = (points: Point[]) =>
  points.length < 2 ? '' : `M${points.map((p) => `${n(p[0])} ${n(p[1])}`).join('L')}`;

/*
  線のうち、高さ top から bottom までの部分を切り出す（top に −Infinity を渡すと、上は切らない）。
  切り口にちょうどの高さの点を足す。足さないと、点の間隔（約12px）のぶん、前後の糸との間がすき間になる
*/
export function cut(points: Point[], top: number, bottom: number): Point[] {
  const at = (i: number, y: number): Point => {
    const [a, b] = [points[i - 1], points[i]];
    return [lerp(a[0], b[0], seg(y, a[1], b[1])), y];
  };
  const from = points.findIndex((p) => p[1] >= top);
  if (from < 0 || bottom <= top) return [];
  const to = points.findIndex((p, i) => i >= from && p[1] > bottom);
  const end = to < 0 ? points.length : to;
  return [...(from ? [at(from, top)] : []), ...points.slice(from, end), ...(to < 0 ? [] : [at(to, bottom)])];
}
