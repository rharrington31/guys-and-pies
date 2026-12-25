// Pie Stack, the hidden game. Loaded by PieStack.astro when someone finds it.
// Everything is measured in pies: x is in half pie widths from the middle, heights are in pies from the counter.
const DISH = ['#a8402f', '#fffdf8', '#1c2742', '#7f9aa3'];
const DARK = ['#7d2c20', '#d8ccb4', '#0f172b', '#5a747d'];
const TILT = 0.36; // how flat a round pie looks from the side
const BEST = 'guys-and-pies:pie-stack-best';
const rankFor = (n) => n < 4 ? 'Person Who Dropped a Pie' : n < 9 ? 'Acting Deputy Stacker' : n < 16 ? 'Regional Pie Administrator' : 'World’s Okayest Baker';
const moodFor = (risk) => risk >= 1 ? 'Oh no' : risk > 0.7 ? 'Call someone' : risk > 0.45 ? 'Concerning' : risk > 0.2 ? 'Probably fine' : 'Stable';

// The best score stays in this browser. Private windows can refuse storage, and then it lasts for the visit.
const readBest = () => { try { return Number(localStorage.getItem(BEST)) || 0; } catch { return 0; } };
const saveBest = (n) => { try { localStorage.setItem(BEST, String(n)); } catch { /* not kept */ } };

let game;
export async function start(dialog) {
  if (!game) {
    const info = await fetch(dialog.dataset.pies).then((r) => { if (!r.ok) throw new Error(`Pie Stack: ${r.status}`); return r.json(); });
    game = new PieStack(dialog, info);
  }
  game.open();
}

class PieStack {
  constructor(dialog, info) {
    this.dialog = dialog; this.info = info;
    this.canvas = dialog.querySelector('canvas');
    this.button = dialog.querySelector('.drop');
    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    this.sheet = new Image(); this.sheet.src = dialog.dataset.sheet;
    this.seal = new Image(640, 640); this.seal.src = dialog.dataset.seal;
    this.best = readBest();
    // pointerdown is quicker than click; a click with no pointer (detail 0) is the keyboard
    this.button.addEventListener('pointerdown', (e) => { if (e.isPrimary && e.button === 0) this.drop(); });
    this.button.addEventListener('click', (e) => { if (e.detail === 0) this.drop(); });
    this.button.addEventListener('keydown', (e) => { if (e.repeat) e.preventDefault(); });
    for (const b of dialog.querySelectorAll('[data-begin]')) b.addEventListener('click', () => this.begin());
    dialog.querySelector('.close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { cancelAnimationFrame(this.frame); document.documentElement.style.overflow = ''; });
  }
  text(name, value) { this.dialog.querySelector(`[data-${name}]`).textContent = value; }
  setMode(mode) { this.mode = mode; this.dialog.dataset.mode = mode; }
  open() {
    const total = this.info.pies.length;
    this.time = 0; this.cam = 0; this.debris = []; this.note = null; this.falling = null; this.phase = 0.62;
    this.tower = [0, -8, 5, 14, -4, 10, 22].map((x, i) => ({ x: x / 115, k: (i * 23 + 7) % total, d: i % 4 }));
    this.k = 40 % total;
    this.setMode('ready');
    document.documentElement.style.overflow = 'hidden';
    this.dialog.showModal();
    this.dialog.querySelector('.title [data-begin]').focus({ preventScroll: true });
    let before = 0;
    const loop = (now) => {
      this.frame = requestAnimationFrame(loop);
      const dt = Math.min(0.033, (now - before) / 1000 || 0); before = now;
      if (this.mode === 'play' || this.mode === 'fall') this.step(dt);
      else if (this.mode === 'ready' && !this.still.matches) { this.time += dt; this.phase += dt * 1.1; }
      this.draw();
    };
    this.frame = requestAnimationFrame(loop);
  }
  size() {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    const rx = Math.min(118, W * 0.25, H * 0.16);
    return { W, H, rx, ry: rx * TILT, d: rx * 0.44, base: H - Math.min(118, H * 0.15) };
  }
  begin() {
    this.tower = [{ x: 0, k: Math.floor(Math.random() * this.info.pies.length), d: 0 }];
    this.debris = []; this.falling = null; this.phase = -1.5; this.note = null; this.next();
    this.bestBefore = this.best;
    this.setMode('play'); this.sync();
    this.button.focus({ preventScroll: true });
  }
  next() {
    const recent = this.tower.slice(-8).map((p) => p.k);
    do this.k = Math.floor(Math.random() * this.info.pies.length); while (recent.includes(this.k));
  }
  sync() {
    const n = this.tower.length;
    if (n > this.best && n > 1) { this.best = n; saveBest(n); }
    this.text('score', n); this.text('best', this.best);
    this.meter(this.balance().risk);
  }
  meter(risk) {
    this.text('mood', moodFor(risk));
    this.dialog.querySelector('[data-risk]').style.width = Math.min(1, risk) * 100 + '%';
  }
  lose(score, last) {
    this.wait = 1.7; this.final = { score, last };
    this.setMode('fall'); this.meter(1);
  }
  finish() {
    const { score, last } = this.final;
    this.text('rank', rankFor(score));
    this.text('total', score + (score === 1 ? ' pie' : ' pies'));
    this.text('last', this.info.pies[last][0]);
    this.text('date', new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }));
    this.dialog.querySelector('[data-record]').hidden = score <= this.bestBefore || score < 2;
    this.setMode('over');
    this.dialog.querySelector('.over [data-begin]').focus({ preventScroll: true });
  }
  // How far the weight above any pie sits past its rim: 1 means it goes
  balance() {
    let risk = 0, at = 0, sum = 0, count = 0, side = 1;
    for (let i = this.tower.length - 2; i >= 0; i--) {
      sum += this.tower[i + 1].x; count++;
      const off = sum / count - this.tower[i].x;
      if (Math.abs(off) > risk) { risk = Math.abs(off); at = i + 1; side = Math.sign(off); }
    }
    return { risk: risk / 0.82, at, side };
  }
  sway(i) {
    const n = this.tower.length;
    if (n < 3) return 0;
    const amount = Math.min(0.42, 0.012 * n * (0.35 + this.balance().risk));
    return amount * Math.sin(this.time * 1.7) * Math.pow(i / n, 1.7);
  }
  slider(s) { return Math.sin(this.phase) * Math.min(s.W / 2 - s.rx * 0.55, 430); }
  drop() {
    if (this.mode !== 'play' || this.falling) return;
    const s = this.size();
    this.falling = { x: this.slider(s) / s.rx, y: this.hover(s), v: 0, k: this.k };
  }
  hover(s) { return this.tower.length * s.d + Math.min(170, s.H * 0.19); }
  step(dt) {
    const s = this.size(), n = this.tower.length;
    this.time += dt;
    if (this.mode === 'play' && !this.falling) this.phase += dt * (1.6 + Math.min(2.6, n * 0.08));
    const f = this.falling;
    if (f) {
      f.v += 2600 * dt; f.y -= f.v * dt;
      if (f.y <= n * s.d) {
        const off = f.x - this.sway(n) - this.tower[n - 1].x;
        this.falling = null;
        if (Math.abs(off) > 0.95) {
          this.debris.push({ ...f, d: n % 4, vx: Math.sign(off) * 160, vy: -120, a: 0, va: Math.sign(off) * 2.4 });
          this.note = { text: 'That was a pie.', t: 1.6 }; this.lose(n, this.tower[n - 1].k);
        } else {
          const perfect = Math.abs(off) < 0.075;
          if (perfect) this.tower.forEach((p) => { p.x *= 0.82; });
          this.tower.push({ x: this.tower[n - 1].x + (perfect ? 0 : off), k: f.k, d: n % 4, squash: 1 });
          if (perfect) this.note = { text: 'Immaculate', t: 1.1 };
          else if ((n + 1) % 10 === 0) this.note = { text: (n + 1) + ' pies. Why?', t: 1.6 };
          const b = this.balance();
          if (b.risk >= 1) {
            this.tower.splice(b.at).forEach((p, j) => this.debris.push({ x: p.x, y: (b.at + j) * s.d, k: p.k, d: p.d, vx: b.side * (90 + j * 55), vy: -60 - j * 25, a: 0, va: b.side * (1.2 + j * 0.3) }));
            this.lose(n, f.k);
          } else { this.next(); this.sync(); }
        }
      }
    }
    if (this.mode === 'fall' && (this.wait -= dt) < 0) {
      this.finish();
    }
    for (const p of this.debris) { p.vy += 1500 * dt; p.x += p.vx * dt / s.rx; p.y -= p.vy * dt; p.a += p.va * dt; }
    if (this.note && (this.note.t -= dt) < 0) this.note = null;
    for (const p of this.tower) if (p.squash) p.squash = Math.max(0, p.squash - dt * 5);
  }
  pie(c, s, x, y, k, d, a = 0, squash = 0) {
    const { rx, ry } = s, h = s.d;
    c.save(); c.translate(x, y); c.rotate(a);
    c.scale(1 + squash * 0.06, 1 - squash * 0.12);
    const low = rx * 0.8, lry = low * TILT;
    const side = new Path2D();
    side.moveTo(-rx, 0); side.lineTo(-low, h); side.ellipse(0, h, low, lry, 0, Math.PI, 0, true); side.lineTo(rx, 0); side.closePath();
    c.fillStyle = DISH[d]; c.fill(side);
    c.save(); c.clip(side);
    c.fillStyle = DARK[d]; c.beginPath(); c.moveTo(rx * 0.42, -ry); c.lineTo(rx * 0.3, h + ry); c.lineTo(rx, h + ry); c.lineTo(rx, -ry); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.28)'; c.beginPath(); c.moveTo(-rx * 0.74, 0); c.lineTo(-rx * 0.6, h + ry); c.lineTo(-rx * 0.5, h + ry); c.lineTo(-rx * 0.62, 0); c.fill();
    c.fillStyle = 'rgba(15,23,43,0.28)'; c.beginPath(); c.ellipse(0, 5, rx, ry, 0, 0, 7); c.fill();
    c.restore();
    // crimped crust rim
    c.fillStyle = '#b87a33'; c.beginPath(); c.ellipse(0, 2, rx * 1.03, ry * 1.05, 0, 0, 7); c.fill();
    c.fillStyle = '#e2ab5c';
    for (let i = 0; i < 40; i++) { const t = i / 40 * Math.PI * 2; c.beginPath(); c.ellipse(Math.cos(t) * rx * 0.98, Math.sin(t) * ry * 0.98, rx * 0.075, rx * 0.05, 0, 0, 7); c.fill(); }
    const { size, columns } = this.info;
    if (this.sheet.naturalWidth) c.drawImage(this.sheet, (k % columns) * size, Math.floor(k / columns) * size, size, size, -rx * 0.95, -ry * 0.95, rx * 1.9, ry * 1.9);
    c.restore();
  }
  // The tower climbs through a kitchen, a ceiling, an attic, a roof, clouds and space
  scenery(c, s, floor) {
    const { W, H, d } = s, at = (n) => floor - n * d, mid = W / 2, wide = W > 700;
    const band = (from, to, color) => { c.fillStyle = color; c.fillRect(0, at(to), W, at(from) - at(to) + 1); };
    band(-9, 17, '#e3b04f');
    if (at(22) > 0) {
      const g = c.createLinearGradient(0, at(23), 0, at(58));
      g.addColorStop(0, '#c9dde0'); g.addColorStop(0.45, '#7f9fb5'); g.addColorStop(1, '#141c33');
      c.fillStyle = g; c.fillRect(0, at(400), W, at(22) - at(400));
    }
    // tiles
    const tile = 58, tt = at(4.4);
    c.fillStyle = '#f5eedf'; c.fillRect(0, tt, W, floor - tt + 40);
    c.strokeStyle = '#dccfb3'; c.lineWidth = 2; c.beginPath();
    for (let y = floor, r = 0; y > tt; y -= tile / 2, r++) { c.moveTo(0, y); c.lineTo(W, y); for (let x = (r % 2) * tile / 2 + mid % tile - tile; x < W; x += tile) { c.moveTo(x, y); c.lineTo(x, Math.max(tt, y - tile / 2)); } }
    c.stroke();
    c.fillStyle = '#a8402f'; c.fillRect(0, tt - 10, W, 12);
    // framed seal and shelf
    const frame = (x, y, r) => { c.fillStyle = 'rgba(120,74,14,0.35)'; c.fillRect(x - r + 8, y - r + 10, r * 2, r * 2); c.fillStyle = '#1c2742'; c.fillRect(x - r, y - r, r * 2, r * 2); c.fillStyle = '#fffdf8'; c.fillRect(x - r + 9, y - r + 9, r * 2 - 18, r * 2 - 18); if (this.seal.naturalWidth) c.drawImage(this.seal, x - r + 18, y - r + 18, r * 2 - 36, r * 2 - 36); };
    if (wide) {
      frame(W * 0.86, at(10.4), 84);
      const sx = W * 0.8, sy = at(5.9), sw = W * 0.2;
      c.fillStyle = 'rgba(120,74,14,0.35)'; c.fillRect(sx + 6, sy + 12, sw, 10);
      c.fillStyle = '#7d2c20'; c.fillRect(sx, sy, sw, 13);
      ['#fffdf8', '#1c2742', '#a8402f', '#fffdf8'].forEach((col, i) => {
        const jx = sx + 26 + i * 54, jh = [62, 48, 70, 44][i]; if (jx + 40 > W) return;
        c.fillStyle = col; c.beginPath(); c.roundRect(jx, sy - jh, 42, jh, 7); c.fill();
        c.fillStyle = i % 3 ? '#f5eedf' : '#a8402f'; c.fillRect(jx + 6, sy - jh * 0.62, 30, jh * 0.3);
        c.fillStyle = '#7d2c20'; c.fillRect(jx + 4, sy - jh - 8, 34, 10);
      });
    } else frame(W * 0.18, at(11.6), 50);
    // ceiling, attic, roof
    c.fillStyle = '#7d5a2c'; c.fillRect(0, at(22), W, at(17) - at(22));
    c.fillStyle = '#6a4a22'; for (let x = mid % 120 - 120; x < W; x += 120) c.fillRect(x, at(22), 14, at(17) - at(22));
    c.fillStyle = '#fffdf8'; c.fillRect(0, at(17.4), W, d * 0.5);
    const ry0 = at(22.6); c.fillStyle = '#a8402f'; c.fillRect(0, ry0, W, d);
    c.fillStyle = '#7d2c20'; for (let x = 0, i = 0; x < W + 30; x += 30, i++) { c.beginPath(); c.ellipse(x, ry0 + d * 0.95, 15, 13, 0, 0, Math.PI); c.fillStyle = i % 2 ? '#a8402f' : '#8f3526'; c.fill(); }
    // jagged hole the pies came through
    c.fillStyle = '#4a3216'; const hw = s.rx * 1.75; c.beginPath(); c.moveTo(mid - hw, at(17.4)); [0.2, 0.05, 0.35, 0.1, 0.3, 0].forEach((j, i) => c.lineTo(mid - hw + hw * 2 * (i + 1) / 7, at(17.4 + 0.5 * j))); c.lineTo(mid + hw, at(17.4)); c.lineTo(mid + hw * 0.9, at(16.9)); c.lineTo(mid - hw * 0.94, at(16.9)); c.fill();
    c.fillStyle = '#c9dde0'; c.beginPath(); c.moveTo(mid - hw, ry0 - 2); c.lineTo(mid - hw * 0.8, ry0 + d * 1.3); c.lineTo(mid + hw * 0.85, ry0 + d * 1.3); c.lineTo(mid + hw, ry0 - 2); c.fill();
    const cloud = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.arc(x + r * 1.1, y - r * 0.5, r * 1.2, 0, 7); c.arc(x + r * 2.4, y, r * 0.95, 0, 7); c.rect(x, y, r * 2.4, r * 0.95); c.fill(); };
    c.fillStyle = '#fffdf8'; [[0.08, 27, 34], [0.7, 30, 44], [0.2, 35, 40], [0.78, 38, 30]].forEach(([x, n, r]) => cloud(x * W + Math.sin(this.time * 0.2 + n) * 14, at(n), wide ? r : r * 0.6));
    c.fillStyle = '#fffdf8'; for (let i = 0; i < 90; i++) { const y = at(46 + (i * 37 % 100) / 2.2); if (y > 0 && y < H) { c.beginPath(); c.arc(i * 173.3 % W, y, 1 + i % 3 * 0.7, 0, 7); c.fill(); } }
    c.font = "600 15px 'Libre Franklin Variable', Arial, sans-serif"; c.textAlign = 'left';
    [[16.2, 'Ceiling (former)', '#1c2742'], [23.8, 'Roof', '#1c2742'], [33, 'Goose altitude', '#1c2742'], [46, 'Space', '#f5eedf']].forEach(([n, text, col]) => { const y = at(n); if (y > -20 && y < H) { c.fillStyle = col; c.fillRect(0, y + 8, 26, 2); c.fillText(text, 16, y); } });
    // counter
    c.fillStyle = '#1c2742'; c.fillRect(0, floor + 8, W, H + 400);
    c.fillStyle = '#fffdf8'; c.fillRect(0, floor - 14, W, 34);
    c.fillStyle = '#cfc2a6'; c.fillRect(0, floor + 20, W, 6);
  }
  draw() {
    const cv = this.canvas;
    if (!cv.clientWidth) return;
    const s = this.size(), { W, H, rx, ry, d } = s, r = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r); }
    const c = cv.getContext('2d'); c.setTransform(r, 0, 0, r, 0, 0);
    const want = Math.max(0, this.tower.length * d - (s.base - H * (W > 700 ? 0.42 : 0.5)));
    this.cam = this.mode === 'play' || this.mode === 'fall' ? this.cam + (want - this.cam) * 0.08 : want;
    const floor = s.base + this.cam, mid = W / 2, top = (i) => floor - (i + 1) * d - 4;
    this.scenery(c, s, floor);
    c.fillStyle = 'rgba(15,23,43,0.22)'; c.beginPath(); c.ellipse(mid + this.tower[0].x * rx + 14, floor - 1, rx * 1.02, ry * 0.8, 0, 0, 7); c.fill();
    this.tower.forEach((p, i) => { const y = top(i); if (y < H + 80 && y > -120) this.pie(c, s, mid + (p.x + this.sway(i)) * rx, y, p.k, p.d, 0, p.squash || 0); });
    this.debris.forEach((p) => this.pie(c, s, mid + p.x * rx, floor - p.y - d, p.k, p.d, p.a));
    const f = this.falling, n = this.tower.length;
    if (f || this.mode === 'play' || (this.mode === 'ready' && W > 700)) {
      const x = mid + (f ? f.x * rx : this.slider(s)), y = floor - (f ? f.y : this.hover(s)) - d;
      this.pie(c, s, x, y, this.k, n % 4);
      if (!f) {
        const [name, baker] = this.info.pies[this.k];
        c.textAlign = 'center'; c.font = "700 21px 'Fraunces Variable', Georgia, serif";
        const half = Math.max(c.measureText(name).width / 2 + 16, 50), lx = Math.max(half + 8, Math.min(W - half - 8, x)), ly = y - ry - 62;
        c.fillStyle = '#fffdf8'; c.beginPath(); c.roundRect(lx - half, ly, half * 2, 52, 6); c.fill();
        c.fillStyle = '#1c2742'; c.fillText(name, lx, ly + 24);
        c.font = "600 14px 'Libre Franklin Variable', Arial, sans-serif"; c.fillText('by ' + baker, lx, ly + 42);
      }
    }
    if (this.note) {
      c.textAlign = 'center'; c.font = '700 ' + (W > 700 ? 54 : 36) + "px 'Fraunces Variable', Georgia, serif";
      c.lineWidth = 10; c.lineJoin = 'round'; c.strokeStyle = '#1c2742'; c.fillStyle = '#fffdf8';
      const y = Math.min(top(n) + 190, H - 60); c.strokeText(this.note.text, mid, y); c.fillText(this.note.text, mid, y);
    }
  }
}
