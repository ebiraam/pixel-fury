// Checks that every combo connects, that specials and supers land, and that computer matches always finish.
// Run from the main folder: node tools/test.js   (add: all = list every check, rules or matches = run only that part)
const fs=require('fs'),vm=require('vm');globalThis.ARGS=process.argv.slice(2);const d = require("path").join(__dirname, "..");
vm.runInThisContext(fs.readFileSync(d+'/js/data.js','utf8').replace(/if \(typeof module.*/,'')+'\n'+fs.readFileSync(d+'/js/sim.js','utf8')+`
;globalThis.go=()=>{
 if(!ARGS.includes('matches')){
 const fresh=(a,dist)=>{const w=new World(a,'kaito',{training:1});w.phase='fight';w.a.x=700;w.b.x=700+dist;return w};
 for(const id of ROSTER){ for(const c of CHARS[id].combos) for(const dist of [90,110]) for (const gap of [7,13]){
   const w=fresh(id,dist);let i=0,wait=0,got='';
   for(let t=0;t<260;t++){const inp={...NO_INPUT};if(i<c.seq.length&&--wait<=0){const k=c.seq[i++];inp[k.toLowerCase()]=1;if(k<'a')inp.d=1;wait=gap}
     w.step(inp,NO_INPUT);for(const e of w.events)if(e.type==='combo')got=e.name+' '+e.hits;w.events=[]}
   if(got!==c.name+' '+c.seq.length)console.log('MISS',id,c.seq,'dist',dist,'gap',gap,'got',got)}
  for(const [b,dr] of [['s',''],['s','f'],['s','d'],['x','']]){const w=fresh(id,95);w.a.meter=100;let hits=0,dmg=0,blk=0;for(let t=0;t<260;t++){const n={...NO_INPUT};if(t==1){n[b]=1;if(dr=='f')n.r=1;if(dr=='d')n.d=1}w.step(n,NO_INPUT);for(const e of w.events)if(e.type==='hit'){hits++;dmg+=e.power}w.events=[]}
   if(!hits&&!(CHARS[id].specials[dr||'s'].counter))console.log('NO HIT',id,b+dr);else if(ARGS.includes('all'))console.log(id,b+dr,'hits',hits,'dmg',dmg)}
 }

 // ---------- special rules ----------
 let bad=0,good=0;const ok=(n,v,x='')=>{if(!v)bad++;if(!v||ARGS.includes('all'))console.log(v?'ok  ':'FAIL',n,x);good+=!!v};
 // plan maps a frame to player 1's buttons, plan2 to player 2's
 const run=(id,dist,plan,plan2=()=>({}),setup=()=>{},n=200,foe='kaito')=>{const w=new World(id,foe,{training:1});w.phase='fight';w.stop=0;w.a.x=700;w.b.x=700+dist;w.a.meter=0;setup(w);w.log=[];w.top=0;w.max=0;const m0=w.a.meter;
  for(let t=0;t<n;t++){w.step({...NO_INPUT,...plan(t,w)},{...NO_INPUT,...plan2(t,w)});for(const e of w.events){w.log.push(e);if(e.type==='hit')w.max=Math.max(w.max,e.by.combo)}w.events=[];w.top=Math.max(w.top,w.b.y)}return w};
 const got=(w,t,f=()=>1)=>w.log.filter(e=>e.type===t&&f(e)).length;
 const DIRS=[['s',{}],['f',{r:1}],['d',{d:1}]],spec={s:'s',f:'f',d:'d'};
 const lure=(id,k)=>CHARS[id].specials[k].counter?(t=>t===6?{p:1}:{}):()=>({}); // a counter stance needs something to counter
 const ampRun=(id,k,dir,dist,setup)=>{let used=0,after=0;const w=run(id,dist,(t,w)=>{if(t<3)return {};if(t===3)return {s:1,...dir};if(!used&&w.a.state==='attack'&&(w.a.grabbing?w.a.grabbing.t>5:w.a.landed||w.a.move.shot&&w.b.reeling)&&w.a.move.amp){used=1;w.dmg0=w.a.comboDmg;return {s:1}}return {}},lure(id,k),w=>{w.opt={};w.a.meter=60;w.b.meter=60;if(setup)setup(w)},170);return w};
 for(const id of ROSTER){let n=0;for(const [k,dir] of DIRS){const fx=CHARS[id].specials[k].amp.effect;if(fx==='launch')n++;for(const dist of [92,118]){ // every Amplify connects and does what the move list says
   const w=ampRun(id,k,dir,dist),h=w.log.filter(e=>e.type==='hit'&&e.f===w.b),i=w.log.findIndex(e=>e.type==='amp'),after=w.log.slice(i).filter(e=>e.type==='hit'&&e.f===w.b),pw=after.reduce((p,e)=>p+e.power,0);
   const good=i>=0&&after.length>0&&(fx==='launch'?w.top>60:fx==='swap'?w.b.x<w.a.x:fx==='hard'?pw>=60:fx==='drain'?w.b.meter<45:fx==='stun'?w.top<5:0);ok('amplify '+id+' '+k+' '+dist+' '+fx,good,'hits '+h.length+' power '+pw+' height '+Math.round(w.top)+' x '+Math.round(w.b.x-w.a.x))}}
   ok('one or two launching amplifies '+id,n>=1&&n<=2,n)}
 for(const id of ROSTER)for(const [k,dir] of DIRS){const fx=CHARS[id].specials[k].amp.effect;if(fx!=='launch'&&fx!=='stun')continue; // a normal attack still reaches after these, with a dash if needed
   let best=0;for(let wait=0;wait<30&&best<1;wait+=2){let used=0,free=0,n0=0;const w=run(id,95,(t,w)=>{if(t<3)return {};if(t===3)return {s:1,...dir};if(!used)return w.a.state==='attack'&&w.a.move.amp&&(w.a.grabbing?w.a.grabbing.t>5:w.a.landed||w.a.move.shot&&w.b.reeling)?(used=1,{s:1}):{};
     if(w.a.move&&w.a.move.amped&&w.a.move.rise&&w.a.landed){n0=w.a.combo;return w.a.t>5+wait?{p:1}:{}}
     const F=w.a.free||w.a.state==='dash';if(F&&w.b.reeling&&!w.a.shot){if(!free)n0=w.a.combo;free++;const q=free-wait;if(w.b.x-w.a.x>120&&w.a.state!=='dash')return free%2?{r:1}:{};if(q>0&&q%3===1)return {p:1}}return {}},lure(id,k),w=>{w.a.meter=60},150);if(n0&&w.max>n0)best=1}
   ok('combo goes on after amplify '+id+' '+k,best)}
 // ---------- specials are open after a block ----------
 for(const id of ROSTER)for(const [k,dir] of DIRS){const m=CHARS[id].specials[k];if(m.grab||m.counter)continue;for(const amped of [0,1]){let used=0,hit=0,who='';
   for(const btn of [{p:1},{k:1},{p:1,d:1},{p:1,l:1}]){used=0;let pressed=0;const w=run(id,95,(t,w)=>{if(t===3)return {s:1,...dir};if(amped&&!used&&t>4&&w.a.state==='attack'&&(w.a.guarded||w.a.move.shot&&w.b.state==='block')){used=1;return {s:1}}return {}},
     (t,w)=>{const M=w.a.move,done=w.log.some(e=>e.type==='block'),busy=w.a.state!=='attack'||w.a.phase==='recovery'&&!w.shots.some(s=>s.owner===w.a);if(done&&busy&&(!amped||w.log.some(e=>e.type==='amp'))&&w.b.state!=='block'&&w.b.y<=0){if(pressed++)return {};const b={...btn};if(b.l){b.l=0;b[w.a.x<w.b.x?'r':'l']=1}return b}return {b:1,d:M&&M.level==='low'||w.shots.some(s=>s.m.level==='low')?1:0,slow:1}},w=>{w.a.meter=60},130,'kaito');
     if(w.log.some(e=>e.type==='hit'&&e.f===w.a)&&w.log.some(e=>e.type==='punish')&&!w.log.some(e=>e.type==='hit'&&e.f===w.b)){hit=1;who=Object.keys(btn).join('+')}}
   ok('open after a block: '+id+' '+k+(amped?' amplified':''),hit,who)}}
 // ---------- combos are blocked hit by hit ----------
 for(const id of ROSTER){let mix=0;for(const c of CHARS[id].combos){const L=c.levels;if(L.includes('low')||L.includes('overhead'))mix++;
   const go=(mode)=>{let i=0,wait=0;return run(id,92,(t,w)=>{const o={};if(t>8&&i<c.seq.length&&--wait<=0){const q=c.seq[i++];o[q.toLowerCase()]=1;if(q<'a')o.d=1;wait=9}return o},(t,w)=>{const M=w.a.move,low=M&&M.level==='low';return {b:1,slow:1,d:mode==='right'?+!!low:mode==='low'?1:0}},undefined,150)};
   const a=go('right'),st=go('high'),cr=go('low');ok('right block stops '+id+' '+c.seq+' '+L.join(' '),got(a,'hit')===0&&got(a,'block')===c.seq.length,got(a,'block'));
   if(L.includes('low'))ok('  standing block is opened by the low',got(st,'hit')>0);if(L.includes('overhead')&&L[0]!=='high')ok('  crouching block is opened by the overhead',got(cr,'hit')>0)}
   ok('combos that mix in lows or overheads '+id,mix>=3,mix+' of '+CHARS[id].combos.length)}
 {const all=new Set(ROSTER.map(id=>CHARS[id].combos.map(c=>c.seq+c.levels.join()).join()));ok('every fighter has their own combos',all.size===ROSTER.length)}
 // ---------- hits in the air lift less and less ----------
 {const tops=[];const w=new World('kaito','kaito',{training:1});w.phase='fight';for(let n=0;n<7;n++){w.b.y=w.b.y||40;w.b.set('launch');w.b.juggle=n;const y=w.b.y=40;w.hit(w.a,w.b,{...CHARS.kaito.moves.launcher},{x:700,y:100},w.a.x);let top=0,air=0;w.stop=0;while(w.b.y>0&&air<200){w.b.step(w,w.a);top=Math.max(top,w.b.y);air++}tops.push(Math.round(top-y))}
  ok('launches get lower',tops.every((v,i)=>!i||v<tops[i-1]||v<10),tops.join(' '));w.b.set('launch');w.b.juggle=9;ok('never untouchable in the air',!w.b.safe)}
 {let worst=0,how='',hits=0;for(const id of ROSTER)for(let n=0;n<260;n++){const w=new World(id,'kaito',{});w.phase='fight';w.a.x=n%2?700:1250;w.b.x=w.a.x+95;const keys=['p','k','s'];let len=0,cur=0,seq='',c=null,at=0;const pick=()=>CHARS[id].combos[Math.floor(Math.random()*6)].seq;let q=pick(),i=0;
   for(let t=0;t<900;t++){w.a.meter=0;w.b.meter=0;w.b.hp=Math.max(w.b.hp,600);const o={...NO_INPUT},r=Math.random(),f=w.a.free||w.a.state==='attack'&&w.a.landed;const d=w.b.x>w.a.x?'r':'l',bk=d==='r'?'l':'r';
     if(f&&t%2===0){if(w.a.free){i=0;q=pick()}if(r<0.7){const k=q[i%q.length];o[k.toLowerCase()]=1;if(k<'a')o.d=1;i++}else if(r<0.78){o.p=1;o[bk]=1}else if(r<0.9){o.s=1;const z=Math.random();if(z<.33)o.d=1;else if(z<.66)o[d]=1}else o.u=1}else if(w.a.state==='jump')o[r<.5?'p':'k']=1;else if(Math.abs(w.b.x-w.a.x)>120)o[d]=t%3?1:0;
     w.step(o,NO_INPUT);w.events=[];if(w.a.combo>hits){hits=w.a.combo;how=id}if(w.b.reeling){cur++;worst=Math.max(worst,cur)}else cur=0}}
  ok('no endless combos without power',hits<=16&&worst<420,'longest '+hits+' hits by '+how+', '+worst+' frames')}
 {const w=run('kaito',100,t=>t===3?{s:1,r:1}:t>12&&t%4===0?{s:1}:{},undefined,w=>{w.opt={};w.a.meter=10},60);ok('no amplify without power',got(w,'amp')===0)}
 for(const [hold,name] of [[{b:1},'standing block'],[{b:1,d:1},'crouching block'],[{d:1},'crouching']])for(const [mv,inp,want] of [['high (punch)',{p:1},{0:'block',1:'duck',2:'duck'}],['mid (kick)',{k:1},{0:'block',1:'block',2:'hit'}],['low (crouch kick)',{k:1,d:1},{0:'hit',1:'block',2:'hit'}],['overhead (back kick)',{k:1,l:1},{0:'block',1:'hit',2:'hit'}]]){
   const w=run('kaito',95,t=>t===12?inp:inp.d&&t>9&&t<16?{d:1}:{},()=>hold,undefined,50),r=got(w,'hit',e=>e.f===w.b)?'hit':got(w,'block')?'block':'duck',i=name==='standing block'?0:name==='crouching block'?1:2;ok(mv+' against '+name,r===want[i],r)}
 for(const id of ROSTER){const w=run(id,95,(t,w)=>t===5?{p:1,l:1}:w.a.state==='attack'&&w.a.moveName==='launcher'&&w.a.landed?{u:1}:w.a.state==='jump'&&w.a.vy>4?{p:1}:w.a.moveName==='apunch'&&w.a.landed?{k:1}:{});ok('launcher then air combo '+id,w.max>=2,'combo '+w.max+' height '+Math.round(w.top))}
 for(const id of ROSTER){const w=run(id,95,(t,w)=>t===5?{p:1,l:1}:w.b.state==='launch'&&w.b.vy<-6&&w.a.free?{p:1}:w.a.landed&&w.a.state==='attack'&&w.a.moveName!=='launcher'?{p:1}:{});ok('launcher then ground hits '+id,w.max>=2,'combo '+w.max)}
 {let w=run('kaito',90,t=>t===5?{t:1}:{});ok('forward throw',got(w,'grab')===1&&got(w,'hit')===1&&w.b.x>w.a.x);w=run('kaito',90,t=>t===5?{t:1,l:1}:{});ok('back throw switches sides',got(w,'hit')===1&&w.b.x<w.a.x);w=run('kaito',90,t=>t===5?{b:1,p:1}:{});ok('block and punch still throws',got(w,'grab')===1);
  w=run('kaito',90,t=>t===5?{t:1}:{},(t,w)=>w.a.grabbing&&w.a.grabbing.t===10?{t:1}:{});ok('throw break in time',got(w,'tech')===1&&got(w,'hit')===0);w=run('kaito',90,t=>t===5?{t:1}:{},(t,w)=>w.a.grabbing&&w.a.grabbing.t===20?{t:1}:{});ok('throw break too late',got(w,'tech')===0&&got(w,'hit')===1);w=run('bruno',90,t=>t===5?{s:1,r:1}:{},(t,w)=>w.a.grabbing&&w.a.grabbing.t===8?{t:1}:{});ok('Titan Slam cannot be broken',got(w,'tech')===0&&got(w,'hit')===1)}
 {const c=(m,sup)=>run('kaito',95,(t,w)=>sup?(t===3?{x:1}:{}):t===3||t===12||t===22?{p:1}:{},(t,w)=>w.a.combo>=2?{x:1}:{},w=>{w.opt={};w.b.meter=m;w.a.meter=100},160);
  let w=c(80);ok('combo breaker costs three bars',got(w,'breaker')===1&&w.max<=3&&w.b.meter<20,Math.round(w.b.meter));w=c(65);ok('no breaker with two bars',got(w,'breaker')===0);w=c(100,1);ok('supers cannot be broken',got(w,'breaker')===0&&w.max>3)}
 {let w=run('kaito',400,t=>t===4||t===8?{r:1}:{},undefined,undefined,30);ok('forward dash',got(w,'dash')===1&&w.a.x>770,Math.round(w.a.x-700));w=run('kaito',400,t=>t===4||t===8?{l:1}:{},undefined,undefined,30);ok('back dash',got(w,'dash')===1&&w.a.x<620,Math.round(w.a.x-700));w=run('kaito',95,t=>t===4||t===8?{r:1}:t===14?{p:1}:{},undefined,undefined,60);ok('dash into punch',got(w,'dash')===1&&got(w,'hit')===1);w=run('kaito',400,t=>t>3&&t<30?{r:1}:{},undefined,undefined,30);ok('walking is not a dash',got(w,'dash')===0)}
 {let w=run('kaito',300,t=>t===4?{o:1}:{},undefined,w=>{w.opt={};w.a.x=440;w.b.x=740;w.a.meter=20},60);ok('objects need one bar',got(w,'shot')===0&&got(w,'poor')===1&&w.props[1].wait===0);w=run('kaito',300,t=>t===4?{o:1}:{},undefined,w=>{w.opt={};w.a.x=440;w.b.x=740;w.a.meter=30},12);ok('objects cost one bar',Math.abs(w.a.meter-5)<0.01,w.a.meter);w=run('kaito',300,t=>t===4?{o:1}:{},undefined,w=>{w.a.meter=30;w.a.x=440;w.b.x=740});ok('throw an object',got(w,'smash')===1&&got(w,'hit')===1&&w.props[1].wait>0);w=run('kaito',300,t=>t===4?{o:1}:{},()=>({b:1}),w=>{w.a.meter=30;w.a.x=440;w.b.x=740});ok('objects can be blocked',got(w,'block')===1&&got(w,'hit')===0);
  w=run('kaito',90,t=>t===4?{o:1}:{},undefined,w=>{w.a.meter=30;w.a.x=90;w.b.x=190},80);ok('leap out of the corner',got(w,'vault')===1&&w.a.x>w.b.x+60,Math.round(w.a.x)+' past '+Math.round(w.b.x));w=run('kaito',300,t=>t===4?{o:1}:{});ok('nothing to use in the open',got(w,'vault')+got(w,'shot')===0)}
 // ---------- flawless block ----------
 {const fb=(at,extra=()=>({}),A={k:1},id='kaito')=>run(id,95,t=>t===10?A:{},(t,w)=>({b:t>=at?1:0,...extra(t,w)}),w=>{w.opt={}},90);
  let w=fb(15);ok('flawless block just before the hit',w.log.some(e=>e.type==='block'&&e.perfect)&&w.b.hp===w.b.c.hp);w=fb(4);ok('early block is a normal block',w.log.some(e=>e.type==='block'&&!e.perfect));w=run('kaito',95,t=>t===10?{k:1}:{},t=>({b:t%2}),undefined,60);ok('tapping block over and over is not flawless',!w.log.some(e=>e.type==='block'&&e.perfect));
  w=fb(15,(t,w)=>w.a.state==='hit'&&w.b.free&&t%2?{b:0,p:1,[w.a.x<w.b.x?'r':'l']:1}:{});ok('launcher punishes after a flawless block',w.a.hp<w.a.c.hp&&w.log.some(e=>e.type==='hit'&&e.f===w.a));
  const c=run('kaito',95,t=>t===10||t===20||t===30?{p:1}:{},t=>({b:t>=11?1:0}),undefined,90);ok('flawless block stops a combo',got(c,'block')===1&&got(c,'hit')===0,got(c,'block'));
  w=fb(16,undefined,{s:1,r:1},'kaito');ok('flawless block takes no damage from a special',w.b.hp===w.b.c.hp)}
 // ---------- new fighters ----------
 {let w=run('nyx',300,t=>t===4?{s:1,r:1}:{});ok('Shadow Step appears behind',got(w,'warp')===1&&got(w,'hit')>=1&&w.a.x>950,Math.round(w.a.x));w=run('nyx',80,t=>t===4?{s:1,r:1}:{},undefined,w=>{w.a.x=1350;w.b.x=1440},60);ok('Shadow Step in the corner stays inside',w.a.x<=1440&&got(w,'hit')>=1,Math.round(w.a.x)+' '+Math.round(w.b.x));
  w=run('ember',400,t=>t===4?{s:1,r:1}:{});ok('Flame Pillar reaches far',got(w,'hit')===1);w=run('ember',600,t=>t===4?{s:1,r:1}:{});ok('Flame Pillar has a limit',got(w,'hit')===0);
  w=run('rivet',330,t=>t===4?{s:1}:{},undefined,undefined,45);ok('Grapple Hook pulls',got(w,'hit')===1&&w.b.x-w.a.x<150,Math.round(w.b.x-w.a.x));
  w=run('goh',95,t=>t===4?{s:1,d:1}:{},t=>t===8?{k:1}:{});ok('Still Water turns an attack around',got(w,'parry')===1&&w.log.some(e=>e.type==='hit'&&e.f===w.b)&&!w.log.some(e=>e.type==='hit'&&e.f===w.a));w=run('goh',90,t=>t===4?{s:1,d:1}:{},t=>t===5?{t:1}:{});ok('a throw beats Still Water',got(w,'parry')===0&&w.log.some(e=>e.type==='hit'&&e.f===w.a));
  w=run('goh',300,t=>t===4?{s:1,d:1}:{},undefined,w=>{w.shots.push({owner:w.b,x:880,y:108,dir:-1,m:CHARS.kaito.specials.s,kind:'wave',r:30,left:1,wait:0,t:0})},60);ok('Still Water stops a shot',got(w,'parry')===1&&got(w,'hit')===0)}
 console.log(bad?bad+' RULES FAILED':'all '+good+' rules ok');
 }
 if(ARGS.includes('rules'))return;
 const win={};for(const l of ['normal','hard'])for(const a of ROSTER)for(const b of ROSTER){if(a===b)continue;for(let n=0;n<12;n++){const w=new World(a,b),x=new AI(l),y=new AI(l);let t=0;while(w.phase!=='match'&&t++<60000){w.step(x.think(w.a,w.b,w),y.think(w.b,w.a,w));w.events=[];for(const f of w.f)if(!isFinite(f.x+f.y+f.hp))throw 'nan'}
  if(t>=60000)console.log('stuck',a,b,w.a.state,w.b.state);const v=w.f.find(f=>f.wins>1);const k=l+' '+(v?v.id:'none');win[k]=(win[k]||0)+1;win[l+' t']=(win[l+' t']||0)+t/60/480}}
 console.log(win)}`);go();
