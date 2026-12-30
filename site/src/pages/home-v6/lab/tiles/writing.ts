/* 文章数据只在本机有(线上不放文章,site/src/content/ 不进 main 的仓库)→ 有就读,没有就是空的,和 works.ts 读 private/ 一个办法(2026-12-31)。
   这一片是被否掉的备查版(?hero=lab / ?hero=mark),线上没有文章时它是空的 */
type Art = { title: string; date: string; excerpt: string; cardCover?: string; draft?: boolean; unlisted?: boolean };
const ARTICLES: Art[] = (Object.values(import.meta.glob('../../../../content/articles.ts', { eager: true }))[0] as { ARTICLES?: Art[] } | undefined)?.ARTICLES ?? [];
import type { Tile } from '../runtime';

/* Writing:公众号最近几篇的真封面 + 真标题,一篇一篇换(封面叠化,标题的字一个一个升上来)。
   鼠标:进来一次换下一篇。 */
const LIST = ARTICLES.filter((a) => a.cardCover && !a.draft && !a.unlisted).slice(0, 5)
  .map((a) => ({ title: a.title.replace(/\s*[｜|]\s*/g, '｜'), date: a.date.replace(/-/g, '.'), cover: `writing/${a.cardCover}` }));
/* 拆成「不能断开」的小段:中文一个字一段,英文 / 数字整词一段,标点跟着前一段 */
const split = (s: string) => s.match(/[A-Za-z0-9][A-Za-z0-9.'-]*[，。、：；！？,.:]?\s?|[^A-Za-z0-9][，。、：；！？｜]?\s?/g) || [s];
export const writing: Tile = {
  id: 'writing', medium: 'Writing', tool: '公众号', roles: [2],
  mount(ctx) {
    const box = document.createElement('div');
    box.className = 't-write';
    box.innerHTML = '<div class="t-write-cv"><img alt="" draggable="false"><img alt="" draggable="false"></div><p class="t-write-t"></p><p class="t-write-d"><i></i><span></span></p>';
    ctx.el.appendChild(box);
    const imgs = [...box.querySelectorAll('img')] as HTMLImageElement[];
    const tEl = box.querySelector('.t-write-t') as HTMLElement, dEl = box.querySelector('.t-write-d span') as HTMLElement;
    let cur = -1, want = 0, mark = 0, top = 0;
    const show = (i: number) => {
      cur = i;
      const a = LIST[i % LIST.length];
      if (!a) return;
      top = 1 - top;                                         // 两张图轮流在上面,叠化着换
      imgs[top].src = a.cover; imgs[top].classList.add('on'); imgs[1 - top].classList.remove('on');
      tEl.innerHTML = split(a.title).map((w, k) => `<span style="--k:${k}">${w.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>`).join('');
      dEl.textContent = a.date;
      box.classList.remove('in'); void box.offsetWidth; box.classList.add('in');
    };
    show(0);
    let lit = false;
    return {
      enter() { want = cur + 1; },
      frame(t) {
        const now = ctx.h > 0.6 || ctx.over;
        if (now && !lit && !ctx.over) want = cur + 1;        // 轮到它亮起来的那一下,换一篇
        lit = now;
        if (ctx.over && t - mark > 3) want = cur + 1;        // 鼠标一直停在上面:3 秒一篇
        if (want !== cur) { mark = t; show(want); }
      },
    };
  },
};
