import { mountDots } from './dots';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createGL } from './spread/gl';
import { Wordmark } from './Wordmark';
import { PXB, PXS, pxPath } from './pixel-font';
import { PIECES, type Api, type Ctx } from './spread/pieces';

/* V6 首屏 · 从中心向四周散开(2026-12-25 用户:首屏还是改回之前那种从中心向周边扩散的感觉,每个元素做差异化设计)。
   版式和上一版那一圈(Hero.tsx,?hero=ring)是同一套:文字居中;四周一圈物件开场从中间散开,之后整圈绕着中心非常慢地转,
   每件自己再慢慢漂,大的伸出屏幕。不一样的是那一圈东西:不再是旧图标贴纸,换成 10 件现做的 ——
   形状、材质、技术各不相同(镀铬 / 黏土 / 流体 / Hello Chat 的三个小家伙 / 字体样张 / Liquid Glass 上的缓动曲线 / 终端 / 文章封面 / AI 海报 / 毛玻璃的设计稿卡片),
   碰每一件的反应也不一样。物件都在 spread/pieces.ts,加一件只动那里。 */

/* 大标题里的英文和数字用 PIXEL Remix 那套像素混搭字(2026-12-26 用户:「这种字体是不是反而是个作为 hero 的字体」):
   每个字母一种像素元素;颜色只用标题的字色一种(用户:「字体要不就别这么五颜六色?」)。这套字没有中文。
   同一天试过换成 3D 材质字母、排两行(用户:像素字「太普通了」)—— 做出来用户说「也不好」,选了回到单色像素字;材质字那版的代码和图都删了 */
const px = (ch: string, w: number, c: number) => {
  if (ch === ' ') return <span className="px-sp" />;      // 词间空:像素字的字面比普通空格宽得多,空格也要跟着放宽
  const rows = PXB[ch];
  if (!rows) return ch;
  const cols = rows[0].length, st = PXS[(w * 3 + c * 5) % PXS.length];
  /* 2026-12-26 用户:像素字「能不能更加有质感一些呢?层次不齐一点」——
     质感:每颗像素做成鼓起来的小块:底下一层厚度(.px-ex)+ 面过一道光照滤镜(#px-puff:受光的边亮、背光的边暗、一点高光);
     参差:每个字高低错一点、大小差一点(PX_RISE / PX_SIZE,按字的位置取,不是随机,每次一样)。
     不歪:一开始还给每个字转了几度,用户:「不是歪七扭八、还是要竖立」→ 字都是正的,只有高低和大小不齐 */
  const j = (w * 3 + c * 5) % 8, d = pxPath(rows, st), tint = (c * 3 + w) % 4 === 1;      // 四个字里一个带颜色
  return (
    <svg aria-hidden="true" className={tint ? `px tint t${((c >> 2) + w) % PX_TINT.length}` : 'px'} style={{ aspectRatio: `${cols * 100 + 100} / 700`, '--k': PX_SIZE[j], '--rise': PX_RISE[j] / 100, '--gap': PX_GAP[(w * 5 + c * 3) % 8], color: tint ? PX_TINT[((c >> 2) + w) % PX_TINT.length] : undefined } as CSSProperties} viewBox={`-50 0 ${cols * 100 + 100} 700`}>
      <path className="px-ex" d={d} transform="translate(0 30)" />
      <path className="px-top" d={d} filter={tint ? 'url(#px-gloss)' : 'url(#px-puff)'} />
    </svg>
  );
};
/* 用户接着说明:「就是大小间距之类的」→ 不齐的是字的大小、字距和高低,幅度拉开;大小是真的改字高(字宽、字距跟着变),不是原地缩放 */
const PX_RISE = [0, -8, 7, -3, 9, -6, 4, -10], PX_SIZE = [1, 1.26, 0.82, 1.12, 0.76, 1.3, 0.9, 1.06], PX_GAP = [-0.07, 0, -0.1, 0.04, -0.06, -0.11, 0.02, -0.04];      // 2026-12-26 用户:「字母之间要更加紧凑」→ 整体收紧(原来 -0.05 ~ 0.16),还是各不相同
/* 两个词的身份一律排成上下两行,整体放大;短的那行字放大一些,两行的宽度不至于差太多
   (2026-12-26 用户:「整体更大一点、然后 2 个单词的都两行、但是需要放大某个字母保持尺寸均衡」)。
   行的倍数 k:按两行字数的比例来(开 0.6 次方,不是硬拉到等宽),封顶 1.6 —— UI 只有两个字,拉到和 Designer 等宽会比它高四倍。
   一个词的(Writer)只有一行,放大 1.3 */
const rows = (label: string) => {
  const cut = label.lastIndexOf(' ');      // 只在最后一个空格处分行:「UI UX」留在同一行
  const ws = cut < 0 ? [label] : [label.slice(0, cut), label.slice(cut + 1)];
  const long = Math.max(...ws.map((x) => x.length));
  let at = 0;
  return ws.map((text) => {
    const row = { text, at, k: ws.length === 1 ? 1.3 : Math.min(1.6, Math.pow(long / text.length, 0.6)) };
    at += text.length + 1;
    return row;
  });
};
/* 颜色(2026-12-26 用户:「不错,要不要加点颜色」):不是每个字一个颜色(之前那版用户嫌「五颜六色」),
   大部分字还是字色(白),每个词里隔几个字有一个带颜色;四个颜色,橙是站点的主题橙 */
const PX_TINT = ['#FF7B3D', '#6C9BFF', '#F6C445', '#4FD39A'];
/* 像素字的光照滤镜,整页只放一份。单位是字的 viewBox(一格 100) */
const PxDefs = () => (
  <svg aria-hidden="true" height="0" style={{ position: 'absolute' }} width="0">
    <filter colorInterpolationFilters="sRGB" height="140%" id="px-puff" width="140%" x="-20%" y="-20%">
      <feGaussianBlur in="SourceAlpha" result="b" stdDeviation="13" />
      <feDiffuseLighting diffuseConstant="1.12" in="b" lightingColor="#fff" result="d" surfaceScale="5"><feDistantLight azimuth="235" elevation="58" /></feDiffuseLighting>
      <feComposite in="SourceGraphic" in2="d" k1="1" operator="arithmetic" result="lit" />
      <feSpecularLighting in="b" lightingColor="#fff" result="s" specularConstant="0.55" specularExponent="26" surfaceScale="5"><feDistantLight azimuth="235" elevation="52" /></feSpecularLighting>
      <feComposite in="s" in2="SourceAlpha" operator="in" result="s2" />
      <feComposite in="lit" in2="SourceAlpha" operator="in" result="lit2" />
      <feMerge><feMergeNode in="lit2" /><feMergeNode in="s2" /></feMerge>
    </filter>
    {/* 带颜色的字用这个:受光压暗得轻(漫反射只压到七成五为止),不然橙色发棕、黄色发金 */}
    <filter colorInterpolationFilters="sRGB" height="140%" id="px-gloss" width="140%" x="-20%" y="-20%">
      <feGaussianBlur in="SourceAlpha" result="b" stdDeviation="13" />
      <feDiffuseLighting diffuseConstant="1.12" in="b" lightingColor="#fff" result="d" surfaceScale="5"><feDistantLight azimuth="235" elevation="58" /></feDiffuseLighting>
      <feComponentTransfer in="d" result="d2"><feFuncR intercept="0.74" slope="0.3" type="linear" /><feFuncG intercept="0.74" slope="0.3" type="linear" /><feFuncB intercept="0.74" slope="0.3" type="linear" /></feComponentTransfer>
      <feComposite in="SourceGraphic" in2="d2" k1="1" operator="arithmetic" result="lit" />
      <feSpecularLighting in="b" lightingColor="#fff" result="s" specularConstant="0.5" specularExponent="26" surfaceScale="5"><feDistantLight azimuth="235" elevation="52" /></feSpecularLighting>
      <feComposite in="s" in2="SourceAlpha" operator="in" result="s2" />
      <feComposite in="lit" in2="SourceAlpha" operator="in" result="lit2" />
      <feMerge><feMergeNode in="lit2" /><feMergeNode in="s2" /></feMerge>
    </filter>
  </svg>
);
/* 2026-12-26 用户:大标题用特殊字体(先像素字、后材质字),这两套字都没有中文 →「只能改为英文」。英文是照原来四个中文身份直译的(原文:UI 设计师 / 动效设计师 / 公众号作者 / Vibe Coder) */
/* 2026-12-26 用户:「UI / Designer」两行时 UI 只有两个字、放得很大也压不住下面一行 →「要不改成 UI UX?」→ 第一行是 UI UX */
const ROLES = ['UI UX Designer', 'Motion Designer', 'Writer', 'Vibe Coder'];
const MAIL = 'chentongrong1@gmail.com';
function toggleTheme() {
  const root = document.documentElement;
  const sys = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const next = (root.dataset.theme || sys) === 'dark' ? 'light' : 'dark';
  if (next === sys) { delete root.dataset.theme; try { localStorage.removeItem('v6-theme'); } catch { /* 忽略 */ } }
  else { root.dataset.theme = next; try { localStorage.setItem('v6-theme', next); } catch { /* 忽略 */ } }
}

const LAP = 200;   // 整圈转一周的秒数
/* 电脑上每个位置的远近(1 = 贴着外圈)和沿圈的小错位(占整圈的比例),故意不规则 */
const DEPTH = [0.84, 1, 0.92, 0.95, 0.9, 0.78, 0.9, 1, 0.9, 0.97];
const SHIFT = [0, -0.004, 0.008, 0.004, -0.005, 0, 0.006, -0.006, 0.004, -0.004];
const RX = 46;     // 椭圆半径:首屏宽 / 高的百分比
const RY = 45;
const RX_NARROW = 47;      // 44 → 47(2026-12-25):手机上多放了一件,转到左右两边的物件会碰到中间那句小字的头尾;往外让 11px

const HOLD = 2600; // 每个身份停留(毫秒)


/* alt:对比版(?hero=type)—— 顶栏照旧,首屏那一圈物件和中间的字换成传进来的内容 */
export default function HeroSpread({ alt }: { alt?: ReactNode } = {}) {
  const [idx, setIdx] = useState(0);
  const [widths, setWidths] = useState<number[]>([]);
  const [heights, setHeights] = useState<number[]>([]);
  const [paused, setPaused] = useState(false);
  /* 首屏底色:橙 / 素,右上角的小圆点切换,记住上次的选择 */
  /* 默认底色:2026-12-26 上午用户定过默认橙色;同一天大标题换成像素混搭字后,用户:「感觉只适合放在黑背景上、橙色背景不行」→ 默认改回素底(深色下是纯黑),橙色留在右上角的开关里。
     存储的键名换成 v6-hero2:之前存过 orange 的浏览器也回到新的默认 */
  const [plain, setPlain] = useState(() => { try { return localStorage.getItem('v6-hero2') !== 'orange'; } catch { return true; } });
  const togglePlain = () => setPlain((p) => { try { localStorage.setItem('v6-hero2', p ? 'orange' : 'plain'); } catch { /* 忽略 */ } return !p; });
  /* 作品区背景的环境光 + 装饰元素:开 / 关(2026-12-25 用户:加个开关)。
     默认是关的(同一天用户:环境色那些默认是关的),点开以后记住;手机和电脑一样(用户:手机上的开关保持和电脑上一致,默认都关),
     只是手机上装饰元素本来就不展示,开关只管环境光。
     作品区在 .v6 外面,所以状态挂在 html[data-fx] 上(只有开的时候写 "on");样式在 feed.css */
  const [fx, setFx] = useState(() => { try { return localStorage.getItem('v6-fx') === 'on'; } catch { return false; } });
  useEffect(() => {
    const root = document.documentElement;
    if (fx) root.dataset.fx = 'on'; else delete root.dataset.fx;
    try { if (fx) localStorage.setItem('v6-fx', 'on'); else localStorage.removeItem('v6-fx'); } catch { /* 忽略 */ }
  }, [fx]);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const thingsRef = useRef<HTMLDivElement>(null);
  const dotsRef = useRef<HTMLCanvasElement>(null);
  const idxRef = useRef(0);
  idxRef.current = idx;

  /* 量每个身份词的宽度,标题宽度跟着当前词走;字体加载完、窗口变化时重量 */
  useLayoutEffect(() => {
    const measure = () => { setWidths(wordRefs.current.map((el) => (el ? Math.ceil(el.offsetWidth) : 0))); setHeights(wordRefs.current.map((el) => (el ? Math.ceil(el.offsetHeight) : 0))); };
    measure();
    document.fonts?.ready.then(measure);
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  /* 自动轮换;页面不可见、鼠标停在标题上时暂停 */
  useEffect(() => {
    if (paused) return;
    const t = window.setInterval(() => {
      if (!document.hidden) setIdx((idxRef.current + 1) % ROLES.length);
    }, HOLD);
    return () => window.clearInterval(t);
  }, [paused]);

  /* 一圈物件:进场时从中心沿各自方向散开,之后整圈慢慢转(位置写成 cqw / cqh,窗口怎么变都跟着首屏走);
     同一个时钟里顺便驱动每一件自己的画面,以及鼠标碰到哪一件 */
  useEffect(() => {
    const box = thingsRef.current;
    const hero = box?.parentElement;
    if (!box || !hero) return;
    const all = [...box.children] as HTMLElement[];
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gl = createGL();
    const theme = () => {
      const cs = getComputedStyle(hero);
      const n = (cs.backgroundColor.match(/[\d.]+/g) ?? ['0', '0', '0']).map(Number);
      const k = (cs.color.match(/[\d.]+/g) ?? ['0', '0', '0']).map(Number);
      return { ink: cs.color, bg: [n[0] / 255, n[1] / 255, n[2] / 255] as [number, number, number], dark: (k[0] * 0.299 + k[1] * 0.587 + k[2] * 0.114) / 255 > 0.6 };
    };
    type Slot = { i: number; el: HTMLElement; ctx: Ctx; api: Api; raw: { x: number; y: number; over: boolean } };
    const slots: Slot[] = [];
    const th = theme();
    PIECES.forEach((p, i) => {
      const el = all[i], body = el.querySelector<HTMLElement>('.stk-body')!;
      const ctx: Ctx = { el: body, p: { x: 0, y: 0 }, k: 0, over: false, w: el.offsetWidth, h: el.offsetHeight, dpr: Math.min(2, window.devicePixelRatio || 1), dark: th.dark, ink: th.ink, bg: th.bg, reduced: still, gl };
      let api: Api | false | void;
      try { api = p.mount(ctx); } catch (e) { api = false; if (import.meta.env.DEV) console.warn('[spread]', p.id, e); }
      if (api === false) { el.style.display = 'none'; return; }     // 这台设备做不了的那几件(没有 WebGL2)不上场,其余的重新排开
      slots.push({ i, el, ctx, api: api || {}, raw: { x: 0, y: 0, over: false } });
    });
    const els = slots.map((s) => s.el);
    const few = slots.filter((s) => PIECES[s.i].m !== false).map((s) => s.el);

    /* 沿椭圆「等距」排,不是「等角」排:首屏又宽又扁,等角排的话左右两头的物件会挤成一堆、上下两边又很稀。
       先按实际像素把椭圆周长分成很多小段,存一张「走了多远 → 角度」的表 */
    let lut: { key: string; ang: Float32Array } | null = null;
    const angleAt = (t: number, rxPx: number, ryPx: number) => {
      const key = `${Math.round(rxPx)}x${Math.round(ryPx)}`;
      if (!lut || lut.key !== key) {
        const N = 720;
        const len = new Float32Array(N + 1);
        for (let j = 1; j <= N; j++) {
          const a = ((j - 0.5) / N) * Math.PI * 2;
          len[j] = len[j - 1] + Math.hypot(rxPx * Math.cos(a), ryPx * Math.sin(a));   // 圈从正上方起算(下面减了 90°)
        }
        const ang = new Float32Array(N + 1);
        let j = 0;
        for (let m = 0; m <= N; m++) {
          const want = (m / N) * len[N];
          while (j < N && len[j + 1] < want) j++;
          const span = len[j + 1] - len[j] || 1;
          ang[m] = ((j + (want - len[j]) / span) / N) * Math.PI * 2;
        }
        lut = { key, ang };
      }
      const N = lut.ang.length - 1;
      const u = (((t % 1) + 1) % 1) * N;
      const i0 = Math.floor(u);
      return lut.ang[i0] + (lut.ang[Math.min(N, i0 + 1)] - lut.ang[i0]) * (u - i0);
    };
    /* 每一件在圈上占多长,按它自己的个头分:大的多占、小的少占,相邻两件之间的空隙才一样宽 */
    const fractions = (list: HTMLElement[]) => {
      const size = list.map((el) => { const t = PIECES[slots[els.indexOf(el)].i]; return Math.max(t.s, t.s / t.ar) + (t.small ? 10 : 60); });
      const total = size.reduce((x, y) => x + y, 0);
      let at = 0;
      return size.map((w, j) => { if (j) at += (size[j - 1] + w) / 2; return at / total; });
    };
    const fracAll = fractions(els);
    const fracFew = fractions(few);
    let narrow = box.clientWidth < 720;
    const place = (turn: number, spread: number) => {
      narrow = box.clientWidth < 720;
      const rx = narrow ? RX_NARROW : RX;
      const shown = narrow ? few : els;
      els.forEach((el) => {
        const n = shown.indexOf(el);
        el.style.display = n < 0 ? 'none' : '';
        if (n < 0) return;
        const ryc = narrow ? 38 : RY - 5;      /* 圈下移半个顶栏高以后,竖向半径跟着收(电脑 45 → 40,手机 43 → 38),不然底下一排掉出头图 */      // 手机:原来 36、整圈再下移 4(为了不碰顶栏);2026-12-26 用户:「手机上圆形元素不会经过顶栏下方吗?」→ 和电脑一样,上面一排伸到顶栏下面
        const a = angleAt((narrow ? fracFew : fracAll)[n] + (narrow ? 0 : SHIFT[n % SHIFT.length]) + turn, (rx / 100) * box.clientWidth, (ryc / 100) * box.clientHeight) - Math.PI / 2;
        /* 电脑:每一件离中心的远近不一样,看着才不像排队;手机:都走同一个圈,不然圈上有缺口 */
        const k = (narrow ? 1 : PIECES[slots[els.indexOf(el)].i].depth ?? DEPTH[n % DEPTH.length]) * spread;
        el.style.transform = `translate(calc(-50% + ${(Math.cos(a) * rx * k).toFixed(3)}cqw), calc(-50% + ${(Math.sin(a) * ryc * k).toFixed(3)}cqh + var(--top-h, 72px) * 0.5))`      /* 整圈下移半个顶栏高(2026-12-26 用户:「会不会太顶了?」—— 头图顶到页面最上面以后,上面一排大半截塞在顶栏下面):圈的中心落在顶栏以下那块的正中,上面一排只是蹭到顶栏 */;
      });
    };
    const measure = () => slots.forEach((s) => { if (s.el.offsetWidth) { s.ctx.w = s.el.offsetWidth; s.ctx.h = s.el.offsetHeight; } });

    let raf = 0;
    let visible = true;
    let last = performance.now();
    let turn = 0;      // 已经转过的圈数;只在看得见的时候累加
    let age = 0;       // 进场 / 每一件自己的时间
    const step = (dt: number) => {
      age += dt;
      if (still) place(0, 1);
      else {
        turn += dt / LAP;
        /* 进场参考 OpenAI「Cooking with Codex」片尾:一下子全出现在中间一小团,马上向外散开,开头很快、越来越慢 */
        const p = Math.min(1, age / 1.6);
        place(turn, 0.36 + 0.64 * (1 - Math.pow(1 - p, 5)));
      }
      const e = 1 - Math.exp(-dt * 9), ek = 1 - Math.exp(-dt * 7);
      for (const s of slots) {
        if (s.el.style.display === 'none') continue;
        const c = s.ctx;
        c.over = s.raw.over;
        c.p.x += ((s.raw.over ? s.raw.x : 0) - c.p.x) * e; c.p.y += ((s.raw.over ? s.raw.y : 0) - c.p.y) * e;
        c.k += ((s.raw.over ? 1 : 0) - c.k) * ek;
        try { s.api.frame?.(age, dt); } catch (err) { if (import.meta.env.DEV) console.warn('[spread]', PIECES[s.i].id, err); s.api = {}; }
      }
    };
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (visible && !document.hidden) step(dt);
      raf = requestAnimationFrame(tick);
    };
    place(0, still ? 1 : 0.36);
    measure();
    step(0);
    raf = requestAnimationFrame(tick);
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; });
    io.observe(box);
    const ro = new ResizeObserver(measure);
    ro.observe(box);

    /* 深浅色 / 首屏底色变了:每一件拿到新的字色和底色 */
    const retheme = () => requestAnimationFrame(() => { const t = theme(); slots.forEach((s) => { s.ctx.ink = t.ink; s.ctx.bg = t.bg; s.ctx.dark = t.dark; }); });
    const mo = new MutationObserver(retheme);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const wrap = hero.closest('.v6');
    if (wrap) mo.observe(wrap, { attributes: true, attributeFilter: ['data-hero'] });
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', retheme);

    /* 鼠标 / 手指碰到哪一件:这一件拿到指针在它里面的位置(-1 ~ 1);整件也跟着鼠标挪一点(--hx / --hy,样式在 hero.css) */
    let held: Slot | null = null;
    const drop = () => { if (held) { held.raw.over = false; held.el.style.setProperty('--hx', '0'); held.el.style.setProperty('--hy', '0'); held = null; } };
    const find = (e: Event) => { const el = (e.target as HTMLElement).closest<HTMLElement>('.stk'); return el ? slots.find((s) => s.el === el) ?? null : null; };
    const onMove = (e: PointerEvent) => {
      const s = find(e);
      if (s !== held) { drop(); if (s) s.api.enter?.(); }
      if (!s) return;
      held = s;
      const r = s.el.getBoundingClientRect();
      const x = Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / r.width - 0.5)), y = Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.5));
      s.raw.x = x * 2; s.raw.y = y * 2; s.raw.over = true;
      if (e.pointerType === 'mouse') { s.el.style.setProperty('--hx', x.toFixed(3)); s.el.style.setProperty('--hy', y.toFixed(3)); }
    };
    const onOut = (e: PointerEvent) => { if (!(e.relatedTarget as HTMLElement | null)?.closest?.('.stk')) drop(); };
    const onClick = (e: MouseEvent) => { find(e)?.api.click?.(); };
    box.addEventListener('pointermove', onMove); box.addEventListener('pointerdown', onMove);
    box.addEventListener('pointerout', onOut); box.addEventListener('pointercancel', drop); box.addEventListener('click', onClick);

    /* 调试:预览面板在后台时动画帧不走,用它手动推进时间 / 模拟鼠标 */
    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__sp = {
        step: (dt = 1 / 30, n = 1) => { for (let i = 0; i < n; i++) step(dt); return { age, turn }; },
        hover: (id: string, x = 0, y = 0) => { slots.forEach((s) => { s.raw.over = PIECES[s.i].id === id; if (s.raw.over) { s.raw.x = x; s.raw.y = y; s.api.enter?.(); } }); },
        leave: () => slots.forEach((s) => { s.raw.over = false; }),
        click: (id: string) => slots.find((s) => PIECES[s.i].id === id)?.api.click?.(),
        ids: () => slots.map((s) => PIECES[s.i].id),
      };
    }
    return () => {
      cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); mo.disconnect(); mq.removeEventListener('change', retheme);
      box.removeEventListener('pointermove', onMove); box.removeEventListener('pointerdown', onMove);
      box.removeEventListener('pointerout', onOut); box.removeEventListener('pointercancel', drop); box.removeEventListener('click', onClick);
      slots.forEach((s) => { try { s.api.dispose?.(); } catch { /* 忽略 */ } s.ctx.el.replaceChildren(); });
      gl?.dispose();
    };
  }, []);

  /* 底上的网点:等距排开,但每个点的大小跟着一片平滑起伏的「地形」变,有的地方密实、有的地方几乎看不见。
     电脑上鼠标所在的那一片网点会变大变亮,跟着鼠标走(2026-12-23 用户);触屏没有这一层 */
  useEffect(() => {
    const cv = dotsRef.current;
    const hero = cv?.parentElement;
    if (!cv || !hero) return;
    return mountDots(cv, hero, () => (hero.closest('.v6') as HTMLElement | null)?.dataset.hero === 'plain');
  }, []);

  const n = ROLES.length;

  /* 顶栏固定在屏幕顶部。滚过首屏以后打上 data-past:橙底时的白字样式只在首屏上用,到了下面换回跟页面走的颜色 */
  const top = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = top.current;
    const hero = el?.parentElement?.querySelector('.hero');
    if (!el || !hero) return;
    let lastY = window.scrollY;
    const check = () => {
      const y = window.scrollY;
      /* 手机上顶栏第二行(三个 tab):往下看时收起,往回拉 / 回到顶上时展开(样式只在窄屏用它,见 spread.css) */
      if (y < 80) el.removeAttribute('data-hide');
      else if (y > lastY + 4) el.setAttribute('data-hide', '');
      else if (y < lastY - 4) el.removeAttribute('data-hide');
      if (Math.abs(y - lastY) > 4) lastY = y;
      el.toggleAttribute('data-past', hero.getBoundingClientRect().bottom < 64);
      /* 现在看到哪一段:顶栏对应的那一项高亮(2026-12-26 用户:右上角文字默认灰色、高亮白色) */
      const mid = window.innerHeight * 0.45;
      const w1 = document.getElementById('work-1'), ab = document.getElementById('about');
      const at = w1 && w1.getBoundingClientRect().top < mid ? 'work' : ab && ab.getBoundingClientRect().top < mid ? 'about' : '';
      if (el.dataset.at !== at) el.dataset.at = at;
      el.toggleAttribute('data-scrolled', y > 8);   // 页面往下滚了才给顶栏加模糊底
      el.style.setProperty('--bar', Math.min(1, y / 64).toFixed(3));
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => { window.removeEventListener('scroll', check); window.removeEventListener('resize', check); };
  }, []);

  return (
    <div className="v6" data-hero={plain ? 'plain' : 'orange'} id="top">
      <header className="v6-top bar2" ref={top}>
        {/* 左上角只有字(2026-12-25 用户:只需要一个字体 logo;那个花瓣形不喜欢) */}
        <a aria-label="Toren,回到顶部" className="v6-mark" href="#top"><Wordmark /></a>
        <nav>
          {/* 顺序跟着页面走:先简介(关于),再作品(2026-12-26 用户:「先是关于」;原来是 作品 / 关于 / 联系) */}
          <a href="#about">关于</a>
          <a href="#work-1">作品</a>
          <a href={`mailto:${MAIL}`}>联系</a>
          <button aria-label={plain ? '首屏换成橙色底' : '首屏换成素色底'} aria-pressed={plain} className="v6-theme v6-swatch" onClick={togglePlain} title="首屏底色:橙 / 素" type="button"><i /></button>
          <button aria-label={fx ? '关掉背景的环境光和装饰元素' : '打开背景的环境光和装饰元素'} aria-pressed={fx} className="v6-theme v6-fx" onClick={() => setFx((v) => !v)} title="背景:环境光 + 装饰元素" type="button">
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path className="sp" d="M10.5 6.2Q11.7 11.8 17.3 13Q11.7 14.2 10.5 19.8Q9.3 14.2 3.7 13Q9.3 11.8 10.5 6.2Z" />
              <path className="sp" d="M18.4 2.9Q18.9 5.1 21.1 5.6Q18.9 6.1 18.4 8.3Q17.9 6.1 15.7 5.6Q17.9 5.1 18.4 2.9Z" />
              <path className="off" d="M4.5 20.5l16-16" />
            </svg>
          </button>
          {/* 深浅色:12-26 用户说「就是要自动适配,是系统的」拿掉了开关;2026-12-30 用户:「导航栏右边,切换日夜间的功能加回来吧」。
              没切过还是跟系统;切过就记住(和系统一样时清掉记录,又回到跟系统) */}
          <button aria-label="切换深色 / 浅色模式" className="v6-theme" onClick={toggleTheme} title="深色 / 浅色" type="button">
            <svg aria-hidden="true" className="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7" /></svg>
            <svg aria-hidden="true" className="moon" viewBox="0 0 24 24"><path d="M20.4 13.6A8.4 8.4 0 1 1 10.4 3.6a6.6 6.6 0 0 0 10 10z" /></svg>
          </button>
        </nav>
      </header>

      {alt ? <section className="hero tb">{alt}</section> : (
      <section className="hero sp">
        <canvas aria-hidden="true" className="hero-dots" ref={dotsRef} />
        <div aria-hidden="true" className="hero-things" ref={thingsRef}>
          {PIECES.map((t, i) => (
            <span className="stk" data-id={t.id} key={t.id} style={{ '--s': t.s, '--ar': t.ar, '--r': `${t.r}deg`, '--r0': `${(i % 2 ? 1 : -1) * (16 + ((i * 7) % 5) * 5)}deg`,
              /* 每一件自己的漂浮:方向按黄金角错开,相邻两件不会同向;幅度、转角、周期也各不相同 */
              '--fx': `${(Math.cos(i * 2.4) * (7 + (i * 5) % 6)).toFixed(1)}px`, '--fy': `${(Math.sin(i * 2.4) * (7 + (i * 5) % 6)).toFixed(1)}px`,
              '--fr': `${(i % 2 ? -1 : 1) * (2.5 + ((i * 3) % 4))}deg`, '--ft': `${(3.4 + ((i * 3) % 7) * 0.45).toFixed(2)}s` } as CSSProperties}>
              <span className="stk-fly"><span className="stk-body" /></span>
            </span>
          ))}
        </div>

        <div className="hero-copy">
          <PxDefs />
          {/* 首屏第一行:「我是同容,一名」→「我是同容」→ 挪到简介开头、这里空着 → 2026-12-26 用户:「都需要加上吧,首屏这第一行『同容 Toren』」(简介开头那句也留着)
              2026-12-30 用户:「名字是不是放在下面比较好?」→ 试过挪到标题下面,用户看了:「改回放在上面吧」。名字留在标题上面,别再挪 */}
          <p className="hero-who">同容 Toren</p>
          <h1 className="hero-title">
            <button
              aria-label={`身份:${ROLES.join('、')}。点击切换`}
              className="role"
              onClick={() => setIdx((idx + 1) % n)}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setPaused(true)}
              onPointerLeave={() => setPaused(false)}
              style={{ width: widths[idx] ? `${widths[idx]}px` : undefined, height: heights[idx] ? `${heights[idx]}px` : undefined }}
              type="button"
            >
              {ROLES.map((label, i) => {
                /* 当前词在中间;上一个往上出去,其余都在下面等着。每个字各自升上来,从第一个字到最后一个字依次错开 */
                const pos = i === idx ? 'cur' : i === (idx - 1 + n) % n ? 'out' : 'wait';
                return (
                  <span aria-hidden={i !== idx} className={`role-word ${pos}`} key={label} ref={(el) => { wordRefs.current[i] = el; }}>
                    {rows(label).map((row, r) => (
                      <span className="prow" key={r} style={{ '--rk': row.k } as CSSProperties}>
                        {[...row.text].map((ch, c) => <span className="ch" key={c} style={{ '--ci': row.at + c } as CSSProperties}>{px(ch, i, row.at + c)}</span>)}
                      </span>
                    ))}
                  </span>
                );
              })}
            </button>
          </h1>
        </div>
      </section>
      )}
    </div>
  );
}
