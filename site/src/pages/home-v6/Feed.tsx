import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { WORKS, type Work } from './works';
import { Ambient, Deco, RoughFilter } from './Deco';

/* 日期写成「2025年12月」这种句式(2026-12-23 用户)。数据里是英文月份(December 2025)或年份区间(2022 – 2024),显示时转一下 */
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
function zhDate(date: string) {
  const m = date.match(/^([A-Za-z]+)\s+(\d{4})$/);
  const n = m ? MONTHS.indexOf(m[1].toLowerCase()) : -1;
  if (m && n >= 0) return `${m[2]}年${n + 1}月`;
  return /^\d{4}\s*[–-]\s*\d{4}$/.test(date) ? `${date}年` : date;
}

/* V6 项目 Feed:每条都是「日期 + 标题 + 简介 · 图」,左对齐。
   - 公众号那条:一张封面,里面是文章封面铺成的一面弧形墙(参考 ChatGPT Space 的封面)
   - 其余多图的:封面列表,先露两张、其余的收在「展开」后面(Covers) */

const A = 'writing/assets/works/';
/* 弧形墙用到的文章封面。wall/ 里是公众号最近的文章封面(从 aiadong_mp 各篇的 cover.png 压成 600 宽 webp,
   编号 = 按日期倒序的第几篇;带人像的、推文截图、未发布的不放),后面是早一些的几张。
   越靠前的越靠近墙的中心 */
const WALL = [
  /* 00 = 2026-12-29 发的「Antigravity 手机端设计过程」(7cards 那张封面),替换掉原来排第一的 3D Builds(01,文件还在)(2026-12-30 用户) */
  ...['00', '03', '04', '06', '07', '09', '11', '15', '16', '22', '23', '25', '26', '30',
    '32', '33', '34', '35', '36', '37', '38', '40', '42', '46', '48', '50', '51', '52', '53', '56', '57', '58', '59',
    '61', '62', '65', '67', '68', '70', '72', '74', '75', '76'].map((n) => `wall/${n}.webp`),
  'thumbs/skills.webp', 'thumbs/08-ai-design-workflow-2026.webp', 'thumbs/09-shader-motion.webp',
  'thumbs/05-figma-config.webp', 'cover-types/05-glass-tag-ai-craft.webp', 'thumbs/design-signal.webp',
  'cover-types/02-posters-3d-emoji.webp', 'thumbs/07-intelligent-ui.webp', 'cover-types/01-glass-hero-codebase.webp',
].map((p) => A + p);

/* 贴在几张封面角上的小标签:写作工作流里的几个 skill */
const TAGS: Record<string, { text: string; color: string }> = {
  '-1,-1': { text: '找选题', color: '#34C759' },
  '1,-1': { text: '起稿', color: '#FFD60A' },
  '-2,0': { text: '润色', color: '#BF5AF2' },
  '1,1': { text: '封面', color: '#64A8FF' },
  '-1,1': { text: '排版', color: '#FF9F0A' },
};

/* 2026-12-30 用户:公众号这条「再加一个封面图,展现我的文章封面图的一套 skill」,做成动图 —— 「左边可以筛选封面类型,右边是预览图」
   (给了一张参考:左边一列词上下滚、当前那个加重,右边一张卡)。
   类型取自他的 mp-cover skill(主图形 7 类 + 快讯),每类一张他自己做的封面;中文叫法是 skill 里的原话。
   自己会一格一格往下走;鼠标移到某个类型上就停在那一类(Claude 定的交互,用户只说了「可以筛选」) */
const TYPES: [string, string][] = [
  ['glass-hero', '磁块字标'], ['wordmark', '文字字标'], ['glass-tag', '词块拼贴'], ['posters', '拼图'], ['icon', '图标线稿'],
  ['portrait', '人物封面'], ['wireframe', '界面线框'], ['cards', '中心卡片'], ['kuaixun', '快讯'],
];
/* 同日用户:「右边的封面有动效的 要加上」。他的封面里带动效成片(cover_anim)、又是 2.35:1 的是这四类,换成会动的;数字是这一类停留多久(毫秒,按动效时长)。
   文字字标的动效只有 640 宽的 4:3 版,放大会糊,先留静图;图标线稿 / 界面线框 / 中心卡片 / 快讯没找到动效成片 */
/* 2026-12-30 用户看人物封面那段(几张卡绕着人转):「这个旋转的,不要出现已经旋转过去了、导致画面平衡失调的」—— 原片 8 秒,卡片一路转下去,1.5 秒以后就压到人身上、转出画面。
   → portrait.mp4 换成只取开头 1.4 秒、正放再倒放接起来的 2.8 秒(卡片轻轻摆过去再摆回来,一直在平衡的位置);停留改成两个来回 5600。原片留作 portrait-full.mp4 */
const MOVING: Record<string, number> = { 'glass-hero': 5200, 'glass-tag': 6300, posters: 4800, portrait: 5600 };
/* 两半的底色:每类一个色相(取自那张封面的主色,撞色的几类 Claude 手动错开了),左半亮、右半暗,同一个色相 —— 照参考图浅青配深青的关系。
   2026-12-30 用户:右半「不要用黑色底背景」;随后我用封面糊开的颜色做两半的底,用户:「不好看啊」(糊出来是发灰发脏的杂色)→ 改成干净的纯色 */
/* 2026-12-30 用户看了文字字标那一类(色相 95,黄):「这个颜色怎么这么丑」—— 黄色压深了就是橄榄 / 褐色。Claude 先把这一类改成灰紫蓝(278)
   → 用户:「虽然好看了,但是配色逻辑不对了呀」—— 逻辑是「每类的颜色取自那张封面的主色」,这张封面是黄的,就得是黄。
   → 色相改回 95;黄色这一类单用一套不往深里压的渐变(上面浅黄发白、往下变成浓黄、底下是琥珀色,不到褐色),见 feed.css 的 .ctype.warm。
   以后别为了好看改掉某一类的色相 */
const HUE: Record<string, number> = { 'glass-hero': 215, wordmark: 95, 'glass-tag': 160, posters: 295, icon: 350, portrait: 195, wireframe: 135, cards: 265, kuaixun: 145 };
/* 每类封面对应的文章:标题是公众号文章的真实标题(取自各篇终稿的 title)。其中 glass-hero / icon / wireframe 三张封面具体配的是哪一篇没有记录,
   是 Claude 按画面内容挑的同主题文章,待用户核对。后三个数是示意数据(用户要求,见下) */
const POSTS: Record<string, [string, string, string, string]> = {
  'glass-hero': ['Figma Make 终于推出了属性面板和画布标注', '3.2万', '1,286', '412'],
  wordmark: ['品牌设计师的材质，是自己写的工具', '2.6万', '968', '305'],
  'glass-tag': ['前 Apple AI 设计专家：去除 AI 味、解锁 AI 设计创造力的 8 种技法', '5.8万', '2,431', '876'],
  posters: ['在设计系统里，Figma Shader 和 Motion，正从效果变成可复用元素', '4.1万', '1,702', '598'],
  icon: ['Gemini 设计师定义下一代 GenUI，把审美写进系统指令', '2.9万', '1,054', '337'],
  portrait: ['Perplexity 设计负责人：给自己做工具、用工具定义审美', '3.7万', '1,518', '463'],
  wireframe: ['GPT-6 Astra 刷屏的 10 个设计案例，最能打的是 3D 工作流', '6.3万', '2,877', '1,021'],
  cards: ['Google Antigravity 移动端设计理念：按需提醒、分层展示、多屏原生适配', '2.4万', '893', '276'],
  kuaixun: ['Antigravity 更新九项，云端 agent 的开发体验向本地对齐', '3.4万', '1,347', '429'],
};

/* 写作 skill(mp-cover/6-wireframe)里那个光标的路径,原样照搬;尖端在 24 格里的 (8.34, 4.47) */
const CURSOR_D = 'M5.14 2.49 L19.88 6.9 A2.42 2.42 0 0 1 20.03 11.47 L15.3 13.23 A1.55 1.55 0 0 0 14.34 14.29 L12.97 19.44 A2.42 2.42 0 0 1 8.39 19.72 L2.56 5.33 A2.13 2.13 0 0 1 5.14 2.49 Z';

/* 黄 / 黄绿这一段色相压深了发脏,单用一套亮的渐变 */
const WARM = (h: number) => h >= 60 && h <= 120;

function CoverTypes() {
  const ref = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState(0);
  const [hold, setHold] = useState(false);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!seen || hold || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => setCur((c) => (c + 1) % TYPES.length), MOVING[TYPES[cur][0]] ?? 2200);
    return () => clearTimeout(t);
  }, [seen, hold, cur]);
  // 有动效的那几类:轮到它就从头放,轮走就停
  useEffect(() => {
    ref.current?.querySelectorAll('video').forEach((v) => {
      if (seen && v.dataset.k === TYPES[cur][0]) { v.currentTime = 0; v.play().catch(() => {}); } else v.pause();
    });
  }, [seen, cur]);
  const n = TYPES.length;
  return (
    /* 同日用户,三轮:① 「可以参考动效库 51 一盏灯的画风里面的那一段」—— 借它切换筛选的动效;
       ② 列表叠在整幅封面上 →「需要两等分,左边是一个背景,右边是一个背景,不能直接融在上边」;
       ③ 拆成两张分开的卡 →「不是,就像这样的排在一起」(又贴了一次参考图)
       → 一张卡、中间不留缝地分成左右两半:左半一个背景 + 一列大字上下滚(当前那个最亮),右半另一个背景 + 封面预览。
       左半的背景用当前这张封面糊开的颜色(Claude 定的,参考图是品牌色底);
       ④ 左半一度是一列大字 →「左边的选择方式还是用你刚刚实现的 glass 样式,然后是居中的」:小字 @类型 + 当前那个套玻璃胶囊,在左半正中 */
    <div className={`ctype${WARM(HUE[TYPES[cur][0]]) ? ' warm' : ''}`} ref={ref} style={{ '--h': HUE[TYPES[cur][0]], '--c1': `oklch(0.64 0.13 ${HUE[TYPES[cur][0]]})`, '--c2': `oklch(0.27 0.055 ${HUE[TYPES[cur][0]]})` } as CSSProperties}>
      <div className="ctype-pick">
        <ul className="ctype-list" onMouseLeave={() => setHold(false)}>
          {TYPES.map(([key, name], i) => {
            const d = ((i - cur + n + Math.floor(n / 2)) % n) - Math.floor(n / 2);   // 离当前那一项几格,绕成一圈:-4…4
            return (
              <li key={key} className={d === 0 ? 'on' : ''} style={{ '--d': d, '--a': Math.abs(d), '--o': Math.max(0, 1 - Math.abs(d) * 0.3) } as CSSProperties}
                /* 2026-12-30 用户报的 bug(一列字叠成一团):原来鼠标移上去就选中 —— 选中后整列滚动,鼠标底下换成另一项,又被选中,又滚……停不下来。
                   现在移上去只是停住自动轮播,点了才切 */
                onMouseEnter={() => setHold(true)} onClick={() => { setHold(true); setCur(i); }}>
                {/* 用户:「未选中也要加上 @ 吗?」→ 先改成只有选中的带 @;随后:「去掉 @ 这个字标」→ 都不带 */}
                {/* 2026-12-30 用户:「内部的左边要不要增加一个 icon?」→ 加过一版磨砂小方块 + 线稿图标、整列左对齐 →「这个 icon 风格不对」→「icon 不要了,删除吧」。
                    每项前面不放图标,整列回到居中。别再加 */}
                {/* 同日用户:「右下角加一个鼠标光标怎么样?」→ 先画了个黑箭头 →「鼠标光标也不对,要用我写作 skill 中的那个 wireframe 的那个光标」
                    → 用 mp-cover/6-wireframe/wireframe.html 里的 .cursor:宽一点的圆角箭头,磨砂的身子(白 40% + 背后模糊)+ 白描边(1.55 / 24)。路径原样照搬。
                    那边的规矩:光标不能嵌进带 backdrop-filter 的元素里(磨砂会采不到外面的底)→ 光标和胶囊是并排的两个元素,不放进胶囊里 */}
                <b><span>{name}</span><i className="ct-cur"><em /><svg aria-hidden="true" viewBox="0 0 24 24"><path d={CURSOR_D} /></svg></i></b>
              </li>
            );
          })}
        </ul>
      </div>
      {/* 2026-12-30 用户:「做设计要考虑它真实的使用场景 —— 直接放几个在微信公众号里面真实的展示样子」。
          先做了三格(2.35:1 / 1:1 / 16:9)→「感觉就是这一个比例,另外 2 个不是,就一个就好」「不要那种条条块,要用真实的补上去」「数据可以假,文字要真」
          → 只留订阅号消息里的那一张:公众号名 + 2.35:1 封面 + 这张封面对应文章的真实标题(POSTS)+ 一行数据。
          数据(阅读 / 赞)是用户要求编的示意数字(「统一用最好的数据,几万几万的那种」),不是真实数据 */}
      {/* 2026-12-30 用户(框出卡片上方和下方两块):「右边要不要改成上下在轮毂切换那种感觉?」→ 右半也是一个轮:九张卡竖着排,当前那张在正中,
          上一张 / 下一张从上沿、下沿各露半截(淡、略小),切换时整列和左边的字一起上下滚。每张卡是完整的一张(各有各的封面、标题、高度),
          所以之前「量当前标题的高度写给卡片」那段不要了。露多少、多淡是 Claude 定的 */}
      <div className="ctype-view">
        {TYPES.map(([key, name], i) => {
          const d = ((i - cur + n + Math.floor(n / 2)) % n) - Math.floor(n / 2);
          return (
            <div aria-hidden={d !== 0} className={`ct-card${d === 0 ? ' on' : ''}`} key={key} style={{ '--d': d, '--o': d === 0 ? 1 : Math.abs(d) === 1 ? 0.5 : 0 } as CSSProperties}>
              <div className="ct-who"><i /><b>AI设计师阿东</b></div>
              <div className="ct-stack">
                {MOVING[key] ? (
                  <video data-k={key} src={`writing/assets/works/cover-types/${key}.mp4?v=2`}
                    poster={`writing/assets/works/cover-types/${key}.webp?v=3`} muted loop playsInline preload="none" aria-label={`${name}封面`} />
                ) : (
                  <img src={`writing/assets/works/cover-types/${key}.webp?v=3`} alt={`${name}封面`} draggable={false} loading="lazy" />
                )}
              </div>
              <div className="ct-txt">
                <p>{POSTS[key][0]}</p>
                <small>阅读 {POSTS[key][1]}<i>赞 {POSTS[key][2]}</i>{/* 用户:「在看不对,没有这个的」→ 只留阅读和赞 */}</small>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CoverWall() {
  const ref = useRef<HTMLDivElement>(null);

  /* 鼠标在封面上移动时整面墙跟着微微转 */
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--tx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
        el.style.setProperty('--ty', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
      });
    };
    const onLeave = () => { el.style.setProperty('--tx', '0'); el.style.setProperty('--ty', '0'); };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => { el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerleave', onLeave); cancelAnimationFrame(raf); };
  }, []);

  /* 照参考图(ChatGPT Space 封面):3 行 × 5 列的大封面,正中间那一格是名字胶囊,最左最右两列被卡片边缘裁掉一截(2026-12-23 用户)。
     先列出所有格子,再按离中心的远近发封面:最新的在中间一圈 */
  const slots: { col: number; row: number; key: string }[] = [];
  /* 2026-12-30 用户:封面「都不是实际比例、每个图片都被裁切了、不完整」→ 卡片改回封面本身的 2.35:1,不裁。
     这样一张只有原来一半高,3 行填不满,所以排成 5 行 × 5 列(12-23 定过「只有 3 行,不多加行」,那是 5:4 高卡片时的做法,被这一条取代) */
  for (let row = -2; row <= 2; row++) {
    for (let col = -2; col <= 2; col++) {
      if (row === 0 && col === 0) continue; // 正中间留给名字
      slots.push({ col, row, key: `${col},${row}` });
    }
  }
  const order = [...slots].sort((a, b) => Math.hypot(a.col, a.row * 0.47) - Math.hypot(b.col, b.row * 0.47));
  const cards = slots.map((sl) => {
    const n = order.indexOf(sl);
    const tag = TAGS[sl.key];
    return (
      <span className="wall-card" key={sl.key} style={{ '--c': sl.col, '--r': sl.row, '--n': n } as CSSProperties}>
        <img alt="" loading="lazy" src={WALL[n % WALL.length]} />
        {tag && <i style={{ background: tag.color }}>{tag.text}</i>}
      </span>
    );
  });

  return (
    <div className="wall" ref={ref}>
      <div aria-hidden="true" className="wall-stars" />
      <div aria-hidden="true" className="wall-scene">{cards}</div>
      <span className="wall-pill">
        {/* 公众号图标:只留白色书页,不要蓝色底(2026-12-23 用户) */}
        <svg aria-hidden="true" viewBox="5 4.5 14 15">
          <path d="M11.35 18.2C9.7 15.9 6.3 15.2 6.3 15.2V8.3c0-1.4 1.2-2.4 2.6-2 1.5.4 2.45 1.6 2.45 3.3z" fill="#fff" />
          <path d="M12.65 18.2c1.65-2.3 5.05-3 5.05-3V8.3c0-1.4-1.2-2.4-2.6-2-1.5.4-2.45 1.6-2.45 3.3z" fill="#fff" />
        </svg>
        AI设计师阿东
      </span>
    </div>
  );
}

/* 多图的作品怎么摆(2026-12-25 用户:「手机上直接展示最多 2 个、上下按顺序排,然后加个展开小按钮」;12-26 用户:「电脑上就用两列」)。
   封面按顺序排成一个列表,先露前 SHOW 张,下面一枚小按钮展开其余的;手机一列,电脑两列(同一套,只是列数不同,见 feed.css .cov)。
   原来是一排左右滑动、自动翻页的大图(Carousel),用户确认两列后删了 —— 要找回看 git 里 b7f5e9a 那次提交的 Feed.tsx / feed.css */
const SHOW = 2;

/* 封面也可以是一段循环视频(2026-12-30 用户看 Design Signal 皮肤那张:「用动图啊」)。video 是 mp4,src 那张图当首帧 / 占位。
   滚到屏幕里才加载、才播,滚走就停;系统开了「减少动态效果」就只留首帧(这部分是 Claude 定的) */
type Slide = { src: string; tint?: string; video?: string };

function CoverVideo({ src, poster, label }: { src: string; poster: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) v.play().catch(() => {});
      else v.pause();
    }, { threshold: 0.2 });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return <video aria-label={label} loop muted playsInline poster={poster} preload="none" ref={ref} src={src} />;
}

/* 2026-12-30 用户:「每个图片加上放大模态」→ 作品的每张封面点一下放大看:黑底、整张图完整显示(不裁),视频那张放大后接着循环播。
   关闭:点任意处 / 右上角的叉 / Esc。用的是浏览器自带的 <dialog>(焦点、Esc、读屏都是它管)。打开时页面不跟着滚。
   公众号那两张(封面墙、封面类型卡)本身是能点能滑的,不是图,没加 —— 这是 Claude 的判断 */
function Lightbox({ slide, label, onClose }: { slide: Slide; label: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    d.showModal();
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => { root.style.overflow = prev; };
  }, []);
  /* 2026-12-30 用户:「图片查看关闭也用淡出」→ 关的时候先加 .out 淡出 0.25s,淡完再真正关(Esc 也走这条) */
  const shut = () => {
    const d = ref.current;
    if (!d || d.classList.contains('out')) return;
    const done = () => { d.close(); onClose(); };   // close 事件在定时器里关的时候不一定回到 React,所以自己再叫一次
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { done(); return; }
    d.classList.add('out');
    window.setTimeout(done, 240);
  };
  return (
    <dialog aria-label={`${label} 放大查看`} className="zoom" onCancel={(e) => { e.preventDefault(); shut(); }} onClick={shut} onClose={onClose} ref={ref}>
      {slide.video
        ? <video autoPlay loop muted playsInline poster={slide.src} src={slide.video} />
        : <img alt={label} draggable={false} src={slide.src} />}
      <button aria-label="关闭" className="zoom-x" type="button">
        <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" /></svg>
      </button>
    </dialog>
  );
}

function Covers({ work }: { work: Work }) {
  const [zoom, setZoom] = useState<number | null>(null);
  const slides: Slide[] = work.gallery ?? (work.cover ? [{ src: work.cover }] : []);
  const rest = slides.slice(SHOW);
  const [open, setOpen] = useState(false);
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const more = useRef<HTMLDivElement>(null);
  const hold = useRef<number | null>(null);   // 收起时按钮要钉在屏幕上的位置

  const toggle = () => {
    const b = btn.current;
    const m = more.current;
    if (open && b && m) {
      /* 收起:按钮上面的图没了,按钮会跟着往上跑。跑到屏幕外(或者钻到顶栏下面)的话,人就不知道自己在哪了 ——
         那种情况把按钮钉在原地,让上面的内容收进来;按钮收完还在屏幕里的话就不管,和普通的折叠一样 */
      const top = b.getBoundingClientRect().top;
      hold.current = top - m.offsetHeight < 96 ? top : null;
    }
    setOpen((v) => !v);
  };

  useLayoutEffect(() => {
    const b = btn.current;
    const top = hold.current;
    hold.current = null;
    if (open || !b || top == null) return;
    const t0 = performance.now();
    let raf = 0;
    const step = () => {
      const d = b.getBoundingClientRect().top - top;
      if (Math.abs(d) > 0.5) window.scrollBy({ top: d, behavior: 'instant' });
      if (performance.now() - t0 < 750) raf = requestAnimationFrame(step);   // 比收起的过渡(0.6s)长一点
    };
    step();
    return () => cancelAnimationFrame(raf);
  }, [open]);

  const item = (g: Slide, i: number, k: number) => (
    <figure className={`cov-item${i === 0 || (i === slides.length - 1 && slides.length % 2 === 0) ? ' full' : ''}`} key={i} style={{ background: g.tint || undefined, '--i': k } as CSSProperties}>
      {g.video
        ? <CoverVideo label={`${work.title} ${i + 1}`} poster={g.src} src={g.video} />
        : g.src && <img alt={`${work.title} ${i + 1}`} draggable={false} loading="lazy" src={g.src} />}
      <button aria-label={`放大查看 ${work.title} ${i + 1}`} className="cov-zoom" onClick={() => setZoom(i)} type="button" />
    </figure>
  );

  return (
    <div className={`cov${open ? ' open' : ''}`}>
      <div className="cov-grid cov-first">{slides.slice(0, SHOW).map((g, i) => item(g, i, i))}</div>
      {rest.length > 0 && (
        <>
          <div className="cov-more" id={id} ref={more}>
            <div><div className="cov-grid">{rest.map((g, k) => item(g, SHOW + k, k))}</div></div>
          </div>
          <button aria-controls={id} aria-expanded={open} className="cov-btn" onClick={toggle} ref={btn} type="button">
            {open ? '收起' : `展开其余 ${rest.length} 张`}
            <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M4 6.5l4 4 4-4" /></svg>
          </button>
        </>
      )}
      {zoom != null && slides[zoom] && <Lightbox label={`${work.title} ${zoom + 1}`} onClose={() => setZoom(null)} slide={slides[zoom]} />}
    </div>
  );
}

/* 三栏栏名上面的图标:2026-12-30 试过点阵(实心点 / 空心小圈 / 小元素跟着大形状),用户都不满意(「太粗」「不圆」「不好看」)→ 给了四个方向,用户选 A:
   实心的圆 / 三角 / 方 + 上深下浅的渐变(参考图那种)。别再往里塞小颗粒 —— 48px 里上百个 3px 的小元素只会糊 */
/* 随后用户看了 A 上页面:「不好」→ Claude 回去对了参考图(横版三段式那张):那边是粗壮、有个性的形(箭头 / 圆环 / 加号),顶满画框、图标比字大得多、斜向渐变;
   A 的圆 / 三角 / 方太素、太小、淡到两成半像占位符。改成:圆环(简介)/ 箭头(经历)/ 加号(项目),64px,左上深 → 右下浅(到 38%) */
/* 2026-12-30 最后用户:「三个 icon 都去掉吧」→ 三栏栏名上面不放图标了(试过点阵 / 几何 / 圆环箭头加号,都没成)。别再加回来 */
/* 三栏里「项目」一栏先列几条,和左边两栏的行数对齐;剩下的收成一行 */
const FIRST = 3;

export default function Feed() {
  return (
    <main className="feed" id="works">
      <RoughFilter />
      <Ambient />
      {/* 首屏下面的三栏:简介 / 经历 / 项目(原来在首屏里的介绍文字,2026-12-23 用户挪到这里) */}
      {/* 2026-12-30 用户(贴了一张三栏、每栏上面一个图标的参考页):「横版三段式的上面加一个 icon,这种方式非常好,咱们可以借鉴吗」→ 三栏每栏栏名上面加一个图标。
          先用了他那套拟物 3D 贴纸 →「不是,也要用这种极简的 icon」→ 和参考一样的纯几何形 + 上深下浅的渐变:四角星 / 斜向上的箭头 / 四个方块。
          随后:「要用粒子」→ 形状不再是实心的,由一格一格的小圆点排出来(和首屏的波点、像素标题是一路的)。
          颜色跟页面的字色走(整页是黑白的,没用参考图的蓝);三个形状是 Claude 定的 */}
      <section aria-label="简介、经历、项目" className="facts" id="about">
        <div>
          {/* 2026-12-30 用户:「这三段小标题要改成四字」→ 简介 / 经历 / 项目 改成 个人简介 / 工作经历 / 项目作品。这三个四字词是 Claude 起的。
              同日用户看了:「改回 2 字」→ 回到 简介 / 经历 / 项目,别再改长 */}
          <h2>简介</h2>
          {/* 2026-12-26 用户:首屏的「我是同容」挪到简介正文开头(首屏标题换成两行英文大字后,上面那行小字和它挤) */}
          {/* 2026-12-30 用户:简介和经历「不要这样大段了,也改成项目那种一行就说一件事」。原来的两段:
              「我是同容，边设计、边实现，AI coding 和 skills 已经是日常。同时在写公众号「AI设计师阿东」，把看到的 AI 设计变化写成文章。」
              「曾在 NetEase 担任 UI 设计师，负责创作者平台、阅读、搜索、视频这类内容产品的视觉体验，从界面、图标系统一路做到动效和运营活动视觉。」
              拆成的每一行是 Claude 从这两段里摘的,等用户改 */}
          {/* 2026-12-30 用户:简介也分 4 行,每一行一个不同的维度。这四行是 Claude 排的(怎么做 / 用什么 / 写什么 / 在做什么),等用户改 */}
          <ul>
            <li>边设计、边实现</li>
            <li>AI coding 和 skills 是日常</li>
            <li>写公众号「AI设计师阿东」</li>
            <li>在做 Motion Agent、Design Signal</li>
          </ul>
        </div>
        <div>
          <h2>经历</h2>
          {/* 2026-12-30 用户定的四行:① 什么公司、什么职能(原话「NetEase 六年 UI 设计师」)② 哪些业务类型 ③ 体现交互 UI 的全面性(Web、App、小程序、Vision Pro 这种 XR)
              ④ 用户没想好 —— 第四行是 Claude 提的(界面之外还做什么),等用户定 */}
          <ul>
            <li>NetEase 六年 UI 设计师</li>
            <li>创作者平台、阅读、搜索、视频</li>
            <li>Web、App、小程序、Vision Pro</li>
            <li>图标系统、动效、运营视觉</li>
          </ul>
        </div>
        <div>
          <h2>项目</h2>
          <ul>
            {WORKS.slice(0, FIRST).map((w, i) => (
              <li key={w.title}>
                <a href={`#work-${i + 1}`}>{w.title}</a>
                <time>{w.date.split(' ').pop()}</time>
              </li>
            ))}
            {WORKS.length > FIRST && (
              <li><a href={`#work-${FIRST + 1}`}>以及另外 {WORKS.length - FIRST} 个项目</a><time>↓</time></li>
            )}
          </ul>
        </div>
      </section>
      {WORKS.map((w, i) => (
        <article className="work" id={`work-${i + 1}`} key={w.title}>
          <Deco title={w.title} />
          {/* 日期 → 标题 → 简介,都在图上面(2026-12-25 用户:简介控制在 2 行以内,放到作品标题的下方;
              之前是简介在图下面 —— 那时简介有三四行,放上面会把图顶得太靠后)。全部左对齐 */}
          <header className="work-head">
            <time>{zhDate(w.date)}</time>
            <h2>{w.title}</h2>
            {/* 2026-12-26 用户:我写的简版「太 AI 味」,改回他原来的版本(summary);brief / briefS 不再用 */}
            {w.summary && <p className="work-sum">{w.summary}</p>}
          </header>
          {w.showcase ? (
            /* 2026-12-30 用户:「公众号这个作品封面的宽度适配怎么不根据 feed 来?怎么在大屏上面也是上下的?」
               → 封面墙和封面类型卡放进和其它作品同一个 .cov-grid:电脑左右各一张,窄屏才上下 */
            <div className="cov cov-pair"><div className="cov-grid"><CoverWall /><CoverTypes /></div></div>
          ) : (
            <Covers work={w} />
          )}
        </article>
      ))}
    </main>
  );
}
