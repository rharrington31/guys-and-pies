// Reads ballots and counts a ranked-choice vote, for the voting page (src/scripts/voting.js).
export const norm=(s)=>s.toLowerCase().replace(/[^a-z0-9]/g,'');

/* ---------- 1. Reading ballots ---------- */
// Splits pasted cells or a CSV into rows, minding quotes
function cells(text){
  const tab=text.includes('\t')?'\t':',',rows=[[]];let cell='',quoted=false;
  const end=()=>{rows.at(-1).push(cell.trim());cell=''};
  for(let i=0;i<text.length;i++){const c=text[i];
    if(quoted){if(c!=='"')cell+=c;else if(text[i+1]==='"'){cell+='"';i++}else quoted=false}
    else if(c==='"'&&!cell.trim())quoted=true;
    else if(c===tab)end();else if(c==='\n'){end();rows.push([])}else if(c!=='\r'&&c!=='\ufeff')cell+=c}
  end();return rows}
// Takes the voting sheet's layout (a column per pie, holding 1, 2 or 3)
// or a list layout (a column per choice, holding the pie's name)
export function read(text){
  let rows=cells(text);const stop=rows.findIndex(r=>/^ranked-choice/i.test(r[0]));if(stop>=0)rows=rows.slice(0,stop);
  rows=rows.filter(r=>r.some(Boolean));if(!rows.length)return{pies:[],ballots:[],bad:[]};
  const [head,...body]=rows,bad=[],rank=(s)=>+(/^([1-9])(st|nd|rd|th|\.0)?$/i.exec(s??'')?.[1]??0);
  const label=/^(vote|voter|ballot|name|email|e-mail|timestamp|time|date|id|no\.?|#)\b|^#$/i,choice=/\b(1st|2nd|3rd|first|second|third|choice|rank|pick)\b/i;
  const col=(c)=>body.map(r=>r[c]).filter(Boolean),pies=[],ballots=[];
  const picks=head.map((h,c)=>c).filter(c=>choice.test(head[c])&&col(c).some(v=>!rank(v)));
  const add=(name)=>{let i=pies.findIndex(p=>norm(p)===norm(name));if(i<0)i=pies.push(name)-1;return i};
  if(picks.length){
    if(picks.length>3)bad.push('There are more than three choice columns. The club ranks up to three pies.');
    body.forEach((r,n)=>{const got=picks.map(c=>r[c]||'');if(!got.some(Boolean))return;
      const b=got.filter(Boolean).map(add);
      if(got.findLastIndex(Boolean)+1>b.length)bad.push(`Ballot ${n+1} skips a choice.`);
      else if(new Set(b).size<b.length)bad.push(`Ballot ${n+1} ranks the same pie twice.`);
      ballots.push(b)})
  }else{
    const cols=head.map((h,c)=>c).filter(c=>head[c]&&!label.test(head[c])&&!/^pie #?\d+$/i.test(head[c])&&(!col(c).length||col(c).some(rank)));
    if(!cols.length||(!body.length&&cols.length<2))return{pies,ballots,bad:['No ballots found. The first row should hold the pie names, with a row of 1, 2 and 3 for each ballot below it.']};
    cols.forEach(c=>{if(pies.some(p=>norm(p)===norm(head[c])))bad.push(`${head[c]} has two columns.`);pies.push(head[c])});
    body.forEach((r,n)=>{const got=cols.map((c,i)=>({i,s:r[c]||'',k:rank(r[c])})).filter(x=>x.s);if(!got.length)return;
      const odd=got.find(x=>!x.k||x.k>3),ks=got.map(x=>x.k).sort();
      if(odd)bad.push(`Ballot ${n+1} has “${odd.s}” for ${pies[odd.i]}. It should be 1, 2 or 3.`);
      else if(new Set(ks).size<ks.length)bad.push(`Ballot ${n+1} gives two pies the same rank.`);
      else if(ks.at(-1)!==ks.length)bad.push(`Ballot ${n+1} skips a rank.`);
      ballots.push(got.sort((a,b)=>a.k-b.k).map(x=>x.i))})}
  return{pies,ballots,bad}}

/* ---------- 2. Counting, by the rule in the voting sheet's README ---------- */
// A pie wins with more than half of the ballots still counting. Otherwise every pie tied for the fewest goes out,
// unless that would leave one pie or none: then the lowest total support goes out, and if that ties too, a draw decides.
// draws holds the draws made so far; a round with an undecided draw ends the count with `tie` set.
export function count(n,ballots,draws=[]){
  const support=Array.from({length:n},(_,i)=>ballots.filter(b=>b.includes(i)).length);
  let active=support.map((_,i)=>i),used=0;const rounds=[];
  for(;;){
    const at=ballots.map(b=>b.find(i=>active.includes(i))??null),counts=support.map((_,i)=>at.filter(x=>x===i).length),live=at.filter(x=>x!==null).length;
    const r={active,at,counts,live,out:[]};rounds.push(r);
    const top=active.find(i=>counts[i]*2>live)??(active.length===1?active[0]:undefined);
    if(top!==undefined){r.winner=top;return{rounds,support,winner:top}}
    const low=Math.min(...active.map(i=>counts[i]));let out=active.filter(i=>counts[i]===low);
    if(active.length-out.length<2){
      const least=Math.min(...out.map(i=>support[i]));r.bySupport=out.length>1;out=out.filter(i=>support[i]===least);
      if(out.length>1&&active.length-out.length<2){r.tie=out;if(draws[used]===undefined)return{rounds,support};out=[draws[used++]]}}
    r.out=out;active=active.filter(i=>!out.includes(i))}}
// The rows the voting sheet keeps under its ballots
export function sheet(names,ballots,res){
  const rows=[['Voting Round','Pie','Round Status','Percent','First','Second','Third','Support']];
  res.rounds.forEach((r,s)=>{const last=r.winner!==undefined;
    r.active.map(i=>{const later=(k)=>ballots.filter((b,v)=>b[k]===i&&r.at[v]!==i).length;return{i,f:r.counts[i],two:later(1),three:later(2)}})
     .sort((a,b)=>(b.i===r.winner)-(a.i===r.winner)||b.f-a.f||res.support[b.i]-res.support[a.i]||names[a.i].localeCompare(names[b.i]))
     .forEach(x=>rows.push([s+1,names[x.i],x.i===r.winner?'Winner':last||r.out.includes(x.i)?'Eliminated':'Contesting',(r.live?x.f/r.live*100:0).toFixed(2)+'%',x.f,x.two,x.three,res.support[x.i]]))});
  return rows}
export function placings(names,res){
  const row=names.map((name,i)=>{const s=res.rounds.findLastIndex(r=>r.active.includes(i));return{i,name,s,key:[i===res.winner?1:0,s,res.rounds[s].counts[i],res.support[i]]}});
  const cmp=(a,b)=>{for(let k=0;k<4;k++)if(a.key[k]!==b.key[k])return b.key[k]-a.key[k];return 0};
  row.sort((a,b)=>cmp(a,b)||a.name.localeCompare(b.name));row.forEach((r,k)=>r.place=k&&!cmp(row[k-1],r)?row[k-1].place:k+1);return row}
