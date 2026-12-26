import type { Tile } from '../runtime';

/* 05 Type:一个词,每个字母的字重各自变(系统字体本身是可变字体,字重可以连续取值)。底下是基线和 x 高度两条参考线。
   鼠标:离鼠标越近的字母越粗,像手指划过一行字。 */
const WORD = 'Toren';
export const type: Tile = {
  id: 'type', medium: 'Type', tool: 'Variable', roles: [2, 0],
  mount(ctx) {
    const box = document.createElement('div');
    box.className = 't-type';
    box.innerHTML = `<i class="t-type-x"></i><i class="t-type-b"></i><span class="t-type-w">${[...WORD].map((c) => `<b>${c}</b>`).join('')}</span>`;
    ctx.el.appendChild(box);
    const ls = [...box.querySelectorAll('b')] as HTMLElement[];
    let n = 0;
    return {
      frame(t) {
        const w = ctx.box.w || 1, left = box.getBoundingClientRect().left;
        const mx = (ctx.p.x * 0.5 + 0.5) * w;
        const rs = ls.map((el) => el.getBoundingClientRect());      // 先全量完,再一起改 —— 量一个改一个会让浏览器每个字母都重排一遍
        let top = 0;
        ls.forEach((el, i) => {
          const auto = 330 + 520 * (0.5 + 0.5 * Math.sin(t * 2.6 - i * 0.95));
          const cx = rs[i].left - left + rs[i].width / 2;
          const near = 240 + 700 * Math.exp(-(((cx - mx) / (w * 0.2)) ** 2));
          const wt = Math.round(auto + (near - auto) * ctx.k);
          el.style.fontWeight = String(wt);
          top = Math.max(top, wt);
        });
        if (++n % 4 === 0) ctx.read(ctx.over ? `wght ${top}` : '');
      },
    };
  },
};
