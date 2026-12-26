import type { CSSProperties } from 'react';
import { RAW } from './brand-glyphs';

/* 顶栏左上角的字标:用用户公众号封面 skill 里那套 Figma「字体」的字形拼成 TOREN
   (2026-12-25 用户:左上角字标改成我写作 skill 中 Figma 字体里的图形,拼成 TOREN)。
   拼法照 skill 里 hero.html 的 buildWordmark:每个字形按自己的墨迹宽度排,字距 4,em 盒高 171,各自的 dy 让它在盒里上下居中。
   宽度是在浏览器里用 getBBox 量好写死的 —— 不在运行时量,免得字标先空一下再出来。 */
const EM = 171;
const TRACK = 4;
export const INK: Record<string, number> = { T: 133, O: 146.87, R: 122, E: 92.18, N: 108.11 };

let pen = 0;
export const LAY = [...'TOREN'].map((k) => { const x = pen; pen += INK[k] + TRACK; return { k, x, dy: RAW[k].dy, d: RAW[k].d }; });
const WIDTH = +(pen - TRACK).toFixed(2);
/* 页尾那个大的也用这一套(Foot.tsx):宽、墨迹的上沿和高(O 最高:从 1 到 170) */
export const WM_W = WIDTH;
export const WM_TOP = 1;
export const WM_H = 169;

export function Wordmark({ className = 'wm' }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox={`0 0 ${WIDTH} ${EM}`}>
      {LAY.map((g, i) => (
        <g key={g.k} transform={`translate(${g.x} ${g.dy})`}>
          <path d={g.d} style={{ '--i': i } as CSSProperties} />
        </g>
      ))}
    </svg>
  );
}
