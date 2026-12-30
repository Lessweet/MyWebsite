import { useEffect, useRef, useState } from 'react';
import Foot from './Foot';
import FootBanner from './FootBanner';
import FootMaterial from './FootMaterial';

/* 页尾是一个横滑的 banner,两张:线条 + 光标那张、彩色图形那张(2026-12-26 用户:两版用横排的方式出现 / 换回那两版横滑 banner 切换)。
   - 可以手滑(横向滚动 + 吸附);右下角两条小横线是指示,点了跳过去
   - 在视野里时每 7 秒自己换一张;手动滑过 / 点过之后,这一轮重新计时
   - 版权行(用户:要不要加「© Figma 2026」这种,官网标配)垫在左下角,不跟着滑 */
const EVERY = 6000;      // 2026-12-26 用户:先说「切换的速度太快了」(7 → 12 秒),后来定「6 秒」,并且指示器上要走进度
const N = 3;      // 线条 / 彩色图形 / 材质字

/* hero:同一个横滑 banner 放到首屏当头图的对比版(?hero=type,2026-12-26 用户:「这两个版本我很纠结,直接做出来给我看看」)——
   字标放满内容栏、没有版权行;这时页尾只剩一行版权(main.tsx) */
export default function FootPair({ hero = false }: { hero?: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const ind = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [live, setLive] = useState(false);
  const [live2, setLive2] = useState(false);      // 材质那张同理      // 图形那张滑进来快一半了 → 五块嘭地弹出来;完全滑出去才收回
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let seen = false, last = performance.now();
    let shown = false, shown2 = false;      // 图形那张露过面;等它完全滑出去(回到第一张停住)就换下一套图形
    const onScroll = () => {
      const x = el.scrollLeft / Math.max(1, el.clientWidth);
      setAt(Math.round(x));
      /* 顺序(2026-12-26 用户:材质版「放在第一个」):材质 0 / 线条 1 / 图形 2。材质那张在第一位,要等页尾进了视野才弹出来 */
      if (x > 1.45) { if (!shown) setLive(true); shown = true; } else if (shown && x < 1.01) { shown = false; setLive(false); }
      if (x < 0.55 && seen) { if (!shown2) setLive2(true); shown2 = true; } else if (shown2 && x > 0.99) { shown2 = false; setLive2(false); }
    };
    const touch = () => { last = performance.now(); };
    el.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('pointerdown', touch); el.addEventListener('wheel', touch, { passive: true });
    /* 鼠标拖(2026-12-26 用户:「底部 banner 支持左右滑动吧」):手指和触控板本来就能横滑;鼠标没有横向滚动,所以按住往左右拖也能换。
       拖的时候先关掉吸附跟着手走,松手按拖的方向和距离落到某一张;拖过了就吞掉这次点击(整张是个回顶部的链接) */
    let drag: { x: number; from: number; moved: boolean } | null = null, swallow = false;
    const down = (e: PointerEvent) => { if (e.pointerType === 'mouse' && e.button === 0) drag = { x: e.clientX, from: el.scrollLeft, moved: false }; };
    const moveDrag = (e: PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 6) { drag.moved = true; el.style.scrollSnapType = 'none'; el.style.cursor = 'grabbing'; el.style.userSelect = 'none'; }
      if (drag.moved) { el.scrollLeft = drag.from - dx; last = performance.now(); }
    };
    const up = (e: PointerEvent) => {
      if (!drag) return;
      const d = drag; drag = null;
      if (!d.moved) return;
      swallow = true; window.setTimeout(() => { swallow = false; }, 0);
      const w = Math.max(1, el.clientWidth), dx = e.clientX - d.x, i0 = Math.round(d.from / w);
      const to = Math.max(0, Math.min(N - 1, Math.abs(dx) > w * 0.12 ? i0 + (dx < 0 ? 1 : -1) : i0));
      el.style.cursor = ''; el.style.userSelect = '';
      el.scrollTo({ left: to * w, behavior: 'smooth' });
      window.setTimeout(() => { el.style.scrollSnapType = ''; }, 600);
    };
    const click = (e: MouseEvent) => { if (swallow) { e.preventDefault(); e.stopPropagation(); } };
    const noDrag = (e: Event) => e.preventDefault();
    el.addEventListener('pointerdown', down); window.addEventListener('pointermove', moveDrag); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    el.addEventListener('click', click, true); el.addEventListener('dragstart', noDrag);
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = performance.now(); onScroll(); }, { threshold: 0.4 });
    io.observe(el);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setInterval(() => {
      /* 当前那枚胶囊里走进度(--p:0 → 1),走满就换下一张;不在视野里、标签页在后台时停在 0 重新计 */
      if (still || !seen || document.hidden) { last = performance.now(); ind.current?.style.setProperty('--p', '0'); return; }
      const p = (performance.now() - last) / EVERY;
      ind.current?.style.setProperty('--p', Math.min(1, p).toFixed(3));
      if (p < 1) return;
      last = performance.now();
      const next = (Math.round(el.scrollLeft / Math.max(1, el.clientWidth)) + 1) % N;
      el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' });
    }, 80);
    return () => { clearInterval(timer); io.disconnect(); el.removeEventListener('scroll', onScroll); el.removeEventListener('pointerdown', touch); el.removeEventListener('wheel', touch); 
      el.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', moveDrag); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      el.removeEventListener('click', click, true); el.removeEventListener('dragstart', noDrag);
    };
  }, []);
  const go = (i: number) => { const el = track.current; if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' }); };
  return (
    <div className={hero ? 'foot-pair as-hero' : 'foot-pair'} id={hero ? undefined : 'contact'}>
      <div className="foot-track" ref={track}><FootMaterial live={live2} /><Foot /><FootBanner live={live} /></div>
      <div className="foot-bar">
        {hero ? <span /> : <p className="foot-copy">© Toren 2026</p>}
        <div className="foot-ind" ref={ind}>
          {['材质版', '线条版', '图形版'].map((t, i) => (
            <button aria-current={at === i ? 'true' : undefined} aria-label={`页尾第 ${i + 1} 张:${t}`} key={t} onClick={() => go(i)} type="button" />
          ))}
        </div>
      </div>
    </div>
  );
}
