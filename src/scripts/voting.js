// The voting page: type in or paste ballots, then play the vote back round by round.
import{read,count,sheet,placings,norm}from'../lib/ranked.js';
const $=(id)=>document.getElementById(id);
const ART=JSON.parse($('data').textContent),PAST=ART.past;
const list=(a)=>a.length<2?a.join(''):`${a.slice(0,-1).join(', ')} and ${a.at(-1)}`;
const many=(n,w)=>`${n} ${w}${n===1?'':'s'}`;

/* ---------- 1. Drawn pies, for when there are no photos ---------- */
const CRUST='#d99a48',LIGHT='#eab868',EDGE='#a9682a';
const TOPS={lattice:'Lattice',crust:'Cut-out crust',fruit:'Fruit',cream:'Whipped cream',crumble:'Crumble',swirl:'Swirl'};
const FILL={'#a81e33':'Cherry','#d8365f':'Raspberry','#e9763a':'Peach','#f1a52b':'Mango','#f5d640':'Lemon','#b5d35a':'Lime','#4f7f3a':'Greens','#3f4c94':'Blueberry','#7d50a8':'Ube','#4a281c':'Chocolate','#8f5426':'Pecan','#c9822f':'Apple','#efc665':'Cheese','#d9b9a0':'Onion','#c4391f':'Tomato','#6a3a2c':'Beef'};
// words in a pie's name, with the filling and top they suggest
const WORDS=[[/beef|wellington|meat|steak|burger/,'#6a3a2c','crust'],[/chicken|pot\b|turkey/,'#efc665','crust'],[/raspberr|strawberr|cranberr/,'#d8365f','fruit'],[/blueberr|blackberr|plum|fig\b|grape/,'#3f4c94','fruit'],[/cherr|rhubarb|berry/,'#a81e33','lattice'],
 [/choc|brownie|cocoa|oreo|mocha|s.?mores/,'#4a281c','cream'],[/pecan|walnut|hazelnut|almond|nut\b/,'#8f5426','crumble'],[/ginger|molasses|shoofly|spice/,'#8f5426','cream'],[/lime|pistachio|avocado/,'#b5d35a','cream'],[/lemon|yuzu|banana|banoffee/,'#f5d640','cream'],[/peach|apricot|carrot|salmon/,'#e9763a','lattice'],
 [/mango|orange|tangelo|papaya|sweet potato|pumpkin|sun\b/,'#f1a52b','swirl'],[/spinach|pesto|leek|kale|herb|rosemary|broccoli/,'#4f7f3a','crumble'],[/ube|taro|lavender/,'#7d50a8','swirl'],[/apple|pear|honey|caramel/,'#c9822f','lattice'],[/tomato|pepper|pizza|charcuterie|chorizo|stew/,'#c4391f','fruit'],
 [/cheese|corn|custard|quiche|egg|quindim/,'#efc665','swirl'],[/onion|shallot|mushroom|potato|ricotta|coconut|cream/,'#d9b9a0','swirl']];
function suggest(name,used){
  const hits=WORDS.map(([w,c,t])=>({at:name.toLowerCase().search(w),c,t})).filter(h=>h.at>=0).sort((a,b)=>a.at-b.at),taken=(c,t)=>used.some(u=>u.c===c&&(!t||u.t===t));
  const kinds=Object.keys(TOPS),c=hits[0]?.c??Object.keys(FILL).find(c=>!taken(c))??Object.keys(FILL)[used.length%16];
  let t=hits[0]?.t??kinds[used.length%6];if(taken(c,t))t=kinds.find(k=>!taken(c,k))??t;
  return{c,t,c2:hits.find(h=>h.c!==c)?.c??null}}
const arts=new Map();
function art({c,t,c2}){
  const key=c+t+c2;if(arts.has(key))return arts.get(key);
  const cv=document.createElement('canvas');cv.width=cv.height=420;const x=cv.getContext('2d');x.scale(2.1,2.1);x.translate(100,100);
  const dot=(px,py,r,f)=>{x.fillStyle=f;x.beginPath();x.arc(px,py,r,0,7);x.fill()},tint=(k)=>{x.fillStyle=k<0?`rgba(30,12,5,${-k})`:`rgba(255,250,235,${k})`};
  const each=(n,r,f)=>{for(let i=0;i<n;i++){const a=i*Math.PI*2/n;f(r*Math.cos(a),r*Math.sin(a),a,i)}},spread=(n,r,f)=>{for(let i=0;i<n;i++){const a=i*2.39996,d=r*Math.sqrt((i+.5)/n);f(d*Math.cos(a),d*Math.sin(a),i,a)}};
  dot(0,0,100,EDGE);each(30,90,(a,b)=>dot(a,b,10.5,EDGE));each(30,90,(a,b)=>dot(a,b,8.8,LIGHT));dot(0,0,84,CRUST);dot(0,0,79,EDGE);
  x.save();x.beginPath();x.arc(0,0,76,0,7);x.clip();dot(0,0,76,c);
  if(t==='lattice'){for(const turn of[.6,.6+Math.PI/2]){x.save();x.rotate(turn);for(let i=-2;i<=2;i++){x.fillStyle=EDGE;x.fillRect(i*32-9,-80,18,160);x.fillStyle=LIGHT;x.fillRect(i*32-7,-80,14,160)}x.restore()}}
  if(t==='crust'){dot(0,0,72,LIGHT);x.fillStyle=c;each(8,0,(a,b,q)=>{x.save();x.rotate(q);x.beginPath();x.moveTo(16,0);x.quadraticCurveTo(44,-22,64,0);x.quadraticCurveTo(44,22,16,0);x.fill();x.strokeStyle=EDGE;x.lineWidth=2;x.stroke();x.restore()});dot(0,0,9,c)}
  if(t==='fruit')spread(44,70,(a,b,i)=>{dot(a,b,11.5,'rgba(30,12,5,.4)');dot(a,b,10.5,c2&&i%3===0?c2:c);dot(a-3,b-3.5,3,'rgba(255,250,235,.55)')});
  if(t==='cream'){if(c2)spread(30,60,(a,b)=>dot(a,b,2.6,c2));const puff=(a,b,k)=>{dot(a,b+2,15*k,'rgba(30,12,5,.28)');each(6,8*k,(p,q)=>dot(a+p,b+q,7.5*k,'#fffaf0'));dot(a,b,6*k,'#eadfc9');dot(a-1,b-2,3.5*k,'#fffdf8')};each(9,56,(a,b)=>puff(a,b,1));puff(0,0,1.25)}
  if(t==='crumble')spread(120,74,(a,b,i,q)=>{x.save();x.translate(a,b);x.rotate(q*3);x.fillStyle=[LIGHT,CRUST,c,c2??EDGE,LIGHT][i%5];const w=7+i*7%6;x.fillRect(-w/2,-w/2.6,w,w/1.3);x.restore()});
  if(t==='swirl'){x.strokeStyle=c2??'rgba(255,250,235,.6)';x.lineWidth=9;x.lineCap='round';x.beginPath();for(let a=0;a<27;a+=.1)x.lineTo(a*2.7*Math.cos(a),a*2.7*Math.sin(a));x.stroke();x.strokeStyle='rgba(30,12,5,.22)';x.lineWidth=2;x.stroke()}
  tint(.1);x.beginPath();x.ellipse(-22,-30,44,30,-.6,0,7);x.fill();x.restore();
  const url=cv.toDataURL('image/png');arts.set(key,url);return url}

/* ---------- 2. Entering ballots ---------- */
const KEY='guys-and-pies-voting';
let S={title:'',pies:[],ballots:[],pick:[],editing:null,sample:null,real:false},past=[],raced=null,changing=0;
const icon=(d)=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`,PEN=icon('M4 20l1-5L16 4l4 4L9 19zM13.5 6.5l4 4'),BIN=icon('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13');
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const nameOf=(i)=>S.pies[i].name,photo=(name)=>{const p=S.pies.find(q=>q.name===name);return p.photo??(S.real&&p.site||art(p.look))};
const mixed=(a)=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}; // the race never shows the order they were typed in
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));return true}catch{return false}};
const note=(t,no)=>{$('msg').textContent=t??'';$('msg').className=no?'no':''};
// Every lasting change goes through here, so it can be undone and is saved
function change(f){past.push(JSON.stringify(S));past=past.slice(-40);f();raced=null;$('kept').textContent=keep()?'Saved in this browser as you go, so you can export them later.':'This browser won’t save them, so export before you close the page.';draw()}
$('undo').onclick=()=>{if(past.length){S=JSON.parse(past.pop());raced=null;keep();draw();note('Undone.')}};
const addPie=(name)=>S.pies.push({name,look:suggest(name,S.pies.map(p=>p.look))});
function fill(v,title,sampled){S={title,pies:[],ballots:v.ballots,pick:[],editing:null,sample:sampled??null,real:false};v.pies.forEach(addPie)}
function sample(s){change(()=>{fill(s,s.title,s.title);s.photos?.forEach((u,i)=>{if(u)S.pies[i].site=u})});note()}

function found(){const q=norm($('find').value);if(!q)return null;const score=(n)=>norm(n).startsWith(q)?0:n.split(/\s+/).some(w=>norm(w).startsWith(q))?1:norm(n).includes(q)?2:9;
  return S.pies.map((p,i)=>({i,k:score(p.name)})).filter(x=>x.k<9&&!S.pick.includes(x.i)).sort((a,b)=>a.k-b.k||a.i-b.i).map(x=>x.i)}
function draw(){
  const n=S.ballots.length,has=S.pies.length>0,hits=found();
  $('title').value=S.title;$('sum').textContent=has?`${many(n,'ballot')}, ${many(S.pies.length,'pie')}`:'';$('start').disabled=!n;
  $('example').hidden=!S.sample;$('which').textContent=S.sample?`You’re looking at an example: ${S.sample}.`:'';
  $('entry').hidden=!has;$('empty').hidden=has;$('which2').textContent=S.editing===null?`Ballot ${n+1}`:`Changing ballot ${S.editing+1}`;$('save').textContent=S.editing===null?'Save ballot':'Save change';$('save').disabled=!S.pick.length;
  $('slots').replaceChildren(...['1st','2nd','3rd'].map((t,k)=>{const li=make('li',S.pick[k]!==undefined?'has':'');li.append(make('b','',t),make('span','',S.pick[k]!==undefined?nameOf(S.pick[k]):''));return li}));
  $('pies').replaceChildren(...S.pies.map((p,i)=>{const at=S.pick.indexOf(i),li=make('li',hits?(hits[0]===i?'hit':hits.includes(i)||at>=0?'':'dim'):''),b=make('button','tile'),d=make('span','dish'),e=make('button','icon');b.type=e.type='button';
    for(const src of[ART.plate,photo(p.name)]){const im=make('img');im.src=src;im.alt='';d.append(im)}if(at>=0)d.append(make('i','',at+1));b.append(d,p.name);b.setAttribute('aria-pressed',at>=0);b.onclick=()=>tap(i);
    e.innerHTML=PEN;e.setAttribute('aria-label',`Change ${p.name}`);e.title='Change this pie';e.onclick=()=>edit(i);li.append(b,e);return li}));
  $('list').replaceChildren(...S.ballots.map((b,k)=>{const li=make('li',S.editing===k?'on':''),e=make('button','icon'),x=make('button','icon');e.type=x.type='button';e.innerHTML=PEN;x.innerHTML=BIN;e.setAttribute('aria-label',`Change ballot ${k+1}`);x.setAttribute('aria-label',`Delete ballot ${k+1}`);
    e.onclick=()=>{S.editing=k;S.pick=[...b];keep();draw();note('Tap a pie to take it off or put it on.');$('find').focus()};
    x.onclick=()=>{change(()=>{S.ballots.splice(k,1);if(S.editing!==null){S.editing=null;S.pick=[]}});note(`Ballot ${k+1} deleted. Undo brings it back.`)};
    li.append(make('b','',k+1),make('span','',b.map(nameOf).join(', ')),e,x);return li}));
  $('list').hidden=!n;$('none').hidden=!!n;$('export').disabled=!n;$('undo').disabled=!past.length;
  $('real').hidden=!(S.sample&&S.pies.some(p=>p.site));$('real').setAttribute('aria-pressed',S.real);$('real').textContent=S.real?'Use drawn pies':'Use the site’s photos'}
const redraw=()=>{const on=document.activeElement?.closest?.('.tile'),k=on&&[...$('pies').querySelectorAll('.tile')].indexOf(on);draw();if(on)$('pies').querySelectorAll('.tile')[k]?.focus()};
function tap(i){const at=S.pick.indexOf(i);if(at>=0)S.pick.splice(at,1);else if(S.pick.length===3)return note('That’s three pies already. Tap one to take it off.',true);else S.pick.push(i);
  $('find').value='';keep();redraw();note(S.pick.length===3?'That’s all three. Press Enter or save it.':'')}
function save(){if(!S.pick.length)return;const k=S.editing,done=k??S.ballots.length;change(()=>{if(k===null)S.ballots.push(S.pick);else S.ballots[k]=S.pick;S.pick=[];S.editing=null});
  note(`Ballot ${done+1} saved.`);$('list').children[done]?.scrollIntoView({block:'nearest'})}
$('save').onclick=()=>{save();if(matchMedia('(pointer:fine)').matches)$('find').focus()};
$('find').oninput=()=>draw();
$('find').onkeydown=(e)=>{if(e.key==='Enter'){e.preventDefault();const h=found();if(!h)save();else if(h.length)tap(h[0]);else note('No pie matches that.',true)}
  else if(e.key==='Backspace'&&!e.target.value&&S.pick.length){S.pick.pop();keep();draw();note()}
  else if(e.key==='Escape'){e.target.value='';draw()}};
$('title').oninput=()=>{S.title=$('title').value;keep()};
$('addform').onsubmit=(e)=>{e.preventDefault();const all=$('add').value.split(/[,;\n\t]/).map(t=>t.trim()).filter(Boolean),fresh=all.filter((t,k)=>!S.pies.some(p=>norm(p.name)===norm(t))&&all.findIndex(o=>norm(o)===norm(t))===k);
  if(!all.length)return;if(!fresh.length)return note(`${all[0]} is already on the table.`,true);change(()=>fresh.forEach(addPie));$('add').value='';$('add').focus();note(`${list(fresh)} ${fresh.length>1?'are':'is'} on the table.`)};
$('fresh').onclick=()=>{change(()=>fill({pies:[],ballots:[]},''));note('Add tonight’s pies below, one at a time or with commas between them.');$('add').focus()};
$('start').onclick=()=>{if(S.pick.length)return note(S.editing===null?`Ballot ${S.ballots.length+1} isn’t saved yet. Save it, or tap its pies to take them off.`:'Save the change to this ballot first.',true);race()};

// Photos are shrunk, so they can be saved with the ballots
async function shrink(file){const im=new Image();im.src=URL.createObjectURL(file);await im.decode();const c=document.createElement('canvas');c.width=c.height=420;const k=Math.min(im.width,im.height);c.getContext('2d').drawImage(im,(im.width-k)/2,(im.height-k)/2,k,k,0,0,420,420);URL.revokeObjectURL(im.src);return c.toDataURL('image/jpeg',.8)}
$('many').onchange=async(e)=>{const got=[],files=[...e.target.files];e.target.value='';let bad=0;for(const f of files){const n=norm(f.name.replace(/\.[^.]+$/,'')),hit=S.pies.filter(p=>n.includes(norm(p.name))||(n.length>3&&norm(p.name).includes(n))).sort((a,b)=>b.name.length-a.name.length)[0];if(hit)try{got.push([hit.name,await shrink(f)])}catch{bad++}else bad++}
  if(got.length)change(()=>got.forEach(([n,u])=>{S.pies.find(p=>p.name===n).photo=u}));note(`${many(got.length,'photo')} added.${bad?` ${bad} didn’t match a pie’s name. Use the pencil on a pie to add its photo.`:''}`,bad>0)};
$('real').onclick=()=>{S.real=!S.real;keep();draw()};

// Changing one pie
function edit(i){changing=i;const p=S.pies[i];$('name').value=p.name;$('lookmsg').textContent='';looks();$('look').showModal()}
function looks(){const p=S.pies[changing],press=(b,on,f)=>{b.type='button';b.setAttribute('aria-pressed',on);b.onclick=()=>{change(f);looks()};return b};
  $('tops').replaceChildren(...Object.keys(TOPS).map(t=>{const b=press(make('button'),p.look.t===t&&!p.photo,()=>{const q=S.pies[changing];q.look.t=t;delete q.photo;S.real=false}),im=make('img');im.src=art({...p.look,t});im.alt=TOPS[t];b.append(im);return b}));
  $('dots').replaceChildren(...Object.keys(FILL).map(c=>{const b=press(make('button'),p.look.c===c,()=>{const q=S.pies[changing];q.look.c=c;q.look.c2=null;delete q.photo;S.real=false});b.style.background=c;b.setAttribute('aria-label',FILL[c]);b.title=FILL[c];return b}));$('noshot').hidden=!p.photo}
$('name').onchange=()=>{const t=$('name').value.trim(),p=S.pies[changing];if(!t||t===p.name)return;if(S.pies.some((q,i)=>i!==changing&&norm(q.name)===norm(t))){$('lookmsg').textContent=`${t} is already on the table.`;return}change(()=>{S.pies[changing].name=t});$('lookmsg').textContent=''};
$('shot').onchange=async(e)=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const u=await shrink(f);change(()=>{S.pies[changing].photo=u});$('look').close()}catch{$('lookmsg').textContent='That picture couldn’t be opened.'}};
$('noshot').onclick=()=>{change(()=>{delete S.pies[changing].photo});looks()};
$('lookdone').onclick=()=>$('look').close();
$('remove').onclick=()=>{const i=changing,on=S.ballots.filter(b=>b.includes(i)).length;if(on){$('lookmsg').textContent=`It’s on ${many(on,'ballot')}, so it has to stay.`;return}
  change(()=>{const down=(b)=>b.filter(x=>x!==i).map(x=>x>i?x-1:x);S.pies.splice(i,1);S.ballots=S.ballots.map(down);S.pick=down(S.pick)});$('look').close()};

// Pasting or uploading
$('import').onclick=()=>{$('text').value='';$('bad').replaceChildren();$('paste').showModal()};
$('csv').onchange=async(e)=>{const f=e.target.files[0];e.target.value='';if(f){$('text').value=await f.text();use()}};
function use(){const v=read($('text').value);if(!v.pies.length&&!v.bad.length)v.bad.push('Nothing to read yet.');$('bad').replaceChildren(...v.bad.slice(0,6).map(t=>make('li','',t)));if(v.bad.length)return;
  change(()=>fill(v,S.sample?'':S.title));$('paste').close();note(`${many(v.ballots.length,'ballot')} and ${many(v.pies.length,'pie')} loaded.`)}
$('use').onclick=use;
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();

// Exporting, laid out like a tab of the voting sheet: pies in alphabetical order, then the rounds once the race is over
function grid(){const order=S.pies.map((_,i)=>i).sort((a,b)=>nameOf(a).localeCompare(nameOf(b)));
  const rows=[['Vote',...order.map(nameOf)],...S.ballots.map((b,k)=>[`Ballot #${k+1}`,...order.map(i=>b.includes(i)?b.indexOf(i)+1:'')])];
  if(raced)rows.push([],['RANKED-CHOICE VOTING RESULTS'],...sheet(raced.names,raced.ballots,raced.res));return rows}
function exporting(){$('about').textContent=raced?'The ballots and the round-by-round results, laid out like a tab of the voting sheet. Paste into cell A1 of a new tab.':'The ballots, laid out like a tab of the voting sheet. Paste into cell A1 of a new tab. Export again after the race to include the rounds.';
  $('outtext').value=grid().map(r=>r.join('\t')).join('\n');$('copied').textContent='';$('out').showModal();$('outtext').setSelectionRange(0,0);$('outtext').scrollTop=0}
$('export').onclick=exporting;
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('outtext').value);$('copied').textContent='Copied.'}catch{$('outtext').select();$('copied').textContent='The browser didn’t allow that. The text is selected, so copy it with the keyboard.'}};
$('down').onclick=()=>{const q=(v)=>/[",\n]/.test(v)?`"${String(v).replace(/"/g,'""')}"`:v,a=make('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff'+grid().map(r=>r.map(q).join(',')).join('\n')],{type:'text/csv'}));a.download=`${(S.title||'pie').toLowerCase().replace(/[^a-z0-9]+/g,'-')}-ballots.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};

const TIE={title:'A made-up tie',pies:['Cherry','Key Lime','Pecan'],ballots:[[0,1],[0,2],[0],[0,1,2],[1,0],[1,2],[1,0,2],[1]]};
for(const s of[...PAST,TIE]){const b=make('button','',s.title);b.type='button';b.onclick=()=>sample(s);$('samples').append(b)}

/* ---------- 3. The race ---------- */
const still=matchMedia('(prefers-reduced-motion: reduce)'),svg=$('svg');
const ease=t=>t<.5?2*t*t:1-(2-2*t)**2/2,mix=(a,b,t)=>a+(b-a)*t,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const el=(p,t,a={},x)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const k in a)e.setAttribute(k,a[k]);if(x!=null)e.textContent=x;p.append(e);return e};
const R=88; // the pie on a plate of radius 100
let names,ballots,draws,res,V,view=0,run=0,busy=false,fast=false,auto=false,W=0,H=0,L=null;

// Where every plate stands: pies in the race fill the table, the others line up along the bottom
function layout(v){
  const last=res.rounds.length,done=v===last&&res.winner!==undefined,on=v?res.rounds[v-1].active:names.map((_,i)=>i);
  const outs=[];for(const r of res.rounds.slice(0,Math.max(0,v-1)))outs.push(...r.out);
  const P=[],rail=outs.length?clamp(H*.19,64,150):0,h=H-rail;
  const fit=(ids,x0,w,cap)=>{let best=null;const n=ids.length;
    for(let c=1;c<=n;c++){const rows=Math.ceil(n/c),cw=w/c,ch=h/rows;let r=0,size=16;for(let k=0;k<4;k++){r=Math.min(cw*.41,(ch-size*2.5-6)/2.66,cap);size=clamp(r*.2,12,30)}if(!best||r>best.r+.5)best={r,size,c,rows,cw,ch}}
    const{r,size,c,rows,cw,ch}=best;
    ids.forEach((i,k)=>{const row=Math.floor(k/c),inrow=row===rows-1?n-row*c:c,tall=r*2.66+size*2.5+6;P[i]={x:x0+(k%c+.5+(c-inrow)/2)*cw,y:row*ch+(ch-tall)/2+r*1.1,r,size,w:cw*.96,under:r*1.56+size,main:true}})};
  if(done){const rest=on.filter(i=>i!==res.winner);
    if(!rest.length||W<620){fit([res.winner],0,W,H*.36);rest.forEach((i,k)=>{P[i]={x:W*(k+.5)/rest.length,y:h+40,r:1,size:12,w:10,under:0,hide:true}})}
    else{fit([res.winner],W*.2,W*.6,H*.4);const side=[rest.filter((_,k)=>!(k%2)),rest.filter((_,k)=>k%2)];side.forEach((ids,q)=>{if(ids.length)fit(ids,q?W*.02:W*.74,W*.24,H*.17)})}
    const p=P[res.winner];p.under=p.r*1.2+p.size;p.y=Math.min(p.y+p.r*.18,h-p.r*1.2-p.size*2)}
  else fit(on,0,W,H*.36);
  outs.forEach((i,k)=>{const cw=Math.min(W/outs.length,210),size=clamp(rail*.125,12,17),r=Math.min(cw*.4,(rail-(cw>84?size*2.5:0)-8)/2.1);P[i]={x:W/2+(k-(outs.length-1)/2)*cw,y:h+r+4,r,size,w:cw>84?cw*.94:0,under:r+size+4,main:false}});
  return P}

function scene(){
  svg.replaceChildren();svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  const n=ballots.length,a=360/n,rad=(d)=>(d-90)*Math.PI/180;
  const wedge=n===1?`M0 ${-R}A${R} ${R} 0 1 1 -.01 ${-R}Z`:`M0 0L0 ${-R}A${R} ${R} 0 ${a>180?1:0} 1 ${R*Math.cos(rad(a))} ${R*Math.sin(rad(a))}Z`;
  const defs=el(svg,'defs');el(el(defs,'clipPath',{id:'wedge'}),'path',{d:wedge});el(el(defs,'clipPath',{id:'whole'}),'circle',{r:R});
  const back=el(svg,'g'),mid=el(svg,'g'),top=el(svg,'g');
  const pies=names.map((name,i)=>{const g=el(back,'g'),rim=el(g,'image',{href:ART.plate,x:-100,y:-100,width:200,height:200}),best=el(g,'image',{href:ART.best,x:-118,y:-118,width:236,height:236,opacity:0});
    const pic=el(g,'image',{href:photo(name),x:-R,y:-R,width:2*R,height:2*R,preserveAspectRatio:'xMidYMid slice','clip-path':'url(#whole)'});
    const server=el(g,'g');el(server,'path',{d:'M0 -34Q15 -60 17 -86Q0 -94 -17 -86Q-15 -60 0 -34Z',fill:'#d5dae2',stroke:'#1c2742','stroke-width':2});el(server,'path',{d:'M0 -90V-112',stroke:'#d5dae2','stroke-width':6});el(server,'path',{d:'M0 -112V-143',stroke:'#d9a441','stroke-width':14,'stroke-linecap':'round'});
    const badge=el(top,'g');el(badge,'circle',{cx:74,cy:-74,r:25,fill:'#d9a441',stroke:'#1c2742','stroke-width':4});const num=el(badge,'text',{class:'n',x:74,y:-64,'text-anchor':'middle','font-size':30,style:'fill:#1c2742'});
    return{g,rim,best,pic,server,badge,num,label:el(top,'g')}});
  const kth={},slices=ballots.map((b,v)=>({v,from:b[0],k:(kth[b[0]]=(kth[b[0]]??-1)+1)}));
  slices.forEach(s=>{const g=el(mid,'g');el(el(g,'g',{'clip-path':'url(#wedge)'}),'image',{href:photo(names[s.from]),x:-R,y:-R,width:2*R,height:2*R,preserveAspectRatio:'xMidYMid slice',transform:`rotate(${-s.k*a})`});el(g,'path',{d:wedge,fill:'none',stroke:'#fffdf8','stroke-width':2.5,'stroke-linejoin':'round'});s.g=g});
  // where each slice sits on its plate: the ones that came first come first
  const at=(s,q)=>res.rounds[q].at[s.v],came=(s,q)=>{let k=q;while(k&&at(s,k-1)===at(s,q))k--;return k};
  const seats=(q)=>{const m=new Map();names.forEach((_,i)=>slices.filter(s=>at(s,q)===i).sort((x,y)=>came(x,q)-came(y,q)||x.v-y.v).forEach((s,k)=>m.set(s,k)));return m};
  const put=(g,x,y,turn,k)=>g.setAttribute('transform',`translate(${x} ${y}) rotate(${turn}) scale(${k})`);
  const plate=(i,p)=>{const o=pies[i],t=`translate(${p.x} ${p.y}) scale(${p.r/100})`;o.g.setAttribute('transform',t);o.badge.setAttribute('transform',t);o.label.setAttribute('transform',`translate(${p.x} ${p.y})`);o.now=p};
  const label=(i,p)=>{const g=pies[i].label;g.replaceChildren();if(!p.w)return;const fits=Math.max(6,Math.floor(p.w/(p.size*.57))),lines=[''];for(const w of names[i].split(' ')){if(lines.at(-1)&&`${lines.at(-1)} ${w}`.length>fits)lines.push('');lines[lines.length-1]=`${lines.at(-1)} ${w}`.trim()}
    const t=el(g,'text',{y:p.under,'text-anchor':'middle','font-size':p.size});lines.slice(0,3).forEach((l,k)=>el(t,'tspan',{x:0,dy:k?p.size*1.15:0},l))};
  const serve=(live)=>pies.forEach(o=>o.server.setAttribute('transform',`rotate(${180*live/n})`));
  const dress=(i,{gone,num,pic,win,hide})=>{const o=pies[i];o.g.setAttribute('opacity',hide?0:gone?.5:1);o.label.setAttribute('opacity',hide?0:gone?.7:1);o.pic.setAttribute('opacity',pic);o.badge.setAttribute('opacity',num==null||gone||hide?0:1);o.num.textContent=num??'';o.server.setAttribute('opacity',gone||win||hide?0:1);o.rim.setAttribute('opacity',win?0:1);o.best.setAttribute('opacity',win?1:0)};
  const T={};
  // Everything at rest: view 0 is the full table, view v shows round v
  T.rest=(v)=>{L=layout(v);const q=v-1,r=v?res.rounds[q]:null,done=r&&r.winner!==undefined;serve(r?r.live:n);
    names.forEach((_,i)=>{plate(i,L[i]);label(i,L[i]);const gone=r?!r.active.includes(i):false;dress(i,{gone,num:r?r.counts[i]:null,pic:!r||gone?1:.2,win:done&&i===r.winner,hide:L[i].hide})});
    if(!r){slices.forEach(s=>s.g.setAttribute('opacity',0));return}
    const m=seats(q);slices.forEach(s=>{const i=at(s,q);s.g.setAttribute('opacity',i===null||L[i].hide?0:1);if(i!==null)put(s.g,L[i].x,L[i].y,m.get(s)*a,L[i].r/100)})};
  // Slices fly in from below, one ballot at a time, with the last three slower
  T.serve=()=>{const m=seats(0),fly=850,start=slices.map((_,k)=>700+k*430+Math.max(0,k-(n-4))*450);
    return{ms:start.at(-1)+fly+350,draw:t=>{const now=t*(start.at(-1)+fly+350),got=names.map(()=>0);
      slices.forEach((s,k)=>{const u=clamp((now-start[k])/fly),e=ease(u),p=L[s.from],z=p.r/100;s.g.setAttribute('opacity',u>0?1:0);put(s.g,mix(W/2,p.x,e),mix(H+p.r,p.y,e)-Math.sin(Math.PI*u)*p.r*.5,m.get(s)*a+(1-e)*420,z*(1+.35*Math.sin(Math.PI*u)));if(u===1)got[s.from]++});
      names.forEach((_,i)=>dress(i,{num:got[i],pic:mix(1,.2,clamp(now/600))}))}}};
  // The pies that go out lose their light, then their slices hop to those voters' next choice
  T.hop=(q)=>{const A=seats(q),B=seats(q+1),r=res.rounds[q],nx=res.rounds[q+1],mv=slices.filter(s=>at(s,q)!==null&&at(s,q)!==at(s,q+1)),ms=mv.length?1100+mv.length*420+1200:900;mv.forEach(s=>mid.append(s.g));
    return{ms,draw:t=>{const now=t*ms,got=[...r.counts];serve(mix(r.live,nx.live,ease(t)));
      mv.forEach((s,k)=>{const f=at(s,q),to=at(s,q+1),u=clamp((now-900-k*420)/1200),e=ease(u),p=L[f];if(u>0)got[f]--;
        if(to===null){put(s.g,p.x,p.y+e*p.r,A.get(s)*a+e*50,p.r/100*(1-e*.5));s.g.setAttribute('opacity',1-e);return}
        const z=L[to];if(u===1)got[to]++;put(s.g,mix(p.x,z.x,e),mix(p.y,z.y,e)-Math.sin(Math.PI*u)*p.r,mix(A.get(s)*a,B.get(s)*a+(z.x>=p.x?360:-360),e),mix(p.r,z.r,e)/100*(1+.2*Math.sin(Math.PI*u)))});
      slices.filter(s=>at(s,q)!==null&&!mv.includes(s)).forEach(s=>{const p=L[at(s,q)];put(s.g,p.x,p.y,mix(A.get(s),B.get(s),ease(t))*a,p.r/100)});
      r.active.forEach(i=>{const o=r.out.includes(i),k=clamp(now/500);dress(i,{num:o&&!got[i]?null:got[i],pic:.2});if(o){pies[i].g.setAttribute('opacity',mix(1,.55,k));pies[i].server.setAttribute('opacity',1-k)}})}}};
  // The plates move to their new places, and a winner gets the good plate
  T.move=(v)=>{const A=L,B=layout(v),r=res.rounds[v-1],m=seats(v-1),win=r.winner;names.forEach((_,i)=>label(i,B[i]));
    if(win!==undefined)slices.filter(s=>at(s,v-1)===win).forEach(s=>mid.append(s.g));
    return{ms:win!==undefined?1300:950,draw:t=>{const e=ease(t);names.forEach((_,i)=>{const a0=A[i],b=B[i],p={x:mix(a0.x,b.x,e),y:mix(a0.y,b.y,e),r:mix(a0.r,b.r,e)},gone=!r.active.includes(i);plate(i,p);dress(i,{gone,num:gone?null:r.counts[i],pic:gone?mix(.2,1,a0.main?e:1):.2,win:i===win&&t>.5,hide:b.hide&&t>.9});pies[i].label.setAttribute('opacity',(b.hide?0:gone?.7:1)*e)});
      slices.forEach(s=>{const i=at(s,v-1);if(i===null)return;const p=pies[i].now;put(s.g,p.x,p.y,m.get(s)*a,p.r/100);if(B[i].hide)s.g.setAttribute('opacity',1-e)});if(t===1)L=B}}};
  return T}

const say=(h,p)=>{$('head').textContent=h;$('say').textContent=p};
const pie=(i)=>names[i],verb=(a,one,more)=>a.length>1?more:one;
function tell(){
  const r=view?res.rounds[view-1]:null,n=ballots.length;
  if(!r)say(`${many(names.length,'pie')} on the table`,`${many(n,'ballot')} ${n===1?'is':'are'} in. Each ballot is one slice, and a pie needs more than half of them to win.`);
  else if(r.winner!==undefined)say(pie(r.winner),`World’s Best Pie, with ${r.counts[r.winner]} of ${r.live===n?`${n} votes`:`the ${r.live} votes still counting`}.`);
  else{const max=Math.max(...r.counts),lead=r.active.filter(i=>r.counts[i]===max),need=Math.floor(r.live/2)+1;
    if(r.tie&&!r.out.length)say('It’s a dead heat',`${list(r.tie.map(pie))} have the same votes and the same total support. By the Pie Laws, ${r.tie.length===2?'a coin flip':'a random draw'} decides which one goes out.`);
    else say(`Round ${view}: nobody has more than half`,`${list(lead.map(pie))} ${verb(lead,'leads','lead')} with ${max}${lead.length>1?' each':''}. It takes ${need} of ${r.live} to win.`)}
  const end=r?.winner!==undefined,tie=r?.tie&&!r.out.length;
  $('next').textContent=!r?'Serve the votes':end?'Full results':tie?(r.tie.length===2?'Flip the coin':'Draw a pie'):'Who goes out?';
  $('back').disabled=!view;$('coin').hidden=!tie}
const tick=(mine,ms,draw)=>new Promise(done=>{let spent=0,before;const frame=(time)=>{if(mine!==run)return done(false);spent+=Math.min(100,time-(before??time));before=time;const t=fast||still.matches?1:Math.min(1,spent/ms);draw?.(t);t<1?requestAnimationFrame(frame):done(true)};requestAnimationFrame(frame)});
function confetti(){if(still.matches)return;const c=['#d9a441','#c65a4b','#f5eedf','#a8402f'];$('fall').replaceChildren(...Array.from({length:70},(_,k)=>{const i=document.createElement('i');i.style.cssText=`left:${Math.random()*100}%;border-top-color:${c[k%4]};--dx:${Math.random()*160-80}px;--r:${Math.random()*1400-700}deg;animation-duration:${2.6+Math.random()*2.6}s;animation-delay:${Math.random()*1.4}s`;return i}));setTimeout(()=>$('fall').replaceChildren(),7000)}
async function forward(){
  if(busy){fast=true;return}
  const mine=run,r=view?res.rounds[view-1]:null;if(r?.winner!==undefined)return open();
  busy=true;fast=false;const go=async(s)=>tick(mine,s.ms,s.draw);$('next').textContent='Skip ahead';$('back').disabled=true;
  if(!r){say('Here come the votes',`${many(ballots.length,'first choice')}, one slice at a time.`);if(!await go(V.serve()))return}
  else{
    if(r.tie&&!r.out.length){ // the draw picks which tied pie goes out, and the count carries on from there
      const k=r.tie.length,lose=r.tie[Math.floor(Math.random()*k)];$('coin').classList.add('spin');if(!await tick(mine,1600))return;$('coin').classList.remove('spin');$('coin').hidden=true;
      draws.push(lose);res=count(names.length,ballots,draws);V=scene();V.rest(view)}
    const q=res.rounds[view-1],c=q.counts[q.out[0]],o=q.out,sum=c*o.length,drawn=q.tie&&!!q.out.length;
    say(o.length>3?`${o.length} pies go out`:`${list(o.map(pie))} ${verb(o,'goes','go')} out`,
      (o.length>3?`${list(o.map(pie))}. `:'')+(drawn?`${k2(q.tie)} `:q.bySupport?'It had the least total support of the pies tied for last. ':'')+(c?`${o.length>1?'Their':'Its'} ${many(sum,'slice')} ${sum===1?'moves':'move'} to ${sum===1?'that voter’s':'those voters’'} next choice.`:`${verb(o,'It wasn’t','They weren’t')} anyone’s first choice.`));
    if(!await go(V.hop(view-1)))return;if(!c&&!await tick(mine,1300))return}
  view++;const win=res.rounds[view-1].winner!==undefined;
  if(win&&!await tick(mine,700))return;
  if(win)say('And the winner is…',' ');if(win&&!await tick(mine,1100))return;
  if(view>1||win)if(!await go(V.move(view)))return;
  V.rest(view);busy=false;fast=false;tell();if(win){raced={names,ballots,res};confetti();setAuto(false)}else if(auto)next(mine)}
const k2=(t)=>t.length===2?'The coin has spoken.':'The draw has spoken.';
function next(mine){tick(mine,3000).then(ok=>{if(ok&&auto&&!busy)forward()})}
function setAuto(on){auto=on;$('auto').setAttribute('aria-pressed',on)}
function settle(v){run++;busy=false;fast=false;view=v;$('coin').classList.remove('spin');$('fall').replaceChildren();V.rest(view);tell()}
function size(){W=svg.clientWidth;H=svg.clientHeight;if(!W||!H||!res)return;V=scene();const q=res.rounds[view-1],held=q?.tie&&!q.out.length;settle(Math.min(view+(busy&&!held?1:0),res.rounds.length))}
function race(){names=S.pies.map(p=>p.name);ballots=mixed(S.ballots);draws=[];res=count(names.length,ballots);view=0;$('night').textContent=S.title.trim()||'Guys & Pies';$('setup').hidden=true;$('race').hidden=false;setAuto(false);size();$('next').focus()}
function open(){
  if(document.querySelector('dialog[open]'))return;
  $('body').replaceChildren(...placings(names,res).map(p=>{const tr=document.createElement('tr');const by=(k)=>ballots.filter(b=>b[k]===p.i).length;for(const x of[p.place,p.name,by(0),by(1),by(2),p.i===res.winner?'Winner':`Round ${p.s+1}`]){const td=document.createElement('td');td.textContent=x;tr.append(td)}return tr}));
  $('results').showModal()}
$('next').onclick=forward;
$('back').onclick=()=>{if(view){setAuto(false);settle(view-1)}};
$('auto').onclick=()=>{setAuto(!auto);if(auto&&!busy&&res.rounds[view-1]?.winner===undefined)forward()};
$('exit').onclick=()=>{run++;busy=false;$('race').hidden=true;$('setup').hidden=false;draw();if(document.fullscreenElement)document.exitFullscreen()};
$('full').onclick=()=>{const p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();p?.catch(()=>{$('full').textContent='Not available here'})};
document.onfullscreenchange=()=>{$('full').textContent=document.fullscreenElement?'Leave full screen':'Full screen'};
$('close').onclick=()=>$('results').close();
$('export2').onclick=()=>{$('results').close();exporting()};
document.addEventListener('keydown',(e)=>{if($('race').hidden||document.querySelector('dialog[open]'))return;if(e.key==='ArrowRight'||e.key==='PageDown'||(e.key===' '&&e.target.tagName!=='BUTTON')){e.preventDefault();forward()}else if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();$('back').click()}});
const ro=new ResizeObserver(()=>{if(!$('race').hidden&&(Math.abs(svg.clientWidth-W)>2||Math.abs(svg.clientHeight-H)>2))size()});ro.observe(svg);

try{const old=JSON.parse(localStorage.getItem(KEY));if(Array.isArray(old?.pies)&&Array.isArray(old.ballots))S=old}catch{}
draw();
if(!S.pies.length)note('Add tonight’s pies below, one at a time or with commas between them.');
