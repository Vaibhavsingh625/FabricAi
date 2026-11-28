/* FabricAI geometry engine.
   Units: mm. D, d, A, B are OUTSIDE dimensions; patterns are developed on the
   mean (centre-line) diameter, i.e. (d - E), (D - E) ... which reproduces the
   reference app: D=220 d=168 h=150 E=4  ->  P = pi*(168-4) = 515.22,
   lengths 40.00 / 76.68 for 12 divisions and 40.00 / 56.52 / 76.68 for 8. */

export type Fitting = 'straight' | 'inclined' | 'rect';
export type Inputs = { D: number; d: number; h: number; alpha: number; A: number; B: number; E: number; N: number };

export type Pt = [number, number];
export type Seg = { pts: Pt[]; kind: 'cut' | 'fold' | 'guide' };
export type Label = { x: number; y: number; text: string; size?: number; anchor?: 'start' | 'middle' | 'end' };
export type Dim = { a: Pt; b: Pt; text: string; side?: 1 | -1 };
export type Drawing = { segs: Seg[]; labels: Label[]; dims: Dim[] };

export type DivSet = { n: number; A: number; vals: number[] }; // vals[0..n/2] = stations 1..n/2+1
export type Result = {
  kind: Fitting;
  P: number;                       // developed circumference / circle perimeter (mean)
  sets: DivSet[];                  // wolf mouth tables
  extra: { label: string; value: number }[]; // rectangle-to-round tables
  drawing: Drawing;
  note: string;
};

export const defaults: Record<Fitting, Inputs> = {
  straight: { D: 220, d: 168, h: 150, alpha: 45, A: 300, B: 200, E: 4, N: 8 },   // reference benchmark
  inclined: { D: 220, d: 168, h: 300, alpha: 45, A: 300, B: 200, E: 4, N: 12 },
  rect:     { D: 150, d: 168, h: 200, alpha: 45, A: 300, B: 200, E: 4, N: 12 },
};

const rad = (d: number) => (d * Math.PI) / 180;
const fin = (...v: number[]) => v.every(Number.isFinite);

/* ---------------------------------------------------------------- wolf mouth */
function wolfLen(kind: Fitting, p: Inputs, phi: number): number {
  const R = p.D / 2, r = (p.d - p.E) / 2;
  const root = Math.sqrt(Math.max(0, R * R - r * r * Math.sin(phi) ** 2));
  if (kind === 'straight') return p.h - root;
  const a = rad(p.alpha), s = Math.sin(a);
  // h = vertical height (main axis -> centre of the branch end face)
  return p.h / s - (root + r * Math.cos(phi) * Math.cos(a)) / s;
}

function checkWolf(kind: Fitting, p: Inputs) {
  if (!fin(p.D, p.d, p.h, p.E, p.N) || (kind === 'inclined' && !fin(p.alpha))) throw new Error('Fill in every field with a number.');
  if (p.D <= 0 || p.d <= 0 || p.h <= 0) throw new Error('D, d and h must be greater than zero.');
  if (p.E < 0 || p.E >= p.d) throw new Error('Wall thickness E must be 0 or more and smaller than d.');
  if ((p.d - p.E) / 2 > p.D / 2) throw new Error('Branch (d − E) cannot be larger than the main pipe D.');
  if (!Number.isInteger(p.N) || p.N < 4 || p.N % 2 || p.N > 120) throw new Error('Nº of parts must be an even whole number from 4 to 120.');
  if (kind === 'inclined' && (p.alpha < 10 || p.alpha > 90)) throw new Error('Angle α must be between 10° and 90°.');
}

function wolfSet(kind: Fitting, p: Inputs, n: number): DivSet {
  const P = Math.PI * (p.d - p.E);
  const vals = Array.from({ length: n / 2 + 1 }, (_, i) => wolfLen(kind, p, (2 * Math.PI * i) / n));
  return { n, A: P / n, vals };
}

function wolfDrawing(kind: Fitting, p: Inputs, n: number): Drawing {
  const rm = (p.d - p.E) / 2, P = 2 * Math.PI * rm, A = P / n;
  const S = 360, curve: Pt[] = Array.from({ length: S + 1 }, (_, k) => {
    const phi = (2 * Math.PI * k) / S; return [rm * phi, wolfLen(kind, p, phi)];
  });
  const H = Math.max(...curve.map(c => c[1]));
  const segs: Seg[] = [{ pts: curve, kind: 'cut' }, { pts: [[0, 0], [P, 0]], kind: 'cut' }];
  const labels: Label[] = [];
  for (let i = 0; i <= n; i++) {
    const phi = (2 * Math.PI * i) / n, x = i * A, st = i <= n / 2 ? i : n - i;
    segs.push({ pts: [[x, 0], [x, wolfLen(kind, p, phi)]], kind: 'fold' });
    labels.push({ x, y: H * 0.045, text: String(st + 1), size: 15, anchor: 'middle' });
  }
  return { segs, labels, dims: [{ a: [0, 0], b: [P, 0], text: 'P', side: -1 }, { a: [0, wolfLen(kind, p, 0)], b: [A, wolfLen(kind, p, 0)], text: 'A', side: 1 }] };
}

/* ------------------------------------------------------- rectangle to round */
type V3 = [number, number, number];
const dist3 = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function rectRound(p: Inputs): Result {
  if (!fin(p.D, p.h, p.A, p.B, p.E, p.N)) throw new Error('Fill in every field with a number.');
  if (p.D <= 0 || p.h <= 0 || p.A <= 0 || p.B <= 0) throw new Error('D, h, A and B must be greater than zero.');
  if (p.E < 0 || p.E >= Math.min(p.D, p.A, p.B)) throw new Error('Wall thickness E must be 0 or more and smaller than D, A and B.');
  if (!Number.isInteger(p.N) || p.N < 8 || p.N % 4 || p.N > 120) throw new Error('Nº of parts must be a multiple of 4, from 8 to 120.');

  const N = p.N, n = N / 4, a = (p.A - p.E) / 2, b = (p.B - p.E) / 2, rho = (p.D - p.E) / 2;
  // vertices: 0..3 rectangle corners (CCW from top-right), 4.. circle points (angle 2*pi*j/N)
  const corner: V3[] = [[a, b, 0], [-a, b, 0], [-a, -b, 0], [a, -b, 0]];
  const circ = (j: number): V3 => { const t = (2 * Math.PI * (j % N)) / N; return [rho * Math.cos(t), rho * Math.sin(t), p.h]; };
  const pos = (id: number): V3 => (id < 4 ? corner[id] : circ(id - 4));
  const P = (j: number) => 4 + (j % N);

  // triangle strip: flat(side s), fan at corner s ... around the whole transition
  const tris: [number, number, number][] = [];
  for (let s = 0; s < 4; s++) {
    tris.push([(s + 3) % 4, s, P(s * n)]);                                   // flat triangle on side s
    for (let j = s * n; j < (s + 1) * n; j++) tris.push([s, P(j), 4 + ((j + 1) % N)]); // fan at corner s
  }
  // keep the closing circle vertex distinct from P0 so the seam opens up
  const last = tris[tris.length - 1]; last[2] = 4 + N;
  const posX = (id: number): V3 => (id === 4 + N ? circ(0) : pos(id));

  // unfold
  type Placed = { ids: number[]; xy: Map<number, Pt>; shared: Set<string> };
  const placed: Placed[] = [];
  const key = (u: number, v: number) => (u < v ? `${u}-${v}` : `${v}-${u}`);
  tris.forEach((t, k) => {
    const xy = new Map<number, Pt>(), shared = new Set<string>();
    if (k === 0) {
      const [i0, i1, i2] = t, d01 = dist3(posX(i0), posX(i1)), d02 = dist3(posX(i0), posX(i2)), d12 = dist3(posX(i1), posX(i2));
      const x = (d01 * d01 + d02 * d02 - d12 * d12) / (2 * d01);
      xy.set(i0, [0, 0]); xy.set(i1, [d01, 0]); xy.set(i2, [x, Math.sqrt(Math.max(0, d02 * d02 - x * x))]);
    } else {
      const prev = placed[k - 1], common = t.filter(id => prev.ids.includes(id)), w = t.find(id => !common.includes(id))!;
      const [u, v] = common, pu = prev.xy.get(u)!, pv = prev.xy.get(v)!, pw = prev.ids.find(id => !common.includes(id))!;
      const duv = dist3(posX(u), posX(v)), duw = dist3(posX(u), posX(w)), dvw = dist3(posX(v), posX(w));
      const ex: Pt = [(pv[0] - pu[0]) / duv, (pv[1] - pu[1]) / duv], nx: Pt = [-ex[1], ex[0]];
      const prevThird = prev.xy.get(pw)!, side = Math.sign((prevThird[0] - pu[0]) * nx[0] + (prevThird[1] - pu[1]) * nx[1]) || 1;
      const xw = (duv * duv + duw * duw - dvw * dvw) / (2 * duv), yw = Math.sqrt(Math.max(0, duw * duw - xw * xw));
      xy.set(u, pu); xy.set(v, pv);
      xy.set(w, [pu[0] + ex[0] * xw - side * nx[0] * yw, pu[1] + ex[1] * xw - side * nx[1] * yw]);
      shared.add(key(u, v)); prev.shared.add(key(u, v));
    }
    placed.push({ ids: t, xy, shared });
  });

  // orient: put the rectangle edge (corners) below the circle edge and centre it
  const allCorner: Pt[] = [], allCirc: Pt[] = [];
  placed.forEach(pl => pl.xy.forEach((q, id) => (id < 4 ? allCorner : allCirc).push(q)));
  const mean = (a: Pt[]): Pt => [a.reduce((s, q) => s + q[0], 0) / a.length, a.reduce((s, q) => s + q[1], 0) / a.length];
  const mc = mean(allCorner), mt = mean(allCirc);
  const ang = Math.PI / 2 - Math.atan2(mt[1] - mc[1], mt[0] - mc[0]), cs = Math.cos(ang), sn = Math.sin(ang);
  const rot = (q: Pt): Pt => [(q[0] - mc[0]) * cs - (q[1] - mc[1]) * sn, (q[0] - mc[0]) * sn + (q[1] - mc[1]) * cs];

  const segs: Seg[] = [], labels: Label[] = [];
  placed.forEach((pl, k) => {
    const [i0, i1, i2] = pl.ids;
    ([[i0, i1], [i1, i2], [i2, i0]] as [number, number][]).forEach(([u, v]) => {
      const isShared = pl.shared.has(key(u, v));
      segs.push({ pts: [rot(pl.xy.get(u)!), rot(pl.xy.get(v)!)], kind: isShared ? 'fold' : 'cut' });
    });
    // label the generators of the first fan (corner 0): g0 .. g(n)
    if (k >= 1 && k <= n) {
      const c = pl.ids.find(id => id === 0), q = pl.ids.find(id => id >= 4)!;
      if (c !== undefined) {
        const m1 = rot(pl.xy.get(0)!), m2 = rot(pl.xy.get(q)!);
        labels.push({ x: m1[0] + (m2[0] - m1[0]) * 0.72, y: m1[1] + (m2[1] - m1[1]) * 0.72, text: `g${k - 1}`, size: 14, anchor: 'middle' });
      }
    }
  });
  { const pl = placed[n], m1 = rot(pl.xy.get(0)!), m2 = rot(pl.xy.get(4 + n)!);
    labels.push({ x: m1[0] + (m2[0] - m1[0]) * 0.72, y: m1[1] + (m2[1] - m1[1]) * 0.72, text: `g${n}`, size: 14, anchor: 'middle' }); }

  const g = Array.from({ length: n + 1 }, (_, j) => ({ label: `g${j}  (corner → point ${j + 1})`, value: dist3(corner[0], circ(j)) }));
  const extra = [
    ...g,
    { label: `Rectangle side A − E`, value: 2 * a },
    { label: `Rectangle side B − E`, value: 2 * b },
    { label: `Circle chord c (1/${N} of circle)`, value: dist3(circ(0), circ(1)) },
  ];
  return {
    kind: 'rect', P: 2 * Math.PI * rho, sets: [], extra, drawing: { segs, labels, dims: [] },
    note: `Triangulated development (${tris.length} flat triangles), seam on the edge corner 4 → point 1. Thick lines = cut/seam edges, thin lines = fold edges. Circle is approximated by ${N} chords, so use more parts for a rounder result.`,
  };
}

/* ------------------------------------------------------------------- public */
export function calculate(kind: Fitting, p: Inputs): Result {
  if (kind === 'rect') return rectRound(p);
  checkWolf(kind, p);
  const sets = [wolfSet(kind, p, p.N)];
  if (p.N !== 12) sets.push(wolfSet(kind, p, 12));
  const minLen = Math.min(...sets.flatMap(s => s.vals));
  if (minLen <= 0) throw new Error(kind === 'straight' ? 'h must be larger than D/2 so the branch clears the main pipe.' : 'h is too small for this angle — the branch end would sit inside the main pipe.');
  return {
    kind, P: Math.PI * (p.d - p.E), sets, extra: [], drawing: wolfDrawing(kind, p, p.N),
    note: kind === 'straight'
      ? 'Branch axis crosses the main axis at 90°. h = height from the main-pipe axis to the top of the branch. Pattern is developed on the branch mean diameter (d − E).'
      : 'Branch axis crosses the main axis at angle α. h = vertical height from the main-pipe axis to the centre of the branch end. Station 1 is the shortest generator. Pattern is developed on the branch mean diameter (d − E).',
  };
}

/* ------------------------------------------------------------------ outputs */
const F = (v: number) => v.toFixed(2);
export { F as fmt };

export function toSvg(dr: Drawing, width = 900): string {
  const xs: number[] = [], ys: number[] = [];
  dr.segs.forEach(s => s.pts.forEach(q => { xs.push(q[0]); ys.push(q[1]); }));
  dr.dims.forEach(d => { xs.push(d.a[0], d.b[0]); ys.push(d.a[1], d.b[1]); });
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const span = Math.max(x1 - x0, 1e-6), padPx = 46;
  const k = (width - 2 * padPx) / span;
  const hasDims = dr.dims.length > 0;
  const topPad = padPx + (hasDims ? 22 : 0), botPad = padPx + (hasDims ? 28 : 0);
  const height = Math.min(Math.max((y1 - y0) * k + topPad + botPad, 160), 1400);
  const X = (x: number) => padPx + (x - x0) * k, Y = (y: number) => height - botPad - (y - y0) * k;
  const style = { cut: 'stroke="#111" stroke-width="3.2"', fold: 'stroke="#111" stroke-width="1"', guide: 'stroke="#888" stroke-width="1" stroke-dasharray="6 4"' };
  const path = (s: Seg) => `<polyline points="${s.pts.map(q => `${X(q[0]).toFixed(1)},${Y(q[1]).toFixed(1)}`).join(' ')}" fill="none" stroke-linejoin="round" stroke-linecap="round" ${style[s.kind]}/>`;
  const arrow = (x: number, y: number, dx: number) => `<path d="M${x} ${y} l${dx * 11} -3.5 v7 z" fill="#fff" stroke="#111" stroke-width="1"/>`;
  const dims = dr.dims.map(d => {
    const ax = X(d.a[0]), bx = X(d.b[0]);
    const y = d.side === 1 ? Y(d.a[1]) - 26 : Y(d.a[1]) + 30;
    return `<g><line x1="${ax}" y1="${Y(d.a[1]) + (d.side === 1 ? -4 : 4)}" x2="${ax}" y2="${y + (d.side === 1 ? 6 : -6)}" stroke="#111" stroke-width="1"/><line x1="${bx}" y1="${Y(d.b[1]) + (d.side === 1 ? -4 : 4)}" x2="${bx}" y2="${y + (d.side === 1 ? 6 : -6)}" stroke="#111" stroke-width="1"/><line x1="${ax}" y1="${y}" x2="${bx}" y2="${y}" stroke="#111" stroke-width="1"/>${arrow(ax, y, 1)}${arrow(bx, y, -1)}<text x="${(ax + bx) / 2}" y="${y + (d.side === 1 ? -6 : 17)}" text-anchor="middle" font-family="Arial" font-size="15" fill="#111">${d.text}</text></g>`;
  }).join('');
  const labels = dr.labels.map(l => `<text x="${X(l.x)}" y="${Y(l.y)}" text-anchor="${l.anchor ?? 'middle'}" font-family="Arial" font-weight="700" font-size="${l.size ?? 12}" fill="#111" stroke="#fff" stroke-width="3" paint-order="stroke">${l.text}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height.toFixed(0)}" width="${width}" height="${height.toFixed(0)}"><rect width="100%" height="100%" fill="#fff"/>${dr.segs.map(path).join('')}${dims}${labels}</svg>`;
}

export function toDxf(dr: Drawing): string {
  const layer = { cut: 'CUT', fold: 'FOLD', guide: 'GUIDE' };
  const ent = dr.segs.map(s => s.pts.length === 2
    ? `0\nLINE\n8\n${layer[s.kind]}\n10\n${s.pts[0][0].toFixed(4)}\n20\n${s.pts[0][1].toFixed(4)}\n30\n0\n11\n${s.pts[1][0].toFixed(4)}\n21\n${s.pts[1][1].toFixed(4)}\n31\n0`
    : `0\nPOLYLINE\n8\n${layer[s.kind]}\n66\n1\n70\n0\n` + s.pts.map(q => `0\nVERTEX\n8\n${layer[s.kind]}\n10\n${q[0].toFixed(4)}\n20\n${q[1].toFixed(4)}\n30\n0`).join('\n') + '\n0\nSEQEND\n8\n' + layer[s.kind]);
  const txt = dr.labels.map(l => `0\nTEXT\n8\nLABELS\n10\n${l.x.toFixed(4)}\n20\n${l.y.toFixed(4)}\n30\n0\n40\n${(l.size ?? 12) * 0.6}\n1\n${l.text}`);
  return `0\nSECTION\n2\nENTITIES\n${[...ent, ...txt].join('\n')}\n0\nENDSEC\n0\nEOF\n`;
}

export function toCsv(r: Result): string {
  const rows: string[] = ['Item,Value_mm', `P,${F(r.P)}`];
  r.sets.forEach(s => { rows.push(`${s.n} divisions: A,${F(s.A)}`); s.vals.forEach((v, i) => rows.push(`${s.n} divisions: ${i + 1},${F(v)}`)); });
  r.extra.forEach(e => rows.push(`"${e.label}",${F(e.value)}`));
  return rows.join('\n');
}

export function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type })), a = document.createElement('a');
  a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
