// Command bar: type "4 pm pt" and see it everywhere before pressing Enter.

import { animateTo, store, type City } from '../state';
import { parseQuery, type ParseResult } from '../time/parse';
import { cachedOffset, dayDelta, formatDate, formatHM, formatOffset } from '../time/tz';

const EXAMPLES = ['4 pm PT', '9:00 Tokyo', 'zajtra 14:00 v Londýne', 'fri 10am CET', 'noon UTC+5:45', '6:30pm in new york'];
const MAX_CITIES = 8;

export function createCommand(host: HTMLElement) {
  host.innerHTML = `
    <div class="cmd-box">
      <svg class="cmd-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
      <input class="cmd-input" type="text" spellcheck="false" autocomplete="off"
        placeholder="Type a time — 4 pm PT, 16:00 Tokyo, zajtra 9:00 v Londýne" aria-label="Type a time" />
      <kbd class="cmd-kbd">/</kbd>
    </div>
    <div class="cmd-panel" role="status"></div>`;

  const box = host.querySelector<HTMLElement>('.cmd-box')!;
  const input = host.querySelector<HTMLInputElement>('.cmd-input')!;
  const panel = host.querySelector<HTMLElement>('.cmd-panel')!;
  let last: ParseResult | null = null;

  function renderPanel() {
    const s = store.get();
    const q = input.value.trim();
    host.classList.toggle('open', document.activeElement === input);
    if (!q) {
      last = null;
      panel.innerHTML = `
        <div class="pv-hint">Try</div>
        <div class="pv-examples">${EXAMPLES.map((e) => `<button type="button" data-ex="${e}">${e}</button>`).join('')}</div>`;
      return;
    }
    const r = parseQuery(q, s.at, s.refZone);
    last = r;
    if (!r.ok) {
      panel.innerHTML = `<div class="pv-error">${esc(r.error)}</div>${
        r.badToken ? `<div class="pv-echo">${highlight(q, r.badToken)}</div>` : ''
      }`;
      return;
    }
    const others: City[] = [{ name: s.refLabel, tz: s.refZone }, ...s.cities].filter(
      (c, i, all) => c.tz !== r.zone && all.findIndex((o) => o.tz === c.tz) === i,
    );
    const chips = others
      .slice(0, 6)
      .map((c) => {
        const d = dayDelta(c.tz, r.zone, r.at);
        return `<span class="pv-chip"><b>${formatHM(c.tz, r.at)}</b>${esc(c.name)}${
          d ? `<em>${d > 0 ? '+' : '−'}${Math.abs(d)}d</em>` : ''
        }</span>`;
      })
      .join('');
    const pinned = s.cities.some((c) => c.tz === r.zone);
    panel.innerHTML = `
      <div class="pv-main">
        <span class="pv-time">${formatHM(r.zone, r.at)}</span>
        <span class="pv-zone">${esc(r.zoneLabel)}<small>${formatOffset(cachedOffset(r.zone, r.at))} · ${formatDate(r.zone, r.at)}</small></span>
      </div>
      ${chips ? `<div class="pv-chips">${chips}</div>` : ''}
      <div class="pv-actions">
        <span><kbd>⏎</kbd> ${r.hadTime || r.at !== s.at ? 'go there' : 'set as reference'}</span>
        ${pinned ? '<span class="pv-pinned">already pinned</span>' : '<span><kbd>⇧⏎</kbd> + pin</span>'}
        <span><kbd>esc</kbd> close</span>
      </div>`;
  }

  function apply(pin: boolean) {
    const s = store.get();
    if (!last || !last.ok) {
      box.classList.remove('shake');
      void box.offsetWidth;
      box.classList.add('shake');
      return;
    }
    const r = last;
    const patch = r.explicitZone ? { refZone: r.zone, refLabel: r.zoneLabel } : {};
    if (r.at !== s.at) animateTo(r.at, patch);
    else store.set(patch);
    if (pin && !s.cities.some((c) => c.tz === r.zone)) {
      store.set({ cities: [...s.cities, { name: r.zoneLabel, tz: r.zone }].slice(-MAX_CITIES) });
    }
    input.blur();
  }

  input.addEventListener('input', renderPanel);
  input.addEventListener('focus', () => {
    input.select();
    renderPanel();
  });
  input.addEventListener('blur', () => setTimeout(() => host.classList.remove('open'), 120));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      apply(e.shiftKey);
    } else if (e.key === 'Escape') {
      input.blur();
    }
    e.stopPropagation();
  });
  panel.addEventListener('mousedown', (e) => {
    const ex = (e.target as HTMLElement).closest<HTMLElement>('[data-ex]');
    if (!ex) return;
    e.preventDefault();
    input.value = ex.dataset.ex!;
    renderPanel();
  });
  box.addEventListener('animationend', () => box.classList.remove('shake'));
  store.subscribe((s, prev) => {
    if (host.classList.contains('open') && (s.refZone !== prev.refZone || s.cities !== prev.cities)) renderPanel();
  });

  // ?q=4pm%20pt opens the app with a query typed in.
  const q = new URLSearchParams(location.search).get('q');
  if (q) {
    input.value = q;
    setTimeout(() => input.focus(), 50);
  }

  return {
    focus() {
      input.focus();
    },
  };
}

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

function highlight(q: string, bad: string): string {
  const norm = q.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const i = norm.indexOf(bad);
  if (i < 0) return esc(q);
  return esc(q.slice(0, i)) + `<mark>${esc(q.slice(i, i + bad.length))}</mark>` + esc(q.slice(i + bad.length));
}
