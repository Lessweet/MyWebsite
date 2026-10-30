import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/* 大纲模式(2026-10-31 用户):只在本地测试版出现,右下角一颗开关。
   打开后叠一层紫红色的页面网格(宽屏 8 列、单列 4 列,槽 16),每个元素描一圈紫红边,
   并在页面上标出几个关键间距的数值(从页面实际位置量出来,窗口变化时重算)。
   开关状态存 sessionStorage,刷新后保持。样式见 simple.css .ol-* */
const KEY = 'dev-outline';

/* 断点说明(Tailwind;和 simple.css 里的断点一一对应,改断点时这里同步改)。悬停大纲按钮时显示,当前档高亮 */
const BREAKPOINTS: { min: number; name: string; rule: string }[] = [
  { min: 0, name: '< 640', rule: '单列 · 卡片上下排 · 封面一列 · 边距 16' },
  { min: 640, name: 'sm 640', rule: '单列 · 卡片上下排 · 封面一列 · 边距 32' },
  { min: 768, name: 'md 768', rule: '单列 · 卡片上下排 · 封面两列' },
  { min: 1024, name: 'lg 1024', rule: '两栏 · 卡片左右排 · 封面一列 · 正文 3 列' },
  { min: 1280, name: 'xl 1280', rule: '两栏 · 卡片左右排 · 封面两列 · 正文 3 列' },
];

/* 一条标注:竖向(v)或横向(h)的尺寸线,label 写数值 */
type Mark = { dir: 'v' | 'h'; x: number; y: number; len: number; label: string };

function measure(): Mark[] {
  const marks: Mark[] = [];
  const sy = window.scrollY;
  const box = (el: Element | null) => (el ? el.getBoundingClientRect() : null);
  const v = (x: number, top: number, bottom: number, name: string) => {
    const len = Math.round(bottom - top);
    if (len > 0) marks.push({ dir: 'v', x, y: top + sy, len, label: `${name} ${len}` });
  };
  const h = (y: number, left: number, right: number, name: string) => {
    const len = Math.round(right - left);
    if (len > 0) marks.push({ dir: 'h', x: left, y: y + sy, len, label: `${name} ${len}` });
  };

  /* 网格:页面边距、槽、列宽(量第 1、2 列) */
  const cols = [...document.querySelectorAll('.ol-grid i')]
    .filter((i) => getComputedStyle(i).display !== 'none')
    .map((i) => i.getBoundingClientRect());
  const intro = box(document.querySelector('.intro-col'));
  /* 窗口宽度(整条通栏)+ 所在断点,放在网格三项下面一行 */
  const vw = document.documentElement.clientWidth;
  const bp = BREAKPOINTS.filter((b) => window.innerWidth >= b.min).pop()!;
  marks.push({ dir: 'h', x: 0, y: 30, len: vw, label: `窗口 ${window.innerWidth} · ${bp.name}` });
  /* 网格三项放在页面最顶上(字标上方),不压内容 */
  if (cols.length > 1) {
    h(10 - sy, 0, cols[0].left, '边距');
    h(10 - sy, cols[0].left, cols[0].right, '列宽');
    h(10 - sy, cols[0].right, cols[1].left, '槽');
  }

  const works = [...document.querySelectorAll<HTMLElement>('.works > .work')];
  works.slice(0, 2).forEach((w, i) => {
    const rule = box(w.querySelector('.work-rule'));
    const year = box(w.querySelector('.work-year'));
    const title = box(w.querySelector('.work-title'));
    const sum = box(w.querySelector('.work-summary'));
    const cover = box(w.querySelector('.work-cover'));
    if (!rule || !year || !title) return;
    /* 线上方:介绍区底 / 上一条作品底 → 这条线 */
    const prev = i === 0 ? intro : box(works[i - 1]);
    const lx = rule.left + 6;
    if (prev) v(lx + (i === 0 ? 0 : 0), prev.bottom, rule.top, '线上方');
    if (i > 0) return;   /* 作品内部的间距只标第一条 */
    v(lx, rule.bottom, year.top, '线→日期');
    v(lx + 70, year.bottom, title.top, '日期→标题');
    if (sum) v(lx + 160, title.bottom, sum.top, '标题→简介');
    if (cover) {
      /* 封面在文字旁边(卡片左右排)才标「线→封面」;上下排时封面在简介下面,这项没有意义 */
      if (Math.abs(cover.top - title.top) < 4) v(cover.left + 6, rule.bottom, cover.top, '线→封面');
      const items = [...w.querySelectorAll('.work-cover > .sc-pane, .work-cover > .gl-item')].map((e) => e.getBoundingClientRect());
      if (items.length > 1) {
        const a = items[0];
        const b = items[1];
        if (Math.abs(a.top - b.top) < 2) h(a.top + 20, a.right, b.left, '图缝');
        else v(a.left + 40, a.bottom, b.top, '图缝');
      }
    }
  });
  return marks;
}

export default function DevOutline() {
  const [on, setOn] = useState(() => {
    try {
      return sessionStorage.getItem(KEY) === '1';
    } catch {
      return false;
    }
  });
  const [marks, setMarks] = useState<Mark[]>([]);
  const [vw, setVw] = useState(() => window.innerWidth);
  useEffect(() => {
    const on = () => setVw(window.innerWidth);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  const current = BREAKPOINTS.filter((b) => vw >= b.min).pop()!;

  useEffect(() => {
    document.documentElement.classList.toggle('outline-mode', on);
    try {
      sessionStorage.setItem(KEY, on ? '1' : '0');
    } catch {
      /* 取不到 storage 时只是不记忆 */
    }
    if (!on) {
      setMarks([]);
      return;
    }
    /* 网格层先渲染出来再量;入场动画会让元素上浮几像素,稍后再量一次;窗口 / 内容尺寸变化时重量 */
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setMarks(measure()));
    };
    update();
    const late = window.setTimeout(update, 2500);
    const ro = new ResizeObserver(update);
    ro.observe(document.body);
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(late);
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [on]);

  return createPortal(
    <>
      {on && (
        <div aria-hidden="true" className="ol-grid">
          {Array.from({ length: 8 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
      )}
      {on && (
        <div aria-hidden="true" className="ol-marks">
          {marks.map((m, i) => (
            <div
              className={`ol-mark ol-mark-${m.dir}${m.len < 60 ? ' ol-mark-short' : ''}`}
              key={i}
              style={m.dir === 'v' ? { left: m.x, top: m.y, height: m.len } : { left: m.x, top: m.y, width: m.len }}
            >
              <span>{m.label}</span>
            </div>
          ))}
        </div>
      )}
      <button
        aria-label="大纲模式:显示网格、元素边框和关键间距"
        aria-pressed={on}
        className="ol-toggle"
        onClick={() => setOn((v) => !v)}
        title="大纲模式"
        type="button"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <rect height="16" rx="1.5" width="16" x="4" y="4" />
          <path d="M9.3 4v16M14.7 4v16" />
        </svg>
        {/* 悬停提示:当前窗口宽度落在哪个断点、各断点下的布局 */}
        <span className="ol-tip" role="tooltip">
          <b>
            窗口 {vw}px · {current.name}
          </b>
          {BREAKPOINTS.map((b) => (
            <span className={b === current ? 'is-on' : undefined} key={b.min}>
              <i>{b.name}</i>
              {b.rule}
            </span>
          ))}
        </span>
      </button>
    </>,
    document.body,
  );
}
