// Draw a crust: draw a circle freehand and be told your personal value of pi.
// For any closed shape, outline² ÷ (4 × area) is pi when it is a circle and more when it isn't.
const SIZE = 1000; // the canvas is 1000 units across
const verdict = (pi) => pi < 3.155 ? 'That is suspiciously round. Please return the compass.'
  : pi < 3.2 ? 'A fine crust. It would pass at any table.'
  : pi < 3.35 ? 'Rustic. This is what people mean when they say rustic.'
  : pi < 3.7 ? 'Technically a galette.'
  : pi < 4.6 ? 'Under Pie Law 1, you may argue that this is a pie.'
  : pi < 8 ? 'A hand pie, in the sense that a hand was involved.'
  : 'This is a pretzel. Pretzels meet on another day.';

// Spaces the points evenly and smooths them a little, so a shaky mouse isn't measured as extra crust
function even(points, n) {
  const loop = [...points, points[0]], along = [0];
  for (let i = 1; i < loop.length; i++) along.push(along[i - 1] + Math.hypot(loop[i][0] - loop[i - 1][0], loop[i][1] - loop[i - 1][1]));
  const spaced = [];
  for (let k = 0, i = 1; k < n; k++) {
    const t = k / n * along.at(-1);
    while (along[i] < t) i++;
    const f = (t - along[i - 1]) / (along[i] - along[i - 1] || 1);
    spaced.push([0, 1].map((d) => loop[i - 1][d] + f * (loop[i][d] - loop[i - 1][d])));
  }
  return spaced.map((_, i) => [0, 1].map((d) => [-2, -1, 0, 1, 2].reduce((sum, o) => sum + spaced[(i + o + n) % n][d], 0) / 5));
}

function measure(points) {
  let outline = 0, area = 0;
  points.forEach(([x, y], i) => {
    const [a, b] = points[(i + 1) % points.length];
    outline += Math.hypot(a - x, b - y);
    area += (x * b - a * y) / 2;
  });
  return Math.min(99, outline ** 2 / (4 * Math.abs(area) || 1));
}

const box = (points) => {
  const [xs, ys] = [0, 1].map((d) => points.map((p) => p[d]));
  const left = Math.min(...xs), top = Math.min(...ys), width = Math.max(...xs) - left, height = Math.max(...ys) - top;
  return { x: left + width / 2, y: top + height / 2, size: Math.max(width, height) };
};

export function start(el) {
  const find = (name) => el.querySelector(`[data-${name}]`);
  const title = find('title'), text = find('text'), auto = find('auto');
  const canvas = el.querySelector('canvas'), g = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const fillings = JSON.parse(el.dataset.fillings);
  let points = [], drawing = false, best = 0, baked = 0, frame = 0, turn = 0, filling, picture;

  const say = (heading, words) => { title.textContent = heading; text.textContent = words; };
  const nextFilling = () => {
    filling = fillings[turn++ % fillings.length];
    picture = new Image();
    picture.src = filling.src;
  };
  const clear = () => g.clearRect(0, 0, SIZE, SIZE);
  const trace = (line, closed) => {
    g.beginPath();
    for (const [x, y] of line) g.lineTo(x, y);
    if (closed) g.closePath();
  };
  const crust = (line, closed) => {
    g.lineJoin = g.lineCap = 'round';
    trace(line, closed);
    for (const [width, color] of [[56, '#8f5a1e'], [46, '#d9a441'], [20, '#ecc26a']]) { g.lineWidth = width; g.strokeStyle = color; g.stroke(); }
    // Crimps, evenly along the edge
    g.lineWidth = 6; g.strokeStyle = '#a86f27';
    let run = 0;
    for (let i = 1; i < line.length; i++) {
      const [x, y] = line[i], [a, b] = line[i - 1], d = Math.hypot(x - a, y - b);
      run += d;
      if (run <= 34) continue;
      run = 0;
      const across = -(y - b) / d * 17, down = (x - a) / d * 17;
      g.beginPath(); g.moveTo(x - across, y - down); g.lineTo(x + across, y + down); g.stroke();
    }
  };
  const bake = (line) => {
    const { x, y, size } = box(line), side = size * 1.2, photo = picture;
    const paint = () => {
      clear();
      g.save();
      trace(line, true); g.clip('evenodd');
      g.fillStyle = '#d9a441'; g.fillRect(0, 0, SIZE, SIZE);
      if (photo.naturalWidth) g.drawImage(photo, x - side / 2, y - side / 2, side, side);
      g.restore();
      crust(line, true);
    };
    paint();
    // On a slow connection the filling arrives after the crust
    const mine = ++baked;
    if (!photo.complete) photo.addEventListener('load', () => { if (mine === baked && !points.length) paint(); });
  };

  const finish = () => {
    if (points.length < 8 || box(points).size < 130) {
      points = []; clear();
      return say('Too small to serve.', 'Please draw a crust that at least one person could eat.');
    }
    const pi = measure(even(points, 160));
    bake(even(points, 240));
    points = [];
    const record = !best || pi < best;
    if (record) best = pi;
    say(pi > 20 ? 'Your pi is not a number.' : `Your pi is ${pi.toFixed(2)}.`,
      `${verdict(pi)} Filled with ${filling.name}.${record ? '' : ` Your best today is ${best.toFixed(2)}.`}`);
    nextFilling();
  };

  const add = (e) => {
    const r = canvas.getBoundingClientRect();
    const at = [(e.clientX - r.left) / r.width * SIZE, (e.clientY - r.top) / r.height * SIZE], last = points.at(-1);
    if (!last || Math.hypot(at[0] - last[0], at[1] - last[1]) > 7) points.push(at);
  };
  const show = () => { clear(); crust(points, false); };
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    cancelAnimationFrame(frame);
    canvas.setPointerCapture(e.pointerId);
    drawing = true; points = [];
    add(e); show();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drawing || !e.isPrimary) return;
    const moves = e.getCoalescedEvents?.() ?? [];
    (moves.length ? moves : [e]).forEach(add);
    show();
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, (e) => { if (drawing && e.isPrimary) { drawing = false; finish(); } });

  // For keyboards, and for anyone who would rather not
  auto.addEventListener('click', () => {
    cancelAnimationFrame(frame);
    drawing = false; points = [];
    const wobbles = [2, 3, 5].map((times) => [times, 6 + Math.random() * 26, Math.random() * 2 * Math.PI]);
    const began = performance.now(), takes = still.matches ? 1 : 1400;
    const step = (now) => {
      const done = Math.min(1, Math.max(0, now - began) / takes);
      for (let i = points.length; i <= done * 100; i++) {
        const angle = i / 100 * 2 * Math.PI;
        const r = wobbles.reduce((sum, [times, size, from]) => sum + size * Math.sin(times * angle + from), 300);
        points.push([SIZE / 2 + r * Math.cos(angle), SIZE / 2 + r * Math.sin(angle)]);
      }
      show();
      if (done < 1) frame = requestAnimationFrame(step); else finish();
    };
    frame = requestAnimationFrame(step);
  });
  nextFilling();
}
