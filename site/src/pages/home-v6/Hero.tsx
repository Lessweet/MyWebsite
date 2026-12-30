import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/* V6 首屏:居中 —— 小字「我是同容，一名」/ 大标题 = 上下翻动的身份 / 一句话 / 一个按钮。
   文字排版和首屏适配参考 openai.com/index/lifeval:标题不加粗、字号克制;首屏不占满一屏,下面的内容露头。
   四周一圈小物件全是自己做过的东西,故意混着不同的风格和材质:3D 拟物图标、软萌插画、流体球 / 光环 / 粒子球、
   像素图标、单色字标、手机界面、海报、公众号封面、手绘涂鸦。(CTR 线框字标和条纹圆标 2026-12-23 用户删掉:和作品没关系)
   只有这一套:从中间散开,之后整圈绕着中心非常慢地转(参考 LifeVal 发布片),大的会伸出屏幕外。 */

const ROLES = ['UI 设计师', '动效设计师', '公众号作者', 'Vibe Coder'];

const S = 'v6/stickers/';
type Thing = {
  node: ReactNode;
  ar: number;   // 宽 / 高
  s: number;    // 基准宽度
  k: number;    // 离中心多远(1 = 贴着首屏边缘的那圈椭圆)
  r: number;    // 倾角
  m?: false;    // false = 手机上不出现
};
const img = (name: string) => <img alt="" draggable={false} src={`${S}${name}.webp?v=6`} />;

/* 不是 3D 图标的那几样:各做各的材质(2026-12-23 用户:换成不同的材质风格,比如笔刷)。全是内联 SVG / CSS,不依赖外部图 */

/* 动效时间轴:一小块白色面板,三条轨道、菱形关键帧、一根播放头(动效设计师)。
   这个位置原来是一笔代码画的笔刷,不好看,2026-12-23 用户让换成别的 */
const D = (x: number, y: number, on = false) => <rect fill={on ? '#2B3FF0' : '#fff'} height="11" key={`${x}-${y}`} stroke="#2B3FF0" strokeWidth="2.5" transform={`rotate(45 ${x} ${y})`} width="11" x={x - 5.5} y={y - 5.5} />;
const timeline = (
  <span className="stk-panel"><svg className="stk-raw" viewBox="0 0 260 150">
    <g stroke="#E3E3E8" strokeLinecap="round" strokeWidth="3"><path d="M24 44 H236 M24 78 H236 M24 112 H236" /></g>
    <g stroke="#2B3FF0" strokeLinecap="round" strokeWidth="3"><path d="M52 44 H150 M96 78 H206 M70 112 H128" /></g>
    {[D(52, 44, true), D(150, 44), D(96, 78, true), D(206, 78), D(70, 112), D(128, 112, true)]}
    <path d="M120 16 V134" stroke="#FF611A" strokeLinecap="round" strokeWidth="3" />
    <path d="M111 10 h18 v8 l-9 9 l-9 -9 z" fill="#FF611A" />
  </svg></span>
);

/* 钢笔路径:设计软件里的一条贝塞尔曲线,带锚点和手柄(线稿材质,颜色跟着首屏的字走) */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const bezier = (
  <svg className="stk-raw" viewBox="0 0 260 170">
    <g fill="none" stroke="var(--ink)" strokeLinecap="round">
      <path d="M34 132 C 66 22, 176 14, 226 104" strokeWidth="5" />
      <path d="M34 132 L 66 22 M226 104 L 176 14" opacity="0.7" strokeWidth="2" />
    </g>
    <g fill="#fff" stroke="#2B3FF0" strokeWidth="4">
      <circle cx="66" cy="22" r="8" /><circle cx="176" cy="14" r="8" />
      <rect height="18" width="18" x="25" y="123" /><rect height="18" width="18" x="217" y="95" />
    </g>
  </svg>
);

/* 像素光标:一格一格的老式鼠标箭头(像素材质) */
const CURSOR = ['X', 'XX', 'X.X', 'X..X', 'X...X', 'X....X', 'X.....X', 'X......X', 'X.......X', 'X........X', 'X.....XXXXX', 'X..X..X', 'X.X X..X', 'XX  X..X', 'X    X..X', '     X..X', '      XX'];
const pixel = (
  <svg className="stk-raw" shapeRendering="crispEdges" viewBox="0 0 11 17">
    {CURSOR.flatMap((row, y) => [...row].map((c, x) => (c === ' ' ? null : <rect fill={c === 'X' ? '#1D1D1F' : '#fff'} height="1.02" key={`${x}-${y}`} width="1.02" x={x} y={y} />)))}
  </svg>
);

/* 终端窗口:一小块深色的命令行(Vibe Coder) */
const terminal = (
  <span className="stk-term"><svg className="stk-raw" viewBox="0 0 240 150">
    <circle cx="24" cy="24" fill="#FF5F57" r="6" /><circle cx="44" cy="24" fill="#FEBC2E" r="6" /><circle cx="64" cy="24" fill="#28C840" r="6" />
    <g fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="17" fontWeight="500">
      <text fill="#8E8E93" x="20" y="66"><tspan fill="#30D158">$</tspan> claude</text>
      <text fill="#fff" x="20" y="94">&gt; make it move</text>
      <text fill="#64A8FF" x="20" y="122">✓ shipped<tspan fill="#fff"> ▍</tspan></text>
    </g>
  </svg></span>
);

/* 公众号封面:一张圆角小卡片,细描边,不加投影 */
const cover = <span className="stk-paper"><img alt="" draggable={false} src="writing/assets/works/wall/01.webp" /></span>;

/* 按顺序沿椭圆均匀排开;大小、远近交错。故意混着不同的材质(参考 OpenAI 那张拼贴):
   3D 拟物图标、流体球、软萌插画、一台完整的手机,中间穿插动效时间轴、钢笔路径线稿、像素光标、终端窗口、白边贴纸。
   每样都和做过的事有关;没有投影(2026-12-23 用户) */
const THINGS: Thing[] = [
  /* 顺序是特意排的:靠外的大件(k = 1)和靠里的小件(k ≈ 0.8)一个隔一个,相邻两个不在同一条圈上,就不会叠在一起
     (2026-12-23 用户:右边三四个元素堆在一起打架——当时手机和胶片两个大件挨着,都在外圈) */
  /* 第一个在开场时正好停在正上方、文字头顶:放小巧的流体球。试过把手机排第一,一进来就是一台手机直愣愣立在上面,不好(2026-12-23 用户) */
  { node: img('orb-flow'), ar: 1, s: 140, k: 0.8, r: 0 },                    // Hello Chat 概念期「流动球体」
  { node: <img alt="" draggable={false} src={`${S}screen-era.webp?v=5`} />, ar: 460 / 940, s: 108, k: 1.0, r: 7 },   // AI 海报:完整的一台手机(build-v6-phone.mjs)
  { node: img('icon-megaphone'), ar: 254 / 242, s: 150, k: 0.8, r: 8, m: false },      // 公众号:喇叭
  { node: img('icon-reel'), ar: 230 / 236, s: 180, k: 1.0, r: -6 },          // 动效:胶片
  { node: terminal, ar: 240 / 150, s: 190, k: 0.8, r: 5 },                   // Vibe Coder:终端
  { node: img('icon-camera'), ar: 246 / 241, s: 170, k: 1.0, r: -10 },       // 相机
  { node: pixel, ar: 11 / 17, s: 64, k: 0.76, r: -8 },                       // 像素光标
  { node: img('mascot-hello'), ar: 310 / 280, s: 250, k: 1.0, r: -5 },       // Hello Chat 拟人化插图
  { node: timeline, ar: 260 / 150, s: 190, k: 0.78, r: -4, m: false },                // 动效:时间轴
  { node: img('icon-robot'), ar: 272 / 253, s: 190, k: 1.0, r: 8 },          // AI 助手机器人
  { node: img('icon-star'), ar: 250 / 252, s: 120, k: 0.8, r: 10 },
  { node: cover, ar: 2.1, s: 230, k: 1.0, r: 6, m: false },                            // 公众号封面贴纸
  /* 先不上场:14 个在圈上太挤(2026-12-23 用户) */
  // { node: bezier, ar: 260 / 170, s: 170, k: 0.78, r: -6, m: false },                   // 设计:钢笔路径
  // { node: img('icon-clapper'), ar: 222 / 241, s: 150, k: 0.8, r: -10, m: false },      // 动效:场记板
];

void bezier;   // 暂时没上场(见 THINGS),留着备用
const LAP = 200;   // 整圈转一周的秒数
/* 电脑上每个位置的远近(1 = 贴着外圈)和沿圈的小错位(占整圈的比例),故意不规则 */
const DEPTH = [0.84, 1, 0.9, 1, 0.9, 1, 0.72, 0.95, 0.78, 1, 0.86, 0.97];
const SHIFT = [0, -0.004, 0.012, 0.008, -0.007, 0.008, 0, -0.008, 0.006, -0.004, 0.008, -0.006];
const RX = 46;     // 椭圆半径:首屏宽 / 高的百分比
const RY = 45;
const RX_NARROW = 44;   // 原来 60:左右两侧的大半出屏,圈不完整

const HOLD = 2600; // 每个身份停留(毫秒)

function toggleTheme() {
  const root = document.documentElement;
  const sys = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const cur = root.dataset.theme || sys;
  const next = cur === 'dark' ? 'light' : 'dark';
  /* 切回和系统一样的那个,就不再记手动选择,继续跟系统走 */
  if (next === sys) { delete root.dataset.theme; try { localStorage.removeItem('v6-theme'); } catch { /* 忽略 */ } }
  else { root.dataset.theme = next; try { localStorage.setItem('v6-theme', next); } catch { /* 忽略 */ } }
}

export default function Hero() {
  const [idx, setIdx] = useState(0);
  const [widths, setWidths] = useState<number[]>([]);
  const [paused, setPaused] = useState(false);
  /* 首屏底色:橙 / 素,右上角的小圆点切换,记住上次的选择 */
  const [plain, setPlain] = useState(() => { try { return localStorage.getItem('v6-hero') === 'plain'; } catch { return false; } });
  const togglePlain = () => setPlain((p) => { try { localStorage.setItem('v6-hero', p ? 'orange' : 'plain'); } catch { /* 忽略 */ } return !p; });
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const thingsRef = useRef<HTMLDivElement>(null);
  const dotsRef = useRef<HTMLCanvasElement>(null);
  const idxRef = useRef(0);
  idxRef.current = idx;

  /* 量每个身份词的宽度,标题宽度跟着当前词走;字体加载完、窗口变化时重量 */
  useLayoutEffect(() => {
    const measure = () => setWidths(wordRefs.current.map((el) => (el ? Math.ceil(el.offsetWidth) : 0)));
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

  /* 小物件:进场时从中心沿各自方向散开,之后整圈慢慢转。位置写成 cqw / cqh,窗口怎么变都跟着首屏走 */
  useEffect(() => {
    const box = thingsRef.current;
    if (!box) return;
    const els = [...box.children] as HTMLElement[];
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    /* 椭圆贴着首屏边缘:靠边的大物件会伸出首屏(出血)。2026-12-23 试过全部收进首屏内,用户改回橙底后把出血加回来 */
    /* 手机上屏幕窄:只留一部分物件(THINGS 里 m: false 的不出现),剩下的重新均匀排开,不然挤成一团(2026-12-23 用户) */
    const few = els.filter((_, i) => THINGS[i].m !== false);
    /* 沿椭圆「等距」排,不是「等角」排:首屏又宽又扁,等角排的话左右两头的物件会挤成一堆、上下两边又很稀
       (2026-12-23 用户:右边三四个元素堆在一起打架)。先按实际像素把椭圆周长分成很多小段,存一张「走了多远 → 角度」的表 */
    let lut: { key: string; ang: Float32Array } | null = null;
    const angleAt = (t: number, rxPx: number, ryPx: number) => {
      const key = `${Math.round(rxPx)}x${Math.round(ryPx)}`;
      if (!lut || lut.key !== key) {
        const N = 720;
        const len = new Float32Array(N + 1);
        for (let j = 1; j <= N; j++) {
          const a = ((j - 0.5) / N) * Math.PI * 2;
          len[j] = len[j - 1] + Math.hypot(rxPx * Math.cos(a), ryPx * Math.sin(a));   // 圈是从正上方起算的(下面减了 90°),所以这里是 cos / sin 这样配;配反了会把物件挤到左右两头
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
    /* 每个物件在圈上占多长,按它自己的个头分:大的多占、小的少占,相邻两个之间的空隙才一样宽。
       之前按个数平分,小光标两边空一大片、大件挨着的地方又叠在一起(2026-12-23 用户:分布不均匀) */
    const fractions = (list: HTMLElement[]) => {
      const size = list.map((el) => { const t = THINGS[els.indexOf(el)]; return Math.max(t.s, t.s / t.ar) + 60; });
      const total = size.reduce((x, y) => x + y, 0);
      let at = 0;
      return size.map((w, j) => { if (j) at += (size[j - 1] + w) / 2; return at / total; });
    };
    const fracAll = fractions(els);
    const fracFew = fractions(few);
    const place = (turn: number, spread: number) => {
      const narrow = box.clientWidth < 720;
      const rx = narrow ? RX_NARROW : RX;   // 手机上横向拉开,靠两侧的大半伸出屏幕,不压中间的字
      const shown = narrow ? few : els;
      els.forEach((el) => {
        const n = shown.indexOf(el);
        el.style.display = n < 0 ? 'none' : '';
        if (n < 0) return;
        const ryc = narrow ? 36 : RY;
        const a = angleAt((narrow ? fracFew : fracAll)[n] + (narrow ? 0 : SHIFT[n % SHIFT.length]) + turn, (rx / 100) * box.clientWidth, (ryc / 100) * box.clientHeight) - Math.PI / 2;
        /* 手机:所有物件走同一个椭圆(不用各自的远近 k),不然有的靠里有的出屏,圈上看着有缺口(2026-12-23 用户) */
        /* 电脑也一样走同一个圈:有远有近的话,靠里的会撞上隔壁靠外的,两侧就成了一堆(2026-12-23 用户:分布不均匀) */
        /* 电脑:每个物件离中心的远近不一样,而且不是一远一近地轮着来(那样也是规律),看着才不像排队(2026-12-23 用户:太均匀、太愣)。
           手机:都走同一个圈,不然圈上有缺口 */
        const k = (narrow ? 1 : DEPTH[n % DEPTH.length]) * spread;
        el.style.transform = `translate(calc(-50% + ${(Math.cos(a) * rx * k).toFixed(3)}cqw), calc(-50% + ${(Math.sin(a) * (narrow ? 36 : RY) * k + (narrow ? 4 : 0)).toFixed(3)}cqh))`;   // 手机:圈压扁一点、整体下移一点,最上面的物件停在顶栏下面,不靠裁切
      });
    };
    if (still) { place(0, 1); return; }
    let raf = 0;
    let visible = true;
    let last = performance.now();
    let turn = 0;      // 已经转过的圈数;只在看得见的时候累加
    let age = 0;       // 进场用的时间
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (visible && !document.hidden) {
        age += dt;
        turn += dt / LAP;
        /* 进场参考 OpenAI「Cooking with Codex」片尾:一下子全出现在中间一小团,马上向外散开,开头很快、越来越慢 */
        const p = Math.min(1, age / 1.6);
        place(turn, 0.36 + 0.64 * (1 - Math.pow(1 - p, 5)));
      }
      raf = requestAnimationFrame(tick);
    };
    place(0, 0.36);
    raf = requestAnimationFrame(tick);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(box);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, []);

  /* 底上的网点:等距排开,但每个点的大小跟着一片平滑起伏的「地形」变,有的地方密实、有的地方几乎看不见。
     电脑上鼠标所在的那一片网点会变大变亮,跟着鼠标走(2026-12-23 用户);触屏没有这一层 */
  useEffect(() => {
    const cv = dotsRef.current;
    const hero = cv?.parentElement;
    if (!cv || !hero) return;
    const m = { x: 0, y: 0, tx: 0, ty: 0, a: 0, ta: 0 };   // 光斑位置 / 目标位置 / 强度 / 目标强度
    const draw = () => {
      const w = cv.clientWidth, h = cv.clientHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const g = cv.getContext('2d')!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      g.fillStyle = getComputedStyle(hero).color;   // 跟着底色和深浅色走
      const soft = (hero.closest('.v6') as HTMLElement | null)?.dataset.hero === 'plain';   // 素底上网点要淡很多
      const gap = w < 720 ? 16 : 20;
      /* 手机上(2026-12-23 用户:深色下网点太弱,只有左下角看得清):
         地形的起伏是按电脑宽度调的,一个起伏有上千像素宽,手机屏只有三四百,只落在一段坡上 → 把地形缩到 0.4 倍,一屏里也有几处起伏;
         深色素底上再整体提亮一档,最小的点也大一点 */
      const narrow = w < 720;
      const tk = narrow ? 2.5 : 1;
      const ink = (g.fillStyle as string).match(/^#(..)/);   // canvas 把颜色规整成 #rrggbb
      const boost = narrow && soft && !!ink && parseInt(ink[1], 16) > 128;   // 字是浅色 = 深色模式
      const ox = ((w % gap) + gap) / 2, oy = ((h % gap) + gap) / 2;
      const R = 300;   // 鼠标那一片的半径(2026-12-23 用户:范围更大一些;原来 150)
      for (let y = oy; y < h; y += gap) {
        for (let x = ox; x < w; x += gap) {
          /* 几道不同方向、不同波长的正弦叠起来当地形,范围 0 ~ 1 */
          const tx = x * tk, ty = y * tk;
          const v = (Math.sin(tx * 0.0061 + ty * 0.0023 + 1.3) + Math.sin(tx * -0.0034 + ty * 0.0071 + 4.1) + Math.sin((tx + ty) * 0.0117 + 2.2) * 0.6 + 2.6) / 5.2;
          let r = (narrow ? 0.55 : 0.35) + Math.pow(v, 2.2) * (narrow ? 2.4 : 3.1);
          let al = soft ? (boost ? 0.12 + v * 0.24 : 0.05 + v * 0.13) : 0.16 + v * 0.3;
          if (m.a > 0.01) {
            const dx = x - m.x, dy = y - m.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < R * R * 4) {
              const f = Math.exp(-d2 / (R * R * 0.5)) * m.a;
              r += f * 1.3; al = Math.min(1, al + f * (soft ? 0.16 : 0.3));   /* 鼠标那一片只是稍微大一点、深一点(2026-12-23 用户:原来又黑又粗) */
            }
          }
          g.globalAlpha = al;
          g.beginPath();
          g.arc(x, y, r, 0, Math.PI * 2);
          g.fill();
        }
      }
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(cv);
    /* 切深浅色时重画(点的颜色跟着字色) */
    const mo = new MutationObserver(() => requestAnimationFrame(draw));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const wrap = hero.closest('.v6');
    if (wrap) mo.observe(wrap, { attributes: true, attributeFilter: ['data-hero'] });
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', draw);

    let raf = 0;
    const loop = () => {
      m.x += (m.tx - m.x) * 0.18; m.y += (m.ty - m.y) * 0.18; m.a += (m.ta - m.a) * 0.12;
      draw();
      const moving = Math.abs(m.tx - m.x) > 0.3 || Math.abs(m.ty - m.y) > 0.3 || Math.abs(m.ta - m.a) > 0.01;
      raf = moving ? requestAnimationFrame(loop) : 0;
      if (!moving && m.ta === 0) { m.a = 0; draw(); }
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const b = cv.getBoundingClientRect();
      m.tx = e.clientX - b.left; m.ty = e.clientY - b.top;
      if (m.ta === 0 && m.a < 0.01) { m.x = m.tx; m.y = m.ty; }   // 刚进来:直接出现在鼠标下面,不从老位置飞过来
      m.ta = 1;
      kick();
    };
    const onLeave = () => { m.ta = 0; kick(); };
    /* 鼠标停在某一件物件上:这一件跟着鼠标走——朝鼠标那边歪过去、也跟着挪一点(和公众号封面墙是同一种反馈,2026-12-23 用户;
       先做成抬起放大,用户:不要放大)。只记鼠标在这件物件里的位置(-0.5 ~ 0.5),怎么动写在 hero.css */
    const things = hero.querySelector<HTMLElement>('.hero-things');
    let held: HTMLElement | null = null;
    const drop = () => { if (held) { held.style.setProperty('--hx', '0'); held.style.setProperty('--hy', '0'); held = null; } };
    const onThing = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const el = (e.target as HTMLElement).closest<HTMLElement>('.stk');
      if (el !== held) drop();
      if (!el) return;
      held = el;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--hx', Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / r.width - 0.5)).toFixed(3));
      el.style.setProperty('--hy', Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.5)).toFixed(3));
    };
    things?.addEventListener('pointermove', onThing);
    things?.addEventListener('pointerout', (e) => { if (!(e.relatedTarget as HTMLElement | null)?.closest?.('.stk')) drop(); });
    hero.addEventListener('pointermove', onMove);
    hero.addEventListener('pointerleave', onLeave);
    return () => { things?.removeEventListener('pointermove', onThing); ro.disconnect(); mo.disconnect(); mq.removeEventListener('change', draw); cancelAnimationFrame(raf); hero.removeEventListener('pointermove', onMove); hero.removeEventListener('pointerleave', onLeave); };
  }, []);

  const n = ROLES.length;

  /* 顶栏固定在屏幕顶部。滚过首屏以后打上 data-past:橙底时的白字样式只在首屏上用,到了下面换回跟页面走的颜色 */
  const top = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = top.current;
    const hero = el?.parentElement?.querySelector('.hero');
    if (!el || !hero) return;
    const check = () => {
      el.toggleAttribute('data-past', hero.getBoundingClientRect().bottom < 64);
      el.toggleAttribute('data-scrolled', window.scrollY > 8);   // 页面往下滚了才给顶栏加模糊底
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => { window.removeEventListener('scroll', check); window.removeEventListener('resize', check); };
  }, []);

  return (
    <div className="v6" data-hero={plain ? 'plain' : 'orange'}>
      <header className="v6-top" ref={top}>
        <a className="v6-mark" href="./v6.html">同容<i>Toren</i></a>
        <nav>
          <a href="mailto:chentongrong1@gmail.com">邮箱</a>
          <button aria-label={plain ? '首屏换成橙色底' : '首屏换成素色底'} aria-pressed={plain} className="v6-theme v6-swatch" onClick={togglePlain} title="首屏底色:橙 / 素" type="button"><i /></button>
          <button aria-label="切换深色 / 浅色模式" className="v6-theme" onClick={toggleTheme} type="button">
            <svg aria-hidden="true" className="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7" /></svg>
            <svg aria-hidden="true" className="moon" viewBox="0 0 24 24"><path d="M20.4 13.6A8.4 8.4 0 1 1 10.4 3.6a6.6 6.6 0 0 0 10 10z" /></svg>
          </button>
        </nav>
      </header>

      <section className="hero">
        <canvas aria-hidden="true" className="hero-dots" ref={dotsRef} />
        <div aria-hidden="true" className="hero-things" ref={thingsRef}>
          {THINGS.map((t, i) => (
            <span className="stk" key={i} style={{ '--s': t.s, '--ar': t.ar, '--r': `${t.r}deg`, '--r0': `${(i % 2 ? 1 : -1) * (16 + ((i * 7) % 5) * 5)}deg`,
              /* 每一件自己的漂浮(2026-12-23 用户):方向按黄金角错开,相邻两件不会同向;幅度、转角、周期也各不相同 */
              '--fx': `${(Math.cos(i * 2.4) * (7 + (i * 5) % 6)).toFixed(1)}px`, '--fy': `${(Math.sin(i * 2.4) * (7 + (i * 5) % 6)).toFixed(1)}px`,
              '--fr': `${(i % 2 ? -1 : 1) * (2.5 + ((i * 3) % 4))}deg`, '--ft': `${(3.4 + ((i * 3) % 7) * 0.45).toFixed(2)}s` } as CSSProperties}>
              <span className="stk-fly"><span className="stk-body">{t.node}</span></span>
            </span>
          ))}
        </div>

        <div className="hero-copy">
          <p className="hero-who">我是同容，一名</p>

          <h1 className="hero-title">
            <button
              aria-label={`身份:${ROLES.join('、')}。点击切换`}
              className="role"
              onClick={() => setIdx((idx + 1) % n)}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setPaused(true)}
              onPointerLeave={() => setPaused(false)}
              style={{ width: widths[idx] ? `${widths[idx]}px` : undefined }}
              type="button"
            >
              {ROLES.map((label, i) => {
                /* 当前词在中间;上一个往上出去,其余都在下面等着。每个字各自升上来,从第一个字到最后一个字依次错开(2026-12-23 用户) */
                const pos = i === idx ? 'cur' : i === (idx - 1 + n) % n ? 'out' : 'wait';
                return (
                  <span aria-hidden={i !== idx} className={`role-word ${pos}`} key={label} ref={(el) => { wordRefs.current[i] = el; }}>
                    {[...label].map((ch, c) => <span className="ch" key={c} style={{ '--ci': c } as CSSProperties}>{ch}</span>)}
                  </span>
                );
              })}
            </button>
          </h1>

          <p className="hero-slogan">研究内容怎么被创作、被呈现、被看见。</p>

          <a className="hero-cta" href="#works">
            查看作品
            <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M8 3v9.5M3.8 8.6 8 12.8l4.2-4.2" /></svg>
          </a>
        </div>
      </section>
    </div>
  );
}
