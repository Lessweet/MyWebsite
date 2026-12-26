import { svg, type Tile } from '../runtime';

/* 02 Vector:一条钢笔曲线,带锚点和手柄,外面是选中框,还有一枚带名字的协作光标 —— 画布上每天看到的那套东西。
   鼠标:抓着中间那个锚点的手柄走,曲线、选中框跟着实时变,尺寸写在格子右下角。 */
const BLUE = '#0D99FF';
export const vector: Tile = {
  id: 'vector', medium: 'Vector', tool: 'Figma', roles: [0],
  mount(ctx) {
    const s = svg('svg', { viewBox: '0 0 100 100', class: 't-svg t-vector' }, ctx.el);
    const A = [16, 68], B = [50, 44], C = [84, 60];
    const box = svg('rect', { fill: 'none', stroke: BLUE, 'stroke-width': 0.7 }, s);
    const path = svg('path', { fill: 'none', stroke: 'currentColor', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, s);
    const arm = svg('path', { fill: 'none', stroke: BLUE, 'stroke-width': 0.7 }, s);
    const corners = [0, 1, 2, 3].map(() => svg('rect', { width: 3.6, height: 3.6, fill: '#fff', stroke: BLUE, 'stroke-width': 0.7 }, s));
    const anchors = [A, B, C].map((p, i) => svg('rect', { x: p[0] - 2.3, y: p[1] - 2.3, width: 4.6, height: 4.6, fill: i === 1 ? BLUE : '#fff', stroke: BLUE, 'stroke-width': 0.9 }, s));
    void anchors;
    const k1 = svg('circle', { r: 2, fill: '#fff', stroke: BLUE, 'stroke-width': 0.9 }, s);
    const k2 = svg('circle', { r: 2, fill: '#fff', stroke: BLUE, 'stroke-width': 0.9 }, s);
    const cur = svg('g', { class: 't-cursor' }, s);
    svg('path', { d: 'M0 0 L0 11.5 L3.2 8.6 L5.4 13.4 L7.4 12.5 L5.3 7.8 L9.4 7.6 Z', fill: '#FF4D8D', stroke: '#fff', 'stroke-width': 0.9, 'stroke-linejoin': 'round' }, cur);
    svg('rect', { x: 8, y: 12, width: 23, height: 8.6, rx: 4.3, fill: '#FF4D8D' }, cur);
    const nm = svg('text', { x: 19.5, y: 18.2, 'font-size': 5.4, 'font-weight': 600, fill: '#fff', 'text-anchor': 'middle' }, cur);
    nm.textContent = 'Toren';

    let n = 0;
    const cub = (a: number, b: number, c: number, d: number, t: number) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
    return {
      frame(t) {
        /* 手柄:自己摆的时候绕锚点来回摆;鼠标来了就跟鼠标(限制在格子里) */
        const an = -0.55 + Math.sin(t * 1.5) * 0.62, len = 21 + Math.sin(t * 2.3) * 3;
        const ax = B[0] + Math.cos(an) * len, ay = B[1] + Math.sin(an) * len;
        const mx = Math.max(8, Math.min(92, 50 + ctx.p.x * 50)), my = Math.max(6, Math.min(86, 50 + ctx.p.y * 50));
        const hx = ax + (mx - ax) * ctx.k, hy = ay + (my - ay) * ctx.k;
        const ix = 2 * B[0] - hx, iy = 2 * B[1] - hy;                       // 对面的手柄镜像
        const a1 = [A[0] + 12, A[1] - 20], c1 = [C[0] - 8, C[1] + 16];
        path.setAttribute('d', `M${A} C${a1} ${ix.toFixed(2)},${iy.toFixed(2)} ${B} C${hx.toFixed(2)},${hy.toFixed(2)} ${c1} ${C}`);
        arm.setAttribute('d', `M${ix.toFixed(2)},${iy.toFixed(2)} L${hx.toFixed(2)},${hy.toFixed(2)}`);
        k1.setAttribute('cx', ix.toFixed(2)); k1.setAttribute('cy', iy.toFixed(2));
        k2.setAttribute('cx', hx.toFixed(2)); k2.setAttribute('cy', hy.toFixed(2));
        /* 选中框:沿两段曲线取点量出来的外接框 */
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (let i = 0; i <= 16; i++) {
          const u = i / 16;
          for (const [px, py] of [[cub(A[0], a1[0], ix, B[0], u), cub(A[1], a1[1], iy, B[1], u)], [cub(B[0], hx, c1[0], C[0], u), cub(B[1], hy, c1[1], C[1], u)]]) {
            x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
          }
        }
        x0 -= 3; y0 -= 3; x1 += 3; y1 += 3;
        box.setAttribute('x', x0.toFixed(2)); box.setAttribute('y', y0.toFixed(2)); box.setAttribute('width', (x1 - x0).toFixed(2)); box.setAttribute('height', (y1 - y0).toFixed(2));
        [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach(([x, y], i) => { corners[i].setAttribute('x', (x - 1.8).toFixed(2)); corners[i].setAttribute('y', (y - 1.8).toFixed(2)); });
        if (++n % 4 === 0) ctx.read(ctx.over ? `${Math.round((x1 - x0) * 2.4)} × ${Math.round((y1 - y0) * 2.4)}` : '');
        cur.setAttribute('transform', `translate(${(hx + 1.5).toFixed(2)} ${(hy + 1.5).toFixed(2)})`);
      },
    };
  },
};
