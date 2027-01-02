// 場面2〜6の紙の「面」。トップの手描きの絵に合わせて描く。
// 見た目は Figma「紙の絵｜トップの手描きに合わせる3案」の C（文字なし、絵だけ）。
// トップの絵の □ ○ △ を紙の中にも使い、場面をつなぐ。文字がないので、日本語と英語で同じ絵を使える。
// 紙の大きさと置き場所は、合意済みの試作のまま（位置は scripts/paper-layout.ts）。
import { createPen, type Color, type Pen } from './pen';

interface Face {
  w: number;
  h: number;
  svg: string; // <svg> の中身
}

interface PaperOptions {
  color?: Color; // 紙の地の色
  radius?: number; // 角の丸み（スマホの形の紙）
  fold?: number; // 右上の角を折る大きさ
  line?: number; // ふちの線の太さ
}

/* 紙を1枚描く。先に地を塗り、中身を描き、最後にふちの線を重ねる */
function paper(w: number, h: number, seed: number, draw: (pen: Pen) => void, options: PaperOptions = {}): Face {
  const { color = 'paper', radius, fold, line = 2.8 } = options;
  const pen = createPen(seed);
  if (fold) {
    const cut = w - fold;
    const outline = `M1 1H${cut}L${w - 1} ${fold}V${h - 1}H1Z`;
    pen.path(outline, { fill: color, width: 2.8 });
    draw(pen);
    pen.path(`M${cut} 1L${cut + 2} ${fold - 1}L${w - 1} ${fold}Z`, { fill: 'base', width: 2.4 });
    return { w, h, svg: pen.done() };
  }
  pen.rect(1, 1, w - 2, h - 2, { fill: color, width: 0, radius });
  draw(pen);
  /* 同じ seed のペンで描くと、塗りと同じゆがみのふちになる */
  const outline = createPen(seed);
  outline.rect(1, 1, w - 2, h - 2, { width: line, radius });
  return { w, h, svg: pen.done() + outline.done() };
}

const ALL_COLORS: Color[] = ['surface', 'accent', 'yellow', 'skin'];

/* そろった資料は、色と形（○ □ △）だけが違う同じ型 */
const sheet = (seed: number, color: Color, mark: (pen: Pen) => void) =>
  paper(340, 230, seed, (pen) => {
    pen.band(1, 1, 112, 228, color, 'right');
    mark(pen);
    pen.wave(138, 52, 100, 6, 13);
    pen.lines(138, 98, 164, [1, 0.92, 0.97, 0.6], 22);
  });

/* 作品の表紙。地に色を敷いた、横長の1枚 */
const cover = (seed: number, fill: Color, draw: (pen: Pen) => void): Face => {
  const pen = createPen(seed);
  pen.rect(1, 1, 328, 198, { fill });
  draw(pen);
  return { w: 330, h: 200, svg: pen.done() };
};

/* チェックの印 */
const check = (pen: Pen, x: number, y: number, size = 1) =>
  pen.path(`M${x} ${y}L${x + 6 * size} ${y + 7 * size}L${x + 17 * size} ${y - 8 * size}`, { width: 2.8 });

export const FACES = {
  /* ===== 散らかった紙（置き方も余白も、わざとばらばら） ===== */
  messyProposal: paper(360, 240, 3, (pen) => {
    pen.band(1, 1, 358, 62, 'surface', 'bottom');
    pen.wave(142, 28, 77, 5.3, 10);
    pen.lines(20, 86, 320, [1, 0.96, 1, 0.55], 22);
    pen.rect(20, 178, 90, 44, { fill: 'yellow' });
    pen.rect(126, 170, 118, 56, { fill: 'skin' });
    pen.line(262, 216, 330, 214, { width: 1.8 });
  }),
  messyCompany: paper(
    340,
    230,
    5,
    (pen) => {
      /* 会社の建物 */
      pen.rect(28, 70, 72, 118, { fill: 'paper', width: 2.4 });
      for (const y of [90, 118]) for (const x of [44, 70]) pen.rect(x, y, 14, 14, { width: 1.8 });
      pen.rect(54, 154, 20, 34, { fill: 'accent', width: 2 });
      pen.rect(100, 112, 56, 76, { fill: 'surface', width: 2.4 });
      pen.line(18, 188, 172, 189, { width: 2.4 });
      pen.wave(196, 52, 110, 6, 13);
      pen.lines(198, 92, 112, [1, 0.7, 0.9], 22);
    },
    { color: 'skin' },
  ),
  messyFile: paper(
    240,
    320,
    7,
    (pen) => {
      pen.wave(20, 30, 130, 5, 12, 2.6);
      pen.lines(20, 62, 200, [0.84, 0.95, 1], 18);
      pen.rect(20, 126, 128, 82, { fill: 'accent' });
      pen.triangle(66, 178, 24, { fill: 'yellow' });
      pen.circle(118, 152, 11, { fill: 'paper' });
      pen.lines(162, 134, 58, [1, 0.8, 1, 0.7, 0.9], 17);
      pen.lines(20, 232, 200, [1, 0.9, 1, 0.45], 20);
    },
    { fold: 34 },
  ),
  messyScreen: paper(400, 280, 9, (pen) => {
    pen.rect(40, 38, 200, 204, { fill: 'base', width: 2.4 });
    /* 写真の場所（×） */
    pen.rect(56, 56, 168, 70, { fill: 'surface' });
    pen.line(58, 58, 222, 124, { width: 1.6 });
    pen.line(222, 58, 58, 124, { width: 1.6 });
    pen.lines(56, 146, 168, [1, 0.8], 16);
    pen.rect(56, 186, 84, 32, { radius: 15, fill: 'yellow' });
    /* 寸法の線と「？」 */
    pen.line(262, 58, 262, 126);
    pen.line(254, 58, 270, 57);
    pen.line(254, 126, 270, 127);
    pen.path('M286 82C288 72 304 72 304 84C304 92 295 92 295 102', { width: 2.8 });
    pen.circle(295, 112, 1, { width: 3 });
    /* ボタンの先が、どうなるか決まっていない */
    pen.path('M142 203C180 214 214 196 250 200M240 191C244 195 248 198 251 200C247 203 243 207 241 210');
    pen.curl(266, 206, 40, 8, 3, 2);
  }),
  messyDraft: paper(
    210,
    380,
    11,
    (pen) => {
      const dashed = { width: 2, dash: '7 7' };
      pen.rect(18, 40, 174, 110, dashed);
      pen.triangle(84, 122, 24, { fill: 'yellow' });
      pen.circle(138, 80, 12, { fill: 'accent' });
      pen.line(20, 176, 136, 175, { width: 3.2 });
      pen.rect(18, 196, 174, 50, dashed);
      pen.rect(18, 258, 174, 50, dashed);
      pen.curl(40, 346, 70, 7, 4);
      pen.line(90, 18, 120, 18, { width: 2.6 });
    },
    { radius: 22 },
  ),
  /* ふせん：どれが最新？ */
  noteLatest: paper(
    170,
    160,
    13,
    (pen) => {
      pen.path('M62 58C62 34 108 32 108 62C108 82 85 80 85 104', { width: 4 });
      pen.circle(85.3, 122.5, 2, { width: 4 });
    },
    { color: 'yellow' },
  ),
  /* ふせん：色が違う */
  noteColor: paper(
    170,
    150,
    15,
    (pen) => {
      pen.circle(40, 74, 21, { fill: 'surface', width: 2.4 });
      pen.circle(130, 74, 21, { fill: 'skin', width: 2.4 });
      pen.path('M73 68L97 67M73 80L97 81M92 54L78 94', { width: 2.8 });
    },
    { color: 'accent' },
  ),

  /* ===== そろった紙 ===== */
  proposal: sheet(21, 'accent', (pen) => pen.circle(57, 116, 27, { fill: 'paper', width: 2.4 })),
  company: sheet(23, 'surface', (pen) => pen.rect(32, 90, 48, 48, { fill: 'paper', width: 2.4 })),
  plan: sheet(31, 'yellow', (pen) => pen.triangle(57, 118, 27, { fill: 'paper', width: 2.4 })),
  parts: paper(360, 300, 25, (pen) => {
    pen.band(1, 1, 358, 36, 'base', 'bottom');
    pen.circle(18, 19, 5, { fill: 'surface', width: 1.8 });
    pen.circle(34, 19, 5, { fill: 'yellow', width: 1.8 });
    pen.circle(50, 19, 5, { fill: 'accent', width: 1.8 });
    pen.rect(18, 56, 150, 82, { fill: 'surface', radius: 6 });
    pen.line(18, 156, 90, 156, { width: 1.8 });
    pen.rect(192, 56, 150, 44, { fill: 'yellow', radius: 20 });
    pen.line(232, 78, 302, 78, { width: 2.6 });
    pen.line(192, 120, 270, 120, { width: 1.8 });
    pen.line(18, 186, 342, 187, { width: 1.8 });
    ALL_COLORS.forEach((color, i) => pen.circle(36 + i * 42, 236, 16, { fill: color }));
    /* 余白の段階 */
    pen.rect(210, 220, 9, 32, { fill: 'accent', width: 1.8 });
    pen.rect(232, 220, 18, 32, { fill: 'accent', width: 1.8 });
    pen.rect(262, 220, 32, 32, { fill: 'accent', width: 1.8 });
  }),
  /* 「試作の下書き」の破線が、できあがった画面になる */
  prototype: paper(
    210,
    380,
    33,
    (pen) => {
      pen.path('M1.5 23Q1.5 1 23 1H187Q209.5 1 209.5 23V150H1.5Z', { fill: 'accent', width: 0 });
      pen.line(3, 150, 207, 150);
      pen.line(90, 18, 120, 18, { width: 2.6 });
      pen.triangle(88, 112, 30, { fill: 'yellow', width: 2.4 });
      pen.circle(146, 66, 14, { fill: 'paper', width: 2.4 });
      pen.line(20, 178, 136, 177, { width: 3.2 });
      pen.lines(20, 204, 170, [1, 0.9, 0.6], 20);
      pen.line(20, 268, 190, 269, { width: 1.8 });
      pen.lines(20, 290, 170, [0.8], 20);
      pen.rect(20, 312, 170, 44, { fill: 'yellow', radius: 20 });
      pen.line(70, 334, 140, 334, { width: 2.6 });
    },
    { radius: 22 },
  ),

  /* ===== 道具 ===== */
  /* ルール：書体、色、ものさし */
  rules: paper(320, 400, 27, (pen) => {
    pen.path('M34 142L74 40L114 142M50 106L98 105', { width: 4 });
    pen.path(
      'M160 142L186 76L212 142M170 118L202 118M262 104C240 92 228 112 234 128C242 146 262 138 264 118M264 98C262 118 262 132 270 142',
      { width: 3 },
    );
    ALL_COLORS.forEach((color, i) => pen.rect(28 + i * 68, 206, 58, 82, { fill: color }));
    pen.rect(28, 326, 264, 40, { fill: 'paper' });
    for (let i = 1; i < 16; i++) {
      pen.line(28 + i * 16.5, 327, 28 + i * 16.5, i % 4 ? 338 : 348, { width: 1.6 });
    }
  }),
  /* Figmaテンプレート：同じ型の表紙 */
  template: paper(460, 280, 29, (pen) => {
    pen.band(310, 1, 149, 278, 'surface', 'left');
    pen.triangle(384, 140, 38, { fill: 'yellow', width: 2.6 });
    pen.wave(34, 70, 170, 9, 20, 3);
    pen.wave(34, 118, 120, 9, 20, 3);
    pen.lines(34, 172, 230, [1, 0.92, 0.6], 24);
  }),
  /* 社内ガイドライン：左は言葉づかい（吹き出し）、右は守ること */
  guide: paper(500, 320, 35, (pen) => {
    pen.band(1, 1, 249, 318, 'skin', 'right');
    pen.path('M76 84C74 72 82 68 92 68L188 67C198 67 203 73 203 82L204 138C204 148 198 153 188 153L128 153L104 176L106 153L92 153C81 153 76 148 76 138Z', { fill: 'paper', width: 2.6 });
    pen.wave(96, 98, 88, 5, 11);
    pen.lines(96, 124, 88, [0.7], 20);
    pen.wave(76, 224, 120, 7, 15, 3);
    pen.lines(76, 256, 120, [0.8], 20);
    [62, 148, 234].forEach((y, i) => {
      pen.circle(294, y, 15, { fill: (['accent', 'yellow', 'surface'] as const)[i] });
      check(pen, 287, y, 0.8);
      pen.line(326, y - 8, 326 + [110, 84, 130][i], y - 8, { width: 3 });
      pen.lines(326, y + 14, 140, [1, 0.7], 18);
    });
  }),
  /* AI制作フロー：頼むと3案が出て、1つを選ぶ */
  flow: paper(480, 300, 37, (pen) => {
    pen.rect(28, 26, 424, 50, { fill: 'base', radius: 22 });
    pen.wave(54, 52, 190, 4.5, 11, 2.4);
    pen.circle(426, 51, 15, { fill: 'yellow' });
    pen.path('M426 59L426 43M419 50L426 43L433 50', { width: 2.2 });
    const colors = ['accent', 'surface', 'yellow'] as const;
    colors.forEach((color, i) => {
      const x = 28 + i * 146;
      const picked = i === 1; // まん中の案を選んだところ
      pen.rect(x, 100, 132, 150, { fill: 'paper', width: picked ? 4 : 1.8 });
      pen.rect(x + 11, 111, 110, 72, { fill: color, width: 1.8 });
      pen.lines(x + 12, 204, 106, [0.95, 0.6], 20);
    });
    pen.circle(83, 147, 18, { fill: 'paper' });
    pen.rect(213, 131, 32, 32, { fill: 'paper' });
    pen.triangle(375, 149, 19, { fill: 'paper' });
    pen.circle(302, 250, 17, { fill: 'accent', width: 2.4 });
    check(pen, 294, 250, 0.9);
  }),

  /* ===== 手元に残るもの ===== */
  /* 相談メモ：話したこと（吹き出し）と、次に進む方向（矢印） */
  memo: paper(
    200,
    250,
    39,
    (pen) => {
      pen.path('M26 24C70 21 116 22 160 24C166 24 168 27 168 32C169 44 169 56 168 68C167 74 165 76 160 76C130 78 100 78 72 77L56 93L57 77C46 78 36 78 26 77C20 76 18 73 18 68C17 56 17 44 18 32C18 27 20 24 26 24Z', { fill: 'skin', width: 1.6 });
      pen.wave(40, 50, 104, 4, 10, 1.9);
      pen.lines(24, 118, 152, [1, 0.9, 0.96, 0.55], 16, 1.4);
      pen.line(24, 188, 176, 188, { width: 1.4 });
      pen.path('M26 218C38 216 48 216 60 218M52 212L60 218L52 224', { width: 1.8 });
      pen.wave(74, 218, 78, 4, 10, 1.9);
    },
    { line: 2.2 },
  ),
  /* 棚卸しレポート：3枚綴り。見つかったことを、大きい順に並べる */
  report: (() => {
    const pen = createPen(41);
    pen.rect(13, 2, 235, 259, { fill: 'paper', width: 1.6 });
    pen.rect(8, 6, 235, 259, { fill: 'paper', width: 1.6 });
    pen.rect(1, 10, 237, 259, { fill: 'paper', width: 0 });
    pen.band(2, 11, 54, 257, 'surface', 'right');
    pen.rect(1, 10, 237, 259);
    for (const y of [40, 92, 188, 240]) pen.line(20, y, 36, y, { width: 1.6 });
    pen.wave(76, 42, 104, 4, 10, 1.9);
    pen.lines(76, 68, 138, [1, 0.7], 16, 1.4);
    (['accent', 'yellow', 'skin'] as const).forEach((fill, i) => {
      pen.circle(86, 118 + i * 46, 10, { fill, width: 1.5 });
      pen.rect(106, 110 + i * 46, [110, 79, 50][i], 17, { fill, width: 1.4 });
    });
    pen.line(76, 242, 168, 242, { width: 1.4 });
    return { w: 250, h: 270, svg: pen.done() };
  })(),

  /* ===== 場面6「つくったもの」の表紙 ===== */
  /* AIと業務の仕組み：□ ○ △ が、まん中の書類を囲んで回る */
  coverLoop: cover(43, 'surface', (pen) => {
    pen.path('M165 46C232 46 246 82 240 112C232 160 100 162 90 112C84 80 100 46 165 46Z', { width: 1.5 });
    pen.rect(146, 82, 38, 38, { fill: 'paper', width: 1.6 });
    pen.wave(152, 101, 26, 4, 7, 1.9);
    pen.circle(165, 46, 17, { fill: 'accent', width: 1.5 });
    pen.triangle(242, 117, 19, { fill: 'yellow', width: 1.5 });
    pen.rect(72, 100, 34, 34, { fill: 'skin', width: 1.5 });
  }),
  /* 知見を集める仕組み：重なった資料から、虫めがねで見つける */
  coverResearch: cover(45, 'accent', (pen) => {
    for (const [x, y] of [[52, 46], [84, 62], [116, 78]]) pen.rect(x, y, 104, 86, { fill: 'paper', width: 1.5 });
    pen.wave(130, 98, 56, 4, 9, 1.9);
    pen.lines(130, 116, 76, [1, 0.8, 0.5], 14, 1.4);
    pen.path('M252 140L282 170', { width: 5 });
    pen.circle(230, 114, 31, { fill: 'base', width: 2 });
    pen.triangle(230, 115, 13, { fill: 'yellow', width: 1.5 });
  }),
  /* 棚卸しレポートの見本：開いた冊子 */
  coverReport: cover(47, 'yellow', (pen) => {
    pen.rect(86, 38, 76, 128, { fill: 'paper', width: 1.7 });
    pen.rect(163, 38, 78, 128, { fill: 'paper', width: 1.7 });
    pen.wave(98, 60, 46, 4, 8, 1.9);
    pen.lines(98, 80, 50, [1, 0.8, 0.95, 0.5], 14, 1.4);
    pen.rect(98, 136, 44, 16, { fill: 'surface', width: 1.3 });
    (['accent', 'skin', 'surface'] as const).forEach((fill, i) =>
      pen.rect(176, 62 + i * 32, [48, 36, 24][i], 15, { fill, width: 1.3 }),
    );
  }),
  /* このサイトの仕組み：画面の中の、書体と色 */
  coverSite: cover(49, 'skin', (pen) => {
    pen.rect(64, 36, 204, 132, { fill: 'paper', width: 1.9 });
    pen.line(65, 58, 267, 58, { width: 1.4 });
    (['surface', 'yellow', 'accent'] as const).forEach((fill, i) => pen.circle(78 + i * 13, 47, 3.6, { fill, width: 1.2 }));
    pen.path('M82 104L96 72L110 104M87 93L105 93', { width: 2 });
    ALL_COLORS.forEach((fill, i) => pen.rect(132 + i * 30, 74, 23, 30, { fill, width: 1.3 }));
    pen.lines(82, 126, 164, [1, 0.7], 16, 1.4);
  }),
} satisfies Record<string, Face>;

export type FaceName = keyof typeof FACES;
