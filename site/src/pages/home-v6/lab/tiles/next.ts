import type { Tile } from '../runtime';

/* 12 空位:下一片还没做。永远排在最后一格 —— 有新试片就加进数组,它自己往后挪。 */
export const next: Tile = {
  id: 'next', medium: 'Next', tool: 'Still testing', roles: [],
  mount(ctx) {
    const box = document.createElement('div');
    box.className = 't-next';
    /* 虚线框是一条超椭圆(n = 5):和别的格子里的平滑圆角是同一种弯法 */
    let d = '';
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      d += `${i ? 'L' : 'M'}${(50 + 40 * Math.sign(c) * Math.abs(c) ** 0.4).toFixed(2)} ${(50 + 40 * Math.sign(s) * Math.abs(s) ** 0.4).toFixed(2)}`;
    }
    box.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><path class="ring" d="${d}Z" /><path class="plus" d="M50 40v20M40 50h20" /></svg>`;
    ctx.el.appendChild(box);
  },
};
