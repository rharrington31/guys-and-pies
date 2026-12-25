// Last Slice, the game on the lost page. Loaded by LastSlice.astro when someone plays.
// The table is seen from above. Hands come in from the edges, and distances are in hand sizes (u).
const TAU = Math.PI * 2;
const BEST = 'guys-and-pies:last-slice-best';
const SLICE = 0.98; // how wide a slice is, in radians
const PLACES = [-Math.PI / 2, Math.PI / 6, Math.PI * 5 / 6]; // where up to three slices point
const SKIN = [['#f0c8a0', '#c08a5c'], ['#d9a06b', '#a66c3c'], ['#a9693f', '#77431f'], ['#6f4427', '#472814']];
const SLEEVES = [['#1c2742', '#f5eedf'], ['#f5eedf', '#1c2742'], ['#3f6b5c', '#f5eedf'], ['#d9a441', '#1c2742'], ['#5b4a78', '#f5eedf']];

// from: seconds before this visitor turns up. slow: how long it takes compared with an ordinary hand.
const KINDS = {
  hand: { from: 0, often: 6, slow: 1, hits: 1, label: 'Hands, assorted', thief: 'A hand', says: ['No.', 'Not yours.', 'Ask the baker.', 'Hands off.', 'We saw that.'] },
  fork: { from: 9, often: 2.4, slow: 0.95, hits: 1, label: 'Forks', thief: 'A fork', says: ['Fork noted.', 'Bold.', 'Put it down.'] },
  sneak: { from: 16, often: 2, slow: 1.35, hits: 1, label: 'Hands, assorted', thief: 'A hand that was “just resting”', says: ['Just resting?', 'Nice try.'] },
  paw: { from: 22, often: 2.2, slow: 0.72, hits: 1, label: 'Dog', thief: 'An unapologetic dog', says: ['That was a dog.', 'Same dog.', 'Good dog. No.'] },
  glove: { from: 36, often: 1.2, slow: 1.7, hits: 2, label: 'Astronauts', thief: 'An astronaut', says: ['Long way to come.', 'Go home.'] },
  tentacle: { from: 50, often: 1.4, slow: 1.5, hits: 2, label: 'Unclear', thief: 'Something with suckers', says: ['That is not a guy.', 'No, thank you.'] },
};
const rankFor = (n) => n < 5 ? 'Bystander' : n < 20 ? 'Assistant to the Spoon' : n < 45 ? 'Keeper of the Slice' : n < 80 ? 'Table Marshal' : 'Undefeated, Until Now';
const moodFor = (t) => t < 14 ? 'civil' : t < 32 ? 'peckish' : t < 55 ? 'grabby' : t < 85 ? 'lawless' : 'a disgrace';

const readBest = () => { try { return Number(localStorage.getItem(BEST)) || 0; } catch { return 0; } };
const saveBest = (n) => { try { localStorage.setItem(BEST, String(n)); } catch { /* not kept */ } };
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

let game;
export function start(dialog) {
  game ??= new LastSlice(dialog);
  game.open();
}

class LastSlice {
  constructor(dialog) {
    this.dialog = dialog;
    this.canvas = dialog.querySelector('canvas');
    this.table = dialog.querySelector('.table');
    this.pies = JSON.parse(dialog.dataset.pies);
    this.plate = new Image(800, 800); this.plate.src = dialog.dataset.plate;
    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    this.best = readBest();
    this.spoon = { x: 0, y: 0, mouse: false, swing: 0 };
    const at = (e) => { const box = this.canvas.getBoundingClientRect(); return [e.clientX - box.x, e.clientY - box.y]; };
    this.table.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { [this.spoon.x, this.spoon.y] = at(e); this.spoon.mouse = true; } });
    this.table.addEventListener('pointerleave', () => { this.spoon.mouse = false; });
    // Every finger counts, so two thumbs can play
    this.table.addEventListener('pointerdown', (e) => { if (e.button === 0) { this.spoon.mouse = e.pointerType !== 'touch'; this.smack(...at(e)); } });
    this.table.addEventListener('keydown', (e) => {
      const side = { ArrowRight: 0, ArrowDown: 1, ArrowLeft: 2, ArrowUp: 3 }[e.key];
      if (side === undefined) return;
      e.preventDefault();
      if (!e.repeat) this.smackSide(side * Math.PI / 2);
    });
    dialog.querySelector('[data-again]').addEventListener('click', () => this.begin());
    dialog.querySelector('.close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { cancelAnimationFrame(this.frame); document.documentElement.style.overflow = ''; });
  }
  part(name) { return this.dialog.querySelector(`[data-${name}]`); }
  open() {
    document.documentElement.style.overflow = 'hidden';
    this.dialog.showModal();
    this.begin();
    let before = 0;
    const loop = (now) => {
      this.frame = requestAnimationFrame(loop);
      const dt = Math.min(0.033, (now - before) / 1000 || 0); before = now;
      if (this.dialog.dataset.mode === 'play') { this.step(dt); this.draw(); }
    };
    this.frame = requestAnimationFrame(loop);
  }
  begin() {
    this.clock = 0; this.time = 0; this.score = 0; this.counts = {}; this.struck = 0; this.rescued = 0;
    this.slices = []; this.arms = []; this.words = []; this.crumbs = []; this.banned = 0;
    this.wait = 0.4; this.ending = 0; this.thief = null; this.bestBefore = this.best; this.playing = false;
    const old = this.pie;
    do this.pie = pick(this.pies); while (this.pie === old && this.pies.length > 1);
    this.photo = new Image(); this.photo.src = this.pie.photo;
    this.dialog.dataset.mode = 'play';
    this.part('how').hidden = false;
    this.table.focus({ preventScroll: true });
    this.sync();
    // The baker brings the slice, which also shows what the baker's hand looks like
    this.arms.push(this.arm('baker', -0.62, 1.5));
  }
  sync() {
    this.part('score').textContent = this.score;
    this.part('best').textContent = this.best;
    const mood = this.part('mood'), now = moodFor(this.time);
    if (mood.textContent !== now) mood.textContent = now;
  }
  size() {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight, m = Math.min(W, H);
    const cx = W / 2, cy = H / 2 + (H > W ? 14 : 24);
    return { W, H, cx, cy, u: clamp(m * 0.105, 34, 68), R: clamp(m * 0.25, 78, 200) };
  }

  // arms
  arm(kind, angle, takes) {
    return { kind, angle, takes, p: 0, t: 0, state: 'in', hits: KINDS[kind]?.hits ?? 1, flip: Math.random() < 0.5 ? -1 : 1, skin: pick(SKIN), sleeve: pick(SLEEVES), seed: Math.random() * 9 };
  }
  // Where the tip of an arm is: p is 0 just off the table and 1 at the pie
  tip(a, s) {
    const cos = Math.cos(a.angle), sin = Math.sin(a.angle);
    const edge = Math.min((cos > 0 ? s.W - s.cx : s.cx) / Math.abs(cos || 1e-6), (sin > 0 ? s.H - s.cy : s.cy) / Math.abs(sin || 1e-6));
    const near = s.R * 0.42, d = near + (edge + s.u * 0.3 - near) * (1 - a.p);
    return { x: s.cx + cos * d, y: s.cy + sin * d };
  }
  spawn() {
    const open = Object.entries(KINDS).filter(([name, k]) => this.time >= k.from && !(name === 'tentacle' && this.arms.some((a) => a.kind === name)));
    let roll = Math.random() * open.reduce((n, [, k]) => n + k.often, 0);
    const kind = (open.find(([, k]) => (roll -= k.often) < 0) ?? open[0])[0];
    const pace = Math.max(1.15, 3.9 * Math.exp(-this.time / 62));
    this.arms.push(this.arm(kind, this.freeAngle(), pace * KINDS[kind].slow));
  }
  freeAngle() {
    let best = 0, room = -1;
    for (let i = 0; i < 8; i++) {
      const angle = Math.random() * TAU - Math.PI;
      const gap = Math.min(TAU, ...this.arms.map((a) => Math.abs(Math.atan2(Math.sin(angle - a.angle), Math.cos(angle - a.angle)))));
      if (gap > room) { room = gap; best = angle; }
      if (gap > 0.9) break;
    }
    return best;
  }
  progress(a) {
    const q = Math.min(1, a.t / a.takes);
    if (a.kind === 'sneak') return q < 0.35 ? q / 0.35 * 0.55 : q < 0.8 ? 0.55 : 0.55 + (q - 0.8) / 0.2 * 0.45;
    if (a.kind === 'paw') return q < 0.5 ? q * 0.7 : 0.35 + (q - 0.5) * 1.3;
    if (a.kind === 'baker') return 1 - (1 - q) ** 2;
    return q;
  }

  // smacking
  smack(x, y) {
    if (this.dialog.dataset.mode !== 'play' || this.ending || this.banned > 0 || this.spoon.swing > 0.45) return;
    Object.assign(this.spoon, { x, y, swing: 1 });
    const s = this.size();
    let found = null, closest = Infinity;
    for (const a of this.arms) {
      if (a.state === 'hit' || a.state === 'out') continue;
      const t = this.tip(a, s), cos = Math.cos(a.angle), sin = Math.sin(a.angle);
      const along = Math.max(0, (x - t.x) * cos + (y - t.y) * sin);
      const off = Math.hypot(x - t.x - cos * along, y - t.y - sin * along);
      if (off < Math.max(40, s.u * 0.95) && off < closest) { closest = off; found = a; }
    }
    if (found) this.hit(found, x, y);
    else if (this.slices.length && Math.hypot(x - s.cx, y - s.cy) < s.R * 0.7) this.say('Not the pie.', x, y);
  }
  smackSide(angle) {
    if (this.dialog.dataset.mode !== 'play') return;
    const s = this.size(), side = this.arms.filter((a) => a.state !== 'hit' && a.state !== 'out' && Math.cos(a.angle - angle) >= Math.SQRT1_2 - 1e-6);
    const a = side.sort((b, c) => (c.state === 'take') - (b.state === 'take') || c.p - b.p)[0];
    this.spoon.mouse = false;
    if (a) { const t = this.tip(a, s); this.smack(t.x + Math.cos(a.angle) * s.u * 0.6, t.y + Math.sin(a.angle) * s.u * 0.6); }
    else this.smack(s.cx + Math.cos(angle) * s.R * 1.2, s.cy + Math.sin(angle) * s.R * 1.2);
  }
  hit(a, x, y) {
    if (a.kind === 'baker') {
      if (!this.playing) { this.say('Let the baker work.', x, y); return; }
      a.state = 'hit'; this.struck++; this.banned = 1.6; this.nextBaker = this.time + 16;
      this.say('That was the baker. Spoon confiscated.', x, y, 1.6);
      return;
    }
    a.stars = 1; a.hits--;
    const kind = KINDS[a.kind];
    if (a.hits > 0) { a.t = Math.max(0, a.t - a.takes * 0.3); a.p = this.progress(a); this.say(kind.says[0], x, y); return; }
    if (a.slice) { this.slices.push(a.slice); a.slice = null; this.rescued++; this.say('Put it back.', x, y); }
    else if (kind.hits > 1) this.say(kind.says[1], x, y);
    else if (!this.counts[a.kind] || Math.random() < 0.3) this.say(this.counts[a.kind] ? pick(kind.says) : kind.says[0], x, y);
    a.state = 'hit';
    this.counts[a.kind] = (this.counts[a.kind] ?? 0) + 1;
    this.score++;
    if (this.score > this.best) { this.best = this.score; saveBest(this.best); }
    if (this.score === 3) this.part('how').hidden = true;
    this.sync();
  }
  say(text, x, y, t = 1) { this.words = this.words.filter((w) => w.big).slice(-1); this.words.push({ text, x, y, t }); }

  step(dt) {
    this.clock += dt;
    this.spoon.swing = Math.max(0, this.spoon.swing - dt * 5);
    this.banned = Math.max(0, this.banned - dt);
    for (const w of this.words) w.t -= dt;
    this.words = this.words.filter((w) => w.t > 0);

    if (this.playing && !this.ending) {
      this.time += dt; this.sync();
      if ((this.wait -= dt) < 0) { this.spawn(); this.wait = Math.max(0.34, 1.75 * Math.exp(-this.time / 62)) * (0.75 + Math.random() * 0.5); }
      if (this.time > this.nextBaker) {
        if (this.slices.length < 3) this.arms.push(this.arm('baker', this.freeAngle(), Math.max(1.7, 3 - this.time / 50)));
        this.nextBaker = this.time + 13 + Math.random() * 5;
      }
    }
    for (const a of this.arms) {
      if (a.stars) a.stars = Math.max(0, a.stars - dt * 4);
      if (a.state === 'in') {
        a.t += dt; a.p = this.progress(a);
        if (a.p >= 1) this.arrive(a);
      } else a.p -= dt / (a.state === 'hit' ? 0.3 : a.state === 'take' ? 0.95 : 0.7);
      if (a.p < 0 && a.slice) this.thief = a.kind;
    }
    this.arms = this.arms.filter((a) => a.p >= 0);
    if (this.playing && !this.ending && !this.slices.length && !this.arms.some((a) => a.slice)) {
      this.ending = 1.8; this.words = [{ text: 'And it’s gone.', big: true, t: 2 }];
      for (const a of this.arms) a.state = 'out';
    }
    if (this.ending && (this.ending -= dt) <= 0) this.finish();
  }
  arrive(a) {
    if (a.kind === 'baker') {
      const used = this.slices.concat(this.arms.map((b) => b.slice).filter(Boolean)).map((p) => p.place);
      const place = [0, 1, 2].find((n) => !used.includes(n));
      if (place !== undefined) this.slices.push({ place });
      a.state = 'out';
      if (!this.playing) {
        this.playing = true; this.nextBaker = 11 + Math.random() * 3; this.wait = 1.1;
        this.words = [{ text: 'This is the last slice.', small: `${this.pie.name}, by ${this.pie.baker}`, big: true, t: 2.4 }];
      } else this.words = [{ text: 'The baker found another.', big: true, t: 1.2 }];
      return;
    }
    a.slice = this.slices.pop() ?? null;
    a.state = a.slice ? 'take' : 'out';
    if (a.slice) for (let i = 0; i < 5; i++) this.crumbs.push({ a: Math.random() * TAU, d: Math.random() * 0.5, r: 2 + Math.random() * 3 });
    this.crumbs = this.crumbs.slice(-40);
  }
  finish() {
    this.ending = 0;
    this.part('rank').textContent = rankFor(this.score);
    this.part('story').textContent = `${KINDS[this.thief]?.thief ?? 'Someone'} left with the last slice of ${this.pie.name}.`;
    const lines = new Map();
    for (const [kind, n] of Object.entries(this.counts)) lines.set(KINDS[kind].label, (lines.get(KINDS[kind].label) ?? 0) + n);
    if (this.rescued) lines.set('Slices returned to plate', this.rescued);
    if (this.struck) lines.set('Bakers struck', this.struck);
    lines.set('Hands turned away', this.score);
    lines.set('Pie remaining', 'None');
    this.part('lines').replaceChildren(...[...lines].map(([name, value]) => {
      const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = name; dd.textContent = value; row.append(dt, dd);
      return row;
    }));
    this.part('record').hidden = this.score <= this.bestBefore;
    this.dialog.dataset.mode = 'over';
    this.part('again').focus({ preventScroll: true });
  }

  // drawing
  draw() {
    const cv = this.canvas;
    if (!cv.clientWidth) return;
    const s = this.size(), { W, H, cx, cy, R } = s, r = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r); }
    const c = cv.getContext('2d'); c.setTransform(r, 0, 0, r, 0, 0);
    this.scenery(c, s);
    c.fillStyle = 'rgba(28,39,66,0.25)'; c.beginPath(); c.arc(cx + 5, cy + 10, R * 0.98, 0, TAU); c.fill();
    if (this.plate.naturalWidth) c.drawImage(this.plate, cx - R, cy - R, R * 2, R * 2);
    c.fillStyle = '#b87a33';
    for (const b of this.crumbs) { c.beginPath(); c.arc(cx + Math.cos(b.a) * b.d * R, cy + Math.sin(b.a) * b.d * R, b.r, 0, TAU); c.fill(); }
    for (const p of this.slices) this.slice(c, cx, cy, PLACES[p.place], R * 0.7);
    for (const a of this.arms) this.drawArm(c, s, a);
    this.drawSpoon(c, s);
    for (const w of this.words) this.drawWords(c, s, w);
    this.table.style.cursor = this.banned > 0 ? 'not-allowed' : '';
  }
  scenery(c, { W, H, cx, cy, u, R }) {
    // a diner table: laminate, a metal edge, somebody's coffee, a napkin and a knife
    c.fillStyle = '#86a3ab'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#94afb6'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath();
    for (let i = 0; i < 90; i++) { const x = i * 197.3 % W, y = i * 131.7 % H, t = i * 2.4; c.moveTo(x, y); c.lineTo(x + Math.cos(t) * 13, y + Math.sin(t) * 13); }
    c.stroke();
    c.strokeStyle = '#dfe6e6'; c.lineWidth = 12; c.strokeRect(0, 0, W, H);
    c.strokeStyle = '#5f7d86'; c.lineWidth = 2; c.strokeRect(7, 7, W - 14, H - 14);
    const tall = H > W, nx = tall ? cx - R * 0.95 : cx - R * 2.05, ny = tall ? cy + R * 1.75 : cy;
    c.save(); c.translate(nx, ny); c.rotate(tall ? 1.4 : -0.07);
    c.fillStyle = 'rgba(28,39,66,0.18)'; c.fillRect(-u * 0.75 + 4, -u * 1.5 + 7, u * 1.5, u * 3);
    c.fillStyle = '#fffdf8'; c.fillRect(-u * 0.75, -u * 1.5, u * 1.5, u * 3);
    c.fillStyle = '#c65a4b'; c.fillRect(-u * 0.6, -u * 1.5, 4, u * 3); c.fillRect(u * 0.6 - 4, -u * 1.5, 4, u * 3);
    c.strokeStyle = '#8b979b'; c.lineWidth = u * 0.17; c.beginPath(); c.moveTo(0, u * 1.15); c.lineTo(0, u * 0.1); c.stroke();
    c.fillStyle = '#b4bec0'; c.beginPath(); c.moveTo(-u * 0.12, u * 0.15); c.lineTo(-u * 0.12, -u * 1.1); c.quadraticCurveTo(u * 0.26, -u * 0.8, u * 0.16, u * 0.15); c.fill();
    c.restore();
    const mx = tall ? cx + R * 0.95 : cx + R * 2, my = tall ? cy - R * 1.75 : cy - R * 0.62, mr = u * 0.82;
    c.fillStyle = 'rgba(28,39,66,0.2)'; c.beginPath(); c.arc(mx + 4, my + 8, mr * 1.04, 0, TAU); c.fill();
    c.strokeStyle = '#f5eedf'; c.lineWidth = u * 0.24; c.beginPath(); c.arc(mx + mr * 1.05, my + mr * 0.3, mr * 0.42, -1.6, 2.2); c.stroke();
    c.fillStyle = '#fffdf8'; c.beginPath(); c.arc(mx, my, mr, 0, TAU); c.fill();
    c.fillStyle = '#d8ccb4'; c.beginPath(); c.arc(mx, my, mr * 0.84, 0, TAU); c.fill();
    c.fillStyle = '#4a2c17'; c.beginPath(); c.arc(mx, my + 2, mr * 0.77, 0, TAU); c.fill();
    c.strokeStyle = '#7a4f2d'; c.lineWidth = 3; c.beginPath(); c.arc(mx, my, mr * 0.55, 3.5, 4.8); c.stroke();
  }
  // A slice with its point at x, y, cut from the photo of a winning pie
  slice(c, x, y, angle, r) {
    const wedge = (grow = 0) => { c.beginPath(); c.moveTo(-grow, 0); c.arc(0, 0, r + grow, -SLICE / 2, SLICE / 2); c.closePath(); };
    c.save(); c.translate(x, y);
    c.save(); c.translate(3, r * 0.1); c.rotate(angle); c.fillStyle = 'rgba(28,39,66,0.25)'; wedge(2); c.fill(); c.restore();
    c.save(); c.translate(0, r * 0.06); c.rotate(angle); c.fillStyle = '#8f5a22'; wedge(); c.fill(); c.restore();
    c.rotate(angle);
    c.fillStyle = '#d99b4a'; wedge(); c.fill();
    if (this.photo.naturalWidth) { c.save(); wedge(); c.clip(); c.rotate(-angle); c.drawImage(this.photo, -r, -r, r * 2, r * 2); c.restore(); }
    c.fillStyle = '#e2ab5c'; c.strokeStyle = '#a8702a'; c.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) { const t = (i / 6 - 0.5) * SLICE * 0.94; c.beginPath(); c.ellipse(Math.cos(t) * r * 0.98, Math.sin(t) * r * 0.98, r * 0.065, r * 0.085, t, 0, TAU); c.fill(); c.stroke(); }
    c.restore();
  }
  // Arms are drawn pointing right, with the fingertips at 0, 0
  drawArm(c, s, a) {
    const { u } = s, t = this.tip(a, s), long = Math.max(s.W, s.H) + u * 3;
    const wiggle = this.still.matches ? 0 : Math.sin(this.clock * 9 + a.seed);
    const grip = a.state === 'take' || a.state === 'hit' || (a.kind === 'baker' && a.state === 'in');
    const line = (color, width, ...points) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
    const limb = (fill, edge, width, ...points) => { line(edge, width + 4, ...points); line(fill, width, ...points); };
    c.save(); c.translate(t.x, t.y); c.rotate(a.angle + Math.PI); c.lineCap = 'round'; c.lineJoin = 'round';
    c.save(); c.rotate(-a.angle - Math.PI); c.translate(4, 10); c.rotate(a.angle + Math.PI); line('rgba(28,39,66,0.2)', u * 0.9, [-long, 0], [-u * 0.6, 0]); c.restore();
    const slice = a.slice || (a.kind === 'baker' && a.state === 'in');
    if (slice) this.slice(c, u * 0.55, 0, Math.PI, s.R * 0.7);
    c.scale(1, a.flip);
    const sleeve = (fill, trim, width, end) => { c.lineCap = 'butt'; line(fill, width, [-long, 0], [end, 0]); line(trim, width * 1.08, [end - u * 0.3, 0], [end, 0]); c.lineCap = 'round'; };

    if (a.kind === 'baker') {
      sleeve('#fffdf8', '#dccfb3', u * 1.05, -u * 1.75);
      limb('#a8402f', '#7d2c20', u * 0.44, [-u * 1.05, u * 0.4], [-u * 0.5, u * 0.78]);
      limb('#a8402f', '#7d2c20', u * 1.06, [-u * 1.3, 0], [-u * 0.42, 0]);
      line('#a8402f', u * 0.4, [-u * 1.05, u * 0.36], [-u * 0.62, u * 0.66]);
      line('#d9a441', 3, [-u * 1.35, -u * 0.3], [-u * 0.2, -u * 0.3]); line('#d9a441', 3, [-u * 1.35, 0], [-u * 0.05, 0]); line('#d9a441', 3, [-u * 1.35, u * 0.3], [-u * 0.2, u * 0.3]);
      c.lineCap = 'butt'; line('#fffdf8', u * 1.24, [-u * 1.8, 0], [-u * 1.42, 0]);
    } else if (a.kind === 'paw') {
      limb('#b9793f', '#7a4a20', u * 0.66, [-long, 0], [-u * 0.45, 0]);
      limb('#f5eedf', '#7a4a20', u * 0.74, [-u * 0.55, 0], [-u * 0.42, 0]);
      for (const y of [-0.27, 0, 0.27]) { limb('#f5eedf', '#7a4a20', u * 0.22, [-u * 0.3, u * y], [-u * (y ? 0.18 : 0.1) + wiggle * 1.5, u * y]); line('#1c2742', u * 0.08, [-u * (y ? 0.09 : 0.01) + wiggle * 1.5, u * y], [u * (y ? 0 : 0.08) + wiggle * 1.5, u * y]); }
    } else if (a.kind === 'tentacle') {
      const wave = (d) => Math.sin(d * 1.1 - this.clock * (this.still.matches ? 0 : 4)) * Math.min(1, d) * u * 0.22;
      const steps = Array.from({ length: 34 }, (_, i) => i * 0.42);
      const width = (d) => u * Math.min(1.15, 0.22 + d * 0.22);
      for (const [color, grow] of [['#4a3a66', 5], ['#7d6a9e', 0]]) for (const d of steps) { c.fillStyle = color; c.beginPath(); c.arc(-d * u, wave(d), width(d) / 2 + grow / 2, 0, TAU); c.fill(); line(color, width(d) + grow, [-d * u, wave(d)], [-(d + 0.42) * u, wave(d + 0.42)]); }
      c.fillStyle = '#e6d9ee'; for (const d of steps) { c.beginPath(); c.arc(-(d + 0.2) * u, wave(d) + width(d) * 0.27, width(d) * 0.13, 0, TAU); c.fill(); }
    } else {
      const space = a.kind === 'glove';
      const [skin, edge] = space ? ['#eef1f0', '#8b979b'] : a.skin;
      const back = a.kind === 'fork' ? -u * 1.35 : 0; // the fork reaches first
      if (back) { limb('#d3dadb', '#75858a', u * 0.1, [back - u * 0.3, 0], [-u * 0.62, 0]); limb('#d3dadb', '#75858a', u * 0.12, [-u * 0.5, -u * 0.2], [-u * 0.62, 0], [-u * 0.5, u * 0.2]); for (const y of [-0.21, -0.07, 0.07, 0.21]) limb('#d3dadb', '#75858a', u * 0.055, [-u * 0.48, u * y], [0, u * y]); }
      c.translate(back, 0);
      const big = space ? 1.3 : 1, curl = grip || back ? 0.3 : 0;
      if (space) sleeve('#fffdf8', '#a8402f', u * 1.25, -u * 1.55); else sleeve(a.sleeve[0], a.sleeve[1], u * 0.98, -u * 1.45);
      limb(skin, edge, u * 0.5 * big, [-u * 1.4, 0], [-u * 1, 0]);
      limb(skin, edge, u * 0.24 * big, [-u * 1.05, u * 0.3], [-u * (0.62 + curl * 0.3), u * (0.6 - curl * 0.5)]);
      limb(skin, edge, u * 0.66 * big, [-u * 0.98, 0], [-u * 0.86, 0]);
      [[-0.3, 0.2], [-0.105, 0.05], [0.09, 0], [0.28, 0.12]].forEach(([y, short], i) => limb(skin, edge, u * 0.17 * big, [-u * 0.7, u * y * big], [-u * (0.1 + short + curl) + (curl ? 0 : Math.sin(this.clock * 9 + a.seed + i * 1.3) * (this.still.matches ? 0 : u * 0.05)), u * y * big * 0.95]));
      line(skin, u * 0.6 * big, [-u * 0.98, 0], [-u * 0.86, 0]);
      if (space) { c.lineCap = 'butt'; line('#b4bec0', u * 1.12, [-u * 1.62, 0], [-u * 1.42, 0]); }
      c.translate(-back, 0);
    }
    if (a.stars) {
      c.strokeStyle = '#fffdf8'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath();
      for (let i = 0; i < 8; i++) { const q = i / 8 * TAU, d = u * (1.6 - a.stars * 0.6); c.moveTo(-u * 0.6 + Math.cos(q) * d, Math.sin(q) * d); c.lineTo(-u * 0.6 + Math.cos(q) * (d + u * 0.35 * a.stars), Math.sin(q) * (d + u * 0.35 * a.stars)); }
      c.stroke();
    }
    c.restore();
  }
  drawSpoon(c, { u }) {
    const { x, y, mouse, swing } = this.spoon;
    if (this.banned > 0 || (!mouse && !swing)) return;
    const lift = 1 - Math.min(1, swing * 1.4); // 0 on the table, 1 raised
    c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(28,39,66,0.22)'; c.beginPath(); c.ellipse(4 + lift * 10, 6 + lift * 16, u * 0.42, u * 0.52, -0.7, 0, TAU); c.fill();
    c.rotate(-0.72 + lift * 0.3); c.scale(1 + lift * 0.12, 1 + lift * 0.12);
    c.lineCap = 'round';
    for (const [color, grow] of [['#7a4a20', 4], ['#c98f4a', 0]]) {
      c.strokeStyle = color; c.lineWidth = u * 0.2 + grow; c.beginPath(); c.moveTo(0, u * 0.4); c.lineTo(0, u * 3.1); c.stroke();
      c.fillStyle = color; c.beginPath(); c.ellipse(0, 0, u * 0.42 + grow / 2, u * 0.56 + grow / 2, 0, 0, TAU); c.fill();
    }
    c.fillStyle = '#b1763a'; c.beginPath(); c.ellipse(0, -u * 0.03, u * 0.28, u * 0.4, 0, 0, TAU); c.fill();
    c.restore();
  }
  drawWords(c, { W, H, cx, cy, R }, w) {
    c.textAlign = 'center';
    if (w.big) {
      const size = W > 700 ? 54 : 32, y = Math.max(136, cy - R - 34) - (w.small ? 20 : 0);
      c.lineJoin = 'round'; c.strokeStyle = '#1c2742'; c.fillStyle = '#fffdf8';
      c.font = `700 ${size}px 'Fraunces Variable', Georgia, serif`; c.lineWidth = 10;
      c.strokeText(w.text, cx, y); c.fillText(w.text, cx, y);
      if (w.small) { c.font = `700 ${W > 700 ? 22 : 18}px 'Libre Franklin Variable', Arial, sans-serif`; c.lineWidth = 7; c.strokeText(w.small, cx, y + size * 0.4 + 17); c.fillText(w.small, cx, y + size * 0.4 + 17); }
      return;
    }
    c.font = `700 ${W > 700 ? 20 : 17}px 'Libre Franklin Variable', Arial, sans-serif`;
    const half = c.measureText(w.text).width / 2 + 14, x = clamp(w.x, half + 10, W - half - 10), y = clamp(w.y - 78, 96, H - 60);
    c.fillStyle = '#fffdf8'; c.beginPath(); c.roundRect(x - half, y, half * 2, 38, 6); c.fill();
    c.fillStyle = '#1c2742'; c.fillText(w.text, x, y + 26);
  }
}
