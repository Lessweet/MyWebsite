/* V6 首页的作品列表(2026-12-23 用户:其他几个作品都展示出来)。
   - 前三条沿用 ../home/works;第二条补上线上版已有的「公益主题 H5」两张图
   - 网易时期的作品只在本机有:数据和图都在 site/private/(.gitignore,不进仓库),文件不在就自动是空的,线上不会出现
   - 最后一条「运营视觉活动设计」照线上版(main)补上 */
import { WORKS as BASE, type Work } from '../home/works';

export type { Work };

const priv = import.meta.glob('../../../private/hidden-works.ts', { eager: true }) as Record<string, { HIDDEN_WORKS?: Work[] }>;
const HIDDEN: Work[] = (Object.values(priv)[0]?.HIDDEN_WORKS ?? []).map((w) => ({
  ...w,
  /* 图在 site/private/gallery/,开发服务器直接从 site/ 根目录读 */
  gallery: w.gallery?.map((g) => ({ ...g, src: g.src.replace('writing/assets/works/gallery/', 'private/gallery/') })),
}));

const G = 'writing/assets/works/gallery/';

export const WORKS: Work[] = [
  ...BASE.map((w) => (w.title === 'AI 辅助生成视觉设计'
    /* 原来的第一张(四宫格总览:AI 创意海报 / UI 视觉辅助 / 生成式 UI / Co Design)挪到最后,当作收尾(2026-12-23 用户) */
    ? { ...w, gallery: [...(w.gallery ?? []).slice(1), { src: `${G}ai-visual-h5-1.webp?v=1`, tint: '#EAF0FC' }, { src: `${G}ai-visual-h5-2.webp?v=3`, tint: '#EAF0FC' }, ...(w.gallery ?? []).slice(0, 1)] }
    : w)),
  ...HIDDEN,
  {
    date: '2022 – 2024',
    title: '运营视觉活动设计',
    summary: '为创作者激励活动做运营视觉：拉新 H5 用合伙人等级激励持续参与，创作周报用手绘插画让数据更轻松易读。',
    gallery: [{ src: `${G}ops-visual-1.webp?v=1`, tint: '#EAF0FC' }],
  },
];
