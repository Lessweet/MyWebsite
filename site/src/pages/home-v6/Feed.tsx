import { useEffect, useRef, useState, type CSSProperties} from 'react';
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

/* V6 项目 Feed:每条都是「上文(日期 + 标题)· 中图 · 下简介」,整体居中。
   - 公众号那条:一张封面,里面是文章封面铺成的一面弧形墙(参考 ChatGPT Space 的封面)
   - 其余多图的:一排可以左右滑动的大图,左右边缘渐隐 */

const A = 'writing/assets/works/';
/* 弧形墙用到的文章封面。wall/ 里是公众号最近的文章封面(从 aiadong_mp 各篇的 cover.png 压成 600 宽 webp,
   编号 = 按日期倒序的第几篇;带人像的、推文截图、未发布的不放),后面是早一些的几张。
   越靠前的越靠近墙的中心 */
const WALL = [
  ...['01', '03', '04', '06', '07', '09', '11', '15', '16', '22', '23', '25', '26', '30',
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
  /* 只有 3 行,不多加行(2026-12-23 用户);上下不留空靠把封面做高:见 feed.css .wall-card */
  for (let row = -1; row <= 1; row++) {
    for (let col = -2; col <= 2; col++) {
      if (row === 0 && col === 0) continue; // 正中间留给名字
      slots.push({ col, row, key: `${col},${row}` });
    }
  }
  const order = [...slots].sort((a, b) => Math.hypot(a.col, a.row * 1.6) - Math.hypot(b.col, b.row * 1.6));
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

function Carousel({ work }: { work: Work }) {
  const slides: { src: string; tint?: string }[] = work.gallery ?? (work.cover ? [{ src: work.cover }] : []);
  /* 首尾相接:真实的几张后面垫 PAD 张复制品(最前面的几张)。前面不垫:第一张左边是空的,不露出最后一张
     (2026-12-23 用户:第一张图片左边不应该有东西)。永远可以往右翻,
     最后一张之后从右边进来的是第一张的复制品;停稳后悄悄跳回真实的那一张(画面一样,看不出来)。
     2026-12-23 用户:到最后一页不要倒着滑回第一页,永远往右 */
  const n = slides.length;
  const PAD = n > 1 ? 2 : 0;
  const dom = Array.from({ length: n + PAD }, (_, d) => d % n);
  const track = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState(0);   // 真实的第几张
  const [lap, setLap] = useState(0);   // 每自动翻一次 +1,让进度条重新开始(只有一张在走的时候也能重来)
  const [live, setLive] = useState(false);   // 在屏幕里才走进度
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);

  const centers = () => {
    const el = track.current!;
    return [...el.children].map((c) => (c as HTMLElement).offsetLeft + (c as HTMLElement).offsetWidth / 2 - el.clientWidth / 2);
  };
  const nearest = () => {
    const el = track.current!;
    const cs = centers();
    let best = 0;
    cs.forEach((c, i) => { if (Math.abs(c - el.scrollLeft) < Math.abs(cs[best] - el.scrollLeft)) best = i; });
    return best;
  };
  const goTo = (i: number) => {
    const el = track.current;
    if (!el) return;
    const k = Math.max(0, Math.min(dom.length - 1, i));
    el.scrollTo({ left: centers()[k], behavior: 'smooth' });
  };
  /* 翻到真实的第 i 张:几个一样的位置里挑离现在最近的 */
  const goReal = (i: number) => {
    const el = track.current;
    if (!el) return;
    const cs = centers();
    let best = -1;
    dom.forEach((r, d) => { if (r === i && (best < 0 || Math.abs(cs[d] - el.scrollLeft) < Math.abs(cs[best] - el.scrollLeft))) best = d; });
    if (best >= 0) goTo(best);
  };
  /* 停在复制品上就跳回真实的那一张。跳之前,复制品左边露着的那张(真实的最后一张)先淡出:
     跳回去以后第一张左边是空的,不淡出的话那张图会突然没了(2026-12-23 用户) */
  const fading = useRef<{ el: HTMLElement; timer: number } | null>(null);
  const stopFade = () => {
    const f = fading.current;
    if (!f) return;
    window.clearTimeout(f.timer);
    f.el.style.transition = 'none';
    f.el.style.opacity = '';
    void f.el.offsetWidth;
    f.el.style.transition = '';
    fading.current = null;
  };
  const rehome = () => {
    const el = track.current;
    if (!el || !PAD || drag.current) return;
    const d = nearest();
    if (d < n) return;
    const jump = () => {
      const cs = centers();
      const snap = el.style.scrollSnapType;
      el.style.scrollSnapType = 'none';
      el.scrollLeft += cs[dom[d]] - cs[d];
      el.style.scrollSnapType = snap;
    };
    const left = el.children[d - 1] as HTMLElement | undefined;
    if (dom[d] !== 0 || !left || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { jump(); return; }
    left.style.transition = 'opacity 0.45s ease';
    left.style.opacity = '0';
    fading.current = {
      el: left,
      timer: window.setTimeout(() => { jumping.current = true; jump(); stopFade(); }, 470),
    };
  };
  const jumping = useRef(false);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let raf = 0;
    let idle = 0;
    const onScroll = () => {
      if (jumping.current) jumping.current = false; else stopFade();   // 淡出途中又滚动了:马上恢复
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setCur(dom[nearest()]));
      window.clearTimeout(idle);
      idle = window.setTimeout(rehome, 140);   // 滚动停稳之后
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => { el.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); window.clearTimeout(idle); };
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setLive(e.isIntersecting), { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  /* 鼠标按住拖动;触屏和触控板用系统自带的横向滚动 */
  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag.current = { x: e.clientX, left: track.current!.scrollLeft, moved: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 4) {
      d.moved = true;
      track.current!.classList.add('dragging');
      track.current!.setPointerCapture(e.pointerId);
    }
    if (d.moved) track.current!.scrollLeft = d.left - dx;
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    const el = track.current!;
    const dx = e.clientX - d.x;
    /* 拖过一小段就翻到下一张,否则回到最近的一张 */
    const start = (() => { const cs = centers(); let b = 0; cs.forEach((c, i) => { if (Math.abs(c - d.left) < Math.abs(cs[b] - d.left)) b = i; }); return b; })();
    const target = Math.abs(dx) > 60 ? start + (dx < 0 ? 1 : -1) : nearest();
    goTo(target);
    window.setTimeout(() => el.classList.remove('dragging'), 450);
  };

  return (
    <div className={`car${live ? ' live' : ''}`} ref={root}>
      <div
        className="car-track"
        onKeyDown={(e) => { if (e.key === 'ArrowRight') { e.preventDefault(); goTo(nearest() + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(nearest() - 1); } }}
        onPointerCancel={onUp}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        ref={track}
        role="group"
        aria-label={`${work.title} 图片,共 ${slides.length} 张`}
        tabIndex={0}
      >
        {dom.map((i, d) => {
          const g = slides[i];
          const copy = d >= n;   // 复制品:读屏不重复念
          return (
            <figure
              aria-hidden={copy || undefined}
              className={`car-slide${i === cur ? ' on' : ''}`}
              key={d}
              onClick={() => { if (i !== cur) goTo(d); }}
              style={{ background: ('tint' in g && g.tint) || undefined }}
            >
              {g.src && <img alt={copy ? '' : `${work.title} ${i + 1}`} draggable={false} loading={copy ? 'eager' : 'lazy'} src={g.src} />}
            </figure>
          );
        })}
      </div>
      {slides.length > 1 && (
        <>
          {/* 翻页条:当前这一格里有一条 8 秒走完的进度,走完自动往右翻到下一张(最后一张之后接着从右边进来第一张);
              鼠标停在图上、拖动时、滚出屏幕时进度停住 */}
          <div className="car-dots">
            {slides.map((_, i) => (
              <button aria-label={`第 ${i + 1} 张`} aria-current={i === cur} className={i === cur ? 'on' : ''} key={i} onClick={() => goReal(i)} type="button">
                <span>{i === cur && <i key={`${cur}-${lap}`} onAnimationEnd={() => { goTo(nearest() + 1); setLap((k) => k + 1); }} />}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* 三栏里「项目」一栏先列几条,和左边两栏的行数对齐;剩下的收成一行 */
const FIRST = 3;

export default function Feed() {
  return (
    <main className="feed" id="works">
      <RoughFilter />
      <Ambient />
      {/* 首屏下面的三栏:简介 / 经历 / 项目(原来在首屏里的介绍文字,2026-12-23 用户挪到这里) */}
      <section aria-label="简介、经历、项目" className="facts">
        <div>
          <b>简介</b>
          <p>一边做设计，一边自己动手把它实现出来，AI coding 和 skills 已经是日常。同时在写公众号「AI设计师阿东」，把看到的 AI 设计变化写成文章。</p>
        </div>
        <div>
          <b>经历</b>
          <p>曾在 NetEase 担任 UI 设计师，负责创作者平台、阅读、搜索、视频这类内容产品的视觉体验，从界面、图标系统一路做到动效和运营活动视觉。</p>
        </div>
        <div>
          <b>项目</b>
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
          {/* 日期在标题上面(2026-12-23 用户最后定的;之前是标题在上)。日期 + 标题在图上面,简介在图下面:图早点出现,把文字隔开,不然窄屏上连着六块文字(2026-12-23 用户最后定的;试过简介也放上面)。全部左对齐,第一个作品不特殊处理(试过居中,用户撤回) */}
          <header className="work-head">
            <time>{zhDate(w.date)}</time>
            <h2>{w.title}</h2>
          </header>
          {w.showcase ? (
            <div className="work-single"><CoverWall /></div>
          ) : (
            <Carousel work={w} />
          )}
          {w.summary && <p className="work-sum">{w.summary}</p>}
        </article>
      ))}
    </main>
  );
}
