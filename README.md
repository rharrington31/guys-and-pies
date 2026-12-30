# Guys & Pies

The website for Guys & Pies: the pies, the people who bake them and the meetups where they are eaten. Getting crusty since 2024.

It is built with [Astro](https://astro.build) and hosted on GitHub Pages at https://rharrington31.github.io/guys-and-pies/.

## See it on your computer

You need [Node](https://nodejs.org) 22.23.4 or newer.

```
npm install
npm run dev
```

Then open http://localhost:4321/guys-and-pies/.

## After each meetup

1. Update the Google Sheet as usual.
2. Run `Rscript scripts/refresh_data.R`. It copies the new pies, works out the placings from the voting record and lists what the new pies still need. The first run needs `PIE_DB_ID` and `PIE_VOTES_ID` set, as described at the top of the script.
3. Add descriptions, photos and recipes (below).
4. Run `npm run build`, which also runs the checks, then push to `main`. The site updates itself.

## Where things are

| What | Where |
| --- | --- |
| Pies and meetup dates, copied from the sheet | `src/data/pies.json`, `src/data/meetups.json` |
| Placings and first-choice votes, worked out from the ballots | `src/data/results.json` |
| Ranked-choice rounds and ballots, sorted and without names | `src/data/rounds.json` |
| Pie descriptions, stories, ingredients, shape and whether it is served hot or cold | `src/content/pies.json` |
| Baker highlights, baking styles and card stats | `src/content/bakers.json` |
| Meetup names and themes | `src/content/meetups.json` |
| Pie Laws | `src/content/pie-laws.json` |
| Which Pi Day game runs each year | `src/content/pi-day.json` |
| Recipes, one file each | `src/content/recipes/` |
| Pie photos, named by pie id | `src/assets/pies/` |

**Placings:** ranked-choice placings go by the round a pie lasted to, then its first choices in that round, then its total support, and pies equal on all three tie. Every pie tied for the fewest first choices goes out together, as the voting record's README says. Meetups 2 and 3 used single votes, and those placings and vote counts are kept by hand; their pages deal the votes out from one pie (`VoteServed.astro`). `"tied": true` shows "Tied for 5th". `"pair": true` shows "7th as a pair", for two pies judged together.

**Stories:** every pie has its own page. Add `"story": "..."` to a pie in `src/content/pies.json` for a line or two about where it came from. A pie without one still gets a page.

**Support:** each pie page shows the votes that pie got, worked out from the same ballots by `supportFor` in `src/lib/votes.js`. Meetups 2 and 3 show single votes, and a meetup with no vote shows nothing.

**Photos:** save the photo as `src/assets/pies/<pie id>.jpg`, cropped around the pie, then run `npm run clean-photos`. That makes it square and removes hidden camera data. A pie without a photo shows a drawn one.

**Recipes:** copy `src/content/recipes/sweet-mexican-corn.md`, set `pie` to the pie's id and fill it in. With `draft: true` it appears only in `npm run dev`. Remove that line when the recipe is finished, and it appears on the pie's page.

**Featured pies:** each baker card shows the baker's best-placing pie, and the newest one when several tie. It updates by itself.

**Baker quotes:** add `"quote": "..."` to a baker in `src/content/bakers.json` and it appears on their page.

## More like this

Each pie page ends with a row of up to 12 similar pies: sweet with sweet, savory with savory, sharing at least one `madeWith` tag in `src/content/pies.json`. The same baker's pies come first, then everyone else's, each with the most shared tags first. Ties are mixed up. The code is `similarTo` in `src/lib/site.js`.

## Voting

`/voting/` counts a ranked-choice vote and plays it back on a big screen. It isn't in the menu. Type ballots in one at a time, or paste them from the voting record, then start the race. "Export for the sheet" gives the ballots, and the rounds once the race is over, laid out like a tab of the voting record. Nothing is sent anywhere: ballots are kept only in the browser they were typed into.

It follows the voting record's README. When total support can't break a tie, a coin flip (or a random draw for three or more) picks which pie goes out. `scripts/refresh_data.R` has no draw, so after a meetup decided that way its placings need doing by hand.

Pies are drawn from their names, since there are no photos on the day. The words it knows are in `WORDS` in `src/scripts/voting.js`. Reading and counting ballots is in `src/lib/ranked.js`.

## The hidden game

Pie Stack opens on the home page when someone types `getting crusty`, or taps the seal in the footer five times quickly. It uses every pie that has a photo, so new pies join by themselves. The code is in `src/components/PieStack.astro` and `src/scripts/pie-stack.js`. Best scores are kept in each player's own browser.

## The lost page

Any address that doesn't exist shows an empty plate (`src/pages/404.astro`). "Ask for another slice" starts Last Slice, a game of defending the last slice of a World's Best Pie from other people's hands. Filling the plate with six slices brings the next pie. New winners join by themselves.

Smacks fill a meter that pays out coasters (collected, then used once whenever the player likes) and spoon upgrades (kept for the rest of the game) by turns. Each one belongs to a meetup and shows its theme. A new meetup has none until you add one to `POWERS` or `UPGRADES` in `src/scripts/last-slice.js`, with a small picture in `icon`. The rest of the code is in `src/components/LastSlice.astro`.

## Pi Day

On March 14, by the visitor's own clock, a game takes the winning pie's place at the top of the home page. `src/content/pi-day.json` says which game runs in which year, one a year:

- 2027: Recite pi
- 2028: Draw a crust

To see one early, add the year to the address, such as `?pi-day=2028`. A year with no game of its own brings back the latest one.

To add a game, give it a section in `src/components/PiDay.astro` with a `data-game` name, put its code in `src/scripts/pi-day/<name>.js` with a `start` function, and add its year to `src/content/pi-day.json`.

## Hot and cold pies

Rest the mouse on a pie for two seconds. A pie served hot starts to steam, and a pie served cold shivers and lets out a puff of cold air. Each pie has `"served": "hot"` or `"cold"` in `src/content/pies.json`, and a pie without a label stays still. Both effects stay off on touch screens and for anyone whose device asks for reduced motion. The code, including the wait, is in `src/scripts/served.js`.

## Rules for what goes in

This repo is public, including its history.

- Never add a meetup's location, host or start time.
- Never add emails, home addresses or family details.
- Baker cards and pages are a celebration: medals, wins and strengths, never averages, zeros or placings below third. Full placings belong on meetup pages and each pie's own page.

`npm run check` looks for the common mistakes and stops the build when it finds one. It cannot catch everything, so read what you add.
