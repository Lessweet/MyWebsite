/* 试片(Test Tiles)的公共运行时。
   每一片试片是一个独立的小文件:只管往自己的格子里画东西;时钟、指针、深浅色、是否可见、是否减少动态,都从这里拿。
   加新试片 = 在 tiles/ 里新增一个文件,再到 index.ts 的数组里登记一行,不用动版式。 */

export type Ctx = {
  /** 这片试片自己的格子(正方形);往里面放 canvas / svg / dom */
  el: HTMLElement;
  /** 鼠标在格子里的位置,-1 ~ 1,已经缓动过;不在格子里时慢慢回到 0 */
  p: { x: number; y: number };
  /** 被「点亮」的程度 0 ~ 1(鼠标停在上面、或者轮到它演示),已经缓动过 */
  h: number;
  /** 鼠标 / 手指这会儿真的在这一格上;k 是它缓动过的 0 ~ 1 */
  over: boolean;
  k: number;
  /** 往格子右下角写一行实时读数(传空字符串 = 换回工具名) */
  read(s: string): void;
  /** 这一格现在的大小(css 像素)。窗口变了会更新 —— 画布按它定尺寸,不用每帧去量 */
  box: { w: number; h: number };
  /** 异步的东西回来了(图片、路径),要求再画几帧 */
  invalidate(): void;
  /** 是不是深色模式 */
  dark: boolean;
  /** 当前的字色 / 次要字色(css 颜色字符串),画线稿用 */
  ink: string;
  ink2: string;
  /** 系统开了「减少动态效果」 */
  reduced: boolean;
  /** 画布用的像素比(封顶 2) */
  dpr: number;
};

export type Tile = {
  id: string;
  /** 媒介 · 工具,显示在格子下面 */
  medium: string;
  tool: string;
  /** 对应哪几个身份(ROLES 的下标):轮到这个身份时这片亮起来 */
  roles: number[];
  /** 没轮到它、也没人碰它的时候,时间还按多大的比例往前走(0 = 完全定格)。只给一两片用,首屏不至于全静止 */
  idle?: number;
  /** 手机上不出现 */
  desk?: boolean;
  /** 挂上去。frame 每帧调用一次(t:这一片自己的时间,只在亮着时往前走;返回 true = 还没停稳,下一帧继续叫我);
      enter:鼠标刚进来 / 手指点了一下;theme:深浅色变了 */
  mount(ctx: Ctx): Api | void;
};

export type Api = { frame?(t: number, dt: number): boolean | void; enter?(): void; theme?(): void; dispose?(): void };

/** 建一块铺满格子的画布 */
export function canvas(el: HTMLElement, cls = ''): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.className = `tile-cv ${cls}`;
  el.appendChild(c);
  return c;
}

/** 让画布的像素尺寸跟上格子的大小(铺满格子的画布用);变了返回 true */
export function fit(c: HTMLCanvasElement, ctx: Ctx, scale = 1): boolean {
  const w = Math.max(1, Math.round(ctx.box.w * ctx.dpr * scale)), h = Math.max(1, Math.round(ctx.box.h * ctx.dpr * scale));
  if (c.width === w && c.height === h) return false;
  c.width = w; c.height = h;
  return true;
}

/** 一个最小的 WebGL 程序:一张铺满的四边形 + 片元着色器。拿不到 WebGL(或者只有软件渲染)时返回 null,调用方自己降级。
    浏览器把上下文收走(切后台、显存紧张)再还回来时,这里自己重建,调用方不用管 */
export function quad(c: HTMLCanvasElement, frag: string) {
  const gl = c.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  let pr: WebGLProgram | null = null, locs: Record<string, WebGLUniformLocation | null> = {}, lost = false;
  const build = () => {
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
      return s;
    };
    /* 边缘抗锯齿要用 fwidth:WebGL1 里是个扩展,得在编译前先要到;要不到就用一个固定的宽度顶替 */
    const deriv = gl.getExtension('OES_standard_derivatives');
    const head = deriv ? '#extension GL_OES_standard_derivatives : enable\n' : '#define fwidth(x) (2.5 / R.y)\n';
    const vs = sh(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}');
    const fs = sh(gl.FRAGMENT_SHADER, `${head}precision highp float;varying vec2 v;uniform float T;uniform vec2 R;uniform vec2 P;uniform float H;uniform float D;\n${frag}`);
    if (!vs || !fs) return false;
    const p = gl.createProgram()!;
    gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(p)); return false; }
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'a');
    gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    pr = p; locs = {};
    return true;
  };
  if (!build()) return null;
  const u = (n: string) => (n in locs ? locs[n] : (locs[n] = gl.getUniformLocation(pr!, n)));
  const onLost = (e: Event) => { e.preventDefault(); lost = true; };
  const onBack = () => { lost = !build(); };
  c.addEventListener('webglcontextlost', onLost); c.addEventListener('webglcontextrestored', onBack);
  return {
    /** 额外的 uniform(一个数 / 两个数) */
    set(n: string, x: number, y?: number) { if (lost) return; if (y === undefined) gl.uniform1f(u(n), x); else gl.uniform2f(u(n), x, y); },
    /** T 时间 / P 指针(-1~1) / H 点亮程度 / D 深色(1)浅色(0) */
    draw(t: number, px: number, py: number, h: number, dark: boolean) {
      if (lost) return;
      gl.viewport(0, 0, c.width, c.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(u('T'), t); gl.uniform2f(u('R'), c.width, c.height); gl.uniform2f(u('P'), px, py); gl.uniform1f(u('H'), h); gl.uniform1f(u('D'), dark ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      c.removeEventListener('webglcontextlost', onLost); c.removeEventListener('webglcontextrestored', onBack);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (t: number) => t * t * (3 - 2 * t);
/** 可复现的伪随机 0 ~ 1 */
export const rnd = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

const NS = 'http://www.w3.org/2000/svg';
/** 建 svg 节点的小工具 */
export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, parent?: Element): SVGElementTagNameMap[K] {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, String(attrs[k]));
  parent?.appendChild(n);
  return n;
}
