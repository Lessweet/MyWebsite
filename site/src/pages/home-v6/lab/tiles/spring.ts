import { svg, type Tile } from '../runtime';

/* 11 Spring:一团果冻。外圈 16 个点,每个点用弹簧拴在自己的位置上、再和左右邻居拴在一起;
   鼠标从外面靠近会把它压出一个坑,伸进去会顶出一个包,松手以后晃几下才停。眼睛会看着鼠标。 */
const N = 16, R = 32;
export const spring: Tile = {
  id: 'spring', medium: 'Spring', tool: 'Physics', roles: [1], desk: true,
  mount(ctx) {
    const s = svg('svg', { viewBox: '0 0 100 100', class: 't-svg t-spring' }, ctx.el);
    const defs = svg('defs', {}, s);
    const g = svg('radialGradient', { id: 'jelly', cx: 0.36, cy: 0.3, r: 0.8 }, defs);
    svg('stop', { offset: 0, 'stop-color': '#9CC4FF' }, g); svg('stop', { offset: 0.55, 'stop-color': '#3F7BFF' }, g); svg('stop', { offset: 1, 'stop-color': '#1E46D8' }, g);
    const body = svg('path', { fill: 'url(#jelly)' }, s);
    const shine = svg('ellipse', { rx: 6.5, ry: 3.6, fill: '#fff', opacity: 0.55 }, s);
    const eyes = [svg('ellipse', { rx: 2.1, ry: 2.9, fill: '#0A1A4A' }, s), svg('ellipse', { rx: 2.1, ry: 2.9, fill: '#0A1A4A' }, s)];
    const r = new Float32Array(N), vel = new Float32Array(N);
    let ex = 0, ey = 0, blink = 0;
    return {
      frame(t, dtRaw) {
        const dt = Math.min(dtRaw, 0.033) || 0.016;
        /* 「手指」:鼠标在就是鼠标;轮到它自己演时,是一个绕着边缘走的看不见的手指 */
        const va = t * 2.1, vx = 50 + Math.cos(va) * (R + 5 + Math.sin(t * 3.3) * 5), vy = 50 + Math.sin(va) * (R + 5 + Math.sin(t * 3.3) * 5);
        const fx = vx + (50 + ctx.p.x * 50 - vx) * ctx.k, fy = vy + (50 + ctx.p.y * 50 - vy) * ctx.k;
        const power = Math.max(ctx.h, ctx.k);
        let energy = 0;
        for (let step = 0; step < 2; step++) {
          for (let i = 0; i < N; i++) {
            const a = (i / N) * Math.PI * 2, rr = R + r[i], px = 50 + Math.cos(a) * rr, py = 50 + Math.sin(a) * rr;
            const d = Math.hypot(fx - px, fy - py), push = Math.max(0, 1 - d / 26);
            const inside = Math.hypot(fx - 50, fy - 50) < rr ? 1 : -1;
            const f = push * push * inside * 1500 * power;
            const acc = -150 * r[i] - 7.5 * vel[i] + 240 * (r[(i + 1) % N] + r[(i + N - 1) % N] - 2 * r[i]) + f;
            vel[i] += acc * dt * 0.5;
          }
          for (let i = 0; i < N; i++) { r[i] = Math.max(-16, Math.min(16, r[i] + vel[i] * dt * 0.5)); energy += Math.abs(vel[i]) + Math.abs(r[i]); }
        }
        const P = Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2, rr = R + r[i]; return [50 + Math.cos(a) * rr, 50 + Math.sin(a) * rr]; });
        let d = '';
        for (let i = 0; i < N; i++) {                 // 闭合的 Catmull-Rom → 三次贝塞尔
          const p0 = P[(i + N - 1) % N], p1 = P[i], p2 = P[(i + 1) % N], p3 = P[(i + 2) % N];
          if (!i) d += `M${p1[0].toFixed(2)} ${p1[1].toFixed(2)}`;
          d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(2)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(2)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(2)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
        }
        body.setAttribute('d', d + 'Z');
        /* 眼睛看向手指,偶尔眨一下 */
        const dx = fx - 50, dy = fy - 50, dl = Math.hypot(dx, dy) || 1, look = Math.min(1, dl / 30) * 4.2 * power;
        ex += (dx / dl * look - ex) * Math.min(1, dt * 8); ey += (dy / dl * look - ey) * Math.min(1, dt * 8);
        blink = (t % 3.4) > 3.26 ? 0.12 : 1;
        eyes.forEach((e, i) => { e.setAttribute('cx', (50 + (i ? 6.4 : -6.4) + ex).toFixed(2)); e.setAttribute('cy', (48 + ey).toFixed(2)); e.setAttribute('ry', (2.9 * blink).toFixed(2)); });
        shine.setAttribute('cx', (39 + ex * 0.3).toFixed(2)); shine.setAttribute('cy', (33 + ey * 0.3 - r[12] * 0.5).toFixed(2));
        shine.setAttribute('transform', `rotate(-28 ${39} ${33})`);
        return energy > 1.2;
      },
    };
  },
};
