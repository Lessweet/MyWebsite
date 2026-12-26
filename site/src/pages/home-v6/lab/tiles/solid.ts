import { canvas, fit, quad, type Tile } from '../runtime';

/* 3D:一块会「融」在一起的黏土 —— 圆环 + 一颗来回穿过圆环的小球,用距离场(SDF)做平滑并集,光线步进现算。
   哑光材质,暗部偏紫、亮部是站点的橙,背面一圈冷色轮廓光。
   鼠标:一条竖线跟着鼠标,线的左边退回「白模 + 布线」,右边是上了材质的 —— 建模时来回看的那两种样子。 */
const FRAG = `
uniform float W;
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
vec3 turn(vec3 p){ p.yz *= rot(1. + .24 * sin(T * .5)); p.xy *= rot(.4 * sin(T * .37)); return p; }
vec3 ball(){ return vec3(0., sin(T * 1.05) * .86, 0.); }
float map(vec3 p){
  vec3 q = turn(p);
  float a = length(vec2(length(q.xz) - .66, q.y)) - .25;          /* 圆环 */
  float b = length(q - ball()) - .22;                              /* 小球:沿着圆环的轴来回穿过那个洞,挨近了就黏上 */
  return smin(a, b, .15);
}
vec3 nor(vec3 p){ vec2 e = vec2(.003, 0.); return normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx))); }
float wire(float x){ float d = abs(fract(x - .5) - .5); return 1. - smoothstep(0., .07, d); }
void main(){
  vec3 ro = vec3(0., 0., 4.), rd = normalize(vec3(v * .7, -2.4));
  float t = 2.2, dm = 1e3, tm = t; bool hit = false;
  for (int i = 0; i < 48; i++) {
    float d = map(ro + rd * t);
    if (d < dm) { dm = d; tm = t; }
    if (d < .003) { hit = true; break; }
    t += d; if (t > 6.) break;
  }
  float px = 3.2 / R.y;
  float a = hit ? 1. : 1. - smoothstep(0., px, dm);
  float bar = (1. - smoothstep(0., 2.4 / R.x, abs(v.x - W))) * .55;     /* 那条擦除线 */
  if (a <= 0.) { gl_FragColor = vec4(vec3(D) * bar, bar); return; }
  vec3 p = ro + rd * (hit ? t : tm), n = nor(p);
  vec3 l = normalize(vec3(-.55, .75, .85));
  float dif = .5 + .5 * dot(n, l); dif *= dif;
  float ao = clamp(map(p + n * .24) / .24, 0., 1.);
  vec3 c;
  if (v.x < W) {
    /* 白模 + 布线:圆环按它自己的两个角度画经纬线,小球画经纬线 */
    vec3 q = turn(p), s = q - ball();
    float dt = length(vec2(length(q.xz) - .66, q.y)) - .25, ds = length(s) - .22, g;
    if (dt < ds) g = max(wire(atan(q.z, q.x) / 6.2832 * 24.), wire(atan(q.y, length(q.xz) - .66) / 6.2832 * 12.));
    else g = max(wire(atan(s.z, s.x) / 6.2832 * 12.), wire(acos(clamp(s.y / .22, -1., 1.)) / 3.1416 * 6.));
    c = mix(vec3(.62, .64, .7), vec3(.97), dif) * mix(.8, 1., ao);
    c = mix(c, vec3(.16, .2, .45), g * .8);
  } else {
    c = mix(vec3(.46, .1, .36), vec3(1., .42, .2), dif);
    c = mix(c, vec3(1., .8, .55), pow(dif, 6.) * .45);
    c *= mix(.66, 1., ao);
    c += pow(1. - max(dot(n, -rd), 0.), 3.) * vec3(.3, .5, 1.) * .6;
    c += pow(max(dot(n, normalize(l - rd)), 0.), 36.) * .25;
  }
  c = mix(c, vec3(D), bar);
  gl_FragColor = vec4(min(c, 1.) * a, a);
}`;

export const solid: Tile = {
  id: 'solid', medium: '3D', tool: 'SDF', roles: [1], idle: 0.18,
  mount(ctx) {
    const c = canvas(ctx.el);
    const q = quad(c, FRAG);
    if (!q) { c.remove(); ctx.el.classList.add('t-nogl', 't-nogl-clay'); return; }
    return {
      frame(t) {
        fit(c, ctx, 0.85);
        q.set('W', -1.4 + (ctx.p.x + 1.4) * ctx.k);          // 没人碰时擦除线在画面左边之外(整块都是材质)
        q.draw(t + 1.4, ctx.p.x, -ctx.p.y, ctx.k, ctx.dark);
        ctx.read(ctx.over ? `wire ${String(Math.round(Math.max(0, Math.min(1, ctx.p.x * 0.5 + 0.5)) * 100)).padStart(2, '0')}%` : '');
      },
      dispose: q.dispose,
    };
  },
};
