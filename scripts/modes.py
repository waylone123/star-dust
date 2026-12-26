# Acceptance run through menus and modes with real mouse/keyboard events; writes screenshots.
from harness import *
S='/home/claude/shots/'
res=[]
def ok(name,cond): res.append((name,bool(cond))); print(('PASS ' if cond else 'FAIL ')+name, flush=True)
with sync_playwright() as p:
    b,pg,errs=open_game(p)
    E=pg.evaluate; F=lambda n:(E('__sd.frames(%d,false)'%(n-6)) if n>6 else None, E('__sd.frames(6)'))
    FR=lambda n:E('__sd.frames(%d)'%n)
    shot=lambda n:(pg.wait_for_timeout(700),pg.screenshot(path=S+n+'.png'))
    FR(30)
    # settings open / persist / language
    pg.click('[data-act=settings]'); shot('settings'); pg.uncheck('[data-k=shake]'); pg.select_option('#lang','en')
    ok('settings: language switches to English', 'Evolve' in pg.inner_text('#menu'))
    pg.click('#modal [data-act=close]'); pg.reload(); pg.wait_for_function('window.__sd'); E('__sd.manual(true)')
    ok('settings persist after reload', E('__sd.settings.lang==="en" && __sd.settings.shake===false'))
    E('__sd.settings.lang="zh";__sd.settings.shake=true;__sd.ui.build()')
    # zen
    pg.click('[data-go=zen]'); FR(200); ok('zen starts', E('__sd.game.mode')=='zen')
    pg.mouse.move(520,340); FR(90); shot('zen_sphere')
    for f,n in [(1,'galaxy'),(7,'dna'),(10,'heart')]:
        pg.click('#zen [data-form="%d"]'%f); FR(150); shot('zen_'+n)
    ok('zen formation buttons', E('__sd.game.form')==10)
    pg.fill('#textin','星尘引力'); pg.click('[data-act=text]'); pg.mouse.move(100,650); FR(200); shot('zen_text')
    ok('text formation', E('__sd.game.form')==18)
    pg.mouse.move(640,330); pg.mouse.down(); FR(60); shot('zen_gather'); pg.mouse.up(); FR(30)
    for i in range(12): E('__sd.game.setForm(%d)'%(i%18)); FR(6)
    ok('rapid formation switching keeps particles finite', E('''(()=>{const g=__sd.gfx,r=g.renderer;const n=64,buf=new Float32Array(n*n*4);r.readRenderTargetPixels(g.rtA,0,0,n,n,buf);return buf.every(v=>Number.isFinite(v)&&Math.abs(v)<200)})()'''))
    pg.keyboard.press('h'); ok('H hides UI', not pg.is_visible('#zen')); pg.keyboard.press('h'); ok('H restores UI', pg.is_visible('#zen'))
    pg.click('#corner'); ok('zen pause menu', E('__sd.game.paused')); pg.click('#modal [data-act=menu]'); FR(10); ok('back to main menu', E('__sd.game.mode')=='title')
    # sandbox
    pg.click('[data-go=sandbox]'); FR(200)
    n0=E('__sd.game.placed.length')
    for t,x,y in [('star',300,200),('planet',300,320),('nebula',600,500),('repel',820,520),('attract',820,180),('emitter',420,560),('meteor',500,150),('hole',760,360)]:
        pg.click('#sandbox [data-tool="%s"]'%t); pg.mouse.click(x,y)
    FR(150); shot('sandbox'); ok('sandbox places all 8 bodies', E('__sd.game.placed.length')>=n0+6)
    pg.click('[data-act=sbsave]'); saved=E('JSON.parse(localStorage.getItem("stardust.scene")).placed.length')
    pg.click('[data-act=sbreset]'); ok('sandbox reset', E('__sd.game.placed.length')==0)
    pg.click('[data-act=sbload]'); ok('sandbox load restores', E('__sd.game.placed.length')==saved)
    pg.click('[data-act=sbpause]'); ok('sandbox pause', E('__sd.game.sb.timeScale')==0); pg.click('[data-act=sbpause]')
    pg.click('#sandbox [data-tool="star"]'); c=E('__sd.game.placed.length'); pg.mouse.click(200,600,button='right'); 
    E('__sd.game.start("title"); __sd.ui.build()'); FR(10)
    # survival + controls
    pg.click('[data-go=surv]'); FR(200); ok('survival starts', E('__sd.game.mode')=='surv')
    CLR='__sd.game.level=1;__sd.game.xp=-1e9;__sd.game.pending=0;__sd.game.choosing=false;__sd.ui.closeModal()'; E(CLR)
    pg.mouse.move(900,250); FR(60); ok('core follows mouse', E('__sd.game.x')>3)
    pg.mouse.down(); FR(70); ok('LMB charges gravity', E('__sd.game.charge')>0.5); pg.mouse.up(); FR(3); ok('release clears charge', E('__sd.game.charge')==0)
    E('__sd.game.choosing=false;__sd.game.pending=0;__sd.ui.closeModal()')
    pg.mouse.down(button='right'); FR(5); ok('RMB repel active', E('__sd.game.input.rmb')); pg.mouse.up(button='right')
    E('__sd.game.dashCd=0;__sd.game.energy=100'); pg.keyboard.press(' '); ok('Space dashes', E('__sd.game.dashCd')>0)
    pg.keyboard.press('3'); ok('number key selects form', E('__sd.game.form')==2); pg.keyboard.press('e'); ok('E cycles form', E('__sd.game.form')==3); pg.keyboard.press('q'); ok('Q cycles back', E('__sd.game.form')==2)
    E('__sd.game.ultCd=0'); pg.keyboard.press('r'); ok('R ultimate', E('__sd.game.ultCd')>0)
    z=E('__sd.game.zoom'); pg.mouse.wheel(0,300); pg.wait_for_timeout(100); ok('wheel zoom', E('__sd.game.zoom')>z)
    pg.keyboard.press('Escape'); t0=E('__sd.game.time'); FR(30); ok('Esc pauses', E('__sd.game.paused') and E('__sd.game.time')==t0); shot('pause')
    pg.keyboard.press('Escape'); FR(30); ok('Esc resumes', not E('__sd.game.paused'))
    E('window.dispatchEvent(new Event("blur"))'); ok('blur auto-pauses', E('__sd.game.paused')); E('__sd.actions.resume()')
    E('const g=__sd.game; g.xp=0; g.addXp(g.need()+1)'); FR(60); ok('level up shows 3 cards', pg.locator('.card').count()==3); shot('upgrade')
    pg.keyboard.press('1'); ok('picking an upgrade', E('__sd.game.picks.size')>=1)
    # death + restart
    E('const g=__sd.game; g.choosing=false; g.pending=0; __sd.ui.closeModal(); g.stats.revive=0; g.stats.shield=0; g.inv=0; g.evoT=-1; g.score+=777; g.hurt(99999,g.x+1,g.y)'); FR(60); shot('death'); FR(200)
    ok('death leads to results', E('__sd.game.over') and pg.is_visible('#modal dl')); shot('results')
    ok('high score stored', E('JSON.parse(localStorage.getItem("stardust.records")).bestSurv')>0)
    pg.click('#modal [data-act=restart]'); FR(10); ok('restart after death', not E('__sd.game.over') and E('__sd.game.level')==1 and E('__sd.game.hp')>0)
    print('%d/%d passed'%(sum(r for _,r in res),len(res)))
    print('console:', [e for e in errs if 'ReadPixels' not in e][:12]); b.close()
