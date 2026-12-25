// Last Slice, the game on the lost page. Loaded by LastSlice.astro when someone plays.
// The table is seen from above. Hands come in from the edges, and distances are in hand sizes (u).
const TAU = Math.PI * 2;
const BEST = 'guys-and-pies:last-slice-best';
const SLICES = 6; // a whole pie, which earns a new one
const SLICE = TAU / SLICES * 0.97; // how wide a slice is, in radians
const PLACES = Array.from({ length: SLICES }, (_, i) => -TAU / 4 + i / SLICES * TAU); // where the slices point
const SKIN = [['#f0c8a0', '#c08a5c'], ['#d9a06b', '#a66c3c'], ['#a9693f', '#77431f'], ['#6f4427', '#472814']];
const SLEEVES = [['#1c2742', '#f5eedf'], ['#f5eedf', '#1c2742'], ['#3f6b5c', '#f5eedf'], ['#d9a441', '#1c2742'], ['#5b4a78', '#f5eedf']];

// from: seconds before this visitor turns up. slow: how long it takes compared with an ordinary hand.
const KINDS = {
  hand: { from: 0, often: 6, slow: 1, hits: 1, label: 'Hands, assorted', thief: 'A hand', says: ['No.', 'Not yours.', 'Ask the baker.', 'Hands off.', 'We saw that.'] },
  fork: { from: 12, often: 2.4, slow: 0.95, hits: 1, label: 'Forks', thief: 'A fork', says: ['Fork noted.', 'Bold.', 'Put it down.'] },
  sneak: { from: 28, often: 2, slow: 1.35, hits: 1, label: 'Hands, assorted', thief: 'A hand that was “just resting”', says: ['Just resting?', 'Nice try.'] },
  paw: { from: 40, often: 2.2, slow: 0.72, hits: 1, label: 'Dog', thief: 'An unapologetic dog', says: ['That was a dog.', 'Same dog.', 'Good dog. No.'] },
  impostor: { from: 55, often: 1.5, slow: 1.1, hits: 1, label: 'Impostors', thief: 'Someone in the wrong oven mitt', says: ['That was not the baker.', 'Wrong mitt.'] },
  glove: { from: 75, often: 1.2, slow: 1.7, hits: 2, label: 'Astronauts', thief: 'An astronaut', says: ['Long way to come.', 'Go home.'] },
  raccoon: { from: 95, often: 1.3, slow: 0.95, hits: 1, label: 'Raccoon paws', thief: 'A raccoon', says: ['Raccoon.', 'Both of them.', 'Check the bins.'] },
  tentacle: { from: 115, often: 1.4, slow: 1.5, hits: 2, label: 'Unclear', thief: 'Something with suckers', says: ['That is not a guy.', 'No, thank you.'] },
};
// Smacks fill a meter. It pays out a coaster, then a choice of spoon upgrade, then a coaster, and so on.
// Each one belongs to a meetup and shows its theme. A new meetup has none until you add one here.
// A coaster is smacked once to collect it, and again at the side of the table to use it. lasts is in seconds.
const POWERS = [
  { id: 'whole', short: 'Two more slices', meetup: 1, does: 'Two more slices.' },
  { id: 'fireworks', short: 'Everyone goes home', meetup: 4, does: 'Everybody back up.' },
  { id: 'versus', short: 'Hands fight each other', meetup: 5, lasts: 8, does: 'Sides were assigned. They are fighting.' },
  { id: 'turkey', short: 'Guards the pie', meetup: 6, lasts: 7, does: 'Nobody will touch the turkey.' },
  { id: 'stop', short: 'Stops time', meetup: 7, lasts: 3.14, does: 'Time stops.' },
  { id: 'ball', short: 'Knocks hands away', meetup: 8, lasts: 8, does: 'The ball is defending.' },
  { id: 'choice', short: 'A surprise', meetup: 9, does: '' }, // Baker's choice: any of the others
  { id: 'snow', short: 'Slows everyone', meetup: 10, lasts: 8, does: 'Everyone slows down.' },
  { id: 'rewind', short: 'Sends hands back', meetup: 11, does: 'Take two. Everyone back to their places.' },
];
// Upgrades stay for the rest of the game. does has one line for each level.
const UPGRADES = [
  { id: 'whole', meetup: 1, name: 'A generous baker', does: ['The baker brings pie more often.', 'Even more often.'] },
  { id: 'ladle', meetup: 2, name: 'A bigger bowl', does: ['Smacks hit every hand nearby.', 'Smacks reach further.', 'Now it’s basically a ladle.'] },
  { id: 'guest', meetup: 3, name: 'A second spoon', does: ['A guest stays and smacks on their own.', 'The guest gets quicker.', 'The guest is showing off.'] },
  { id: 'fireworks', meetup: 4, name: 'A sparkler on the handle', does: ['Every 20th smack sends everyone home.', 'Every 16th smack sends everyone home.', 'Every 12th smack sends everyone home.'] },
  { id: 'versus', meetup: 5, name: 'A double-sided spoon', does: ['Tough visitors leave after one smack.'] },
  { id: 'stop', meetup: 7, name: '3.14 more seconds', does: ['Coasters last 3.14 seconds longer.', 'And another 3.14 seconds.'] },
  { id: 'ball', meetup: 8, name: 'Extra bounce', does: ['Each smack knocks back one more hand.', 'Each smack knocks back two more hands.'] },
  { id: 'snow', meetup: 10, name: 'A frosted spoon', does: ['Hands move 8% slower.', 'Hands move 16% slower.', 'Hands move 24% slower.'] },
  { id: 'rewind', meetup: 11, name: 'Take two', does: ['If the last slice goes, you get it back. Once.', 'One more second chance.', 'And one more after that.'] },
];
const rankFor = (n) => n < 10 ? 'Bystander' : n < 50 ? 'Assistant to the Spoon' : n < 120 ? 'Keeper of the Slice' : n < 250 ? 'Table Marshal' : 'Undefeated, Until Now';
const moodFor = (t) => t < 25 ? 'civil' : t < 60 ? 'peckish' : t < 110 ? 'grabby' : t < 180 ? 'lawless' : 'a disgrace';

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
    this.themes = JSON.parse(dialog.dataset.themes);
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
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat && this.coaster) this.smack(...this.coasterAt(this.size())); return; }
      if (/^[1-9]$/.test(e.key)) { const held = this.stash[e.key - 1]; if (held && !e.repeat) this.use(held); return; }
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
    this.powers = new Map(); this.used = 0; this.bag = []; this.coaster = null; this.streak = 0;
    this.levels = {}; this.stash = []; this.found = 0; this.charge = 0; this.rewards = 0; this.smacks = 0; this.saves = 0;
    this.sparks = []; this.guest = { x: 0, y: 0, mouse: true, swing: 0, wait: 0 };
    this.wait = 0.4; this.ending = 0; this.thief = null; this.bestBefore = this.best; this.playing = false;
    this.whole = 0; this.queue = []; this.done = 0; this.slide = 0;
    this.newPie();
    this.dialog.dataset.mode = 'play';
    this.part('how').hidden = false;
    this.table.focus({ preventScroll: true });
    this.sync();
  }
  // The baker brings the first slice, which also shows what the baker's hand looks like
  newPie() {
    const next = () => { if (!this.queue.length) this.queue = this.pies.filter((p) => p !== this.pie).sort(() => Math.random() - 0.5); return this.queue.pop(); };
    this.pie = this.coming ?? next();
    this.photo = this.comingPhoto ?? Object.assign(new Image(), { src: this.pie.photo });
    this.coming = next();
    this.comingPhoto = Object.assign(new Image(), { src: this.coming.photo });
    this.slices = []; this.crumbs = []; this.started = this.time; this.playing = false;
    this.arms.push(this.arm('baker', -0.62, 1.5));
  }
  // How hard it is: each pie starts a little easier than the last one ended
  heat() { return this.whole * 31 + Math.min(100, this.time - this.started) * 0.65; }
  finishPie() {
    this.whole++; this.done = 3; this.playing = false;
    this.powers.clear();
    for (const a of this.arms) a.state = 'out';
    this.words = [{ text: 'That’s a whole pie.', small: `${this.pie.name}, by ${this.pie.baker}, is safe.`, big: true, t: 2.1 }];
    this.burst();
  }
  sync() {
    this.part('score').textContent = this.score;
    this.part('best').textContent = this.best;
    const mood = this.part('mood'), now = moodFor(this.heat());
    if (mood.textContent !== now) mood.textContent = now;
    this.part('pie').textContent = this.whole + 1;
    const next = this.part('next'), coming = this.upgradeNext() ? 'Spoon upgrade' : 'Coaster';
    if (next.textContent !== coming) next.textContent = coming;
    this.part('charge').style.width = Math.min(1, this.charge / this.need()) * 100 + '%';
  }
  level(id) { return this.levels[id] ?? 0; }
  need() { return Math.min(26, 8 + this.rewards * 1.5); }
  upgradeNext() { return this.rewards % 2 === 1 && this.upgradesLeft().length > 0; }
  upgradesLeft() { return UPGRADES.filter((g) => this.themes[g.meetup] && this.level(g.id) < g.does.length); }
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
    const open = Object.entries(KINDS).filter(([name, k]) => this.heat() >= k.from && !(name === 'tentacle' && this.arms.some((a) => a.kind === name)));
    let roll = Math.random() * open.reduce((n, [, k]) => n + k.often, 0);
    const kind = (open.find(([, k]) => (roll -= k.often) < 0) ?? open[0])[0];
    const pace = (1.1 + 2.8 * Math.exp(-this.heat() / 170)) / (1 + Math.max(0, this.whole - 6) / 5); // a few pies in, it gets serious
    const angle = this.freeAngle();
    this.arms.push(this.arm(kind, angle, pace * KINDS[kind].slow));
    if (kind === 'raccoon') this.arms.push(this.arm(kind, angle + 0.42, pace * KINDS[kind].slow * 1.12)); // it has two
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
    if (this.coaster) {
      const [px, py] = this.coasterAt(s);
      if (Math.hypot(x - px, y - py) < Math.max(38, s.u * 0.85)) { this.collect(); return; }
    }
    // A hand reaching across the stash is smacked first
    const near = this.stash.map((h, i) => { const [hx, hy] = this.stashAt(s, i); return { h, d: Math.hypot(x - hx, y - hy) }; }).sort((a, b) => a.d - b.d)[0];
    const held = near && near.d < Math.max(26, this.trayAt(s, this.stash.length).r * 1.1) && near.h;
    const handHere = held && this.arms.some((a) => { const t = this.tip(a, s); return a.kind !== 'baker' && this.reaching(a) && Math.hypot(t.x - x, t.y - y) < s.u * 0.9; });
    if (held && !handHere) { this.use(held); return; }
    const reach = [0, 1.5, 2.1, 2.8][this.level('ladle')] * s.u;
    if (reach) {
      const near = this.arms.filter((a) => { const t = this.tip(a, s); return a.kind !== 'baker' && this.reaching(a) && Math.hypot(t.x - x, t.y - y) < reach; });
      if (near.length) { for (const a of near) this.hit(a, x, y); return; }
    }
    let found = null, closest = Infinity;
    for (const a of this.arms) {
      if (!this.reaching(a)) continue;
      const t = this.tip(a, s), cos = Math.cos(a.angle), sin = Math.sin(a.angle);
      const along = Math.max(0, (x - t.x) * cos + (y - t.y) * sin);
      const off = Math.hypot(x - t.x - cos * along, y - t.y - sin * along);
      if (off < Math.max(40, s.u * 0.95) && off < closest) { closest = off; found = a; }
    }
    if (found) this.hit(found, x, y);
    else {
      this.streak = 0;
      const { mug, napkin } = this.places(s);
      if (this.slices.length && Math.hypot(x - s.cx, y - s.cy) < s.R * 0.7) this.say(this.powers.has('turkey') ? 'It’s already cooked.' : 'Not the pie.', x, y);
      else if (Math.hypot(x - mug.x, y - mug.y) < s.u) this.say('That was coffee.', x, y);
      else if (Math.hypot(x - napkin.x, y - napkin.y) < s.u) this.say('The napkin did nothing.', x, y);
    }
  }
  reaching(a) { return a.state === 'in' || a.state === 'take'; }
  smackSide(angle) {
    if (this.dialog.dataset.mode !== 'play') return;
    const s = this.size(), side = this.arms.filter((a) => this.reaching(a) && Math.cos(a.angle - angle) >= Math.SQRT1_2 - 1e-6);
    const a = side.sort((b, c) => (c.state === 'take') - (b.state === 'take') || c.p - b.p)[0];
    this.spoon.mouse = false;
    if (a) { const t = this.tip(a, s); this.smack(t.x + Math.cos(a.angle) * s.u * 0.6, t.y + Math.sin(a.angle) * s.u * 0.6); }
    else this.smack(s.cx + Math.cos(angle) * s.R * 1.2, s.cy + Math.sin(angle) * s.R * 1.2);
  }
  hit(a, x, y) {
    if (a.kind === 'baker') {
      if (!this.playing) { this.say('Let the baker work.', x, y); return; }
      a.state = 'hit'; this.struck++; this.streak = 0; this.banned = 1.6; this.nextBaker = this.time + 10;
      this.say('That was the baker. Spoon confiscated.', x, y, 1.6);
      return;
    }
    a.stars = 1; a.hits -= this.level('versus') ? 2 : 1;
    const kind = KINDS[a.kind];
    if (a.hits > 0) { a.t = Math.max(0, a.t - a.takes * 0.3); a.p = this.progress(a); this.say(kind.says[0], x, y); return; }
    if (a.slice) this.say('Put it back.', x, y);
    else if (kind.hits > 1) this.say(kind.says[1], x, y);
    else if (!this.counts[a.kind] || Math.random() < 0.3) this.say(this.counts[a.kind] ? pick(kind.says) : kind.says[0], x, y);
    this.knock(a);
    this.charge++; this.smacks++;
    if (++this.streak % 10 === 0 && this.charge < this.need()) { this.charge = this.need(); this.say(`${this.streak} without a miss. Very good.`, x, y, 1.4); }
    const others = this.arms.filter((b) => b.kind !== 'baker' && this.reaching(b) && b.p > 0.1).sort((b, c) => c.p - b.p);
    others.slice(0, this.level('ball')).forEach((b) => this.knock(b));
    if (this.sparkler() === 0) this.fireworks();
  }
  // Smacks left until the sparkler goes off, or -1 without one. 0 means it goes off now.
  sparkler() { const every = [0, 20, 16, 12][this.level('fireworks')]; return every ? (every - this.smacks % every) % every : -1; }
  // Sends an arm home, whoever did it
  knock(a) {
    if (a.slice) { this.slices.push(a.slice); a.slice = null; this.rescued++; }
    a.state = 'hit'; a.stars = 1;
    this.counts[a.kind] = (this.counts[a.kind] ?? 0) + 1;
    this.score++;
    if (this.score > this.best) { this.best = this.score; saveBest(this.best); }
    if (this.score >= 3) this.part('how').hidden = true;
    this.sync();
  }

  // power-ups
  places({ W, H, cx, cy, R }) {
    return H > W ? { napkin: { x: cx - R * 0.95, y: cy + R * 1.75 }, mug: { x: cx + R * 0.95, y: cy - R * 1.75 } } : { napkin: { x: cx - R * 1.45, y: cy }, mug: { x: cx + R * 1.42, y: cy - R * 0.95 } };
  }
  coasterAt({ W, H, cx, cy, u, R }) {
    const { angle } = this.coaster;
    return [clamp(cx + Math.cos(angle) * R * 1.55, u * 0.82 + 62, W - u * 0.82 - 62), clamp(cy + Math.sin(angle) * R * 1.55, (W < 700 ? 150 : 100) + u * 0.8, H - 70 - u * 0.8)];
  }
  reward() { this.charge = 0; this.rewards++; }
  // Everything waits while an upgrade is chosen
  choose() {
    const offers = this.upgradesLeft().sort(() => Math.random() - 0.5).slice(0, 3);
    this.part('offers').replaceChildren(...offers.map((g) => {
      const button = document.createElement('button'), picture = document.createElement('canvas'), level = this.level(g.id);
      button.type = 'button'; picture.width = picture.height = 144;
      const c = picture.getContext('2d'); c.translate(72, 72); c.scale(58, 58); this.icon(c, g.id);
      const words = document.createElement('span');
      const add = (tag, text) => { const el = document.createElement(tag); el.textContent = text; words.append(el); };
      add('strong', g.name); add('span', g.does[level]);
      add('small', this.themes[g.meetup] + (g.does.length > 1 ? ` · Level ${level + 1} of ${g.does.length}` : ''));
      button.append(picture, words);
      button.addEventListener('click', () => this.upgrade(g));
      return button;
    }));
    const box = this.part('offers');
    // A smack already on its way shouldn't pick one
    box.inert = true;
    this.words = []; this.draw();
    this.dialog.dataset.mode = 'choose';
    setTimeout(() => { box.inert = false; if (this.dialog.dataset.mode === 'choose') box.firstElementChild.focus({ preventScroll: true }); }, 600);
  }
  upgrade(g) {
    if (this.dialog.dataset.mode !== 'choose') return;
    this.levels[g.id] = this.level(g.id) + 1;
    if (g.id === 'rewind') this.saves++;
    this.reward(); this.sync();
    this.spoon.mouse = false; this.spoon.swing = 0;
    this.words = [{ text: g.name, big: true, t: 1.2 }];
    this.wait = Math.max(this.wait, 0.8);
    this.dialog.dataset.mode = 'play';
    this.table.focus({ preventScroll: true });
  }
  putCoaster() {
    if (!this.bag.length) this.bag = POWERS.filter((p) => this.themes[p.meetup]).sort(() => Math.random() - 0.5);
    this.coaster = { power: this.bag.pop(), angle: pick([0.5, 0.8, 2.35, 2.65, 3.6, 3.9, 5.5, 5.8]), t: 8, first: !this.found };
  }
  collect() {
    const { power } = this.coaster;
    this.coaster = null; this.found++;
    const held = this.stash.find((h) => h.power === power);
    if (held) held.count++; else this.stash.push({ power, count: 1 });
    this.words = [{ text: this.themes[power.meetup], small: `${power.short}. Smack it on the right to use it.`, big: true, t: 1.8 }];
  }
  // The stash runs down the right side and the upgrades down the left
  trayAt({ W, H, u }, count) {
    const top = (W < 700 ? 146 : 104), space = (H - 24 - top) / Math.max(1, count), r = Math.min(clamp(u * 0.55, 20, 34), space / 2 - 2);
    return { r, top, gap: Math.min(space, r * 2 + 12), edge: 16 + r };
  }
  stashAt(s, i) { const t = this.trayAt(s, this.stash.length); return [s.W - t.edge, t.top + t.r + i * t.gap]; }
  use(held) {
    if (!this.playing || this.ending) return;
    let { power } = held;
    const theme = this.themes[power.meetup];
    if (--held.count < 1) this.stash.splice(this.stash.indexOf(held), 1);
    this.used++;
    if (power.id === 'choice') power = pick(POWERS.filter((p) => p.id !== 'choice'));
    this.words = [{ text: theme, small: power.does, big: true, t: 2 }];
    if (power.lasts) { const lasts = power.lasts + 3.14 * this.level('stop') + (this.powers.get(power.id)?.left ?? 0); this.powers.set(power.id, { left: lasts, lasts, theme }); }
    const others = this.arms.filter((a) => a.kind !== 'baker' && this.reaching(a));
    if (power.id === 'whole') for (let i = 0; i < 2; i++) { const place = this.freePlace(); if (place !== undefined) this.slices.push({ place }); }
    if (power.id === 'fireworks') this.fireworks();
    if (power.id === 'rewind') {
      for (const a of others) { if (a.slice) { this.slices.push(a.slice); a.slice = null; } a.state = 'in'; a.rewind = a.p; a.t = 0; }
      this.wait = Math.max(this.wait, 1.4);
    }
  }
  fireworks() {
    for (const a of this.arms) if (a.kind !== 'baker' && this.reaching(a)) this.knock(a);
    this.wait = Math.max(this.wait, 1.2);
    this.burst();
  }
  burst() {
    const s = this.size();
    for (let i = 0; i < (this.still.matches ? 0 : 5); i++) {
      const x = s.W * (0.14 + 0.18 * i), y = s.H * (i % 2 ? 0.3 : 0.62), color = ['#a8402f', '#fffdf8', '#1c2742'][i % 3];
      for (let j = 0; j < 22; j++) { const q = j / 22 * TAU, v = s.u * (j % 2 ? 5.5 : 3.6); this.sparks.push({ x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v, t: 1 + i * 0.1, wait: i * 0.1, color }); }
    }
  }
  freePlace() {
    const used = this.slices.concat(this.arms.map((a) => a.slice).filter(Boolean)).map((p) => p.place);
    const place = PLACES.findIndex((_, n) => !used.includes(n));
    return place < 0 ? undefined : place;
  }
  helpers(dt) {
    for (const [id, p] of this.powers) if ((p.left -= dt) <= 0) this.powers.delete(id);
    const s = this.size(), others = this.arms.filter((a) => a.kind !== 'baker' && this.reaching(a) && a.p > 0.15);
    if (this.powers.has('ball')) {
      const b = this.ballAt(s);
      for (const a of others) { const t = this.tip(a, s); if (Math.hypot(t.x - b.x, t.y - b.y) < s.u * 1.25) this.knock(a); }
    }
    if (this.powers.has('versus')) {
      const rivals = others.filter((a) => a.p > 0.3 && this.reaching(a));
      if (rivals.length > 1) { const [a, b] = rivals, t = this.tip(a, s); this.knock(a); this.knock(b); this.say('They are arguing.', t.x, t.y); }
    }
    const g = this.guest;
    g.swing = Math.max(0, g.swing - dt * 5); g.wait -= dt;
    if (this.level('guest') && g.wait <= 0) {
      const a = others.filter((b) => this.reaching(b) && b.p > 0.3).sort((b, c) => c.p - b.p)[0];
      if (a) { const t = this.tip(a, s); Object.assign(g, { x: t.x + Math.cos(a.angle) * s.u * 0.6, y: t.y + Math.sin(a.angle) * s.u * 0.6, swing: 1, wait: [0, 4, 3, 2][this.level('guest')] }); this.knock(a); }
    }
  }
  ballAt({ cx, cy, R }) { const q = this.clock * 4.2; return { x: cx + Math.cos(q) * R * 1.22, y: cy + Math.sin(q) * R * 1.22, q }; }
  say(text, x, y, t = 1) { this.words = this.words.filter((w) => w.big).slice(-1); this.words.push({ text, x, y, t }); }

  step(dt) {
    this.clock += dt;
    this.spoon.swing = Math.max(0, this.spoon.swing - dt * 5);
    this.banned = Math.max(0, this.banned - dt);
    for (const w of this.words) w.t -= dt;
    this.words = this.words.filter((w) => w.t > 0);

    for (const p of this.sparks) { if ((p.wait -= dt) > 0) continue; p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 1.6; p.vy *= 1 - dt * 1.6; }
    this.sparks = this.sparks.filter((p) => p.t > 0);
    const stopped = this.powers.has('stop'), pace = stopped ? 0 : this.powers.has('snow') ? 0.42 : 1 - 0.08 * this.level('snow');

    if (this.playing && !this.ending) {
      this.time += dt; this.sync();
      this.helpers(dt);
      if (this.coaster && (this.coaster.t -= dt) <= 0) this.coaster = null;
      this.charge += dt * 0.25;
      if (this.charge >= this.need() && !this.coaster) {
        if (this.upgradeNext()) { this.choose(); return; }
        this.reward(); this.putCoaster();
      }
      if ((this.wait -= dt * pace) < 0) { if (this.arms.filter((a) => a.kind !== 'baker' && this.reaching(a)).length < 5 + this.heat() / 25) this.spawn(); this.wait = 1 / (0.5 + this.heat() / 160) * (0.75 + Math.random() * 0.5); }
      if (this.time > this.nextBaker) {
        if (this.freePlace() !== undefined && !this.arms.some((a) => a.kind === 'baker')) this.arms.push(this.arm('baker', this.freeAngle(), Math.max(1.7, 3 - this.heat() / 50)));
        this.nextBaker = this.time + (8 + Math.random() * 3) * 0.8 ** this.level('whole');
      }
    }
    for (const a of this.arms) {
      if (a.stars) a.stars = Math.max(0, a.stars - dt * 4);
      if (a.state === 'in') {
        a.t += dt * (a.kind === 'baker' && !stopped ? 1 : pace);
        if (a.rewind) { a.rewind = Math.max(0, a.rewind - dt * 1.8); a.t = 0; }
        a.p = a.rewind || this.progress(a);
        if (a.p >= 1) this.arrive(a);
      } else a.p -= dt * (a.state === 'take' ? pace : 1) / (a.state === 'hit' ? 0.3 : a.state === 'take' ? 1.4 : 0.7);
      if (a.p < 0 && a.slice) this.thief = a.kind;
    }
    this.arms = this.arms.filter((a) => a.p >= 0);
    if (this.playing && !this.ending && this.slices.length === SLICES) this.finishPie();
    if (this.done) {
      // the full plate slides off one side and an empty one arrives from the other
      const before = this.done;
      this.done = Math.max(0, this.done - dt);
      if (before > 0.5 && this.done <= 0.5) { this.newPie(); this.arms = this.arms.filter((a) => a.kind === 'baker' && a.state === 'in'); this.sync(); }
      this.slide = this.done > 1.1 ? 0 : this.done > 0.5 ? ((1.1 - this.done) / 0.6) ** 2 : -((this.done / 0.5) ** 2);
    }
    if (this.playing && !this.ending && !this.slices.length && !this.arms.some((a) => a.slice)) {
      for (const a of this.arms) a.state = 'out';
      if (this.saves) { this.saves--; this.slices.push({ place: 0 }); this.wait = 1.6; this.words = [{ text: 'Take two.', small: 'The last slice is back.', big: true, t: 1.8 }]; return; }
      this.ending = 1.8; this.powers.clear(); this.coaster = null; this.words = [{ text: 'And it’s gone.', big: true, t: 2 }];
    }
    if (this.ending && (this.ending -= dt) <= 0) this.finish();
  }
  arrive(a) {
    if (a.kind === 'baker') {
      const place = this.freePlace();
      if (place !== undefined) this.slices.push({ place });
      a.state = 'out';
      if (!this.playing) {
        this.playing = true; this.nextBaker = this.time + (this.whole ? 3.5 : 6); this.wait = 1.1;
        this.words = [{ text: this.whole ? `Pie ${this.whole + 1}` : 'This is the last slice.', small: `${this.pie.name}, by ${this.pie.baker}`, big: true, t: 2.4 }];
      } else this.words = [{ text: 'The baker found another.', small: `${this.slices.length} of ${SLICES}`, big: true, t: 1.2 }];
      return;
    }
    if (this.powers.has('turkey')) { const t = this.tip(a, this.size()); this.say('Not at this meetup.', t.x, t.y); this.knock(a); return; }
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
    if (this.whole) lines.set('Whole pies saved', this.whole);
    if (this.rescued) lines.set('Slices returned to plate', this.rescued);
    if (this.used) lines.set('Coasters used', this.used);
    const upgrades = Object.values(this.levels).reduce((n, level) => n + level, 0);
    if (upgrades) lines.set('Spoon upgrades', upgrades);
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
    c.save(); c.translate(this.slide * (W / 2 + R * 1.2), 0);
    c.fillStyle = 'rgba(28,39,66,0.25)'; c.beginPath(); c.arc(cx + 5, cy + 10, R * 0.98, 0, TAU); c.fill();
    if (this.plate.naturalWidth) c.drawImage(this.plate, cx - R, cy - R, R * 2, R * 2);
    // the places still to fill
    c.strokeStyle = '#d8ccb4'; c.lineWidth = 2; c.setLineDash([7, 6]);
    for (const angle of PLACES) { c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R * 0.7, angle - TAU / SLICES / 2, angle + TAU / SLICES / 2); c.stroke(); }
    c.setLineDash([]);
    c.fillStyle = '#b87a33';
    for (const b of this.crumbs) { c.beginPath(); c.arc(cx + Math.cos(b.a) * b.d * R, cy + Math.sin(b.a) * b.d * R, b.r, 0, TAU); c.fill(); }
    for (const p of [...this.slices].sort((a, b) => Math.sin(PLACES[a.place]) - Math.sin(PLACES[b.place]))) this.slice(c, cx, cy, PLACES[p.place], R * 0.7);
    c.restore();
    if (this.powers.has('turkey')) { c.save(); c.translate(cx, cy); c.scale(R * 0.62, R * 0.62); this.icon(c, 'turkey'); c.restore(); }
    this.drawTrays(c, s);
    if (this.coaster) this.drawCoaster(c, s);
    for (const a of this.arms) this.drawArm(c, s, a);
    if (this.powers.has('ball')) { const b = this.ballAt(s); c.fillStyle = 'rgba(28,39,66,0.25)'; c.beginPath(); c.arc(b.x + 4, b.y + 9, s.u * 0.6, 0, TAU); c.fill(); c.save(); c.translate(b.x, b.y); c.rotate(b.q * 2); c.scale(s.u * 0.62, s.u * 0.62); this.icon(c, 'ball'); c.restore(); }
    if (this.powers.has('snow')) this.drawSnow(c, s);
    if (this.powers.has('stop')) { c.fillStyle = 'rgba(28,39,66,0.28)'; c.fillRect(0, 0, W, H); }
    for (const p of this.sparks) if (p.wait <= 0) { c.strokeStyle = p.color; c.globalAlpha = Math.min(1, p.t * 1.6); c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.09, p.y - p.vy * 0.09); c.stroke(); c.globalAlpha = 1; }
    if (this.guest.swing) this.drawSpoon(c, s, this.guest);
    this.drawSpoon(c, s, this.spoon);
    this.drawPowers(c, s);
    for (const w of this.words) this.drawWords(c, s, w);
    this.table.style.cursor = this.banned > 0 ? 'not-allowed' : '';
  }
  drawTrays(c, s) {
    const wide = s.W > 1240, left = UPGRADES.filter((g) => this.level(g.id)), body = "'Libre Franklin Variable', Arial, sans-serif";
    const disc = (x, y, r, id, color) => {
      c.fillStyle = 'rgba(28,39,66,0.25)'; c.beginPath(); c.arc(x + 2, y + 5, r, 0, TAU); c.fill();
      c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      c.save(); c.translate(x, y); c.scale(r * 0.6, r * 0.6); this.icon(c, id); c.restore();
    };
    const label = (x, y, align, name, detail) => {
      if (!wide) return;
      c.textAlign = align; c.fillStyle = '#1c2742';
      c.font = `700 15px ${body}`; c.fillText(name, x, y - 3);
      c.font = `600 14px ${body}`; c.fillText(detail, x, y + 15);
    };
    const t = this.trayAt(s, left.length);
    left.forEach((g, i) => {
      const x = t.edge, y = t.top + t.r + i * t.gap, level = this.level(g.id), full = g.does.length;
      disc(x, y, t.r, g.id, '#f5eedf');
      // one dot for each level
      for (let n = 0; n < full; n++) { const q = Math.PI / 2 - (n - (full - 1) / 2) * 0.42; c.fillStyle = n < level ? '#a8402f' : '#fffdf8'; c.strokeStyle = '#1c2742'; c.lineWidth = 1.5; c.beginPath(); c.arc(x + Math.cos(q) * t.r, y + Math.sin(q) * t.r, t.r * 0.15, 0, TAU); c.fill(); c.stroke(); }
      label(x + t.r + 10, y, 'left', g.name, full > 1 ? `Level ${level} of ${full}` : 'Full strength');
    });
    const { r } = this.trayAt(s, this.stash.length);
    this.stash.forEach(({ power, count }, i) => {
      const [x, y] = this.stashAt(s, i);
      disc(x, y, r, power.id, '#fffdf8');
      c.strokeStyle = '#a8402f'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r - 3, 0, TAU); c.stroke();
      if (count > 1) {
        c.fillStyle = '#1c2742'; c.beginPath(); c.arc(x - r * 0.72, y + r * 0.72, 11, 0, TAU); c.fill();
        c.fillStyle = '#fffdf8'; c.textAlign = 'center'; c.font = `700 14px ${body}`; c.fillText(count, x - r * 0.72, y + r * 0.72 + 5);
      }
      label(x - r - 10, y, 'right', this.themes[power.meetup], power.short);
    });
    if (this.stash.length && !this.used && !this.words.some((w) => w.big)) { const [x, y] = this.stashAt(s, this.stash.length - 1); this.drawWords(c, s, { text: 'Smack to use.', x, y: y + r + 84 }); }
  }
  drawCoaster(c, s) {
    const [x, y] = this.coasterAt(s), r = s.u * 0.82, { t, power, first } = this.coaster;
    const pop = this.still.matches ? 1 : Math.min(1, (8 - t) * 5) * (1 + Math.sin(this.clock * 6) * 0.03);
    c.save(); c.translate(x, y); c.scale(pop, pop);
    c.fillStyle = 'rgba(28,39,66,0.25)'; c.beginPath(); c.arc(3, 7, r, 0, TAU); c.fill();
    c.fillStyle = '#fffdf8'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    c.strokeStyle = '#e9dfca'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, r - 5, 0, TAU); c.stroke();
    c.strokeStyle = '#a8402f'; c.beginPath(); c.arc(0, 0, r - 5, -TAU / 4, -TAU / 4 + TAU * t / 8); c.stroke();
    c.scale(r * 0.6, r * 0.6); this.icon(c, power.id);
    c.restore();
    if (first) this.drawWords(c, s, { text: 'Smack this.', x, y: y - r + 34 });
  }
  // Small pictures for the coasters, about 1 in every direction
  icon(c, id) {
    const navy = '#1c2742', brick = '#a8402f', gold = '#d9a441', white = '#fffdf8';
    const fill = (color, draw) => { c.fillStyle = color; c.beginPath(); draw(); c.fill(); };
    const line = (color, width, draw) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); draw(); c.stroke(); };
    const letter = (text) => { c.save(); c.scale(0.02, 0.02); c.fillStyle = navy; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = "700 100px 'Fraunces Variable', Georgia, serif"; c.fillText(text, 0, text === 'π' ? -4 : 6); c.restore(); };
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (id === 'whole') {
      fill('#b87a33', () => c.arc(0, 0, 1, 0, TAU)); fill(brick, () => c.arc(0, 0, 0.78, 0, TAU));
      c.save(); c.beginPath(); c.arc(0, 0, 0.8, 0, TAU); c.clip(); line('#e2ab5c', 0.17, () => { for (const n of [-0.55, -0.18, 0.18, 0.55]) { c.moveTo(n, -1); c.lineTo(n, 1); c.moveTo(-1, n); c.lineTo(1, n); } }); c.restore();
      fill('#e2ab5c', () => { for (let i = 0; i < 18; i++) { const q = i / 18 * TAU; c.moveTo(Math.cos(q) * 0.9, Math.sin(q) * 0.9); c.arc(Math.cos(q) * 0.9, Math.sin(q) * 0.9, 0.13, 0, TAU); } });
    } else if (id === 'ladle') {
      line('#8b979b', 0.2, () => { c.moveTo(-0.15, 0.2); c.lineTo(0.7, -0.85); }); fill('#8b979b', () => c.arc(-0.3, 0.35, 0.6, 0, TAU)); fill('#c65a4b', () => c.arc(-0.3, 0.35, 0.45, 0, TAU));
    } else if (id === 'guest') {
      fill(brick, () => c.roundRect(-0.95, -0.7, 1.9, 1.4, 0.2)); fill(white, () => c.rect(-0.8, -0.15, 1.6, 0.65));
      line(navy, 0.13, () => { c.moveTo(-0.5, 0.22); c.quadraticCurveTo(-0.3, -0.15, -0.15, 0.2); c.quadraticCurveTo(0, 0.45, 0.15, 0.12); c.quadraticCurveTo(0.3, 0, 0.5, 0.2); }); line(white, 0.13, () => { c.moveTo(-0.35, -0.42); c.lineTo(0.35, -0.42); });
    } else if (id === 'fireworks') {
      for (let i = 0; i < 12; i++) { const q = i / 12 * TAU, far = i % 2 ? 0.75 : 1; line(i % 2 ? navy : brick, 0.15, () => { c.moveTo(Math.cos(q) * 0.32, Math.sin(q) * 0.32); c.lineTo(Math.cos(q) * far, Math.sin(q) * far); }); }
    } else if (id === 'versus') {
      for (const [x, cap, holes] of [[-0.48, brick, 1], [0.48, navy, 3]]) { fill('#d8ccb4', () => c.roundRect(x - 0.36, -0.45, 0.72, 1.3, 0.12)); fill(cap, () => { c.moveTo(x - 0.36, -0.4); c.arc(x, -0.4, 0.36, Math.PI, 0); c.closePath(); }); fill(white, () => { for (let i = 0; i < holes; i++) { const hx = x + (i - (holes - 1) / 2) * 0.17; c.moveTo(hx, -0.55); c.arc(hx, -0.55, 0.055, 0, TAU); } }); }
    } else if (id === 'turkey') {
      for (const side of [-1, 1]) { line(white, 0.17, () => { c.moveTo(side * 0.5, 0.5); c.lineTo(side * 0.86, 0.9); }); fill(white, () => { c.arc(side * 0.8, 0.98, 0.12, 0, TAU); c.moveTo(side * 0.96, 0.84); c.arc(side * 0.95, 0.84, 0.12, 0, TAU); }); }
      fill('#7a4218', () => c.ellipse(0, 0.02, 0.86, 0.94, 0, 0, TAU)); fill('#b5682a', () => c.ellipse(0, -0.05, 0.78, 0.84, 0, 0, TAU));
      for (const side of [-1, 1]) { fill('#7a4218', () => c.ellipse(side * 0.48, 0.38, 0.29, 0.44, side * -0.6, 0, TAU)); fill('#c67c37', () => c.ellipse(side * 0.48, 0.34, 0.23, 0.37, side * -0.6, 0, TAU)); fill('#96531f', () => c.ellipse(side * 0.7, -0.22, 0.16, 0.36, side * 0.25, 0, TAU)); }
      line('#e0a565', 0.08, () => { c.moveTo(-0.22, -0.6); c.quadraticCurveTo(-0.38, -0.4, -0.34, -0.15); });
    } else if (id === 'ball') {
      fill(navy, () => c.arc(0, 0, 1, 0, TAU)); fill(white, () => c.arc(0, 0, 0.92, 0, TAU));
      const five = (x, y, r, turn) => { for (let i = 0; i < 5; i++) c.lineTo(x + Math.cos(turn + i / 5 * TAU) * r, y + Math.sin(turn + i / 5 * TAU) * r); c.closePath(); };
      fill(navy, () => five(0, 0, 0.34, -TAU / 4)); line(navy, 0.07, () => { for (let i = 0; i < 5; i++) { const q = -TAU / 4 + i / 5 * TAU; c.moveTo(Math.cos(q) * 0.3, Math.sin(q) * 0.3); c.lineTo(Math.cos(q) * 0.72, Math.sin(q) * 0.72); } });
      c.save(); c.beginPath(); c.arc(0, 0, 0.92, 0, TAU); c.clip(); for (let i = 0; i < 5; i++) { const q = -TAU / 4 + i / 5 * TAU; fill(navy, () => { c.moveTo(Math.cos(q) * 0.9, Math.sin(q) * 0.9); c.arc(Math.cos(q) * 0.92, Math.sin(q) * 0.92, 0.27, 0, TAU); }); } c.restore();
    } else if (id === 'snow') {
      line('#4f7f92', 0.14, () => { for (let i = 0; i < 6; i++) { const q = i / 6 * TAU, x = Math.cos(q), y = Math.sin(q); c.moveTo(0, 0); c.lineTo(x * 0.95, y * 0.95); for (const w of [-0.5, 0.5]) { c.moveTo(x * 0.58, y * 0.58); c.lineTo(x * 0.58 + Math.cos(q + w) * 0.32, y * 0.58 + Math.sin(q + w) * 0.32); } } });
    } else if (id === 'rewind') {
      fill(navy, () => c.roundRect(-0.95, -0.2, 1.9, 1.05, 0.1)); c.save(); c.translate(-0.95, -0.25); c.rotate(-0.24); fill(navy, () => c.rect(0, -0.35, 1.9, 0.35)); fill(white, () => { for (let i = 0; i < 4; i++) { const x = 0.12 + i * 0.47; c.moveTo(x, 0); c.lineTo(x + 0.2, -0.35); c.lineTo(x + 0.42, -0.35); c.lineTo(x + 0.22, 0); c.closePath(); } }); c.restore();
      line(gold, 0.1, () => { c.moveTo(-0.6, 0.2); c.lineTo(0.6, 0.2); c.moveTo(-0.6, 0.5); c.lineTo(0.15, 0.5); });
    } else letter(id === 'stop' ? 'π' : '?');
  }
  drawSnow(c, { W, H }) {
    c.fillStyle = 'rgba(255,253,248,0.9)'; c.beginPath();
    const t = this.still.matches ? 0 : this.clock;
    for (let i = 0; i < 80; i++) { const x = (i * 137.5 + Math.sin(t + i) * 22 + W) % W, y = (i * 91.7 + t * (50 + i % 5 * 18)) % (H + 20) - 10, r = 2 + i % 4; c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); }
    c.fill();
  }
  // What is running, along the bottom, with the time left
  drawPowers(c, { W, H }) {
    c.font = "700 16px 'Libre Franklin Variable', Arial, sans-serif"; c.textAlign = 'center';
    [...this.powers.values()].forEach((p, i) => {
      const w = Math.max(170, c.measureText(p.theme).width + 32), x = W / 2 - w / 2, y = H - 64 - i * 54;
      c.fillStyle = '#1c2742'; c.beginPath(); c.roundRect(x, y, w, 46, 6); c.fill();
      c.fillStyle = '#f5eedf'; c.fillText(p.theme, W / 2, y + 22);
      c.fillStyle = '#4a5674'; c.fillRect(x + 14, y + 32, w - 28, 5); c.fillStyle = '#d9a441'; c.fillRect(x + 14, y + 32, (w - 28) * p.left / p.lasts, 5);
    });
  }
  scenery(c, s) {
    const { W, H, u } = s, { mug, napkin } = this.places(s);
    // a diner table: laminate, a metal edge, somebody's coffee, a napkin and a knife
    c.fillStyle = '#86a3ab'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#94afb6'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath();
    for (let i = 0; i < 90; i++) { const x = i * 197.3 % W, y = i * 131.7 % H, t = i * 2.4; c.moveTo(x, y); c.lineTo(x + Math.cos(t) * 13, y + Math.sin(t) * 13); }
    c.stroke();
    c.strokeStyle = '#dfe6e6'; c.lineWidth = 12; c.strokeRect(0, 0, W, H);
    c.strokeStyle = '#5f7d86'; c.lineWidth = 2; c.strokeRect(7, 7, W - 14, H - 14);
    const tall = H > W;
    c.save(); c.translate(napkin.x, napkin.y); c.rotate(tall ? 1.4 : -0.07);
    c.fillStyle = 'rgba(28,39,66,0.18)'; c.fillRect(-u * 0.75 + 4, -u * 1.5 + 7, u * 1.5, u * 3);
    c.fillStyle = '#fffdf8'; c.fillRect(-u * 0.75, -u * 1.5, u * 1.5, u * 3);
    c.fillStyle = '#c65a4b'; c.fillRect(-u * 0.6, -u * 1.5, 4, u * 3); c.fillRect(u * 0.6 - 4, -u * 1.5, 4, u * 3);
    c.strokeStyle = '#8b979b'; c.lineWidth = u * 0.17; c.beginPath(); c.moveTo(0, u * 1.15); c.lineTo(0, u * 0.1); c.stroke();
    c.fillStyle = '#b4bec0'; c.beginPath(); c.moveTo(-u * 0.12, u * 0.15); c.lineTo(-u * 0.12, -u * 1.1); c.quadraticCurveTo(u * 0.26, -u * 0.8, u * 0.16, u * 0.15); c.fill();
    c.restore();
    const { x: mx, y: my } = mug, mr = u * 0.82;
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

    if (a.kind === 'baker' || a.kind === 'impostor') {
      const real = a.kind === 'baker', [mitt, dark] = real ? ['#a8402f', '#7d2c20'] : ['#3f6b5c', '#274539'];
      sleeve(real ? '#fffdf8' : '#1c2742', '#dccfb3', u * 1.05, -u * 1.75);
      limb(mitt, dark, u * 0.44, [-u * 1.05, u * 0.4], [-u * 0.5, u * 0.78]);
      limb(mitt, dark, u * 1.06, [-u * 1.3, 0], [-u * 0.42, 0]);
      line(mitt, u * 0.4, [-u * 1.05, u * 0.36], [-u * 0.62, u * 0.66]);
      if (real) { line('#d9a441', 3, [-u * 1.35, -u * 0.3], [-u * 0.2, -u * 0.3]); line('#d9a441', 3, [-u * 1.35, 0], [-u * 0.05, 0]); line('#d9a441', 3, [-u * 1.35, u * 0.3], [-u * 0.2, u * 0.3]); }
      else for (const [x, y] of [[-1.15, -0.25], [-0.75, 0.05], [-0.35, -0.22], [-1.15, 0.28], [-0.35, 0.26]]) { c.fillStyle = '#d9a441'; c.beginPath(); c.arc(x * u, y * u, u * 0.09, 0, TAU); c.fill(); }
      c.lineCap = 'butt'; line('#fffdf8', u * 1.24, [-u * 1.8, 0], [-u * 1.42, 0]);
    } else if (a.kind === 'raccoon') {
      limb('#7f8890', '#454c53', u * 0.46, [-long, 0], [-u * 0.6, 0]); limb('#454c53', '#23282d', u * 0.44, [-u * 0.62, 0], [-u * 0.5, 0]);
      for (const y of [-0.24, -0.12, 0, 0.12, 0.24]) limb('#454c53', '#23282d', u * 0.09, [-u * 0.45, u * y * 0.7], [-u * Math.abs(y) * 0.6 + wiggle * 2, u * y * 1.5]);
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
  drawSpoon(c, { u }, spoon) {
    const { x, y, mouse, swing } = spoon, own = spoon === this.spoon, bowl = own ? this.level('ladle') : 0, ladle = bowl === 3;
    if ((own && this.banned > 0) || (!mouse && !swing)) return;
    const lift = 1 - Math.min(1, swing * 1.4); // 0 on the table, 1 raised
    c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(28,39,66,0.22)'; c.beginPath(); c.ellipse(4 + lift * 10, 6 + lift * 16, u * 0.42, u * 0.52, -0.7, 0, TAU); c.fill();
    c.rotate(-0.72 + lift * 0.3); c.scale(1 + lift * 0.12, 1 + lift * 0.12);
    if (!own) c.scale(-1, 1);
    c.scale(1 + bowl * 0.24, 1 + bowl * 0.13);
    c.lineCap = 'round';
    for (const [color, grow] of ladle ? [['#5d6a6f', 4], ['#b4bec0', 0]] : own ? [['#7a4a20', 4], ['#c98f4a', 0]] : [['#7d2c20', 4], ['#c65a4b', 0]]) {
      c.strokeStyle = color; c.lineWidth = u * 0.2 + grow; c.beginPath(); c.moveTo(0, u * 0.4); c.lineTo(0, u * 3.1); c.stroke();
      c.fillStyle = color; c.beginPath(); c.ellipse(0, 0, u * 0.42 + grow / 2, u * 0.56 + grow / 2, 0, 0, TAU); c.fill();
    }
    c.fillStyle = ladle ? '#8b979b' : own ? '#b1763a' : '#a8402f'; c.beginPath(); c.ellipse(0, -u * 0.03, u * 0.28, u * 0.4, 0, 0, TAU); c.fill();
    if (own && this.level('snow')) { c.strokeStyle = '#eaf6fa'; c.lineWidth = 2 + this.level('snow'); c.beginPath(); c.ellipse(0, 0, u * 0.42, u * 0.56, 0, 0, TAU); c.stroke(); }
    if (own && this.level('versus')) { c.strokeStyle = '#a8402f'; c.lineWidth = u * 0.09; c.beginPath(); c.moveTo(-u * 0.1, u * 0.95); c.lineTo(u * 0.1, u * 0.95); c.moveTo(-u * 0.1, u * 1.15); c.lineTo(u * 0.1, u * 1.15); c.stroke(); }
    if (own && this.level('fireworks')) {
      // lit when the next smack sets it off
      const lit = this.sparkler() === 1, far = u * (lit ? 0.42 + Math.sin(this.clock * 20) * 0.06 : 0.16);
      c.strokeStyle = lit ? '#ffe7a3' : '#d9a441'; c.lineWidth = u * 0.07; c.beginPath();
      for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; c.moveTo(0, u * 1.6); c.lineTo(Math.cos(q) * far, u * 1.6 + Math.sin(q) * far); }
      c.stroke();
    }
    c.restore();
  }
  drawWords(c, { W, H, cx, cy, R }, w) {
    c.textAlign = 'center';
    if (w.big) {
      const wide = W > 700, small = wide ? 22 : 17;
      const display = "'Fraunces Variable', Georgia, serif", body = "'Libre Franklin Variable', Arial, sans-serif";
      const font = (size, family) => { c.font = `700 ${size}px ${family}`; };
      font(100, display);
      const size = Math.min(wide ? 54 : 34, (W - 40) / c.measureText(w.text).width * 100);
      const lines = [''];
      font(small, body);
      for (const word of (w.small ?? '').split(' ')) { const next = `${lines.at(-1)} ${word}`.trim(); if (c.measureText(next).width > W - 40) lines.push(word); else lines[lines.length - 1] = next; }
      const deep = w.small ? size * 0.4 + 17 + (lines.length - 1) * small * 1.3 : 0, y = Math.max(150, cy - R - 24 - deep);
      const write = (text, at, edge) => { c.lineWidth = edge; c.strokeText(text, cx, at); c.fillText(text, cx, at); };
      c.lineJoin = 'round'; c.strokeStyle = '#1c2742'; c.fillStyle = '#fffdf8';
      font(size, display); write(w.text, y, 10);
      if (w.small) { font(small, body); lines.forEach((text, i) => write(text, y + size * 0.4 + 17 + i * small * 1.3, 7)); }
      return;
    }
    c.font = `700 ${W > 700 ? 20 : 17}px 'Libre Franklin Variable', Arial, sans-serif`;
    const half = c.measureText(w.text).width / 2 + 14, x = clamp(w.x, half + 10, W - half - 10), y = clamp(w.y - 78, 96, H - 60);
    c.fillStyle = '#fffdf8'; c.beginPath(); c.roundRect(x - half, y, half * 2, 38, 6); c.fill();
    c.fillStyle = '#1c2742'; c.fillText(w.text, x, y + 26);
  }
}
