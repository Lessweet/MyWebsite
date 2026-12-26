import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { TILES } from './lab/index';
import type { Api, Ctx } from './lab/runtime';

/* V6 首屏 · 试片(Test Tiles)版(2026-12-25 用户:不要再用四周那一圈旧物件;要一眼看出会很多种东西 ——
   材质、shader、3D、矢量、动效、字体、AI、代码……每个都不一样、每个都能碰;还要装得下以后的新东西)。

   结构:左边是原来那组文字(小字 / 轮换的身份 / 一句话 / 按钮),右边是一张发丝线格子的「试片板」:
   一格一片,每片只试一种媒介,格子下面是编号 · 媒介 · 工具;最后一格永远空着(下一片)。
   「多但不乱」靠三条:① 格子、标注完全一样,颜色只在格子里面;② 同一时刻只亮一组 —— 标题轮到哪个身份,
   对应的几片才上色、才动,其余是灰阶定格;③ 鼠标碰到哪片,哪片立刻亮,并且用它自己那种媒介的方式回应。
   试片本身在 lab/tiles/ 里,一片一个文件;时钟、鼠标、深浅色这些公共的东西在 lab/runtime.ts。 */

const ROLES = ['UI 设计师', '动效设计师', '公众号作者', 'Vibe Coder'];
const HOLD = 3200; // 每个身份停留(毫秒)。比圆圈版的 2600 长一点:要留时间给亮起来的几片演完

function toggleTheme() {
  const root = document.documentElement;
  const sys = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const cur = root.dataset.theme || sys;
  const next = cur === 'dark' ? 'light' : 'dark';
  if (next === sys) { delete root.dataset.theme; try { localStorage.removeItem('v6-theme'); } catch { /* 忽略 */ } }
  else { root.dataset.theme = next; try { localStorage.setItem('v6-theme', next); } catch { /* 忽略 */ } }
}

const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches; };

export default function HeroLab() {
  const [idx, setIdx] = useState(0);
  const [widths, setWidths] = useState<number[]>([]);
  const [paused, setPaused] = useState(false);
  /* 开场(全部试片亮着的那几秒)结束以后,身份才开始轮换 —— 不然第一个身份还没单独亮过就被换走了 */
  const [ready, setReady] = useState(false);
  const introDone = useRef(false);
  /* 手机(三列)上少放几片:带 desk 的不出现,也不挂载 */
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 560px)').matches);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const gridRef = useRef<HTMLDivElement>(null);
  const idxRef = useRef(0);
  idxRef.current = idx;
  const tiles = TILES.filter((t) => !(narrow && t.desk));

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 560px)');
    const on = () => setNarrow(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  /* 量每个身份词的宽度,标题宽度跟着当前词走;字体加载完、窗口变化时重量 */
  useLayoutEffect(() => {
    const measure = () => setWidths(wordRefs.current.map((el) => (el ? Math.ceil(el.offsetWidth) : 0)));
    measure();
    document.fonts?.ready.then(measure);
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  /* 自动轮换;页面不可见、鼠标(或键盘焦点)停在标题上时暂停。依赖里带着 idx:手动点过以后从头计时,不会刚点完就被换走 */
  useEffect(() => {
    if (paused || !ready) return;
    const t = window.setInterval(() => {
      if (!document.hidden) setIdx((idxRef.current + 1) % ROLES.length);
    }, HOLD);
    return () => window.clearInterval(t);
  }, [paused, ready, idx]);

  /* 挂试片 + 唯一的一个时钟。每片自己的时间只在「亮着」时往前走(亮的程度就是时间的流速,所以起停都是缓的),
     没亮、没人碰、也没在回弹的那些这一帧什么都不画 */
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const colors = () => { const cs = getComputedStyle(grid); return { ink: cs.color, ink2: cs.getPropertyValue('--ink-2').trim() }; };
    const S = [...grid.querySelectorAll<HTMLElement>('.tile')].map((cell) => {
      const tile = TILES.find((t) => t.id === cell.dataset.id)!;
      const stage = cell.querySelector('.tile-stage') as HTMLElement;
      const tool = cell.querySelector('.tile-tool') as HTMLElement;
      const st = { dirty: 3 };
      const ctx: Ctx = {
        el: stage, p: { x: 0, y: 0 }, h: 0, over: false, k: 0, dark: isDark(), ...colors(), reduced, dpr: Math.min(2, window.devicePixelRatio || 1),
        box: { w: stage.clientWidth, h: stage.clientHeight },
        read(s) { const v = s || tile.tool; if (tool.textContent !== v) tool.textContent = v; },
        invalidate() { st.dirty = 3; },
      };
      let api: Api | void = undefined;
      try { api = tile.mount(ctx); } catch (e) { console.warn('[tile]', tile.id, e); }
      return { tile, cell, stage, ctx, api, st, tt: 0, tx: 0, ty: 0, busy: false, until: 0, intent: 0 };
    });

    const offs = S.map((s) => {
      const at = (e: PointerEvent) => {
        const r = s.stage.getBoundingClientRect();
        s.tx = Math.max(-1.3, Math.min(1.3, ((e.clientX - r.left) / r.width) * 2 - 1));
        s.ty = Math.max(-1.3, Math.min(1.3, ((e.clientY - r.top) / r.height) * 2 - 1));
      };
      /* 鼠标进来:马上亮;「换下一个」(enter)等 110 毫秒 —— 只是路过一排格子的话,不会把每一片都翻一遍 */
      const enter = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return;
        at(e); if (s.ctx.k < 0.15) { s.ctx.p.x = s.tx; s.ctx.p.y = s.ty; }      // 上一次的影响已经淡完了:直接从进来的地方开始,不从上次离开的地方扫过来
        s.ctx.over = true;
        window.clearTimeout(s.intent);
        s.intent = window.setTimeout(() => { if (s.ctx.over) s.api?.enter?.(); }, 110);
      };
      const leave = (e: PointerEvent) => { if (e.pointerType === 'mouse') { s.ctx.over = false; window.clearTimeout(s.intent); } };
      const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') at(e); };
      /* 手机没有 hover:点一下 = 碰它一下,亮两三秒。用抬手(pointerup)而不是按下:手指从板子上起手滚动页面时,
         浏览器发的是 pointercancel,不会把一路划过的格子都点亮 */
      const tap = (e: PointerEvent) => {
        if (e.pointerType === 'mouse') return;
        at(e); if (s.ctx.k < 0.15) { s.ctx.p.x = s.tx; s.ctx.p.y = s.ty; }
        s.ctx.over = true;
        s.cell.dataset.touch = '1'; s.until = performance.now() + 2600; s.api?.enter?.();
      };
      s.cell.addEventListener('pointerenter', enter); s.cell.addEventListener('pointerleave', leave);
      s.cell.addEventListener('pointermove', move); s.cell.addEventListener('pointerup', tap);
      return () => { window.clearTimeout(s.intent); s.cell.removeEventListener('pointerenter', enter); s.cell.removeEventListener('pointerleave', leave); s.cell.removeEventListener('pointermove', move); s.cell.removeEventListener('pointerup', tap); };
    });

    /* 刚进来的头几秒,所有试片都是亮的、都在动 —— 先让人看到「全部」(进场本身要 1.8 秒,再留 2 秒看全貌),
       然后才收成「只亮当前身份那一组」,身份也是这时候才开始轮换。
       倒计时走的是画面的时钟(标签页在后台时不走),只演一次(之后窗口变窄变宽重新挂载时不再演) */
    let intro = reduced || introDone.current ? 0 : 3.8;
    if (intro) grid.dataset.intro = '1'; else setReady(true);
    let raf = 0, last = performance.now(), seen = true, n = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now; n++;
      if (!seen || document.hidden) return;
      if (intro && (intro -= dt) <= 0) { intro = 0; introDone.current = true; delete grid.dataset.intro; setReady(true); }
      for (const s of S) {
        const c = s.ctx;
        if (s.until && now > s.until) { s.until = 0; c.over = false; delete s.cell.dataset.touch; }
        const lit = intro || c.over || s.tile.roles.includes(idxRef.current) ? 1 : 0;
        c.h += (lit - c.h) * (1 - Math.exp(-dt * (lit ? 5 : 3.5)));
        c.k += ((c.over ? 1 : 0) - c.k) * (1 - Math.exp(-dt * (c.over ? 10 : 4)));
        if (c.h < 0.01) c.h = 0; if (c.k < 0.002) c.k = 0;
        /* 鼠标的位置只在它还在格子里时跟;离开以后停在原地,由 k 淡出 —— 不然东西会先被拽回格子中心,再回自己的轨迹 */
        if (c.over) { const e = 1 - Math.exp(-dt * 12); c.p.x += (s.tx - c.p.x) * e; c.p.y += (s.ty - c.p.y) * e; }
        const rate = reduced ? 0 : Math.max(s.tile.idle || 0, c.h);
        const still = rate < 0.003 && c.k === 0 && !s.busy;
        if (still && !s.st.dirty) continue;
        s.tt += dt * rate;
        if (!s.st.dirty && !s.busy && c.h < 0.05 && c.k === 0 && n % 2) continue;      // 只是在「待机慢动」的,隔一帧画一次
        if (s.st.dirty) s.st.dirty--;
        try { s.busy = !!s.api?.frame?.(s.tt, dt); } catch (err) { console.warn('[tile]', s.tile.id, err); s.api = undefined; }
      }
    };
    raf = requestAnimationFrame(tick);

    const io = new IntersectionObserver(([en]) => { seen = en.isIntersecting; last = performance.now(); });
    io.observe(grid);
    const redraw = () => S.forEach((s) => { s.ctx.box.w = s.stage.clientWidth; s.ctx.box.h = s.stage.clientHeight; s.st.dirty = 3; });
    const ro = new ResizeObserver(redraw);
    ro.observe(grid);
    const retheme = () => { const c = colors(); S.forEach((s) => { s.ctx.dark = isDark(); s.ctx.ink = c.ink; s.ctx.ink2 = c.ink2; s.api?.theme?.(); s.st.dirty = 3; }); };
    const mo = new MutationObserver(retheme);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', retheme);

    return () => {
      delete grid.dataset.intro;
      cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); mo.disconnect(); mq.removeEventListener('change', retheme);
      offs.forEach((f) => f());
      S.forEach((s) => { try { s.api?.dispose?.(); } catch { /* 忽略 */ } s.stage.replaceChildren(); delete s.cell.dataset.touch; });
    };
  }, [narrow]);

  /* 顶栏固定在屏幕顶部;页面往下滚了才给它加模糊底 */
  const top = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = top.current;
    const hero = el?.parentElement?.querySelector('.hero');
    if (!el || !hero) return;
    const check = () => {
      el.toggleAttribute('data-past', hero.getBoundingClientRect().bottom < 64);
      el.toggleAttribute('data-scrolled', window.scrollY > 8);
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => { window.removeEventListener('scroll', check); window.removeEventListener('resize', check); };
  }, []);

  const n = ROLES.length;
  const count = tiles.length - 1;

  return (
    <div className="v6" data-hero="plain">
      <header className="v6-top" ref={top}>
        <a className="v6-mark" href="./v6.html">同容<i>Toren</i></a>
        <nav>
          <a href="mailto:chentongrong1@gmail.com">邮箱</a>
          <button aria-label="切换深色 / 浅色模式" className="v6-theme" onClick={toggleTheme} type="button">
            <svg aria-hidden="true" className="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7" /></svg>
            <svg aria-hidden="true" className="moon" viewBox="0 0 24 24"><path d="M20.4 13.6A8.4 8.4 0 1 1 10.4 3.6a6.6 6.6 0 0 0 10 10z" /></svg>
          </button>
        </nav>
      </header>

      <section className="hero lab">
        <div className="hero-copy">
          <p className="hero-who">我是同容，一名</p>

          <h1 className="hero-title">
            <button
              aria-label={`身份:${ROLES.join('、')}。点击切换`}
              className="role"
              onClick={() => setIdx((idx + 1) % n)}
              onBlur={() => setPaused(false)}
              onFocus={(e) => e.currentTarget.matches(':focus-visible') && setPaused(true)}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setPaused(true)}
              onPointerLeave={() => setPaused(false)}
              style={{ width: widths[idx] ? `${widths[idx]}px` : undefined }}
              type="button"
            >
              {ROLES.map((label, i) => {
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

        <div className="lab-board">
          <p className="lab-head"><span>试片<i>一格只试一种做法</i></span><span>{String(count).padStart(2, '0')} / ∞</span></p>
          <div aria-label={`${count} 片试片:${tiles.slice(0, -1).map((t) => t.medium).join('、')}`} className="lab-grid" ref={gridRef} role="img">
            {tiles.map((t, i) => (
              <div className={`tile${t.roles.includes(idx) ? ' on' : ''}`} data-id={t.id} key={t.id} style={{ '--o': (i * 5) % tiles.length } as CSSProperties}>
                <div className="tile-stage" />
                <p className="tile-cap"><span><b>{String(i + 1).padStart(2, '0')}</b>{t.medium}</span><span className="tile-tool">{t.tool}</span></p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
