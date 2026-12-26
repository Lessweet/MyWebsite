/* 底上的网点:首屏和页尾共用(2026-12-26 用户:页尾波点的尺寸、间距、效果要和顶部头图保持一样,鼠标移上去也要有反馈)。
   等距排开,每个点的大小跟着一片平滑起伏的「地形」变;电脑上鼠标所在的那一片会稍微变大变亮,跟着鼠标走;触屏没有这一层。
   cv:画布;hero:它所在的那一块(取字色、听鼠标);isSoft:素底(点要淡很多)还是彩底 */
export function mountDots(cv: HTMLCanvasElement, hero: HTMLElement, isSoft: () => boolean, lift = 0) {   // lift:整体提亮多少(页尾那块又矮又黑,照首屏的亮度几乎看不见点)
  const m = { x: 0, y: 0, tx: 0, ty: 0, a: 0, ta: 0 };   // 光斑位置 / 目标位置 / 强度 / 目标强度
  const draw = () => {
    const w = cv.clientWidth, h = cv.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.fillStyle = getComputedStyle(hero).color;   // 跟着底色和深浅色走
    const soft = isSoft();   // 素底上网点要淡很多
    /* 间隔和点的大小跟着屏幕宽度连续变(2026-12-26 用户:波点太稀疏 → 先一律收密到 14 / 手机 12;用户:「不对,你需要根据屏幕的宽度去调配,有的要大一点,有的要密一点」):
       窄屏密一点、点小一点,宽屏格子大一点、点也大一点 —— 390 宽 ≈ 11 一格,768 ≈ 12.6,1440 ≈ 16,1920 及以上封顶 18。原来是固定两档(20 / 手机 16) */
    const gap = Math.max(11, Math.min(18, 9 + w / 205));
    const rk = gap / 14;      // 点的大小跟着格子等比
    /* 手机上(2026-12-23 用户:深色下网点太弱,只有左下角看得清):
       地形的起伏是按电脑宽度调的,一个起伏有上千像素宽,手机屏只有三四百,只落在一段坡上 → 把地形缩到 0.4 倍,一屏里也有几处起伏;
       深色素底上再整体提亮一档,最小的点也大一点 */
    const narrow = w < 720;
    const tk = (narrow ? 2.5 : 1) * (lift ? 1.7 : 1);   // 页尾矮,地形的起伏缩密一点,不然一整条都落在同一片里
    const ink = (g.fillStyle as string).match(/^#(..)/);   // canvas 把颜色规整成 #rrggbb
    const dark = soft && !!ink && parseInt(ink[1], 16) > 128;   // 字是浅色 = 深色模式
    const boost = narrow && dark;
    const ox = ((w % gap) + gap) / 2, oy = ((h % gap) + gap) / 2;
    const R = 170;   // 鼠标那一片的半径(2026-12-23 用户:范围更大一些,150 → 300;2026-12-26 用户:「波点 hover 响应区域太大了」→ 170)
    for (let y = oy; y < h; y += gap) {
      for (let x = ox; x < w; x += gap) {
        /* 几道不同方向、不同波长的正弦叠起来当地形,范围 0 ~ 1 */
        const tx = x * tk, ty = y * tk;
        const v = (Math.sin(tx * 0.0061 + ty * 0.0023 + 1.3) + Math.sin(tx * -0.0034 + ty * 0.0071 + 4.1) + Math.sin((tx + ty) * 0.0117 + 2.2) * 0.6 + 2.6) / 5.2;
        /* 手机上最大的点原来有 6px 粗(格子才 16),2026-12-25 用户:小屏上波点太大 → 最大收到 3.8px;因为点小了,深色素底上的亮度再补一点 */
        /* 2026-12-26 用户:顶部的波点「圆圆的特别大」→ 电脑上最大的点从 6.9 粗收到 3.9(和手机那档差不多) */
        let r = (narrow ? 0.5 : 0.5 * rk) + Math.pow(v, 2.2) * (narrow ? 1.1 : 1.3) * rk;      // 间隔收密后最大的点跟着小一点(电脑 3.9 → 3.3 粗),不然连成一片
        /* 宽屏深色素底(2026-12-26 用户:「屏幕宽的时候不能显得很空」):原来最淡 0.05,黑底上大片地方几乎看不见点,一宽就显得空 →
           最淡提到 0.1、最小的点粗一点,整片都看得出有网点,起伏还在 */
        let al = soft ? (boost ? 0.14 + v * 0.27 : dark ? 0.1 + v * 0.22 : 0.05 + v * 0.13) : 0.16 + v * 0.3;
        /* 页尾(lift > 0)。2026-12-26 用户:页尾的点要像头部那样不是全部铺满 —— 有些地方有、有些地方没有,鼠标过来那一片再亮一点。
           之前是整片一起提亮,结果铺得很匀。现在:地形高的地方才有点(低处直接淡到没有),亮度只加在有点的地方 */
        if (lift) { const th = narrow ? 0.42 : 0.3; const k = Math.max(0, (v - th) / (1 - th)); /* 宽屏上有点的范围放大一些,不然一宽就空 */ al = Math.pow(k, 1.4) * (0.1 + lift * 3); r = (0.45 + k * 1.05) * rk; }
        if (m.a > 0.01) {
          const dx = x - m.x, dy = y - m.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < R * R * 4) {
            const f = Math.exp(-d2 / (R * R * 0.5)) * m.a;
            r += f * 0.9; al = Math.min(1, al + f * (soft ? 0.16 : 0.3));   /* 鼠标那一片只是稍微大一点、深一点(2026-12-23 用户:原来又黑又粗) */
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
  const wrap = hero.closest('.v6') ?? document.querySelector('.v6');   // 页尾不在 .v6 里面,也要跟着首屏底色的开关重画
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
  hero.addEventListener('pointermove', onMove);
  hero.addEventListener('pointerleave', onLeave);
  return () => { ro.disconnect(); mo.disconnect(); mq.removeEventListener('change', draw); cancelAnimationFrame(raf); hero.removeEventListener('pointermove', onMove); hero.removeEventListener('pointerleave', onLeave); };
}
