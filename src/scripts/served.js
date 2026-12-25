// Rest the pointer on a pie for a couple of seconds: one that is served hot starts to steam,
// and one that is served cold shivers and lets out a puff of cold air.
// Each effect adds one canvas over the plate and removes it once the air has cleared.
const WAIT = 2000; // milliseconds before the effect starts
const NOT = '.strip *'; // the little plates across the top of baker pages

const still = matchMedia('(prefers-reduced-motion: reduce)');

function softDot(color) {
  const dot = document.createElement('canvas');
  dot.width = dot.height = 64;
  const c = dot.getContext('2d');
  const fade = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, `rgba(${color}, 1)`);
  fade.addColorStop(0.45, `rgba(${color}, 0.42)`);
  fade.addColorStop(1, `rgba(${color}, 0)`);
  c.fillStyle = fade;
  c.fillRect(0, 0, 64, 64);
  return dot;
}

// Runs `draw(seconds, blow)` on every frame until it returns false. `blow` paints one soft puff,
// placed and sized as a share of the plate (0 is its left or top edge, 1 its right or bottom).
function air(plate, dot, draw) {
  const canvas = document.createElement('canvas');
  canvas.className = 'air';
  canvas.setAttribute('aria-hidden', 'true');
  plate.append(canvas);
  // Air is soft, so a small canvas stretched to fit looks the same and costs less
  const size = canvas.width = canvas.height = Math.min(420, Math.round(canvas.clientWidth));
  const c = canvas.getContext('2d');
  const blow = (x, y, r, alpha) => {
    c.globalAlpha = alpha;
    c.drawImage(dot, (x - r) * size, (y - r) * size, r * 2 * size, r * 2 * size);
  };
  const started = performance.now();
  const frame = (now) => {
    c.clearRect(0, 0, size, size);
    if (draw(Math.max(0, now - started) / 1000, blow)) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
}

// Steam: three wisps that rise from the middle of the pie
const RISE = 3.2; // seconds a puff takes to rise and clear
const wisps = [
  { x: 0.36, y: 0.6, sway: 0.05, turn: 1.7, phase: 0.4 },
  { x: 0.51, y: 0.66, sway: 0.06, turn: 1.35, phase: 2.6 },
  { x: 0.65, y: 0.6, sway: 0.045, turn: 1.9, phase: 4.7 },
];
let warm; // the soft dots are drawn once and reused

function steam(plate) {
  warm ??= softDot('255, 253, 248');
  const puffs = [];
  let last = 0;
  let owed = 0;
  let on = true;
  air(plate, warm, (t, blow) => {
    if (on) {
      owed += Math.min(0.1, t - last) * 20;
      for (; owed >= 1; owed--) {
        for (const w of wisps) puffs.push({ w, born: t, drift: (Math.random() - 0.5) * 0.03, strength: Math.min(1, t / 1.5) * (0.7 + 0.3 * Math.sin(t * 1.1 + w.phase)) });
      }
    }
    last = t;
    while (puffs.length && t - puffs[0].born > RISE) puffs.shift();
    for (const { w, born, drift, strength } of puffs) {
      const age = (t - born) / RISE;
      const x = w.x + drift * age + w.sway * (0.25 + age) * Math.sin(w.phase + age * 5.5 - born * w.turn);
      const y = w.y - age * (w.y - 0.1);
      blow(x, y, 0.035 + 0.075 * age, 0.42 * strength * Math.min(1, age * 6) * (1 - age) ** 1.2);
    }
    return on || puffs.length > 0;
  });
  return () => { on = false; };
}

// Chill: a shiver, then cold air rolls outward and sinks. It repeats while the pointer stays.
const SPREAD = 2.8; // seconds a puff takes to roll off and clear
const AGAIN = 3.4; // seconds between shivers
const shake = [0, -1.3, 1.56, -1.7, 1.7, -1.43, 1.3, -0.9, 0.5, 0].map((x) => ({ translate: `${x}% ${Math.abs(x) * 0.15}%` }));
let cool;

function chill(plate) {
  cool ??= softDot('222, 237, 251');
  let puffs = [];
  let next = 0;
  let now = 0;
  let on = true;
  air(plate, cool, (t, blow) => {
    now = t;
    if (on && t >= next) {
      next = t + AGAIN;
      plate.querySelector('.photo, .shot.on').animate(shake, 620);
      for (let i = 0; i < 90; i++) {
        puffs.push({ angle: Math.random() * Math.PI * 2, born: t + 0.5 + Math.random() * 0.8, from: 0.05 + Math.random() * 0.14, go: 0.16 + Math.random() * 0.13, size: 0.05 + Math.random() * 0.05 });
      }
    }
    puffs = puffs.filter((p) => t - p.born < SPREAD);
    for (const p of puffs) {
      const age = (t - p.born) / SPREAD;
      if (age <= 0) continue;
      const out = p.from + p.go * (1 - (1 - age) ** 2);
      blow(0.5 + Math.cos(p.angle) * out, 0.5 + Math.sin(p.angle) * out * 0.72 + age * age * 0.07, p.size + age * 0.07, 0.34 * Math.min(1, age * 7) * (1 - age));
    }
    return on || puffs.length > 0;
  });
  return () => { on = false; puffs = puffs.filter((p) => p.born < now); }; // leaving early calls off air not yet let out
}

const effects = { hot: steam, cold: chill };
let under = null; // what the mouse is on
let over = null; // the plate it is resting on, and how that pie is served
let served = null;
let timer;
let stop = () => {};

function look() {
  let plate = under?.closest('[data-served]') ?? null;
  if (still.matches || plate?.matches(NOT) || !effects[plate?.dataset.served]) plate = null;
  const kind = plate?.dataset.served ?? null;
  if (plate === over && kind === served) return;
  over = plate;
  served = kind;
  clearTimeout(timer);
  stop();
  stop = () => {};
  if (plate) timer = setTimeout(() => { stop = effects[kind](plate); }, WAIT);
}

document.addEventListener('pointerover', (e) => {
  under = e.pointerType === 'touch' ? null : e.target;
  look();
});
document.addEventListener('pie-turned', look); // the big plate on the home page moved to another pie
document.documentElement.addEventListener('pointerleave', () => { under = null; look(); });
still.addEventListener('change', look);
