// Stops the build when something private or untrue would go on the site.
//   node scripts/check.mjs           checks the data, content and photo files
//   node scripts/check.mjs --built   checks the finished pages in dist/
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import sharp from 'sharp';

const problems = [];
const say = (where, what) => problems.push(`${where}: ${what}`);
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const files = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name));

const PRIVATE = [
  [/[\w.+-]+@[\w-]+\.[a-z]{2,}/i, 'an email address'],
  [/\b\d{1,2}(:\d{2})?\s?[ap]\.?m\b\.?/i, 'a time of day'],
  [/\b[A-Z][a-z]+(?: [A-Z][a-z]+)?, (PA|NJ|DE|NY|MD)\b/, 'a town and state'],
  [/\b\d+ [A-Z][a-z]+ (St|Street|Ave|Avenue|Rd|Road|Ln|Lane|Dr|Drive|Ct|Court|Blvd|Way)\b/, 'a street address'],
  [/\b[A-Z][a-z]+[’']s (house|home|place|apartment|backyard)\b/, 'someone’s home'],
  [/docs\.google\.com|drive\.google\.com/, 'a link to a private Google file'],
];
const scan = (where, text) => {
  for (const [pattern, what] of PRIVATE) {
    const hit = text.match(pattern);
    if (hit) say(where, `contains ${what} ("${hit[0]}")`);
  }
};

if (!process.argv.includes('--built')) {
  for (const file of [...files('src/data'), ...files('src/content')]) scan(file, readFileSync(file, 'utf8'));

  // Only these fields may be stored from the sheets
  const allowed = {
    'src/data/pies.json': ['id', 'meetup', 'baker', 'pie', 'homemadeCrust', 'glutenFree'],
    'src/data/meetups.json': ['number', 'date'],
  };
  for (const [file, keys] of Object.entries(allowed)) {
    for (const row of json(file)) for (const key of Object.keys(row)) if (!keys.includes(key)) say(file, `has a field that is not allowed: ${key}`);
  }

  const pies = json('src/data/pies.json');
  const results = json('src/data/results.json');
  const text = json('src/content/pies.json');
  const bakers = json('src/content/bakers.json');
  const meetupText = json('src/content/meetups.json');
  const ids = new Set(pies.map((p) => p.id));
  if (ids.size !== pies.length) say('src/data/pies.json', 'has two pies with the same id');
  // Ballots hold pies and nothing else, and everything has to add up
  for (const [n, vote] of Object.entries(json('src/data/rounds.json'))) {
    const where = `src/data/rounds.json, meetup ${n}`;
    const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
    for (const key of Object.keys(vote)) if (!['votes', 'support', 'rounds', 'ballots'].includes(key)) say(where, `has a field that is not allowed: ${key}`);
    for (const id of Object.keys(vote.support)) if (!ids.has(id)) say(where, `has an unknown pie: ${id}`);
    if (vote.ballots.length !== vote.votes) say(where, 'does not have one ballot for each vote');
    for (const b of vote.ballots) if (!b.length || b.length > 3 || new Set(b).size !== b.length || b.some((id) => !vote.support[id])) say(where, `has a ballot that is not one to three different pies: ${b}`);
    for (const [id, s] of Object.entries(vote.support)) if (s.some((k, c) => k !== vote.ballots.filter((b) => b[c] === id).length)) say(where, `the ballots do not match the support for ${id}`);
    if (JSON.stringify(vote.ballots.map(String)) !== JSON.stringify(vote.ballots.map(String).sort())) say(where, 'the ballots are not sorted, so their order could show whose is whose');
    if (sum(vote.rounds[0].counts) !== vote.votes) say(where, 'round 1 does not add up to the number of votes');
    vote.rounds.slice(0, -1).forEach((round, i) => {
      const next = { ...round.counts };
      for (const id of round.out) delete next[id];
      for (const m of round.moves) if (m.to) next[m.to] = (next[m.to] ?? 0) + m.votes;
      const after = vote.rounds[i + 1].counts;
      if (sum(next) !== sum(after) || Object.keys(next).some((id) => next[id] !== after[id])) say(where, `round ${i + 2} does not follow from round ${i + 1}`);
    });
    const [first, second = 0] = Object.values(vote.rounds.at(-1).counts).sort((a, b) => b - a);
    if (first * 2 <= sum(vote.rounds.at(-1).counts) || first === second) say(where, 'the last round has no winner');
    const top = Object.entries(vote.rounds.at(-1).counts).find(([, v]) => v === first)[0];
    if (results[top]?.place !== 1) say(where, 'the winner is not the one in results.json');
  }
  for (const id of Object.keys(results)) if (!ids.has(id)) say('src/data/results.json', `has a result for an unknown pie: ${id}`);
  for (const id of Object.keys(text)) if (!ids.has(id)) say('src/content/pies.json', `describes an unknown pie: ${id}`);
  for (const p of pies) if (!bakers.some((b) => b.name === p.baker)) say('src/content/bakers.json', `is missing ${p.baker}`);

  for (const n of new Set(pies.map((p) => p.meetup))) {
    if (!meetupText.some((m) => m.number === n)) say('src/content/meetups.json', `is missing meetup ${n}`);
    const own = pies.filter((p) => p.meetup === n);
    const placed = own.filter((p) => results[p.id]);
    if (placed.length && placed.length !== own.length) say('src/data/results.json', `meetup ${n} has placings for ${placed.length} of ${own.length} pies`);
    if (placed.length && placed.filter((p) => results[p.id].place === 1).length < 1) say('src/data/results.json', `meetup ${n} has no winner`);
  }

  for (const file of files('src/assets/pies')) {
    if (extname(file) !== '.jpg') { say(file, 'should be a .jpg'); continue; }
    if (!ids.has(file.split(/[\\/]/).pop().replace('.jpg', ''))) say(file, 'does not match a pie id');
    const meta = await sharp(file).metadata();
    if (meta.exif || meta.xmp || meta.iptc) say(file, 'still has hidden camera data, which can include a location. Run: npm run clean-photos');
    if (meta.width !== meta.height) say(file, 'is not square');
  }

  const piDay = readFileSync('src/components/PiDay.astro', 'utf8');
  for (const [year, game] of Object.entries(json('src/content/pi-day.json'))) {
    if (!existsSync(`src/scripts/pi-day/${game}.js`) || !piDay.includes(`data-game="${game}"`)) say('src/content/pi-day.json', `${year} has an unknown game: ${game}`);
  }

  // Reminders, not problems
  const todo = pies.filter((p) => !text[p.id]?.description).map((p) => p.id);
  const photos = new Set(files('src/assets/pies').map((f) => f.split(/[\\/]/).pop().replace('.jpg', '')));
  const unlabeled = pies.filter((p) => !['hot', 'cold'].includes(text[p.id]?.served)).map((p) => p.id);
  if (unlabeled.length) console.log(`Needs "served": "hot" or "cold" in src/content/pies.json:\n  ${unlabeled.join('\n  ')}`);
  if (todo.length) console.log(`Needs a description in src/content/pies.json:\n  ${todo.join('\n  ')}`);
  console.log(`${pies.length} pies, ${photos.size} with photos.`);
} else {
  const pages = files('dist').filter((f) => f.endsWith('.html'));
  const have = new Set(files('dist').map((f) => '/' + f.replaceAll('\\', '/').replace(/^dist\//, '')));
  for (const file of pages) {
    const html = readFileSync(file, 'utf8');
    const text = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'");
    scan(file, text);
    if (/TODO|\[[A-Z][^\]]*\]/.test(text)) say(file, 'still has placeholder text');
    if (/undefined|NaN/.test(text)) say(file, 'has a missing value');
    // Baker pages celebrate: medals only, no lower placings and no zeros
    if (/dist[\\/]bakers/.test(file)) {
      const low = text.match(/\b(?:[4-9]|\d\d)(?:th|st|nd|rd)\b(?: place)?|Tied for/);
      if (low) say(file, `shows a placing below third ("${low[0]}")`);
      if (/\s0 (?:pies|sweet|savory|homemade|gluten|first)/.test(text)) say(file, 'shows a zero');
    }
    for (const [, link] of html.matchAll(/(?:href|src)="(\/guys-and-pies\/[^"#?]*)/g)) {
      const path = link.replace('/guys-and-pies', '');
      if (!have.has(path.endsWith('/') ? path + 'index.html' : path)) say(file, `links to a missing page or file: ${link}`);
    }
  }
  console.log(`${pages.length} finished pages checked.`);
}

if (problems.length) {
  console.error(`\n${problems.length} problem${problems.length === 1 ? '' : 's'}:\n` + problems.map((p) => '  ' + p).join('\n'));
  process.exit(1);
}
