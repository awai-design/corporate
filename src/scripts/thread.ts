// 糸と紙の計算で使う、小さな道具。画面には触らない
export type Point = [number, number];

export const lerp = (a: number, b: number, k: number) => a + (b - a) * k; // a と b の間を k（0〜1）で取る
export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v)); // 範囲におさめる
export const seg = (v: number, from: number, to: number) => clamp((v - from) / (to - from)); // v が from〜to のどこまで進んだか
export const smooth = (k: number) => k * k * (3 - 2 * k); // ゆっくり始まり、ゆっくり止まる
export const n = (v: number) => v.toFixed(1); // SVG や CSS に書く数字。小数第1位まで
