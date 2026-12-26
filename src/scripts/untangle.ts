/*
  ファーストビューの「糸をほどく」動きの計算
  絵コンテ: Figma「FV アニメーション 絵コンテ（5コマ）」（86:116）

  frame(秒) を呼ぶと、その瞬間の絵（糸の形・手の位置・四角や丸の出方）を返す。
  計算だけのファイルで、画面には触らない。こうしておくと、
  ・ブラウザ：時間を進めながら呼べば、動画のように動く
  ・Astro（サーバー側）：frame(DURATION) を呼べば、最後の絵を HTML に書き出せる
  の両方で、同じ計算を使える。

  糸がほどけて見える仕組み：
  3本の糸は、それぞれ「絡まりの部分」＋「引き出された部分」がつながった1本の線。
  引くほど、絡まりの部分を終わりのほうから短くしていく（編み物をほどくのと同じ）。
*/

type Point = [number, number];

/*
  各コマの始まる時間（秒）。
  0 絡まる → 1.2 つまむ → 1.8 引く → 2.65 分かれる → 3.4 整う → 4.6 おわり
*/
export const DURATION = 4.6;

/* 絡まりの元の線（いまの絵の「もやもや」と同じ形） */
const TANGLES = [
  'M102 184C91 166 110 139 132 153C154 168 122 208 111 187C97 161 133 128 154 142C178 160 137 205 124 188C106 163 146 121 167 143C189 168 140 218 126 199C111 177 165 143 184 158C207 177 157 224 141 208C121 189 167 131 190 146C213 161 169 207 152 197C135 187 179 139 202 157C224 175 188 217 169 209C148 201 182 151 209 169C231 184 204 218 184 214C162 210 187 174 211 185C236 197 211 226 188 218C165 210 194 190 213 202',
  'M100 165C95 146 115 141 129 150C144 160 121 180 113 164C105 146 130 132 148 142C165 153 148 179 138 160C125 136 161 124 176 143C192 164 178 184 167 169C155 154 181 136 199 150C216 163 203 188 192 180C180 171 199 150 216 165C229 175 222 184 217 188',
  'M104 192C81 174 109 154 139 176C166 197 113 224 108 197C103 172 145 141 172 166C197 191 135 232 129 202C122 174 157 135 190 160C218 182 170 232 156 209C140 182 175 155 204 175C232 195 199 229 176 211C157 195 173 165 202 168C227 171 237 195 219 207',
];
/* 2本目（真ん中の丸につながる糸）は、最後まで小さな巻き糸として残す */
const KEEP = 1;

/*
  手の輪郭。「開いた手」と「つまんだ手」の2種類。
  点の数と順番をそろえてあるので、点どうしの間を取るだけで、指がなめらかに動く。
  形を直すときも、点の数は変えないこと。
  並びは、手首 → 親指 → 人差し指 → 中指 → 薬指 → 小指 → 手首
*/
const HAND_OPEN =
  'M363 263C353 251 348 242 338 235C325 229 317 222 307 213C299 205 290 198 285 192C280 186 284 180 290 181C297 182 305 191 311 194C315 196 318 197 320 194C323 191 319 187 314 183C301 175 289 167 276 159C269 154 264 149 267 144C271 137 278 141 284 144C298 151 311 159 325 166C315 158 304 151 301 147C297 142 300 137 305 138C313 139 331 152 341 162C331 151 320 140 319 135C318 130 323 128 327 131C336 136 349 150 358 164C354 154 345 143 345 139C345 134 350 133 354 137C365 147 375 164 378 178C381 190 378 201 379 212C379 224 389 235 396 244';
const HAND_PINCH =
  'M363 263C353 251 348 242 338 235C325 229 317 222 307 213C293 206 278 188 269 170C265 162 268 156 274 158C281 162 291 184 304 191C310 194 315 193 317 190C318 187 316 186 314 183C308 168 295 158 281 157C272 157 265 153 267 147C269 141 277 140 284 142C301 144 317 152 325 166C318 152 313 138 313 132C312 126 318 124 322 129C329 137 336 149 341 162C337 148 334 133 335 127C336 121 342 121 345 127C350 138 355 151 358 164C358 153 357 143 359 138C361 133 366 134 368 139C374 151 378 164 380 178C381 190 378 201 379 212C379 224 389 235 396 244';
const numbers = (d: string) => d.match(/-?\d+\.?\d*/g)!.map(Number);
const handOpen = numbers(HAND_OPEN);
const handPinch = numbers(HAND_PINCH);
/* grip：0 で開いた手、1 でつまんだ手 */
const handOutline = (grip: number) => {
  const n = handOpen.map((v, i) => lerp(v, handPinch[i], grip).toFixed(1));
  let d = `M${n[0]} ${n[1]}`;
  for (let i = 2; i < n.length; i += 6) d += `C${n.slice(i, i + 6).join(' ')}`;
  return d;
};

/*
  手の塗りの形。輪郭の線とは別に持つ。
  手首をまっすぐ閉じると、切り落としたように見える。
  そこで、塗りを手のひら側へくぼませて終わらせ、線の端だけが少し先まで伸びるようにする
*/
export const handFill = (outline: string) => `${outline}Q370 238 363 263Z`;

/* ----- 小さな道具 ----- */
const lerp = (a: number, b: number, k: number) => a + (b - a) * k; // a と b の間を k（0〜1）で取る
const mix = (a: Point, b: Point, k: number): Point => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
/* t が from〜to のどこまで進んだかを 0〜1 で返す */
const seg = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const easeInOut = (k: number) => k * k * (3 - 2 * k); // ゆっくり始まり、ゆっくり止まる
const easeOut = (k: number) => 1 - (1 - k) ** 3; // 速く始まり、ゆっくり止まる
/* 少し行き過ぎてから戻る。糸がぴんと弾む感じを出す */
const easeOutBack = (k: number) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;

const bezier = (p: Point[], u: number): Point => {
  const v = 1 - u;
  const w = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
  return [
    w.reduce((sum, k, i) => sum + k * p[i][0], 0),
    w.reduce((sum, k, i) => sum + k * p[i][1], 0),
  ];
};

/* SVG の曲線を、細かい点の並びに変える（点にすると、途中で切ったり動かしたりできる） */
const toPoints = (d: string): Point[] => {
  const n = d.match(/-?\d+\.?\d*/g)!.map(Number);
  const c: Point[] = [];
  for (let i = 0; i < n.length; i += 2) c.push([n[i], n[i + 1]]);
  const out: Point[] = [c[0]];
  for (let i = 0; i + 3 < c.length; i += 3) {
    for (let s = 1; s <= 14; s++) out.push(bezier(c.slice(i, i + 4), s / 14));
  }
  return out;
};
const tanglePoints = TANGLES.map(toPoints);

const TAIL = 36; // 引き出された部分の点の数

export function frame(t: number) {
  /* 引く：2回に分けて引く。間に短い「ため」を入れて、手でほどいている感じにする */
  const pull = 0.6 * easeInOut(seg(t, 1.8, 2.5)) + 0.4 * easeInOut(seg(t, 2.65, 3.3));
  /* 離す：3本が弾んで広がる */
  const spring = easeOutBack(seg(t, 3.4, 4.0));
  const settle = easeInOut(seg(t, 3.4, 4.0));

  /* 絡まりの大きさと位置：引くほど小さくなる */
  const scale = lerp(lerp(1.2, 0.65, pull), 0.45, settle);
  const cx = lerp(lerp(200, 170, pull), 160, settle);
  const place = ([x, y]: Point): Point => [cx + (x - 173) * scale, 180 + (y - 180) * scale];
  const exit = place([217, 188]); // 糸が絡まりから出てくる点

  /* 右手がつまんでいる点 */
  const pinch: Point = [lerp(297, 441, pull), lerp(188, 181, pull)];
  const slack = 13 * Math.sin(Math.PI * Math.min(1, pull / 0.95)); // 糸のたるみ
  const spread = 18 * easeInOut(seg(pull, 0.6, 1)); // 3本の開き具合
  const droop = 26 * easeInOut(seg(pull, 0.6, 1)); // 引ききっても残る、糸の重みによる垂れ

  const apart = seg(pull, 0, 0.3); // つまむまでは3本を重ねて、1本の糸に見せる

  /*
    最後の3本の形（四角・丸・三角につながる）
    本物の糸のように、重みで下へ垂れる曲線にする（ぴんと張らない）
    ・sag：いちばん垂れるところで、まっすぐな線から何 px 下がるか
    ・wave：糸のよれ。sin の波を少しだけ足して、機械的な曲線に見えないようにする
  */
  const after = Math.max(0, t - 3.4);
  /* 離した直後は大きく揺れ、だんだん収まる */
  const swing = 1 + 0.5 * Math.exp(-3.5 * after) * Math.sin(9 * after) * (1 - seg(t, 4.2, DURATION));
  const goals = [
    { to: [498, 116] as Point, sag: 32, wave: 5, phase: 0.4 },
    { to: [499, 186] as Point, sag: 27, wave: -5, phase: 1.1 },
    { to: [510, 256] as Point, sag: 25, wave: 5, phase: 2 },
  ];
  const hang = (i: number, u: number): Point => {
    const { to, sag, wave, phase } = goals[i];
    const belly = Math.sin(Math.PI * u); // 両端で 0、真ん中で 1
    return [
      lerp(exit[0], to[0], u),
      lerp(exit[1], to[1], u) + belly * (sag * swing + wave * Math.sin(u * 8 + phase)),
    ];
  };

  const strands = tanglePoints.map((points, i) => {
    /* ほどく：終わりのほうから点を減らす。残す1本は減らさない */
    const undone = i === KEEP ? 0 : seg(pull, 0, i === 0 ? 0.95 : 0.8);
    const count = Math.max(1, Math.round(points.length * (1 - undone)));
    /* なくなる直前に、残りを出口へ寄せて消す */
    const gather = easeInOut(seg(undone, 0.8, 1));
    const line = points.slice(0, count).map((p) => mix(place(p), exit, gather));

    /*
      つなぎ目：ほどけている途中の点から出口までを、曲線でつなぐ。
      直前の線の向きのまま少し進んでから曲がるので、折れ目が目立たない
    */
    if (undone > 0) {
      const end = line[line.length - 1];
      const prev = line[Math.max(0, line.length - 2)];
      const reach = 5 * (1 - gather); // 直前の向きへ進む量
      const c1: Point = [end[0] + (end[0] - prev[0]) * reach, end[1] + (end[1] - prev[1]) * reach];
      const c2: Point = [exit[0] - 26 * scale * (1 - gather), exit[1] + 12 * scale * (1 - gather)];
      for (let s = 1; s <= 12; s++) line.push(bezier([end, c1, c2, exit], s / 12));
    }

    /* 引き出された部分 */
    const side = i - 1; // 上の糸 -1、真ん中 0、下の糸 1
    for (let s = 1; s <= TAIL; s++) {
      const u = s / TAIL;
      const belly = Math.sin(Math.PI * u); // 両端で 0、真ん中で 1
      const held: Point = [
        lerp(exit[0], pinch[0], u),
        lerp(exit[1], pinch[1], u) + belly * (side * (spread + 2.5 * apart) + droop + slack * Math.sin(u * 9 + side * 0.5)),
      ];
      line.push(mix(held, hang(i, u), spring));
    }

    /* 最初：線を端から描いていく */
    const drawn = easeInOut(seg(t, i * 0.1, 1 + i * 0.1));
    const shown = line.slice(0, Math.round(line.length * drawn));
    return shown.length < 2 ? '' : 'M' + shown.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
  });

  /* 手：下からふわっと入る。左手は絡まりが縮むのに合わせて少し動く */
  const enter = easeOut(seg(t, 1.2, 1.7));
  const lower = easeInOut(seg(t, 3.4, 4.0));
  /*
    つまむ・離す。
    右手：糸に届いたら閉じ、引ききったら開く
    左手：はじめは開いて絡まりを押さえ、小さくなったら、残った巻き糸の端をつまむ
  */
  const rightGrip = easeInOut(seg(t, 1.55, 1.8)) * (1 - easeInOut(seg(t, 3.35, 3.55)));
  const leftGrip = easeInOut(seg(t, 2.6, 3.1));
  const press: Point = [lerp(150, 142, pull), lerp(214, 190, pull)];
  const curlEnd = place([100, 166]);
  const left = mix(press, curlEnd, leftGrip);
  const right = mix(pinch, [326, 270], lower);
  /* 手の基準の点（位置を合わせる点）も、人差し指の先 → 指が合わさる点 へ移す */
  const hand = (p: Point, dx: number, rotate: number, flip: number, grip: number) =>
    `translate(${(p[0] + dx * (1 - enter)).toFixed(1)} ${(p[1] + 60 * (1 - enter)).toFixed(1)}) rotate(${rotate.toFixed(1)}) scale(${0.72 * flip} 0.72) translate(${lerp(-270, -271, grip).toFixed(1)} ${lerp(-143, -157, grip).toFixed(1)})`;

  /* 形：輪郭が描かれてから、色がつく。四角 → 丸 → 三角の順 */
  const shapes = [0, 1, 2].map((i) => ({
    draw: easeInOut(seg(t, 3.75 + i * 0.1, 4.15 + i * 0.1)),
    fill: seg(t, 4.05 + i * 0.1, 4.35 + i * 0.1),
  }));

  return {
    strands,
    handOpacity: enter,
    leftHand: hand(left, -30, -4, -1, leftGrip),
    leftOutline: handOutline(leftGrip),
    rightHand: hand(right, 30, lerp(14, 28, enter), 1, rightGrip),
    rightOutline: handOutline(rightGrip),
    shapes,
  };
}
