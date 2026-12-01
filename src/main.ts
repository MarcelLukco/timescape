import './styles.css';
import { createMap } from './map/map';
import { createTape } from './ui/tape';
import { createCommand } from './ui/command';
import { createCities } from './ui/cities';
import { animateTo, goLive, snap, store } from './state';

const app = document.getElementById('app')!;
const $ = <T extends HTMLElement>(sel: string) => app.querySelector<T>(sel)!;

createTape($('.dock'));
createCities($('.cities'));
const command = createCommand($('.command'));

createMap($('.map-wrap'), $('.tooltip'))
  .then(() => {
    app.classList.add('ready');
    setTimeout(() => $('.loading').remove(), 450);
  })
  .catch((err) => {
    console.error(err);
    $('.loading').textContent = 'Could not load the map data.';
  });

const HOUR = 3_600_000;
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  if (e.metaKey || e.ctrlKey) {
    if (e.key.toLowerCase() === 'k') {
      e.preventDefault();
      command.focus();
    }
    return;
  }
  const at = store.get().at;
  switch (e.key) {
    case '/':
      e.preventDefault();
      command.focus();
      break;
    case 'ArrowLeft':
    case 'ArrowRight': {
      e.preventDefault();
      const dir = e.key === 'ArrowLeft' ? -1 : 1;
      const step = e.shiftKey ? HOUR : HOUR / 4;
      animateTo(snap(at) + dir * step, {}, 180);
      break;
    }
    case 'ArrowUp':
    case 'ArrowDown':
      e.preventDefault();
      animateTo(at + (e.key === 'ArrowUp' ? 24 : -24) * HOUR, {}, 420);
      break;
    case 'n':
    case 'N':
      goLive();
      break;
  }
});
