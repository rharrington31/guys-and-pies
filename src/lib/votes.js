// Turns the ballots and round totals in src/data/rounds.json into what the meetup page draws and says.
import rounds from '../data/rounds.json';

const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const votes = (n) => (n === 1 ? '1 vote' : `${n} votes`);

export function votesFor(meetup) {
  const vote = rounds[meetup.number];
  if (!vote) return null; // no ranked choice at this one
  const pie = (id) => meetup.pies.find((p) => p.id === id);
  const names = (ids) => list(ids.map((id) => pie(id).name));
  const last = vote.rounds.length - 1;
  const first = (p) => vote.support[p.id][0];
  const total = (p) => vote.support[p.id].reduce((a, b) => a + b);

  // Every vote, the pie it counts for in each round, and which of that voter's choices the pie was
  const outBefore = (id, i) => vote.rounds.slice(0, i).some((r) => r.out.includes(id));
  const ballots = Object.keys(vote.rounds[0].counts).flatMap((id) => vote.ballots.filter((b) => b[0] === id));
  const tracks = ballots.map((b) => vote.rounds.map((_, i) => {
    const at = b.findIndex((id) => !outBefore(id, i));
    return at < 0 ? null : [b[at], at + 1];
  }));
  const live = vote.rounds.map((r) => Object.values(r.counts).reduce((a, b) => a + b));

  const say = vote.rounds.map((r, i) => {
    if (i === last) {
      const n = r.counts[meetup.winner.id];
      return `${meetup.winner.name} has ${n} of the ${live[i]} votes ${live[i] < vote.votes ? 'still counting' : 'cast'}. That’s more than half, and World’s Best Pie.`;
    }
    const none = r.out.filter((id) => !r.counts[id]);
    if (none.length === r.out.length) return `Nobody has more than half. ${names(none)} ${none.length > 1 ? 'weren’t' : 'wasn’t'} anyone’s first choice and ${none.length > 1 ? 'go' : 'goes'} out.`;
    const parts = r.moves.reduce((m, { from, to, votes: n }) => m.set(`${from}|${to ?? ''}`, (m.get(`${from}|${to ?? ''}`) ?? 0) + n), new Map());
    const where = r.out.filter((id) => r.counts[id]).map((id) => {
      const went = [...parts].filter(([k]) => k.startsWith(id + '|')).map(([k, n]) => {
        const to = k.split('|')[1];
        return to ? `${n} to ${pie(to).name}` : `${n} had no picks left`;
      });
      const n = r.counts[id];
      if (went.length > 1) return `The ${votes(n)} for ${pie(id).name}: ${list(went)}.`;
      const to = r.moves.find((m) => m.from === id).to;
      return `The ${votes(n)} for ${pie(id).name} ${to ? `${n > 1 ? 'go' : 'goes'} to ${pie(to).name}` : `had no picks left`}.`;
    });
    const fewer = live[i + 1] < live[i] ? ` That leaves ${live[i + 1]} votes counting.` : '';
    return `Nobody is past half. ${names(r.out)} ${r.out.length > 1 ? 'go' : 'goes'} out. ${where.join(' ')}${fewer}`;
  });

  // The pie server only moves when ballots run out of picks, so say why from the round where that happens
  const why = vote.rounds.map((_, i) => {
    const n = live[Math.min(i + 1, last)];
    const done = vote.votes - n;
    if (!done) return '';
    const ran = live[i] === n
      ? `${done === 1 ? 'One ballot has' : `${done} ballots have`} no picks left, so ${n} of the ${vote.votes} votes still count.`
      : `After this round ${done === 1 ? 'one ballot has' : `${done} ballots have`} no picks left, so only ${n} of the ${vote.votes} votes count from then on.`;
    return `The pie server marks half of the votes still counting. ${ran} Half of ${n} is ${n / 2}, so the pie server moves from ${vote.votes / 2} slices to ${n / 2}, and a pie needs ${Math.floor(n / 2) + 1} to win.`;
  });

  const order = [...meetup.pies].sort((a, b) => first(b) - first(a) || a.place - b.place);
  return { cast: vote.votes, live, say, why, tracks, ballots, support: vote.support, plates: order.filter(first), others: order.filter((p) => !first(p)).sort((a, b) => total(b) - total(a)), outs: vote.rounds.map((r) => r.out ?? []), winner: meetup.winner.id };
}
