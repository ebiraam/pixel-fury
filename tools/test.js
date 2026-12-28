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
 const win={};for(const l of ['normal','hard'])for(const a of ROSTER)for(const b of ROSTER){if(a===b)continue;for(let n=0;n<40;n++){const w=new World(a,b),x=new AI(l),y=new AI(l);let t=0;while(w.phase!=='match'&&t++<60000){w.step(x.think(w.a,w.b,w),y.think(w.b,w.a,w));w.events=[];for(const f of w.f)if(!isFinite(f.x+f.y+f.hp))throw 'nan'}
  if(t>=60000)console.log('stuck',a,b,w.a.state,w.b.state);const v=w.f.find(f=>f.wins>1);const k=l+' '+(v?v.id:'none');win[k]=(win[k]||0)+1;win[l+' t']=(win[l+' t']||0)+t/60/480}}
 console.log(win)}`);go();
