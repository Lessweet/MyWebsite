import { canvas, fit, quad, type Tile } from '../runtime';

/* 01 Shader:一颗薄膜球。域扭曲出来的流动色带 + 一点球面感,全是片元着色器现算的,没有贴图。
   鼠标:落点鼓起来一块,流得更快。 */
export const FRAG = `
/* 一条自己挑的色带(靛蓝 → 亮蓝 → 粉 → 橙 → 浅黄 → 回到靛蓝),不用整圈彩虹:颜色多但是一个调子 */
vec3 ramp(float t){
  t = fract(t) * 5.;
  vec3 a = vec3(.17, .13, .98), b = vec3(.22, .56, 1.), c = vec3(1., .38, .7), d = vec3(1., .5, .2), e = vec3(1., .85, .52);
  if (t < 1.) return mix(a, b, smoothstep(0., 1., t));
  if (t < 2.) return mix(b, c, smoothstep(0., 1., t - 1.));
  if (t < 3.) return mix(c, d, smoothstep(0., 1., t - 2.));
  if (t < 4.) return mix(d, e, smoothstep(0., 1., t - 3.));
  return mix(e, a, smoothstep(0., 1., t - 4.));
}
void main(){
  vec2 uv = v;
  float r = length(uv), e = fwidth(r) * 1.5;
  float m = 1. - smoothstep(.86 - e, .86 + e, r);
  if (m <= 0.) { gl_FragColor = vec4(0.); return; }
  float z = sqrt(max(0., 1. - r * r / .7396));
  vec2 p = uv * (1.5 - .55 * z);
  vec2 d = uv - P;
  p -= d * .9 * exp(-3. * dot(d, d)) * H;           /* 鼠标落点鼓起来 */
  float t = T * .4;
  for (float i = 1.; i < 5.; i++) p += .6 / i * sin(i * 1.5 * p.yx + t * (.6 + .2 * i) + vec2(0., 1.7) * i);
  float k = .5 + .5 * sin(p.x * .9 + p.y * .8);
  vec3 c = ramp(k * .78 + .06 * sin(p.y * 1.7 - t) + .02);
  float f = pow(1. - z, 2.4);
  c = mix(c, vec3(1.), f * .24);                    /* 边缘泛白,像肥皂泡的边 */
  vec2 l = uv - vec2(-.32, .38);
  c += .34 * exp(-11. * dot(l, l));                 /* 一块高光 */
  c *= .8 + .2 * z;
  gl_FragColor = vec4(c * m, m);
}`;

export const shader: Tile = {
  id: 'shader', medium: 'Shader', tool: 'GLSL', roles: [3, 1], idle: 0.22,
  mount(ctx) {
    const c = canvas(ctx.el);
    const q = quad(c, FRAG);
    if (!q) { c.remove(); ctx.el.classList.add('t-nogl', 't-nogl-orb'); return; }
    return {
      frame(t) { fit(c, ctx); q.draw(t + 3, ctx.p.x, -ctx.p.y, ctx.k, ctx.dark); },
      dispose: q.dispose,
    };
  },
};
