// Draws the ranked-choice vote on a meetup page. Every vote is one slice of its first-choice pie,
// exactly 1/n of the pie, where n is the number of votes cast.
// When a pie goes out, its slices hop to those voters' next choice and leave a faint print behind.
const still = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
const mix = (a, b, t) => a + (b - a) * t;
const between = (t) => Math.min(1, Math.max(0, t));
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
const MARK = 'M0 14L-6 1Q0 -2 6 1z'; // the little slice in the support rows
let ids = 0;

function scene(svg, vote, W) {
  svg.replaceChildren();
  const n = vote.plates.length;
  const cols = W > 720 ? Math.max(n, 4) : W > 480 ? 3 : 2;
  const cw = W / cols;
  const r = Math.min(cw * 0.4, 118);
  const pr = r * 0.88; // the pie fills the plate up to its rim
  const handle = r * 0.52;
  const under = r * 2 + 20 + handle; // where the name starts
  const tall = under + 142;
  const size = W < 480 ? 15 : 17;
  svg.setAttribute('viewBox', `0 0 ${W} ${Math.ceil(n / cols) * tall}`);

  const a = 360 / vote.cast;
  const rad = ((a - 90) * Math.PI) / 180;
  const wedge = `M0 0L0 ${-pr}A${pr} ${pr} 0 0 1 ${pr * Math.cos(rad)} ${pr * Math.sin(rad)}Z`;
  const clip = `slice-${ids++}`;
  el(el(el(svg, 'defs'), 'clipPath', { id: clip }), 'path', { d: wedge });
  const slice = (parent, id, k) => {
    const g = el(parent, 'g');
    el(el(g, 'g', { 'clip-path': `url(#${clip})` }), 'image', { href: vote.plates.find((p) => p.id === id).photo, x: -pr, y: -pr, width: 2 * pr, height: 2 * pr, preserveAspectRatio: 'xMidYMid slice', transform: `rotate(${-k * a})` });
    el(g, 'path', { d: wedge, fill: 'none', stroke: '#fffdf8', 'stroke-width': 2, 'stroke-linejoin': 'round' });
    return g;
  };
  const put = (g, x, y, turn, scale = 1) => g.setAttribute('transform', `translate(${x} ${y}) rotate(${turn}) scale(${scale})`);

  // Who sits where on each plate in each round: slices that were there first come first
  const kth = {};
  const slices = vote.tracks.map((track) => ({ track, from: track[0][0], k: (kth[track[0][0]] = (kth[track[0][0]] ?? -1) + 1) }));
  const at = (s, i) => s.track[i]?.[0];
  const seats = vote.live.map((_, i) => {
    const seat = new Map();
    for (const { id } of vote.plates) {
      const here = slices.filter((s) => at(s, i) === id);
      here.sort((p, q) => p.track.findIndex((t) => t?.[0] === id) - q.track.findIndex((t) => t?.[0] === id));
      here.forEach((s, k) => seat.set(s, k));
    }
    return seat;
  });
  const outIn = (id) => vote.outs.findIndex((o) => o.includes(id));
  const last = vote.live.length - 1;

  const P = {};
  const plates = el(svg, 'g');
  const moving = el(svg, 'g');
  const top = el(svg, 'g', { 'pointer-events': 'none' });
  vote.plates.forEach((p, i) => {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, n - row * cols);
    const x = ((i % cols) + 0.5 + (cols - inRow) / 2) * cw;
    const y = row * tall + r + 18;
    const g = el(plates, 'g');
    const rim = el(g, 'image', { href: vote.plate, x: x - r, y: y - r, width: 2 * r, height: 2 * r });
    const best = el(g, 'image', { href: vote.best, x: x - r * 1.14, y: y - r * 1.14, width: r * 2.28, height: r * 2.28 });

    // the pie server marks half of the votes still in play
    const server = el(g, 'g', { 'data-server': '' });
    const s = r / 100;
    el(server, 'path', { d: `M0 ${-34 * s}Q${15 * s} ${-60 * s} ${17 * s} ${-86 * s}Q0 ${-94 * s} ${-17 * s} ${-86 * s}Q${-15 * s} ${-60 * s} 0 ${-34 * s}Z`, fill: '#d5dae2', stroke: '#1c2742', 'stroke-width': 2, 'stroke-linejoin': 'round' });
    el(server, 'path', { d: `M0 ${-46 * s}V${-80 * s}`, stroke: '#1c2742', 'stroke-opacity': 0.35, 'stroke-width': 1.5 });
    el(server, 'path', { d: `M0 ${-90 * s}V${-110 * s}`, stroke: '#1c2742', 'stroke-width': 5 * s, 'stroke-linecap': 'round' });
    el(server, 'path', { d: `M0 ${-112 * s}V${-143 * s}`, stroke: '#1c2742', 'stroke-width': 15 * s, 'stroke-linecap': 'round' });
    el(server, 'path', { d: `M0 ${-112 * s}V${-143 * s}`, stroke: '#d9a441', 'stroke-width': 10 * s, 'stroke-linecap': 'round' });

    el(server, 'path', { d: `M0 ${-60 * s}V${-150 * s}`, stroke: 'transparent', 'stroke-width': Math.max(30, 34 * s), 'pointer-events': 'stroke' }); // easier to point at

    // what a pie had when it went out stays on the plate as a faint print
    const print = el(g, 'g', { opacity: 0 });
    const out = outIn(p.id);
    if (out >= 0) {
      const mine = slices.filter((q) => at(q, out) === p.id);
      const faint = el(print, 'g', { opacity: 0.3 });
      mine.forEach((q) => {
        const g = slice(faint, q.from, q.k);
        g.dataset.vote = slices.indexOf(q);
        g.dataset.left = out;
        put(g, x, y, seats[out].get(q) * a);
      });
      const tag = el(print, 'g', { 'pointer-events': 'none' });
      const small = cw < 200 ? 12 : 14;
      const label = `Out in round ${out + 1}`;
      const w = label.length * small * 0.54 + 18;
      el(tag, 'rect', { x: x - w / 2, y: y - 15, width: w, height: 30, rx: 15, fill: '#fffdf8', stroke: '#1c2742', 'stroke-width': 2 });
      el(tag, 'text', { x, y: y + 5, 'text-anchor': 'middle', 'font-size': small, 'font-weight': 700 }, label);
    }

    // how many votes it has now, or had when it went out
    const badge = el(top, 'g');
    const disc = el(badge, 'circle', { cx: x + r * 0.76, cy: y - r * 0.76, r: 19, stroke: '#1c2742', 'stroke-width': 2.5 });
    const count = el(badge, 'text', { class: 'big', x: x + r * 0.76, y: y - r * 0.76 + 7, 'text-anchor': 'middle', 'font-size': 21 });

    // name, on up to two lines
    const lines = [''];
    const fits = Math.floor((cw * 0.94) / (size * 0.54));
    for (const word of p.name.split(' ')) {
      if (lines.at(-1) && `${lines.at(-1)} ${word}`.length > fits) lines.push('');
      lines[lines.length - 1] = `${lines.at(-1)} ${word}`.trim();
    }
    const name = el(g, 'text', { x, y: y - r + under + (lines.length > 1 ? 0 : size * 0.6), 'text-anchor': 'middle', 'font-size': size, 'font-weight': 700 });
    lines.forEach((l, k) => el(name, 'tspan', { x, dy: k ? size * 1.15 : 0 }, l));

    // support by choice: one little slice per ballot, filled in once it counts
    const most = Math.max(...vote.plates.flatMap((q) => vote.support[q.id]));
    const gap = Math.min(15, (cw - 58) / most);
    const width = 36 + most * gap;
    const marks = vote.support[p.id].map((many, c) => {
      const my = y - r + under + 40 + c * 25;
      const left = x - width / 2;
      el(g, 'text', { x: left, y: my + 12, 'font-size': 14, 'font-weight': 600 }, ['1st', '2nd', '3rd'][c]);
      if (!many) el(g, 'text', { x: left + 36, y: my + 12, 'font-size': 14, opacity: 0.6 }, '0');
      return Array.from({ length: many }, (_, k) => el(g, 'path', { d: MARK, transform: `translate(${left + 42 + k * gap} ${my}) scale(${Math.min(1, gap / 14)})` }));
    });
    P[p.id] = { x, y, rim, best, server, print, disc, count, marks, out };
  });
  slices.forEach((s, n) => {
    s.g = slice(moving, s.from, s.k);
    s.g.dataset.vote = n;
  });
  // The server sits at half of the votes still counting, so it moves back when a vote has no picks left
  const half = (i) => (180 * vote.live[i]) / vote.cast;
  const serve = (turn) => { for (const { id } of vote.plates) put(P[id].server, P[id].x, P[id].y, turn); };

  const dress = (i, arrived) => {
    for (const { id } of vote.plates) {
      const p = P[id];
      const gone = p.out >= 0 && p.out < i + (arrived ? 1 : 0);
      const round = gone ? p.out : i;
      const here = slices.filter((s) => at(s, round) === id).map((s) => s.track[round][1]);
      if (arrived && !gone) for (const s of arrived) if (at(s, i + 1) === id) here.push(s.track[i + 1][1]);
      p.count.textContent = here.length;
      p.count.style.fill = gone ? '#1c2742' : '#f5eedf';
      p.disc.setAttribute('fill', gone ? '#fffdf8' : '#1c2742');
      p.marks.forEach((row, c) => {
        const on = here.filter((x) => x === c + 1).length;
        row.forEach((m, k) => m.setAttribute('class', k < on ? 'on' : 'off'));
      });
      p.print.setAttribute('opacity', gone ? 1 : 0);
      p.print.setAttribute('pointer-events', gone ? 'auto' : 'none');
      p.server.setAttribute('opacity', gone ? 0 : 1);
      p.server.style.display = gone ? 'none' : '';
      const won = !arrived && i === last && id === vote.winner;
      p.rim.setAttribute('opacity', won ? 0 : 1);
      p.best.setAttribute('opacity', won ? 1 : 0);
    }
  };

  return {
    show(i) {
      serve(half(i));
      for (const s of slices) {
        const p = P[at(s, i)];
        s.g.setAttribute('opacity', p ? 1 : 0);
        s.g.setAttribute('pointer-events', p ? 'auto' : 'none');
        if (p) put(s.g, p.x, p.y, seats[i].get(s) * a);
      }
      dress(i);
    },
    // Returns how long the step takes and a function that draws it at any moment from 0 to 1
    step(i) {
      const movers = slices.filter((s) => at(s, i) && at(s, i) !== at(s, i + 1));
      movers.forEach((s) => moving.append(s.g));
      const ms = movers.length ? 1500 + movers.length * 260 : 900;
      const draw = (t) => {
        const landed = [];
        serve(mix(half(i), half(i + 1), ease(t)));
        movers.forEach((s, k) => {
          const u = between((t * ms - 200 - k * 260) / 1150);
          const from = P[at(s, i)];
          const to = P[at(s, i + 1)];
          const e = ease(u);
          const hop = Math.sin(Math.PI * u) * r;
          const turn = seats[i].get(s) * a;
          if (to) {
            put(s.g, mix(from.x, to.x, e), mix(from.y, to.y, e) - hop, mix(turn, seats[i + 1].get(s) * a + (to.x >= from.x ? 360 : -360), e), 1 + 0.15 * Math.sin(Math.PI * u));
          } else { // no picks left: the slice slides off its plate
            put(s.g, from.x, from.y + e * r * 0.9 - hop * 0.4, turn + e * 50, 1 - e * 0.5);
            s.g.setAttribute('opacity', 1 - e);
          }
          if (u === 1) landed.push(s);
        });
        for (const s of slices) if (!movers.includes(s) && at(s, i)) put(s.g, P[at(s, i)].x, P[at(s, i)].y, mix(seats[i].get(s), seats[i + 1].get(s), ease(t)) * a);
        dress(i, landed);
      };
      return { ms, draw };
    },
  };
}

export function drawVote(box) {
  const vote = JSON.parse(box.dataset.vote);
  const svg = box.querySelector('.table');
  const now = box.querySelector('.now');
  const say = [...box.querySelectorAll('.say li')].map((li) => li.textContent);
  const button = Object.fromEntries([...box.querySelectorAll('[data-do]')].map((b) => [b.dataset.do, b]));
  const last = say.length - 1;
  let view;
  let width = 0;
  let round = 0;
  let run = 0; // goes up whenever something new takes over, so an older play stops
  let moving = false; // slices are between plates
  let busy = false; // playing, or on the way to another round
  let paused = false;
  let target = 0;
  let loaded = 0;

  // Point at a slice, or tap it, to see that ballot and which choice is counting now
  const { names } = vote;
  const tip = box.querySelector('.tip');
  let picked = null;
  const hide = () => {
    picked?.classList.remove('picked');
    picked = null;
    tip.hidden = true;
  };
  const line = (tag, text, name) => {
    const e = document.createElement(tag);
    e.textContent = text;
    if (name) e.className = name;
    return e;
  };
  const place = (thing) => {
    tip.hidden = false;
    const at = thing.getBoundingClientRect();
    const home = box.getBoundingClientRect();
    const x = at.left + at.width / 2 - home.left - tip.offsetWidth / 2;
    tip.style.left = `${Math.max(0, Math.min(home.width - tip.offsetWidth, x))}px`;
    const below = at.bottom + 10 + tip.offsetHeight < innerHeight;
    tip.style.top = `${(below ? at.bottom + 10 : at.top - 10 - tip.offsetHeight) - home.top}px`;
  };
  const pick = (g) => {
    if (g === picked) return;
    hide();
    if (!g || moving) return;
    picked = g;
    if ('server' in g.dataset) {
      const [title, text] = vote.server[round];
      tip.replaceChildren(line('strong', title), line('p', text));
      place(g);
      return;
    }
    g.classList.add('picked');
    g.parentNode.append(g); // so its outline is on top
    const track = vote.tracks[g.dataset.vote];
    const left = g.dataset.left; // set on the faint print of a slice that has moved on
    const now = track[round];
    const path = track.slice(0, round + 1).filter((t, i, all) => t && t[0] !== all[i - 1]?.[0]);
    const outAt = (id) => vote.outs.findIndex((o) => o.includes(id)) + 1;
    const next = left && track[+left + 1];
    const title = left ? (next ? `Moved to ${names[next[0]]}` : 'No picks left')
      : path.length > 1 ? `Came from ${names[path.at(-2)[0]]}` : 'Here from the start';
    const rows = document.createElement('ol');
    vote.ballots[g.dataset.vote].forEach((id, c) => {
      const counting = now?.[0] === id;
      const gone = outAt(id);
      const li = line('li', '', counting ? 'counting' : '');
      li.append(line('b', ['1st', '2nd', '3rd'][c]), line('span', names[id]),
        line('small', counting ? 'Counting now' : gone && gone <= round ? `Out in round ${gone}` : round < last ? 'Not needed yet' : 'Not needed'));
      rows.append(li);
    });
    tip.replaceChildren(line('strong', title), rows);
    place(g.lastChild);
  };
  const under = (e) => e.target.closest?.('[data-vote]:not(section), [data-server]');
  svg.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') pick(under(e)); });
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
  document.addEventListener('click', (e) => pick(under(e)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });

  box.querySelector('.say').hidden = true;
  now.hidden = false;
  const buttons = box.querySelector('.buttons');
  if (buttons) buttons.hidden = false;

  const label = () => {
    if (!buttons) return;
    const does = busy && !paused ? 'Pause' : !busy && round === last ? 'Play it again' : 'Play';
    button.play.setAttribute('aria-label', does);
    button.play.title = does;
    button.play.querySelector('path').setAttribute('d', ICONS[does]);
    button.back.disabled = round === 0 && !moving;
    button.next.disabled = round === last && !moving;
  };
  const tell = () => {
    const count = `Round ${round + 1} of ${last + 1}`;
    const title = document.createElement('strong');
    title.textContent = `${count}.`;
    if (buttons) {
      title.className = 'sr-only'; // the same words are between the buttons
      box.querySelector('.count').textContent = count;
    }
    now.replaceChildren(title, ` ${say[round]}`);
    label();
  };
  const show = () => { hide(); moving = false; view.show(round); tell(); };

  // Time that stands still while paused, so a slice can stop in mid-air
  const clock = (mine, ms, draw) => new Promise((done) => {
    let spent = 0;
    let before;
    requestAnimationFrame(function frame(time) {
      if (mine !== run) { done(false); return; }
      if (!paused) spent += Math.min(100, time - (before ?? time));
      before = time;
      const t = Math.min(1, spent / ms);
      if (!paused) draw?.(t);
      if (t < 1) requestAnimationFrame(frame);
      else done(true);
    });
  });
  // One round forward (1) or back (-1), which is the same hop played in reverse
  const step = async (mine, way) => {
    target = round + way;
    if (!still.matches) {
      const { ms, draw } = view.step(Math.min(round, target));
      hide();
      moving = true;
      label();
      if (way < 0) draw(1);
      if (!await clock(mine, ms, (t) => draw(way > 0 ? t : 1 - t))) return;
    }
    round = target;
    show();
  };
  const rest = async (mine, ms) => {
    await clock(mine, ms);
    while (picked && mine === run) await clock(mine, 300); // someone is reading a slice
  };
  const start = () => { busy = true; paused = false; return ++run; };
  const stop = (mine) => { if (mine === run) { busy = false; label(); } };
  const play = async () => {
    const mine = start();
    label();
    await rest(mine, 1600);
    while (mine === run && round < last) {
      await step(mine, 1);
      if (round < last) await rest(mine, 2600);
    }
    stop(mine);
  };
  const go = async (way) => {
    const mine = start();
    if (moving) { // skip to the end of the hop, or undo it when going the other way
      if (target - round === way) round = target;
      show();
    }
    else await step(mine, way);
    stop(mine);
  };

  button.play?.addEventListener('click', () => {
    if (busy) { paused = !paused; label(); return; }
    if (round === last) { round = 0; show(); }
    play();
  });
  button.back?.addEventListener('click', () => go(-1));
  button.next?.addEventListener('click', () => go(1));

  new ResizeObserver(() => {
    if (Math.abs(svg.clientWidth - width) < 2) return;
    width = svg.clientWidth;
    loaded = ++run;
    busy = false;
    view = scene(svg, vote, width);
    show();
  }).observe(svg);
  const eye = new IntersectionObserver((seen) => {
    if (!seen.some((s) => s.isIntersecting)) return;
    eye.disconnect();
    if (last > 0 && !still.matches && run === loaded) play(); // unless someone already pressed a button
  }, { threshold: matchMedia('(max-width: 760px)').matches ? 0.3 : 0.5 }); // on a phone the pies are taller than the screen
  eye.observe(svg);
}
