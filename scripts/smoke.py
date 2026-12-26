from harness import *
S='/home/claude/shots/'
with sync_playwright() as p:
    b,pg,errs=open_game(p)
    t=time.time(); pg.evaluate('__sd.frames(90)'); print('90 frames',time.time()-t)
    pg.screenshot(path=S+'title.png')
    pg.click('[data-go=evo]'); pg.evaluate('__sd.frames(200)')
    pg.evaluate('__sd.pointer(800,300)'); pg.evaluate('__sd.frames(100)')
    pg.screenshot(path=S+'evo.png')
    print(pg.evaluate('({m:__sd.game.mode,x:__sd.game.x,lv:__sd.game.level,hp:__sd.game.hp,n:__sd.game.ents.length,info:__sd.info()})'))
    print(errs[:10]); b.close()
