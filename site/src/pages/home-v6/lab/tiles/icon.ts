import { svg, type Tile } from '../runtime';

/* Icon:一枚 24 栅格上的线性图标,底下是栅格和几条关键线(圆 / 方 / 横竖两种长方形)—— 做图标系统时天天对着的那张底图。
   自己演:几枚图标轮着来,线的粗细慢慢变。鼠标:横向位置就是描边粗细(1 ~ 2.6),进来一次换一枚。 */
const ICONS = [
  'M11 4.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13zM15.8 15.8L20 20',                                   // 搜索
  'M9 7.2v9.6a1 1 0 0 0 1.5.86l8-4.8a1 1 0 0 0 0-1.72l-8-4.8A1 1 0 0 0 9 7.2z',                      // 播放
  'M7 4.5h10a1 1 0 0 1 1 1V20l-6-3.6L6 20V5.5a1 1 0 0 1 1-1z',                                        // 收藏
  'M5 6.5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-5.5L8 19v-3.5H7a2 2 0 0 1-2-2z',           // 评论
];
const PINK = '#FF4D8D';
export const icon: Tile = {
  id: 'icon', medium: 'Icon', tool: '24 grid', roles: [0], desk: true,
  mount(ctx) {
    const s = svg('svg', { viewBox: '0 0 100 100', class: 't-svg t-icon' }, ctx.el);
    const g = svg('g', { transform: 'translate(8 6) scale(3.5)' }, s);       // 24 × 24 的图标坐标,放大 3.5 倍
    let d = '';
    for (let i = 0; i <= 24; i += 2) d += `M${i} 0V24M0 ${i}H24`;
    svg('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': 0.08, opacity: 0.22 }, g);
    const key = svg('g', { fill: 'none', stroke: PINK, 'stroke-width': 0.14, opacity: 0.75 }, g);
    svg('circle', { cx: 12, cy: 12, r: 10 }, key);
    svg('rect', { x: 3, y: 3, width: 18, height: 18, rx: 1.5 }, key);
    svg('rect', { x: 4, y: 2, width: 16, height: 20, rx: 1.5 }, key);
    svg('rect', { x: 2, y: 4, width: 20, height: 16, rx: 1.5 }, key);
    const ic = svg('path', { d: ICONS[0], fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
    let cur = 0, mark = 0, n = 0, sw = 1.5;
    const show = (i: number) => {
      cur = i % ICONS.length;
      ic.setAttribute('d', ICONS[cur]);
      ic.classList.remove('in'); void ic.getBoundingClientRect(); ic.classList.add('in');
    };
    return {
      enter() { show(cur + 1); },
      frame(t) {
        if (!ctx.over && t - mark > 1.9) { mark = t; show(cur + 1); }
        if (ctx.over) mark = t;
        const auto = 1.6 + Math.sin(t * 1.7) * 0.5;
        const want = auto + (1 + (ctx.p.x * 0.5 + 0.5) * 1.6 - auto) * ctx.k;
        sw += (want - sw) * 0.3;
        ic.setAttribute('stroke-width', sw.toFixed(2));
        if (++n % 4 === 0) ctx.read(ctx.over ? `stroke ${sw.toFixed(2)}` : '');
      },
    };
  },
};
