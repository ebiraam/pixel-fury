// Checks that every combo connects, that specials and supers land, and that computer matches always finish.
// Run from the main folder: node tools/test.js
const fs=require('fs'),vm=require('vm');const d = require("path").join(__dirname, "..");
vm.runInThisContext(fs.readFileSync(d+'/js/data.js','utf8').replace(/if \(typeof module.*/,'')+'\n'+fs.readFileSync(d+'/js/sim.js','utf8')+`
;globalThis.go=()=>{
 const fresh=(a,dist)=>{const w=new World(a,'kaito',{training:1});w.phase='fight';w.a.x=700;w.b.x=700+dist;return w};
 for(const id of ROSTER){ for(const c of CHARS[id].combos) for(const dist of [90,110]) for (const gap of [7,13]){
   const w=fresh(id,dist);let i=0,wait=0,got='';
   for(let t=0;t<260;t++){const inp={...NO_INPUT};if(i<c.seq.length&&--wait<=0){const k=c.seq[i++];inp[k.toLowerCase()]=1;if(k<'a')inp.d=1;wait=gap}
     w.step(inp,NO_INPUT);for(const e of w.events)if(e.type==='combo')got=e.name+' '+e.hits;w.events=[]}
   if(got!==c.name+' '+c.seq.length)console.log('MISS',id,c.seq,'dist',dist,'gap',gap,'got',got)}
  for(const [b,dr] of [['s',''],['s','f'],['s','d'],['x','']]){const w=fresh(id,95);w.a.meter=100;let hits=0,dmg=0,blk=0;for(let t=0;t<260;t++){const n={...NO_INPUT};if(t==1){n[b]=1;if(dr=='f')n.r=1;if(dr=='d')n.d=1}w.step(n,NO_INPUT);for(const e of w.events)if(e.type==='hit'){hits++;dmg+=e.power}w.events=[]}
   console.log(id,b+dr,'hits',hits,'dmg',dmg)}
 }

 // ---------- special rules ----------
 let bad=0;const ok=(n,v,x='')=>{if(!v)bad++;console.log(v?'ok  ':'FAIL',n,x)};
 // plan maps a frame to player 1's buttons, plan2 to player 2's
 const run=(id,dist,plan,plan2=()=>({}),setup=()=>{},n=200,foe='kaito')=>{const w=new World(id,foe,{training:1});w.phase='fight';w.stop=0;w.a.x=700;w.b.x=700+dist;w.a.meter=0;setup(w);w.log=[];w.top=0;w.max=0;const m0=w.a.meter;
  for(let t=0;t<n;t++){w.step({...NO_INPUT,...plan(t,w)},{...NO_INPUT,...plan2(t,w)});for(const e of w.events){w.log.push(e);if(e.type==='hit')w.max=Math.max(w.max,e.by.combo)}w.events=[];w.top=Math.max(w.top,w.b.y)}return w};
 const got=(w,t,f=()=>1)=>w.log.filter(e=>e.type===t&&f(e)).length;
 for(const id of ROSTER)for(const [k,dir] of [['s',{}],['f',{r:1}],['d',{d:1}]])for(const dist of [92,120]){ // every Amplify connects, launches, costs one part, and leaves time for more
   let used=0,m=0;const w=run(id,dist,(t,w)=>{if(t<3)return {};if(t===3)return {s:1,...dir};if(!used&&w.a.state==='attack'&&(w.a.grabbing?w.a.grabbing.t>5:w.a.landed||w.a.move.shot&&w.b.reeling)){used=1;m=w.a.meter;return {s:1}}return {}},undefined,w=>{w.a.meter=60},150);
   const hits=got(w,'hit',e=>e.f===w.b),amp=got(w,'amp');ok('amplify '+id+' '+k+' '+dist,amp===1&&w.top>60&&(hits>1||w.log.some(e=>e.type==='amp'&&e.m.bounce)),'hits '+hits+' height '+Math.round(w.top))}
 for(const id of ROSTER)for(const [k,dir] of [['s',{}],['f',{r:1}],['d',{d:1}]]){ // and a normal attack still reaches after it, with a dash if needed
   let best=0;for(let wait=0;wait<30&&best<1;wait+=2){let used=0,free=0,n0=0;const w=run(id,95,(t,w)=>{if(t<3)return {};if(t===3)return {s:1,...dir};if(!used)return w.a.state==='attack'&&(w.a.grabbing?w.a.grabbing.t>5:w.a.landed||w.a.move.shot&&w.b.reeling)?(used=1,{s:1}):{};
     if(w.a.move&&w.a.move.amped&&w.a.move.rise&&w.a.landed){n0=w.a.combo;return w.a.t>5+wait?{p:1}:{}}
     const F=w.a.free||w.a.state==='dash';if(F&&w.b.state==='launch'&&!w.a.shot){if(!free)n0=w.a.combo;free++;const q=free-wait;if(w.b.x-w.a.x>120&&w.a.state!=='dash')return free%2?{r:1}:{};if(q>0&&q%3===1)return {p:1}}return {}},undefined,w=>{w.a.meter=60},150);if(n0&&w.max>n0)best=1}
   ok('combo goes on after amplify '+id+' '+k,best)}
 {const w=run('kaito',100,t=>t===3?{s:1,r:1}:t>12&&t%4===0?{s:1}:{},undefined,w=>{w.opt={};w.a.meter=10},60);ok('no amplify without power',got(w,'amp')===0)}
 for(const [hold,name] of [[{b:1},'standing block'],[{b:1,d:1},'crouching block'],[{d:1},'crouching']])for(const [mv,inp,want] of [['high (punch)',{p:1},{0:'block',1:'duck',2:'duck'}],['mid (kick)',{k:1},{0:'block',1:'block',2:'hit'}],['low (crouch kick)',{k:1,d:1},{0:'hit',1:'block',2:'hit'}],['overhead (back kick)',{k:1,l:1},{0:'block',1:'hit',2:'hit'}]]){
   const w=run('kaito',95,t=>t===12?inp:inp.d&&t>9&&t<16?{d:1}:{},()=>hold,undefined,50),r=got(w,'hit',e=>e.f===w.b)?'hit':got(w,'block')?'block':'duck',i=name==='standing block'?0:name==='crouching block'?1:2;ok(mv+' against '+name,r===want[i],r)}
 for(const id of ROSTER){const w=run(id,95,(t,w)=>t===5?{p:1,l:1}:w.a.state==='attack'&&w.a.moveName==='launcher'&&w.a.landed?{u:1}:w.a.state==='jump'&&w.a.vy>4?{p:1}:w.a.moveName==='apunch'&&w.a.landed?{k:1}:{});ok('launcher then air combo '+id,w.max>=2,'combo '+w.max+' height '+Math.round(w.top))}
 for(const id of ROSTER){const w=run(id,95,(t,w)=>t===5?{p:1,l:1}:w.b.state==='launch'&&w.b.vy<-6&&w.a.free?{p:1}:w.a.landed&&w.a.state==='attack'&&w.a.moveName!=='launcher'?{p:1}:{});ok('launcher then ground hits '+id,w.max>=2,'combo '+w.max)}
 {let w=run('kaito',90,t=>t===5?{t:1}:{});ok('forward throw',got(w,'grab')===1&&got(w,'hit')===1&&w.b.x>w.a.x);w=run('kaito',90,t=>t===5?{t:1,l:1}:{});ok('back throw switches sides',got(w,'hit')===1&&w.b.x<w.a.x);w=run('kaito',90,t=>t===5?{b:1,p:1}:{});ok('block and punch still throws',got(w,'grab')===1);
  w=run('kaito',90,t=>t===5?{t:1}:{},(t,w)=>w.a.grabbing&&w.a.grabbing.t===10?{t:1}:{});ok('throw break in time',got(w,'tech')===1&&got(w,'hit')===0);w=run('kaito',90,t=>t===5?{t:1}:{},(t,w)=>w.a.grabbing&&w.a.grabbing.t===20?{t:1}:{});ok('throw break too late',got(w,'tech')===0&&got(w,'hit')===1);w=run('bruno',90,t=>t===5?{s:1,r:1}:{},(t,w)=>w.a.grabbing&&w.a.grabbing.t===8?{t:1}:{});ok('Titan Slam cannot be broken',got(w,'tech')===0&&got(w,'hit')===1)}
 {const c=(m,sup)=>run('kaito',95,(t,w)=>sup?(t===3?{x:1}:{}):t===3||t===12||t===22?{p:1}:{},(t,w)=>w.a.combo>=2?{x:1}:{},w=>{w.opt={};w.b.meter=m;w.a.meter=100},160);
  let w=c(60);ok('combo breaker',got(w,'breaker')===1&&w.max<=3);w=c(20);ok('no breaker without power',got(w,'breaker')===0);w=c(90,1);ok('supers cannot be broken',got(w,'breaker')===0&&w.max>3)}
 {let w=run('kaito',400,t=>t===4||t===8?{r:1}:{},undefined,undefined,30);ok('forward dash',got(w,'dash')===1&&w.a.x>770,Math.round(w.a.x-700));w=run('kaito',400,t=>t===4||t===8?{l:1}:{},undefined,undefined,30);ok('back dash',got(w,'dash')===1&&w.a.x<620,Math.round(w.a.x-700));w=run('kaito',95,t=>t===4||t===8?{r:1}:t===14?{p:1}:{},undefined,undefined,60);ok('dash into punch',got(w,'dash')===1&&got(w,'hit')===1);w=run('kaito',400,t=>t>3&&t<30?{r:1}:{},undefined,undefined,30);ok('walking is not a dash',got(w,'dash')===0)}
 {let w=run('kaito',300,t=>t===4?{o:1}:{},undefined,w=>{w.a.x=440;w.b.x=740});ok('throw an object',got(w,'smash')===1&&got(w,'hit')===1&&w.props[1].wait>0);w=run('kaito',300,t=>t===4?{o:1}:{},()=>({b:1}),w=>{w.a.x=440;w.b.x=740});ok('objects can be blocked',got(w,'block')===1&&got(w,'hit')===0);
  w=run('kaito',90,t=>t===4?{o:1}:{},undefined,w=>{w.a.x=90;w.b.x=190},80);ok('leap out of the corner',got(w,'vault')===1&&w.a.x>w.b.x+60,Math.round(w.a.x)+' past '+Math.round(w.b.x));w=run('kaito',300,t=>t===4?{o:1}:{});ok('nothing to use in the open',got(w,'vault')+got(w,'shot')===0)}
 console.log(bad?bad+' RULES FAILED':'all rules ok');
 const win={};for(const l of ['normal','hard'])for(const a of ROSTER)for(const b of ROSTER){if(a===b)continue;for(let n=0;n<40;n++){const w=new World(a,b),x=new AI(l),y=new AI(l);let t=0;while(w.phase!=='match'&&t++<60000){w.step(x.think(w.a,w.b,w),y.think(w.b,w.a,w));w.events=[];for(const f of w.f)if(!isFinite(f.x+f.y+f.hp))throw 'nan'}
  if(t>=60000)console.log('stuck',a,b,w.a.state,w.b.state);const v=w.f.find(f=>f.wins>1);const k=l+' '+(v?v.id:'none');win[k]=(win[k]||0)+1;win[l+' t']=(win[l+' t']||0)+t/60/480}}
 console.log(win)}`);go();
