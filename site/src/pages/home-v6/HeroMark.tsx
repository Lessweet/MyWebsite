import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { BOX, DISCS, PATH } from './mark/core';
import { LOOKS } from './mark/index';
import { clamp, inOut, lerp, outCubic, type Api, type Ctx, type Row } from './mark/runtime';

/* V6 首屏 ·「同一个形,不同的容」(2026-12-25 用户否了 12 格试片:像一堆罗列、像精选作品的缩略图、每格都太小太糙)。

   首屏只放一个大的主体 —— 站标。同一个轮廓、同一个位置,轮流换成不同的做法(矢量构造 / 实时材质 / 动效 / 排字 / 代码……),
   标题里的身份跟着换。形不变,变的是做它的手艺;「同容」两个字也是这个意思。
   - 做法在 mark/looks/ 里,一种一个文件;几何在 mark/core.ts(站标 = 20 个圆的并集);时钟、鼠标、深浅色在这里。
   - 换做法:一条竖缝从左扫到右,缝的两边是两种做法,拼在同一个轮廓上。
   - 开场:全部做法各占一条,同时出现在这一个形上,再收成第一种。
   - 不管是开场并排还是被缝擦出来,每一种做法这时都是完整、正面、不动的(第二轮评审:之前会露出搭到一半的样子,缝两边的轮廓对不上)。
     等它独占了舞台才「开演」(frame 的 t 从负数走到 0)。
   - 左上一列是这一种做法的说明(名字、工具、几行实时的数、一句怎么玩);手机上拆开放在形的上下。
   - 最后一个编号永远是「+」:下一种做法的位置。 */

const ROLES = ['UI 设计师', '动效设计师', '公众号作者', 'Vibe Coder'];
const N = LOOKS.length;
const CN = ['零', '一', '两', '三', '四', '五', '六', '七', '八', '九'];
const HOLD = 1.9, FOLD = 1.0;      // 开场:并排停多久、收拢多久(秒)
const SWAP = 0.95, SHOW = 0.7;     // 换:缝扫过去多久;新的一种在缝起步后多久开演

function toggleTheme() {
  const root = document.documentElement;
  const flip = () => {
    const sys = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    const next = (root.dataset.theme || sys) === 'dark' ? 'light' : 'dark';
    if (next === sys) { delete root.dataset.theme; try { localStorage.removeItem('v6-theme'); } catch { /* 忽略 */ } }
    else { root.dataset.theme = next; try { localStorage.setItem('v6-theme', next); } catch { /* 忽略 */ } }
  };
  /* 整页一起淡过去(之前首屏先变、下面慢 0.3 秒,会闪一下) */
  const d = document as Document & { startViewTransition?: (f: () => void) => unknown };
  if (d.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) d.startViewTransition(flip); else flip();
}
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches; };
function colors() {
  const cs = getComputedStyle(document.documentElement);
  const hex = cs.getPropertyValue('--bg').trim().replace('#', '');
  const n = parseInt(hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex, 16) || 0;
  return { ink: cs.getPropertyValue('--ink').trim(), ink2: cs.getPropertyValue('--ink-2').trim(), bg: [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255] as [number, number, number] };
}
/* 竖线 x(舞台坐标)落在形里面的最高、最低点 —— 缝只画在形里面 */
function chord(x: number): [number, number] | null {
  let a = 9, b = -9;
  for (const c of DISCS) { const dx = x - c.x; if (Math.abs(dx) < c.r) { const h = Math.sqrt(c.r * c.r - dx * dx); a = Math.min(a, c.y - h); b = Math.max(b, c.y + h); } }
  return a < b ? [a, b] : null;
}

const VB = `${BOX.x0 - 0.02} ${BOX.y0 - 0.02} ${BOX.x1 - BOX.x0 + 0.04} ${BOX.y1 - BOX.y0 + 0.04}`;
/** 站标本身(顶栏、页尾用) */
export function Mark({ className }: { className?: string }) {
  return <svg aria-hidden="true" className={className} viewBox={VB}><path d={PATH} /></svg>;
}
/* 索引里每种做法前面的小标:同一个形,用那种做法的样子画 */
function Mini({ id }: { id: string }) {
  const c = `mk-mini-${id}`;
  return (
    <svg aria-hidden="true" className={`mk-mini ${c}`} viewBox={VB}>
      <clipPath id={c}><path d={PATH} /></clipPath>
      {id === 'vector' && <path className="ln" d={PATH} />}
      {id === 'material' && <><linearGradient id={`${c}-g`} x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#3B6BFF" /><stop offset=".55" stopColor="#B04DFF" /><stop offset="1" stopColor="#FF6A2B" /></linearGradient><path d={PATH} fill={`url(#${c}-g)`} /></>}
      {id === 'motion' && <><path d={PATH} opacity=".28" transform="translate(-.16 -.1)" /><path d={PATH} transform="translate(.1 .06) scale(.86)" /></>}
      {id === 'type' && <g clipPath={`url(#${c})`}>{[-0.6, -0.36, -0.12, 0.12, 0.36, 0.6].map((y) => <path className="ln w" d={`M-1 ${y}H1`} key={y} />)}</g>}
      {id === 'code' && <g clipPath={`url(#${c})`}>{[-0.6, -0.3, 0, 0.3, 0.6].flatMap((y) => [-0.6, -0.3, 0, 0.3, 0.6].map((x) => <rect height=".2" key={`${x}${y}`} rx=".04" width=".2" x={x - 0.1} y={y - 0.1} />))}</g>}
    </svg>
  );
}

export default function HeroMark() {
  const [cur, setCur] = useState(0);
  const [prev, setPrev] = useState(-1);          // 上一个身份(往上翻出去的那个词)
  const [ready, setReady] = useState(false);
  const role = LOOKS[cur].role;
  const roleRef = useRef(role);
  const stageRef = useRef<HTMLDivElement>(null);
  const readRef = useRef<HTMLSpanElement>(null);
  const idxRef = useRef<HTMLDivElement>(null);
  const rowsRef = useRef<HTMLDListElement>(null);
  const titleRef = useRef<HTMLButtonElement>(null);
  const go = useRef<(i: number) => void>(() => {});
  const hold = useRef(false);                    // 鼠标 / 焦点停在索引上:先别自动换

  useEffect(() => { if (roleRef.current !== role) { setPrev(roleRef.current); roleRef.current = role; } }, [role]);
  useEffect(() => { const t = setTimeout(() => setReady(true), 80); return () => clearTimeout(t); }, []);

  /* 标题的字按「在这一行里的位置」错开:新词旧词共用一条从左到右的线,字宽不同也不会字压字 */
  useLayoutEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.offsetWidth || 1;
      el.querySelectorAll<HTMLElement>('.ch').forEach((ch) => ch.style.setProperty('--x', (ch.offsetLeft / w).toFixed(3)));
    };
    measure();
    document.fonts?.ready.then(measure).catch(() => {});
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const stage = stageRef.current, readEl = readRef.current, idxEl = idxRef.current, rowsEl = rowsRef.current;
    if (!stage || !readEl || !idxEl || !rowsEl) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const q = new URLSearchParams(location.search);
    const pin = LOOKS.findIndex((l) => l.id === q.get('look'));
    const seams = [...stage.querySelectorAll<HTMLElement>('.mk-seam')];
    const raw = { x: 0, y: 0, over: false, down: false };
    let c = colors(), act = Math.max(0, pin), shown = '', rowKey = '';
    /* 左边那几行说明:只在内容变了的时候动 DOM */
    const setRows = (r: Row[]) => {
      let key = '';
      for (const x of r) key += `${x[0]}\u0001${x[1]}\u0001${x[2] || ''}\u0002`;
      if (key === rowKey) return;
      rowKey = key;
      while (rowsEl.children.length < r.length) { const d = document.createElement('div'); d.append(document.createElement('dt'), document.createElement('dd')); rowsEl.appendChild(d); }
      while (rowsEl.children.length > r.length) rowsEl.lastElementChild!.remove();
      r.forEach((x, i) => {
        const d = rowsEl.children[i] as HTMLElement, a = d.firstElementChild!, b = d.lastElementChild!;
        if (a.textContent !== x[0]) a.textContent = x[0];
        if (b.textContent !== x[1]) b.textContent = x[1];
        if (d.className !== (x[2] || '')) d.className = x[2] || '';
      });
    };
    const S = LOOKS.map((look, i) => {
      const el = stage.querySelector<HTMLElement>(`.mk-layer[data-i="${i}"]`)!;
      const ctx: Ctx = {
        el, size: stage.clientWidth, dpr: Math.min(window.devicePixelRatio || 1, 2), p: { x: 0, y: 0 }, over: false, k: 0, down: false,
        dark: isDark(), ink: c.ink, ink2: c.ink2, bg: c.bg, reduced,
        read(s) { if (i === act && s !== shown) { shown = s; readEl.textContent = s; } },
        rows(r) { if (i === act) setRows(r); },
      };
      return { look, el, ctx, api: null as Api | null, l: 0, r: 0, cut: 0, t0: 0, clip: '?' };
    });
    const need = (i: number) => {
      const s = S[i];
      if (!s.api) { try { s.api = s.look.mount(s.ctx); } catch (e) { console.warn('[mark]', s.look.id, e); s.api = { frame() {} }; } }
      return s.api!;
    };
    /* at:它什么时候开演(在那之前 frame 拿到的 t 是负的) */
    const enter = (i: number, at: number) => { const a = need(i); S[i].t0 = at; a.enter?.(); };

    /* —— 场面:开场(几条并排)/ 停着(一种铺满)/ 换(一条缝扫过去)—— */
    const ML = 0.5 + BOX.x0 / 2 - 0.02, MR = 0.5 + BOX.x1 / 2 + 0.02;
    let mode: 'intro' | 'rest' | 'swap' = reduced || pin >= 0 || N < 2 ? 'rest' : 'intro';
    let from = act, m0 = 0, held = 0, clock = 0, seen = true, last = performance.now(), raf = 0;
    if (mode === 'intro') S.forEach((_, i) => enter(i, HOLD + FOLD)); else enter(act, 0);
    setCur(act);
    stage.dataset.look = LOOKS[act].id;
    go.current = (i) => {
      if (i === act && mode !== 'intro') return;
      if (mode === 'intro') { mode = 'rest'; if (i === act) { S[act].t0 = clock; return; } }
      from = act; act = i; mode = 'swap'; m0 = clock; held = 0; shown = '';
      S[from].api?.exit?.();
      enter(i, clock + SHOW); setCur(i);
      stage.dataset.look = LOOKS[i].id;
    };
    let wasIntro = false;

    const tick = (ts: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.max(0, Math.min(0.05, (ts - last) / 1000));
      last = ts;
      if (!seen || document.hidden) return;
      clock += dt;
      const now = clock;
      S.forEach((s) => { s.l = s.r = 0; s.cut = 0; });
      if (mode === 'intro') {
        const t = now - m0, e = inOut((t - HOLD) / FOLD);
        const edge = (k: number) => (k <= 0 ? 0 : k >= N ? 1.001 : lerp(ML + ((MR - ML) * k) / N, 1.001, e));
        for (let k = 0; k < N; k++) { const s = S[(act + k) % N]; s.l = edge(k); s.r = edge(k + 1); s.cut = 1 - outCubic((t - 0.12 - k * 0.14) / 0.7); }
        if (t > HOLD + FOLD) mode = 'rest';
      } else if (mode === 'swap') {
        const u = clamp((now - m0) / SWAP), x = lerp(ML, MR, inOut(u));
        S[act].l = 0; S[act].r = x; S[from].l = x; S[from].r = 1.001;
        if (u >= 1) mode = 'rest';
      }
      if (mode === 'rest') { S.forEach((s) => { s.l = s.r = 0; }); S[act].r = 1.001; }
      if ((mode === 'intro') !== wasIntro) { wasIntro = mode === 'intro'; idxEl.toggleAttribute('data-intro', wasIntro); }

      /* 鼠标 / 手指:只有当前这一种做法收得到 */
      let si = 0;
      S.forEach((s, i) => {
        const vis = s.r - s.l > 0.002 && s.cut < 0.999;
        const clip = !vis ? 'x' : s.l <= 0 && s.r >= 1 && s.cut <= 0 ? '' : `inset(0 ${((1 - Math.min(1, s.r)) * 100).toFixed(2)}% ${(s.cut * 100).toFixed(2)}% ${(s.l * 100).toFixed(2)}%)`;
        if (clip !== s.clip) { s.clip = clip; s.el.style.visibility = vis ? 'visible' : 'hidden'; s.el.style.clipPath = clip === 'x' ? '' : clip; }
        const x = s.ctx;
        const mine = i === act;
        const tx = raw.x, ty = raw.y, over = mine && raw.over;
        x.over = over; x.down = mine && raw.down;
        x.k += ((over ? 1 : 0) - x.k) * Math.min(1, dt * (over ? 7 : 4));
        if (x.k < 0.002) x.k = 0;
        if (over) { const f = x.k < 0.12 ? 1 : Math.min(1, dt * 11); x.p.x += (tx - x.p.x) * f; x.p.y += (ty - x.p.y) * f; }
        if (vis) { try { need(i).frame(now - s.t0, dt, now); } catch (e) { console.warn('[mark]', s.look.id, e); s.api = { frame() {} }; } }
        /* 这一条左边的缝 */
        if (vis && s.l > 0.002 && s.l < 0.999 && si < seams.length) {
          const ch = chord(s.l * 2 - 1), el = seams[si++];
          if (ch) { const cutY = 1 - s.cut; el.style.cssText = `opacity:1;left:${(s.l * 100).toFixed(2)}%;top:${((ch[0] + 1) * 50).toFixed(2)}%;height:${(Math.max(0, Math.min((ch[1] + 1) / 2, cutY) - (ch[0] + 1) / 2) * 100).toFixed(2)}%`; } else { el.style.opacity = '0'; si--; }
        }
      });
      for (; si < seams.length; si++) if (seams[si].style.opacity !== '0') seams[si].style.opacity = '0';

      /* 自己往下换 */
      if (mode === 'rest' && N > 1 && !reduced && pin < 0) {
        if (!raw.over && !hold.current) held += dt;
        const len = LOOKS[act].hold ?? 6;
        idxEl.style.setProperty('--pg', Math.min(1, held / len).toFixed(4));
        if (held >= len) go.current((act + 1) % N);
      } else if (mode !== 'rest') idxEl.style.setProperty('--pg', '0');
    };
    raf = requestAnimationFrame(tick);
    /* 开发时用:面板在后台时浏览器不给动画帧,从控制台手动往前走(__mk.step(秒)) */
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__mk = { step: (sec = 1 / 60, n = 1) => { for (let i = 0; i < n; i++) { cancelAnimationFrame(raf); const t = performance.now(); last = t - sec * 1000; tick(t); } return { mode, act, clock }; }, go: (i: number) => go.current(i), raw };

    const pos = (e: PointerEvent) => { const r = stage.getBoundingClientRect(); raw.x = ((e.clientX - r.left) / r.width) * 2 - 1; raw.y = ((e.clientY - r.top) / r.height) * 2 - 1; };
    const onMove = (e: PointerEvent) => { if (e.pointerType === 'mouse' || raw.down) { pos(e); raw.over = true; } };
    const onDown = (e: PointerEvent) => { pos(e); raw.down = true; raw.over = true; };
    const onUp = (e: PointerEvent) => { raw.down = false; if (e.pointerType !== 'mouse') raw.over = false; };
    const onLeave = () => { raw.over = false; raw.down = false; };
    const onClick = () => { if (mode === 'rest') S[act].api?.click?.(); };
    stage.addEventListener('pointermove', onMove); stage.addEventListener('pointerdown', onDown); stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointerleave', onLeave); stage.addEventListener('pointercancel', onLeave); stage.addEventListener('click', onClick);

    const io = new IntersectionObserver(([en]) => { seen = en.isIntersecting; last = performance.now(); });
    io.observe(stage);
    const ro = new ResizeObserver(() => S.forEach((s) => { s.ctx.size = stage.clientWidth; s.api?.resize?.(); }));
    ro.observe(stage);
    const retheme = () => { c = colors(); S.forEach((s) => { s.ctx.dark = isDark(); s.ctx.ink = c.ink; s.ctx.ink2 = c.ink2; s.ctx.bg = c.bg; s.api?.theme?.(); }); };
    const mo = new MutationObserver(retheme);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', retheme);
    return () => {
      cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); mo.disconnect(); mq.removeEventListener('change', retheme);
      stage.removeEventListener('pointermove', onMove); stage.removeEventListener('pointerdown', onDown); stage.removeEventListener('pointerup', onUp);
      stage.removeEventListener('pointerleave', onLeave); stage.removeEventListener('pointercancel', onLeave); stage.removeEventListener('click', onClick);
      S.forEach((s) => { try { s.api?.dispose?.(); } catch { /* 忽略 */ } s.el.replaceChildren(); s.el.style.clipPath = ''; s.el.className = 'mk-layer'; });
      rowsEl.replaceChildren(); idxEl.removeAttribute('data-intro');
      go.current = () => {};
    };
  }, []);

  /* 顶栏固定在屏幕顶部;页面往下滚了才有模糊底 */
  const top = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = top.current;
    const hero = el?.parentElement?.querySelector('.hero');
    if (!el || !hero) return;
    const check = () => {
      el.toggleAttribute('data-past', hero.getBoundingClientRect().bottom < 64);
      el.toggleAttribute('data-scrolled', window.scrollY > 8);
      el.style.setProperty('--bar', Math.min(1, window.scrollY / 64).toFixed(3));
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => { window.removeEventListener('scroll', check); window.removeEventListener('resize', check); };
  }, []);

  const look = LOOKS[cur];
  const pause = { onBlur: () => { hold.current = false; }, onFocus: () => { hold.current = true; }, onPointerEnter: () => { hold.current = true; }, onPointerLeave: () => { hold.current = false; } };

  return (
    <div className="v6" data-hero="plain" id="top">
      <header className="v6-top bar2" ref={top}>
        <a aria-label="同容 Toren,回到顶部" className="v6-mark" href="#top"><Mark className="v6-logo" />同容<i>Toren</i></a>
        <nav>
          <a href="#work-1">作品</a>
          <a href="#about">关于</a>
          <a href="mailto:chentongrong1@gmail.com">联系</a>
          <button aria-label="切换深色 / 浅色模式" className="v6-theme" onClick={toggleTheme} type="button">
            <svg aria-hidden="true" className="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7" /></svg>
            <svg aria-hidden="true" className="moon" viewBox="0 0 24 24"><path d="M20.4 13.6A8.4 8.4 0 1 1 10.4 3.6a6.6 6.6 0 0 0 10 10z" /></svg>
          </button>
        </nav>
      </header>

      <section className="hero mk">
        <div className="mk-spec">
          <p className="mk-spec-h">同一个形，{CN[N] ?? N}种做法</p>
          <p className="mk-cap">
            <span className="mk-cap-n" key={cur}><b>{String(cur + 1).padStart(2, '0')}</b><span>{look.name}</span><i>{look.tool}</i></span>
            <em aria-hidden="true" ref={readRef} />
          </p>
          <dl aria-hidden="true" className="mk-rows" ref={rowsRef} />
        </div>

        <div className="mk-copy">
          <p className="hero-who">我是同容，一名</p>
          <h1 className="hero-title">
            <button
              aria-label={`${ROLES[role]}。我的几个身份:${ROLES.join('、')}`}
              className="role"
              onClick={() => { const i = LOOKS.findIndex((l, k) => l.role === (role + 1) % ROLES.length && k !== cur); go.current(i < 0 ? (cur + 1) % N : i); }}
              ref={titleRef}
              type="button"
              {...pause}
            >
              {ROLES.map((label, i) => (
                <span aria-hidden="true" className={`role-word ${!ready ? 'wait' : i === role ? 'cur' : i === prev ? 'out' : 'wait'}`} data-lead={/^[A-Za-z]/.test(label) ? label[0] : 'cjk'} key={label}>
                  {[...label].map((ch, k) => <span className="ch" key={k}>{ch}</span>)}
                </span>
              ))}
            </button>
          </h1>
          <p className="hero-slogan"><span>研究内容怎么被创作、</span><span>被呈现、</span><span>被看见。</span></p>
        </div>

        <div className="mk-stage" ref={stageRef}>
          {LOOKS.map((l, i) => <div className="mk-layer" data-i={i} data-id={l.id} key={l.id} />)}
          {LOOKS.map((l) => <i className="mk-seam" key={l.id} />)}
        </div>

        <div className="mk-row">
          <a className="hero-cta" href="#work-1">
            查看作品
            <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M8 3v9.5M3.8 8.6 8 12.8l4.2-4.2" /></svg>
          </a>
          <span aria-hidden="true" className="mk-row-h">同一个形，{CN[N] ?? N}种做法</span>
          <div aria-label="同一个形的几种做法" className="mk-index" ref={idxRef} role="group" {...pause}>
            {LOOKS.map((l, i) => (
              <button aria-pressed={i === cur} className={i === cur ? 'on' : ''} key={l.id} onClick={() => go.current(i)} style={{ '--i': i } as CSSProperties} type="button">
                <Mini id={l.id} /><b>{String(i + 1).padStart(2, '0')}</b><span>{l.name}</span>
              </button>
            ))}
            {/* 下一种做法的位置:还空着。点它去页尾(「下一个,还在做」) */}
            <a aria-label="下一种做法还在做。去页尾看怎么联系我" className="mk-next" href="#contact"><b>{String(N + 1).padStart(2, '0')}</b><span>+</span></a>
          </div>
        </div>
      </section>
    </div>
  );
}
