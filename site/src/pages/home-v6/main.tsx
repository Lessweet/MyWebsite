import { createRoot } from 'react-dom/client';
import Hero from './Hero';
import Feed from './Feed';
import './hero.css';
import './feed.css';

createRoot(document.getElementById('app')!).render(
  <>
    <Hero />
    <Feed />
  </>,
);
