import { BOX, DISCS, HOLE } from '../core';
import { clamp, fit, inOut, layer, lerp, smooth, type Look, type Row } from '../runtime';

/* Code:一句话 → 一行 diff → 形跟着变。我现在就是这么做东西的。
   形在这里是一张点阵:每个点画不画、画多大,是拿它到轮廓的距离直接算的(轮廓 = 20 个圆的并集)。
   左边是对话:我说一句,参数改一行,点阵跟着变 —— 网格转个角度、点按到边的距离变大小、换成方的、动起来。
   不管怎么改,都还是那个形。对话是接着上一次说的(换走再回来不会从头开始)。
   鼠标:附近的点放大、变色。 */

const W = BOX.x1 - BOX.x0;
interface P { cols: number; round: number; ang: number; grad: number; wave: number }
const BASE: P = { cols: 30, round: 1, ang: 0, grad: 0, wave: 0 };
const STEPS: { say: string; minus: string; plus: string; to: P }[] = [
  { say: '把网格转 45 度', minus: 'angle 0°', plus: 'angle 45°', to: { ...BASE, ang: Math.PI / 4 } },
  { say: '越靠中间，点越大', minus: 'size: uniform', plus: 'size: by distance', to: { ...BASE, ang: Math.PI / 4, grad: 1 } },
  { say: '换成方的，再密一点', minus: 'dot: round · cols 30', plus: 'dot: square · cols 42', to: { cols: 42, round: 0.16, ang: Math.PI / 4, grad: 1, wave: 0 } },
  { say: '让它像水一样动起来', minus: 'wave: off', plus: 'wave: on', to: { cols: 42, round: 0.16, ang: Math.PI / 4, grad: 1, wave: 1 } },
  { say: '好，回到最开始', minus: 'angle · size · dot · wave', plus: 'reset', to: BASE },
];
const LEN = 3.1;                          // 每一句占多久(秒)
const sd = (x: number, y: number) => { let m = 9; for (const d of DISCS) { const v = Math.hypot(x - d.x, y - d.y) - d.r; if (v < m) m = v; } return m; };

export const code: Look = {
  id: 'code', name: 'Code', tool: 'Claude Code · 对话', role: 3, hold: 9.6,
  mount(ctx) {
    const c = layer(ctx.el, 'canvas', 'mk-cv');
    const g = c.getContext('2d')!;
    const coarse = !window.matchMedia('(hover: hover)').matches;
    let clock = 0, cells = 0;
    return {
      frame(t, dt, now) {
        fit(c, ctx, 1, 1600);
        if (t >= 0 && !ctx.reduced) clock += dt;
        const T = ctx.reduced ? LEN * 0.95 : clock, n = STEPS.length;
        const si = Math.floor(T / LEN) % n, u = T - Math.floor(T / LEN) * LEN, st = STEPS[si], prev = STEPS[(si + n - 1) % n].to;
        /* 这一句:打字 0 ~ 0.7s,想一下,1.0s 出 diff,参数 1.0 ~ 2.1s 变过去 */
        const say = [...st.say], typed = say.slice(0, Math.floor(clamp(u / 0.7) * say.length)).join('');
        const e = inOut((u - 1.0) / 1.1);
        const p: P = { cols: lerp(prev.cols, st.to.cols, e), round: lerp(prev.round, st.to.round, e), ang: lerp(prev.ang, st.to.ang, e), grad: lerp(prev.grad, st.to.grad, e), wave: lerp(prev.wave, st.to.wave, e) };
        const S = ctx.size / 2, sc = c.width / ctx.size;
        g.setTransform(sc, 0, 0, sc, 0, 0);
        g.clearRect(0, 0, ctx.size, ctx.size);
        const cell = W / p.cols, ca = Math.cos(p.ang), sa = Math.sin(p.ang), m = Math.ceil(1.12 / cell);
        const px = ctx.p.x, py = ctx.p.y, k = ctx.k;
        cells = 0;
        g.fillStyle = ctx.ink;
        for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) {
          const x = (i * ca - j * sa) * cell, y = (i * sa + j * ca) * cell;
          if (x < BOX.x0 - cell || x > BOX.x1 + cell || y < BOX.y0 - cell || y > BOX.y1 + cell) continue;
          const d = sd(x, y);
          /* 贴着轮廓的半格里,点慢慢收小到没有 —— 边是一圈由大到小的点,不是一圈碎渣 */
          let v = smooth(cell * 0.12, -cell * 0.5, d);
          if (v <= 0.3) continue;                    // 小于三成的不画:边上不留碎渣
          if (p.grad > 0) v *= lerp(1, 0.34 + 0.86 * Math.sqrt(clamp(-d / 0.17)), p.grad);
          if (p.wave > 0) v *= 1 + 0.34 * p.wave * Math.sin(Math.hypot(x - HOLE[0], y - HOLE[1]) * 19 - now * 3.2);
          const near = k * smooth(0.24, 0.02, Math.hypot(x - px, y - py));
          const s = Math.min(cell * S * 0.98 * (1 + near * 0.5), cell * S * 0.8 * v * (1 + near * 0.6));
          if (s < 0.7) continue;
          cells++;
          if (near > 0.04) g.fillStyle = `color-mix(in srgb, #FF611A ${Math.round(near * 100)}%, ${ctx.ink})`;
          g.beginPath();
          if (p.ang) { g.save(); g.translate((x + 1) * S, (y + 1) * S); g.rotate(p.ang); g.roundRect(-s / 2, -s / 2, s, s, (s / 2) * p.round); g.restore(); }
          else g.roundRect((x + 1) * S - s / 2, (y + 1) * S - s / 2, s, s, (s / 2) * p.round);
          g.fill();
          if (near > 0.04) g.fillStyle = ctx.ink;
        }
        const state = `cols ${Math.round(p.cols)} · ${Math.round((p.ang * 180) / Math.PI)}° · ${cells} 点`;
        ctx.read(`cols ${Math.round(p.cols)} · ${cells} dots`);
        /* 新的一行 diff 出来之前,上一句的那两行还留着(淡一点)—— 像终端里往上滚的历史,不是空两行 */
        const was = STEPS[(si + n - 1) % n], fresh = u > 1.0;
        const rows: Row[] = [
          ['›', typed + (u < 0.8 ? '▍' : ''), 'q m'],
          ['−', fresh ? st.minus : was.minus, fresh ? 'minus' : 'minus old'],
          ['+', fresh ? st.plus : was.plus, fresh ? 'plus m' : 'plus old m'],
          ['现在', state],
          ['试试', coarse ? '按住:附近的点放大' : '移动:附近的点放大', 'hint'],
        ];
        ctx.rows(rows);
      },
    };
  },
};
