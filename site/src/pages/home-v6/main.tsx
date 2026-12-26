import { createRoot } from 'react-dom/client';
import Hero from './Hero';
import HeroLab from './HeroLab';
import HeroMark from './HeroMark';
import HeroSpread from './HeroSpread';
import Feed from './Feed';
import FootPair from './FootPair';
import './hero.css';
import './feed.css';
import './lab.css';
import './mark.css';
import './spread.css';
import './foot.css';

/* 首屏默认是「从中心向四周散开」的那一圈现做的物件(HeroSpread,2026-12-25 用户定的方向)。
   2026-12-26 用户对比后定了:「字标还是放到页尾吧,头图还是加回来」—— 默认就是这一圈物件当头图、字体 banner 在页尾。
   ?hero=type 是当时的对比版(没被选中,留着备查):页尾那个横滑的字体 banner(线条 / 彩色 / 材质三套,都带光标和尾巴)搬到首屏当头图,页尾只留一行版权。
   被否掉的几版还留着:?hero=mark「同一个形,五种做法」· ?hero=lab 12 格试片 · ?hero=ring 最早那一圈旧图标 */
const hero = new URLSearchParams(location.search).get('hero');

createRoot(document.getElementById('app')!).render(
  <>
    {hero === 'ring' ? <Hero /> : hero === 'lab' ? <HeroLab /> : hero === 'mark' ? <HeroMark /> : hero === 'type' ? <HeroSpread alt={<FootPair hero />} /> : <HeroSpread />}
    <Feed />
    {hero === 'type' ? <div className="foot-pair foot-mini" id="contact"><p className="foot-copy">© Toren 2026</p></div> : <FootPair />}
  </>,
);
