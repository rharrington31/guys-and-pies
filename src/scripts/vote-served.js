// Draws a single-choice vote on a meetup page. One pie, cut into a slice for every vote, is dealt out to the plates.
// Each slice is exactly 1/n of a pie, where n is the number of votes cast.
const still = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
const mix = (a, b, t) => a + (b - a) * t;
const between = (t) => Math.min(1, Math.max(0, t));
const onCircle = (r, turn) => [r * Math.cos(((turn - 90) * Math.PI) / 180), r * Math.sin(((turn - 90) * Math.PI) / 180)];
const el = (parent, tag, attrs = {}, text) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  parent.append(e);
  return e;
};
const ICONS = {
  Play: 'M7 4.5v15l12.5-7.5z',
  Pause: 'M6.5 5v14M17.5 5v14',
  'Play it again': 'M4.5 5v5h5M5 10a8 8 0 1 1-.6 4.5',
};
const FLY = 1050; // how long one slice is in the air

// The order slices are dealt in, mixed so the winner isn't given away: every plate's slices are spread over the whole time
const deal = (plates) => plates
  .flatMap((p, plate) => Array.from({ length: p.votes }, (_, k) => ({ plate, k, when: (k + ((plate * 0.618 + 0.35) % 1)) / p.votes })))
  .sort((a, b) => a.when - b.when);

function scene(svg, vote, W) {
  svg.replaceChildren();
  const n = vote.plates.length;
  const wide = W > 680;
  const small = W < 480;
  const side = wide ? W * 0.31 : 0; // the shared pie stands beside the plates, or above them on a phone
  const cols = wide ? Math.ceil(n / 2) : 3;
  const cw = (W - side) / cols;
  const r = Math.min(cw * 0.41, 118);
  const pr = r * 0.88;
  const R = wide ? Math.min(side * 0.44, 170) : r * 1.5;
  const head = wide ? 0 : R * 2 + 44;
  const cell = r * 2 + (small ? 56 : 74);
  const size = small ? 13 : 17;
  const H = head + Math.ceil(n / cols) * cell;
  const sx = wide ? R + 6 : W / 2;
  const sy = wide ? H / 2 - 12 : R + 4;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

  const a = 360 / vote.cast;
  const wedge = `M0 0L0 ${-pr}A${pr} ${pr} 0 0 1 ${onCircle(pr, a).join(' ')}Z`;
  el(el(el(svg, 'defs'), 'clipPath', { id: 'served-slice' }), 'path', { d: wedge });

  el(svg, 'image', { href: vote.plate, x: sx - R, y: sy - R, width: 2 * R, height: 2 * R });
  for (let i = 0; i < 26; i++) { // crumbs, under the pie until it has been served
    const [x, y] = onCircle(R * 0.66 * Math.sqrt((i + 0.5) / 26), i * 137.5);
    el(svg, 'circle', { cx: sx + x, cy: sy + y, r: 1.4 + (i % 3) * 0.8, fill: i % 2 ? '#c98a36' : '#a8672f' });
  }
  const back = el(svg, 'g');
  const moving = el(svg, 'g');
  const top = el(svg, 'g', { 'pointer-events': 'none' });

  const P = vote.plates.map((p, i) => {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, n - row * cols);
    const x = side + ((i % cols) + 0.5 + (cols - inRow) / 2) * cw;
    const y = head + row * cell + r + 10;
    const rim = el(back, 'image', { href: vote.plate, x: x - r, y: y - r, width: 2 * r, height: 2 * r });
    const best = el(back, 'image', { href: vote.best, x: x - r * 1.14, y: y - r * 1.14, width: r * 2.28, height: r * 2.28 });
    const lines = [''];
    const fits = Math.floor((cw * 0.95) / (size * 0.55));
    for (const word of p.name.split(' ')) {
      if (lines.at(-1) && `${lines.at(-1)} ${word}`.length > fits) lines.push('');
      lines[lines.length - 1] = `${lines.at(-1)} ${word}`.trim();
    }
    const name = el(back, 'text', { x, y: y + r + (small ? 20 : 32), 'text-anchor': 'middle', 'font-size': size, 'font-weight': 700 });
    lines.forEach((l, k) => el(name, 'tspan', { x, dy: k ? size * 1.15 : 0 }, l));
    const badge = el(top, 'g');
    const dot = small ? 14 : 19;
    el(badge, 'circle', { cx: x + r * 0.76, cy: y - r * 0.76, r: dot, fill: '#1c2742' });
    const count = el(badge, 'text', { class: 'big', x: x + r * 0.76, y: y - r * 0.76 + dot * 0.37, 'text-anchor': 'middle', 'font-size': dot * 1.12 });
    return { x, y, rim, best, badge, count };
  });

  const slices = deal(vote.plates).map((s, turn) => {
    const g = el(moving, 'g', { 'data-plate': s.plate });
    el(el(g, 'g', { 'clip-path': 'url(#served-slice)' }), 'image', { href: vote.plates[s.plate].photo, x: -pr, y: -pr, width: 2 * pr, height: 2 * pr, preserveAspectRatio: 'xMidYMid slice', transform: `rotate(${-s.k * a})` });
    el(g, 'path', { d: wedge, fill: 'none', stroke: '#fffdf8', 'stroke-width': 2, 'stroke-linejoin': 'round' });
    return { ...s, turn, g };
  });

  const gap = vote.cast > 12 ? 300 : 420;
  const ms = (vote.cast - 1) * gap + FLY + 150;
  return {
    ms,
    // Draws any moment, from 0 (the whole pie) to 1 (every slice served)
    draw(t) {
      const landed = P.map(() => 0);
      for (const { plate, k, turn, g } of slices) {
        const u = between((t * ms - turn * gap) / FLY);
        const e = ease(u);
        const hop = Math.sin(Math.PI * u);
        if (u === 1) landed[plate]++;
        if (u > 0 && u < 1) moving.append(g); // in front of the slices that lie still
        g.setAttribute('transform', `translate(${mix(sx, P[plate].x, e)} ${mix(sy, P[plate].y, e) - hop * r * 0.7}) rotate(${mix(turn * a, k * a + 360, e)}) scale(${mix(R / r, 1, e) * (1 + hop * 0.12)})`);
      }
      P.forEach((p, i) => {
        const won = t === 1 && vote.plates[i].id === vote.winner;
        p.count.textContent = landed[i];
        p.badge.setAttribute('opacity', landed[i] ? 1 : 0);
        p.rim.setAttribute('opacity', won ? 0 : 1);
        p.best.setAttribute('opacity', won ? 1 : 0);
      });
    },
  };
}

export function serveVote(box) {
  const vote = JSON.parse(box.dataset.singleVote);
  const svg = box.querySelector('.table');
  const button = box.querySelector('.pill');
  const now = box.querySelector('.end p');
  const tip = box.querySelector('.tip');
  const result = now.textContent;
  let view;
  let width = 0;
  let at = still.matches ? 1 : 0; // how much has been served
  let run = 0; // goes up whenever something new takes over, so an older play stops
  let playing = false;
  let picked = null;

  const label = () => {
    const does = playing ? 'Pause' : at === 1 ? 'Play it again' : 'Play';
    button.setAttribute('aria-label', does);
    button.title = does;
    button.querySelector('path').setAttribute('d', ICONS[does]);
    now.textContent = at === 1 ? result : `Serving ${vote.cast} votes, one slice each.`;
  };
  const hide = () => { picked = null; tip.hidden = true; };
  const pick = (g) => {
    if (g === picked) return;
    hide();
    if (!g || playing) return;
    picked = g;
    const { name, votes } = vote.plates[g.dataset.plate];
    const title = document.createElement('strong');
    title.textContent = name;
    tip.replaceChildren(title, `${votes} of the ${vote.cast} votes`);
    tip.hidden = false;
    const spot = g.lastChild.getBoundingClientRect();
    const home = box.getBoundingClientRect();
    tip.style.left = `${Math.max(0, Math.min(home.width - tip.offsetWidth, spot.left + spot.width / 2 - home.left - tip.offsetWidth / 2))}px`;
    const below = spot.bottom + 10 + tip.offsetHeight < innerHeight;
    tip.style.top = `${(below ? spot.bottom + 10 : spot.top - 10 - tip.offsetHeight) - home.top}px`;
  };
  const under = (e) => e.target.closest?.('[data-plate]');
  svg.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') pick(under(e)); });
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
  document.addEventListener('click', (e) => pick(under(e)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });

  const play = (wait = 0) => {
    const mine = ++run;
    if (at === 1) at = 0;
    playing = true;
    hide();
    view.draw(at);
    label();
    let before;
    requestAnimationFrame(function frame(time) {
      if (mine !== run) return;
      const passed = Math.min(100, time - (before ?? time));
      before = time;
      if (wait > 0) wait -= passed;
      else at = Math.min(1, at + passed / view.ms);
      view.draw(at);
      if (at < 1) { requestAnimationFrame(frame); return; }
      playing = false;
      label();
    });
  };
  button.addEventListener('click', () => {
    if (playing) { run++; playing = false; label(); return; }
    if (still.matches) return;
    play(at === 1 ? 700 : 0);
  });
  button.hidden = still.matches; // nothing to play for people who asked for less motion

  new ResizeObserver(() => {
    if (Math.abs(svg.clientWidth - width) < 2) return;
    width = svg.clientWidth;
    hide();
    view = scene(svg, vote, width);
    view.draw(at);
  }).observe(svg);
  label();
  if (still.matches) return;
  const eye = new IntersectionObserver((seen) => {
    if (!seen.some((s) => s.isIntersecting)) return;
    eye.disconnect();
    if (!run) play(1100); // unless someone already pressed the button
  }, { threshold: 0.4 });
  eye.observe(svg);
}
