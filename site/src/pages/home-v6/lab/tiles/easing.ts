import { svg, lerp, type Tile } from '../runtime';

/* 03 Easing:一条 cubic-bezier 缓动曲线,小点沿着曲线走,右边的方块照着这条曲线真的动一遍。
   鼠标:横向位置就是时间,像拖时间轴;每进来一次换一条曲线(曲线会自己变形过去)。 */
const SET: [number, number, number, number][] = [[0.65, 0, 0.35, 1], [0.34, 1.56, 0.64, 1], [0.22, 1, 0.36, 1], [0.6, -0.28, 0.74, 0.05]];
const NAME = ['in-out', 'back-out', 'ease-out', 'anticipate'];
const VIOLET = '#7C5CFF';
export const easing: Tile = {
  id: 'easing', medium: 'Easing', tool: 'CSS', roles: [1],
  mount(ctx) {
    const s = svg('svg', { viewBox: '0 0 100 100', class: 't-svg t-easing' }, ctx.el);
    const X0 = 12, X1 = 72, Y0 = 74, Y1 = 30;      // 曲线画在这个框里;y 往上是 1,上下留出回弹的余量
    svg('path', { d: `M${X0} ${Y1 - 16} V${Y0} H${X1 + 2}`, fill: 'none', stroke: 'currentColor', 'stroke-width': 0.7, opacity: 0.35 }, s);
    svg('path', { d: `M${X0} ${Y1} H${X1}`, fill: 'none', stroke: 'currentColor', 'stroke-width': 0.6, 'stroke-dasharray': '1.5 2.5', opacity: 0.3 }, s);
    svg('path', { d: `M88 ${Y0} V${Y1}`, stroke: 'currentColor', 'stroke-width': 0.6, 'stroke-dasharray': '1.5 2.5', opacity: 0.3 }, s);
    const arms = svg('path', { fill: 'none', stroke: 'currentColor', 'stroke-width': 0.7, opacity: 0.5 }, s);
    const curve = svg('path', { fill: 'none', stroke: VIOLET, 'stroke-width': 2.4, 'stroke-linecap': 'round' }, s);
    const k1 = svg('circle', { r: 2, fill: 'var(--bg)', stroke: 'currentColor', 'stroke-width': 0.9 }, s);
    const k2 = svg('circle', { r: 2, fill: 'var(--bg)', stroke: 'currentColor', 'stroke-width': 0.9 }, s);
    const guide = svg('path', { fill: 'none', stroke: VIOLET, 'stroke-width': 0.6, opacity: 0.5 }, s);
    const dot = svg('circle', { r: 3.2, fill: VIOLET, stroke: 'var(--bg)', 'stroke-width': 1.2 }, s);
    const block = svg('rect', { x: 83, width: 10, height: 10, rx: 3, fill: VIOLET }, s);
    let cur = [...SET[0]], to = 0, n = 0;
    const X = (v: number) => lerp(X0, X1, v), Y = (v: number) => lerp(Y0, Y1, v);
    const B = (a: number, b: number, t: number) => { const u = 1 - t; return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t; };
    return {
      enter() { to = (to + 1) % SET.length; },
      frame(t, dt) {
        let moving = false;
        for (let i = 0; i < 4; i++) { const d = SET[to][i] - cur[i]; if (Math.abs(d) > 0.002) { cur[i] += d * Math.min(1, dt * 9); moving = true; } else cur[i] = SET[to][i]; }
        const [a, b, c, d] = cur;
        curve.setAttribute('d', `M${X(0)} ${Y(0)} C${X(a).toFixed(2)} ${Y(b).toFixed(2)} ${X(c).toFixed(2)} ${Y(d).toFixed(2)} ${X(1)} ${Y(1)}`);
        arms.setAttribute('d', `M${X(0)} ${Y(0)} L${X(a).toFixed(2)} ${Y(b).toFixed(2)} M${X(1)} ${Y(1)} L${X(c).toFixed(2)} ${Y(d).toFixed(2)}`);
        k1.setAttribute('cx', X(a).toFixed(2)); k1.setAttribute('cy', Y(b).toFixed(2));
        k2.setAttribute('cx', X(c).toFixed(2)); k2.setAttribute('cy', Y(d).toFixed(2));
        /* 时间 u:自己播(走 1.3 秒、停半秒、再来),鼠标在上面时由横向位置决定 */
        const ph = (t % 2.1) / 1.3, auto = Math.min(1, ph);
        const u = lerp(auto, Math.min(1, Math.max(0, (ctx.p.x * 50 + 50 - X0) / (X1 - X0))), ctx.k);
        let lo = 0, hi = 1;                      // 解 x(s) = u
        for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (B(a, c, m) < u) lo = m; else hi = m; }
        const y = B(b, d, (lo + hi) / 2);
        dot.setAttribute('cx', X(u).toFixed(2)); dot.setAttribute('cy', Y(y).toFixed(2));
        guide.setAttribute('d', `M${X(u).toFixed(2)} ${Y(y).toFixed(2)} H83`);
        block.setAttribute('y', (Y(y) - 5).toFixed(2));
        if (++n % 6 === 0) ctx.read(ctx.over ? NAME[to] : '');
        return moving;
      },
    };
  },
};
