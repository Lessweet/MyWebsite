/* V6 首屏四周的小物件:从过往作品的 Figma 导出图里裁出来、抠掉白底,存成透明 webp。
   用法:node site/scripts/build-v6-stickers.mjs
   mode:flood = 从四边往里吃掉连通的白底和浅灰投影(物体内部的白色不动);
         c2a   = 整张按「白 → 透明」换算(发光、粒子这类没有硬边的);
         circle= 只留一个圆(球体) */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FIG = path.join(ROOT, 'site/assets/figma');
const OUT = path.join(ROOT, 'docs/v6/stickers');
const cell = (r, c) => [660 + c * 133.33 + 8, 60 + r * 137.14 + 8, 117, 121]; // 图标表格里的一格

const cell4 = (r, c) => [c * 133.556 * 4, r * 137.4286 * 4 - (r === 3 ? 33 : 0), 131.556 * 4, (r === 3 ? 152 : 135.43) * 4]; // 4 倍图标表里的一格

const ITEMS = [
  /* 3D 拟物图标:Figma 作品集 2274:17967 整张图标表按 4 倍导出(4800×3840,一格约 526×542),抠掉白底后裁到图标本身(2026-12-23:原来从 1 倍图里裁,只有 120px,放大就糊) */
  { name: 'icon-clapper', src: 'icons-3d-2274-17967@4x.png', box: cell4(0, 0), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-mic', src: 'icons-3d-2274-17967@4x.png', box: cell4(0, 2), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-lens', src: 'icons-3d-2274-17967@4x.png', box: cell4(0, 4), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-picture', src: 'icons-3d-2274-17967@4x.png', box: cell4(0, 5), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-reel', src: 'icons-3d-2274-17967@4x.png', box: cell4(0, 6), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-robot', src: 'icons-3d-2274-17967@4x.png', box: cell4(1, 4), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-magnifier', src: 'icons-3d-2274-17967@4x.png', box: cell4(1, 5), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-compass', src: 'icons-3d-2274-17967@4x.png', box: cell4(2, 0), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-camera', src: 'icons-3d-2274-17967@4x.png', box: cell4(2, 2), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-star', src: 'icons-3d-2274-17967@4x.png', box: cell4(2, 6), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-notepad', src: 'icons-3d-2274-17967@4x.png', box: cell4(4, 6), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-pencil', src: 'icons-3d-2274-17967@4x.png', box: cell4(4, 7), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-megaphone', src: 'icons-3d-2274-17967@4x.png', box: cell4(5, 1), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-chat', src: 'icons-3d-2274-17967@4x.png', box: cell4(5, 4), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-plane', src: 'icons-3d-2274-17967@4x.png', box: cell4(5, 6), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-book', src: 'icons-3d-2274-17967@4x.png', box: cell4(6, 7), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-fire', src: 'icons-3d-2274-17967@4x.png', box: cell4(6, 8), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-bag', src: 'icons-3d-2274-17967@4x.png', box: cell4(3, 8), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-stamp', src: 'icons-3d-2274-17967@4x.png', box: cell4(1, 7), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-badge', src: 'icons-3d-2274-17967@4x.png', box: cell4(6, 1), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-clock', src: 'icons-3d-2274-17967@4x.png', box: cell4(5, 8), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'icon-bell', src: 'icons-3d-2274-17967@4x.png', box: cell4(5, 0), mode: 'flood', hard: true, trim: true, out: 360 },
  { name: 'mascot-hello', src: 'hello-explore-mascot.png', box: [100, 320, 310, 280], mode: 'flood', hard: true },
  { name: 'mascot-glasses', src: 'hello-explore-mascot.png', box: [500, 690, 350, 290], mode: 'flood' },
  { name: 'orb-ring', src: 'hello-explore-orbs.png', box: [90, 320, 500, 480], mode: 'c2a' },
  { name: 'orb-flow', src: 'hello-explore-orbs.png', box: [752, 338, 440, 440], mode: 'circle' },
  /* 带机身的手机界面:整张图,抠掉机身外面的浅色底,缩到 out 宽 */
  /* screen-era 不在这里做:完整手机由 build-v6-phone.mjs 合成 */
  { name: 'screen-ranking', src: 'screens/ranking-2372-31487.png', box: [0, 0, 1068, 2178], mode: 'flood', out: 400 },
  { name: 'screen-hello', src: 'screens/hello-empty-2304-14319.png', box: [0, 0, 1208, 2613], mode: 'flood', out: 400 },
  { name: 'orb-particles', src: 'hello-explore-orbs.png', box: [1350, 330, 450, 450], mode: 'c2a' },
];

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
});
const page = await browser.newPage();
await page.goto('about:blank');

for (const it of ITEMS) {
  const data = 'data:image/png;base64,' + fs.readFileSync(path.join(FIG, it.src)).toString('base64');
  const out = await page.evaluate(async (data, [x, y, w, h], mode, outW, hard, trim) => {
    const img = new Image();
    img.src = data;
    await img.decode();
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.drawImage(img, -x, -y);
    const im = g.getImageData(0, 0, w, h);
    const d = im.data;
    /* 白 → 透明:alpha 取离白最远的通道,颜色按 alpha 反推,叠回白底与原图一致 */
    const c2a = (i) => {
      const a = Math.max(255 - d[i], 255 - d[i + 1], 255 - d[i + 2]) / 255;
      if (a <= 0.004) { d[i + 3] = 0; return; }
      for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, Math.min(255, Math.round((d[i + k] - 255 * (1 - a)) / a)));
      d[i + 3] = Math.round(a * 255);
    };
    if (mode === 'c2a') {
      for (let i = 0; i < d.length; i += 4) c2a(i);
    } else if (mode === 'circle') {
      const r = Math.min(w, h) / 2 - 2;
      for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
        const dist = Math.hypot(px + 0.5 - w / 2, py + 0.5 - h / 2);
        const i = (py * w + px) * 4;
        d[i + 3] = Math.round(255 * Math.max(0, Math.min(1, r - dist + 0.5)));
      }
    } else {
      const bgLike = (i) => Math.min(d[i], d[i + 1], d[i + 2]) > 196 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) < 16;
      const seen = new Uint8Array(w * h);
      const q = [];
      const push = (px, py) => {
        if (px < 0 || py < 0 || px >= w || py >= h) return;
        const p = py * w + px;
        if (seen[p] || !bgLike(p * 4)) return;
        seen[p] = 1; q.push(p);
      };
      for (let px = 0; px < w; px++) { push(px, 0); push(px, h - 1); }
      for (let py = 0; py < h; py++) { push(0, py); push(w - 1, py); }
      while (q.length) {
        const p = q.pop();
        const px = p % w, py = (p / w) | 0;
        push(px + 1, py); push(px - 1, py); push(px, py + 1); push(px, py - 1);
      }
      /* 物体贴着背景的那一圈边缘像素也按「白 → 透明」算,去掉白边 */
      const edge = new Uint8Array(w * h);
      for (let p = 0; p < w * h; p++) {
        if (seen[p]) continue;
        const px = p % w, py = (p / w) | 0;
        if ((px > 0 && seen[p - 1]) || (px < w - 1 && seen[p + 1]) || (py > 0 && seen[p - w]) || (py < h - 1 && seen[p + w])) edge[p] = 1;
      }
      /* hard:连浅灰的地面投影一起去掉(贴纸不要投影),只在边缘一圈留半透明 */
      for (let p = 0; p < w * h; p++) { if (seen[p] && hard) d[p * 4 + 3] = 0; else if (seen[p] || edge[p]) c2a(p * 4); }
    }
    g.putImageData(im, 0, 0);
    /* trim:裁到物体本身(去掉四周的空白),贴纸的大小就是物体的大小 */
    let sx = 0, sy = 0, sw = w, sh = h;
    if (trim) {
      let x0 = w, y0 = h, x1 = 0, y1 = 0;
      for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) if (d[(py * w + px) * 4 + 3] > 10) { if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
      sx = Math.max(0, x0 - 2); sy = Math.max(0, y0 - 2); sw = Math.min(w, x1 + 3) - sx; sh = Math.min(h, y1 + 3) - sy;
    }
    const ow = outW && outW < sw ? outW : sw;
    const c2 = document.createElement('canvas');
    c2.width = ow; c2.height = Math.round(sh * ow / sw);
    const g2 = c2.getContext('2d');
    g2.imageSmoothingQuality = 'high';
    g2.drawImage(c, sx, sy, sw, sh, 0, 0, c2.width, c2.height);
    return c2.toDataURL('image/webp', 0.9) + '|' + c2.width + 'x' + c2.height;
  }, data, it.box, it.mode, it.out || 0, !!it.hard, !!it.trim);
  fs.writeFileSync(path.join(OUT, it.name + '.webp'), Buffer.from(out.split('|')[0].split(',')[1], 'base64'));
  console.log(it.name, out.split('|')[1], Math.round(out.length * 0.75 / 1024) + 'KB');
}
await browser.close();
