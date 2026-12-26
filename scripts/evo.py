# Screenshots along the evolution cinematic.
from harness import *
with sync_playwright() as p:
    b,pg,errs=open_game(p); E=pg.evaluate
    def FR(n):
        for i in range(0,n,6): E('(n)=>{__sd.frames(n);const g=__sd.gfx.renderer.getContext();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4))}',min(6,n-i))
    E('__sd.settings.tutorialDone=true;__sd.game.start("evo");__sd.ui.showMode("evo")'); E('__sd.pointer(640,360)')
    E('(()=>{const g=__sd.game;g.level=19;g.stageIdx=3;g.bossesDone=3;g.inv=1e9;const s=g.stage;g.applyTheme([s.a,s.b,s.c],true)})()'); FR(90)
    E('(()=>{const g=__sd.game;g.addXp(g.need()+1);g.pending=0})()')
    t=0
    for f in (60,104,122,145,190,240):
        FR(f-t); t=f; pg.wait_for_timeout(500); pg.screenshot(path=f'/home/claude/shots/evo_{f}.png',timeout=120000)
    print('after', E('[__sd.game.evoT, document.getElementById("ui").className]'), [e for e in errs if 'ReadPixels' not in e][:6]); b.close()
