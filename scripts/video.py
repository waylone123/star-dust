# Demo video: the real game driven by scripted input, rendered frame by frame (30 fps) and encoded with ffmpeg.
from harness import *
import subprocess, math
OUT=ROOT+'/media/demo.mp4'; os.makedirs(ROOT+'/media',exist_ok=True)
W,H=960,540
with sync_playwright() as p:
    b,pg,errs=open_game(p,W,H,'medium'); E=pg.evaluate
    ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate','30','-i','-','-c:v','libx264','-preset','slow','-crf','27','-pix_fmt','yuv420p','-movflags','+faststart',OUT],stdin=subprocess.PIPE)
    cdp=pg.context.new_cdp_session(pg)
    import base64
    n=[0]
    def cap(sec,mouse=None,each=None):
        N=int(sec*30)
        for i in range(N):
            t=i/30
            if mouse: x,y=mouse(t); E('__sd.pointer(%f,%f)'%(x,y))
            if each: each(i)
            E('__sd.capture(2)')
            ff.stdin.write(base64.b64decode(cdp.send('Page.captureScreenshot',{'format':'jpeg','quality':90})['data'])); n[0]+=1
        print('frames',n[0],flush=True)
    circle=lambda r,s,cx=480,cy=270: (lambda t:(cx+r*math.cos(t*s),cy+r*.6*math.sin(t*s)))
    # 1 title
    E('__sd.frames(40)'); cap(3,circle(190,2.6))
    E('__sd.game.input.lmb=true'); cap(2,circle(150,1.7)); E('__sd.game.input.lmb=false'); cap(1.5,circle(300,1.2))
    # 2 transition into the game
    E('__sd.settings.tutorialDone=true;__sd.actions.start("evo")'); cap(3.2,lambda t:(480,270))
    # 3 early game: steer, gather, pulse, morph
    def early(i):
        E('(i)=>{const g=__sd.game;if(g.choosing){g.pick(0);__sd.ui.closeModal()}g.input.lmb=(i%75)<50;if(i===90)g.setForm(1);if(i===170)g.setForm(2);if(i===250)g.dash()}',i)
    cap(10,circle(230,1.5),early)
    # 4 evolution into a black hole
    E('(()=>{const g=__sd.game;g.input.lmb=false;g.charge=0;g.level=29;g.stageIdx=5;g.bossesDone=3;g.xp=0;g.pending=0;g.setForm(0);const s=g.stage;g.applyTheme([s.a,s.b,s.c],true)})()'); cap(1.5,circle(130,1.4))
    E('(()=>{const g=__sd.game;g.addXp(g.need()+1);g.pending=0})()'); cap(3.5,circle(130,1.4))
    # 5 boss fight with shield form, repulsion and ultimate
    E('(()=>{const g=__sd.game;g.bossesDone=0;g.xp=-1e9;g.stats.rings=2;g.stats.companions=2;g.inv=999;g.spawnBoss(2);g.setForm(2)})()')
    def boss(i):
        E('(i)=>{const g=__sd.game;g.inv=999;if(i===100){g.ultCd=0;g.ult()}g.input.lmb=(i%70)<50;g.input.rmb=i>190&&i<225}',i)
    cap(9,circle(240,1.1,480,230),boss)
    # 6 zen: text, scatter, regroup
    E('__sd.game.input.lmb=false;__sd.game.input.rmb=false;__sd.game.start("zen");__sd.ui.showMode("zen");__sd.ui.toggleHud()')
    pg.evaluate('__sd.ui.toast=()=>{};document.getElementById("toast").className=""')
    cap(1.5,circle(150,2))
    pg.evaluate('__sd.actions.text("STARDUST")'); E('__sd.ui.showMode("zen")')
    E('window.dispatchEvent(new PointerEvent("pointermove"))')
    def away(i):
        E('__sd.game.input.lmb=false')
    for k in range(int(2.6*30)):
        E('__sd.capture(2)') ; ff.stdin.write(base64.b64decode(cdp.send('Page.captureScreenshot',{'format':'jpeg','quality':90})['data']))
    cap(2.4,lambda t:(120+t*300,270+60*math.sin(t*4)))
    for f in (7,15,10):
        E('__sd.game.setForm(%d)'%f); cap(2.2,circle(60,2))
    ff.stdin.close(); ff.wait(); print('done', OUT, [e for e in errs if 'ReadPixels' not in e][:5]); b.close()
