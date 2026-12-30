/* 文章数据只在本机有(线上不放文章,site/src/content/ 不进 main 的仓库)→ 有就读,没有就是空的,和 works.ts 读 private/ 一个办法(2026-12-31)。
   这一片是被否掉的备查版(?hero=lab / ?hero=mark),线上没有文章时它是空的 */
type Art = { title: string; date: string; excerpt: string; cardCover?: string; draft?: boolean; unlisted?: boolean };
const ARTICLES: Art[] = (Object.values(import.meta.glob('../../../../content/articles.ts', { eager: true }))[0] as { ARTICLES?: Art[] } | undefined)?.ARTICLES ?? [];
import { BOX, PATH, sd, spans } from '../core';
import { clamp, fit, layer, lerp, smooth, type Look } from '../runtime';

/* Type:用我公众号里真的标题和摘要,把这个形排出来。
   每一行能排多宽是直接算的(在这一行的腰线上切一刀;中间的孔会把一行分成两段)。
   排版规矩:两端对齐,但字缝最多撑开八分之一个字(撑不满的行宁可短一点,也不把字拉散);英文、数字整词不拆;
   标点不放行首,前引号 / 前括号不放行尾;行尾的标点只占半个字;中英文之间空四分之一个字;最后一行停在句号上、不拉齐。
   贴着轮廓的字更实,越往里越淡 —— 形的边是字自己描出来的;另有一条很淡的文本框线(和排版软件里的一样)。
   内容自己会换(一行一行从上往下换成下一篇):形不变,变的是里面的字。
   鼠标:字绕着它重新排。点一下:换一篇。 */

const LIST = ARTICLES.filter((a) => !a.draft && !a.unlisted && a.excerpt)
  .map((a) => ({ t: a.title.replace(/\s*[｜|]\s*/g, '｜').trim(), x: a.excerpt.replace(/\s+/g, ' ').trim() }));
const CLOSE = '，。、：；！？）」』】》〉”’,.:;!?)]%｜·…—';
const OPEN = '（「『【《〈“‘([';
const HALF = '，。、：；！？）」』】》〉';      // 字面只占左半格的标点:放在行尾时只算半个字
const STOP = '。！？…';
interface Tok { s: string; head: boolean; glue: number; close: boolean; open: boolean; half: boolean; stop: boolean; w: number }
function tokens(order: number): Tok[] {
  const out: Tok[] = [];
  for (let k = 0; k < LIST.length; k++) {
    const a = LIST[(k + order) % LIST.length];
    for (const [text, head] of [[a.t, true], [a.x, false]] as const) {
      const parts = text.match(/[A-Za-z0-9][A-Za-z0-9.'+#/-]*|\s+|[\s\S]/gu) || [];
      let prevLatin = false, first = true;
      for (const s of parts) {
        if (/^\s+$/.test(s)) { if (out.length) out[out.length - 1].glue = Math.max(out[out.length - 1].glue, 0.25); prevLatin = false; continue; }
        const latin = /^[A-Za-z0-9]/.test(s), punct = CLOSE.includes(s) || OPEN.includes(s);
        /* 中英文之间没打空格的,补四分之一个字 */
        if (!first && out.length && latin !== prevLatin && !punct && !CLOSE.includes(out[out.length - 1].s) && !OPEN.includes(out[out.length - 1].s)) out[out.length - 1].glue = Math.max(out[out.length - 1].glue, 0.25);
        out.push({ s, head, glue: 0, close: CLOSE.includes(s), open: OPEN.includes(s), half: HALF.includes(s), stop: STOP.includes(s), w: 0 });
        prevLatin = latin; first = false;
      }
      if (out.length) { out[out.length - 1].glue = head ? 0.6 : 1.2; out[out.length - 1].stop = true; }      // 标题和摘要之间、两篇之间:空开一点
    }
  }
  return out;
}
const WAVE = 0.55, OUT = 0.12, IN = 0.18;  // 换内容:从上到下扫过去要多久;每一行旧的先淡出去(OUT),新的再进来(IN)—— 不叠在一起

export const type: Look = {
  id: 'type', name: 'Type', tool: '公众号 · 排字', role: 2, hold: 8.4,
  mount(ctx) {
    const c = layer(ctx.el, 'canvas', 'mk-cv');
    const g = c.getContext('2d')!;
    const frame = new Path2D(PATH);
    const coarse = !window.matchMedia('(hover: hover)').matches;
    let order = 0, toks = tokens(0), fs = 0, lh = 0, n = 0, lines = 0;
    let cx = new Float32Array(0), cy = new Float32Array(0), tx = new Float32Array(0), ty = new Float32Array(0), al = new Float32Array(0), on = new Uint8Array(0), seen = new Uint8Array(0);
    /* 正在淡出去的上一篇 */
    let old: { s: string; x: number; y: number; head: boolean; a: number }[] = [], swT = -9, since = 0;
    const FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
    const font = (head: boolean) => `${head ? 600 : 400} ${fs}px ${FONT}`;
    const alloc = () => { const m = toks.length; cx = new Float32Array(m); cy = new Float32Array(m); tx = new Float32Array(m); ty = new Float32Array(m); al = new Float32Array(m); on = new Uint8Array(m); seen = new Uint8Array(m); };
    const measure = () => {
      fs = Math.max(11, Math.round(ctx.size * 0.0163)); lh = Math.round(fs * 1.42);
      for (const head of [true, false]) { g.font = font(head); for (const t of toks) if (t.head === head) t.w = g.measureText(t.s).width; }
    };
    /* 贴着轮廓的字更实 */
    const edge = (x: number, y: number, head: boolean) => (head ? 1 : lerp(0.96, 0.52, smooth(0.015, 0.1, -sd(x, y))));
    /* 排一遍:把目标位置写进 tx / ty(css 像素,舞台左上角为原点) */
    const layout = (ex: number, ey: number, er: number) => {
      const S = ctx.size / 2, m = -0.004;
      const top = (BOX.y0 + 1) * S + fs * 0.2, bot = (BOX.y1 + 1) * S;
      on.fill(0);
      let i = 0, last = [0, 0, 0]; n = 0; lines = 0;
      for (let y = top; y + lh <= bot + fs * 0.45 && i < toks.length; y += lh) {
        /* 这一行能排多宽:在字的腰线上切一刀(用上下两刀取窄的话,瓣的圆头排不进字,形会瘦一圈) */
        const iv: [number, number][] = spans((y + fs * 0.56) / S - 1, m).map(([l, r]) => [(l + 1) * S, (r + 1) * S]);
        /* 让开鼠标 */
        const cut: [number, number][] = [];
        const dy = Math.abs(y + fs * 0.56 - ey);
        if (er > 0 && dy < er) { const h = Math.sqrt(er * er - dy * dy); for (const [l, r] of iv) { if (ex - h > l) cut.push([l, Math.min(r, ex - h)]); if (ex + h < r) cut.push([Math.max(l, ex + h), r]); } } else cut.push(...iv);
        let used = false;
        for (const [l, r] of cut) {
          const W = r - l;
          if (W < fs * 4) continue;
          /* 往这一段里装字 */
          let j = i, nat = 0;
          while (j < toks.length) {
            const t = toks[j], add = (j > i ? toks[j - 1].glue * fs : 0) + t.w;
            if (nat + add - (t.half ? fs * 0.5 : 0) > W) break;
            nat += add; j++;
          }
          /* 标点不放行首:下一个要是标点,拉上来(装不下就退一个字给它作伴);前引号不放行尾:退给下一行 */
          if (j < toks.length && toks[j].close && j > i) { if (nat + toks[j - 1].glue * fs + toks[j].w * (toks[j].half ? 0.5 : 1) <= W + fs * 0.3) { nat += toks[j - 1].glue * fs + toks[j].w; j++; } else if (j - i > 2) { j--; nat -= toks[j].w + toks[j - 1].glue * fs; } }
          while (j - i > 1 && toks[j - 1].open) { j--; nat -= toks[j].w + toks[j - 1].glue * fs; }
          if (j - i < 2) continue;
          if (toks[j - 1].half) nat -= fs * 0.5;
          /* 两端对齐:多出来的宽度平摊到字缝里;一条缝最多撑开 0.12 个字(再多,行和行之间就忽松忽紧) */
          const extra = clamp((W - nat) / (j - i - 1), -fs * 0.08, fs * 0.12);
          let x = l;
          for (let k = i; k < j; k++) { tx[k] = x; ty[k] = y; on[k] = 1; x += toks[k].w + toks[k].glue * fs + extra; }
          last = [i, j, l];
          n += j - i; i = j; used = true;
        }
        if (used) lines++;
      }
      /* 最后一行:不拉齐,停在句号上(这一行里没有句号就算了) */
      const [a, b, l] = last;
      let end = b;
      for (let k = b - 1; k > a; k--) if (toks[k].stop) { end = k + 1; break; }
      let x = l;
      for (let k = a; k < b; k++) { if (k >= end) { on[k] = 0; n--; } else { tx[k] = x; x += toks[k].w + toks[k].glue * fs; } }
    };
    const next = (now: number) => {
      old = [];
      for (let k = 0; k < toks.length; k++) if (al[k] > 0.05) old.push({ s: toks[k].s, x: cx[k], y: cy[k], head: toks[k].head, a: al[k] });
      order = (order + 1) % LIST.length; toks = tokens(order); alloc(); measure(); al.fill(1); swT = now; since = 0;
    };
    let lastSize = 0, want = false;
    return {
      enter() { since = 0; },
      click() { want = true; },
      resize() { lastSize = 0; },
      frame(t, dt, now) {
        const resized = fit(c, ctx, 1, 1800);
        if (resized || ctx.size !== lastSize) { lastSize = ctx.size; if (!cx.length) { alloc(); al.fill(1); } measure(); seen.fill(0); }
        /* 自己换内容:开演后每 4.4 秒一次;鼠标在上面时不换(在看) */
        if (t >= 0 && !ctx.reduced && !ctx.over) since += dt;
        if (want || since > 4.4) { want = false; next(now); }
        const S = ctx.size / 2;
        layout((ctx.p.x + 1) * S, (ctx.p.y + 1) * S, ctx.k * ctx.size * 0.085);
        const f = 1 - Math.exp(-dt * 13), fa = 1 - Math.exp(-dt * 9);
        const sc = c.width / ctx.size;
        g.setTransform(sc, 0, 0, sc, 0, 0);
        g.clearRect(0, 0, ctx.size, ctx.size);
        /* 文本框线 */
        g.save(); g.translate(S, S); g.scale(S, S); g.lineWidth = 1 / S; g.strokeStyle = ctx.ink; g.globalAlpha = 0.16; g.stroke(frame);
        if (ctx.k > 0.01) { g.globalAlpha = 0.22 * ctx.k; g.beginPath(); g.arc(ctx.p.x, ctx.p.y, ctx.k * 0.17, 0, 7); g.stroke(); }
        g.restore();
        g.textBaseline = 'top'; g.fillStyle = ctx.ink;
        const top = (BOX.y0 + 1) * S, hgt = (BOX.y1 - BOX.y0) * S, sw = now - swT;
        const at = (y: number) => sw - ((y - top) / hgt) * WAVE;
        const swapping = sw < WAVE + OUT + IN + 0.05;
        for (const head of [false, true]) {
          g.font = font(head);
          for (let k = 0; k < toks.length; k++) {
            const tk = toks[k];
            if (tk.head !== head) continue;
            if (on[k] && !seen[k]) { cx[k] = tx[k]; cy[k] = ty[k]; seen[k] = 1; }
            if (on[k]) {
              /* 挪得近(同一行里让一让):滑过去;挪得远(换行了):不从别的字上面穿过去,原地淡掉、在新位置淡出来 */
              if (Math.abs(ty[k] - cy[k]) > 1 || Math.abs(tx[k] - cx[k]) > fs * 3) { if (al[k] > 0.3 && Math.abs(ty[k] - cy[k]) > 1) al[k] *= 0.2; cx[k] = tx[k]; cy[k] = ty[k]; }
              else cx[k] += (tx[k] - cx[k]) * f;
            } else if (!seen[k]) { al[k] = 0; continue; } else seen[k] = al[k] > 0.02 ? 1 : 0;
            al[k] += ((on[k] ? 1 : 0) - al[k]) * fa;
            if (al[k] < 0.015) continue;
            const a = al[k] * edge((cx[k] + tk.w / 2) / S - 1, (cy[k] + fs * 0.56) / S - 1, head) * (swapping ? clamp((at(cy[k]) - OUT) / IN) : 1);
            if (a < 0.01) continue;
            g.globalAlpha = a;
            g.fillText(tk.s, cx[k], cy[k]);
          }
          if (swapping) for (const o of old) {
            if (o.head !== head) continue;
            const a = o.a * edge(o.x / S - 1, (o.y + fs * 0.56) / S - 1, head) * (1 - clamp(at(o.y) / OUT));
            if (a < 0.01) continue;
            g.globalAlpha = a;
            g.fillText(o.s, o.x, o.y);
          }
        }
        if (!swapping && old.length) old = [];
        g.globalAlpha = 1;
        const title = [...LIST[order].t];
        ctx.read(`${fs} / ${lh} · ${lines} 行`);
        ctx.rows([
          ['文章', title.length > 15 ? `${title.slice(0, 14).join('')}…` : title.join('')],
          ['字', `${fs} / ${lh} · 两级字重`],
          ['行 · 字', `${lines} 行 · ${n} 字`, 'm'],
          ['规矩', '两端对齐 · 避头尾 · 标点挤压'],
          ['试试', coarse ? '点一下:换一篇' : '移动:字绕开 · 点击换一篇', 'hint m'],
        ]);
      },
    };
  },
};
