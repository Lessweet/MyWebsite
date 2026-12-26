import { useEffect, useRef, type CSSProperties } from 'react';
import { mountDots } from './dots';
import { LAY, WM_H, WM_TOP, WM_W } from './Wordmark';

/* 页尾:只有一个字 —— TOREN,左右撑满,和左上角字标是同一套字形(Wordmark.tsx;2026-12-25 用户:页尾也改成左上角字标的那套,就用一套)。
   样子照 blog.x.com 页尾那个大字(2026-12-25 用户:改成和参考一样的线条风格;hover 要有光感高亮):
   - 平时只有一条 1px 的轮廓线,半透明,里面是空的
   - 鼠标过来,身边一小圈的线被照亮:同一条轮廓叠三层(2.5px 淡 / 1.5px 中 / 0.75px 实),用一个跟着鼠标走的圆形渐变遮罩只露出身边那一块
   - 第一次滚到这里,线是一笔一笔画出来的
   点它回顶部。

   上面有几只「多人协作」的光标,各拖着一个名字标签(2026-12-25 用户:光标和尾巴的形式放到页尾;不要彩色,用 Liquid Glass 材质;
   标签是 UI / UX / Motion 这类设计技能;像在用钢笔工具做设计)。
   2026-12-25 用户:光标要真的在动、在操作、在调整 —— 一会儿这个字母这里改一改,一会儿那边字母改一改,像几个人在协作做东西。所以现在它们是真的在改这五个字形:
   - 字形拆成一个个锚点(连同各自的两根手柄),轮廓是按锚点现在的位置现拼出来的
   - 每只光标自己一套节奏:走到一个锚点 → 按下(锚点变实心,手柄长出来)→ 拖 —— 有时拖锚点(那一段轮廓鼓出去 / 收进来),
     有时拖一根手柄(弧度变了)→ 停一下,再微调一下 → 松手,歇一会儿 → 多半在旁边接着改两下,然后换一个字母
   - 改动都有边:离原样最多十来个像素,不出字形原来的左右上下边(字距、基线不乱),所以字一直认得出来,只是一直在被调 —— 没有「定稿」
   - N 是直角的:拖它的一个角,那条边的另一头跟着一起平移(边还是横平竖直)
   - 光标和标签是透明的玻璃:背后的轮廓线在标签的边上被折弯(做法和首屏那块玻璃板一样);锚点、手柄只用前景色,没有别的颜色 */
const R = WM_H * 0.45;      // 那圈光的半径(参考页:字高的 0.45)

/* at:一开始停在哪(横向 0 ~ 1 是整个字标的宽,纵向 0 ~ 1 是字高),吸到最近的锚点上;之后就自己到处改了。
   m:手机上也出现的那三只。手机上字标只有 90 来高,标签压在字上会把字盖住一大半 —— 所以手机上只改字形下半截的锚点,
   标签落在字标下面留出来的那条空里(foot.css 里手机的下边距就是给它留的) */
type Skill = { t: string; at: [number, number]; m?: [number, number] };
/* 2026-12-26 用户:手机上三只光标一开始都在底部一排 → 错开(一只在下、一只在上、一只在中间);标签也缩小了,所以不再只限下半截 */
const SKILLS: Skill[] = [
  { t: 'UI', at: [0.205, 0.1], m: [0.1, 0.95] },
  { t: 'UX', at: [0.41, 0.24], m: [0.42, 0.3] },
  { t: 'Motion', at: [0.6, 0.58], m: [0.74, 0.68] },
  { t: '3D', at: [0.745, 0.04] },
  { t: 'Vibe Coding', at: [0.868, 0.42] },
];
const NARROW = '(max-width: 700px)';      // 和 foot.css 里的断点是同一个
const ARROW = 'M2.4 1.7 19.6 8.5c1 .4 1 1.1.1 1.6l-6.6 3.2-3.2 6.6c-.5.9-1.2.9-1.6-.1Z';   // 光标:尖在左上角(2.4, 1.7)
const LENS = typeof CSS !== 'undefined' && CSS.supports('backdrop-filter', 'url(#a)') && /Chrom(e|ium)\//.test(navigator.userAgent);
const NS = 'http://www.w3.org/2000/svg';

/* 标签的「透镜」位移图:红 = 横向挪多少、绿 = 纵向挪多少。中间不动,越靠边越往里取 —— 一圈厚玻璃的棱。r0 是左上角(挨着光标的那个角)的圆角,比别的三个小 */
function lensMap(w: number, h: number, r: number, r0: number, bevel: number) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  if (!g) return '';
  const data = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = x + 0.5 - w / 2, dy = y + 0.5 - h / 2, rr = dx < 0 && dy < 0 ? r0 : r;
    const qx = Math.abs(dx) - (w / 2 - rr), qy = Math.abs(dy) - (h / 2 - rr);
    const d = -(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rr);      // 到边的距离,里面为正
    let nx = 0, ny = 0;
    if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; nx = qx / l; ny = qy / l; } else if (qx > qy) nx = 1; else ny = 1;
    const t = Math.min(1, Math.max(0, 1 - d / bevel)), k = t * t * (0.35 + 0.65 * t), i = (y * w + x) * 4;
    data.data[i] = 128 - 127 * nx * Math.sign(dx) * k; data.data[i + 1] = 128 - 127 * ny * Math.sign(dy) * k; data.data[i + 2] = 128; data.data[i + 3] = 255;
  }
  g.putImageData(data, 0, 0);
  return cv.toDataURL();
}

/* —— 字形拆成锚点 —— */
type V = [number, number];
/* p / ri / ro:原样的锚点、进手柄、出手柄(手柄是相对锚点的);d:锚点现在挪了多少;ai si / ao so:两根手柄现在转了多少、长了多少;ci / co:算好的手柄 */
type Nd = { p: V; ri: V | null; ro: V | null; d: V; ai: number; si: number; ao: number; so: number; ci: V; co: V; smooth: boolean; lock: number };
type Sub = { n: Nd[]; seg: boolean[] };      // seg[k]:第 k 个点到下一个点是不是曲线
type Glyph = { subs: Sub[]; x: number; dy: number; rect: boolean; dirty: boolean; els: SVGPathElement[]; x0: number; x1: number; y0: number; y1: number };
type Ref = { g: Glyph; sub: Sub; k: number; nd: Nd };

function parse(d: string): Sub[] {
  const tk = d.match(/[MCLZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? [];
  const subs: Sub[] = [];
  let cur: Sub | null = null, i = 0, cmd = '';
  const num = () => parseFloat(tk[i++]);
  const mk = (x: number, y: number): Nd => ({ p: [x, y], ri: null, ro: null, d: [0, 0], ai: 0, si: 1, ao: 0, so: 1, ci: [0, 0], co: [0, 0], smooth: false, lock: -1 });
  while (i < tk.length) {
    if (/[MCLZ]/i.test(tk[i])) cmd = tk[i++].toUpperCase();
    if (cmd === 'M') { cur = { n: [mk(num(), num())], seg: [] }; subs.push(cur); cmd = 'L'; }
    else if (cmd === 'C' && cur) {
      const a = cur.n[cur.n.length - 1], x1 = num(), y1 = num(), x2 = num(), y2 = num(), x = num(), y = num(), b = mk(x, y);
      a.ro = [x1 - a.p[0], y1 - a.p[1]]; b.ri = [x2 - x, y2 - y]; cur.n.push(b); cur.seg.push(true);
    } else if (cmd === 'L' && cur) { cur.n.push(mk(num(), num())); cur.seg.push(false); }
    else if (cmd === 'Z' && cur) {
      /* 最后一个点回到了起点:并成一个点(它的进手柄归起点) */
      const f = cur.n[0], l = cur.n[cur.n.length - 1];
      if (cur.n.length > 1 && Math.hypot(l.p[0] - f.p[0], l.p[1] - f.p[1]) < 0.05) { f.ri = l.ri; cur.n.pop(); } else cur.seg.push(false);
      cur = null; cmd = '';
    } else i++;
  }
  for (const sub of subs) for (const nd of sub.n) {
    nd.ci = nd.ri ? [nd.ri[0], nd.ri[1]] : [0, 0]; nd.co = nd.ro ? [nd.ro[0], nd.ro[1]] : [0, 0];
    const li = Math.hypot(nd.ci[0], nd.ci[1]), lo = Math.hypot(nd.co[0], nd.co[1]);
    /* 两根手柄在一条直线上 = 平滑点:拖一根,另一根跟着转 */
    nd.smooth = li > 0.5 && lo > 0.5 && (-nd.ci[0] * nd.co[0] - nd.ci[1] * nd.co[1]) / (li * lo) > 0.975;
  }
  return subs;
}
const F = (v: number) => (Math.round(v * 100) / 100).toString();
function build(g: Glyph) {
  let s = '';
  for (const sub of g.subs) {
    const n = sub.n, m = n.length;
    s += `M${F(n[0].p[0] + n[0].d[0])} ${F(n[0].p[1] + n[0].d[1])}`;
    for (let k = 0; k < m; k++) {
      const a = n[k], b = n[(k + 1) % m], ax = a.p[0] + a.d[0], ay = a.p[1] + a.d[1], bx = b.p[0] + b.d[0], by = b.p[1] + b.d[1];
      s += sub.seg[k] ? `C${F(ax + a.co[0])} ${F(ay + a.co[1])} ${F(bx + b.ci[0])} ${F(by + b.ci[1])} ${F(bx)} ${F(by)}` : `L${F(bx)} ${F(by)}`;
    }
    s += 'Z';
  }
  return s;
}
/* 自己带种子的随机数:每次打开页面,几只光标走的是同一套路数(好检查),看上去照样是乱的 */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export default function Foot() {
  const foot = useRef<HTMLElement>(null);
  const dots = useRef<HTMLCanvasElement>(null);
  useEffect(() => (dots.current && foot.current ? mountDots(dots.current, foot.current, () => document.querySelector<HTMLElement>('.v6')?.dataset.hero === 'plain', 0.14) : undefined), []);
  const link = useRef<HTMLAnchorElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const spot = useRef<SVGCircleElement>(null);
  const glow = useRef<SVGGElement>(null);
  const pen = useRef<SVGSVGElement>(null);
  const curs = useRef<HTMLSpanElement>(null);
  const defs = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const box = foot.current, a = link.current, el = svg.current;
    if (!box || !a || !el) return;
    const mid = { x: WM_W / 2, y: WM_TOP + WM_H / 2 };
    const pos = { ...mid }, to = { ...mid };
    let k = 0, on = false, raf = 0, last = 0, sweep = -1, fresh = true, timer = 0;
    const write = () => {
      spot.current?.setAttribute('cx', pos.x.toFixed(2)); spot.current?.setAttribute('cy', pos.y.toFixed(2));
      if (glow.current) glow.current.style.opacity = k.toFixed(3);
    };
    /* 那圈光:跟着鼠标走(带一点拖尾),进来时亮起、离开时暗下去。只在亮着的时候才跑动画帧 */
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      if (sweep >= 0) {
        /* 手机上没有 hover:线画完以后,光自己从左到右扫一遍 */
        sweep += dt / 2.2;
        pos.x = to.x = -R + (WM_W + 2 * R) * sweep; pos.y = to.y = WM_TOP + WM_H * 0.46;
        on = sweep < 1;
        if (!on) sweep = -1;
      } else {
        const e = 1 - Math.exp(-dt * 10);
        pos.x += (to.x - pos.x) * e; pos.y += (to.y - pos.y) * e;
      }
      k += ((on ? 1 : 0) - k) * (1 - Math.exp(-dt * (on ? 8 : 3.2)));
      write();
      raf = on || k > 0.004 ? requestAnimationFrame(tick) : 0;
      if (!raf) { k = 0; fresh = true; write(); }
    };
    const run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    const aim = (cx: number, cy: number) => {
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      to.x = ((cx - r.left) / r.width) * WM_W; to.y = WM_TOP + ((cy - r.top) / r.height) * WM_H;
      if (fresh) { pos.x = to.x; pos.y = to.y; fresh = false; }
    };
    const move = (e: PointerEvent) => { sweep = -1; aim(e.clientX, e.clientY); on = true; run(); };
    const leave = () => { on = false; };
    const up = (e: PointerEvent) => { if (e.pointerType !== 'mouse') leave(); };
    const focus = () => { if (a.matches(':focus-visible')) { to.x = mid.x; to.y = mid.y; if (fresh) { pos.x = to.x; pos.y = to.y; fresh = false; } on = true; run(); } };
    box.addEventListener('pointermove', move); box.addEventListener('pointerdown', move);
    box.addEventListener('pointerleave', leave); box.addEventListener('pointercancel', leave); box.addEventListener('pointerup', up);
    a.addEventListener('focus', focus); a.addEventListener('blur', leave);

    /* 第一次进到视野里:画线(CSS 里按 data-in 起动画);触屏再补一遍扫光 */
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const touch = window.matchMedia('(hover: none)').matches;
    let io: IntersectionObserver | null = null;
    const enter = () => {
      el.dataset.in = ''; a.dataset.in = '';
      timer2 = window.setTimeout(() => { simOn = true; kick(); }, 1900);      // 线画得差不多、光标都进场了,才开始动手改
      if (touch && !still) timer = window.setTimeout(() => { sweep = 0; fresh = false; on = true; run(); }, 1500);
    };
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(([en]) => { if (en.isIntersecting) { io?.disconnect(); enter(); } }, { threshold: 0.4 });
      io.observe(el);
    } else enter();

    /* —— 光标 —— */
    type Step = { d: number; run: (k: number) => void; begin?: () => void; end?: () => void; on?: boolean };
    type Cur = {
      i: number; el: HTMLElement; tag: HTMLElement; hd: SVGLineElement[]; kb: SVGCircleElement[]; an: SVGRectElement[];
      x: number; y: number;                 // 光标尖在哪(字标的单位)
      q: Step[]; t: number;                 // 排着队的动作、当前这个走了多久
      ref: Ref | null; mate: Ref | null;    // 正要去 / 正在改的锚点;N 上跟着一起动的另一个角
      shown: Ref | null; shown2: Ref | null; sel: boolean; ext: number;      // 画着锚点和手柄的那个点;手柄长出来了多少
      grab: 0 | 1 | 2; held: boolean; streak: number;                        // 抓的是锚点 / 进手柄 / 出手柄;是不是正按着
      fe?: SVGFEImageElement; dm?: SVGFEDisplacementMapElement; lw: number;
    };
    const cur: Cur[] = [], glyphs: Glyph[] = [], refs: Ref[] = [];
    let act: Cur[] = [];
    let scale = 1, W = 0, edge = 48, ready = false, vis = false, raf2 = 0, lastF = 0, simOn = false, loop = true, timer2 = 0;
    const mqN = window.matchMedia(NARROW);
    const rnd = rng(20261225);
    const nop = () => { /* 只是等着 */ };
    const io3 = (v: number) => v * v * (3 - 2 * v);
    const mj = (v: number) => v * v * v * (10 - 15 * v + 6 * v * v);      // 走过去:起步、收尾都慢,中间快(手挪鼠标的样子)
    const at = (e: Ref): V => [e.nd.p[0] + e.nd.d[0] + e.g.x, e.nd.p[1] + e.nd.d[1] + e.g.dy];
    const sync = (nd: Nd) => {
      if (nd.ri) { const c = Math.cos(nd.ai), s = Math.sin(nd.ai); nd.ci = [(nd.ri[0] * c - nd.ri[1] * s) * nd.si, (nd.ri[0] * s + nd.ri[1] * c) * nd.si]; }
      if (nd.ro) { const c = Math.cos(nd.ao), s = Math.sin(nd.ao); nd.co = [(nd.ro[0] * c - nd.ro[1] * s) * nd.so, (nd.ro[0] * s + nd.ro[1] * c) * nd.so]; }
    };
    /* 光标尖该在哪:锚点上,或者手柄那一头的小圆上 */
    const gp = (c: Cur): V => {
      const e = c.ref!, p = at(e);
      return c.grab === 1 ? [p[0] + e.nd.ci[0], p[1] + e.nd.ci[1]] : c.grab === 2 ? [p[0] + e.nd.co[0], p[1] + e.nd.co[1]] : p;
    };
    /* 一次最多改多大:屏幕上 22px 左右(再小就看不出字在变),换成字标的单位(手机上字小,同样的像素合的单位多,封个顶) */
    /* 2026-12-26 用户:「感觉越来越变形了,也不太好吧」—— 原来每个点都只往外改、从不改回去,时间一长整个字都走样;字标缩小以后同样的改动也显得更大。
       现在:① 一次改动的上限收小(14 → 9 个单位);② 改过的点优先被挑中;③ 挑中改过的点时,多半是把它改回原样。
       于是字一直有人在动,但任何时候都只有少数几处是歪的,整体还是那个字 */
    const reach = () => Math.max(5, Math.min(9, 14 / scale));
    const moved = (o: Nd) => Math.hypot(o.d[0], o.d[1]) > 1 || Math.abs(o.ai) > 0.08 || Math.abs(o.ao) > 0.08;
    const BACK = 0.7;

    /* 挑下一个要改的锚点:多半就在手边(同一条轮廓上隔不了几个点),改过两三下就换一个字母;
       不去别的光标正在改的点和它的邻居,也不凑到别的光标跟前(标签会叠在一起);标签伸出页尾右边的点不去 */
    const choose = (c: Cur): Ref | null => {
      const narrow = mqN.matches, tagW = c.tag.offsetWidth || 64;
      const maxX = (W + edge - 8 - 13 - tagW) / scale, minY = narrow ? WM_TOP + WM_H * 0.12 : -1e9, sep = (narrow ? 60 : 150) / scale;
      const busy = act.filter((o) => o !== c && o.ref).map((o) => at(o.ref!));
      const pool = refs.filter((e) => {
        if (e === c.ref) return false;
        const n = e.sub.n, m = n.length;
        if (n[e.k].lock >= 0 || n[(e.k + 1) % m].lock >= 0 || n[(e.k - 1 + m) % m].lock >= 0) return false;
        const [x, y] = at(e);
        return x <= maxX && y >= minY && busy.every((b) => Math.hypot(b[0] - x, b[1] - y) > sep);
      });
      if (!pool.length) return null;
      const now = c.ref;
      if (now && c.streak < 2 && rnd() < 0.64) {
        const near = pool.filter((e) => { const m = e.sub.n.length, dk = Math.abs(e.k - now.k); return e.sub === now.sub && Math.min(dk, m - dk) <= 4; });
        if (near.length) { c.streak++; const fix = near.filter((e) => moved(e.nd)), src2 = fix.length && rnd() < 0.6 ? fix : near; return src2[Math.floor(rnd() * src2.length)]; }
      }
      c.streak = 0;
      const far = pool.filter((e) => !now || e.g !== now.g), src = far.length ? far : pool;
      const taken = new Set(act.filter((o) => o !== c && o.ref).map((o) => o.ref!.g));
      const quiet = src.filter((e) => !taken.has(e.g)), from = quiet.length && rnd() < 0.7 ? quiet : src;
      const gs = [...new Set(from.map((e) => e.g))], g = gs[Math.floor(rnd() * gs.length)];      // 先挑字母再挑点,不然点多的 O 老被挑中
      const inG = from.filter((e) => e.g === g), fix = inG.filter((e) => moved(e.nd)), pick = fix.length && rnd() < 0.6 ? fix : inG;
      return pick[Math.floor(rnd() * pick.length)];
    };

    /* 给一只光标排下一轮动作:走过去 → 按下 → 拖(可能再微调一两下)→ 松手 → 歇一会儿 */
    const plan = (c: Cur) => {
      const e = choose(c);
      if (!e) { c.q.push({ d: 0.5 + rnd() * 0.6, run: nop }); return; }
      const nd = e.nd, g = e.g, n = e.sub.n, m = n.length, D = reach();
      let get: () => number[], set: (w: number[]) => void, to: number[], grab: 0 | 1 | 2 = 0, mate: Ref | null = null;
      /* 锚点挪动的边:不出字形原来的左右边(字距不乱),上下最多冒出一点 */
      const lim = (o: Nd, w: V): V => [Math.max(g.x0 - o.p[0], Math.min(g.x1 - o.p[0], w[0])), Math.max(g.y0 - 1.5 - o.p[1], Math.min(g.y1 + 1.5 - o.p[1], w[1]))];
      type Edge = { o: Ref; ax: 0 | 1 };
      const edges: Edge[] = [];
      if (g.rect) for (const dk of [-1, 1]) {
        const k2 = (e.k + dk + m) % m;
        if (e.sub.seg[dk < 0 ? k2 : e.k]) continue;
        const o = n[k2], vx = Math.abs(o.p[0] - nd.p[0]), vy = Math.abs(o.p[1] - nd.p[1]);
        const r = refs.find((q) => q.nd === o) ?? { g, sub: e.sub, k: k2, nd: o };
        if (vx < 0.8 && vy > 4) edges.push({ o: r, ax: 0 }); else if (vy < 0.8 && vx > 4) edges.push({ o: r, ax: 1 });
      }
      const li = nd.ri ? Math.hypot(nd.ci[0], nd.ci[1]) : 0, lo = nd.ro ? Math.hypot(nd.co[0], nd.co[1]) : 0;
      if (edges.length) {
        /* 直角字形:这个角和边上另一个角一起,顺着垂直于这条边的方向平移 */
        const ed = edges[Math.floor(rnd() * edges.length)], ax = ed.ax, o = ed.o.nd;
        mate = ed.o;
        const fit = (v: number) => { const w: V = [0, 0]; w[ax] = v; return Math.min(lim(nd, w)[ax], lim(o, w)[ax]) === v || Math.max(lim(nd, w)[ax], lim(o, w)[ax]) === v ? v : lim(nd, w)[ax]; };
        let best = nd.d[ax];
        for (let j = 0; j < 8; j++) { const v = fit((rnd() * 2 - 1) * D); if (Math.abs(v - nd.d[ax]) > Math.abs(best - nd.d[ax])) best = v; }
        if (Math.abs(nd.d[ax]) > 1 && rnd() < BACK) best = 0;      // 改回原样
        get = () => [nd.d[ax]];
        set = (w) => { const v = fit(w[0]); nd.d[ax] = v; o.d[ax] = v; };
        to = [best];
      } else if (Math.max(li, lo) * scale >= 16 && nd.p[0] > g.x0 + 6 && nd.p[0] < g.x1 - 6 && rnd() < 0.5) {
        /* 拖手柄:转一个角度、拉长或收短一点 —— 那一段的弧度跟着变。平滑点的另一根手柄跟着转 */
        const out = lo >= 16 / scale && (li < 16 / scale || rnd() < 0.5);
        grab = out ? 2 : 1;
        const a0 = out ? nd.ao : nd.ai;
        let a1 = (rnd() < 0.5 ? -1 : 1) * (0.26 + rnd() * 0.34);
        if (Math.abs(a1 - a0) < 0.3) a1 = -a1;
        get = () => (out ? [nd.ao, nd.so] : [nd.ai, nd.si]);
        set = (w) => {
          if (out) { nd.ao = w[0]; nd.so = w[1]; if (nd.smooth) nd.ai = w[0]; } else { nd.ai = w[0]; nd.si = w[1]; if (nd.smooth) nd.ao = w[0]; }
          sync(nd);
        };
        to = Math.abs(a0) > 0.08 && rnd() < BACK ? [0, 1] : [a1, 0.72 + rnd() * 0.7];      // 转过的手柄多半转回去
      } else {
        /* 拖锚点:主要顺着轮廓的法线(往外鼓 / 往里收,看得出形在变),带一点切向 */
        const a = n[(e.k - 1 + m) % m], b = n[(e.k + 1) % m];
        let tx = b.p[0] - a.p[0], ty = b.p[1] - a.p[1];
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl; ty /= tl;
        let best: V = [nd.d[0], nd.d[1]], far = -1;
        for (let j = 0; j < 8; j++) {
          const u = (rnd() < 0.5 ? -1 : 1) * (0.5 + 0.5 * rnd()) * D, w = (rnd() * 2 - 1) * 0.4 * D;
          const v = lim(nd, [-ty * u + tx * w, tx * u + ty * w]), dd = Math.hypot(v[0] - nd.d[0], v[1] - nd.d[1]);
          if (dd > far) { far = dd; best = v; }
        }
        if (Math.hypot(nd.d[0], nd.d[1]) > 1 && rnd() < BACK) best = [0, 0];      // 挪过的点多半挪回去
        get = () => [nd.d[0], nd.d[1]];
        set = (w) => { nd.d = lim(nd, [w[0], w[1]]); };
        to = best;
      }
      /* 交接:松开上一个点,占住这一个 */
      if (c.ref) c.ref.nd.lock = -1;
      if (c.mate) c.mate.nd.lock = -1;
      c.ref = e; c.mate = mate; c.grab = grab;
      nd.lock = c.i; if (mate) mate.nd.lock = c.i;

      const from = get();
      const tween = (target: number[], d: number, ez: (v: number) => number): Step => {
        let f0: number[] | null = null;
        return { d, run: (k) => { f0 ??= get(); const v = ez(k); set(f0.map((x, j) => x + (target[j] - x) * v)); g.dirty = true; } };
      };
      /* 走过去:微微鼓起的一条弧,远的走得久一点。走的时候上一个点的手柄收起来 */
      let sx = 0, sy = 0, bow = 0;
      const p1 = gp(c), dist = Math.hypot(p1[0] - c.x, p1[1] - c.y) * scale;
      c.q.push({
        d: Math.max(0.5, Math.min(1.3, 0.42 + dist / 1100)) * (0.9 + rnd() * 0.25),
        begin: () => { sx = c.x; sy = c.y; bow = (rnd() < 0.5 ? -1 : 1) * (0.07 + rnd() * 0.08); c.sel = false; },
        run: (k) => { const t = gp(c), v = mj(k), mx = t[0] - sx, my = t[1] - sy, bo = Math.sin(v * Math.PI) * bow; c.x = sx + mx * v - my * bo; c.y = sy + my * v + mx * bo; },
      });
      /* 按下:锚点变实心,手柄长出来;看一眼再拖 */
      c.q.push({ d: 0.14 + rnd() * 0.16, run: nop, begin: () => { c.shown = e; c.shown2 = mate; c.sel = true; c.held = true; c.ext = 0; } });
      /* 拖:十回里五六回是「拖过头 / 没拖到位 → 停一下 → 再调回来一点」,偶尔还要再动第三下 */
      if (rnd() < 0.58) {
        const r = rnd() < 0.6 ? 0.18 + rnd() * 0.24 : -(0.15 + rnd() * 0.2);
        c.q.push(tween(to.map((v, j) => v + (v - from[j]) * r), 0.55 + rnd() * 0.45, io3));
        c.q.push({ d: 0.18 + rnd() * 0.3, run: nop });
        c.q.push(tween(to, 0.3 + rnd() * 0.25, io3));
        if (rnd() < 0.25) {
          c.q.push({ d: 0.22 + rnd() * 0.3, run: nop });
          c.q.push(tween(to.map((v, j) => v + (from[j] - v) * (0.1 + rnd() * 0.12)), 0.26 + rnd() * 0.2, io3));
        }
      } else c.q.push(tween(to, 0.6 + rnd() * 0.5, io3));
      /* 松手,停在那儿看一眼;三回里有一回多歇一会儿(几只光标不会一直一起忙) */
      c.q.push({ d: 0.3 + rnd() * 0.45, run: nop, begin: () => { c.held = false; } });
      if (rnd() < 0.32) c.q.push({ d: 0.7 + rnd() * 1.6, run: nop });
    };
    const advance = (c: Cur, dt: number) => {
      let left = dt;
      for (let guard = 0; left > 0 && guard < 8; guard++) {
        if (!c.q.length) plan(c);
        const s = c.q[0];
        if (!s) break;
        if (!s.on) { s.on = true; s.begin?.(); }
        c.t += left;
        if (c.t >= s.d) { left = c.t - s.d; c.t = 0; s.run(1); s.end?.(); c.q.shift(); } else { s.run(c.t / s.d); left = 0; }
      }
    };
    const P = (v: number) => v.toFixed(1);
    const draw = (dt: number) => {
      for (const c of cur) {
        if (c.held && c.ref) { const p = gp(c); c.x = p[0]; c.y = p[1]; }
        c.ext = still ? (c.sel ? 1 : 0) : c.ext + ((c.sel ? 1 : 0) - c.ext) * (1 - Math.exp(-dt * 15));
        c.el.style.transform = `translate(${P(c.x * scale)}px,${P((c.y - WM_TOP) * scale)}px)`;
        c.el.toggleAttribute('data-down', c.held);
        const s = c.shown, on = !!s && c.ext > 0.02, o = on ? Math.min(1, c.ext * 3).toFixed(2) : '0';
        if (s && on) {
          const a = at(s), ax = a[0] * scale, ay = (a[1] - WM_TOP) * scale;
          [s.nd.ri ? s.nd.ci : null, s.nd.ro ? s.nd.co : null].forEach((h, j) => {
            const show = !!h && Math.hypot(h[0], h[1]) * scale > 5, hx = ax + (h ? h[0] : 0) * scale * c.ext, hy = ay + (h ? h[1] : 0) * scale * c.ext;
            c.hd[j].setAttribute('x1', P(ax)); c.hd[j].setAttribute('y1', P(ay)); c.hd[j].setAttribute('x2', P(hx)); c.hd[j].setAttribute('y2', P(hy));
            c.kb[j].setAttribute('cx', P(hx)); c.kb[j].setAttribute('cy', P(hy));
            c.hd[j].style.opacity = c.kb[j].style.opacity = show ? o : '0';
            c.kb[j].classList.toggle('on', c.held && c.grab === j + 1);
          });
          c.an[0].setAttribute('x', P(ax - 3.5)); c.an[0].setAttribute('y', P(ay - 3.5));
          if (c.shown2) { const b = at(c.shown2); c.an[1].setAttribute('x', P(b[0] * scale - 3.5)); c.an[1].setAttribute('y', P((b[1] - WM_TOP) * scale - 3.5)); }
        } else { c.hd[0].style.opacity = c.hd[1].style.opacity = c.kb[0].style.opacity = c.kb[1].style.opacity = '0'; }
        c.an[0].style.opacity = o; c.an[1].style.opacity = on && c.shown2 ? o : '0';
        c.an[0].classList.toggle('on', c.held && c.grab === 0); c.an[1].classList.toggle('on', c.held && c.grab === 0);
      }
      for (const g of glyphs) if (g.dirty) { g.dirty = false; const d = build(g); for (const p of g.els) p.setAttribute('d', d); }
    };
    const step = (dt: number) => { if (simOn && !still) for (const c of act) advance(c, dt); draw(dt); };
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastF) / 1000 || 0.016);
      lastF = now; raf2 = 0;
      step(dt);
      kick();
    };
    const kick = () => { if (!raf2 && vis && ready && loop && !still) { lastF = performance.now(); raf2 = requestAnimationFrame(frame); } };
    /* 标签的玻璃:按标签现在的大小画位移图(字体换了、断点变了都要重画) */
    const fit = () => {
      if (!LENS) return;
      cur.forEach((c) => {
        const w = c.tag.offsetWidth, h = c.tag.offsetHeight;
        if (!c.fe || !c.dm || w === c.lw || w < 8) return;
        c.lw = w;
        c.fe.setAttribute('width', String(w)); c.fe.setAttribute('height', String(h));
        c.fe.setAttribute('href', lensMap(w, h, h / 2, 7, h * 0.42));
        c.dm.setAttribute('scale', (h * 0.5).toFixed(1));
      });
    };
    const layout = () => {
      const w = el.getBoundingClientRect().width;
      if (!w) return;
      el.style.setProperty('--u', (WM_W / w).toFixed(4));
      scale = w / WM_W; W = w; edge = parseFloat(getComputedStyle(box).paddingRight) || 0;
      if (!ready) return;
      fit();
      draw(0);
    };
    /* 手机上只有三只;跨过断点时,退场的那几只把手上的点放开 */
    const roster = () => {
      act = mqN.matches ? cur.filter((c) => SKILLS[c.i].m) : cur.slice();
      for (const c of cur) if (!act.includes(c)) { if (c.ref) c.ref.nd.lock = -1; if (c.mate) c.mate.nd.lock = -1; c.ref = c.mate = null; c.sel = c.held = false; c.q = []; c.t = 0; }
    };
    const onN = () => { if (ready) { roster(); layout(); } };
    mqN.addEventListener('change', onN);
    /* 头一回快滚到页尾时才拆字形、摆光标 */
    const setup = () => {
      const g0 = curs.current, pg = pen.current;
      if (ready || !g0 || !pg) return;
      const layers = ['.line', '.g3', '.g2', '.g1'].map((q) => [...el.querySelectorAll<SVGPathElement>(`${q} path`)]);
      LAY.forEach((lay, li) => {
        const subs = parse(lay.d), all = subs.flatMap((sb) => sb.n), segs = subs.flatMap((sb) => sb.seg);
        const g: Glyph = {
          subs, x: lay.x, dy: lay.dy, dirty: false, els: layers.map((l) => l[li]).filter(Boolean),
          rect: segs.filter((c) => !c).length > segs.length * 0.6,
          x0: Math.min(...all.map((n) => n.p[0])), x1: Math.max(...all.map((n) => n.p[0])), y0: Math.min(...all.map((n) => n.p[1])), y1: Math.max(...all.map((n) => n.p[1])),
        };
        glyphs.push(g);
        for (const sub of subs) sub.n.forEach((nd, k) => {
          const m = sub.n.length;
          /* 直角字形里,只要挨着一条横平竖直的边的角 */
          if (g.rect && ![[(k - 1 + m) % m, (k - 1 + m) % m], [(k + 1) % m, k]].some(([k2, sk]) => !sub.seg[sk] && (Math.abs(sub.n[k2].p[0] - nd.p[0]) < 0.8 || Math.abs(sub.n[k2].p[1] - nd.p[1]) < 0.8))) return;
          refs.push({ g, sub, k, nd });
        });
      });
      if (!refs.length) return;
      const els = g0.querySelectorAll<HTMLElement>('.fc'), gs = pg.querySelectorAll<SVGGElement>('g');
      const narrow = mqN.matches;
      SKILLS.forEach((sk, i) => {
        const c: Cur = {
          i, el: els[i], tag: els[i].querySelector<HTMLElement>('.fc-tag')!, hd: [...gs[i].querySelectorAll('line')], kb: [...gs[i].querySelectorAll('circle')], an: [...gs[i].querySelectorAll('rect')],
          x: 0, y: 0, q: [{ d: 0.3 + i * 0.75 + rnd() * 0.5, run: nop }], t: 0, ref: null, mate: null, shown: null, shown2: null, sel: false, ext: 0, grab: 0, held: false, streak: 0, lw: 0,
        };
        /* 一开始停在各自的位置上(吸到最近的锚点) */
        const uv = (narrow && sk.m) || sk.at, X = uv[0] * WM_W, Y = WM_TOP + uv[1] * WM_H;
        let best = refs[0], bd = Infinity;
        for (const e of refs) { const p = at(e), d = (p[0] - X) ** 2 + (p[1] - Y) ** 2; if (d < bd && e.nd.lock < 0) { bd = d; best = e; } }
        const p = at(best);
        c.x = p[0]; c.y = p[1]; c.ref = best; best.nd.lock = i;
        if (still) { c.shown = best; c.sel = true; }
        if (LENS && defs.current) {
          const f = document.createElementNS(NS, 'filter');
          for (const [k, v] of Object.entries({ id: `foot-lens-${i}`, x: '0', y: '0', width: '100%', height: '100%', 'color-interpolation-filters': 'sRGB', primitiveUnits: 'userSpaceOnUse' })) f.setAttribute(k, v);
          c.fe = document.createElementNS(NS, 'feImage');
          for (const [k, v] of Object.entries({ x: '0', y: '0', preserveAspectRatio: 'none', result: 'map' })) c.fe.setAttribute(k, v);
          c.dm = document.createElementNS(NS, 'feDisplacementMap');
          for (const [k, v] of Object.entries({ in: 'SourceGraphic', in2: 'map', xChannelSelector: 'R', yChannelSelector: 'G' })) c.dm.setAttribute(k, v);
          f.append(c.fe, c.dm); defs.current.append(f);
          c.tag.classList.add('lens'); c.tag.style.setProperty('--lens', `url(#foot-lens-${i})`);
        }
        cur.push(c);
      });
      roster();
      ready = true;
      layout();
      document.fonts?.ready.then(() => { cur.forEach((c) => { c.lw = 0; }); fit(); });
    };
    /* 只在页尾看得见的时候动 */
    const io2 = 'IntersectionObserver' in window
      ? new IntersectionObserver(([en]) => { vis = en.isIntersecting; if (vis) { setup(); kick(); } }, { rootMargin: '300px 0px' })
      : null;
    if (io2) io2.observe(box); else { vis = true; setup(); }

    /* 线在屏幕上永远是同一个粗细:SVG 是整体缩放的,所以把「1 个屏幕像素 = 多少个 SVG 单位」算出来交给 CSS;锚点、手柄的位置也跟着重算 */
    const ro = new ResizeObserver(layout);
    ro.observe(el);
    write();
    if (import.meta.env.DEV) {
      const w = window as unknown as Record<string, unknown>;
      w.__foot = (x: number, y: number, v = 1) => { pos.x = x * WM_W; pos.y = WM_TOP + y * WM_H; k = v; write(); };
      /* 检查用:自己一步一步往前拨(停掉自动的那个循环);__footRun() 接着自己走 */
      w.__footStep = (dt = 1 / 30, n = 1) => { setup(); simOn = true; loop = false; for (let j = 0; j < n; j++) step(dt); return cur.map((c) => [c.i, c.ref ? glyphs.indexOf(c.ref.g) : -1, c.held ? 1 : 0]); };
      w.__footRun = () => { loop = true; simOn = true; kick(); };
    }
    return () => {
      cancelAnimationFrame(raf); cancelAnimationFrame(raf2); clearTimeout(timer); clearTimeout(timer2); io?.disconnect(); io2?.disconnect(); ro.disconnect();
      defs.current?.replaceChildren(); mqN.removeEventListener('change', onN);
      box.removeEventListener('pointermove', move); box.removeEventListener('pointerdown', move);
      box.removeEventListener('pointerleave', leave); box.removeEventListener('pointercancel', leave); box.removeEventListener('pointerup', up);
      a.removeEventListener('focus', focus); a.removeEventListener('blur', leave);
    };
  }, []);

  const letters = (draw?: boolean) => LAY.map((g, i) => (
    /* 位移放在外面这层 g 上,path 自己不带 transform —— 换装时(FootBanner.tsx)要以字的中心缩放它 */
    <g key={g.k} transform={`translate(${g.x} ${g.dy})`}><path d={g.d} pathLength={draw ? 1 : undefined} style={draw ? ({ '--i': i } as CSSProperties) : undefined} /></g>
  ));
  return (
    <footer className="foot" ref={foot}>
      <canvas aria-hidden="true" className="foot-dots" ref={dots} />
      <a aria-label="Toren,回到顶部" className="foot-logo" href="#top" ref={link}>
        <svg aria-hidden="true" className="foot-svg" fill="none" ref={svg} viewBox={`0 ${WM_TOP} ${WM_W} ${WM_H}`}>
          <defs>
            <radialGradient id="foot-glow"><stop offset="0" stopColor="#fff" /><stop offset="0.4" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
            <mask height={WM_H + R * 2} id="foot-mask" maskUnits="userSpaceOnUse" width={WM_W + R * 2} x={-R} y={WM_TOP - R}>
              <circle fill="url(#foot-glow)" r={R} ref={spot} />
            </mask>
          </defs>
          <g className="line">{letters(true)}</g>
          <g className="glow" mask="url(#foot-mask)" ref={glow} style={{ opacity: 0 }}>
            <g className="g3">{letters()}</g>
            <g className="g2">{letters()}</g>
            <g className="g1">{letters()}</g>
          </g>
        </svg>
        {/* 锚点和手柄:单位就是屏幕像素(不跟着字标缩放),位置由上面的脚本写 */}
        <svg aria-hidden="true" className="foot-pen" ref={pen}>
          {SKILLS.map((sk, i) => (
            <g data-m={sk.m ? '' : undefined} key={sk.t} style={{ '--i': i } as CSSProperties}>
              <line className="hd" /><line className="hd" />
              <circle className="kb" r="3" /><circle className="kb" r="3" />
              <rect className="an" height="7" width="7" /><rect className="an" height="7" width="7" />
            </g>
          ))}
        </svg>
        <span aria-hidden="true" className="foot-curs" ref={curs}>
          {SKILLS.map((sk, i) => (
            <span className="fc" data-m={sk.m ? '' : undefined} key={sk.t} style={{ '--i': i } as CSSProperties}>
              <span className="fc-arrow"><svg viewBox="0 0 22 22"><path d={ARROW} /></svg></span>
              <span className="fc-tag">{sk.t}</span>
            </span>
          ))}
        </span>
      </a>
      <svg aria-hidden="true" className="foot-defs" height="0" ref={defs} width="0" />
    </footer>
  );
}
