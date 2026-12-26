import { BOX, CUSPS, DISCS, LOOPS, PATH, U } from '../core';
import { outCubic, smooth, svg, type Look } from '../runtime';

/* Vector:这个形是怎么画出来的 —— 20 个圆,取并集。
   没开演时:只有轮廓和它的 18 个锚点(一张干净的矢量稿)。
   开演:先连出骨架(外圈 12 个圆心、内圈 6 个圆心各连成一圈)→ 构造圆一个一个画出来(外圈实线、内圈虚线、补缝的最淡)→ 标上尺寸。
   鼠标:离哪个圆最近,哪个圆就亮,连同它在轮廓上占的那一段弧、半径。没人碰时自己沿着外圈轮流亮。
   点一下:只看线 / 填实。
   标注里的数用设计单位(站标高 1000),不是屏幕像素 —— 窗口多大都是同一个数。 */

const RING = ['外圈', '内圈', '补缝'];
const un = (v: number) => Math.round(v * U);
export const vector: Look = {
  id: 'vector', name: 'Vector', tool: 'Figma · 构造', role: 0, hold: 8,
  mount(ctx) {
    const root = svg('svg', { viewBox: '-1 -1 2 2', class: 'mk-vec' }, ctx.el);
    /* 骨架:两圈圆心 */
    const poly = (a: number, b: number) => 'M' + DISCS.slice(a, b).map((c) => `${c.x} ${c.y}`).join('L') + 'Z';
    const perim = (a: number, b: number) => { let l = 0; for (let i = a; i < b; i++) { const p = DISCS[i], q = DISCS[i + 1 < b ? i + 1 : a]; l += Math.hypot(q.x - p.x, q.y - p.y); } return l; };
    const sk = ([[0, 12], [12, 18]] as const).map(([a, b]) => ({ el: svg('path', { d: poly(a, b), class: 's', style: 'opacity:0' }, root), len: perim(a, b) }));
    const gC = svg('g', { class: 'c' }, root);
    const fill = svg('path', { d: PATH, class: 'f', style: 'opacity:.055' }, root);
    PATH.split('Z').filter(Boolean).forEach((d) => svg('path', { d: `${d}Z`, class: 'o' }, root));
    const hot = svg('path', { class: 'h' }, root);
    const gA = svg('g', { class: 'a' }, root);
    const gD = svg('g', { class: 'd', style: 'opacity:0' }, root);
    const circles = DISCS.map((c) => {
      const el = svg('circle', { cx: c.x, cy: c.y, r: c.r, class: `r${c.ring}`, style: 'opacity:0' }, gC);
      const dot = svg('path', { d: `M${c.x - 0.012} ${c.y}h.024M${c.x} ${c.y - 0.012}v.024`, class: 'x', style: 'opacity:0' }, gC);
      return { el, dot, c };
    });
    const anchors = CUSPS.map((q) => svg('rect', { x: q.p[0], y: q.p[1], width: 0, height: 0 }, gA));
    /* 尺寸线:下面是宽,右边是高 */
    const low = BOX.y1 + 0.07, right = BOX.x1 + 0.07, tk = 0.016;
    svg('path', { d: `M${BOX.x0} ${low}H${BOX.x1}M${BOX.x0} ${low - tk}v${tk * 2}M${BOX.x1} ${low - tk}v${tk * 2}M${right} ${BOX.y0}V${BOX.y1}M${right - tk} ${BOX.y0}h${tk * 2}M${right - tk} ${BOX.y1}h${tk * 2}` }, gD);
    const tW = svg('text', { x: (BOX.x0 + BOX.x1) / 2, y: low + 0.028, 'text-anchor': 'middle', 'dominant-baseline': 'hanging' }, gD);
    const tH = svg('text', { x: right + 0.028, y: 0, 'dominant-baseline': 'middle' }, gD);
    tW.textContent = String(un(BOX.x1 - BOX.x0)); tH.textContent = String(un(BOX.y1 - BOX.y0));
    /* 被选中的那个圆的半径线和读数 */
    const rl = svg('path', { class: 'rl' }, root), rt = svg('text', { class: 'rt', 'text-anchor': 'middle', 'dominant-baseline': 'middle' }, root);
    const coarse = !window.matchMedia('(hover: hover)').matches;
    let solid = false, sel = -1, selT = 0, lastPx = 0, gone = false, ex = 1;
    const arcOf = (i: number) => LOOPS.flatMap((l) => l.filter((a) => a.disc === i)).map((a) => { const c = DISCS[i]; return `M${a.p0[0]} ${a.p0[1]}A${c.r} ${c.r} 0 ${a.a1 - a.a0 > Math.PI ? 1 : 0} 1 ${a.p1[0]} ${a.p1[1]}`; }).join('');
    return {
      enter() { sel = -1; gone = false; ex = 1; },
      /* 要被换走:构造线、尺寸先收掉,只留轮廓(不然尺寸线会被那条缝一刀切断) */
      exit() { gone = true; },
      click() { solid = !solid; },
      frame(t, dt, now) {
        const T = ctx.reduced ? 9 : t, px = 2 / ctx.size;
        ex = Math.max(0, Math.min(1, ex + (gone ? -dt / 0.22 : dt / 0.22)));
        gC.style.opacity = String(ex); sk.forEach((p) => { p.el.style.opacity = '0'; });
        if (px !== lastPx) {
          lastPx = px; root.style.setProperty('--px', String(px));
          const s = 7 * px;
          anchors.forEach((a, k) => { const q = CUSPS[k].p; a.setAttribute('x', String(q[0] - s / 2)); a.setAttribute('y', String(q[1] - s / 2)); a.setAttribute('width', String(s)); a.setAttribute('height', String(s)); });
        }
        /* 1. 骨架 0 ~ 0.8s */
        sk.forEach((p, k) => { const e = outCubic((T - k * 0.25) / 0.7); p.el.style.opacity = String(e > 0 ? ex : 0); p.el.style.strokeDasharray = e >= 1 ? '' : `${e * p.len} ${p.len}`; p.el.classList.toggle('done', e >= 1); });
        /* 2. 构造圆 0.25 ~ 1.6s:沿着骨架一个一个画出来 */
        circles.forEach((q, k) => {
          const e = outCubic((T - 0.25 - k * 0.05) / 0.6);
          const len = Math.PI * 2 * q.c.r;
          q.el.style.opacity = e > 0 ? '1' : '0';
          q.el.style.strokeDasharray = e >= 1 ? '' : `${e * len} ${len}`;
          q.el.classList.toggle('done', e >= 1);
          q.dot.style.opacity = String(smooth(0.4, 1, e));
          q.el.classList.toggle('on', k === sel);
        });
        /* 3. 尺寸 */
        gD.style.opacity = String(smooth(1.4, 1.9, T) * ex);
        /* 没开演(开场并排的那一条):填色实一点,不然这一条在五条里几乎是黑的 */
        fill.style.opacity = solid ? '1' : T < 0 ? '.15' : '.055';
        root.classList.toggle('solid', solid);
        /* 选中:鼠标离哪个圆的边最近;没人碰就沿外圈轮流 */
        let want = -1;
        if (T > 1.7 && !gone) {
          if (ctx.over) { let bd = 9; DISCS.forEach((c, i) => { const d = Math.abs(Math.hypot(ctx.p.x - c.x, ctx.p.y - c.y) - c.r) + (c.ring ? 0.02 : 0); if (d < bd) { bd = d; want = i; } }); }
          else if (!ctx.reduced) want = Math.floor(((T - 1.7) * 1.1) % 12);
          else want = 3;
        }
        if (want !== sel) { sel = want; selT = now; hot.setAttribute('d', sel < 0 ? '' : arcOf(sel)); }
        let line = '—';
        if (sel >= 0) {
          const c = DISCS[sel], e = outCubic((now - selT) / 0.35);
          const ang = ctx.over ? Math.atan2(ctx.p.y - c.y, ctx.p.x - c.x) : Math.atan2(c.y, c.x);
          const dx = Math.cos(ang), dy = Math.sin(ang);
          rl.setAttribute('d', `M${c.x} ${c.y}L${c.x + dx * c.r * e} ${c.y + dy * c.r * e}`);
          /* 读数放在圆里面、半径线的一侧(放外面会压到尺寸线和别的圆) */
          const side = dx >= 0 ? -1 : 1, off = 22 * px;
          /* 圆太小(半径不到 60px)放不下:读数挪到圆心的另一边,不压那段橙色的弧 */
          if (c.r / px < 60) { rt.setAttribute('x', String(c.x - dx * c.r * 0.5)); rt.setAttribute('y', String(c.y - dy * c.r * 0.5)); }
          else { rt.setAttribute('x', String(c.x + dx * c.r * 0.52 + dy * side * off)); rt.setAttribute('y', String(c.y + dy * c.r * 0.52 - dx * side * off)); }
          rt.textContent = `r ${un(c.r)}`;
          rt.style.opacity = rl.style.opacity = hot.style.opacity = String(e);
          line = `${String(sel + 1).padStart(2, '0')} · r ${un(c.r)} · ${RING[c.ring]}`;
          ctx.read(`${String(sel + 1).padStart(2, '0')} / 20 · r ${un(c.r)}`);
        } else { rt.style.opacity = rl.style.opacity = hot.style.opacity = '0'; ctx.read(`${CUSPS.length} anchors`); }
        ctx.rows([
          ['构造', '20 个圆 · 12 + 6 + 2'],
          ['锚点', `${CUSPS.length} 个 · 全是圆弧`],
          ['尺寸', `${un(BOX.x1 - BOX.x0)} × ${un(BOX.y1 - BOX.y0)}`],
          ['选中', line, 'm'],
          ['试试', coarse ? '点一下:线稿 / 填实' : '移动选一个圆 · 点击填实', 'hint m'],
        ]);
      },
    };
  },
};
