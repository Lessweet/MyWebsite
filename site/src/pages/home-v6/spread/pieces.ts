import { PXB, PXC, PXS, pxPath } from '../pixel-font';
import type { GL } from './gl';
import { quad } from '../lab/runtime';
import { FRAG as FLOW } from '../lab/tiles/shader';

/* 首屏那一圈物件。每一件是一种不同的做法:形状、材质、技术都不一样,碰它的反应也不一样。
   加一件 = 在这里写一个 Piece,插进最下面的 PIECES;版式(怎么散开、怎么转)在 HeroSpread.tsx,不用动。 */

export type Ctx = {
  /** 这一件自己的容器 */
  el: HTMLElement;
  /** 鼠标在这一件里的位置 -1 ~ 1(缓动过;离开后慢慢回 0) */
  p: { x: number; y: number };
  /** 被碰着的程度 0 ~ 1(缓动过);over = 这会儿真的碰着 */
  k: number;
  over: boolean;
  /** 这一件现在的大小(css 像素) */
  w: number; h: number;
  dpr: number;
  /** 首屏的底是深的(字是浅的);ink = 字色;bg = 底色 0 ~ 1 */
  dark: boolean;
  ink: string;
  bg: [number, number, number];
  reduced: boolean;
  gl: GL | null;
};
export type Api = { frame?(t: number, dt: number): void; enter?(): void; click?(): void; dispose?(): void };
export type Piece = {
  id: string;
  /** 宽 / 高、基准宽度、摆放时歪多少度 */
  ar: number; s: number; r: number;
  /** false = 手机上不出现 */
  m?: false;
  /** 离中心的远近(1 = 贴着外圈);不写就按位置轮着取 HeroSpread.tsx 的 DEPTH */
  depth?: number;
  /** 在圈上少占一点地方(小件) */
  small?: true;
  /** 返回 false = 这台设备做不了(没有 WebGL2),这一件不上场 */
  mount(c: Ctx): Api | false | void;
};

const NS = 'http://www.w3.org/2000/svg';
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: Element) => { const e = document.createElement(tag); e.className = cls; parent.appendChild(e); return e; };
const svg = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent: Element) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  parent.appendChild(e);
  return e;
};
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/* —— Liquid Glass 的「透镜」:让一块板的边把背后的画面折弯。
      浏览器里背景滤镜能接一张「位移图」(红 = 横向挪多少、绿 = 纵向挪多少):板的中间不动,越靠边越往里取 —— 看上去就是一圈厚玻璃的棱。
      位移图按这块板现在的大小现画。目前只有 Chromium 支持背景滤镜接 SVG 滤镜;别的浏览器退回成「边上一圈更糊更亮」(样式在 spread.css) —— */
const LENS = typeof CSS !== 'undefined' && CSS.supports('backdrop-filter', 'url(#a)') && /Chrom(e|ium)\//.test(navigator.userAgent);
function lens(slab: HTMLElement, id: string, radius: number, c: Ctx) {
  if (!LENS) return { fit() { /* 不支持:什么都不用做 */ }, dispose() { /* 同上 */ } };
  const defs = svg('svg', { class: 'pc-defs', width: 0, height: 0, 'aria-hidden': 'true' }, c.el);
  const f = svg('filter', { id, x: 0, y: 0, width: '100%', height: '100%', 'color-interpolation-filters': 'sRGB', primitiveUnits: 'userSpaceOnUse' }, defs);
  const im = svg('feImage', { x: 0, y: 0, preserveAspectRatio: 'none', result: 'map' }, f);
  const dm = svg('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', xChannelSelector: 'R', yChannelSelector: 'G' }, f);
  slab.classList.add('lens');
  slab.style.setProperty('--lens', `url(#${id})`);
  let lw = 0;
  return {
    fit() {
      const w = Math.round(c.w), h = Math.round(c.h);
      if (w === lw || w < 8) return;
      lw = w;
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const g = cv.getContext('2d');
      if (!g) return;
      const data = g.createImageData(w, h), r = Math.min(w, h) * radius * 1.25, bevel = Math.min(w, h) * 0.17;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const dx = x + 0.5 - w / 2, dy = y + 0.5 - h / 2, qx = Math.abs(dx) - (w / 2 - r), qy = Math.abs(dy) - (h / 2 - r);
        /* 到板边的距离(里面为正)和朝外的方向 */
        const d = -(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r);
        let nx = 0, ny = 0;
        if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; nx = qx / l; ny = qy / l; } else if (qx > qy) nx = 1; else ny = 1;
        const t = clamp(1 - d / bevel), k = t * t * (0.35 + 0.65 * t), i = (y * w + x) * 4;
        data.data[i] = 128 - 127 * nx * Math.sign(dx) * k; data.data[i + 1] = 128 - 127 * ny * Math.sign(dy) * k; data.data[i + 2] = 128; data.data[i + 3] = 255;
      }
      g.putImageData(data, 0, 0);
      im.setAttribute('width', String(w)); im.setAttribute('height', String(h)); im.setAttribute('href', cv.toDataURL());
      dm.setAttribute('scale', (Math.min(w, h) * 0.27).toFixed(1));
    },
    dispose() { defs.remove(); },
  };
}

/* —— 四件立体的:同一个渲染器,形体和材质各不相同 —— */
const STUDIO: [number, number, number] = [0.03, 0.032, 0.04];
function solid(id: string, shape: number, mat: number, o: { s: number; yaw: number; pitch: number; roll?: number; spin?: number; tint?: [number, number, number]; m?: false }): Piece {
  return {
    id, ar: 1, s: o.s, r: 0, m: o.m,
    mount(c) {
      if (!c.gl) return false;
      const cv = el('canvas', 'pc-cv', c.el);
      let n = 0;
      return {
        frame(t) {
          const px = Math.max(2, Math.round(c.w * c.dpr));
          const resized = cv.width !== px;
          if (resized) cv.width = cv.height = px;
          /* 没人碰的时候隔一帧画一次(慢慢转,30 帧够了);碰着的时候每帧都画 */
          if (!resized && !c.over && c.k < 0.02 && (n++ & 1)) return;
          const idle = c.reduced ? 0 : o.spin ? t * o.spin : Math.sin(t * 0.45 + shape * 1.7) * 0.2;
          c.gl!.draw(cv, {
            shape, mat, t: c.reduced ? 0 : t, q: c.k, dark: c.dark, tint: o.tint,
            /* 玻璃透出去的是页面的底色;金属和珠光照的是一间中性的影棚(橙底上照橙色的话,金属就成了一团粉) */
            bg: mat === 0 || !c.dark ? c.bg : STUDIO,
            yaw: o.yaw + idle + c.p.x * 0.75, pitch: o.pitch + (o.spin ? 0 : Math.cos(t * 0.37 + shape) * 0.08) + c.p.y * 0.55, roll: o.roll,
          });
        },
      };
    },
  };
}
/* 两只扣在一起的环,镀铬。自己慢慢转;碰它:跟着鼠标转 */
/* m: false = 手机上不出现。2026-12-25 用户:手机上为什么有的元素没展示出来 —— 手机一圈放不下十件(会压到中间的字),原来藏的是曲线、海报、设计稿三件,
   都是从他自己的项目里来的;现在换成藏这两件和作品没关系的几何体(镀铬环、黏土十字),他自己的东西在手机上都在 */
const rings: Piece = { ...solid('rings', 1, 1, { s: 150, yaw: 0.5, pitch: -0.42, roll: 0.35, spin: 0.22 }), m: false };
/* 三根胶囊交叉,哑光黏土:软阴影 + 缝里的暗 */
const clay: Piece = { ...solid('clay', 3, 3, { s: 118, yaw: 0.62, pitch: -0.5, roll: 0.3, tint: [0.2, 0.29, 0.96] }), m: false };

/* —— 流体球:上一版 12 格里「01 Shader」的那颗(2026-12-25 用户:换成那个流体)。域扭曲出来的流动色带 + 一点球面感,片元着色器现算。
      着色器原样用 lab/tiles/shader.ts 里的。碰它:落点鼓起来一块,流得更快 —— */
const flow: Piece = {
  id: 'flow', ar: 1, s: 142, r: 0,
  mount(c) {
    const cv = el('canvas', 'pc-cv', c.el);
    const q = quad(cv, FLOW);
    if (!q) { cv.remove(); return false; }
    let boost = 0;
    return {
      frame(t, dt) {
        const px = Math.max(2, Math.round(c.w * c.dpr));
        if (cv.width !== px) cv.width = cv.height = px;
        boost += dt * c.k * 1.6;                                   // 碰着的时候时间走得快一点
        q.draw(c.reduced ? 3 : t + 3 + boost, c.p.x, -c.p.y, c.k, c.dark);
      },
      dispose: q.dispose,
    };
  },
};

/* —— 用户自己的 IP 小人(2026-12-25 用户:「首页这种字体的物品改为我之前做过的 IP 人物」,原来这一格是「Ag」字体样张)。
      素材在他的 iCloud「05·个人练习 / 3D - spline / IP人物」:黑衣红靴、圆身子小脑袋。没有直接贴渲染图 —— 黑衣服在纯黑的首屏上会看不见;
      照他的造型在着色器里建了一个(spread/gl.ts,S = 5 / MAT = 5),漆面上映着影棚的光,暗场时边上有一圈冷光。
      平时自己原地走路、自己转身(2026-12-25 用户:「自身有一个转身旋转的动效、默认是自己走路」):一圈 11 秒,
      朝着人的那半圈转得慢(看得清脸和走路的样子),背过去的那半圈一带而过。
      碰它:停下来,抄近路转回来朝着人、跟着鼠标,蹦一下,举起一只手挥(效果图里第三个姿势) —— */
const TAU = Math.PI * 2;
const figure: Piece = {
  id: 'ip', ar: 1, s: 276, r: 0,
  mount(c) {
    if (!c.gl) return false;
    const cv = el('canvas', 'pc-cv', c.el);
    let lw = 0;
    return {
      frame(t) {
        if (lw !== c.w) { lw = c.w; cv.width = cv.height = Math.round(c.w * c.dpr); }
        const ph = t / 11;
        let spin = c.reduced ? 0.6 : (TAU * ph - 0.8 * Math.sin(TAU * ph) + 0.6) % TAU;      // 不动的时候停在四分之三侧面
        if (spin > Math.PI) spin -= TAU;
        c.gl!.draw(cv, {
          shape: 5, mat: 5, t: c.reduced ? 0 : t, q: c.k, dark: c.dark, bg: c.dark ? STUDIO : c.bg,
          yaw: spin * (1 - c.k) + c.p.x * 0.55 * c.k, pitch: -0.03 + c.p.y * 0.22 * c.k, p: [c.p.x, -c.p.y],
        });
      },
    };
  },
};

/* —— Hello Chat 的三个小家伙:从自己做过的项目里拿出来的(2026-12-25 用户:开关没有我的个人感觉,要放我项目里的元素;
      把那张拟人化插图做成拟物 3D 质感、加一点材质贴图;不要那个扁平的语音按钮)。
      「AI 语音聊天产品设计」里的黄球、橙花、紫月牙和「Hello Chat!」气泡,在着色器里建成立体的(spread/gl.ts,S = 4):
      软胶 / 绒面的材质、表面有颗粒、互相投着软阴影;气泡是光滑的硬塑料,上面的字是一张贴图。
      平时各自轻轻浮动、橙的隔几秒眨一下眼;碰它:整组跟着鼠标转、蹦起来,眼睛睁开看着鼠标 —— */
const mascots: Piece = {
  id: 'mascots', ar: 1, s: 232, r: 0,
  mount(c) {
    if (!c.gl) return false;
    const cv = el('canvas', 'pc-cv', c.el);
    /* 气泡上的字:画在一张小画布上,交给着色器当贴图 */
    const tc = document.createElement('canvas');
    tc.width = 592; tc.height = 208;
    const write = () => {
      const g = tc.getContext('2d');
      if (!g) return;
      g.clearRect(0, 0, tc.width, tc.height);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `500 92px ${getComputedStyle(c.el).fontFamily}`;
      g.fillText('Hello Chat!', tc.width / 2, tc.height / 2 + 4);
      c.gl!.text(tc);
    };
    write();
    document.fonts?.ready.then(write);
    let n = 0;
    return {
      frame(t) {
        const px = Math.max(2, Math.round(c.w * c.dpr));
        const resized = cv.width !== px;
        if (resized) cv.width = cv.height = px;
        if (!resized && !c.over && c.k < 0.02 && (n++ & 1)) return;
        c.gl!.draw(cv, {
          shape: 4, mat: 4, t: c.reduced ? 0 : t, q: c.k, dark: c.dark, bg: c.bg, p: [c.p.x, -c.p.y],
          yaw: (c.reduced ? 0 : Math.sin(t * 0.5) * 0.1) + c.p.x * 0.42, pitch: -0.04 + c.p.y * 0.3,
        });
      },
    };
  },
};

/* —— 缓动曲线:一条真的在驱动小球的贝塞尔曲线。碰它:鼠标 = 两个手柄,曲线和小球的走法跟着变 —— */
const bez = (a: number, b: number, u: number) => 3 * a * u * (1 - u) * (1 - u) + 3 * b * u * u * (1 - u) + u * u * u;
const solve = (x1: number, x2: number, x: number) => { let lo = 0, hi = 1; for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (bez(x1, x2, m) < x) lo = m; else hi = m; } return (lo + hi) / 2; };
const easing: Piece = {
  id: 'easing', ar: 1, s: 132, r: 6,
  mount(c) {
    const X0 = 22, X1 = 150, Y0 = 164, Y1 = 62, TX = 176;     // 曲线画在这个框里(y 向下);右边一条竖轨
    /* 底下那块板是 Liquid Glass(2026-12-25 用户):通透,边上一圈把背后的东西折弯,棱上有一道高光 */
    const slab = lens(el('span', 'pc-lg', c.el), 'pc-lens-ease', 0.16, c);
    const root = svg('svg', { class: 'pc-ease', viewBox: '0 0 196 196' }, c.el);
    svg('path', { class: 'gr', d: `M${X0} ${Y1}H${X1}M${X0} ${(Y0 + Y1) / 2}H${X1}M${X0} ${Y0}H${X1}M${X0} ${Y1}V${Y0}M${(X0 + X1) / 2} ${Y1}V${Y0}M${X1} ${Y1}V${Y0}` }, root);
    svg('path', { class: 'tr', d: `M${TX} ${Y1}V${Y0}` }, root);
    const hl = svg('path', { class: 'hl' }, root), cu = svg('path', { class: 'cu' }, root);
    const h1 = svg('circle', { class: 'hd', r: 4.5 }, root), h2 = svg('circle', { class: 'hd', r: 4.5 }, root);
    svg('rect', { class: 'an', x: X0 - 3.5, y: Y0 - 3.5, width: 7, height: 7 }, root); svg('rect', { class: 'an', x: X1 - 3.5, y: Y1 - 3.5, width: 7, height: 7 }, root);
    const dot = svg('circle', { class: 'dt', r: 5.5 }, root), ball = svg('circle', { class: 'bl', r: 7 }, root);
    const read = svg('text', { class: 'rd', x: X0, y: 184 }, root);
    const px = (x: number) => X0 + (X1 - X0) * x, py = (y: number) => Y0 + (Y1 - Y0) * y;
    let key = '';
    return {
      dispose: slab.dispose,
      frame(t) {
        slab.fit();
        const x1 = mix(0.5, 0.08 + 0.84 * (c.p.x * 0.5 + 0.5), c.k), y1 = 0;
        const x2 = mix(0.2, 0.3, c.k), y2 = mix(1.36, 1 + 0.7 * (0.5 - c.p.y * 0.5), c.k);
        const k = `${x1.toFixed(2)},${y2.toFixed(2)}`;
        if (k !== key) {
          key = k;
          cu.setAttribute('d', `M${X0} ${Y0}C${px(x1)} ${py(y1)} ${px(x2)} ${py(y2)} ${X1} ${Y1}`);
          hl.setAttribute('d', `M${X0} ${Y0}L${px(x1)} ${py(y1)}M${X1} ${Y1}L${px(x2)} ${py(y2)}`);
          h1.setAttribute('cx', String(px(x1))); h1.setAttribute('cy', String(py(y1)));
          h2.setAttribute('cx', String(px(x2))); h2.setAttribute('cy', String(py(y2)));
          read.textContent = `${x1.toFixed(2).slice(1)}, 0, ${x2.toFixed(2).slice(1)}, ${y2.toFixed(2)}`;
        }
        /* 走 1.3 秒,停 0.7 秒,再来 */
        const u = c.reduced ? 1 : clamp((t % 2) / 1.3), s = solve(x1, x2, u), y = bez(y1, y2, s);
        dot.setAttribute('cx', String(px(u))); dot.setAttribute('cy', String(py(y)));
        ball.setAttribute('cx', String(TX)); ball.setAttribute('cy', String(py(y)));
      },
    };
  },
};

/* —— 终端:一句话一句话地在打字(和 AI 结对写代码)。碰它:马上换下一句 —— */
const SCRIPT: [string, string][] = [['make it move', '✓ shipped'], ['再圆一点', '✓ radius 20 → 28'], ['换成玻璃的', '✓ 12 files changed'], ['ship it', '✓ deployed · 41s']];
const terminal: Piece = {
  id: 'terminal', ar: 1.6, s: 176, r: 5,
  mount(c) {
    const root = svg('svg', { class: 'pc-term', viewBox: '0 0 240 150' }, c.el);
    svg('rect', { class: 'bg', x: 0.5, y: 0.5, width: 239, height: 149, rx: 24 }, root);
    [['#FF5F57', 24], ['#FEBC2E', 44], ['#28C840', 64]].forEach(([f, x]) => svg('circle', { cx: x, cy: 24, r: 6, fill: f }, root));
    const l1 = svg('text', { x: 20, y: 68, class: 'dim' }, root); l1.textContent = '$ claude';
    const l2 = svg('text', { x: 20, y: 96 }, root), l3 = svg('text', { x: 20, y: 124, class: 'ok' }, root);
    let i = 0, t0 = 0, shown = '';
    return {
      enter() { i = (i + 1) % SCRIPT.length; t0 = -1; },
      frame(t) {
        if (t0 < 0) t0 = t;
        const [q, a] = SCRIPT[i], e = c.reduced ? 99 : t - t0, n = clamp(Math.floor((e - 0.35) / 0.07), 0, [...q].length);
        const done = n >= [...q].length, ans = done && e > 0.35 + [...q].length * 0.07 + 0.45;
        const caret = Math.floor(t * 2.2) % 2 ? '▍' : ' ';
        const s = `${n}|${ans}|${ans ? caret : done ? '' : '▍'}`;
        if (s !== shown) {
          shown = s;
          l2.textContent = `> ${[...q].slice(0, n).join('')}${ans ? '' : '▍'}`;
          l3.textContent = ans ? `${a} ${caret}` : '';
        }
        if (!c.reduced && e > 5.2) { i = (i + 1) % SCRIPT.length; t0 = t; }
      },
    };
  },
};

/* —— 公众号封面:三张真的文章封面叠成一沓。碰它:散开;点它:最上面那张换到最后 —— */
const COVERS = ['01', '03', '04'].map((n) => `writing/assets/works/wall/${n}.webp`);
const covers: Piece = {
  id: 'covers', ar: 1.62, s: 256, r: 4,
  mount(c) {
    const box = el('span', 'pc-covers', c.el);
    const cards = COVERS.map((src) => { const s = el('span', 'cv', box); const im = el('img', '', s); im.alt = ''; im.draggable = false; im.decoding = 'async'; im.src = src; return s; });
    let order = [0, 1, 2], open = false, next = -1, fanAt = -1;
    const paint = () => order.forEach((ci, pos) => cards[ci].setAttribute('data-pos', String(pos)));
    paint();
    return {
      frame(t) {
        const o = c.k > 0.25;
        if (o !== open) { open = o; box.toggleAttribute('data-open', o); }
        /* 自己的小动效(2026-12-25 用户:每个元素都要自带一个小动效,手机上也要有)。
           2026-12-26 用户:「不要翻卡的那种动效」—— 不再自己抽牌换顺序;改成隔几秒整沓自己松开一点、再合回去(data-fan,样式在 spread.css),前后顺序不变 */
        if (c.reduced) return;
        if (next < 0) next = t + 2.8;
        if (fanAt >= 0 && (o || t - fanAt > 0.5)) { fanAt = -1; box.removeAttribute('data-fan'); }
        if (o) next = t + 2.4;                     // 碰着的时候不自己动;松开以后过一会儿再接着
        else if (t >= next) { next = t + 4.3; fanAt = t; box.setAttribute('data-fan', ''); }
      },
      click() { order = [...order.slice(1), order[0]]; paint(); },
    };
  },
};

/* —— AI 海报:两张自己用 AI 出的海报,错开叠着(2026-12-25 用户:马赛克显影那种像素感很 low,直接放两张错开的卡片,另一张海报放后面)。
      图是「AI 辅助生成视觉设计」那张作品图里的两屏,各裁出海报的部分。碰它:两张拉开一点;点它:前后换一下 —— */
const posters: Piece = {
  id: 'posters', ar: 1.04, s: 172, r: 0,
  mount(c) {
    const box = el('span', 'pc-posters', c.el);
    const cards = ['a', 'b'].map((k) => el('span', `ps ${k}`, box));
    let front = 0, open = false, next = -1, at = -1;
    const paint = () => cards.forEach((card, i) => card.setAttribute('data-pos', i === front ? '0' : '1'));
    paint();
    return {
      frame(t) {
        const o = c.k > 0.25;
        if (o !== open) { open = o; box.toggleAttribute('data-open', o); }
        /* 自己的小动效(2026-12-25 用户,同上)。2026-12-26 用户:「不要翻卡的那种动效」—— 不再自己换前后;
           改成隔几秒两张自己拉开一点、再靠回来(data-fan),前后不变 */
        if (c.reduced) return;
        if (next < 0) next = t + 4.6;
        if (at >= 0 && (o || t - at > 0.5))   // 12-26 用户:松开的时间太久 —— 弹开半秒就收
        { at = -1; box.removeAttribute('data-fan'); }
        if (o) next = t + 2.6;
        else if (t >= next) { next = t + 4.7; at = t; box.setAttribute('data-fan', ''); }
      },
      click() { front = 1 - front; paint(); },
    };
  },
};

/* —— 设计稿里的一个框:选中状态、四个角的控制点、底下的尺寸标签,里面的内容是自动布局的。
      自己像被人拖着一样慢慢改尺寸;碰它:鼠标就是右下角那个控制点,里面的东西跟着重排 —— */
const frame: Piece = {
  id: 'frame', ar: 1.36, s: 186, r: -4,
  mount(c) {
    const X = 22, Y = 26;
    /* 那张卡片是毛玻璃(2026-12-25 用户):背后的东西糊成一片,面上有一层细颗粒。SVG 里的矩形做不了背景模糊,所以卡片是一个 HTML 块,选框和内容叠在上面 */
    const card = el('span', 'pc-frost', c.el);
    const root = svg('svg', { class: 'pc-frame', viewBox: '0 0 286 210' }, c.el);
    const av = svg('circle', { class: 'b2', r: 11, cx: X + 25, cy: Y + 25 }, root);
    const b1 = svg('rect', { class: 'b1', x: X + 46, y: Y + 15, height: 8, rx: 4 }, root), b2 = svg('rect', { class: 'b2', x: X + 46, y: Y + 28, height: 6, rx: 3 }, root);
    const b3 = svg('rect', { class: 'b2', x: X + 14, y: Y + 50, height: 6, rx: 3 }, root), b4 = svg('rect', { class: 'b2', x: X + 14, y: Y + 62, height: 6, rx: 3 }, root);
    const btn = svg('rect', { class: 'bt', width: 52, height: 20, rx: 10 }, root);
    const sel = svg('rect', { class: 'sl', x: X, y: Y }, root);
    const hs = [0, 1, 2, 3].map(() => svg('rect', { class: 'hd', width: 7, height: 7 }, root));
    const name = svg('text', { class: 'nm', x: X, y: Y - 7 }, root); name.textContent = '◆ Card';
    const badge = svg('rect', { class: 'bg', height: 17, rx: 4 }, root), size = svg('text', { class: 'sz', 'text-anchor': 'middle' }, root);
    const cur = svg('path', { class: 'cr', d: 'M0 0V15l4-4 3 7 3-1.3-3-6.7h6z' }, root);
    void av;
    let key = '';
    return {
      frame(t) {
        const s = c.reduced ? 0.5 : t * 0.6;
        const W = Math.round(mix(196 + 36 * Math.sin(s), 150 + 96 * (c.p.x * 0.5 + 0.5), c.k)), H = Math.round(mix(124 + 22 * Math.sin(s + 1.2), 98 + 56 * (c.p.y * 0.5 + 0.5), c.k));
        const k = `${W}x${H}|${c.k > 0.5}`;
        if (k === key) return;
        key = k;
        card.style.cssText = `left:${(X / 2.86).toFixed(3)}%;top:${(Y / 2.1).toFixed(3)}%;width:${(W / 2.86).toFixed(3)}%;height:${(H / 2.1).toFixed(3)}%;border-radius:${(1600 / W).toFixed(2)}%/${(1600 / H).toFixed(2)}%`;
        sel.setAttribute('width', String(W)); sel.setAttribute('height', String(H));
        b1.setAttribute('width', String(Math.max(20, (W - 60) * 0.62))); b2.setAttribute('width', String(Math.max(14, (W - 60) * 0.4)));
        b3.setAttribute('width', String(W - 28)); b4.setAttribute('width', String((W - 28) * 0.7));
        const room = H > 112;                                   // 矮了:第二行文字先收掉
        b4.style.opacity = room ? '1' : '0';
        btn.setAttribute('x', String(X + W - 14 - 52)); btn.setAttribute('y', String(Y + H - 14 - 20));
        [[X, Y], [X + W, Y], [X, Y + H], [X + W, Y + H]].forEach(([x, y], i) => { hs[i].setAttribute('x', String(x - 3.5)); hs[i].setAttribute('y', String(y - 3.5)); });
        const label = `${W} × ${H}`, bw = label.length * 6.1 + 12;
        badge.setAttribute('x', String(X + W / 2 - bw / 2)); badge.setAttribute('y', String(Y + H + 8)); badge.setAttribute('width', String(bw));
        size.setAttribute('x', String(X + W / 2)); size.setAttribute('y', String(Y + H + 20.5)); size.textContent = label;
        cur.setAttribute('transform', `translate(${X + W + 2} ${Y + H + 2})`); cur.style.opacity = String(1 - c.k);
      },
    };
  },
};

/* 顺序 = 沿着圈排的顺序(第一个在开场时停在正上方,顺时针)。排的时候顾着这几条:
   - 立体的和平面的隔着放;同一类的不挨着:两张「线稿」(设计稿 / 缓动曲线)隔得远远的(2026-12-25 用户:设计稿和缓动曲线挨太近,分开放);
     两沓图(公众号封面 / AI 海报)一个在下、一个在左上
   - 正下方那一格在「查看作品」按钮底下,地方矮 —— 放最扁的那沓封面
   2026-12-25 用户:那团流动的玻璃和珠光体「和我的作品没有关系」,删掉了(原来在终端和字体样张之间、封面和缓动曲线之间);其余的顺序没动。 */
/* —— 小件:我做过的那套 3D 图标(2026-12-26 用户:「这个元素可以再来一点,就像 lifeval 它这个元素挺多的」)。
      图是作品里的 3D 图标渲染(docs/v6/stickers/,作品 feed 的背景装饰用的也是这套),比那十件大的小一半,穿插在它们之间:
      有的往里收、有的往外探,不在一个圈上,看着才是「散开的一堆」而不是排队。每一件自己慢慢左右晃;手机上不出现(已经够满了) —— */
const icon = (name: string, s: number, r: number, depth: number, swing: number, src = `v6/stickers/${name}.webp?v=6`, ar = 1): Piece => ({
  id: name, ar, s, r, depth, small: true,      // 小件手机上也出现(2026-12-26 用户:「手机端的元素怎么比电脑端的少」;原来写的是 m: false)
  mount(c) {
    const im = el('img', 'pc-icon', c.el);
    im.alt = ''; im.draggable = false; im.decoding = 'async'; im.src = src;
    const ph = name.length * 1.3;
    return { frame(t) { if (!c.reduced) im.style.rotate = `${(Math.sin(t * (0.5 + swing * 0.04) + ph) * swing).toFixed(2)}deg`; } };
  },
});
/* —— 像素混搭字:我自己做的那套 PIXEL Remix 字体(design-gallery 字体页;2026-12-26 用户:加的几个元素风格太单一,「放一个这个字体的,组合成 pixel」)。
      5×7 点阵拼出 PIXEL 五个字母,同一副骨架、每个字母换一种「像素元素」和一种颜色(方块 / 小方块 / 圆角块 / 圆点 / 串珠 / 横条 / 菱格 / 叉格)——
      位图、元素的画法、色板都照那套字体的源码。自己的小动效:隔一会儿有一个字母换一种元素和颜色(这套字的玩法就是「混搭」);点它:五个一起换 —— */
export const pixel: Piece = {
  id: 'pixel', ar: 2700 / 760, s: 250, r: -5, m: false, depth: 0.8,
  mount(c) {
    const root = svg('svg', { class: 'pc-pixel', viewBox: '-30 -30 2760 760' }, c.el);
    const word = [...'PIXEL'];
    let x = 0;
    const paths = word.map((ch) => { const p = svg('path', { transform: `translate(${x} 0)` }, root); x += PXB[ch][0].length * 100 + 100; return p; });
    let st = [0, 4, 7, 5, 2], co = [2, 4, 0, 5, 3], next = -1, turn = 0;
    const paint = (i: number) => { paths[i].setAttribute('d', pxPath(PXB[word[i]], PXS[st[i]])); paths[i].setAttribute('fill', PXC[co[i]]); };
    const remix = (i: number) => {
      /* 换一种这个词里别的字母没在用的元素和颜色(一个词里不重样) */
      for (let n = 1; n < PXS.length; n++) { const v = (st[i] + n * 3) % PXS.length; if (!st.includes(v)) { st[i] = v; break; } }
      for (let n = 1; n < PXC.length; n++) { const v = (co[i] + n * 3) % PXC.length; if (!co.includes(v)) { co[i] = v; break; } }
      paint(i);
      if (!c.reduced) paths[i].animate([{ transform: `translate(${paths[i].transform.baseVal[0].matrix.e}px, 0) scale(0.6)`, opacity: 0 }, { transform: `translate(${paths[i].transform.baseVal[0].matrix.e}px, 0) scale(1)`, opacity: 1 }], { duration: 380, easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)' });
    };
    word.forEach((_, i) => paint(i));
    return {
      frame(t) {
        if (c.reduced) return;
        if (next < 0) next = t + 2.2;
        if (t >= next) { next = t + 1.7; remix([1, 3, 0, 4, 2][turn++ % 5]); }
      },
      click() { word.forEach((_, i) => remix(i)); },
    };
  },
};

/* 材质字母(字体页 MATERIAL 那套):2026-12-26 用户先说「还有毛茸茸材质」,看了整套字母表后点名「N G D 都不错」——
   绿色铝膜气球的 N、青苔绒的 G、鹅黄长绒的 D。(中间试过淡紫长绒 S、豹纹 K、奶白羊羔绒 D:豹纹用户说不好看,另两个换成点名的这三个)
   和光滑的 3D 图标不是一个质感,小件的风格才不单一。图在 docs/writing/assets/works/brand-mat/;G 和 D 的原图只有 110 像素左右,所以放得小一点 */
const MAT = 'writing/assets/works/brand-mat/';
const matN = icon('mat-n', 116, -8, 1.06, 5, `${MAT}n.png`, 195 / 220);
const matG = icon('mat-g', 62, 9, 0.96, 6,      /* 0.68(圈内侧)→ 0.96:用户:「这个 G 感觉没在环圈上」,原来它被拉到圈里面、贴着标题 */
  `${MAT}fur-g.png`, 110 / 117);
const matD = icon('mat-d', 84, -7, 1.08, 5, `${MAT}fur-d.png`, 106 / 114);

/* 大小分层(2026-12-26 用户:「那些环形元素增加一些大小层次感」):原来大件都在 170–250 之间、小件都在 75–95,只有两档,看着一样大。
   现在拉成四档 —— 主角(IP 小人 276、封面叠 256、三个表情 232)、中件(设计稿 186、终端 176、海报 172、镀铬环 150、流体球 142 —— 一开始放在主角档 214,用户:「那个弥散流体的圆球一直很大」→ 收到中件)、
   小件(曲线 132、黏土十字 118、气球 N 116、机器人 96)、点缀(D 84、放大镜 66、G 62) */
export const PIECES: Piece[] = [
  frame,
  flow,
  terminal, matD,
  figure, icon('icon-robot', 96, -6, 1.06, 5),
  mascots,
  covers, icon('icon-magnifier', 66, -10, 1.08, 5),
  matN, easing, matG,      // pixel 那件先撤下:2026-12-26 用户觉得这套字更适合当首屏的大标题,标题用了,圈里就不再重复放
  rings,      // 2026-12-26 用户:场记板、话筒两件删除
  posters, clay,
];
