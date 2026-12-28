// The music in the halls: starts when the visitor comes in, fades in and out, and remembers if it was turned off.
const LEVEL = 0.5, KEY = 'gallery-music';
const player = new Audio(); player.preload = 'none'; player.loop = true; player.volume = 0;
let wanted = true, inHalls = false, resting = false, timer = 0; const told = [];
try { wanted = localStorage.getItem(KEY) !== 'off'; } catch { /* storage blocked */ }

function fade(to, secs, then) {
  clearInterval(timer); const from = player.volume, t = performance.now();
  timer = setInterval(() => { const k = Math.min(1, (performance.now() - t) / (secs * 1000)); player.volume = from + (to - from) * k; if (k >= 1) { clearInterval(timer); if (then) then(); } }, 40);
}
function settle() {
  if (inHalls && wanted && !resting) {
    if (!player.src) player.src = new URL('../music/gallery.m4a', import.meta.url).href;
    const p = player.play(); fade(LEVEL, 2.5); if (p) p.catch(() => {});      // refused until the visitor presses something: nudge() tries again
  } else if (!player.paused) fade(0, resting ? 0.25 : 0.8, () => player.pause());
}
export const music = {
  player,
  get on() { return wanted; },
  begin() { inHalls = true; settle(); },
  leave() { inHalls = false; settle(); },
  toggle() { wanted = !wanted; try { localStorage.setItem(KEY, wanted ? 'on' : 'off'); } catch { /* storage blocked */ } settle(); told.forEach((f) => f(wanted)); },
  rest(yes) { if (yes !== resting) { resting = yes; settle(); } },             // headset taken off, or the page put away
  nudge() { if (inHalls && wanted && !resting && player.paused) settle(); },
  onChange(f) { told.push(f); f(wanted); }
};
