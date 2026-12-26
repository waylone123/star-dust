# Behavioural check: every upgrade must change something observable in the running game.
from harness import *
T='''()=>{
 const sd=__sd,g=sd.game; const out=[];
 const rnd=Math.random; 
 const setup=(seed)=>{ let s=seed; Math.random=()=>{s=(s*16807)%2147483647; return s/2147483647}; g.start('evo'); g.ents.length=0; g.inv=0; g.level=10; g.stageIdx=2; g.hp=g.maxHp*0.5; g.energy=40; g.time=5; g.input={px:0,py:0,pvx:0,pvy:0,lmb:false,rmb:false,inside:true}; };
 const foe=(k,x,y,hp=400)=>{const e=g.add(k,x,y,k==='rock'?0.9:0.7); e.hp=e.max=hp; e.val=5; return e;};
 // each scenario returns a metric snapshot after a fixed script
 const run=(id,apply)=>{
  setup(12345); if(apply){const u=apply; g.applyUpgrade(u);} 
  const n=(x)=>Math.round(x*100)/100;
  const m={stats:'', };
  for(let i=0;i<14;i++) g.add('dust',4+i*0.5,2,0.2).val=1;
  const gd=g.add('gold',-7,0,0.5); gd.val=8;
  const foes=[foe('seeker',6,-2,30),foe('rock',-3.4,0.5,500),foe('rock',9,6),foe('anti',-6,-5,200)];
  for(let i=0;i<16;i++) foe('rock',(i%4)*0.4+2.2,-1.5+(i>>2)*0.4,8);
  const bolt=g.add('bolt',0,7,0.4); bolt.vy=-9;
  const trace=[]; for(let f=0;f<900;f++){
    if(f===2) g.dash();
    g.input.lmb = (f>60&&f<200)||(f>500&&f<560); g.input.rmb = f>220&&f<300; g.input.px = f<400?3:-5; g.input.py=0;
    if(f===240){const b=g.add('bolt',g.x,g.y+3,0.4); b.vy=-6;}
    if(f===320){g.inv=0; g.ult();}
    if(f===360) g.setForm(2); if(f===400) foe('rock',g.x+3,g.y,900); if(f===420) g.setForm(5); if(f===520) g.setForm(6);
    if(f===600){g.inv=0; g.hurt(30,g.x+1,g.y);} if(f===700){g.inv=0; g.hurt(9999,g.x+1,g.y);} 
    if(f%90===0&&f>600) {foe('rock',g.x+4,g.y,40); foe('seeker',g.x-4,g.y,40)}
    if(f===100){foe('sun',0.6,0.3,900);} if(f===430){foe('rock',g.x+3,g.y,900); foe('seeker',g.x+2.6,g.y,900)} if(f===440){const b=g.add('bolt',g.x+3.5,g.y,0.4); b.vx=-5;} sd.frames(1,false); if(f%10===0) trace.push([n(g.hp),n(g.energy),n(g.xp),g.score,g.kills,n(g.charge),g.ents.filter(e=>e.k==='gold').length,g.ents.filter(e=>e.own).length,g.ents.filter(e=>e.hp).reduce((a,e)=>a+Math.round(e.hp),0),n(g.ultCd),n(g.x)].join()); if(g.choosing){g.choosing=false; g.pending=0;}
  }
  return trace.join(';')+JSON.stringify([n(g.x),n(g.y),n(g.xp),g.level,g.score,n(g.hp),n(g.energy),g.kills,n(g.ultCd),n(g.dashCd),n(g.mass),g.ents.length,
    g.ents.filter(e=>e.hp).reduce((a,e)=>a+Math.round(e.hp),0), g.bestCombo, n(g.charge), g.deathT<0, n(g.maxHp), n(g.maxEnergy)]);
 };
 const base=run(null,null); const again=run(null,null);
 const ids=sd.UP.map(u=>u.id);
 for(const u of sd.UP){ const r=run(u.id,u); out.push([u.id, r!==base]); }
 Math.random=rnd;
 return {deterministic:base===again, total:ids.length, unchanged:out.filter(o=>!o[1]).map(o=>o[0])};
}'''
with sync_playwright() as p:
    b,pg,errs=open_game(p,640,360,'low')
    print(pg.evaluate(T)); print([e for e in errs if 'ReadPixels' not in e][:10]); b.close()
