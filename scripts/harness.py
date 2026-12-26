import os, sys, json, time
from playwright.sync_api import sync_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL=os.environ.get('SD_URL','file://'+ROOT+'/dist/index.html')
ARGS=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--autoplay-policy=no-user-gesture-required","--enable-precise-memory-info"]
def open_game(p, w=1280, h=720, quality='medium', **ctx):
    b=p.chromium.launch(args=ARGS)
    c=b.new_context(viewport={'width':w,'height':h}, **ctx)
    pg=c.new_page(); errs=[]
    pg.on('console', lambda m: errs.append(m.type+': '+m.text) if m.type in ('error','warning') else None)
    pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
    pg.add_init_script("if(!localStorage.getItem('stardust.settings')){localStorage.setItem('stardust.settings',JSON.stringify({quality:'%s'}))}"%quality)
    pg.goto(URL); pg.wait_for_function('window.__sd'); pg.evaluate('__sd.manual(true)')
    return b,pg,errs
