import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { mountDots } from './dots';
import SkillCursors from './SkillCursors';
import { INK } from './Wordmark';
import { RAW } from './brand-glyphs';
import './banner.css';

/* 页尾的第二张:每个字都垫在一块不一样的图形上(2026-12-26 用户:页尾可以做成 banner 形式,再做一版;参考是一张五颜六色的拼贴字标)。
   和线条版(Foot.tsx)是一个横滑 banner 里的两张(FootPair.tsx)—— 用户:「两版用横排的方式出现」「换回之前那两版横滑 banner 切换」。
   中间试过「同一处一个字一个字地换成另一身」,用户:算了。别再做成逐字换装。
   - 五个字还是顶栏那套字形(brand-glyphs),这里是实心的;颜色是那几只光标的色 + 一块米白
   - 图形互相压着一点、高低和歪斜都不一样
   - 平时各自慢慢浮;鼠标在这一张里动,每块按自己的远近和快慢跟着挪一点(不放大、不转) */
const W = 1200, H = 440, EM = 171;

/* 花边圆:半径随角度起伏的一圈 */
function scallop(r: number, n: number, amp: number) {
  let d = '';
  for (let i = 0; i < 240; i++) {
    const a = (i / 240) * Math.PI * 2, q = r * (1 + amp * Math.cos(n * a));
    d += `${i ? 'L' : 'M'}${(Math.cos(a) * q).toFixed(1)} ${(Math.sin(a) * q).toFixed(1)}`;
  }
  return d + 'Z';
}
const SCALLOP = scallop(132, 12, 0.075);
const BURST = scallop(128, 8, 0.16);

/* 垫在字后面的图形,七种;都以 (0, 0) 为中心 */
const SHAPES: Record<string, (fill: string) => JSX.Element> = {
  scallop: (f) => <path d={SCALLOP} fill={f} />,
  burst: (f) => <path d={BURST} fill={f} />,
  square: (f) => <rect fill={f} height="264" width="250" x="-125" y="-132" />,
  circle: (f) => <circle fill={f} r="138" />,
  arch: (f) => <path d="M-108 140V-38a108 108 0 0 1 216 0V140Z" fill={f} />,
  diamond: (f) => <rect fill={f} height="216" rx="10" transform="rotate(45)" width="216" x="-108" y="-108" />,
  quatre: (f) => <g fill={f}><circle cx="-62" cy="-62" r="84" /><circle cx="62" cy="-62" r="84" /><circle cx="-62" cy="62" r="84" /><circle cx="62" cy="62" r="84" /><rect height="150" width="150" x="-75" y="-75" /></g>,
};
const GRAD = 'url(#bn-grad)', CREAM = '#F3F0E8';
type Look = [shape: string, fill: string, ink: string];
type Piece = { k: string; x: number; y: number; rot: number; s: number; depth: number; looks: Look[] };
/* 顺序就是叠放顺序(后面的压前面的);x / y 是图形的中心。
   looks:这个字轮着换的四身(图形 / 底色 / 字色),在场时一块一块地换(见下面 FootBanner) */
/* 2026-12-26 用户:不要出现白色图形、和黑色文字 → 图形只用彩色,字只用白 / 米白 / 彩色。
   同一天:同一个配色、同一种图形不要同时出现 → looks 按「套」竖着看:第 n 套里五个字的图形、底色都各不相同;换的时候整套一起换(见下面) */
const PIECES: Piece[] = [
  { k: 'O', x: 392, y: 172, rot: -5, s: 1.02, depth: 6, looks: [['square', '#3B2BF5', '#FFFFFF'], ['quatre', '#FF2F7E', CREAM], ['scallop', '#FF2F7E', '#FFCD29'], ['circle', '#22D97A', '#3B2BF5']] },
  { k: 'E', x: 826, y: 190, rot: 6, s: 1.0, depth: 9, looks: [['arch', GRAD, '#FFFFFF'], ['burst', '#FFCD29', '#F24E1E'], ['circle', '#0D99FF', '#FFFFFF'], ['square', '#FF2F7E', CREAM]] },
  { k: 'T', x: 168, y: 236, rot: -9, s: 0.92, depth: 16, looks: [['scallop', '#22D97A', '#3B2BF5'], ['circle', '#F24E1E', '#FFFFFF'], ['diamond', '#FFCD29', '#9747FF'], ['arch', '#FFCD29', '#9747FF']] },
  { k: 'R', x: 610, y: 282, rot: 7, s: 0.98, depth: 20, looks: [['circle', '#FF2F7E', '#FFCD29'], ['arch', '#9747FF', '#FFCD29'], ['quatre', '#22D97A', '#FFFFFF'], ['burst', '#F24E1E', '#FFFFFF']] },
  { k: 'N', x: 1034, y: 232, rot: -6, s: 0.86, depth: 13, looks: [['quatre', '#FFCD29', '#F24E1E'], ['square', '#0D99FF', '#FFFFFF'], ['burst', '#F24E1E', '#FFFFFF'], ['scallop', '#0D99FF', '#FFFFFF']] },
];

/* 每套图形实际占到的左右边界(画布单位,在页面里量的)。2026-12-26 用户:「页尾的展示区域怎么还是没有左右对齐」——
   四套图形外形不同,最左最右伸到哪儿也不同;画布按当前这套裁,两边才正好贴着内容栏。换套是在五个都缩没了的那一下,看不出跳 */
const FIT: [number, number][] = [[6, 1196], [10, 1174], [-8, 1198], [39, 1191]];
const POP = 'TRNOE';      // 弹出来的先后(不是从左到右)

const SWAP = 'RTENO';      // 一套里五块动的先后(左右跳着来)
const EVERY = 4500;        // 每隔多久整套换一次(毫秒)

/* live:这张滑进来了(FootPair 给)。进来时五块嘭地弹出来(banner.css);之后在场期间,每隔一会儿整套换一身:
   五块接连缩下去(前后只差几十毫秒)→ 全没了的那一下换成下一套图形和颜色 → 接连嘭地弹出来。
   2026-12-26 用户:图形和颜色的变化要在它自身的动效里切换,不要划出来才换;后来:不要一个字一个字切,要连续一套一起切 —— 所以新旧两套不会混在场上 */
export default function FootBanner({ live = false }: { live?: boolean }) {
  const [set, setSet] = useState(0);
  const sw = useRef<(SVGGElement | null)[]>([]);
  useEffect(() => {
    if (!live || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let dead = false;
    const order = [...SWAP].map((k) => PIECES.findIndex((p) => p.k === k));
    const tick = () => {
      if (document.hidden) return;
      const outs = order.map((i, n) => sw.current[i]?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08, 0.9)', offset: 0.3 }, { transform: 'scale(0) rotate(-30deg)' }], { duration: 280, delay: n * 60, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)', fill: 'both' }));
      const last = outs[outs.length - 1];
      if (!last) return;
      last.finished.then(() => {
        if (dead) { outs.forEach((a) => a?.cancel()); return; }
        setSet((n) => (n + 1) % 4);
/* 弹出来用一条弹簧曲线(banner.css 的 --spring),一段到底,不分段 */
        const spring = getComputedStyle(sw.current[order[0]]!).getPropertyValue('--spring').trim() || 'ease-out';
        order.forEach((i, n) => sw.current[i]?.animate([{ transform: 'scale(0) rotate(24deg)' }, { transform: 'scale(1) rotate(0deg)' }], { duration: 1000, delay: 60 + n * 90, easing: spring, fill: 'backwards' }));
        outs.forEach((a) => a?.cancel());
      }).catch(() => {});
    };
    let timer = 0;
    const start = window.setTimeout(() => { tick(); timer = window.setInterval(tick, EVERY); }, 2600);      // 等进场那一轮弹完、停一下再开始
    return () => { dead = true; clearTimeout(start); clearInterval(timer); };
  }, [live]);
  const foot = useRef<HTMLElement>(null);
  const dots = useRef<HTMLCanvasElement>(null);
  const art = useRef<SVGSVGElement>(null);
  useEffect(() => (dots.current && foot.current ? mountDots(dots.current, foot.current, () => document.querySelector<HTMLElement>('.v6')?.dataset.hero === 'plain', 0.14) : undefined), []);
  useEffect(() => {
    const box = foot.current, svg = art.current;
    if (!box || !svg) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const r = box.getBoundingClientRect();
      svg.style.setProperty('--px', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
      svg.style.setProperty('--py', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
    };
    const leave = () => { svg.style.setProperty('--px', '0'); svg.style.setProperty('--py', '0'); };
    box.addEventListener('pointermove', move); box.addEventListener('pointerleave', leave);
    return () => { box.removeEventListener('pointermove', move); box.removeEventListener('pointerleave', leave); };
  }, []);
  return (
    <footer className="foot bn" ref={foot}>
      <canvas aria-hidden="true" className="foot-dots" ref={dots} />
      <a aria-label="Toren,回到顶部" className="foot-logo" href="#top">
        <svg aria-hidden="true" className="bn-art" data-on={live ? '' : undefined} ref={art} viewBox={`${FIT[set][0]} ${(H - (H * (FIT[set][1] - FIT[set][0])) / W) / 2} ${FIT[set][1] - FIT[set][0]} ${(H * (FIT[set][1] - FIT[set][0])) / W}`}>
          <defs>
            <linearGradient id="bn-grad" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#9747FF" /><stop offset="0.55" stopColor="#F24E1E" /><stop offset="1" stopColor="#FF8A3D" /></linearGradient>
            {/* 鼓起来的受光:把轮廓糊开当高度图 → 漫反射(整体明暗)× 原色 + 一点镜面高光;大的给图形,小的给字 */}
            {[['bn-puff', 9, 7], ['bn-puff-s', 4, 5], ['bn-puff-xs', 2.6, 3.4]].map(([id, blur, h]) => (
              <filter colorInterpolationFilters="sRGB" height="130%" id={id as string} key={id} width="130%" x="-15%" y="-15%">
                <feGaussianBlur in="SourceAlpha" result="b" stdDeviation={blur} />
                <feDiffuseLighting diffuseConstant="1.16" in="b" lightingColor="#fff" result="d" surfaceScale={h}><feDistantLight azimuth="235" elevation="60" /></feDiffuseLighting>
                <feComposite in="SourceGraphic" in2="d" k1="1" k2="0" k3="0" k4="0" operator="arithmetic" result="lit" />
                <feSpecularLighting in="b" lightingColor="#fff" result="s" specularConstant="1" specularExponent="34" surfaceScale={h}><feDistantLight azimuth="235" elevation="48" /></feSpecularLighting>
                <feComposite in="s" in2="lit" k1="0" k2="0.5" k3="1" k4="0" operator="arithmetic" result="sum" />
                <feComposite in="sum" in2="SourceAlpha" operator="in" />
              </filter>
            ))}
          </defs>
          {PIECES.map((p, i) => (
            <g key={p.k} transform={`translate(${p.x} ${p.y})`}>
              <g className="bn-pc" style={{ '--k': p.depth, '--t': `${[1.15, 0.55, 0.85, 0.35, 1.5][i]}s`, '--r': `${p.rot}deg` } as CSSProperties}>
                <g className="bn-fl">
                  <g className="bn-sw" ref={(el) => { sw.current[i] = el; }} style={{ '--i': POP.indexOf(p.k) } as CSSProperties}>
                  {/* 轻拟物(2026-12-26 用户:第二套全部做成轻拟物 3D 的材质感):每块有一圈厚度(下面垫一份压暗的当侧面)、
                      正面是鼓起来的(滤镜按轮廓算出受光:左上亮、右下暗,加一点高光);字也一样,浮在图形上面一层。不加投影 */}
                  <g transform="translate(0 13)">{SHAPES[p.looks[set][0]](p.looks[set][1])}<g opacity="0.34">{SHAPES[p.looks[set][0]]('#000')}</g></g>
                  <g filter="url(#bn-puff)">{SHAPES[p.looks[set][0]](p.looks[set][1])}</g>
                  <g transform={`scale(${p.s}) translate(${-INK[p.k] / 2} ${-EM / 2})`}>
                    <g transform={`translate(0 ${RAW[p.k].dy + 6})`}><path d={RAW[p.k].d} fill={p.looks[set][2]} /><path d={RAW[p.k].d} fill="#000" opacity="0.38" /></g>
                    <path d={RAW[p.k].d} fill={p.looks[set][2]} filter="url(#bn-puff-s)" transform={`translate(0 ${RAW[p.k].dy})`} />
                  </g>
                  </g>
                </g>
              </g>
            </g>
          ))}
        </svg>
        <SkillCursors look="puff" on={live} targets=".bn-sw" />
      </a>
    </footer>
  );
}
