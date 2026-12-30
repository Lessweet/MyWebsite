import { useEffect, useRef } from 'react';

/* 彩色图形 / 材质字那两张上的光标和尾巴(2026-12-26 用户:「字体 banner 的每一套都要光标和尾巴来体现 UI / UX / Motion 这些能力」)。
   线条那张的光标是真的在改字形(Foot.tsx);这两张的字是成品(图形、位图),没有锚点可改,所以换一种「在动手」的方式:
   每只光标走到一个字母上、按一下,这个字母就按这只光标的本事动一下 ——
   UI 把它摆正再歪回去 · UX 拖着它挪一下再放回 · Motion 让它弹一下 · 3D 让它鼓起来(蓬松地胀一圈再弹回) · Vibe Coding 让它闪两下。
   样子和线条那张是同一套(.fc / .fc-arrow / .fc-tag,见 foot.css),颜色也一一对应 */
const ARROW = 'M2.4 1.7 19.6 8.5c1 .4 1 1.1.1 1.6l-6.6 3.2-3.2 6.6c-.5.9-1.2.9-1.6-.1Z';
type Skill = { name: string; c: string; m?: boolean; kf: Keyframe[]; d: number };
const SKILLS: Skill[] = [
  { name: 'UI', c: '#0D99FF', m: true, d: 620, kf: [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-9deg)', offset: 0.35 }, { transform: 'rotate(3deg)', offset: 0.7 }, { transform: 'rotate(0deg)' }] },
  { name: 'UX', c: '#9747FF', m: true, d: 760, kf: [{ transform: 'translate(0, 0)' }, { transform: 'translate(7%, -9%)', offset: 0.4 }, { transform: 'translate(7%, -9%)', offset: 0.6 }, { transform: 'translate(0, 0)' }] },
  /* 2026-12-26 用户:字标的缩放动效「要 Q 弹可爱,而不是有点抖动的感觉」—— 原来 0.7 秒里来回四下、每段是匀速接起来的,幅度小、换向硬,看着像抖。
     现在像果冻:先压扁鼓出去一大下,再拉长,回弹一次比一次小;次数少、幅度大、时间长,每一段都是缓进缓出 */
  { name: 'Motion', c: '#F24E1E', m: true, d: 1050, kf: [{ easing: 'cubic-bezier(0.3, 0, 0.4, 1)', transform: 'scale(1, 1)' }, { easing: 'cubic-bezier(0.45, 0, 0.55, 1)', transform: 'scale(1.2, 0.82)', offset: 0.2 }, { easing: 'cubic-bezier(0.45, 0, 0.55, 1)', transform: 'scale(0.9, 1.13)', offset: 0.48 }, { easing: 'cubic-bezier(0.45, 0, 0.55, 1)', transform: 'scale(1.05, 0.96)', offset: 0.74 }, { transform: 'scale(1, 1)' }] },
  /* 2026-12-26 用户:「不要翻转,而是弹性蓬松膨胀的感觉」—— 原来是压扁再展开的假翻面;现在像充了口气:整个鼓大一圈,弹两下落回去 */
  { name: '3D', c: '#14AE5C', d: 1100, kf: [{ easing: 'cubic-bezier(0.3, 0, 0.4, 1)', transform: 'scale(1)' }, { easing: 'cubic-bezier(0.45, 0, 0.55, 1)', transform: 'scale(1.22)', offset: 0.26 }, { easing: 'cubic-bezier(0.45, 0, 0.55, 1)', transform: 'scale(0.94)', offset: 0.56 }, { easing: 'cubic-bezier(0.45, 0, 0.55, 1)', transform: 'scale(1.035)', offset: 0.8 }, { transform: 'scale(1)' }] },
  { name: 'Vibe Coding', c: '#F5A300', d: 520, kf: [{ opacity: 1 }, { opacity: 0.25, offset: 0.2 }, { opacity: 1, offset: 0.4 }, { opacity: 0.25, offset: 0.6 }, { opacity: 1 }] },
];
const ease = (v: number) => v * v * v * (10 - 15 * v + 6 * v * v);

/* targets:这张里五个字母各自的元素(选择器,在 .foot-logo 里找);on:这张滑进来了才开始动 */
/* look:光标和尾巴的材质跟着这一套字走(2026-12-26 用户:「每一个光标和文字尾巴的材质,需要跟它这套字体的材质一样…不可能也用平面矢量放在上面」)——
   puff:彩色图形那套的轻拟物(鼓起来的受光 + 底下一层厚度,用的是同一个 SVG 光照滤镜);
   mat:材质字那套,每只光标一种材质,取自那五个字母:充气(绿 / 粉 / 橙红 / 琥珀)、黏土。样式在 banner.css */
const MAT = ['balloon', 'balloon', 'balloon', 'clay', 'balloon'];      // Motion 原来是彩虹色带,用户:「配色不好,不要这么多颜色」→ 单色(橙红)充气
const MAT_C = ['#1E9A6C', '#F0699C', '#F24E1E', '#B596B4', '#F5A300'];
export default function SkillCursors({ targets, on, look }: { targets: string; on: boolean; look: 'puff' | 'mat' }) {
  const box = useRef<HTMLSpanElement>(null);
  const live = useRef(on);
  live.current = on;
  useEffect(() => {
    const el = box.current, host = el?.parentElement;
    if (!el || !host) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mq = matchMedia('(max-width: 700px)');
    const curs = [...el.children] as HTMLElement[];
    type St = { x: number; y: number; fx: number; fy: number; tx: number; ty: number; t: number; d: number; ph: 0 | 1 | 2; tg: Element | null; wait: number; bow: number; again: number; w: number; h: number; ox: number; oy: number };
    const st: St[] = curs.map(() => ({ x: 0, y: 0, fx: 0, fy: 0, tx: 0, ty: 0, t: 0, d: 1, ph: 2, tg: null, wait: 0, bow: 0, again: 0, w: 0, h: 0, ox: 0, oy: 0 }));
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    let placed = false, raf = 0, last = 0, seen = false;
    /* 落在字母的哪儿:四条边里挑一条(上 / 下 / 右 / 左下角),每只光标每次都不一样 —— 不排成一横排(2026-12-26 用户:「不要横排放,也要错开放」);
       和别的光标的高度离得太近就重挑,几只总是一高一低错开 */
    const spot = (t: Element, i: number) => {
      const h = host.getBoundingClientRect(), r = t.getBoundingClientRect();
      let best = [0, 0], gap = -1;
      for (let n = 0; n < 7; n++) {
        const e = Math.floor(rnd() * 4);
        const ax = e === 0 ? 0.25 + rnd() * 0.6 : e === 1 ? 0.2 + rnd() * 0.55 : e === 2 ? 0.86 + rnd() * 0.12 : 0.05 + rnd() * 0.25;
        const ay = e === 0 ? -0.04 + rnd() * 0.14 : e === 1 ? 0.88 + rnd() * 0.12 : e === 2 ? 0.2 + rnd() * 0.6 : 0.62 + rnd() * 0.3;
        const p = [r.left - h.left + r.width * ax, r.top - h.top + r.height * ay];
        const g = Math.min(...st.map((o, j) => (j === i ? 1e9 : Math.abs(o.ty - p[1]) + Math.abs(o.tx - p[0]) * 0.15)));
        if (g > gap) { gap = g; best = p; }
      }
      return best;
    };
    /* 按着的时候光标跟着手上的活儿走:UX 拖着字母挪、UI 跟着它转一小段弧、Motion 跟着弹,其余的轻轻点两下 */
    const work = (i: number, k: number, s: St): [number, number] => {
      const b = Math.sin(Math.PI * Math.min(1, Math.max(0, k)));
      if (i === 1) { const v = k < 0.4 ? ease(k / 0.4) : k > 0.6 ? 1 - ease((k - 0.6) / 0.4) : 1; return [s.w * 0.07 * v, -s.h * 0.09 * v]; }
      if (i === 0) return [-s.w * 0.05 * b, s.h * 0.04 * b];
      if (i === 2) return [0, -s.h * 0.07 * Math.sin(Math.PI * 2 * k) * (1 - k)];
      return [0, 2 * Math.sin(Math.PI * 4 * k) * (1 - k)];
    };
    const pick = (i: number) => {
      const all = [...host.querySelectorAll(targets)], busy = new Set(st.filter((o, j) => j !== i && o.ph !== 2).map((o) => o.tg));      // 只让开别人正在去 / 正在改的字母;歇着的不算(五只光标五个字母,全算的话谁都没地方去)
      const free = all.filter((t) => !busy.has(t) && t !== st[i].tg);
      return free.length ? free[Math.floor(rnd() * free.length)] : null;
    };
    /* 位置一挂上就按画面的五等分一高一低摆好,不等字母弹出来:这张滑进来时,光标和尾巴要和字母同一刻弹出来(弹出的样式在 banner.css),
       所以位置得先在;弹出来以后直接从这些位置开始干活 */
    const place = () => {
      const all = [...host.querySelectorAll(targets)], w = host.offsetWidth, h = host.offsetHeight;
      if (!all.length || !w) return;
      st.forEach((s, i) => {
        const k = (i * 2 + 1) % 5;
        s.tg = all[k % all.length]; s.ph = 2; s.ox = s.oy = 0; s.again = 0;
        s.x = s.tx = w * (0.14 + 0.18 * k); s.y = s.ty = h * [0.2, 0.78, 0.3, 0.86, 0.14][k]; s.wait = 1.3 + i * 0.3;
        curs[i].removeAttribute('data-down');
        curs[i].style.display = mq.matches && !SKILLS[i].m ? 'none' : '';
        curs[i].style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`;
      });
      placed = true;
    };
    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
      if (!placed) place();
      st.forEach((s, i) => {
        const c = curs[i];
        if (mq.matches && !SKILLS[i].m) { c.style.display = 'none'; s.tg = null; return; }
        c.style.display = '';
        const begin = (t: Element) => { const p = spot(t, i); s.tg = t; s.fx = s.x; s.fy = s.y; s.tx = p[0]; s.ty = p[1]; s.t = 0; s.d = Math.max(0.32, Math.min(1.0, 0.3 + Math.hypot(p[0] - s.x, p[1] - s.y) / 800)); s.bow = (rnd() < 0.5 ? -1 : 1) * (0.06 + rnd() * 0.08); s.ph = 0; };
        if (s.ph === 2) {                       // 歇着(很短;歇的时候手也不是死的,有一点点晃)
          s.wait -= dt;
          if (s.wait <= 0 && live.current && !still) {
            /* 「忙着干活」:一个字母上常常连着改两三下(换个地方再按),然后才换下一个字母 */
            const t = s.again > 0 && s.tg ? s.tg : pick(i);
            if (t) { if (t === s.tg) s.again--; else s.again = rnd() < 0.6 ? 1 + Math.floor(rnd() * 2) : 0; begin(t); }
            else s.wait = 0.3;
          }
        } else if (s.ph === 0) {                // 走过去:一条微微鼓起的弧
          s.t += dt / s.d;
          const v = ease(Math.min(1, s.t)), mx = s.tx - s.fx, my = s.ty - s.fy, b = Math.sin(v * Math.PI) * s.bow;
          s.x = s.fx + mx * v - my * b; s.y = s.fy + my * v + mx * b;
          if (s.t >= 1) {
            s.ph = 1; s.t = 0; c.setAttribute('data-down', '');
            const k = SKILLS[i], r = (s.tg as Element).getBoundingClientRect(); s.w = r.width; s.h = r.height;
            (s.tg as Element).animate(k.kf, { duration: k.d, delay: 90, easing: i === 2 || i === 3 ? 'linear' : 'cubic-bezier(0.3, 0, 0.2, 1)', composite: 'add' });
          }
        } else {                                // 按着干活,光标跟着动
          s.t += dt;
          const k = SKILLS[i], o = work(i, (s.t - 0.09) / (k.d / 1000), s);
          s.ox = o[0]; s.oy = o[1];
          if (s.t > 0.09 + k.d / 1000) { c.removeAttribute('data-down'); s.ox = s.oy = 0; s.ph = 2; s.wait = s.again > 0 ? 0.12 + rnd() * 0.25 : 0.25 + rnd() * 0.8; }
        }
        const wob = s.ph === 2 && !still ? [Math.sin(now / 430 + i * 1.7) * 1.6, Math.cos(now / 510 + i * 2.3) * 1.6] : [0, 0];
        c.style.transform = `translate(${(s.x + s.ox + wob[0]).toFixed(1)}px,${(s.y + s.oy + wob[1]).toFixed(1)}px)`;
      });
      kick();
    };
    const kick = () => { if (!raf && seen) raf = requestAnimationFrame(frame); };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = performance.now(); kick(); }, { threshold: 0.05 });
    io.observe(host);
    const again = () => { placed = false; place(); };
    place();
    window.addEventListener('resize', again);
    return () => { cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener('resize', again); };
  }, [targets]);
  return (
    <span aria-hidden="true" className={`sc ${look}`} data-on={on ? '' : undefined} ref={box}>
      {SKILLS.map((s, i) => (
        <span className="fc" key={s.name} data-m={look === 'mat' ? MAT[i] : undefined} style={{ ['--c' as string]: look === 'mat' ? MAT_C[i] : s.c, ['--i' as string]: i }}>
          <span className="fc-arrow"><svg viewBox="0 0 22 24"><path className="ex" d={ARROW} transform="translate(0 2.2)" /><path className="top" d={ARROW} /></svg></span>
          <span className="fc-tag"><b>{s.name}</b></span>
        </span>
      ))}
    </span>
  );
}
