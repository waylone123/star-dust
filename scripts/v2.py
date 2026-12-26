# Checks for the skill/elite/beacon layer, plus screenshots.
from harness import *
with sync_playwright() as p:
    b,pg,errs=open_game(p); E=pg.evaluate
    def FR(n):
        for i in range(0,n,15): E('(n)=>{__sd.frames(n);const g=__sd.gfx.renderer.getContext();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4))}',min(15,n-i))
    E('__sd.settings.tutorialDone=true'); E('__sd.game.start("evo");__sd.ui.showMode("evo")'); E('__sd.pointer(760,330)')
    r=E('''()=>{const g=__sd.game,out=[];g.inv=1e9;
      for(let f=0;f<7;f++){g.ents.length=0;g.energy=100;g.form=f===0?1:0;g.formCd.fill(0);g.x=g.y=0;g.input.px=8;g.input.py=0;
        const e=g.add('rock',5,0,1);e.hp=e.max=1e6;const d=g.add('dust',18,3,.2);d.val=1;const bolt=g.add('bolt',2,3,.4);bolt.vy=-2;g.hp=50;
        g.setForm(f);for(let k=0;k<70;k++)g.update(1/60);
        out.push([f,g.formCd[f]>0, e.hp<1e6||d.dead||g.hp>50||bolt.own||bolt.dead]);}
      g.ents.length=0;g.formCd.fill(0);g.form=0;const el=g.add('seeker',7,0,1.3);el.hp=el.max=500;el.weak=2;g.damage(el,100);const armoured=el.hp>480;g.setForm(2);
      g.combo=45;g.update(1/60);return {skills:out,armoured,broke:el.weak<0,frenzy:g.frenzy>0}}''')
    print(r)
    E('''(()=>{const g=__sd.game;g.start('evo');g.level=32;g.stageIdx=6;const s=g.stage;g.applyTheme([s.a,s.b,s.c],true);g.hp=g.maxHp*.7;g.xp=-1e9;g.inv=1e9;g.bossesDone=3;g.time=300;g.eliteT=1;g.input.inside=true})()''')
    E('__sd.pointer(900,260)'); FR(200); E('__sd.game.formCd[1]=0;__sd.game.setForm(4)'); FR(90)
    pg.wait_for_timeout(500); pg.screenshot(path='/home/claude/shots/v2_late.png',timeout=120000)
    E('__sd.game.formCd.fill(0);__sd.game.setForm(2)'); FR(14); pg.screenshot(path='/home/claude/shots/v2_cast.png',timeout=120000)
    print([e for e in errs if 'ReadPixels' not in e][:6]); b.close()
