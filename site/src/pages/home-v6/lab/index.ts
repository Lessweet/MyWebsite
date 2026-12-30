import type { Tile } from './runtime';
import { shader } from './tiles/shader';
import { vector } from './tiles/vector';
import { easing } from './tiles/easing';
import { writing } from './tiles/writing';
import { type } from './tiles/type';
import { solid } from './tiles/solid';
import { genui } from './tiles/genui';
import { glass } from './tiles/glass';
import { icon } from './tiles/icon';
import { terminal } from './tiles/terminal';
import { spring } from './tiles/spring';
import { next } from './tiles/next';

/* 首屏的试片,按格子顺序(电脑 4 列 × 3 行;手机 3 列,带 desk 的不出现)。编号就是排的位置。
   加一片:在 tiles/ 里新建一个文件,插到这个数组里「下一片」的前面;同一种媒介的旧片就撤下来。
   排的时候同一个身份的几片尽量别挨着 —— 轮到这个身份时,亮起来的是散开的几格。
   撤下来的(文件还留在 tiles/ 里,随时能换回来):diffusion(AI 海报从噪点显影)、pixel(1-bit 抖动的小标)。 */
export const TILES: Tile[] = [
  shader, vector, easing, writing,
  type, solid, genui, glass,
  icon, terminal, spring, next,
];
