/* 站标,以及从它算出来的所有几何。首屏每一种做法都从这里拿同一个形。

   这个形是「构造」出来的:20 个圆的并集(外圈 12 个 = 12 个瓣,内圈 6 个围出中间的孔,另有 2 个补缝)。
   圆心和半径是对着原来手描的站标(docs/favicon-mark.svg)一个瓣一个瓣拟合出来的,和原形的重合度 98.5%。
   轮廓正好是 12 段外弧 + 6 段孔弧 = 18 个锚点(补缝的 2 个圆完全埋在里面,不露头)。
   好处:轮廓全是正圆弧,没有一个多余的锚点;每一行文字能排多宽、一个点在不在形里,都能直接算,不用查图。

   舞台坐标:正方形 [-1, 1] × [-1, 1],y 向下。站标居中,半高 = FIT。 */

export type V = [number, number];
export const FIT = 0.74;

/* 圆心 x、y 和半径(站标自己的单位:中心在原点,半高 = 1) */
const RAW: [number, number, number][] = [
  [0.2907, -0.824, 0.1694], [0.5511, -0.5591, 0.2065], [0.6636, -0.3046, 0.1968], [0.5941, 0.1077, 0.2738],
  [0.5058, 0.5382, 0.2271], [0.2176, 0.7775, 0.1746], [-0.1341, 0.7679, 0.2321], [-0.5018, 0.6401, 0.2296],
  [-0.6003, 0.1868, 0.2677], [-0.5548, -0.268, 0.2649], [-0.2862, -0.5928, 0.277], [0.0409, -0.7318, 0.2682],
  [-0.0697, -0.5062, 0.2769], [-0.3926, -0.2167, 0.2838], [-0.2513, 0.244, 0.2104], [0.1557, 0.4401, 0.2997],
  [0.3947, 0.0777, 0.2434], [0.3384, -0.3034, 0.2435],
  [-0.2431, 0.4856, 0.2286], [0.3162, -0.5941, 0.17],
];
/** 设计单位:站标高 1000。舞台坐标 × U = 设计单位(标注里的数都用它,窗口多大都是同一个数) */
export const U = 500 / FIT;
/** ring:0 外圈(瓣),1 内圈(围出孔),2 补缝 */
export interface Disc { x: number; y: number; r: number; ring: 0 | 1 | 2 }
export const DISCS: Disc[] = RAW.map(([x, y, r], i) => ({ x: x * FIT, y: y * FIT, r: r * FIT, ring: i < 12 ? 0 : i < 18 ? 1 : 2 }));
/** 站标的外接框(舞台坐标) */
export const BOX = {
  x0: Math.min(...DISCS.map((c) => c.x - c.r)), x1: Math.max(...DISCS.map((c) => c.x + c.r)),
  y0: Math.min(...DISCS.map((c) => c.y - c.r)), y1: Math.max(...DISCS.map((c) => c.y + c.r)),
};
/** 孔的中心(舞台坐标) */
export const HOLE: V = [0.007 * FIT, -0.036 * FIT];

/** 到轮廓的距离:外面为正(准确),里面为负(近似:到最近一个圆的边) */
export const sd = (x: number, y: number) => { let m = 9; for (const c of DISCS) m = Math.min(m, Math.hypot(x - c.x, y - c.y) - c.r); return m; };
/** 一条水平线 y 和形相交的几段 [x0, x1](从左到右,已合并);grow 把每个圆的半径加一点(负的 = 往里收) */
export function spans(y: number, grow = 0): [number, number][] {
  const s: [number, number][] = [];
  for (const c of DISCS) { const r = c.r + grow, dy = y - c.y; if (r > 0 && Math.abs(dy) < r) { const h = Math.sqrt(r * r - dy * dy); s.push([c.x - h, c.x + h]); } }
  s.sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const q of s) { const l = out[out.length - 1]; if (l && q[0] <= l[1]) l[1] = Math.max(l[1], q[1]); else out.push([q[0], q[1]]); }
  return out;
}

/** 轮廓上的一段圆弧:第 disc 个圆上,角度从 a0 到 a1(弧度,顺时针,a1 > a0) */
export interface Arc { disc: number; a0: number; a1: number; p0: V; p1: V; len: number }
const TAU = Math.PI * 2;
function build(D: { x: number; y: number; r: number }[]): Arc[][] {
  const arcs: Arc[] = [];
  D.forEach((c, i) => {
    /* 被别的圆盖住的角度区间 */
    const cov: [number, number][] = [];
    let buried = false;
    D.forEach((o, j) => {
      if (i === j) return;
      const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy);
      if (d >= c.r + o.r || d <= c.r - o.r) return;
      if (d <= o.r - c.r) { buried = true; return; }
      const phi = Math.atan2(dy, dx), al = Math.acos((c.r * c.r + d * d - o.r * o.r) / (2 * c.r * d));
      let a = phi - al, b = phi + al;
      a = ((a % TAU) + TAU) % TAU; b = a + 2 * al;
      if (b > TAU) { cov.push([a, TAU], [0, b - TAU]); } else cov.push([a, b]);
    });
    if (buried) return;
    cov.sort((p, q) => p[0] - q[0]);
    const merged: [number, number][] = [];
    for (const q of cov) { const l = merged[merged.length - 1]; if (l && q[0] <= l[1] + 1e-9) l[1] = Math.max(l[1], q[1]); else merged.push([q[0], q[1]]); }
    /* 露在外面的 = 盖住的区间之间的空当 */
    const at = (t: number): V => [c.x + c.r * Math.cos(t), c.y + c.r * Math.sin(t)];
    for (let k = 0; k < merged.length; k++) {
      const a0 = merged[k][1], nx = merged[(k + 1) % merged.length][0], a1 = k + 1 < merged.length ? nx : nx + TAU;
      if (a1 - a0 > 1e-6) arcs.push({ disc: i, a0, a1, p0: at(a0), p1: at(a1), len: (a1 - a0) * c.r });
    }
  });
  /* 首尾相接,串成圈 */
  const loops: Arc[][] = [], left = arcs.slice();
  while (left.length) {
    const loop = [left.shift()!];
    for (;;) {
      const e = loop[loop.length - 1].p1;
      let best = -1, bd = 1e-4;
      left.forEach((a, k) => { const d = Math.hypot(a.p0[0] - e[0], a.p0[1] - e[1]); if (d < bd) { bd = d; best = k; } });
      if (best < 0) break;
      loop.push(left.splice(best, 1)[0]);
    }
    loops.push(loop);
  }
  const span = (l: Arc[]) => Math.max(...l.map((a) => a.p0[0])) - Math.min(...l.map((a) => a.p0[0]));
  return loops.sort((a, b) => span(b) - span(a));
}
/** 轮廓:[外圈, 孔]。外圈顺时针,孔逆时针 */
export const LOOPS = build(DISCS);
/** 尖点(瓣和瓣相接的地方)—— 也就是这条路径上全部的锚点 */
export const CUSPS: { p: V; loop: number; disc: number }[] = LOOPS.flatMap((l, li) => l.map((a) => ({ p: a.p0, loop: li, disc: a.disc })));
const f4 = (n: number) => +n.toFixed(5);
/** 站标的 path(舞台坐标,配 viewBox="-1 -1 2 2")。全是圆弧 */
export const PATH = LOOPS.map((l) => `M${f4(l[0].p0[0])} ${f4(l[0].p0[1])}` + l.map((a) => `A${f4(DISCS[a.disc].r)} ${f4(DISCS[a.disc].r)} 0 ${a.a1 - a.a0 > Math.PI ? 1 : 0} 1 ${f4(a.p1[0])} ${f4(a.p1[1])}`).join('') + 'Z').join('');
/** 每一圈的周长 */
export const LENGTH = LOOPS.map((l) => l.reduce((s, a) => s + a.len, 0));
/** 把轮廓打成折线:每一圈大约 n 个点(按弧长均分) */
export function outline(n = 240): V[][] {
  return LOOPS.map((l, li) => {
    const pts: V[] = [];
    for (const a of l) {
      const c = DISCS[a.disc], k = Math.max(2, Math.round((a.len / LENGTH[li]) * n));
      for (let i = 0; i < k; i++) { const t = a.a0 + ((a.a1 - a.a0) * i) / k; pts.push([c.x + c.r * Math.cos(t), c.y + c.r * Math.sin(t)]); }
    }
    return pts;
  });
}
