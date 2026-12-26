import { canvas, fit, quad, type Tile } from '../runtime';

/* 08 Glass:一片彩条,上面压着一枚透镜。透镜里的彩条被折射、边缘有一点色散和高光 —— 折射是按像素现算的,不是 backdrop-filter。
   鼠标:透镜跟着走。 */
const FRAG = `
uniform vec2 C;
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec3 band(float k){ k = mod(k, 4.); return k < .5 ? vec3(.17, .37, 1.) : k < 1.5 ? vec3(1., .45, .1) : k < 2.5 ? mix(vec3(.92, .92, .94), vec3(.3, .3, .34), D) : vec3(1., .3, .56); }
/* 底下那张彩条卡片(预乘过透明度) */
vec4 card(vec2 p){
  float a = 1. - smoothstep(-.014, .014, pow(pow(abs(p.x), 5.) + pow(abs(p.y), 5.), .2) - .8);   /* 超椭圆:平滑圆角 */
  float s = (p.x * .8 + p.y * .6) * 4.8 + 20. + T * .22, f = fract(s);
  vec3 c = mix(band(floor(s) - 1.), band(floor(s)), smoothstep(0., .07, f));
  return vec4(c * a, a);
}
float lens(vec2 p){ return box(p - C, vec2(.5, .33), .33); }      /* 透镜:一枚胶囊 */
void main(){
  vec2 p = v;
  vec4 o = card(p);
  float d = lens(p), e = fwidth(d) * 1.2, in_ = 1. - smoothstep(-e, e, d);
  if (in_ > 0.) {
    vec2 h = vec2(.01, 0.);
    vec2 n = normalize(vec2(lens(p + h.xy) - lens(p - h.xy), lens(p + h.yx) - lens(p - h.yx)) + 1e-5);
    float edge = 1. - clamp(-d / .21, 0., 1.);                      /* 0 = 透镜中间(不变形),1 = 贴着边 */
    float m = pow(edge, 2.1) * .36;                                 /* 只有靠边的一圈在折,越靠边折得越狠 */
    vec4 r_ = card(p - n * m * 1.22), g_ = card(p - n * m), b_ = card(p - n * m * .78);   /* 红绿蓝折得不一样多 = 色散 */
    vec4 c = vec4(r_.r, g_.g, b_.b, max(g_.a, max(r_.a, b_.a)));
    c = mix(c, vec4(1.), .1);                                       /* 玻璃本身一点点白 */
    float rim = smoothstep(.5, 1., edge);
    c.rgb *= 1. - .2 * rim * max(dot(n, normalize(vec2(.5, -.87))), 0.);                 /* 背光那一侧的边压暗一点,有厚度 */
    float hl = rim * (pow(max(dot(n, normalize(vec2(-.5, .87))), 0.), 3.) * 1.1 + pow(max(dot(n, normalize(vec2(.62, -.78))), 0.), 6.) * .5);
    c = mix(c, vec4(1.), clamp(hl + smoothstep(.9, 1., edge) * .2, 0., 1.));
    o = mix(o, c, in_);
  }
  gl_FragColor = o;
}`;

export const glass: Tile = {
  id: 'glass', medium: 'Glass', tool: 'Refraction', roles: [0], desk: true,
  mount(ctx) {
    const c = canvas(ctx.el);
    const q = quad(c, FRAG);
    if (!q) { c.remove(); ctx.el.classList.add('t-nogl', 't-nogl-glass'); return; }
    let x = 0.1, y = 0.12, vx = 0, vy = 0;
    return {
      frame(t, dt) {
        /* 没人碰:透镜自己沿一条 8 字慢慢滑;鼠标来了就追鼠标,带一点惯性 */
        const ax = Math.sin(t * 0.9) * 0.26, ay = Math.sin(t * 1.8 + 0.6) * 0.3;
        /* 鼠标的位置先夹到格子里面:不然透镜会跑到画布外面、被切掉一块 */
        const mx = Math.max(-1, Math.min(1, ctx.p.x)) * 0.42, my = Math.max(-1, Math.min(1, -ctx.p.y)) * 0.55;
        const tx = ax + (mx - ax) * ctx.k, ty = ay + (my - ay) * ctx.k;
        const s = Math.min(dt, 0.033);
        vx += ((tx - x) * 90 - vx * 13) * s; vy += ((ty - y) * 90 - vy * 13) * s;
        x += vx * s; y += vy * s;
        fit(c, ctx);
        q.set('C', x, y);
        q.draw(t, ctx.p.x, -ctx.p.y, ctx.k, ctx.dark);
        return Math.abs(vx) + Math.abs(vy) > 0.004;
      },
      dispose: q.dispose,
    };
  },
};
