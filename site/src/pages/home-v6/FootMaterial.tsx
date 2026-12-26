import { useEffect, useRef } from 'react';
import { mountDots } from './dots';
import SkillCursors from './SkillCursors';

/* 页尾第三张:材质字(2026-12-26 用户:design-gallery 字体页里的 MATERIAL Signal「有很多字体材质,也拿过来拼成尾部的字体 banner」)。
   每个字母是一张 3D 材质渲染图:T 彩虹像素、O 水磨石、R 黏土、E 粉色充气、N 绿色充气。图在 docs/writing/assets/works/brand-mat/。
   这套素材里 T / O / R 各只有一种材质,所以现在只拼得出这一套;要「多几套」得先有别的材质的 T O R E N 图。
   大小、对齐和另外两张共用 foot.css 的 --foot-k;滑进来时五个字一个个弹出来(和彩色那张同一条弹簧曲线),之后各自慢慢浮 */
const SRC = 'writing/assets/works/brand-mat/';
/* w:宽高比(原图);h:相对行高;y:上下错开;r:歪多少;ml:和前一个字叠多少(相对行高) */
const LETTERS = [
  { k: 't', w: 255 / 300, h: 1.0, y: 0.02, r: -7, ml: 0 },
  { k: 'o', w: 271 / 300, h: 0.96, y: -0.05, r: 5, ml: -0.1 },
  { k: 'r', w: 238 / 300, h: 1.02, y: 0.05, r: -4, ml: -0.08 },
  { k: 'e', w: 191 / 220, h: 0.98, y: -0.03, r: 6, ml: -0.1 },
  { k: 'n', w: 195 / 220, h: 1.0, y: 0.04, r: -5, ml: -0.1 },
];

export default function FootMaterial({ live }: { live: boolean }) {
  const foot = useRef<HTMLElement>(null);
  const dots = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!foot.current || !dots.current) return;
    return mountDots(dots.current, foot.current, () => document.querySelector<HTMLElement>('.v6')?.dataset.hero === 'plain', 0.14);
  }, []);
  return (
    <footer className="foot mt" ref={foot}>
      <canvas aria-hidden="true" className="foot-dots" ref={dots} />
      <a aria-label="Toren,回到顶部" className="foot-logo" href="#top">
        <span aria-hidden="true" className="mt-art" data-on={live ? '' : undefined}>
          {LETTERS.map((l, i) => (
            <span className="mt-l" key={l.k} style={{ ['--w' as string]: l.w, ['--h' as string]: l.h, ['--y' as string]: l.y, ['--r' as string]: `${l.r}deg`, ['--ml' as string]: l.ml, ['--i' as string]: i }}>
              <img alt="" decoding="async" draggable={false} loading="lazy" src={`${SRC}${l.k}.png`} />
            </span>
          ))}
        </span>
        <SkillCursors look="mat" on={live} targets=".mt-l img" />
      </a>
    </footer>
  );
}
