// 手描きのペン。トップの絵（糸をほどく手）に合わせた線と形を、SVG で描く。
// ・線は檳榔子染、角は丸く、塗りは平らで影なし。線は少しだけたわみ、角は少しだけずれる
// ・ゆがみは seed（種になる数）から決まる。同じ seed なら、いつビルドしても同じ形になる

/* 色。値は tokens.css にある */
const COLORS = {
  ink: 'var(--color-text)',
  base: 'var(--color-bg)',
  surface: 'var(--color-surface)',
  accent: 'var(--color-accent)',
  yellow: 'var(--color-highlight)',
  skin: 'var(--color-skin)',
  paper: 'var(--color-paper)',
};
export type Color = keyof typeof COLORS;

export interface Style {
  fill?: Color;
  width?: number; // 線の太さ。0 なら線を引かない
  dash?: string; // 破線
  radius?: number; // 四角の角の丸み
}
type Point = [number, number];

const f = (v: number) => v.toFixed(1); // SVG に書く数字。小数第1位まで

export function createPen(seed: number) {
  /* −1〜1 の、ばらついた数を順に返す（同じ seed なら同じ並び） */
  let state = seed * 7919 + 13;
  const random = () => ((state = (state * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const shapes: string[] = [];

  const path = (d: string, { fill, width = 2.2, dash }: Style = {}) => {
    shapes.push(
      `<path d="${d}" fill="${fill ? COLORS[fill] : 'none'}"` +
        /* --t は、紙を小さく置くときに線が細くなりすぎないための倍率（paper-scroll.ts が入れる。ふだんは 1） */
        (width ? ` style="stroke-width:calc(${width}px*var(--t,1))"` : ' stroke="none"') +
        (dash ? ` stroke-dasharray="${dash}"` : '') +
        '/>',
    );
  };

  /* a から b への、少したわんだ線。長いほど大きくたわむ（2.6px まで） */
  const edge = ([x1, y1]: Point, [x2, y2]: Point) => {
    const length = Math.hypot(x2 - x1, y2 - y1) || 1;
    const bend = Math.min(2.6, 0.5 + length * 0.007);
    const nx = -(y2 - y1) / length;
    const ny = (x2 - x1) / length;
    const p = random() * bend;
    const q = random() * bend;
    return (
      `C${f(x1 + (x2 - x1) * 0.33 + nx * p)} ${f(y1 + (y2 - y1) * 0.33 + ny * p)}` +
      ` ${f(x1 + (x2 - x1) * 0.67 + nx * q)} ${f(y1 + (y2 - y1) * 0.67 + ny * q)} ${f(x2)} ${f(y2)}`
    );
  };
  const move = ([x, y]: Point) => `M${f(x)} ${f(y)}`;
  /* 点を順につないで閉じた形 */
  const closed = (points: Point[]) =>
    `${move(points[0])}${points.map((p, i) => edge(p, points[(i + 1) % points.length])).join('')}Z`;

  const line = (x1: number, y1: number, x2: number, y2: number, style?: Style) =>
    path(move([x1, y1]) + edge([x1, y1], [x2, y2]), style);

  const rect = (x: number, y: number, w: number, h: number, style: Style = {}) => {
    const slip = () => random() * Math.min(1.8, 0.4 + Math.min(w, h) * 0.012); // 角のずれ
    const r = style.radius ?? 0;
    if (!r) {
      path(
        closed([
          [x + slip(), y + slip()],
          [x + w + slip(), y + slip()],
          [x + w + slip(), y + h + slip()],
          [x + slip(), y + h + slip()],
        ]),
        style,
      );
      return;
    }
    /* 角の丸い四角：辺の端の8点を決め、角だけを曲線でつなぐ */
    const p: Point[] = [
      [x + r, y + slip()],
      [x + w - r, y + slip()],
      [x + w + slip(), y + r],
      [x + w + slip(), y + h - r],
      [x + w - r, y + h + slip()],
      [x + r, y + h + slip()],
      [x + slip(), y + h - r],
      [x + slip(), y + r],
    ];
    const k = r * 0.45;
    const corner = (a: Point, b: Point, to: Point) =>
      `C${f(a[0])} ${f(a[1])} ${f(b[0])} ${f(b[1])} ${f(to[0])} ${f(to[1])}`;
    path(
      move(p[0]) +
        edge(p[0], p[1]) +
        corner([x + w - k, p[1][1]], [p[2][0], y + k], p[2]) +
        edge(p[2], p[3]) +
        corner([p[3][0], y + h - k], [x + w - k, p[4][1]], p[4]) +
        edge(p[4], p[5]) +
        corner([x + k, p[5][1]], [p[6][0], y + h - k], p[6]) +
        edge(p[6], p[7]) +
        corner([p[7][0], y + k], [x + k, p[0][1]], p[0]) +
        'Z',
      style,
    );
  };

  return {
    path,
    line,
    rect,

    /* 紙の端まで塗る色の帯。紙のふちと線が二重にならないよう、境目の1本だけを引く */
    band(x: number, y: number, w: number, h: number, fill: Color, side: 'left' | 'right' | 'bottom') {
      path(`M${x} ${y}H${x + w}V${y + h}H${x}Z`, { fill, width: 0 });
      if (side === 'right') line(x + w, y + 1, x + w, y + h - 1);
      if (side === 'left') line(x, y + 1, x, y + h - 1);
      if (side === 'bottom') line(x + 1, y + h, x + w - 1, y + h);
    },

    circle(cx: number, cy: number, r: number, style?: Style) {
      const start = random() * 6;
      const points = Array.from({ length: 24 }, (_, i) => {
        const t = (i / 24) * Math.PI * 2;
        const wobble = r + r * 0.025 * (Math.sin(2 * t + start) + 0.6 * Math.sin(3 * t));
        return `${f(cx + wobble * Math.cos(t))} ${f(cy + wobble * Math.sin(t))}`;
      });
      path(`M${points.join('L')}Z`, style);
    },

    triangle(cx: number, cy: number, r: number, style?: Style) {
      path(
        closed([
          [cx + random(), cy - r],
          [cx + r, cy + r * 0.85],
          [cx - r, cy + r * 0.85 + random()],
        ]),
        style,
      );
    },

    /* 題名の代わりの、走り書きの波線 */
    wave(x: number, y: number, w: number, height: number, step: number, width = 2.8) {
      const count = Math.max(2, Math.round(w / step));
      let d = move([x, y]);
      let [px, py] = [x, y];
      for (let i = 1; i <= count; i++) {
        const nx = x + (w * i) / count;
        const ny = y + random() * 0.8;
        const swing = (i % 2 ? -1 : 1) * height * (0.75 + random() * 0.35) * 1.3;
        d += `C${f(px + step * 0.35)} ${f(py + swing)} ${f(nx - step * 0.35)} ${f(ny + swing)} ${f(nx)} ${f(ny)}`;
        [px, py] = [nx, ny];
      }
      path(d, { width });
    },

    /* トップの糸と同じ、くるくるした線 */
    curl(x: number, y: number, w: number, r: number, loops: number, width = 1.8) {
      const count = loops * 16;
      const points = Array.from({ length: count + 1 }, (_, i) => {
        const t = (i / 16) * Math.PI * 2;
        return `${f(x + (w * i) / count - r * Math.sin(t))} ${f(y - r * (1 - Math.cos(t)))}`;
      });
      path(`M${points.join('L')}`, { width });
    },

    /* 文章の代わりの線を、上から順に並べる。ratios は、幅 w に対する1本ずつの長さ */
    lines(x: number, y: number, w: number, ratios: number[], gap: number, width = 1.8) {
      ratios.forEach((ratio, i) => line(x, y + i * gap, x + w * ratio, y + i * gap + random() * 0.8, { width }));
    },

    /* 描いた順に重ねた SVG の中身 */
    done: () => shapes.join(''),
  };
}

export type Pen = ReturnType<typeof createPen>;
