/*
  場面6「淡間について」の絵の計算。両手が左右から、相談メモへ寄る。
  座標は幅 470・高さ 340 の下絵のもの（sections/AboutWorks.astro の SVG と同じ）。
  手はファーストビューの絵と同じ形（scripts/untangle.ts）を、1.5倍にして使う。
*/
import { lerp, n } from './thread';

/* k：0 で離れていて、1 で紙に寄りきる。travel：手が左右から動いてくる距離 */
export function holdState(k: number, travel = 150) {
  const away = 1 - k;
  return {
    memo: `translate(240 ${n(160 + 70 * away)}) rotate(${n(-3 - 6 * away)}) scale(1.1) translate(-100 -125)`,
    /* 最後の translate は、ファーストビューの絵の中での手の位置を、左上に戻すため */
    left: `translate(${n(66 - travel * away)} ${n(142 + 30 * away)}) scale(1.5) translate(-125 -145)`,
    right: `translate(${n(314 + travel * away)} ${n(182 + 50 * away)}) scale(1.5) translate(-325 -257)`,
    memoOpacity: Math.min(1, lerp(0, 4, k)),
    handOpacity: Math.min(1, lerp(0, 3, k)),
  };
}
