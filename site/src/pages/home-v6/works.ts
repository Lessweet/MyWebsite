/* V6 首页的作品列表(2026-12-23 用户:其他几个作品都展示出来)。
   - 前三条沿用 ../home/works;第二条补上线上版已有的「公益主题 H5」两张图
   - 网易时期的作品只在本机有:数据和图都在 site/private/(.gitignore,不进仓库),文件不在就自动是空的,线上不会出现
   - 最后一条「运营视觉活动设计」照线上版(main)补上 */
import { WORKS as BASE, type Work as BaseWork } from '../home/works';

/* brief:V6 用的短简介(2026-12-25 用户:作品简介控制在 2 行以内,放到标题下方)。
   电脑上文字栏 616 宽,两行大约 75 个汉字 —— 原来的简介有三四行,这里各压成一两句;原文没有动,还在 ../home/works 和 site/private 里(线上版在用)。
   网易时期那几条的短简介和它们的数据放在一起(site/private/hidden-works.ts),不进这个仓库 */
/* briefS:手机上用的更短一版 —— 手机一行只有 20 个字左右,两行就是三十七八个字,brief 在手机上会排成 4 行 */
export type Work = BaseWork & { brief?: string; briefS?: string };
const BRIEF_S: Record<string, string> = {
  '公众号 AI 设计内容': '把公众号写作做成 Claude Code 工作流：选题、起稿、排版、封面，各是一个 skill。',
  'AI 辅助生成视觉设计': '用 AI 做 App 视觉：海报、图标、动效多方向出稿，界面直接生成，再沉淀成 Skill。',
  'AI 语音聊天产品设计': 'Hello Chat：点一下就开口聊的 AI 语音 App，从体验到视觉、动效整套设计。',
};
const BRIEF: Record<string, string> = {
  '公众号 AI 设计内容': '把公众号「AI设计师阿东」的写作做成一套 Claude Code 工作流：从找选题、起稿到排版、发布，每一步都是一个 skill；封面、icon、banner 这些视觉也成套做成了 skill。',
  'AI 辅助生成视觉设计': '把 AI 用进 App 视觉设计：海报、字体、拟物图标和动效用 ChatGPT Image2、即梦等多方向出稿；界面用 Claude Code、Figma Make 直接生成，再沉淀成 Design Skill。',
  'AI 语音聊天产品设计': 'Hello Chat 是一款 AI 语音聊天 App：点一下就能开口聊，可切换声音角色、中英文对话。我负责从产品体验、交互到视觉和动效的整套设计。',
};

const priv = import.meta.glob('../../../private/hidden-works.ts', { eager: true }) as Record<string, { HIDDEN_WORKS?: Work[] }>;
const HIDDEN: Work[] = (Object.values(priv)[0]?.HIDDEN_WORKS ?? []).map((w) => ({
  ...w,
  /* 图在 site/private/gallery/,开发服务器直接从 site/ 根目录读 */
  gallery: w.gallery?.map((g) => ({ ...g, src: g.src.replace('writing/assets/works/gallery/', 'private/gallery/') })),
}));

/* 2026-12-29 用户:「V6 继续加几个我的实际作品」。两个新项目的仓库都是私有的,数据和截图先和网易那几条一样只放本机(site/private/new-works.ts),
   文件不在就是空的;按时间排在最前面 */
const fresh = import.meta.glob('../../../private/new-works.ts', { eager: true }) as Record<string, { NEW_WORKS?: Work[] }>;
const NEW: Work[] = Object.values(fresh)[0]?.NEW_WORKS ?? [];

const G = 'writing/assets/works/gallery/';

export const WORKS: Work[] = [
  ...NEW,
  ...BASE.map((w): Work => ({ ...w, brief: BRIEF[w.title], briefS: BRIEF_S[w.title] })).map((w) => (w.title === 'AI 辅助生成视觉设计'
    /* 原来的第一张(四宫格总览:AI 创意海报 / UI 视觉辅助 / 生成式 UI / Co Design)挪到最后,当作收尾(2026-12-23 用户) */
    ? { ...w, gallery: [2, 1, 3, 0].map((k) => (w.gallery ?? [])[k]).filter(Boolean) }   /* 两张粉色 H5 的(ai-visual-h5-1 / -2)2026-12-26 用户删了,图片文件还在 */   /* 顺序是 2026-12-26 用户排的:两台手机那张第一,四格目录那张第四 */
    : w)),
  ...HIDDEN,
  {
    date: '2022 – 2024',
    title: '运营视觉活动设计',
    summary: '为创作者激励活动做运营视觉：拉新 H5 用合伙人等级激励持续参与，创作周报用手绘插画让数据更轻松易读。',
    briefS: '创作者激励活动的运营视觉：拉新 H5 做合伙人等级，创作周报用手绘插画讲数据。',
    gallery: [{ src: `${G}ops-visual-1.webp?v=1`, tint: '#EAF0FC' }],
  },
];
