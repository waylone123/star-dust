# Frame-time, long-run memory and quality-tier measurements.
from harness import *
SYNC='const c=__sd.gfx.renderer.getContext();c.readPixels(0,0,1,1,c.RGBA,c.UNSIGNED_BYTE,new Uint8Array(4))'
with sync_playwright() as p:
    b,pg,errs=open_game(p,1280,720); E=pg.evaluate
    print('renderer:',E("(()=>{const g=__sd.gfx.renderer.getContext(),x=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(x.UNMASKED_RENDERER_WEBGL)})()"), 'chromium',b.version)
    for q in ['low','medium','high','ultra']:
        r=E('''(q)=>{const s=__sd;s.settings.quality=q;s.actions.quality();s.game.start('title');s.frames(5);%s;const t=performance.now();const N=30;for(let i=0;i<N;i++){s.frames(1);%s}const ms=(performance.now()-t)/N;return [s.gfx.particleCount,ms]}'''%(SYNC,SYNC),q)
        print(f'{q:7s} particles={r[0]:6d}  {r[1]:7.1f} ms/frame  ({1000/r[1]:.1f} fps, software GPU)')
    E("__sd.settings.quality='low';__sd.actions.quality()")
    cyc='''(i)=>{const s=__sd,g=s.game;const m=['evo','surv','zen','sandbox','title'][i%5];g.start(m);s.ui.showMode(m);g.level=1;g.input.inside=true;
      if(m==='evo'||m==='surv'){g.spawnBoss(i%3);g.inv=999;}
      for(let k=0;k<120;k++){g.input.px=Math.sin(k/20)*9;g.input.py=Math.cos(k/27)*6;g.input.lmb=k%50<35; if(k%15===0)g.setForm((k/15|0)%7); if(k===60){g.ultCd=0;g.ult();g.dash()} if(g.choosing){g.pick(0);s.ui.closeModal()} s.frames(1,k%12===0)}
      const c=s.gfx.renderer.getContext();c.readPixels(0,0,1,1,c.RGBA,c.UNSIGNED_BYTE,new Uint8Array(4))}'''
    cdp=pg.context.new_cdp_session(pg)
    def mem():
        cdp.send('HeapProfiler.collectGarbage'); i=E('__sd.info()'); h=cdp.send('Runtime.getHeapUsage')['usedSize']/1e6
        return f"heap={h:.1f}MB geometries={i['geo']} textures={i['tex']} dom={E('document.getElementsByTagName(\"*\").length')}"
    for i in range(60):
        E(cyc,i)
        if i%10==9: print('after',i+1,'mode cycles:',mem(),flush=True)
    # sustained session, game logic only
    r=E('''()=>{const s=__sd,g=s.game;g.start('surv');const t0=performance.now();let max=0;const N=60*60*30;for(let k=0;k<N;k++){g.inv=999;g.input.px=g.x+Math.sin(k/90)*9;g.input.py=g.y+Math.cos(k/130)*7;g.input.inside=true;if(g.choosing){g.pick(0);s.ui.closeModal()}g.update(1/60);if(g.ents.length>max)max=g.ents.length}return {ms:(performance.now()-t0)/N,max,level:g.level,ents:g.ents.length}}''')
    print('30 simulated minutes of survival: logic %.3f ms/tick, peak entities %d'%(r['ms'],r['max']), mem())
    print('console:',[e for e in errs if 'ReadPixels' not in e][:8]); b.close()
