import { BOX, FIT, U, outline } from '../core';
import { clamp, inOut, lerp, smooth, svg, type Look } from '../runtime';

/* Motion:同一个形,做一个完整的动作 —— 预备(下蹲、反向拧一点)→ 起跳 → 空中翻一圈 → 落地压扁 → 像果冻一样回弹、停稳。
   动的不是 20 个圆(那样一压就散架),是轮廓上的每一个点:
   · 压扁 / 拉长:面积不变(矮多少就宽多少),越高的点晚一点跟上 —— 从脚往头顶传上去;
   · 翻转:越靠外的点晚一点跟上 —— 瓣被甩在后面,停下时再弹回来;
   所以形怎么变都是连着的一整块。
   位置是直接算出来的(不是逐帧积分),时间可以随便拖:鼠标左右就是在拖播放头。
   开演时镜头往后退一点,给跳留出头顶的空,下面露出时间线(高度、转角、形变三条曲线,都是真实的数)。 */

const T = 2.6;                       // 一个循环(秒)
const TA = 0.4;                      // 预备结束、起跳
const AIR = 0.78;                    // 滞空(原来 1.1,跳得又低又慢,发飘)
const TL = TA + AIR;                 // 落地
const H = 0.42;                      // 跳多高(形自己的尺寸,没退镜头之前)
const WIND = -10;                    // 预备时反向拧多少(度)
const KROT = 0.25;                   // 落地时还带着多少转速(给回弹用)
const Z = 0.74, F = 0.56;            // 开演后:形缩到多大、地面在哪(舞台坐标)
const LAG = 0.034, DELAY = 0.05;      // 外圈比圆心晚多久、头顶比脚晚多久(秒)
const W1 = ((360 - WIND) * KROT) / AIR, WD = 10;
const wrap = (x: number) => ((x % T) + T) % T;

/* 压扁量:正 = 压扁,负 = 拉长 */
function squash(tau: number) {
  if (tau < 0.26) return 0.14 * inOut(tau / 0.26);
  if (tau < TA) { const u = (tau - 0.26) / (TA - 0.26); return lerp(0.14, -0.08, u * u); }
  if (tau < TL) return -0.08 * Math.abs(1 - (2 * (tau - TA)) / AIR) ** 1.2;
  const g = tau - TL;
  return -0.08 * Math.exp(-30 * g) + 0.2 * Math.exp(-5 * g) * Math.sin(14 * g) * (1 - smooth(1.0, 1.4, g));
}
const height = (tau: number) => { if (tau <= TA || tau >= TL) return 0; const u = (tau - TA) / AIR; return 4 * H * u * (1 - u); };
/* 转了多少度 */
function rot(tau: number) {
  if (tau < TA) return WIND * inOut(tau / 0.34);
  if (tau < TL) { const u = (tau - TA) / AIR; return WIND + (360 - WIND) * ((3 * u * u - 2 * u * u * u) * (1 - KROT) + KROT * u); }
  const g = tau - TL;
  return 360 + (W1 / WD) * Math.exp(-4.5 * g) * Math.sin(WD * g);
}
const phase = (tau: number) => (tau < TA ? '预备' : tau < TA + AIR * 0.4 ? '起跳' : tau < TA + AIR * 0.6 ? '滞空' : tau < TL ? '下落' : tau < TL + 0.7 ? '落地 · 回弹' : '停稳');

const X0 = BOX.x0, X1 = BOX.x1, A0 = 0.628, A1 = 0.7, B = 0.745, KY = 0.797;
const KEYS: [number, string][] = [[0, '预备'], [TA, '起跳'], [TA + AIR / 2, '最高'], [TL, '落地'], [2.05, '停稳']];
const tx = (tau: number) => X0 + ((X1 - X0) * tau) / T;
const yA = (tau: number) => A1 - (height(tau) / H) * (A1 - A0);
const yR = (tau: number) => A1 - (clamp((rot(tau) - WIND) / (369 - WIND), 0, 1)) * (A1 - A0);
const yB = (tau: number) => B - (squash(tau) / 0.2) * 0.03;

export const motion: Look = {
  id: 'motion', name: 'Motion', tool: '关键帧 · 弹簧', role: 1, hold: 9.4,
  mount(ctx) {
    const root = svg('svg', { viewBox: '-1 -1 2 2', class: 'mk-mo' }, ctx.el);
    const ghosts = [0, 1, 2, 3].map(() => svg('path', { class: 'gh' }, root));
    const stageG = svg('g', { class: 'st', style: 'opacity:0' }, root);
    svg('path', { d: `M${X0} ${F}H${X1}`, class: 'fl' }, stageG);   // 和形同宽:再往左伸会顶到左边大字的最后一个字
    /* 脚下那一段:离地越高越短越淡(看得出离地多高;是地面上的一段粗线,不是投影) */
    const foot = svg('path', { class: 'ft' }, stageG);
    const main = svg('path', { class: 'm', 'fill-rule': 'evenodd' }, root);
    /* 时间线 */
    let dY = '', dR = '', dS = '';
    for (let i = 0; i <= 220; i++) {
      const tau = (i / 220) * T, x = tx(tau).toFixed(4), c = i ? 'L' : 'M';
      dY += `${c}${x} ${yA(tau).toFixed(4)}`; dR += `${c}${x} ${yR(tau).toFixed(4)}`; dS += `${c}${x} ${yB(tau).toFixed(4)}`;
    }
    svg('path', { d: `M${X0} ${A1}H${X1}M${X0} ${B}H${X1}`, class: 'ax' }, stageG);
    svg('path', { d: dR, class: 'cv r' }, stageG);
    svg('path', { d: dY, class: 'cv' }, stageG);
    svg('path', { d: dS, class: 'cv s' }, stageG);
    const keys = KEYS.map(([tau, name], i) => {
      const x = tx(tau), g = svg('g', { class: 'k' }, stageG);
      svg('path', { d: `M${x} ${KY - 0.013}l.013 .013l-.013 .013l-.013 -.013z` }, g);
      const t = svg('text', { x: i ? x : x - 0.013, y: KY + 0.03, 'text-anchor': i ? 'middle' : 'start', 'dominant-baseline': 'hanging' }, g);
      t.textContent = name;
      return g;
    });
    const head = svg('path', { class: 'hd' }, stageG);
    const dot = svg('circle', { r: 0.009, class: 'pt' }, stageG);

    const loops = outline(300);
    const coarse = !window.matchMedia('(hover: hover)').matches;
    let time = 0, live = 0, gone = false, lastPx = 0;
    /* 某一时刻的轮廓(live:0 = 原样不动,1 = 完整的动作) */
    const shape = (tau: number, k: number) => {
      const sc = lerp(1, Z, k), fy = lerp(FIT, F, k);
      let d = '';
      for (const pts of loops) {
        for (let i = 0; i < pts.length; i++) {
          const px = pts[i][0], py = pts[i][1];
          let th = rot(wrap(tau - LAG * (Math.hypot(px, py) / FIT)));
          const near = Math.round(th / 360) * 360;
          th = ((near + (th - near) * k) * Math.PI) / 180;
          const c = Math.cos(th), s = Math.sin(th);
          const x1 = px * c - py * s, y1 = px * s + py * c;
          const up = clamp((FIT - y1) / (2 * FIT));
          const sy = 1 - squash(wrap(tau - DELAY * up)) * k, sx = 1 / sy;
          const y2 = FIT - (FIT - y1) * sy - height(tau) * k;
          d += `${i ? 'L' : 'M'}${(x1 * sx * sc).toFixed(4)} ${(fy - (FIT - y2) * sc).toFixed(4)}`;
        }
        d += 'Z';
      }
      return d;
    };
    return {
      enter() { time = 0; live = 0; gone = false; },
      exit() { gone = true; },
      frame(t, dt) {
        const px = 2 / ctx.size;
        if (px !== lastPx) { lastPx = px; root.style.setProperty('--px', String(px)); }
        const on = t >= 0 && !gone;
        live = ctx.reduced ? (on ? 1 : 0) : clamp(live + (on ? dt / 0.6 : -dt / 0.32));
        const k = inOut(live);
        /* 鼠标在上面:左右 = 拖播放头;不在:自己播(镜头退到位了再开始) */
        if (on) {
          if (ctx.k > 0.5) {
            const scrub = clamp((ctx.p.x - X0) / (X1 - X0)) * T, cur = wrap(time);
            let d = scrub - cur; if (d > T / 2) d -= T; if (d < -T / 2) d += T;
            time = cur + d * Math.min(1, dt * 14);
          } else if (!ctx.reduced && t > 0.5) time += dt;
        }
        const tau = wrap(time);
        main.setAttribute('d', shape(tau, k));
        ghosts.forEach((g, i) => { const o = k * (0.42 - i * 0.1); g.style.opacity = String(o); if (o > 0.002) g.setAttribute('d', shape(wrap(tau - (i + 1) * 0.04), k)); });
        stageG.style.opacity = String(k);
        if (k > 0) {
          const x = tx(tau), up = height(tau) / H, hw = FIT * 0.62 * Z * (1 - 0.55 * up) / (1 - squash(tau));
          foot.setAttribute('d', `M${-hw} ${F}H${hw}`); foot.style.opacity = String(1 - 0.7 * up);
          head.setAttribute('d', `M${x} ${A0 - 0.014}V${KY + 0.006}`);
          dot.setAttribute('cx', String(x)); dot.setAttribute('cy', String(yA(tau)));
          keys.forEach((g, i) => g.classList.toggle('on', tau >= KEYS[i][0] && tau < (KEYS[i + 1]?.[0] ?? T)));
        }
        const s = squash(tau), deg = Math.round(((rot(tau) % 360) + 360) % 360);
        ctx.read(`${tau.toFixed(2)}s · ${phase(tau)}`);
        ctx.rows([
          ['时间', `${tau.toFixed(2)} / ${T.toFixed(2)} s`, 'm'],
          ['阶段', phase(tau)],
          ['位移', `高 ${Math.round(height(tau) * U)} · 转 ${deg}°`],
          ['形变', s > 0.012 ? `压扁 ${(1 / (1 - s)).toFixed(2)}×` : s < -0.012 ? `拉长 ${(1 - s).toFixed(2)}×` : '1.00×'],
          ['试试', coarse ? '按住左右拖:拖播放头' : '左右移动 = 拖播放头', 'hint m'],
        ]);
      },
    };
  },
};
