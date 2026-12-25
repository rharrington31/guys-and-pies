// Recite pi: each correct digit serves another of the club's pies. Shares its photos and names with Pie Stack.
const DIGITS = '31415926535897932384626433832795028841971693993751058209749445923078164062862089986280348253421170679821480865132823066470938446095505822317253594081284811174502841027019385211055596446229489549303819';
const RULES = 'Each correct digit earns a pie. The first incorrect digit ends the meal.';
const verdict = (n) => n < 1 ? 'It starts with a 3. It is on the calendar.'
  : n < 4 ? 'You knew what day it was. That is something.'
  : n < 9 ? 'Enough for most baking.'
  : n < 17 ? 'More than any oven requires.'
  : n < 41 ? 'NASA stops at 16 digits. You did not.'
  : 'The club is impressed, and slightly concerned.';
const shuffle = (list) => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};

export async function start(el) {
  const find = (name) => el.querySelector(`[data-${name}]`);
  const title = find('title'), text = find('text'), again = find('again'), served = el.querySelector('.served');
  const { columns, pies } = await fetch(el.dataset.pies).then((r) => { if (!r.ok) throw new Error(`Recite pi: ${r.status}`); return r.json(); });
  const rows = Math.ceil(pies.length / columns);
  const most = Math.min(pies.length, DIGITS.length);
  let count = 0, over = false, order = shuffle([...pies.keys()]);

  const say = (heading, words) => { title.textContent = heading; text.textContent = words; };
  const serve = (digit) => {
    const at = order[count], [name, baker] = pies[at];
    const plate = document.createElement('div'), figure = document.createElement('figure'), caption = document.createElement('figcaption');
    plate.style.background = `url(${el.dataset.sheet}) ${(at % columns) / (columns - 1) * 100}% ${rows > 1 ? Math.floor(at / columns) / (rows - 1) * 100 : 0}% / ${columns * 100}% ${rows * 100}% border-box`;
    plate.setAttribute('role', 'img');
    plate.setAttribute('aria-label', `${name} by ${baker}`);
    caption.textContent = digit + (count ? '' : '.');
    figure.title = `${name} by ${baker}`;
    figure.append(plate, caption);
    served.append(figure);
    count++;
    say(count === 1 ? '1 pie.' : `${count} pies.`, `Now serving ${name} by ${baker}.`);
  };
  const end = (heading, words) => { over = true; again.hidden = false; say(heading, words); again.focus({ preventScroll: true }); };
  const press = (digit) => {
    if (over) return;
    if (digit !== DIGITS[count]) return end(count ? `Dinner for ${count}.` : 'No pie.', `The next digit was ${DIGITS[count]}, not ${digit}. ${verdict(count)}`);
    serve(digit);
    if (count === most) end(`All ${count} pies.`, 'You have recited pi until the club ran out of pie. Nothing further can be asked of you.');
  };

  for (const key of el.querySelectorAll('.keys button')) key.addEventListener('click', () => press(key.textContent));
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !/^\d$/.test(e.key) || document.querySelector('dialog[open]')) return;
    press(e.key);
  });
  again.addEventListener('click', () => {
    count = 0; over = false; order = shuffle(order);
    served.replaceChildren();
    again.hidden = true;
    say('Recite pi.', RULES);
  });
}
