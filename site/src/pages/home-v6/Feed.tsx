import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties} from 'react';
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

/* 多图的作品怎么摆(2026-12-25 用户:「手机上直接展示最多 2 个、上下按顺序排,然后加个展开小按钮」;12-26 用户:「电脑上就用两列」)。
   封面按顺序排成一个列表,先露前 SHOW 张,下面一枚小按钮展开其余的;手机一列,电脑两列(同一套,只是列数不同,见 feed.css .cov)。
   原来是一排左右滑动、自动翻页的大图(Carousel),用户确认两列后删了 —— 要找回看 git 里 b7f5e9a 那次提交的 Feed.tsx / feed.css */
const SHOW = 2;

function Covers({ work }: { work: Work }) {
  const slides: { src: string; tint?: string }[] = work.gallery ?? (work.cover ? [{ src: work.cover }] : []);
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

  const item = (g: { src: string; tint?: string }, i: number, k: number) => (
    <figure className="cov-item" key={i} style={{ background: g.tint || undefined, '--i': k } as CSSProperties}>
      {g.src && <img alt={`${work.title} ${i + 1}`} draggable={false} loading="lazy" src={g.src} />}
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
      <section aria-label="简介、经历、项目" className="facts" id="about">
        <div>
          <h2>简介</h2>
          {/* 2026-12-26 用户:首屏的「我是同容」挪到简介正文开头(首屏标题换成两行英文大字后,上面那行小字和它挤) */}
          <p>我是同容，一边做设计，一边自己动手把它实现出来，AI coding 和 skills 已经是日常。同时在写公众号「AI设计师阿东」，把看到的 AI 设计变化写成文章。</p>
        </div>
        <div>
          <h2>经历</h2>
          <p>曾在 NetEase 担任 UI 设计师，负责创作者平台、阅读、搜索、视频这类内容产品的视觉体验，从界面、图标系统一路做到动效和运营活动视觉。</p>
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
            <div className="work-single"><CoverWall /></div>
          ) : (
            <Covers work={w} />
          )}
        </article>
      ))}
    </main>
  );
}
