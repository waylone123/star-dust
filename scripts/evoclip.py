# Short clip of the evolution cinematic (frame by frame, silent).
from harness import *
import subprocess, base64
os.makedirs(ROOT+'/media',exist_ok=True)
with sync_playwright() as p:
    b,pg,errs=open_game(p,960,540,'medium'); E=pg.evaluate; cdp=pg.context.new_cdp_session(pg)
    E('__sd.settings.tutorialDone=true;__sd.game.start("evo");__sd.ui.showMode("evo")'); E('__sd.pointer(480,270)')
    E('(()=>{const g=__sd.game;g.level=29;g.stageIdx=5;g.bossesDone=3;g.inv=1e9;const s=g.stage;g.applyTheme([s.a,s.b,s.c],true)})()'); E('__sd.frames(60)')
    ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate','30','-i','-','-c:v','libx264','-crf','27','-pix_fmt','yuv420p','-movflags','+faststart',ROOT+'/media/evolution.mp4'],stdin=subprocess.PIPE)
    for i in range(165):
        if i==24: E('(()=>{const g=__sd.game;g.addXp(g.need()+1);g.pending=0})()')
        E('__sd.capture(2)'); ff.stdin.write(base64.b64decode(cdp.send('Page.captureScreenshot',{'format':'jpeg','quality':90})['data']))
    ff.stdin.close(); ff.wait(); print([e for e in errs if 'ReadPixels' not in e][:5]); b.close()
