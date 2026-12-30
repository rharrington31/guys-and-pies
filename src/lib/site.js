// Joins the sheet data (src/data) with the hand-written content (src/content).
import { getCollection } from 'astro:content';
import pieRows from '../data/pies.json';
import meetupRows from '../data/meetups.json';
import results from '../data/results.json';
import pieText from '../content/pies.json';
import meetupText from '../content/meetups.json';
import bakerText from '../content/bakers.json';

export const url = (path) => import.meta.env.BASE_URL.replace(/\/$/, '') + path;

const photos = import.meta.glob('../assets/pies/*.jpg', { eager: true, import: 'default' });
const colors = [
  { bg: 'var(--navy)', fg: 'var(--cream)' },
  { bg: 'var(--brick)', fg: 'var(--cream)' },
  { bg: 'var(--gold)', fg: 'var(--navy)' },
];
const day = (iso, options) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', ...options });
const plural = (n, one, many = one + 's') => (n === 1 ? one : many);
export const ordinal = (n) => {
  const teen = n % 100 >= 10 && n % 100 <= 20;
  return n + (teen ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th');
};

const published = await getCollection('recipes', ({ data }) => import.meta.env.DEV || !data.draft);
const recipeFor = new Map(published.map((r) => [r.data.pie, r.data]));
for (const id of recipeFor.keys()) if (!pieRows.some((p) => p.id === id)) throw new Error(`Recipe points to an unknown pie: ${id}`);

const held = new Set(pieRows.map((p) => p.meetup));
const allMeetups = meetupRows.map((m) => ({ ...m, ...meetupText.find((t) => t.number === m.number) }));
export const nextMeetup = allMeetups.find((m) => !held.has(m.number));
if (nextMeetup) nextMeetup.longDate = day(nextMeetup.date, { month: 'long', day: 'numeric', year: 'numeric' });

function resultText(r) {
  if (!r) return '';
  if (r.place === 1) return 'World’s Best Pie';
  return (r.tied ? 'Tied for ' : '') + ordinal(r.place) + (r.pair ? ' as a pair' : '');
}

export const pies = pieRows.map((row) => {
  const text = pieText[row.id] ?? {};
  const result = results[row.id];
  return {
    ...row,
    href: url(`/pies/${row.id}/`),
    name: text.name ?? row.pie,
    description: text.description ?? '',
    story: text.story ?? '',
    type: text.type ?? 'sweet',
    madeWith: text.madeWith ?? [],
    shape: text.shape ?? 'Whole pies',
    served: text.served,
    place: result?.place ?? 0,
    medal: result && result.place <= 3 ? result.place : 0,
    result: resultText(result),
    firstChoiceVotes: result?.firstChoiceVotes ?? 0,
    photo: photos[`../assets/pies/${row.id}.jpg`],
    recipe: recipeFor.get(row.id),
  };
});

export const meetups = allMeetups
  .filter((m) => held.has(m.number))
  .map((m, i, list) => {
    const own = pies.filter((p) => p.meetup === m.number).sort((a, b) => a.place - b.place || a.name.localeCompare(b.name));
    return {
      ...m,
      ...colors[(list.length - 1 - i) % 3],
      href: url(`/meetups/${m.slug}/`),
      shortDate: day(m.date, { month: 'short', day: 'numeric', year: 'numeric' }),
      pies: own,
      winner: own.find((p) => p.place === 1),
    };
  });

const STATS = {
  wins: (b) => [b.wins, plural(b.wins, 'World’s Best Pie')],
  topThrees: (b) => [b.medals.length, plural(b.medals.length, 'Top three')],
  firstChoiceVotes: (b) => [b.votes, plural(b.votes, 'First-choice vote')],
  homemadeCrusts: (b) => [b.crusts, plural(b.crusts, 'Homemade crust')],
  pies: (b) => [b.pies.length, plural(b.pies.length, 'Pie')],
  glutenFree: (b) => [b.glutenFree, plural(b.glutenFree, 'Gluten-free pie')],
  savory: (b) => [b.savory, plural(b.savory, 'Savory pie')],
};

export const bakers = bakerText
  .map((text) => {
    const own = pies.filter((p) => p.baker === text.name);
    const best = Math.min(...own.map((p) => p.place || Infinity)); // the first meetup had no vote
    const count = (test) => own.filter(test).length;
    const b = {
      ...text,
      first: text.name.split(' ')[0],
      href: url(`/bakers/${text.slug}/`),
      pies: own, // oldest first
      signature: own.findLast((p) => p.place === best) ?? own.at(-1), // the best placing, and the newest of those
      since: day(meetupRows.find((m) => m.number === own[0].meetup).date, { month: 'long', year: 'numeric' }),
      medals: own.filter((p) => p.medal),
      wins: count((p) => p.place === 1),
      votes: own.reduce((n, p) => n + p.firstChoiceVotes, 0),
      crusts: count((p) => p.homemadeCrust),
      glutenFree: count((p) => p.glutenFree),
      savory: count((p) => p.type === 'savory'),
      sweet: count((p) => p.type === 'sweet'),
    };
    // Cards celebrate: a stat of zero is never shown.
    b.stats = text.cardStats.map((k) => STATS[k](b)).filter(([n]) => n > 0).map(([value, label]) => ({ value, label }));
    return b;
  })
  .sort((a, b) => a.name.localeCompare(b.name))
  .map((b, i) => ({ ...b, band: i % 2 ? 'var(--navy)' : 'var(--brick)' }));

export const bakerOf = (pie) => bakers.find((b) => b.name === pie.baker);
export const meetupOf = (pie) => meetups.find((m) => m.number === pie.meetup);
export const winners = [...meetups].reverse().map((m) => m.winner).filter(Boolean);

// "More like this": sweet with sweet and savory with savory, 12 at most.
// The same baker's matches lead, then everyone else's, each with the most shared "made with" tags first.
// Ties are shuffled differently for each pie, so no pie leads everywhere, but stay the same between builds.
const shuffle = (text) => {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
};
export const similarTo = (pie) => pies
  .filter((p) => p.id !== pie.id && p.type === pie.type && p.photo)
  .map((p) => ({ p, shared: p.madeWith.filter((t) => pie.madeWith.includes(t)).length, turn: shuffle(`${pie.id} ${p.id}`) }))
  .filter(({ shared }) => shared)
  .sort((a, b) => (b.p.baker === pie.baker) - (a.p.baker === pie.baker) || b.shared - a.shared || a.turn - b.turn)
  .slice(0, 12)
  .map(({ p }) => p);

// The hidden Pie Stack game uses every pie with a photo. The picture sheet and the names share this order.
export const stackPies = pies.filter((p) => p.photo);
export const stackSheet = { columns: 10, size: 200 };
