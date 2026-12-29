// The sound of the record player. js/gramophone.js decides which record is on and when the needle is down.
const KEY = 'gallery-music', player = new Audio(); player.preload = 'none'; player.loop = true; player.volume = 0;
let wanted = true, inHalls = false, resting = false, down = false, level = 0.5, timer = 0; const told = [];
try { wanted = localStorage.getItem(KEY) !== 'off'; } catch { /* storage blocked */ }

function fade(to, secs, then) {
  clearInterval(timer); const from = player.volume, t = performance.now();
  timer = setInterval(() => { const k = Math.min(1, (performance.now() - t) / (secs * 1000)); player.volume = from + ((to ? level : 0) - from) * k; if (k >= 1) { clearInterval(timer); timer = 0; if (then) then(); } }, 40);
}
const due = () => inHalls && wanted && !resting && down && !!player.src;
function settle(secs) {
  if (due()) { const p = player.play(); fade(true, secs); if (p) p.catch(() => {}); }      // refused until the visitor presses something: nudge() tries again
  else if (!player.paused) fade(false, 0.25, () => player.pause());
}
export const music = {
  player,
  get on() { return wanted; }, get here() { return inHalls; }, get resting() { return resting; },
  begin() { inHalls = true; player.preload = 'auto'; settle(2.5); },
  leave() { inHalls = false; settle(); },
  toggle(to = !wanted) { if (to === wanted) return; wanted = to; try { localStorage.setItem(KEY, wanted ? 'on' : 'off'); } catch { /* storage blocked */ } told.forEach((f) => f(wanted)); },
  rest(yes) { if (yes !== resting) { resting = yes; settle(1); } },            // headset taken off, or the page put away
  nudge() { if (due() && player.paused) settle(1); },
  record(id) { clearInterval(timer); timer = 0; player.pause(); player.volume = 0; if (id) { player.src = new URL('../music/' + id + '.m4a', import.meta.url).href; if (inHalls) player.load(); } else player.removeAttribute('src'); },
  needle(yes) { if (yes !== down) { down = yes; settle(0.12); } },
  near(v) { level = v; if (!timer && !player.paused) player.volume = v; },      // a little louder beside the player
  onChange(f) { told.push(f); f(wanted); }
};
