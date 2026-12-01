// The time tape: a horizontal ruler you drag (with inertia), scroll or
// click. The needle in the middle is the chosen moment. The tape is coloured
// by the reference zone's local hour, and a green band marks the slots where
// every pinned city is inside working hours.

import { SNAP, animateTo, goLive, snap, stopAnimation, store, type State } from '../state';
import { hourColor } from '../palette';
import { cachedOffset, formatDate, formatHM, formatOffset, localDate, pad2 } from '../time/tz';

const PX_PER_MIN = 1.25; // 75 px per hour
const FONT_UI = '-apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, system-ui, sans-serif';
const FONT_NUM = '"SF Mono", ui-monospace, Menlo, Consolas, monospace';
const MIN = 60_000;
const WORK_START = 9;
const WORK_END = 17;

export function inWorkHours(tz: string, t: number): boolean {
  const d = localDate(tz, t);
  const wd = d.getUTCDay();
  const h = d.getUTCHours() + d.getUTCMinutes() / 60;
  return wd >= 1 && wd <= 5 && h >= WORK_START && h < WORK_END;
}

export function createTape(dock: HTMLElement) {
  dock.innerHTML = `
    <div class="readout">
      <div class="ro-left">
        <div class="ro-time" aria-live="polite"></div>
        <div class="ro-meta">
          <span class="ro-zone"></span><span class="ro-off"></span><span class="ro-date"></span>
        </div>
      </div>
      <div class="ro-right">
        <div class="ro-rel"></div>
        <button class="now-btn" title="Back to now (N)">Now</button>
      </div>
    </div>
    <div class="tape" tabindex="0" aria-label="Time tape. Drag, scroll or use arrow keys.">
      <canvas></canvas>
      <div class="needle"><span></span></div>
    </div>
    <div class="tape-legend">
      <span><i class="lg-work"></i>everyone pinned is at work</span>
      <span class="lg-keys">drag · scroll · ← → 15 min · ⇧ 1 h · ↑ ↓ day · N now · / type a time</span>
    </div>`;

  const roTime = dock.querySelector<HTMLElement>('.ro-time')!;
  const roZone = dock.querySelector<HTMLElement>('.ro-zone')!;
  const roOff = dock.querySelector<HTMLElement>('.ro-off')!;
  const roDate = dock.querySelector<HTMLElement>('.ro-date')!;
  const roRel = dock.querySelector<HTMLElement>('.ro-rel')!;
  const nowBtn = dock.querySelector<HTMLButtonElement>('.now-btn')!;
  const tape = dock.querySelector<HTMLElement>('.tape')!;
  const canvas = tape.querySelector('canvas')!;
  const ctx = canvas.getContext('2d')!;

  let W = 0;
  let H = 0;
  function resize() {
    const dpr = window.devicePixelRatio || 1;
    W = tape.clientWidth;
    H = tape.clientHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(store.get());
  }

  function draw(s: State) {
    const at = s.at;
    ctx.clearRect(0, 0, W, H);
    const half = W / 2 / PX_PER_MIN;
    const t0 = Math.floor((at - half * MIN) / SNAP) * SNAP;
    const t1 = at + half * MIN + SNAP;
    const xOf = (t: number) => W / 2 + ((t - at) / MIN) * PX_PER_MIN;
    const bandTop = 18;
    const bandH = 26;
    const slotW = (SNAP / MIN) * PX_PER_MIN;

    // Colour band + work overlap
    for (let t = t0; t < t1; t += SNAP) {
      const d = localDate(s.refZone, t);
      const hour = d.getUTCHours() + d.getUTCMinutes() / 60;
      ctx.fillStyle = hourColor(hour + 0.125, 0.95);
      const x = xOf(t);
      ctx.fillRect(x, bandTop, slotW + 0.5, bandH);
      if (s.cities.length > 1 && s.cities.every((c) => inWorkHours(c.tz, t))) {
        ctx.fillStyle = 'rgba(120, 240, 170, 0.95)';
        ctx.fillRect(x, bandTop + bandH + 3, slotW + 0.5, 4);
      }
    }

    // Ticks and labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    for (let t = t0; t < t1; t += SNAP) {
      const d = localDate(s.refZone, t);
      const hh = d.getUTCHours();
      const mm = d.getUTCMinutes();
      const x = Math.round(xOf(t)) + 0.5;
      const midnight = hh === 0 && mm === 0;
      if (midnight) {
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, 2);
        ctx.lineTo(x, H - 4);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.font = `600 11px ${FONT_UI}`;
        ctx.textAlign = 'left';
        ctx.fillText(formatDate(s.refZone, t + 60_000).toUpperCase(), x + 5, 12);
        ctx.textAlign = 'center';
      } else if (mm === 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.moveTo(x, bandTop + bandH + 9);
        ctx.lineTo(x, bandTop + bandH + 17);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.beginPath();
        ctx.moveTo(x, bandTop + bandH + 9);
        ctx.lineTo(x, bandTop + bandH + (mm === 30 ? 14 : 12));
        ctx.stroke();
      }
      if (mm === 0) {
        ctx.fillStyle = hh % 6 === 0 ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.6)';
        ctx.font = `${hh % 6 === 0 ? 600 : 500} 12px ${FONT_NUM}`;
        ctx.fillText(pad2(hh), x, bandTop + bandH + 31);
      }
    }

    // "Now" marker on the tape when not live
    if (!s.live) {
      const x = xOf(Date.now());
      if (x > -10 && x < W + 10) {
        ctx.fillStyle = '#ff7a59';
        ctx.beginPath();
        ctx.arc(x, bandTop - 6, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `600 10px ${FONT_UI}`;
        ctx.fillText('NOW', x, bandTop - 12 > 8 ? bandTop - 12 : 8);
      }
    }

    // Edge fade
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, 'rgba(8,10,22,1)');
    g.addColorStop(0.08, 'rgba(8,10,22,0)');
    g.addColorStop(0.92, 'rgba(8,10,22,0)');
    g.addColorStop(1, 'rgba(8,10,22,1)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
  }

  function updateReadout(s: State) {
    roTime.textContent = formatHM(s.refZone, s.at);
    roZone.textContent = s.refLabel;
    roOff.textContent = formatOffset(cachedOffset(s.refZone, s.at));
    roDate.textContent = formatDate(s.refZone, s.at);
    nowBtn.disabled = s.live;
    dock.classList.toggle('is-live', s.live);
    roRel.innerHTML = s.live ? '<span class="live-dot"></span>Live' : relative(s.at - Date.now());
  }

  // ------------------------------------------------------- interaction

  let dragging = false;
  let moved = 0;
  let lastX = 0;
  let lastT = 0;
  let velocity = 0; // px per ms
  let inertia = 0;
  let wheelTimer = 0;

  const setAt = (at: number) => store.set({ at, live: false });

  tape.addEventListener('pointerdown', (e) => {
    stopAnimation();
    cancelAnimationFrame(inertia);
    dragging = true;
    moved = 0;
    lastX = e.clientX;
    lastT = performance.now();
    velocity = 0;
    tape.setPointerCapture(e.pointerId);
    tape.classList.add('grabbing');
  });

  tape.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const now = performance.now();
    const dx = e.clientX - lastX;
    moved += Math.abs(dx);
    const dt = Math.max(1, now - lastT);
    velocity = 0.8 * (dx / dt) + 0.2 * velocity;
    lastX = e.clientX;
    lastT = now;
    setAt(store.get().at - (dx / PX_PER_MIN) * MIN);
  });

  const release = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    tape.classList.remove('grabbing');
    if (moved < 4) {
      // A click: jump to that point on the tape.
      const rect = tape.getBoundingClientRect();
      const dxMin = (e.clientX - rect.left - W / 2) / PX_PER_MIN;
      animateTo(snap(store.get().at + dxMin * MIN), {}, 450);
      return;
    }
    if (performance.now() - lastT > 80) velocity = 0;
    let v = Math.max(-2.5, Math.min(2.5, velocity));
    let prev = performance.now();
    const step = (now: number) => {
      const dt = now - prev;
      prev = now;
      v *= Math.pow(0.993, dt);
      setAt(store.get().at - ((v * dt) / PX_PER_MIN) * MIN);
      if (Math.abs(v) > 0.03) inertia = requestAnimationFrame(step);
      else animateTo(snap(store.get().at), {}, 280);
    };
    inertia = requestAnimationFrame(step);
  };
  tape.addEventListener('pointerup', release);
  tape.addEventListener('pointercancel', release);

  tape.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      stopAnimation();
      cancelAnimationFrame(inertia);
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      setAt(store.get().at + (d / PX_PER_MIN) * MIN * 0.8);
      clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(() => animateTo(snap(store.get().at), {}, 250), 180);
    },
    { passive: false },
  );

  nowBtn.addEventListener('click', () => goLive());

  store.subscribe((s) => {
    draw(s);
    updateReadout(s);
  });
  new ResizeObserver(resize).observe(tape);
  resize();
  updateReadout(store.get());
}

function relative(ms: number): string {
  const sign = ms >= 0 ? 'in ' : '';
  const suffix = ms < 0 ? ' ago' : '';
  let m = Math.round(Math.abs(ms) / MIN);
  if (m < 1) return 'now';
  const d = Math.floor(m / 1440);
  m -= d * 1440;
  const h = Math.floor(m / 60);
  m -= h * 60;
  const parts = [d ? `${d} d` : '', h ? `${h} h` : '', m && !d ? `${m} min` : ''].filter(Boolean);
  return sign + parts.join(' ') + suffix;
}
