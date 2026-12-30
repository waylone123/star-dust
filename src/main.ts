import * as THREE from 'three';
import { Gfx, QUALITY, QName } from './gfx';
import { Sound } from './audio';
import { Game, Mode } from './game';
import { UI } from './ui';
import { settings, saveSettings, isTouch, T, UPGRADES } from './data';
import './style.css';

const canvas = document.getElementById('c') as HTMLCanvasElement;
function fatal(msg: string) { document.getElementById('ui')!.innerHTML = `<div class="screen dim"><div class="box"><h3>STARDUST</h3><p class="lead">${msg}</p></div></div>`; }

function boot() {
  let gfx: Gfx;
  try { gfx = new Gfx(canvas); } catch { return fatal(T('此游戏需要 WebGL2。请使用新版 Chrome / Edge / Safari / Firefox 并开启硬件加速。', 'WebGL2 is required. Use a recent browser with hardware acceleration.')); }
  if (!gfx.renderer.extensions.has('EXT_color_buffer_float')) return fatal(T('当前设备不支持浮点渲染目标，无法运行 GPU 粒子。', 'This device lacks float render targets needed for GPU particles.'));

  const snd = new Sound(settings);
  const game = new Game(gfx, snd);

  // ---- quality
  const autoStart = (): QName => {
    const gl = gfx.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '');
    if (/swiftshader|llvmpipe|software/i.test(name)) return 'low';
    if (isTouch) return (navigator.hardwareConcurrency || 4) >= 8 ? 'medium' : 'low';
    if (/rtx|radeon rx|apple m[2-9]/i.test(name)) return 'high';
    return (navigator.hardwareConcurrency || 4) >= 8 ? 'high' : 'medium';
  };
  const applyQuality = () => {
    gfx.dprScale = 1;
    gfx.setQuality(settings.quality === 'auto' ? autoStart() : settings.quality);
    gfx.setTrails(settings.trails);
  };

  const camPos = { x: 0, y: 0, d: 24 };
  let shakeT = 0;
  const lensList: { x: number; y: number; r: number; s: number }[] = [];
  const v3 = new THREE.Vector3(), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), ndc = new THREE.Vector2();
  const ptr = { sx: window.innerWidth / 2, sy: window.innerHeight / 2, inside: false, lx: 0, ly: 0 };

  let lastMode: Mode = 'title';
  const actions = {
    start(m: Mode) { snd.unlock(); ui.closeModal(); ui.resetTut(); lastMode = m; game.paused = false; game.intro(m); ui.showMode('intro'); },
    menu() { ui.hidden && ui.toggleHud(); game.paused = false; game.start('title'); ui.build(); },
    restart() { ui.closeModal(); game.paused = false; game.start(lastMode); ui.showMode(lastMode); ui.resetTut(); },
    resume() { if (!game.paused) return; game.paused = false; snd.resume(); ui.closeModal(); },
    pause() { if (game.mode === 'title' || game.mode === 'intro' || game.over || game.choosing) return; game.paused = true; game.input.lmb = game.input.rmb = false; snd.chargeSet(0); snd.setDrone(0); ui.pauseMenu(); },
    quality() { applyQuality(); }, audio() { snd.apply(); },
    fullscreen() { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.().catch(() => ui.toast(T('当前环境不允许全屏', 'Fullscreen is not allowed here'))); },
    lang() { ui.build(); },
    text(s: string) { makeText(s); if (game.form === 18) { game.prevForm = 18; game.mix = 1; } else game.setForm(18); ui.zenPanel(); },
    screenshot() {},
  };
  applyQuality();
  const ui = new UI(game, actions);
  game.start('title');

  game.emit = (e, d) => {
    if (e === 'levelup') ui.levelUp();
    else if (e === 'banner') ui.banner(d.t, d.s, d.warn, d.evo);
    else if (e === 'cinema') ui.cinema(d);
    else if (e === 'toast') ui.toast(d);
    else if (e === 'over') ui.results(d.win, d.record);
    else if (e === 'tut') ui.tutEvent(d);
    else if (e === 'form') { ui.tutEvent('form'); if (game.mode === 'zen') ui.zenPanel(); }
    else if (e === 'playing') { ui.showMode(d); camPos.x = camPos.y = 0; }
  };

  /** rasterise text and give every particle a lit pixel as its target */
  function makeText(text: string) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    let size = 180; x.textAlign = 'center'; x.textBaseline = 'middle';
    do { x.font = `700 ${size}px "Inter","PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`; size -= 6; } while (x.measureText(text).width > 980 && size > 20);
    x.fillStyle = '#fff'; x.fillText(text, 512, 132);
    const data = x.getImageData(0, 0, 1024, 256).data, lit: number[] = [];
    for (let py = 0; py < 256; py += 2) for (let px = 0; px < 1024; px += 2) if (data[(py * 1024 + px) * 4 + 3] > 120) lit.push(px, py);
    if (!lit.length) lit.push(512, 128);
    const arr = gfx.textTex.image.data as unknown as Float32Array;
    const span = window.innerWidth / window.innerHeight < 1 ? 5.2 : 7.4;
    for (let i = 0; i < arr.length; i += 4) {
      const k = Math.floor(Math.random() * (lit.length / 2)) * 2;
      arr[i] = ((lit[k] + Math.random() * 2 - 512) / 512) * span / 1; arr[i + 1] = (-(lit[k + 1] + Math.random() * 2 - 132) / 512) * span; arr[i + 2] = (Math.random() - 0.5) * 0.3;
    }
    // formation radius scales targets, so normalise by it
    const r = window.innerHeight > window.innerWidth ? 1.1 : 2.2;
    for (let i = 0; i < arr.length; i += 4) { arr[i] *= 1.25 / r; arr[i + 1] *= 1.25 / r; }
    gfx.textTex.needsUpdate = true;
  }
  const rebuildText = applyQuality;
  void rebuildText;

  // ---- input
  const pointers = new Map<number, { x: number; y: number; t: number }>();
  let pinch = 0, holdTimer = 0, drag: { x: number; y: number; px: number; py: number } | null = null;
  const world = (sx: number, sy: number) => { ndc.set((sx / window.innerWidth) * 2 - 1, -(sy / window.innerHeight) * 2 + 1); ray.setFromCamera(ndc, gfx.camera); return ray.ray.intersectPlane(plane, v3); };
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault(); snd.unlock(); canvas.setPointerCapture?.(e.pointerId);
    (document.activeElement as HTMLElement)?.blur?.();
    ptr.sx = e.clientX; ptr.sy = e.clientY; ptr.inside = true;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() });
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); game.input.lmb = false; game.charge = 0; game.holding = false; clearTimeout(holdTimer); return; }
    if (game.mode === 'sandbox' && game.tool) {
      const w = world(e.clientX, e.clientY); if (!w) return;
      if (e.button === 2) game.removeNear(w.x, w.y); else game.place(game.tool, w.x, w.y);
      return;
    }
    if (e.pointerType === 'touch') { drag = { x: e.clientX, y: e.clientY, px: ptr.sx, py: ptr.sy }; holdTimer = window.setTimeout(() => (game.input.lmb = true), 220); }
    else if (e.button === 0) game.input.lmb = true;
    else if (e.button === 2) game.input.rmb = true;
  });
  window.addEventListener('pointermove', (e) => {
    const onUI = e.target !== canvas && !pointers.has(e.pointerId);
    if (!onUI) { ptr.sx = e.clientX; ptr.sy = e.clientY; }
    ptr.inside = !onUI;
    const p = pointers.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; }
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) game.zoom = Math.min(1.7, Math.max(0.6, game.zoom * pinch / d)); pinch = d; }
  });
  const up = (e: PointerEvent) => {
    pointers.delete(e.pointerId); clearTimeout(holdTimer); pinch = 0; drag = null;
    if (e.pointerType === 'touch') { if (!pointers.size) { game.input.lmb = false; if (game.mode === 'title') ptr.inside = false; } }
    else if (e.button === 0) game.input.lmb = false; else if (e.button === 2) game.input.rmb = false;
  };
  window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('pointerleave', () => (ptr.inside = false));
  window.addEventListener('wheel', (e) => { if ((e.target as HTMLElement).closest?.('.side,#modal')) return; game.zoom = Math.min(1.7, Math.max(0.6, game.zoom * Math.exp(e.deltaY * 0.001))); }, { passive: true });
  window.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    snd.unlock();
    const k = e.code;
    if (['Escape','KeyP','KeyK'].includes(k) && document.querySelector('#modal:not([hidden]) .manual')) {
      e.preventDefault(); if (!e.repeat) game.paused ? ui.pauseMenu() : ui.closeModal(); return;
    }
    if (k === 'KeyK' && !e.repeat && !e.ctrlKey && !e.metaKey && !game.choosing && !game.over && game.mode !== 'intro') {
      if (game.mode !== 'title' && !game.paused) actions.pause();
      ui.guide(); return;
    }
    if (k === 'Space') e.preventDefault();
    if (e.repeat) return;
    if (k === 'Escape' || k === 'KeyP') { if (game.paused) actions.resume(); else if (game.mode === 'title') ui.closeModal(); else actions.pause(); return; }
    if (k === 'KeyF') return actions.fullscreen();
    if (k === 'Backquote') { settings.debug = !settings.debug; saveSettings(); return; }
    if (game.choosing) { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(k); if (i >= 0) { game.pick(i); ui.closeModal(); } return; }
    if (game.mode === 'title' || game.mode === 'intro' || game.paused) return;
    if (k === 'KeyH') ui.toggleHud();
    else if (k === 'Space') game.dash();
    else if (k === 'KeyQ') game.cycle(-1);
    else if (k === 'KeyE') game.cycle(1);
    else if (k === 'KeyR') game.ult();
    else if (/^Digit[1-7]$/.test(k)) game.setForm(+k[5] - 1);
  });
  const lose = () => { game.input.lmb = game.input.rmb = false; pointers.clear(); if (game.mode !== 'title' && game.mode !== 'intro' && !game.paused) actions.pause(); snd.suspend(); acc = 0; };
  window.addEventListener('blur', lose);
  document.addEventListener('visibilitychange', () => { if (document.hidden) lose(); else { last = performance.now(); snd.resume(); } });
  window.addEventListener('focus', () => snd.resume());
  window.addEventListener('resize', () => gfx.resize());
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fatal(T('图形上下文丢失，请刷新页面。', 'Graphics context lost. Please reload.')); });

  // ---- loop: fixed-step simulation, interpolation-free (particles integrate on the same step)
  const STEP = 1 / 60;
  let last = performance.now(), acc = 0, fpsAcc = 0, fpsN = 0, fps = 60, slowT = 0, fastT = 0, cpuMs = 0, frameMs = 16.7;

  function step() {
    const inp = game.input;
    let sx = ptr.sx, sy = ptr.sy;
    // gentle demo drift on the title screen when no pointer is present
    const w = world(sx, sy);
    if (w) {
      const nx = w.x, ny = w.y;
      const k = 0.35;
      inp.pvx += ((ptr.inside ? (nx - ptr.lx) / STEP : 0) - inp.pvx) * k; inp.pvy += ((ptr.inside ? (ny - ptr.ly) / STEP : 0) - inp.pvy) * k;
      ptr.lx = nx; ptr.ly = ny; inp.px = nx; inp.py = ny;
    }
    inp.inside = ptr.inside;
    if (game.mode === 'zen') game.energy = 100;
    game.update(STEP);
    if (!game.paused && !game.choosing) { game.syncParticles(); gfx.simulate(STEP * (game.mode === 'sandbox' ? game.sb.timeScale : game.slowmo > 0 ? 0.5 : 1), game.clock); }
  }

  function frameCamera(dt: number) {
    const aspect = window.innerWidth / window.innerHeight;
    const g = game;
    let d = g.combat ? 29 + (g.stage.cam - 29) * 0.5 : g.mode === 'title' ? 23 : g.mode === 'sandbox' ? 40 : 24;
    let tx = g.combat ? g.x + g.vx * 0.18 : 0, ty = g.combat ? g.y + g.vy * 0.18 : 0;
    d *= g.zoom * (1 + (settings.reduceMotion ? 0 : g.zoomKick));
    if (aspect < 1) d *= Math.min(1.7, Math.pow(1 / aspect, 0.65));
    if (g.boss) { d *= 1.14; const p = g.boss; tx += (p.x - tx) * 0.22; ty += (p.y - ty) * 0.22; }
    if (g.deathT >= 0) d *= 1 + g.deathT * 0.14;
    let rate = 2.2;
    if (g.evoT >= 0 && g.combat) { const t = g.evoT; if (!settings.reduceMotion) d *= t < 1.9 ? 1 - 0.5 * Math.min(1, (t / 1.7) ** 2) : 1 + 0.45 * Math.sin(Math.min(1, (t - 1.9) / 1.7) * Math.PI); rate = t > 1.9 && t < 2.3 ? 11 : 5; tx = g.x; ty = g.y; }
    if (g.mode === 'intro') { const t = g.introT; d = t < 0.9 ? 23 - 19 * Math.pow(t / 0.9, 2) : t < 1.8 ? 4 + 22 * Math.sin(Math.min(1, (t - 0.9) / 0.9) * Math.PI / 2) : 26 + (g.stage.cam - 26) * Math.min(1, t - 1.8); if (aspect < 1) d *= 1.3; rate = 14; }
    const k = 1 - Math.exp(-dt * rate);
    camPos.d += (d - camPos.d) * k;
    const f = 1 - Math.exp(-dt * 5);
    camPos.x += (tx - camPos.x) * f; camPos.y += (ty - camPos.y) * f;
    const tilt = settings.reduceMotion ? 0.12 : 0.26 + Math.sin(g.clock * 0.13) * 0.025;
    shakeT += dt;
    const sh = settings.shake && !settings.reduceMotion ? g.shake * g.shake * camPos.d * 0.012 : 0;
    const ox = Math.sin(shakeT * 61) * sh, oy = Math.cos(shakeT * 47) * sh;
    gfx.camera.position.set(camPos.x + ox, camPos.y + oy - Math.sin(tilt) * camPos.d, Math.cos(tilt) * camPos.d);
    gfx.camera.lookAt(camPos.x + ox, camPos.y + oy, 0);
    gfx.camera.updateMatrixWorld();
  }

  function draw(dt: number) {
    frameCamera(dt);
    game.viewH = camPos.d * Math.tan((gfx.camera.fov * Math.PI) / 360); game.viewW = game.viewH * gfx.camera.aspect;
    const tags: { x: number; y: number; n: string; you?: boolean; dmg?: boolean }[] = [];
    if (game.combat && !game.over && !game.choosing && !game.paused && game.deathT < 0 && game.evoT < 0) {
      const at = (x: number, y: number) => { v3.set(x, y, 0).project(gfx.camera); return { x: (v3.x + 1) / 2 * window.innerWidth, y: (1 - v3.y) / 2 * window.innerHeight }; };
      tags.push({ ...at(game.x, game.y - Math.max(1.5, game.coreR * 2.1) - 0.9), n: T('你', 'YOU'), you: true });
      for (const e of game.ents) if (e.weak >= 0 && tags.length < 5) tags.push({ ...at(e.x, e.y + e.r * 2 + 1), n: String(e.weak + 1) });
      for (const p of game.pops) tags.push({ ...at(p.x, p.y), n: p.n, dmg: true });
    }
    ui.tags(tags);
    game.draw();
    const fu = gfx.final.uniforms;
    fu.uFade.value = game.evoT >= 0 && game.evoT < 1.9 ? 1 - 0.6 * Math.max(0, Math.min(1, (game.evoT - 1.2) / 0.4)) : 1;
    fu.uHurt.value = game.hurtFlash * (settings.lowFlash ? 0.4 : 1) + (game.combat && game.hp < game.maxHp * 0.25 && game.deathT < 0 ? 0.25 : 0);
    fu.uWarp.value = settings.reduceMotion ? 0 : game.warp;
    fu.uFlash.value = game.flash * (settings.lowFlash ? 0.25 : 1);
    fu.uDistort.value = settings.reduceMotion ? 0 : game.charge * 0.7 + (game.evoT >= 0 ? (game.evoT < 1.9 ? game.evoT * 0.8 : Math.max(0, 3.2 - game.evoT) * 2) : 0);
    fu.uBloom.value = (game.mode === 'sandbox' ? game.sb.bloom : 0.72) * (settings.lowFlash ? 0.7 : 1);
    game.lenses(lensList);
    const L = fu.uLens.value as THREE.Vector4[];
    for (let i = 0; i < 4; i++) {
      const l = lensList[i];
      if (!l) { L[i].w = 0; continue; }
      v3.set(l.x, l.y, 0).project(gfx.camera);
      const h = 2 * camPos.d * Math.tan((gfx.camera.fov * Math.PI) / 360);
      L[i].set((v3.x + 1) / 2, (v3.y + 1) / 2, l.r / h, l.s);
    }
    gfx.render(game.clock, camPos.x, camPos.y);
  }

  function advance(dt: number) {
    const t0 = performance.now();
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 4) { step(); acc -= STEP; n++; }
    if (n === 4) acc = 0;
    cpuMs += (performance.now() - t0 - cpuMs) * 0.05;
    draw(dt);
    ui.update(dt);
    snd.setDrone(game.paused ? 0 : (game.combat && game.stageIdx === 6 ? 0.06 : 0) + (game.ents.some((e) => e.k === 'hole') || game.boss?.type === 2 || game.placed.some((p) => p.type === 'hole') ? 0.1 : 0));
  }

  function monitor(raw: number) {
    frameMs += (raw * 1000 - frameMs) * 0.05;
    fpsAcc += raw; fpsN++;
    if (fpsAcc < 0.5) return;
    fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0;
    if (settings.quality === 'auto' && !game.paused) {
      slowT = fps < 46 ? slowT + 0.5 : 0; fastT = fps > 57 ? fastT + 0.5 : 0;
      if (slowT >= 2.5) { // drop particles and effect resolution first
        slowT = 0;
        if (gfx.activeRows > gfx.size * 0.45) { gfx.activeRows = Math.floor(gfx.activeRows * 0.75); gfx.applyRows(); }
        else if (gfx.dprScale > 0.55) { gfx.dprScale -= 0.15; gfx.resize(); }
      }
      if (fastT >= 8) { fastT = 0; if (gfx.dprScale < 1) { gfx.dprScale = Math.min(1, gfx.dprScale + 0.15); gfx.resize(); } else if (gfx.activeRows < gfx.size) { gfx.activeRows = Math.min(gfx.size, Math.ceil(gfx.activeRows * 1.2)); gfx.applyRows(); } }
    }
    const info = gfx.renderer.info;
    ui.debug(`FPS ${fps.toFixed(0)}  frame ${frameMs.toFixed(1)}ms  sim+logic ${cpuMs.toFixed(2)}ms\nquality ${settings.quality}→${gfx.quality}  particles ${gfx.particleCount}  dpr ${gfx.renderer.getPixelRatio().toFixed(2)}\nentities ${game.ents.length}  geometries ${info.memory.geometries}  textures ${info.memory.textures}`);
  }

  let manual = false;
  function loop(now: number) {
    requestAnimationFrame(loop);
    if (manual) return;
    const raw = Math.min(0.25, (now - last) / 1000); last = now;
    advance(Math.min(raw, 0.066));
    monitor(raw);
  }
  requestAnimationFrame(loop);

  // test hook: deterministic stepping used by the automated acceptance tests and video capture
  (window as any).__sd = {
    game, gfx, ui, actions, settings, UP: UPGRADES,
    manual(v: boolean) { manual = v; last = performance.now(); },
    pointer(x: number, y: number) { ptr.sx = x; ptr.sy = y; ptr.inside = true; },
    frames(n: number, render = true) { for (let i = 0; i < n; i++) { if (render) advance(STEP); else { game.update(STEP); ui.update(STEP); } } },
    capture(n: number) { for (let i = 0; i < n; i++) { step(); ui.update(STEP); } draw(n * STEP); },
    info: () => ({ fps, frameMs, cpuMs, particles: gfx.particleCount, quality: gfx.quality, geo: gfx.renderer.info.memory.geometries, tex: gfx.renderer.info.memory.textures }),
  };
}
void saveSettings; void QUALITY;
boot();
