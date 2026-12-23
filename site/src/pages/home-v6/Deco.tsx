import { useEffect, useRef, type CSSProperties } from 'react';

/* 每个作品两侧留白里的背景装饰(2026-12-23 用户,参考 tabletop.google/about):
   和这个作品主题相近的 3D 图标、像素小图标、手绘粗线条,垫在内容后面,滚动时比内容走得慢或快一点。
   3D 图标是首屏那套贴纸里现成的;像素图标和手绘线是内联 SVG,不依赖外部图 */

const S = 'v6/stickers/';

/* 像素图标:一行一个字符串,# 是一格 */
const PIXELS: Record<string, string[]> = {
  sparkle: ['...#...', '...#...', '..###..', '#######', '..###..', '...#...', '...#...'],
  heart: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
  play: ['#.....', '###...', '#####.', '######', '#####.', '###...', '#.....'],
  search: ['.###....', '#...#...', '#...#...', '#...#...', '.###....', '....##..', '.....##.', '......##'],
  coin: ['..###..', '.#####.', '##.#.##', '##.#.##', '##.#.##', '.#####.', '..###..'],
  chat: ['.######.', '########', '########', '########', '.######.', '.##.....', '.#......'],
  cursor: ['#.....', '##....', '###...', '####..', '#####.', '######', '###...', '#.##..', '..##..'],
  cube: ['..####..', '.#....#.', '########', '#..#...#', '#..#...#', '#..#..#.', '####.#..', '.####...'],
};

/* 手绘线:画在 100 × 100 的格子里,再用一个滤镜把边抖一抖,像马克笔随手画的 */
const LINES: Record<string, string> = {
  squiggle: 'M5 50 C 15 20, 25 80, 35 50 S 55 20, 65 50 S 85 80, 95 50',
  spiral: 'M50 50 c 6 -8 18 -2 14 10 c -5 14 -28 12 -30 -6 c -2 -22 26 -34 44 -18 c 16 16 8 46 -18 52',
  arrow: 'M10 80 C 30 30, 60 20, 88 30 M70 14 L90 30 L72 48',
  circle: 'M50 12 C 82 10, 94 40, 86 62 C 76 90, 30 94, 16 66 C 4 38, 26 14, 58 16',
  waves: 'M20 35 C 30 45, 30 55, 20 65 M40 22 C 58 40, 58 60, 40 78 M60 10 C 88 36, 88 64, 60 90',
  zigzag: 'M6 60 L22 30 L38 66 L54 28 L70 64 L92 34',
  burst: 'M50 8 L50 28 M50 72 L50 92 M8 50 L28 50 M72 50 L92 50 M20 20 L34 34 M66 66 L80 80 M80 20 L66 34 M34 66 L20 80',
  check: 'M12 54 L38 80 L90 20',
  orbit: 'M8 50 C 8 28, 92 28, 92 50 C 92 72, 8 72, 8 50 M30 20 C 62 30, 80 60, 70 86',
};

type Item = {
  /* img:3D 图标的文件名;px:像素图标名;line:手绘线名 */
  img?: string; px?: string; line?: string;
  color?: string;
  x: number;   // 横向:中心点在内容宽度的哪儿,0 = 内容左边,1 = 内容右边(可以略小于 0 / 大于 1,骑在边上)
  y: number;   // 纵向:中心点占这个作品高度的百分比
  w: number;   // 宽:占内容宽度的比例
  r?: number;  // 倾斜角度
  edge?: 'l' | 'r';   // 贴着屏幕左 / 右边缘放,略微出血(2026-12-23 用户:大多数往边缘放、略出血)。这时不用 x
  b?: number;          // 中心离屏幕边缘多远,单位是自己的宽度:0.5 = 正好贴边不出血,0.3 = 有两成在屏幕外面
  hue?: number;        // 整件改色:色相转多少度(图标表里没有合适颜色时用)
  deep?: number;       // 像素图标的 2.5D 厚度(往右下垫几格侧面)
  side?: boolean;   // 在轮播图的旁边:只在第一张图时露面,翻到后面的图时那里是上一张图露出来的边,要让开
  a: number;   // 由糊到清的方向(角度,CSS 渐变的写法):180 = 上糊下清,0 = 下糊上清,90 = 左糊右清,225 = 右上角糊。每件不一样,大体是朝外的那头糊
  d: number;   // 滚动时多走(正)或少走(负)多少像素,做出前后层次
};

/* 右上那件放得比标题高,伸到作品上方的空隙里:和左边的日期、标题不在一条线上,免得左右两组太对称太平衡(2026-12-23 用户)。
   每个作品最多 3 件,位置错开:右上(标题上方的右头)、左中(骑在图的左边上)、右下(简介右边的空处)。
   不是每个作品都放满,具体位置、大小、风格也各不一样,免得看着像盖章(2026-12-23 用户:太平均、太愣,每个作品顶多 2–3 个,错开放)。
   有轮播的作品,图片两旁都不放:那儿是露出上一张 / 下一张图的地方,那两张图边上是半透明的,装饰会从后面透出来(2026-12-23 用户:不能透出来)。
   这些作品的「左中」那件挪到图片下面的左侧留白里。
   下面左右两件不能在同一行(一左一右夹着简介,又对称了。2026-12-23 用户):左边那件靠上,在圆点那一行;右边那件靠下,落到简介下面的空隙里,也不压简介的字。只有封面墙和单张图的作品才放在图片左边 */
/* 不用首屏那一圈里已经出现过的图标(喇叭、星星、相机、胶片盘、机器人、流体球、手机、吉祥物):同一页里重复了(2026-12-23 用户) */
export const DECO: Record<string, Item[]> = {
  /* 都靠边放:右边的骑在内容右边缘上,左边的在左侧留白里,中间不放(试过往中间摆,用户:很凌乱。2026-12-23)。
     又不能每个作品都是「右上一件 + 右下一件」——那样每个空隙的右边都凑成一对(用户:数量和布局的规律太重复)。
     所以:两个作品之间的空隙,右边只放一件,要么是上一个作品的右下、要么是下一个作品的右上,轮着来,高低就不一样;
     右上那件骑在内容右边缘上,右下那件要再往右、往下,落到右侧留白里:两件不能在同一条竖线上(2026-12-23 用户:太对齐了)。
     有几件(隔着作品错开,不是每个都有)半截藏在图片后面,像从图后面探出来:糊的那头朝着图片,越靠近图片越糊(2026-12-23 用户)。
     有轮播的作品只能贴上沿——左右两边是上一张 / 下一张图,会透出来。
     左边每个作品一件,有的在图片旁(只限没有轮播的作品);
     有轮播的作品不放在圆点那一行——那儿左边挨着上一张图的下角、右边挨着图和简介,全挤在一起(2026-12-23 用户)——
     大件落到简介下面的空隙里,小件在简介旁边 */
  '公众号 AI 设计内容': [
    { img: 'icon-notepad', edge: 'r', b: 0.3, x: 0, y: -3, w: 0.1, r: 10, a: 270, d: 30 },
    { img: 'icon-plane', edge: 'l', b: 0.32, x: 0, y: 34, w: 0.095, r: -10, a: 60, d: -24 },
    { img: 'icon-pencil', x: 1.03, y: 107, w: 0.085, r: 8, a: 240, d: 40 },
  ],
  'AI 辅助生成视觉设计': [
    { img: 'icon-picture', edge: 'l', b: 0.24, x: 0, y: 105, w: 0.105, r: -10, a: 75, d: 36 },
  ],
  'AI 语音聊天产品设计': [
    { img: 'icon-mic', x: 0.88, y: 7, w: 0.085, r: 14, a: 200, d: 34 },
    { px: 'heart', color: '#FF6B8A', edge: 'l', b: 0.67, x: 0, y: 94, w: 0.032, r: -24, a: 90, d: -36 },
    { img: 'icon-chat', edge: 'r', b: 0.2, x: 0, y: 105, w: 0.09, r: -8, a: 300, d: 40 },
  ],
  '空间新闻阅读设计': [
    { img: 'icon-lens', edge: 'l', b: 0.34, x: 0, y: 40, w: 0.105, a: 120, d: 40 },   // 试过半截藏在图片左沿后面,用户:不要,放回留白里
    { img: 'icon-clock', edge: 'r', b: 0.95, x: 0, y: 14, w: 0.085, r: 10, a: 240, d: 38 },   // 用户圈的位置:右上、图片右上角的外侧(左边已经有镜头,放左下两件都在左边,不平衡)
  ],
  '付费课程交易体验设计': [
    { img: 'icon-book', x: 0.96, y: 3, w: 0.09, r: 8, a: 200, d: 30 },   // 用户圈的位置:往左收,落在标题行的右端,不贴屏幕边
    { px: 'coin', color: '#FFB020', deep: 2, edge: 'l', b: 0.85, x: 0, y: 45, w: 0.066, a: 90, side: true, d: -30 },   // 金币:图片左边的留白、半高处。放大过(原来 0.034,用户:太小),并且整枚留在屏幕里,不让屏幕边切掉一半
    { img: 'icon-bell', edge: 'r', b: 1.25, x: 0, y: 121, w: 0.075, r: -12, a: 300, d: 44 },
    { img: 'icon-bag', x: -0.12, y: 98, w: 0.095, r: -10, a: 60, d: 34 },   // 用户圈的位置:简介左下的留白
  ],
  '内容创作体验设计': [
    { img: 'mascot-glasses', edge: 'l', b: 0.24, x: 0, y: 107, w: 0.105, r: -12, a: 120, d: 36 },
  ],
  '搜索体验设计': [
    { img: 'icon-magnifier', x: 0.8, y: 6, w: 0.095, r: 12, a: 160, d: 34 },
    { line: 'circle', edge: 'l', b: 0.67, x: 0, y: 93, w: 0.085, a: 75, d: -24 },
    { img: 'icon-compass', edge: 'r', b: 0.2, x: 0, y: 106, w: 0.08, r: -10, a: 270, d: 40 },
  ],
  '视频沉浸页体验设计': [
    { img: 'icon-clapper', edge: 'l', b: 0.34, x: 0, y: 104, w: 0.105, r: -8, a: 60, d: 40 },
  ],
  '运营视觉活动设计': [
    { img: 'icon-fire', edge: 'r', b: 0.3, x: 0, y: -3, w: 0.08, r: 8, a: 240, d: 30 },
    { line: 'burst', edge: 'l', b: 0.43, x: 0, y: 36, w: 0.08, a: 75, d: -24 },
    { img: 'icon-badge', hue: 150, x: 1.04, y: 96, w: 0.08, r: 8, a: 300, d: 40 },
  ],
};



/* depth:2.5D 的厚度(2026-12-23 用户:金币加一点 3D 侧面)。正面还是原来那张像素图,
   往右下错开 1、2…格各垫一层更深的同色,连起来就是侧面;没有 depth 的还是平的 */
function Pixel({ name, color, depth = 0 }: { name: string; color?: string; depth?: number }) {
  const rows = PIXELS[name];
  const cols = Math.max(...rows.map((r) => r.length));
  const cells = (dx: number, dy: number, key: string) => rows.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? <rect height="1" key={`${key}-${x}-${y}`} width="1" x={x + dx} y={y + dy} /> : null)));
  const side = color ? `color-mix(in srgb, ${color} 52%, #000)` : undefined;
  return (
    <svg fill={color ?? 'currentColor'} shapeRendering="crispEdges" viewBox={`0 0 ${cols + depth} ${rows.length + depth}`}>
      {Array.from({ length: depth }, (_, k) => <g fill={side} key={k} opacity={side ? 1 : 0.55}>{cells(depth - k, depth - k, `s${k}`)}</g>)}
      {cells(0, 0, 'f')}
    </svg>
  );
}

/* 一件装饰本身的图形。3D 图标的光影:背后另垫一份自己的模糊影子当环境光(见 .deco-glow),本体左上有一道细高光 */
const art = (it: Item) => (
  <>
    {it.img && <img alt="" draggable={false} loading="lazy" src={`${S}${it.img}.webp?v=6`} style={it.hue ? { filter: `hue-rotate(${it.hue}deg) saturate(1.15)` } : undefined} />}
    {it.px && <Pixel color={it.color} depth={it.deep} name={it.px} />}
    {it.line && (
      <svg fill="none" stroke={it.color ?? 'currentColor'} strokeLinecap="round" strokeLinejoin="round" strokeWidth="3.5" viewBox="0 0 100 100">
        <path d={LINES[it.line]} filter="url(#v6-rough)" />
      </svg>
    )}
  </>
);

/* 浮上来要一件接一件:全页共用一条队,进了屏幕的先排队,每隔 GAP 毫秒放一件。
   之前是各自按滚动位置算,滚快一点(或者上一个作品底下那两件和下一个作品顶上那件挨得近)就一起冒出来了(2026-12-23 用户) */
const GAP = 260;
const queue: HTMLElement[] = [];
let timer = 0;
const pump = () => {
  timer = 0;
  const it = queue.shift();
  if (!it) return;
  it.style.setProperty('--p', '1');
  timer = window.setTimeout(pump, GAP);
};
const enqueue = (it: HTMLElement) => {
  if (it.dataset.in) return;
  it.dataset.in = '1';
  queue.push(it);
  if (!timer) timer = window.setTimeout(pump, 0);
};
const retire = (it: HTMLElement) => {
  if (!it.dataset.in) return;
  delete it.dataset.in;
  const at = queue.indexOf(it);
  if (at >= 0) queue.splice(at, 1);
  it.style.setProperty('--p', '0');
};

export function Deco({ title }: { title: string }) {
  const items = DECO[title];
  const box = useRef<HTMLDivElement>(null);
  /* 滚动到它进屏幕时,由下往上浮起、渐渐显出来(--p:0 → 1,动画本身是定时的,见 feed.css);
     几件一件接一件上来,靠上面那条队。
     另外 --sy 是「这个作品离屏幕正中有多远」,每件按自己的 d 多走或少走一点,做出前后层次 */
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const its = [...el.children] as HTMLElement[];
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { its.forEach((it) => it.style.setProperty('--p', '1')); return; }
    let raf = 0;
    const tick = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      if (r.bottom < -vh || r.top > vh * 2) return;
      el.style.setProperty('--sy', ((r.top + r.height / 2 - vh / 2) / vh).toFixed(4));
      its.forEach((it, i) => {
        const top = r.top + (items[i].y / 100) * r.height;   // 这件自己(不算位移)在屏幕上的位置
        if (top < -120) { retire(it); it.dataset.in = '1'; it.style.setProperty('--p', '1'); }   // 已经滚过头、在屏幕上方了:直接算到位,不占队(不然一下跳到后面的作品,要等前面的全排完)
        else if (top < vh * 0.9) enqueue(it);                 // 进了屏幕:排队等着浮上来
        else if (top > vh * 1.02) retire(it);                 // 又滚回屏幕下面去了:收起来,下次再进来重新浮
      });
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    tick();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    window.addEventListener('resize', on);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', on); window.removeEventListener('resize', on); };
  }, [items]);
  if (!items) return null;
  return (
    <div aria-hidden className="deco" ref={box}>
      {items.map((it, i) => {
        /* 一直在漂(参考 tabletop.google/about,2026-12-23 用户:原来只有上下 6px,看不出来,而且都一个方向)。
           每件的方向、幅度、转的角度、快慢都不一样:用它在页面里的次序算一个固定的「随机」,不是每次刷新都变 */
        const seed = [...title].reduce((n, ch) => n + ch.charCodeAt(0), 0) + i * 31;
        const rnd = (n: number) => { const x = Math.sin((seed + n) * 12.9898) * 43758.5453; return x - Math.floor(x); };   // 0 ~ 1,同一件每次都一样
        /* 挨着的两件不能像(2026-12-23 用户:两件轨迹几乎一样)。纯随机保证不了这一点,所以方向按全页的次序排:
           每一件比上一件转 137.5°(黄金角,相邻的差一百多度,隔一件的也不重合),再加一点随机;快慢、转向也是相邻的错开 */
        const keys = Object.keys(DECO);
        const g = keys.slice(0, keys.indexOf(title)).reduce((n, key) => n + DECO[key].length, 0) + i;
        const dir = (g * 137.5 + rnd(1) * 30 - 15) * Math.PI / 180, amp = 0.014 + rnd(2) * 0.012;   // 幅度:内容宽度的 1.4% ~ 2.6%,960 宽时约 13 ~ 25px
        const turn = (g % 2 ? -1 : 1) * (2.5 + rnd(3) * 4.5);
        const bob = { '--bx': (Math.cos(dir) * amp).toFixed(4), '--by': (Math.sin(dir) * amp).toFixed(4), '--br': `${turn.toFixed(1)}deg`, '--bt': `${(4 + ((g * 3) % 7) * 0.62).toFixed(2)}s`, '--bd': `${(-rnd(5) * 6).toFixed(2)}s` };
        return (
        <span
          className={`deco-it ${it.img ? 'deco-img' : it.px ? 'deco-px' : 'deco-line'}${it.side ? ' deco-side' : ''}${it.edge ? ` deco-e${it.edge}` : ''}`}
          key={i}
          style={{ '--x': it.x, '--b': it.b ?? 0.5, '--y': it.y, '--w': it.w, '--r': `${it.r ?? 0}deg`, '--a': `${it.a}deg`, '--d': it.d, ...bob } as CSSProperties}
        >
          {it.img && <img alt="" className="deco-glow" draggable={false} loading="lazy" src={`${S}${it.img}.webp?v=6`} />}
          {/* 每件画两份叠着:一份糊的只露一头,一份清楚的只露另一头,合起来就是从糊到清(2026-12-23 用户:都用上,但别全是同一个方向) */}
          <span className="deco-soft">{art(it)}</span>
          <span className="deco-art">{art(it)}</span>
        </span>
        );
      })}
    </div>
  );
}

/* 手绘线用的「抖边」滤镜,整页放一份 */
export function RoughFilter() {
  return (
    <svg aria-hidden height="0" style={{ position: 'absolute' }} width="0">
      <filter id="v6-rough" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence baseFrequency="0.04" numOctaves="2" result="n" seed="4" type="fractalNoise" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="5" />
      </filter>
    </svg>
  );
}

/* 环境色(2026-12-23 用户:背景不要整片纯黑,跟着当前区域里的图带一点淡淡的颜色)。
   每个作品从自己正在显示的那张图里取一个主色(鲜艳的像素权重大,灰的几乎不算),写到作品上的 --amb;
   feed.css 用它在作品背后铺一片很淡的光。轮播翻页时颜色跟着换。封面墙是很多张小图,直接给一个定色 */
const MASS = 0.002;
function tone(img: HTMLImageElement): string | null {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 24;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, 24, 24);
    const d = g.getImageData(0, 0, 24, 24).data;
    /* 取的是「色相」,不是平均色:白、灰、黑没有色相,平均下来只会得到一片发白的灰(用户:白色肯定不能有)。
       每个像素按鲜艳程度投票,票数最多的那个方向就是这张图的主题色 */
    let x = 0, y = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255, gr = d[i + 1] / 255, b = d[i + 2] / 255;
      const mx = Math.max(r, gr, b), mn = Math.min(r, gr, b), ch = mx - mn;
      if (ch < 0.08) continue;
      const h = (mx === r ? ((gr - b) / ch + 6) % 6 : mx === gr ? (b - r) / ch + 2 : (r - gr) / ch + 4) * Math.PI / 3;
      const w = ch * ch * mx;
      x += Math.cos(h) * w; y += Math.sin(h) * w; n += w;
    }
    img.dataset.mass = (n / 576).toFixed(4);
    if (n / 576 < MASS) return 'hsl(216 38% 58%)';   // 整张图基本是黑白灰(只有零星一点颜色,比如一个小 logo):不跟那一点走,给一个冷的钢蓝
    let hue = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    /* 调冷(2026-12-23 用户:环境色必须偏冷,草绿不行):把色相往冷蓝(225°)拉近 45%,走近的那一边。
       草绿(100°)→ 青绿(156°),橙红(15°)→ 玫紫(300° 上下),蓝、紫本来就冷,几乎不动 */
    /* 红、橙的图不再拉成紫色(2026-12-23 用户:内容创作那张是红的,环境色应该是红不是紫):
       留在红色里,只往偏冷的洋红方向挪一点(345° 上下的绛红),不带橙 */
    if (hue < 45 || hue > 315) {
      let k = 345 - hue; if (k > 180) k -= 360; if (k < -180) k += 360;
      return `hsl(${((hue + k * 0.8 + 360) % 360).toFixed(0)} 62% 54%)`;
    }
    let dlt = 225 - hue; if (dlt > 180) dlt -= 360; if (dlt < -180) dlt += 360;
    hue = (hue + dlt * (hue < 70 || hue > 300 ? 0.6 : 0.45) + 360) % 360;   // 暖色(红、橙、黄)拉得更狠一点,落在蓝紫而不是玫红
    return `hsl(${hue.toFixed(0)} 62% 56%)`;   // 饱和度、亮度定死:不会发白,也不会暗到看不见
  } catch { return null; }
}
export function Ambient() {
  useEffect(() => {
    const offs: (() => void)[] = [];
    document.querySelectorAll<HTMLElement>('.work').forEach((w) => {
      if (w.querySelector('.wall')) { w.style.setProperty('--amb', 'hsl(246 62% 56%)'); return; }
      const set = () => {
        const img = w.querySelector<HTMLImageElement>('.car-slide.on img') ?? w.querySelector<HTMLImageElement>('.car-slide img');
        if (!img) return;
        const go = () => { const c = tone(img); if (c) w.style.setProperty('--amb', c); };
        if (img.complete && img.naturalWidth) go(); else img.addEventListener('load', go, { once: true });
      };
      set();
      const track = w.querySelector('.car-track');
      if (!track) return;
      const mo = new MutationObserver(set);
      mo.observe(track, { attributes: true, attributeFilter: ['class'], subtree: true });
      offs.push(() => mo.disconnect());
    });
    /* 滚进屏幕才亮(之后一直亮着);滚动时光比内容走得慢一点 */
    const works = [...document.querySelectorAll<HTMLElement>('.work')];
    /* 看的是封面,不是整个作品(2026-12-24 用户:滑到这儿才亮的感觉没了):之前作品的标题一进屏幕就点亮,
       等封面滑上来时光早就亮完了。现在等封面自己露出屏幕下沿三成高度以后才开始亮 */
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) e.target.closest('.work')?.classList.add('lit'); }), { rootMargin: '0px 0px -30% 0px' });
    works.forEach((w) => { const c = w.querySelector('.wall, .car, .work-single'); if (c) io.observe(c); });
    let raf = 0;
    const tick = () => {
      raf = 0;
      const vh = window.innerHeight;
      works.forEach((w) => {
        const r = w.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        w.style.setProperty('--ay', (((r.top + r.height / 2) - vh / 2) * -0.14).toFixed(1));
        /* 光只围着封面那张图(2026-12-24 用户:不是左右通到屏幕两边的一条,只在封面附近):把封面在作品里的位置和大小量出来给样式用 */
        const c = w.querySelector<HTMLElement>('.wall, .car-slide.on, .work-single')?.getBoundingClientRect();
        if (c && c.width) {
          w.style.setProperty('--cy', `${(c.top + c.height / 2 - r.top).toFixed(0)}px`);
          w.style.setProperty('--cw', `${c.width.toFixed(0)}px`);
          w.style.setProperty('--cx', `${(c.left - r.left).toFixed(0)}px`);
          w.style.setProperty('--chh', `${c.height.toFixed(0)}px`);
        }
      });
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    tick();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { offs.forEach((f) => f()); io.disconnect(); window.removeEventListener('scroll', on); window.removeEventListener('resize', on); cancelAnimationFrame(raf); };
  }, []);
  return null;
}
