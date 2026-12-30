/* 首屏「同一个形,不同的容」的运行时:每一种做法(look)一个文件,都画在同一个正方形舞台里。
   舞台坐标见 core.ts:[-1, 1],y 向下。 */

export interface Ctx {
  /** 这一种做法自己的一层(铺满舞台);往里面加 canvas / svg */
  el: HTMLElement;
  /** 舞台边长(css 像素),窗口变了会更新 */
  size: number;
  dpr: number;
  /** 鼠标在舞台里的位置(-1 ~ 1,已缓动;离开后停在原地) */
  p: { x: number; y: number };
  /** 鼠标在不在舞台上;k 是它的缓动版(0 ~ 1) */
  over: boolean;
  k: number;
  /** 按着 */
  down: boolean;
  dark: boolean;
  ink: string;
  ink2: string;
  /** 页面底色 [r, g, b],0 ~ 1 */
  bg: [number, number, number];
  reduced: boolean;
  /** 一行很短的实时读数(手机上显示在形的右上角) */
  read(s: string): void;
  /** 左边「做法说明」里的几行:[名字, 值, 标记]。标记:m 手机上也显示,q 一句话,minus / plus 一行 diff,hint 提示 */
  rows(r: Row[]): void;
}
export type Row = [k: string, v: string, f?: string];
export interface Api {
  /** t:这一种做法「开演」以来的秒数。t < 0 = 还没开演(开场并排、正被缝擦出来):这时只摆一个完整、正面、不动的形;
      dt:这一帧的秒数;now:页面时钟 */
  frame(t: number, dt: number, now: number): void;
  /** 轮到它上场(每次都会调) */
  enter?(): void;
  /** 要被换下去了:回到完整、正面的样子(缝两边的轮廓才对得上) */
  exit?(): void;
  /** 在舞台上点了一下 */
  click?(): void;
  theme?(): void;
  resize?(): void;
  dispose?(): void;
}
export interface Look {
  id: string;
  /** 标注里的名字 */
  name: string;
  /** 工具 / 媒介的一行小字 */
  tool: string;
  /** 属于哪个身份(HeroMark.tsx 里 ROLES 的下标) */
  role: number;
  /** 一次上场停多久(秒) */
  hold?: number;
  mount(ctx: Ctx): Api;
}

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const outCubic = (t: number) => 1 - (1 - clamp(t)) ** 3;
export const inOut = (t: number) => { const u = clamp(t); return u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2; };

export function layer<K extends 'canvas' | 'div'>(parent: HTMLElement, tag: K, cls: string): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = cls;
  parent.appendChild(el);
  return el;
}
const NS = 'http://www.w3.org/2000/svg';
export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, parent?: Element): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const k in attrs) el.setAttribute(k, String(attrs[k]));
  parent?.appendChild(el);
  return el;
}
/** 画布的像素尺寸跟上舞台(scale:内部分辨率相对屏幕像素的比例);变了返回 true */
export function fit(c: HTMLCanvasElement, ctx: Ctx, scale = 1, max = 1400): boolean {
  const w = Math.max(2, Math.min(max, Math.round(ctx.size * ctx.dpr * scale)));
  if (c.width === w && c.height === w) return false;
  c.width = w; c.height = w;
  return true;
}

/** WebGL2:一张铺满的三角带 + 片元着色器。拿不到返回 null。上下文被收走再还回来时自己重建 */
export function gl2(c: HTMLCanvasElement, frag: string, onBuild?: (gl: WebGL2RenderingContext) => void) {
  const gl = c.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  let pr: WebGLProgram | null = null, locs: Record<string, WebGLUniformLocation | null> = {}, lost = false;
  const build = () => {
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('[mark gl]', gl.getShaderInfoLog(s)); return null; }
      return s;
    };
    const vs = sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 a;out vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}');
    const fs = sh(gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float;\nin vec2 v;out vec4 o;\n${frag}`);
    if (!vs || !fs) return false;
    const p = gl.createProgram()!;
    gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('[mark gl]', gl.getProgramInfoLog(p)); return false; }
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'a');
    gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    pr = p; locs = {};
    onBuild?.(gl);
    return true;
  };
  if (!build()) return null;
  const u = (n: string) => (n in locs ? locs[n] : (locs[n] = gl.getUniformLocation(pr!, n)));
  const onLost = (e: Event) => { e.preventDefault(); lost = true; };
  const onBack = () => { lost = !build(); };
  c.addEventListener('webglcontextlost', onLost); c.addEventListener('webglcontextrestored', onBack);
  return {
    gl,
    get lost() { return lost; },
    f(n: string, ...x: number[]) {
      if (lost) return;
      if (x.length === 1) gl.uniform1f(u(n), x[0]); else if (x.length === 2) gl.uniform2f(u(n), x[0], x[1]); else if (x.length === 3) gl.uniform3f(u(n), x[0], x[1], x[2]); else gl.uniform4f(u(n), x[0], x[1], x[2], x[3]);
    },
    m3(n: string, m: number[]) { if (!lost) gl.uniformMatrix3fv(u(n), false, m); },
    draw() {
      if (lost) return;
      gl.viewport(0, 0, c.width, c.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      c.removeEventListener('webglcontextlost', onLost); c.removeEventListener('webglcontextrestored', onBack);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
/** 把 core.ts 的场传成一张贴图:RGBA16F = (a, ax, ay, d),线性过滤 */
export function fieldTexture(gl: WebGL2RenderingContext, f: { n: number; a: Float32Array; ax: Float32Array; ay: Float32Array; d: Float32Array }, unit = 0) {
  const n = f.n, px = new Float32Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { px[i * 4] = f.a[i]; px[i * 4 + 1] = f.ax[i]; px[i * 4 + 2] = f.ay[i]; px[i * 4 + 3] = f.d[i]; }
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, n, n, 0, gl.RGBA, gl.FLOAT, px);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}
