// Draws the ranked-choice vote on a meetup page. Every vote is one slice of its first-choice pie,
// exactly 1/n of the plate, where n is the number of votes still counting in that round.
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

  const angle = (i) => 360 / vote.live[i];
  const wedge = (a) => {
    const rad = ((a - 90) * Math.PI) / 180;
    return `M0 0L0 ${-pr}A${pr} ${pr} 0 0 1 ${pr * Math.cos(rad)} ${pr * Math.sin(rad)}Z`;
  };
  const defs = el(svg, 'defs');
  const cutter = (a) => {
    const id = `slice-${ids++}`;
    return { id, path: el(el(defs, 'clipPath', { id }), 'path', { d: wedge(a) }) };
  };
  const slice = (parent, id, k, a, clip) => {
    const g = el(parent, 'g');
    el(el(g, 'g', { 'clip-path': `url(#${clip.id})` }), 'image', { href: vote.plates.find((p) => p.id === id).photo, x: -pr, y: -pr, width: 2 * pr, height: 2 * pr, preserveAspectRatio: 'xMidYMid slice', transform: `rotate(${-k * a})` });
    el(g, 'path', { d: wedge(a), fill: 'none', stroke: '#fffdf8', 'stroke-width': 2, 'stroke-linejoin': 'round' });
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
    const server = el(g, 'g', { transform: `translate(${x} ${y}) rotate(180)` });
    const s = r / 100;
    el(server, 'path', { d: `M0 ${-34 * s}Q${15 * s} ${-60 * s} ${17 * s} ${-86 * s}Q0 ${-94 * s} ${-17 * s} ${-86 * s}Q${-15 * s} ${-60 * s} 0 ${-34 * s}Z`, fill: '#d5dae2', stroke: '#1c2742', 'stroke-width': 2, 'stroke-linejoin': 'round' });
    el(server, 'path', { d: `M0 ${-46 * s}V${-80 * s}`, stroke: '#1c2742', 'stroke-opacity': 0.35, 'stroke-width': 1.5 });
    el(server, 'path', { d: `M0 ${-90 * s}V${-110 * s}`, stroke: '#1c2742', 'stroke-width': 5 * s, 'stroke-linecap': 'round' });
    el(server, 'path', { d: `M0 ${-112 * s}V${-143 * s}`, stroke: '#1c2742', 'stroke-width': 15 * s, 'stroke-linecap': 'round' });
    el(server, 'path', { d: `M0 ${-112 * s}V${-143 * s}`, stroke: '#d9a441', 'stroke-width': 10 * s, 'stroke-linecap': 'round' });

    // what a pie had when it went out stays on the plate as a faint print
    const print = el(g, 'g', { opacity: 0 });
    const out = outIn(p.id);
    if (out >= 0) {
      const mine = slices.filter((q) => at(q, out) === p.id);
      const faint = el(print, 'g', { opacity: 0.3 });
      const cut = cutter(angle(out));
      mine.forEach((q) => {
        const g = slice(faint, q.from, q.k, angle(out), cut);
        g.dataset.vote = slices.indexOf(q);
        g.dataset.left = out;
        put(g, x, y, seats[out].get(q) * angle(out));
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
  const cut = cutter(angle(0));
  slices.forEach((s, n) => {
    s.g = slice(moving, s.from, s.k, angle(0), cut);
    s.g.dataset.vote = n;
  });
  // Every slice is the same size. When a vote has no picks left, n drops and they all grow together.
  const resize = (a) => {
    cut.path.setAttribute('d', wedge(a));
    for (const s of slices) {
      s.g.querySelector('image').setAttribute('transform', `rotate(${-s.k * a})`);
      s.g.lastChild.setAttribute('d', wedge(a));
    }
  };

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
      const won = !arrived && i === last && id === vote.winner;
      p.rim.setAttribute('opacity', won ? 0 : 1);
      p.best.setAttribute('opacity', won ? 1 : 0);
    }
  };

  return {
    show(i) {
      const a = angle(i);
      resize(a);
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
        const a = mix(angle(i), angle(i + 1), ease(t));
        resize(a);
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
  let moving = false;

  // Point at a slice, or tap it, to see where that vote started and which choice is counting now
  const names = Object.fromEntries(vote.plates.map((p) => [p.id, p.name]));
  const tip = box.querySelector('.tip');
  let picked = null;
  const hide = () => {
    picked?.classList.remove('picked');
    picked = null;
    tip.hidden = true;
  };
  const pick = (g) => {
    if (g === picked) return;
    hide();
    if (!g || moving) return;
    picked = g;
    g.classList.add('picked');
    g.parentNode.append(g); // so its outline is on top
    const track = vote.tracks[g.dataset.vote];
    const left = g.dataset.left; // set on the faint print of a slice that has moved on
    const now = track[round];
    const path = track.slice(0, round + 1).filter((t, i, all) => t && t[0] !== all[i - 1]?.[0]);
    const outAt = (id) => vote.outs.findIndex((o) => o.includes(id)) + 1;
    const line = (tag, text, name) => {
      const e = document.createElement(tag);
      e.textContent = text;
      if (name) e.className = name;
      return e;
    };
    const next = left && track[+left + 1];
    const title = left ? (next ? `Moved to ${names[next[0]]}` : 'No picks left')
      : path.length > 1 ? `Came from ${names[path.at(-2)[0]]}` : 'Here from the start';
    const rows = document.createElement('ol');
    for (let c = 1; c <= path.at(-1)[1]; c++) {
      const step = path.find((t) => t[1] === c);
      const counting = now && step && step[0] === now[0];
      const li = line('li', '', counting ? 'counting' : '');
      li.append(line('b', ['1st', '2nd', '3rd'][c - 1]), line('span', step ? names[step[0]] : 'A pie that was already out'));
      if (step) li.append(line('small', counting ? 'Counting now' : `Out in round ${outAt(step[0])}`));
      rows.append(li);
    }
    tip.replaceChildren(line('strong', title), rows);
    tip.hidden = false;
    const at = g.lastChild.getBoundingClientRect();
    const home = box.getBoundingClientRect();
    const x = at.left + at.width / 2 - home.left - tip.offsetWidth / 2;
    tip.style.left = `${Math.max(0, Math.min(home.width - tip.offsetWidth, x))}px`;
    const below = at.bottom + 10 + tip.offsetHeight < innerHeight;
    tip.style.top = `${(below ? at.bottom + 10 : at.top - 10 - tip.offsetHeight) - home.top}px`;
  };
  const under = (e) => e.target.closest?.('[data-vote]:not(section)');
  svg.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') pick(under(e)); });
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
  document.addEventListener('click', (e) => pick(under(e)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });

  box.querySelector('.say').hidden = true;
  now.hidden = false;
  const buttons = box.querySelector('.buttons');
  if (buttons) buttons.hidden = false;

  const tell = () => {
    const title = document.createElement('strong');
    title.textContent = `Round ${round + 1}.`;
    now.replaceChildren(title, ` ${say[round]}`);
    if (!buttons) return;
    button.back.disabled = round === 0;
    button.next.disabled = round === last;
  };
  const show = () => { hide(); moving = false; view.show(round); tell(); };
  const step = (mine) => new Promise((done) => {
    if (still.matches) { round++; show(); done(); return; }
    const { ms, draw } = view.step(round);
    let began;
    hide();
    moving = true;
    requestAnimationFrame(function frame(time) {
      if (mine !== run) { done(); return; }
      began ??= time;
      const t = Math.min(1, (time - began) / ms);
      draw(t);
      if (t < 1) { requestAnimationFrame(frame); return; }
      round++;
      show();
      done();
    });
  });
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const play = async () => {
    const mine = ++run;
    round = 0;
    show();
    await wait(2200);
    while (picked && mine === run) await wait(300);
    while (mine === run && round < last) {
      await step(mine);
      await wait(2600);
      while (picked && mine === run) await wait(300); // someone is reading a slice
    }
  };

  button.play?.addEventListener('click', play);
  button.back?.addEventListener('click', () => { run++; if (!moving) round--; show(); });
  button.next?.addEventListener('click', () => {
    run++;
    if (moving) { round++; show(); }
    else step(run);
  });

  new ResizeObserver(() => {
    if (Math.abs(svg.clientWidth - width) < 2) return;
    width = svg.clientWidth;
    run++;
    view = scene(svg, vote, width);
    show();
  }).observe(svg);
  const eye = new IntersectionObserver((seen) => {
    if (!seen.some((s) => s.isIntersecting)) return;
    eye.disconnect();
    if (last > 0 && !still.matches) play();
  }, { threshold: 0.5 });
  eye.observe(svg);
}
