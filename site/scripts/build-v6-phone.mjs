/* V6 首屏贴纸「新时代」手机:合成一台完整的手机(2026-12-23 用户:之前那张下半截是裁掉的)。
   素材是 Figma 作品集实例 2275:19203「小程序 - 边框」里的两张原图:
   - era-page-full.png   页面整屏(1125×2570)
   - device-frame.png    机身边框(1350×2760,屏幕位置是透明的)
   位置照实例里的坐标摆:边框 526.83×1074.57 @ (-26.96,-23.54);页面 472.63×1026.49 @ (0.69,0);灵动岛 189.79×51.10 @ (141.88,9.78)。
   跑法:node site/scripts/build-v6-phone.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FIG = path.join(ROOT, 'site/assets/figma/screens');
const b64 = (f) => 'data:image/png;base64,' + fs.readFileSync(path.join(FIG, f)).toString('base64');

const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const page = await browser.newPage();
await page.goto('about:blank');
const out = await page.evaluate(async (pageSrc, frameSrc) => {
  const load = async (s) => { const i = new Image(); i.src = s; await i.decode(); return i; };
  const [pg, fr] = [await load(pageSrc), await load(frameSrc)];
  const k = fr.width / 526.834;               // Figma 单位 → 像素
  const c = document.createElement('canvas');
  c.width = fr.width; c.height = fr.height;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  /* 页面:按「填充」方式铺进圆角矩形 */
  const px = (0.687 + 26.963) * k, py = 23.538 * k, pw = 472.627 * k, ph = 1026.486 * k;
  g.save();
  g.beginPath(); g.roundRect(px, py, pw, ph, 62 * k); g.clip();
  const s = Math.max(pw / pg.width, ph / pg.height);
  g.drawImage(pg, px + (pw - pg.width * s) / 2, py, pg.width * s, pg.height * s);
  g.restore();
  g.drawImage(fr, 0, 0);
  /* 灵动岛 */
  g.fillStyle = '#000';
  g.beginPath(); g.roundRect((167 + 26.963) * k, (13 + 23.538) * k, 140 * k, 40 * k, 20 * k)   /* 实例里的灵动岛偏大会盖住时间,按真机比例收小 */; g.fill();
  const W = 460, c2 = document.createElement('canvas');
  c2.width = W; c2.height = Math.round(c.height * W / c.width);
  const g2 = c2.getContext('2d');
  g2.imageSmoothingQuality = 'high';
  g2.drawImage(c, 0, 0, c2.width, c2.height);
  return { url: c2.toDataURL('image/webp', 0.92), w: c2.width, h: c2.height };
}, b64('era-page-full.png'), b64('device-frame.png'));
fs.writeFileSync(path.join(ROOT, 'docs/v6/stickers/screen-era.webp'), Buffer.from(out.url.split(',')[1], 'base64'));
console.log('screen-era', out.w, out.h);
await browser.close();
