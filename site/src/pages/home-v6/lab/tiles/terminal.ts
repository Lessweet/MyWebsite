import type { Tile } from '../runtime';

/* 10 Terminal:一小段终端。敲的就是做这个首屏时说过的话 —— 这个页面本身是这么做出来的。
   鼠标:进来一次换下一段。 */
type Line = [cls: string, text: string, typed?: boolean];
const SCRIPTS: Line[][] = [
  [['p', '$ claude', true], ['u', '> 别用那一圈元素', true], ['o', '● Write lab.css'], ['g', '✓ 11 tiles']],
  [['p', '$ claude', true], ['u', '> 每片都要不一样', true], ['o', '● Write glass.ts'], ['a', '  + 64  − 0']],
  [['p', '$ git status', true], ['a', '  + lab/tiles/'], ['p', '$ npm run dev', true], ['g', '✓ ready 412 ms']],
];
export const terminal: Tile = {
  id: 'terminal', medium: 'Code', tool: 'Claude Code', roles: [3],
  mount(ctx) {
    const box = document.createElement('div');
    box.className = 't-term';
    box.innerHTML = '<i class="t-term-bar"><b></b><b></b><b></b></i><div class="t-term-body"></div>';
    ctx.el.appendChild(box);
    const body = box.querySelector('.t-term-body') as HTMLElement;
    let si = SCRIPTS.length - 1, t0 = 0, lastKey = '', fresh = true, lit = false;
    const render = (el: number) => {
      /* el:这一段已经过去的「拍」数。敲的行一拍一个字,输出的行整行出现、占 5 拍 */
      const S = SCRIPTS[si];
      let left = el, html = '', done = true;
      for (const [cls, text, typed] of S) {
        if (left <= 0) { done = false; break; }
        const cost = typed ? [...text].length + 6 : 5;
        const shown = typed ? [...text].slice(0, Math.floor(left)).join('') : text;
        const typing = typed && left < [...text].length + 1;
        html += `<p class="${cls}">${shown.replace(/&/g, '&amp;').replace(/</g, '&lt;')}${typing ? '<u></u>' : ''}</p>`;
        left -= cost;
      }
      if (done) html += '<p class="p">$ <u class="blink"></u></p>';
      return { html, done };
    };
    return {
      enter() { fresh = true; },
      frame(t) {
        /* 没轮到它时是一屏已经打完的字;每亮一次(或者鼠标进来一次)换下一段,从头敲 */
        const now = ctx.h > 0.6 || ctx.over;
        if (now && !lit) fresh = true;
        lit = now;
        if (fresh) { si = (si + 1) % SCRIPTS.length; t0 = t; fresh = false; }
        const total = SCRIPTS[si].reduce((n, [, tx, ty]) => n + (ty ? [...tx].length + 6 : 5), 0);
        const el = !lit || ctx.reduced ? total + 1 : (t - t0) * 21;
        const { html } = render(el);
        if (html !== lastKey) { lastKey = html; body.innerHTML = html; }
      },
    };
  },
};
