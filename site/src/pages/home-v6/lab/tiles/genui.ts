import type { Tile } from '../runtime';

/* GenUI:一条提问,下面的回答是「流」出来的 —— 几行文字一行一行长出来,带着引用角标;最后收成一张带图表的小卡片,
   角标全部对上以后打一个勾。就是公众号里写过的那件事:把流式输出做成可以核验的组件。
   没轮到它时停在生成完的样子。鼠标:横向位置就是生成进度,可以来回拖。 */
const seg = (g: number, a: number, b: number) => Math.min(1, Math.max(0, (g - a) / (b - a)));
export const genui: Tile = {
  id: 'genui', medium: 'GenUI', tool: 'AI', roles: [0, 3],
  mount(ctx) {
    const box = document.createElement('div');
    box.className = 't-gen';
    box.innerHTML = `<p class="t-gen-q"><i></i></p>
      <p class="t-gen-l"><i></i></p><p class="t-gen-l"><i></i><b>1</b></p><p class="t-gen-l"><i></i><b>2</b></p>
      <div class="t-gen-card"><span></span><span></span><span></span><span></span><em></em></div>`;
    ctx.el.appendChild(box);
    const q = box.querySelector('.t-gen-q') as HTMLElement;
    const lines = [...box.querySelectorAll('.t-gen-l')] as HTMLElement[];
    const card = box.querySelector('.t-gen-card') as HTMLElement;
    const bars = [...card.querySelectorAll('span')] as HTMLElement[];
    const W = [0.94, 0.62, 0.78], H = [0.46, 0.72, 0.58, 1];
    let t0 = 0, lit = false, last = -1, n = 0, g = 1;
    return {
      frame(t, dt) {
        const now = ctx.h > 0.6 || ctx.over;
        if (now && !lit) t0 = t;
        lit = now;
        /* 目标进度:亮起来以后先用 0.3 秒收回去,再用 2.6 秒生成,停一会儿,再来;没亮就是生成完的样子。
           画出来的进度 g 追着目标走,所以亮起、熄灭、鼠标进出都不会跳一下 */
        const a = (t - t0) % 4.6;
        const auto = !lit || ctx.reduced ? 1 : a < 0.3 ? 1 - a / 0.3 : Math.min(1, (a - 0.3) / 2.6);
        const want = auto + (Math.min(1, Math.max(0, ctx.p.x * 0.62 + 0.5)) - auto) * ctx.k;
        g += (want - g) * Math.min(1, (dt || 0.016) * 14);
        if (Math.abs(want - g) < 0.002) g = want;
        const key = Math.round(g * 400);
        if (key !== last) {
          last = key;
          q.style.setProperty('--g', String(seg(g, 0, 0.1)));
          lines.forEach((l, i) => {
            const s0 = 0.1 + i * 0.16, v = seg(g, s0, s0 + 0.16);
            l.style.setProperty('--g', String(v)); l.style.setProperty('--w', `${W[i] * 100}%`);
            l.classList.toggle('typing', v > 0 && v < 1); l.classList.toggle('cited', v >= 1);
          });
          card.style.setProperty('--g', String(seg(g, 0.58, 0.72)));
          bars.forEach((b, i) => b.style.setProperty('--h', String(H[i] * seg(g, 0.66 + i * 0.05, 0.84 + i * 0.05))));
          box.classList.toggle('done', g > 0.985);
        }
        if (++n % 4 === 0) ctx.read(lit ? (g > 0.985 ? '✓ verified' : `stream ${String(Math.round(g * 100)).padStart(2, '0')}%`) : '');
        return g !== want;
      },
    };
  },
};
