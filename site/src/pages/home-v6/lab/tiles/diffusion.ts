import { canvas, rnd, type Tile } from '../runtime';

/* 07 Diffusion:一张自己用 AI 出的海报,从一片噪点一步一步「显影」出来 —— 每一步噪点少一点、色块细一点。
   鼠标:进来一次换一个种子重新显影。 */
const N = 96, STEPS = 12;
const SRC = 'writing/assets/works/gallery/ai-visual-2.webp';
const CROP = [372, 268, 480, 480];          // 原图 1920×1080 里左边那张海报的中段
export const diffusion: Tile = {
  id: 'diffusion', medium: 'Diffusion', tool: 'AI', roles: [3],
  mount(ctx) {
    const c = canvas(ctx.el, 't-diff');
    c.width = c.height = N;
    const g = c.getContext('2d')!;
    let px: Uint8ClampedArray | null = null, seed = 7, t0 = 0, last = -1, n = 0, lit = false;
    const im = new Image();
    im.onload = () => {
      const o = document.createElement('canvas'); o.width = o.height = N;
      const og = o.getContext('2d')!;
      og.drawImage(im, CROP[0], CROP[1], CROP[2], CROP[3], 0, 0, N, N);
      px = og.getImageData(0, 0, N, N).data; last = -1; paint(STEPS); ctx.invalidate();
    };
    im.src = SRC;
    const out = g.createImageData(N, N);
    function paint(step: number) {
      const a = step / STEPS, e = a * a * (3 - 2 * a);
      const b = [12, 12, 8, 8, 6, 6, 4, 4, 3, 2, 2, 1, 1][step];          // 这一步的色块边长
      for (let y = 0; y < N; y += b) for (let x = 0; x < N; x += b) {
        const cx = Math.min(N - 1, x + (b >> 1)), cy = Math.min(N - 1, y + (b >> 1)), i = (cy * N + cx) * 4, k = seed * 97 + (y / b) * 131 + x / b;
        const nr = rnd(k) * 255, ng = rnd(k + 0.37) * 255, nb = rnd(k + 0.71) * 255;
        const r = px ? px[i] : 128, gg = px ? px[i + 1] : 128, bb = px ? px[i + 2] : 128;
        const R = nr + (r - nr) * e, G = ng + (gg - ng) * e, B = nb + (bb - nb) * e;
        for (let v = y; v < Math.min(N, y + b); v++) for (let u = x; u < Math.min(N, x + b); u++) { const j = (v * N + u) * 4; out.data[j] = R; out.data[j + 1] = G; out.data[j + 2] = B; out.data[j + 3] = 255; }
      }
      g.putImageData(out, 0, 0);
      c.classList.toggle('done', step >= STEPS);
    }
    paint(0);
    return {
      enter() { seed = (seed * 31 + 11) % 9973; t0 = -1; },
      frame(t) {
        /* 没轮到它时停在成品上;一亮起来(或者鼠标进来)就从噪点重新显影 */
        const now = ctx.h > 0.25 || ctx.over;
        if (now && !lit) t0 = t;
        lit = now;
        if (t0 < 0) t0 = t;
        if (lit && t - t0 > 3.6) { seed = (seed * 31 + 11) % 9973; t0 = t; }     // 显影 1.7 秒,停一会儿,换种子再来
        const step = !lit || ctx.reduced ? STEPS : Math.min(STEPS, Math.floor(((t - t0) / 1.7) * STEPS));
        if (step !== last) { last = step; paint(step); }
        if (++n % 3 === 0) ctx.read(lit ? `step ${String(step).padStart(2, '0')}/${STEPS}` : '');
      },
    };
  },
};
