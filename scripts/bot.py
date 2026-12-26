# Accelerated headless playthrough: drives the real game logic (no rendering) with a simple bot.
from harness import *
BOT='''(opts)=>{
 const sd=__sd,g=sd.game; g.start(opts.mode); sd.ui.showMode(opts.mode);
 let es=new Set(), seen=0, broke=0, fz=0; let t=0, held=0, log=[], lastB=0, bossStart=0, deaths=null;
 const want=['rings','rail','binary','chain','regen','hp','shield','pulse','heart','revive','nova'];
 while(t<opts.max*60 && !g.over){
  if(g.choosing){ let i=g.choices.findIndex(c=>want.includes(c.id)); g.pick(i<0?0:i); sd.ui.closeModal(); }
  let tx=g.x,ty=g.y,best=1e9;
  for(const e of g.ents){ if(!['dust','gold','shard','mote'].includes(e.k))continue; const d=Math.hypot(e.x-g.x,e.y-g.y)/(e.k==='gold'?3:1); if(d<best){best=d;tx=e.x;ty=e.y;} }
  if(g.boss){const p=g.boss.parts[0]; if(p){const a=t*0.012; const R=g.boss.type===0?5:2.6*g.stage.radius; tx=p.x+Math.cos(a)*R; ty=p.y+Math.sin(a)*R; }}
  let danger=null,dd=1e9; for(const e of g.ents){ if(['rock','seeker','anti','bolt','sun','hole'].includes(e.k)&&!e.own){const d=Math.hypot(e.x-g.x,e.y-g.y)-e.r; if(d<dd){dd=d;danger=e;}}}
  if(danger&&dd<3.5){tx=g.x+(g.x-danger.x)*3; ty=g.y+(g.y-danger.y)*3; if(dd<1.8) g.dash();}
  g.input.px=tx; g.input.py=ty; g.input.inside=true;
  held++; g.input.lmb = (held%110)<90;
  g.input.rmb = (g.boss&&g.boss.shield>0&&g.energy>8) || (danger&&dd<3&&g.energy>30);
  if(t%45===0){const near=g.ents.filter(e=>['rock','seeker','sun','anti'].includes(e.k)&&Math.hypot(e.x-g.x,e.y-g.y)<14).length; const el=g.ents.find(e=>e.weak>=0&&Math.hypot(e.x-g.x,e.y-g.y)<22); const order=el?[el.weak]:(near||g.boss)?[2,6,4,3,0]:[1]; if(g.hp<g.maxHp*.7) order.unshift(0); const f=order.find(i=>g.formCd[i]<=0); if(f!==undefined) g.setForm(f);}
  if(g.ultCd<=0 && (g.boss||g.ents.filter(e=>['rock','seeker','sun','hole'].includes(e.k)).length>3)) g.ult();
  sd.frames(1,false); t++; for(const e of g.ents){ if(e.weak>=0&&!es.has(e)){es.add(e);seen++;} else if(es.has(e)&&e.weak<0){es.delete(e); if(!e.dead) broke++;} } if(g.frenzy>6.99) fz++;
  if(g.boss&&!bossStart){bossStart=t; log.push(`boss${g.boss.type} at ${(t/60)|0}s lv${g.level}`);} 
  if(!g.boss&&bossStart){log.push(`boss down after ${((t-bossStart)/60)|0}s hp ${g.hp|0}`); bossStart=0;}
  if(t%(60*120)===0) log.push(`${t/60}s lv${g.level} hp${g.hp|0}/${g.maxHp|0} kills${g.kills} ents${g.ents.length} heap ${(performance.memory.usedJSHeapSize/1e6)|0}MB`);
  if(g.deathT===0) log.push('died '+(t/60|0));
 }
 log.push(`elites broken/seen ${broke}/${seen} overdrive ${fz}`);
 log.push(`end t=${(t/60)|0}s over=${g.over} won=${g.won} lv=${g.level} score=${g.score} bosses=${g.bossesDone} kills=${g.kills} picks=${g.picks.size}`+(g.boss?` bosshp ${g.boss.hp|0}/${g.boss.max} shield ${g.boss.shield|0} phase ${g.boss.phase}`:''));
 return log;}'''
if __name__=='__main__':
    with sync_playwright() as p:
        b,pg,errs=open_game(p,640,360,'low')
        for mode in (sys.argv[1:] or ['evo']):
            t=time.time(); print(mode, *pg.evaluate(BOT,{'mode':mode,'max':1800}), sep='\n  '); print('  wall',round(time.time()-t,1),'s')
        print([e for e in errs if 'ReadPixels' not in e][:10]); b.close()
