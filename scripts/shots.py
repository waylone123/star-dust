# Stages specific moments for screenshots (boss fights, late evolution stages, mobile).
from harness import *
S='/home/claude/shots/'
STAGE='''([lv,form,boss,done])=>{const sd=__sd,g=sd.game; g.start('evo'); sd.ui.showMode('evo'); sd.settings.tutorialDone=true;
 g.level=lv; g.stageIdx=[1,5,10,15,20,25,30,40,50].filter(x=>x<=lv).length-1; const s=g.stage; g.applyTheme([s.a,s.b,s.c],true); g.hp=g.maxHp; g.bossesDone=done; g.xp=-1e9; g.inv=999; g.time=600; g.input.inside=true;
 if(boss<0) g.bossesDone=3; g.setForm(form); g.stats.rings=1;}'''
with sync_playwright() as p:
    b,pg,errs=open_game(p); E=pg.evaluate; FR=lambda n:[E('(n)=>{__sd.frames(n);const g=__sd.gfx.renderer.getContext();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4))}',min(15,n-i)) for i in range(0,n,15)]
    def shot(n): pg.wait_for_timeout(600); pg.screenshot(path=S+n+'.png',timeout=120000)
    pg.mouse.move(640,360)
    for name,a,extra in [('boss1',[20,2,0,0],None),('boss2',[30,2,1,1],None),('boss3',[42,0,2,2],None),('blackhole',[32,0,-1,3],None),('galaxy_stage',[42,1,-1,3],None),('star',[22,0,-1,3],'ult')]:
        E(STAGE,a); FR(100)
        pg.mouse.move(760,400); FR(420 if a[2]>=0 else 320)
        if extra: E('__sd.game.ultCd=0; __sd.game.ult()'); FR(60)
        shot(name)
    E('__sd.game.start("zen"); __sd.ui.showMode("zen")'); FR(60)
    pg.fill('#textin','STARDUST'); pg.click('[data-act=text]'); FR(260); shot('zen_text')
    for i,n in [(1,'zen_galaxy'),(7,'zen_dna'),(15,'zen_disc')]: E('__sd.game.setForm(%d)'%i); FR(200); shot(n)
    print([e for e in errs if 'ReadPixels' not in e][:8]); b.close()
    b,pg,errs=open_game(p,390,844,'low',has_touch=True,is_mobile=True,device_scale_factor=2); E=pg.evaluate; FR=lambda n:[E('(n)=>{__sd.frames(n);const g=__sd.gfx.renderer.getContext();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4))}',min(15,n-i)) for i in range(0,n,15)]
    FR(150); pg.wait_for_timeout(500); pg.screenshot(path=S+'m_title.png')
    pg.tap('[data-go=evo]'); FR(260)
    cdp=pg.context.new_cdp_session(pg)
    T=lambda t,pts:cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':pts})
    E('__sd.game.xp=-1e9;__sd.game.pending=0;__sd.game.choosing=false;__sd.ui.closeModal()'); x0=E('__sd.game.x'); T('touchStart',[{'x':200,'y':430,'id':1}]); T('touchMove',[{'x':320,'y':330,'id':1}]); FR(50)
    pg.wait_for_timeout(400); FR(60)
    print('touch: moved',E('__sd.game.x')-x0>1,'longpress gravity',E('__sd.game.input.lmb'),end=' ')
    T('touchEnd',[]); FR(5); print('released',not E('__sd.game.input.lmb'))
    E('__sd.game.choosing=false;__sd.game.pending=0;__sd.game.xp=-1e9;__sd.ui.closeModal();__sd.game.energy=100;__sd.game.dashCd=0')
    pg.tap('#t-dash'); print('touch dash',E('__sd.game.dashCd')>0); E('__sd.game.ultCd=0'); pg.tap('#t-ult'); print('touch ult',E('__sd.game.ultCd')>0)
    f=E('__sd.game.form'); pg.tap('#t-form'); print('touch form',E('__sd.game.form')!=f)
    z=E('__sd.game.zoom'); T('touchStart',[{'x':150,'y':400,'id':1},{'x':250,'y':500,'id':2}]); T('touchMove',[{'x':100,'y':350,'id':1},{'x':300,'y':550,'id':2}]); T('touchEnd',[]); print('pinch zoom',E('__sd.game.zoom')!=z)
    FR(100); pg.wait_for_timeout(500); pg.screenshot(path=S+'m_game.png')
    print([e for e in errs if 'ReadPixels' not in e][:8]); b.close()
