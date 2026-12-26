import type { Look } from './runtime';
import { vector } from './looks/vector';
import { material } from './looks/material';
import { motion } from './looks/motion';
import { type } from './looks/type';
import { code } from './looks/code';

/* 首屏的做法清单。加一种新做法 = 在 looks/ 里加一个文件,再在这里排进去;页面上的编号、索引、轮换都跟着变。
   顺序也是身份的顺序:UI 设计师 → 动效设计师(两种)→ 公众号作者 → Vibe Coder */
export const LOOKS: Look[] = [vector, material, motion, type, code];
