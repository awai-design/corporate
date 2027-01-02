/*
  場面2〜4の、紙と糸の位置の計算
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
  at: [Pose, Pose, Pose]; // 場面2、3、4での位置
  gather: Point; // 場面3と4の間で、いったん1か所に重なるときの位置
  z: [number, number, number]; // 重なりの順番。大きいほど手前
}

/* 紙は最後まで、この5枚を使い回す（ワンカットに見せるため。場面ごとに出し入れしない） */
export const PAPERS: PaperPlan[] = [
  {
    faces: ['messyProposal', 'proposal', 'template'],
    at: [[740, 200, -7, 1], [270, 471, 0, 1], [885, 440, 2, 0.9]],
    gather: [715, 595],
    z: [1, 5, 8],
  },
  {
    faces: ['messyFile', 'plan'],
    at: [[930, 390, 4, 1], [330, 411, 0, 1], [800, 560, 0, 0.9]],
    gather: [745, 565],
    z: [2, 3, 1],
  },
  {
    faces: ['messyCompany', 'company', 'guide'],
    at: [[1010, 165, 6, 1], [300, 441, 0, 1], [912, 701, 3, 0.9]],
    gather: [730, 580],
    z: [3, 4, 7],
  },
  {
    faces: ['messyScreen', 'parts', 'rules'],
    at: [[860, 690, -4, 1], [780, 446, 0, 1], [520, 500, -3, 0.9]],
    gather: [760, 570],
    z: [5, 2, 6],
  },
  {
    faces: ['messyDraft', 'prototype', 'flow'],
    at: [[240, 665, -6, 1], [1152, 467, 0, 0.9], [532, 735, -2, 0.9]],
    gather: [775, 560],
    z: [7, 1, 9],
  },
];

/* ふせん。場面3へ移るときに、はがれて消える */
export const NOTES: { face: FaceName; at: [x: number, y: number, tilt: number]; z: number }[] = [
  { face: 'noteLatest', at: [1095, 330, 9], z: 4 },
  { face: 'noteColor', at: [1085, 745, 7], z: 6 },
];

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

/* 場面の進み具合（どれも 0〜1）。enter：場面2に入る　tidy：場面2→3　tools：場面3→4 */
export interface Progress {
  enter: number;
  tidy: number;
  tools: number;
}

export function paperState(i: number, { enter, tidy, tools }: Progress): PaperState {
  const { faces, at, gather, z } = PAPERS[i];
  const [messy, neat, tool] = at;
  const hasTool = faces.length > 2;
  /* 紙ごとに少しずつ遅らせて、順番に動いて見せる */
  const rise = smooth(seg(enter, i * 0.09, i * 0.09 + 0.55)); // 下からすべり込む
  const align = smooth(seg(tidy, 0.08 + i * 0.07, 0.62 + i * 0.07)); // そろう
  const stack = smooth(seg(tools, i * 0.02, 0.38 + i * 0.02)); // 1か所に重なる
  const spread = smooth(seg(tools, 0.4 + i * 0.05, 0.78 + i * 0.05)); // 道具になって広がる

  const mix = (k: 0 | 1 | 2 | 3) => {
    const middle = k === 0 || k === 1 ? gather[k] : neat[k];
    return lerp(lerp(lerp(messy[k], neat[k], align), middle, stack), tool[k], spread);
  };
  /* 動いている間だけ、持ち上げたように少し大きくする */
  const lift = 1 + 0.05 * Math.sin(Math.PI * align) + 0.05 * Math.sin(Math.PI * spread);

  return {
    x: mix(0),
    y: mix(1) + (1 - rise) * 420,
    tilt: mix(2) + (1 - rise) * (i % 2 ? 10 : -10),
    scale: mix(3) * lift,
    turn: smooth(seg(align, 0.2, 0.8)) + (hasTool ? smooth(seg(spread, 0.1, 0.75)) : 0),
    z: spread > 0.42 ? z[2] : align > 0.5 ? z[1] : z[0],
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

/* ===== 糸 ===== */
/*
  場面2（紙の後ろでよれる）・場面3（横に張る）・場面4（下から上へ抜ける）の形。
  両端は画面のずっと外（FAR）に置く。形が変わる途中でも、糸の端が画面に入ってこない
*/
const FAR = 900;
export const YARN_SHAPES = [
  `M600 ${-FAR}L600 0C600 90 470 60 560 190S1010 120 1040 260S690 330 710 450S1110 470 1080 590S690 540 650 660S700 790 720 900L720 ${900 + FAR}`,
  `M${-FAR} 306L${1440 + FAR} 306`,
  `M720 ${900 + FAR}L720 900C720 810 620 700 700 560S940 290 1030 190S1300 130 1300 0L1300 ${-FAR}`,
];
/* 糸が、場面2で画面の上端を通る横の位置と、場面4で下端を通る横の位置 */
export const YARN_IN = 600;
export const YARN_OUT = 720;

/*
  いまの糸の形。3つの形の、同じ番号の点どうしの間を取る（3つとも点の数は同じ）。
  pluck：張った糸を、指ではじいたときの揺れの大きさ（px）。よれているときは効かない
*/
export function yarnPoints([messy, tight, loose]: Point[][], { tidy, tools }: Progress, pluck: number): Point[] {
  const pull = smooth(seg(tidy, 0.05, 0.72)); // 両側へ引かれて張る
  const release = smooth(seg(tools, 0.1, 0.85)); // ゆるんで、下から上へ抜ける形になる
  return messy.map((p, i) => {
    const wave = pluck * pull * (1 - release) * Math.sin((i / (messy.length - 1)) * Math.PI * 3);
    return [
      lerp(lerp(p[0], tight[i][0], pull), loose[i][0], release),
      lerp(lerp(p[1], tight[i][1], pull), loose[i][1], release) + wave,
    ];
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
