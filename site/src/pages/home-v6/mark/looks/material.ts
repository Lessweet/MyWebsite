import { DISCS, PATH } from '../core';
import { clamp, fieldTexture, fit, gl2, layer, outCubic, type Look } from '../runtime';

/* Material:Vector 里那 20 个构造圆,在这里各自鼓成一个球,再融在一起 —— 一圈挨着的球,轮廓还是站标。
   片元着色器里实时光线步进(没有模型文件,没有贴图)。立体的面是 z² = a(x, y),a = 20 个球各自的 r² − d² 取「软的最大值」
   (球和球之间的沟是圆角的,不是一道折线)。之前是整个形充成一根管子:瓣只剩边上一点小鼓包,看不出 12 个瓣。
   玻璃:进、出各折射一次,红绿蓝三个折射率(色散),越厚颜色越沉;
   灯是程序画的一个影棚(柔边的主灯箱、条灯、天光和地面、两块色片);高光过曝的地方压一个肩部,不死白。
   点一下换一种:玻璃 → 镀铬 → 法线通道,一道线擦过去。
   鼠标:带着它转;没人碰时自己慢慢晃。没开演 / 要被换走时回到正面。 */

const FRAG = `
uniform sampler2D F;            /* a, ax, ay(y 向下), d */
uniform vec2 R;
uniform float K, HM, AMAX, D, T;
uniform mat3 M;                 /* 物体 → 世界 */
uniform vec3 BG, INK;
uniform vec3 LAY;               /* 从左到右三层各是什么:0 法线通道 2 玻璃 3 镀铬 */
uniform vec2 X;                 /* 两道擦除线的位置(屏幕 x,-1.4 ~ 1.4):x < X.x 是第一层,X.x ~ X.y 第二层,其余第三层 */

vec4 fld(vec2 p){
  vec4 s = texture(F, vec2(p.x, -p.y) * .5 + .5);
  s.z = -s.z;
  vec2 e = max(abs(p) - 1., 0.);
  s.x -= dot(e, e) * 6. + length(e) * .5;
  return s;
}
float imp(vec3 p, out vec3 g){
  vec4 s = fld(p.xy);
  g = vec3(-K * s.yz, 2. * p.z);
  return p.z * p.z - K * s.x;
}

/* —— 影棚 —— 方向 d 是世界坐标(x 右,y 上,z 朝镜头)。一块灯箱:中心方向 c,半宽半高 w,边的柔和度 s */
float box(vec3 d, vec3 c, vec2 w, float s, out vec2 q){
  c = normalize(c);
  float z = dot(d, c);
  vec3 r = normalize(cross(vec3(0., 1., 0.), c)), u = cross(c, r);
  q = vec2(dot(d, r), dot(d, u)) / max(z, 1e-3);
  vec2 e = abs(q) - w;
  float dd = length(max(e, 0.)) + min(max(e.x, e.y), 0.);
  return z > 0. ? 1. - smoothstep(-s, s, dd) : 0.;
}
vec3 env(vec3 d, float refl){
  vec2 q, qk;
  /* 两块色片(在物体后面两侧,主要从折射和掠射里看到):左蓝紫,右橙粉 */
  float g1 = box(d, vec3(-.78, .12, -.6), vec2(.95, 1.2), .5, q);
  vec3 c1 = mix(vec3(.12, .32, 1.), vec3(.55, .28, 1.), smoothstep(-.8, .9, q.y));
  float g2 = box(d, vec3(.8, -.18, -.56), vec2(.85, 1.1), .5, q);
  vec3 c2 = mix(vec3(1., .22, .5), vec3(1., .46, .1), smoothstep(-.9, .8, q.y));
  float key = box(d, vec3(-.5, .62, .6), vec2(.5, .34), .16, qk);
  key *= 1. - .3 * dot(qk, qk);                                    /* 灯箱中间亮,往边上暗下去 */
  float strip = box(d, vec3(.88, .2, .44), vec2(.075, .85), .07, q);
  float top = box(d, vec3(.05, .86, -.5), vec2(1.3, .13), .12, q);
  float low = box(d, vec3(.15, -.9, .42), vec2(.9, .2), .3, q);
  vec3 c;
  if (D > .5) {
    /* 暗场:黑底,亮的灯箱 —— 玻璃的边是亮的 */
    c = BG + vec3(.012, .014, .02) * (1. + d.y);
    c += (c1 * g1 + c2 * g2) * .95;
    c += vec3(1., .97, .93) * key * 2.6 + vec3(.86, .93, 1.) * strip * 2.2 + vec3(1.) * top * 1.5 + vec3(.9, .85, 1.) * low * .3;
    /* 天和地:一大片很柔的顶光、地面一点暖的反光 —— 反射里要有连续的明暗,金属才像金属 */
    c += vec3(.42, .47, .6) * smoothstep(-.05, 1., d.y) * mix(.18, 1.05, refl);
    /* 正后方一片很暗的背景光:透过球心看过去不是一个纯黑的「瞳孔」 */
    c += mix(vec3(.2, .26, .78), vec3(.82, .3, .42), smoothstep(-.45, .45, d.x)) * .27 * (1. - refl) * smoothstep(.12, -.72, d.z);   /* 整个后半边一层很淡的底色,把两块色片接上:转起来球里不会转出一圈黑环 */
    c += vec3(.32, .23, .2) * .24 * smoothstep(-.25, -1., d.y) * refl;
    c += vec3(.5, .56, .72) * .12 * smoothstep(-.2, 1., d.z) * smoothstep(-.6, .9, d.y);
  } else {
    /* 亮场:整个影棚是亮的(就是页面的底色),靠黑旗压出暗边;反射里的地面是暗的(一条地平线) */
    c = BG;
    c = mix(c, c1, g1 * .9); c = mix(c, c2, g2 * .9);
    float f1 = box(d, vec3(.9, .05, .38), vec2(.13, 1.2), .05, q), f2 = box(d, vec3(-.92, -.1, .3), vec2(.1, 1.2), .05, q), f3 = box(d, vec3(0., -.93, .3), vec2(1.1, .09), .05, q);
    c *= 1. - .93 * (1. - .8 * refl) * max(f1, max(f2, f3 * .8));               /* 黑旗主要给玻璃的折射用;反射里只留一点,不然金属上是一道道黑线 */
    c *= mix(vec3(1.), vec3(.3, .32, .38), refl * smoothstep(.1, -.5, d.y) * .86);
    c += vec3(1.) * key * .6;
  }
  return c;
}
vec3 glass(vec3 p, vec3 n, vec3 rd){
  float c = max(dot(-rd, n), 0.);
  float fr = .05 + .95 * pow(1. - c, 5.);
  vec3 rf = env(M * reflect(rd, n), 1.);
  vec3 ri = refract(rd, n, 1. / 1.47), g2;
  vec3 q = p - n * .004;
  /* 在玻璃里往前走,找从哪儿出去。球心附近梯度是 0,「离表面多远」的估计会爆掉 —— 一步迈出去老远,
     出射点和法线全错,转起来每个球心周围就是一圈圈的环。所以每步最多走 .05,出去以后再二分几次,落在表面上 */
  float tt = 0., tp = 0.; bool outside = false;
  for (int i = 0; i < 48; i++) { float f = imp(q + ri * tt, g2); if (f > 0.) { outside = true; break; } tp = tt; tt += clamp(-f / max(length(g2), 1e-4) * .9, .008, .05); }
  if (outside) for (int i = 0; i < 5; i++) { float tm = .5 * (tp + tt); if (imp(q + ri * tm, g2) > 0.) tt = tm; else tp = tm; }
  imp(q + ri * tt, g2);
  vec3 n2 = normalize(g2), tr = vec3(0.);
  if (!outside || dot(n2, ri) < .02) n2 = ri;                       /* 没走出去 / 擦着边:不再折第二次 */
  for (int k = 0; k < 3; k++) {
    float ior = 1.47 + float(k - 1) * .02;                        /* 三个颜色折射率不一样 = 色散 */
    vec3 a = refract(rd, n, 1. / ior), b = refract(a, -n2, ior);
    if (dot(b, b) < .01) b = reflect(a, -n2);                     /* 出不去(全反射):在里面弹一下 */
    tr[k] = env(M * b, 0.)[k];
  }
  vec3 tint = D > .5 ? vec3(.9, .93, 1.) : vec3(.94, .96, 1.);
  tr *= pow(tint, vec3(tt * 2.2));                                /* 越厚的地方颜色越沉 */
  return mix(tr, rf, fr);
}
vec3 chrome(vec3 n, vec3 rd){
  float c = max(dot(-rd, n), 0.);
  vec3 rf = env(M * reflect(rd, n), 1.);
  vec3 f0 = D > .5 ? vec3(.92, .93, .96) : vec3(.9, .91, .94);
  return rf * mix(f0, vec3(1.), pow(1. - c, 5.)) + (D > .5 ? vec3(.012, .014, .02) : vec3(0.));
}
void main(){
  vec3 ro = vec3(0., 0., 5.), rd = normalize(vec3(v, -5.));
  vec3 po = ro * M, pd = rd * M;                                   /* 光线变到物体坐标里 */
  vec3 bx = vec3(1., 1., HM), inv = 1. / pd;
  vec3 t0 = (-bx - po) * inv, t1 = (bx - po) * inv, ta = min(t0, t1), tb = max(t0, t1);
  float tn = max(max(ta.x, ta.y), ta.z), tf = min(min(tb.x, tb.y), tb.z);
  if (tn > tf) { o = vec4(0.); return; }
  float t = tn, md = 1e3; bool hit = false; vec3 g;
  for (int i = 0; i < 80; i++) {
    float f = imp(po + pd * t, g), de = f / max(length(g), 1e-4);
    md = min(md, de);
    if (de < 5e-4) { hit = true; break; }
    t += max(de * .8, 5e-4);
    if (t > tf) break;
  }
  float px = 2. / R.y;
  float al = hit ? 1. : 1. - smoothstep(0., px * 1.4, md);
  if (al <= 0.) { o = vec4(0.); return; }
  vec3 p = po + pd * t; imp(p, g);
  vec3 n = normalize(g);
  if (dot(n, pd) > 0.) n = normalize(n - pd * dot(n, pd) * 1.02);   /* 擦边时法线别朝后 */
  float lay = v.x < X.x ? LAY.x : v.x < X.y ? LAY.y : LAY.z;
  vec3 c; float a = al;
  if (lay < .5) c = (M * n) * .5 + .5;                              /* 法线通道 */
  else {
    c = lay < 2.5 ? glass(p, n, pd) : chrome(n, pd);
    /* 过曝的地方压一个肩部(只在暗场;亮场里「透明」就该等于页面底色) */
    if (D > .5) { vec3 kn = vec3(.76); c = mix(c, kn + (1. - kn) * tanh((c - kn) / (1. - kn)), step(kn, c)); }
  }
  /* 擦除线本身:一条细亮线 */
  float ln = max(1. - smoothstep(0., px * 1.6, abs(v.x - X.x)), 1. - smoothstep(0., px * 1.6, abs(v.x - X.y)));
  c = mix(c, INK, ln * .9); a = max(a, ln * al);
  c = min(c, 1.);
  o = vec4(c * a, a);
}`;

/* 20 个球融在一起的那张场:a = 软最大值(rᵢ² − dᵢ²),连同它的梯度。N × N,盖住整个舞台(y 向下)。
   融合的软硬随高度变:贴着轮廓(a ≈ 0)是硬的 —— 轮廓和矢量稿分毫不差;往上越来越软 —— 球和球之间是一道圆角的沟,不是折线。
   梯度在格子上用中心差分算(软硬在变,解析式不好写;差分还顺手把沟底抹平一点) */
function blobs(n = 640) {
  const a = new Float32Array(n * n), ax = new Float32Array(n * n), ay = new Float32Array(n * n), d = new Float32Array(n * n);
  const v = new Float64Array(DISCS.length);
  let amax = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const px = ((x + 0.5) / n) * 2 - 1, py = ((y + 0.5) / n) * 2 - 1;
    let m = -1e9;
    for (let i = 0; i < DISCS.length; i++) { const c = DISCS[i], dx = px - c.x, dy = py - c.y; v[i] = c.r * c.r - dx * dx - dy * dy; if (v[i] > m) m = v[i]; }
    const t = Math.min(1, Math.max(0, m / 0.01)), B = 640 - 430 * t * t * (3 - 2 * t);   /* 最软到 210:再软,相邻两个球会糊成一颗豆子,数不出 12 瓣 */
    let sum = 0;
    for (let i = 0; i < DISCS.length; i++) { const e = B * (v[i] - m); if (e > -16) sum += Math.exp(e); }
    const q = y * n + x;
    a[q] = m + Math.log(sum) / B;
    if (a[q] > amax) amax = a[q];
  }
  const h = 2 / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const xa = Math.max(0, x - 1), xb = Math.min(n - 1, x + 1), ya = Math.max(0, y - 1), yb = Math.min(n - 1, y + 1), q = y * n + x;
    ax[q] = (a[y * n + xb] - a[y * n + xa]) / ((xb - xa) * h);
    ay[q] = (a[yb * n + x] - a[ya * n + x]) / ((yb - ya) * h);
  }
  return { n, a, ax, ay, d, amax };
}

const NAMES: Record<number, string> = { 0: 'Normals', 2: 'Glass', 3: 'Chrome' };
const NOTE: Record<number, string> = { 0: '渲染通道 · 法线', 2: '折射率 1.47 · 色散 ±0.02', 3: '镜面反射 · 影棚环境' };
const MATS = [2, 3, 0];

export const material: Look = {
  id: 'material', name: 'Material', tool: 'GLSL · 实时渲染', role: 1, hold: 8,
  mount(ctx) {
    const c = layer(ctx.el, 'canvas', 'mk-cv');
    const f = blobs();
    const HMAX = Math.sqrt(f.amax), K2 = 1;
    const q = gl2(c, FRAG, (gl) => { fieldTexture(gl, f); });
    if (!q) {
      c.remove(); ctx.el.classList.add('mk-nogl');
      ctx.el.style.setProperty('--mk-mask', `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='-1 -1 2 2'><path d='${PATH}'/></svg>`)}")`);
      return { frame() { ctx.read('WebGL2 unavailable'); ctx.rows([['材质', '这台设备没有 WebGL2'], ['', '这里换成一张静态的图']]); } };
    }
    const coarse = !window.matchMedia('(hover: hover)').matches;
    let mi = 0, yaw = 0, pitch = 0, vy = 0, vp = 0, amp = 0, gone = false;
    /* 换材质:一道线从左擦到右 */
    let swap = { from: MATS[0], to: MATS[0], t0: -9 };
    return {
      enter() { yaw = 0; pitch = 0; vy = 0; vp = 0; amp = 0; gone = false; swap = { from: MATS[mi], to: MATS[mi], t0: -9 }; },
      exit() { gone = true; },
      click() { const from = MATS[mi]; mi = (mi + 1) % MATS.length; swap = { from, to: MATS[mi], t0: -1 }; },
      frame(t, dt, now) {
        fit(c, ctx, coarse ? 0.8 : 1, 1280);
        /* 朝向:弹簧追目标。目标 = 自己慢慢晃;鼠标来了,朝鼠标那边转过去。没开演 / 要走了:回正 */
        const on = t >= 0 && !gone;
        amp += ((on ? 1 : 0) - amp) * Math.min(1, dt * (on ? 1.4 : 10));
        const iy = Math.sin(now * 0.5) * 0.13 * amp, ip = Math.sin(now * 0.37 + 1) * 0.07 * amp, k = gone ? 0 : ctx.k;
        const ty = iy + (clamp(ctx.p.x, -1.2, 1.2) * 0.5 - iy) * k, tp = ip + (clamp(ctx.p.y, -1.2, 1.2) * 0.36 - ip) * k;
        const st = Math.min(dt, 0.033);
        if (ctx.reduced) { yaw = k * ty; pitch = k * tp; } else {
          const kk = gone ? 120 : 38, dd = gone ? 20 : 9;
          vy += ((ty - yaw) * kk - vy * dd) * st; yaw += vy * st;
          vp += ((tp - pitch) * kk - vp * dd) * st; pitch += vp * st;
        }
        const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
        /* M = Rx(pitch) · Ry(yaw),按列存 */
        q.m3('M', [cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy]);
        if (swap.t0 === -1) swap.t0 = now;
        const s = clamp((now - swap.t0) / 0.9), x1 = -1.5 + 3 * outCubic(s);
        q.f('LAY', swap.to, swap.from, swap.from); q.f('X', x1, 9);
        q.f('R', c.width, c.height); q.f('K', K2); q.f('HM', HMAX * 1.03); q.f('AMAX', f.amax); q.f('D', ctx.dark ? 1 : 0); q.f('T', now);
        q.f('BG', ...ctx.bg);
        const ink = ctx.dark ? [0.96, 0.96, 0.97] : [0.1, 0.1, 0.12];
        q.f('INK', ink[0], ink[1], ink[2]);
        q.draw();
        const cur = x1 > 0 ? swap.to : swap.from, deg = (r: number) => `${r < -0.004 ? '−' : ''}${Math.abs(Math.round((r * 180) / Math.PI))}°`;
        ctx.read(`${NAMES[cur]} · ${deg(yaw)}`);
        ctx.rows([
          ['材质', NAMES[cur], 'm'],
          ['参数', NOTE[cur]],
          ['形体', '20 个球 · 软融合'],
          ['渲染', '光线步进 · 每个像素现算'],
          ['试试', coarse ? '拖动:转 · 点一下:换材质' : '移动:转 · 点击:换材质', 'hint m'],
        ]);
      },
      dispose: q.dispose,
    };
  },
};
