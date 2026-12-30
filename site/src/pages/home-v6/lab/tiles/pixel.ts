import { canvas, type Tile } from '../runtime';

/* 09 Pixel:站点的那枚小标,只用「有 / 没有」两种像素画出明暗(4×4 Bayer 抖动),故意只有 44 格宽、每秒 12 帧。
   鼠标:就是光源。 */
const N = 44;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const pixel: Tile = {
  id: 'pixel', medium: 'Pixel', tool: '1-bit', roles: [0], desk: true,
  mount(ctx) {
    const c = canvas(ctx.el, 't-pixel');
    c.width = c.height = N;
    const g = c.getContext('2d')!;
    /* 形状:先当它是个圆;小标的路径拿到以后换成小标 */
    let mask = new Uint8Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) mask[y * N + x] = Math.hypot(x - N / 2 + 0.5, y - N / 2 + 0.5) < N * 0.44 ? 1 : 0;
    let dirty = true, lastQ = -1;
    fetch('favicon-mark.svg').then((r) => r.text()).then((txt) => {
      const d = /<path[^>]* d="([^"]+)"/.exec(txt)?.[1];
      if (!d) return;
      const o = document.createElement('canvas'); o.width = o.height = N;
      const og = o.getContext('2d')!;
      const sc = (N - 3) / 166;                       // 路径本身大约 148 × 166
      og.translate((N - 148 * sc) / 2, (N - 166 * sc) / 2); og.scale(sc, sc);
      og.fill(new Path2D(d), 'evenodd');
      const a = og.getImageData(0, 0, N, N).data, m = new Uint8Array(N * N);
      let on = 0;
      for (let i = 0; i < N * N; i++) { m[i] = a[i * 4 + 3] > 110 ? 1 : 0; on += m[i]; }
      if (on > N * N * 0.15) { mask = m; dirty = true; lastQ = -1; ctx.invalidate(); }
    }).catch(() => { /* 拿不到就留着圆 */ });
    const out = g.createImageData(N, N);
    return {
      theme() { dirty = true; lastQ = -1; },
      frame(t) {
        const q = Math.floor(t * 12);                 // 12 帧
        const an = q / 12 * 1.5 + 2.4;
        const lx = Math.cos(an) * 0.75 * (1 - ctx.k) + ctx.p.x * ctx.k * 1.1, ly = Math.sin(an) * 0.75 * (1 - ctx.k) + ctx.p.y * ctx.k * 1.1;
        const key = q * 1000 + Math.round(ctx.p.x * 20) * 41 + Math.round(ctx.p.y * 20) + Math.round(ctx.k * 20) * 7;
        if (key === lastQ && !dirty) return;
        lastQ = key; dirty = false;
        const m = /(\d+)[, ]+(\d+)[, ]+(\d+)/.exec(ctx.ink) || ['', '29', '29', '31'];
        const [R, G, B] = [+m[1], +m[2], +m[3]];
        const lz = 0.62, ll = Math.hypot(lx, ly, lz);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          const i = y * N + x, j = i * 4;
          let on = 0;
          if (mask[i]) {
            const nx = (x - N / 2 + 0.5) / (N * 0.5), ny = (y - N / 2 + 0.5) / (N * 0.5), nz = Math.sqrt(Math.max(0.02, 1 - nx * nx - ny * ny));
            const lit = Math.max(0, (nx * lx + ny * ly + nz * lz) / ll);           // 这一格有多亮
            const ink = ctx.dark ? 0.1 + lit * 0.95 : 1.02 - lit * 0.98;           // 浅色底:暗处落墨;深色底:亮处落墨
            const edge = !mask[i - 1] || !mask[i + 1] || !mask[i - N] || !mask[i + N];
            on = edge || ink > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? 1 : 0;
          }
          out.data[j] = R; out.data[j + 1] = G; out.data[j + 2] = B; out.data[j + 3] = on ? 255 : 0;
        }
        g.putImageData(out, 0, 0);
      },
    };
  },
};
