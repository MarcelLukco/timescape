// Pinned cities: local time, day shift, a 24 h bar with working hours.

import { store, type State } from '../state';
import { hourColor } from '../palette';
import { cachedOffset, dayDelta, formatDate, formatHM, formatOffset, localDate } from '../time/tz';
import { inWorkHours } from './tape';

const BAR_GRADIENT =
  'linear-gradient(90deg,' +
  Array.from({ length: 25 }, (_, h) => `${hourColor(h)} ${((h / 24) * 100).toFixed(2)}%`).join(',') +
  ')';

export function createCities(host: HTMLElement) {
  host.innerHTML = `
    <header class="ct-head">
      <span>Pinned</span>
      <span class="ct-overlap"></span>
      <button class="ct-toggle" title="Collapse">‹</button>
    </header>
    <ul class="ct-list"></ul>
    <p class="ct-foot">Pin a place: type it above and press <kbd>⇧⏎</kbd></p>`;

  const list = host.querySelector<HTMLUListElement>('.ct-list')!;
  const overlap = host.querySelector<HTMLElement>('.ct-overlap')!;
  host.querySelector('.ct-toggle')!.addEventListener('click', () => host.classList.toggle('collapsed'));
  if (window.innerWidth < 1000) host.classList.add('collapsed');

  let rows: Array<{ tz: string; li: HTMLLIElement; time: HTMLElement; meta: HTMLElement; marker: HTMLElement; badge: HTMLElement }> = [];

  function build(s: State) {
    list.innerHTML = '';
    rows = s.cities.map((c, i) => {
      const li = document.createElement('li');
      li.className = 'city-card';
      li.innerHTML = `
        <button class="cc-main" title="Use as reference">
          <span class="cc-name"></span>
          <span class="cc-time"></span>
          <span class="cc-badge"></span>
          <span class="cc-meta"></span>
          <span class="cc-bar" style="background:${BAR_GRADIENT}">
            <span class="cc-work"></span><span class="cc-marker"></span>
          </span>
        </button>
        <button class="cc-x" title="Unpin">×</button>`;
      li.querySelector('.cc-name')!.textContent = c.name;
      li.querySelector('.cc-main')!.addEventListener('click', () => store.set({ refZone: c.tz, refLabel: c.name }));
      li.querySelector('.cc-x')!.addEventListener('click', () => {
        const cur = store.get().cities;
        store.set({ cities: cur.filter((_, j) => j !== i) });
      });
      list.appendChild(li);
      return {
        tz: c.tz,
        li,
        time: li.querySelector<HTMLElement>('.cc-time')!,
        meta: li.querySelector<HTMLElement>('.cc-meta')!,
        marker: li.querySelector<HTMLElement>('.cc-marker')!,
        badge: li.querySelector<HTMLElement>('.cc-badge')!,
      };
    });
  }

  function update(s: State) {
    let atWork = 0;
    for (const r of rows) {
      const d = localDate(r.tz, s.at);
      const hour = d.getUTCHours() + d.getUTCMinutes() / 60;
      r.time.textContent = formatHM(r.tz, s.at);
      r.meta.textContent = `${formatDate(r.tz, s.at)} · ${formatOffset(cachedOffset(r.tz, s.at))}`;
      const delta = dayDelta(r.tz, s.refZone, s.at);
      r.badge.textContent = delta === 0 ? '' : `${delta > 0 ? '+' : '−'}${Math.abs(delta)}d`;
      r.badge.classList.toggle('show', delta !== 0);
      r.marker.style.left = `${(hour / 24) * 100}%`;
      const work = inWorkHours(r.tz, s.at);
      if (work) atWork++;
      r.li.classList.toggle('at-work', work);
      r.li.classList.toggle('night', hour < 6 || hour >= 21);
      r.li.classList.toggle('is-ref', r.tz === s.refZone);
      r.li.classList.toggle('is-hover', r.tz === s.hoverZone);
    }
    overlap.textContent = rows.length ? `${atWork}/${rows.length} at work` : '';
    overlap.classList.toggle('all', rows.length > 1 && atWork === rows.length);
  }

  build(store.get());
  update(store.get());
  store.subscribe((s, prev) => {
    if (s.cities !== prev.cities) build(s);
    update(s);
  });
}
