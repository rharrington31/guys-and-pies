// Rest the pointer on a pie that is served hot for a couple of seconds and it starts to steam.
// One canvas is added over the plate and removed once the last of the steam has cleared.
const WAIT = 2000; // milliseconds before the first wisp
const LIFE = 3.2; // seconds a puff takes to rise and clear
const HOT = '[data-served="hot"]';
const NOT = '.strip *'; // the little plates across the top of baker pages

// Three wisps, placed across the plate (0 is its left edge, 1 its right)
const wisps = [
  { x: 0.36, y: 0.6, sway: 0.05, turn: 1.7, phase: 0.4 },
  { x: 0.51, y: 0.66, sway: 0.06, turn: 1.35, phase: 2.6 },
  { x: 0.65, y: 0.6, sway: 0.045, turn: 1.9, phase: 4.7 },
];

const still = matchMedia('(prefers-reduced-motion: reduce)');
let puff; // a soft white dot, drawn once and reused
let over = null;
let timer;
let stop = () => {};

function softDot() {
  const dot = document.createElement('canvas');
  dot.width = dot.height = 64;
  const c = dot.getContext('2d');
  const fade = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255, 253, 248, 1)');
  fade.addColorStop(0.45, 'rgba(255, 253, 248, 0.42)');
  fade.addColorStop(1, 'rgba(255, 253, 248, 0)');
  c.fillStyle = fade;
  c.fillRect(0, 0, 64, 64);
  return dot;
}

function steam(plate) {
  puff ??= softDot();
  const canvas = document.createElement('canvas');
  canvas.className = 'steam';
  canvas.setAttribute('aria-hidden', 'true');
  plate.append(canvas);
  // Steam is soft, so a small canvas stretched to fit looks the same and costs less
  const size = canvas.width = canvas.height = Math.min(420, Math.round(canvas.clientWidth));
  const c = canvas.getContext('2d');
  const puffs = [];
  const started = performance.now();
  let last = started;
  let owed = 0;
  let rising = true;

  const frame = (now) => {
    const t = (now - started) / 1000;
    if (rising) {
      owed += Math.min(0.1, (now - last) / 1000) * 20;
      for (; owed >= 1; owed--) {
        for (const w of wisps) puffs.push({ w, born: t, drift: (Math.random() - 0.5) * 0.03, strength: Math.min(1, t / 1.5) * (0.7 + 0.3 * Math.sin(t * 1.1 + w.phase)) });
      }
    }
    last = now;
    while (puffs.length && t - puffs[0].born > LIFE) puffs.shift();
    c.clearRect(0, 0, size, size);
    for (const { w, born, drift, strength } of puffs) {
      const age = (t - born) / LIFE;
      const x = w.x + drift * age + w.sway * (0.25 + age) * Math.sin(w.phase + age * 5.5 - born * w.turn);
      const y = w.y - age * (w.y - 0.1);
      const r = 0.035 + 0.075 * age;
      c.globalAlpha = 0.42 * strength * Math.min(1, age * 6) * (1 - age) ** 1.2;
      c.drawImage(puff, (x - r) * size, (y - r) * size, r * 2 * size, r * 2 * size);
    }
    if (rising || puffs.length) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
  return () => { rising = false; };
}

function rest(plate) {
  if (plate === over) return;
  over = plate;
  clearTimeout(timer);
  stop();
  stop = () => {};
  if (plate && !still.matches) timer = setTimeout(() => { stop = steam(plate); }, WAIT);
}

let under = null; // what the mouse is on
function look() {
  const plate = under?.closest(HOT) ?? null;
  rest(plate?.matches(NOT) ? null : plate);
}

document.addEventListener('pointerover', (e) => {
  under = e.pointerType === 'touch' ? null : e.target;
  look();
});
document.addEventListener('pie-turned', look);
document.documentElement.addEventListener('pointerleave', () => { under = null; look(); });
still.addEventListener('change', () => rest(null));
