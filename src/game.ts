import * as THREE from 'three';
import type { Gfx } from './gfx';
import type { Sound } from './audio';
import { FORMS, SKILLS, STAGES, UPGRADES, SYNERGY, Stats, Upgrade, baseStats, records, settings, write, T, RARITY } from './data';

export type Mode = 'title' | 'intro' | 'evo' | 'surv' | 'zen' | 'sandbox';
export type Kind = 'dust' | 'gold' | 'shard' | 'mote' | 'rock' | 'seeker' | 'anti' | 'hole' | 'sun' | 'trap' | 'nova' | 'bolt' | 'wave' | 'beam';
export type Ent = { k: Kind; x: number; y: number; vx: number; vy: number; r: number; hp: number; max: number; t: number; cd: number; st: number; seed: number;
  val: number; own: boolean; dead: boolean; ax: number; ay: number; hit: number; stun: number; weak: number };
export type Fx = { k: 'line' | 'ring' | 'nebula' | 'flare' | 'pulsar' | 'horizon' | 'spiral' | 'crunch'; x: number; y: number; x2: number; y2: number; t: number; life: number; r: number; c: THREE.Color };
export type Boss = { type: 0 | 1 | 2; x: number; y: number; hp: number; max: number; shield: number; shieldMax: number; t: number; cd: number; cd2: number; ang: number; phase: number;
  dying: number; chargeT: number; vx: number; vy: number; grav: number; parts: { x: number; y: number; r: number }[]; spawnT: number };
export type Placed = { type: string; x: number; y: number; vx: number; vy: number; t: number };
export type Input = { px: number; py: number; pvx: number; pvy: number; lmb: boolean; rmb: boolean; inside: boolean };
export const BOSS_NAMES: [string, string][] = [['吞噬者', 'THE DEVOURER'], ['双生恒星', 'BINARY SUNS'], ['虚空之眼', 'THE VOID']];
export const SANDBOX_TYPES: [string, string, string][] = [['star', '恒星', 'Star'], ['planet', '行星', 'Planet'], ['hole', '黑洞', 'Black hole'], ['attract', '引力中心', 'Attractor'],
  ['repel', '斥力中心', 'Repulsor'], ['nebula', '星云', 'Nebula'], ['meteor', '陨石', 'Meteor'], ['emitter', '发射器', 'Emitter']];
export const THEMES: [number, number, number][] = [[0x6fe4ff, 0x3550c8, 0xffd494], [0xa38bff, 0x4a2fa8, 0xff9ecb], [0xffd494, 0xe0622c, 0xfff1d0], [0x6fffc8, 0x147a8c, 0xe9ff9e], [0xff536b, 0x7a1f6e, 0xffb38a], [0xf2f7ff, 0x7d8fb8, 0x91dfff]];

const C = (h: number) => new THREE.Color(h);
const COL = { dust: C(0x91dfff), gold: C(0xffd494), shard: C(0x4eeaff), rock: C(0xff8a5c), seeker: C(0xff536b), anti: C(0xff4fd8), hole: C(0xa38bff), sun: C(0xffa04d),
  trap: C(0x8a5cff), warn: C(0xff536b), bolt: C(0xff6a5a), friend: C(0x4eeaff), white: C(0xdff4ff), purple: C(0xa38bff), red: C(0xff3550), rift: C(0xb060ff), boss: C(0xff2e48), clone: C(0x7fa8ff) };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const HOSTILE: Partial<Record<Kind, boolean>> = { rock: true, seeker: true, anti: true, hole: true, sun: true, trap: true };
const segDist = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / l, 0, 1);
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
};

export class Game {
  mode: Mode = 'title';
  time = 0; clock = 0;
  // player
  x = 0; y = 0; vx = 0; vy = 0;
  level = 1; xp = 0; mass = 1; hp = 100; energy = 100; score = 0; combo = 0; comboT = 0; kills = 0; bestCombo = 0;
  form = 0; prevForm = 0; mix = 1; morphDur = 1.1;
  charge = 0; holding = false; inv = 0; dashCd = 0; dashT = 0; dashX = 0; dashY = 0; ultCd = 0; shieldCd = 0; hurtFlash = 0;
  moveAng = 0; shieldAng = 0; hit = new Set<Ent>();
  stats: Stats = baseStats(); picks = new Map<string, number>(); pending = 0; choosing = false; chooseDelay = 0; choices: Upgrade[] = [];
  stageIdx = 0; evoT = -1; deathT = -1; over = false; won = false; winT = -1; introT = 0; paused = false;
  ents: Ent[] = []; private pool: Ent[] = []; fx: Fx[] = []; boss: Boss | null = null; bossesDone = 0; bossClock = 180;
  freeze = 0; pops: { x: number; y: number; n: string; t: number }[] = [];
  trail: number[] = []; zoom = 1; zoomKick = 0; shake = 0; slowmo = 0; flash = 0; warp = 0; distort = 0;
  shocks: { x: number; y: number; r: number; v: number; s: number; life: number }[] = [];
  private spawnT = 0; private waveT = 0; private railT = 0; private novaKills = 0; private eventT = 40; storm = 0; stormAng = 0;
  formCd = [0, 0, 0, 0, 0, 0, 0]; chainN = 0; chainT = 0; lastCast = -1; frenzy = 0; mirrorT = 0; collapseT = 0; eliteT = 24; frenzyCd = 0; viewW = 25; viewH = 14;
  // zen / sandbox
  theme = 0; zenGravity = 1; placed: Placed[] = []; tool = ''; sb = { gravity: 1, timeScale: 1, coreMass: 1, orbit: 1, damping: 1, trail: 1, bloom: 0.75 };
  input: Input = { px: 0, py: 0, pvx: 0, pvy: 0, lmb: false, rmb: false, inside: false };
  emit: (e: string, d?: any) => void = () => {};
  private themeA = C(STAGES[0].a); private themeB = C(STAGES[0].b); private themeC = C(STAGES[0].c);
  private tmp = C(0xffffff);

  constructor(public gfx: Gfx, public snd: Sound) {}

  get stage() { return STAGES[this.stageIdx]; }
  get combat() { return this.mode === 'evo' || this.mode === 'surv'; }
  get maxHp() { return 100 + this.level * 1.5 + this.stats.maxHp; }
  get maxEnergy() { return 100 + this.stats.maxE; }
  get coreR() { return this.mode === 'sandbox' ? 0.55 * Math.cbrt(this.sb.coreMass) : this.mode === 'zen' || this.mode === 'title' ? 0.35 : 0.5 * this.stage.radius + this.level * 0.004; }
  need(l = this.level) { return Math.round(10 + l * 18 + l * l * 1.1); }
  get threat() { return this.mode === 'surv' ? this.time / 480 : clamp((this.level - 1) / 45, 0, 1.2); }

  // ------------------------------------------------------------------ lifecycle
  start(mode: Mode) {
    this.mode = mode;
    for (const e of this.ents) this.pool.push(e);
    this.ents.length = 0; this.fx.length = 0; this.shocks.length = 0; this.boss = null; this.gfx.clearSparks();
    Object.assign(this, { time: 0, level: 1, xp: 0, mass: 1, energy: 100, score: 0, combo: 0, comboT: 0, kills: 0, bestCombo: 0, charge: 0, inv: 3, dashCd: 0, dashT: 0, ultCd: 0,
      shieldCd: 0, pending: 0, choosing: false, chooseDelay: 0, stageIdx: 0, evoT: -1, deathT: -1, over: false, won: false, winT: -1, paused: false, bossesDone: 0, bossClock: 180,
      spawnT: 3, waveT: 0, railT: 0, novaKills: 0, eventT: 45, storm: 0, zoom: 1, slowmo: 0, shake: 0, holding: false, x: 0, y: 0, vx: 0, vy: 0, tool: '' });
    this.stats = baseStats(); this.picks = new Map(); this.hp = this.maxHp; this.trail.length = 0;
    this.form = this.prevForm = 0; this.mix = 1;
    this.freeze = 0; this.pops.length = 0; this.formCd.fill(0); this.chainN = this.chainT = this.frenzy = this.mirrorT = this.collapseT = 0; this.lastCast = -1; this.eliteT = 24; this.frenzyCd = 8;
    this.applyTheme(mode === 'zen' || mode === 'sandbox' || mode === 'title' ? THEMES[this.theme] : [this.stage.a, this.stage.b, this.stage.c], true);
    if (this.combat) for (let i = 0; i < 90; i++) this.spawnDust(i < 30 ? rnd(3, 9) : rnd(6, 26));
    if (mode === 'sandbox') this.loadScene(true);
  }
  applyTheme(t: number[], now = false) {
    this.themeA.set(t[0]); this.themeB.set(t[1]); this.themeC.set(t[2]);
    if (now) { const u = this.gfx.pUni; u.uColA.value.copy(this.themeA); u.uColB.value.copy(this.themeB); u.uColC.value.copy(this.themeC); }
  }

  // ------------------------------------------------------------------ actions
  setForm(f: number) {
    if (this.over || this.deathT >= 0 || this.paused || this.choosing) return;
    if (f === this.form) { if (this.combat) this.cast(f); return; }
    if (this.combat) {
      if (f > 6) return;
      if (f === 6 && this.energy < 25) { this.emit('toast', T('能量不足，无法进入奇点', 'Not enough energy for Singularity')); return; }
    }
    // keep continuity: particles keep their own positions/velocities, only targets blend
    if (this.mix > 0.5 || this.mix >= 1) this.prevForm = this.form;
    this.form = f; this.mix = 0; this.morphDur = f === 6 ? 0.7 : 1.15;
    this.snd.ui(); this.emit('form', f);
    if (this.combat) this.cast(f);
  }
  /** signature skill of a formation. Casting different ones back to back builds a chain multiplier. */
  cast(f: number) {
    if (f > 6 || this.formCd[f] > 0 || this.evoT >= 0 || this.deathT >= 0) return;
    this.chainN = this.chainT > 0 && f !== this.lastCast ? Math.min(4, this.chainN + 1) : 0;
    this.chainT = 3.2; this.lastCast = f; this.formCd[f] = SKILLS[f][4];
    const m = 1 + this.chainN * 0.25, x = this.x, y = this.y, R = this.stage.radius, lv = this.level;
    this.emit('toast', T(SKILLS[f][0], SKILLS[f][1]) + (this.chainN ? `  ·  ${T('连携', 'CHAIN')} ×${m.toFixed(2)}` : ''));
    this.snd.release(0.6); this.zoomKick = 0.05; this.shake = Math.max(this.shake, 0.3 + this.chainN * 0.1);
    this.breakShields(f);
    if (f === 0) { this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.12); this.inv = Math.max(this.inv, 1.5); this.damageArea(x, y, 8, 20 * m, 24, 'skill'); this.ring(x, y, 8, COL.white, 0.6); this.addShock(x, y, 400, 22, 0.5); }
    else if (f === 1) {
      for (const e of this.ents) {
        const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy) + 0.1; if (d > 20) continue;
        if (e.k === 'dust' || e.k === 'gold' || e.k === 'shard' || e.k === 'mote') { e.vx = dx / d * 30; e.vy = dy / d * 30; }
        else if (HOSTILE[e.k] && e.k !== 'hole' && e.k !== 'trap') { e.vx = dx / d * (d - 4.5) * 2.2; e.vy = dy / d * (d - 4.5) * 2.2; e.stun = Math.max(e.stun, 0.8); }
      }
      this.ring(x, y, 22, this.themeA, 0.5); this.addShock(x, y, -500, 20, 0.6, 18);
    }
    else if (f === 2) { const r = 9 + R * 3; this.ring(x, y, r, this.themeC, 0.55); this.ring(x, y, r * 0.8, COL.white, 0.4); this.damageArea(x, y, r, (40 + lv * 2) * m, 14, 'skill'); this.clearBolts(r); this.addShock(x, y, 500, r * 2, 0.5); }
    else if (f === 3) {
      let dx = this.input.px - x, dy = this.input.py - y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const len = 15 + R * 2; this.dashX = dx * len / 0.2; this.dashY = dy * len / 0.2; this.dashT = 0.2; this.inv = Math.max(this.inv, 0.5); this.hit.clear(); this.warp = 1; this.snd.dash();
      const ex = x + dx * len, ey = y + dy * len; this.line(x, y, ex, ey, this.themeA, 0.35, 1.4);
      for (const e of this.ents) if (!e.dead && HOSTILE[e.k] && segDist(e.x, e.y, x, y, ex, ey) < e.r + 2.2) this.damage(e, (55 + lv * 2.5) * m, 'skill');
      if (this.boss) for (const p of this.boss.parts) if (segDist(p.x, p.y, x, y, ex, ey) < p.r + 2.2) { this.damageBoss((60 + lv * 3) * m, 'skill'); break; }
    }
    else if (f === 4) { for (const e of this.ents) if (HOSTILE[e.k] && Math.hypot(e.x - x, e.y - y) < 17) { e.stun = 2.5; e.vx *= 0.1; e.vy *= 0.1; if (e.k === 'seeker' || e.k === 'sun') { e.st = 0; e.cd = 1; } } this.damageArea(x, y, 14, 14 * m, 3, 'skill'); this.clearBolts(14); for (let i = 1; i <= 3; i++) this.ring(x, y, i * 5.5, COL.friend, 0.3 + i * 0.18); if (this.boss) { this.boss.cd += 2.2; this.boss.cd2 += 2.2; } }
    else if (f === 5) { this.mirrorT = 3 + this.stats.guard; this.inv = Math.max(this.inv, 0.4); }
    else { this.collapseT = 0.9; this.inv = Math.max(this.inv, 1); this.ring(x, y, 14, COL.purple, 0.9); }
    if (this.chainN >= 2) { this.score += 300 * this.chainN; this.ring(x, y, 4 + this.chainN * 2, COL.gold, 0.6); this.energy = Math.min(this.maxEnergy, this.energy + 12); }
    this.emit('tut', 'form');
  }
  /** elites carry a numbered shield: casting that number shatters it */
  private breakShields(f: number) {
    for (const e of this.ents) {
      if (e.dead || e.weak !== f || Math.hypot(e.x - this.x, e.y - this.y) > 24) continue;
      e.weak = -1; e.stun = 2.5; this.line(this.x, this.y, e.x, e.y, COL.gold, 0.35, 0.8); this.ring(e.x, e.y, e.r * 5, COL.gold, 0.7);
      this.gfx.burst(e.x, e.y, COL.gold, 90, 18, 1, 0.6); this.snd.boom(2.5); this.shake = 0.8; this.slowmo = 0.3; this.formCd[f] *= 0.35; this.energy = this.maxEnergy;
      this.freeze = 0.12; this.damage(e, e.max * 0.45, 'break'); this.emit('toast', T('破盾！冷却返还', 'SHIELD BREAK! cooldown refunded'));
    }
  }
  private spawnElite() {
    const k: Kind = this.level >= 18 && Math.random() < 0.4 ? 'sun' : Math.random() < 0.5 ? 'seeker' : 'rock';
    const e = this.spawnEnemy(k); if (!e) return;
    e.r = k === 'rock' ? 1.7 : k === 'sun' ? 1.8 : 1.3; e.hp = e.max = e.max * (k === 'rock' && e.max < 50 ? 8 : 3); e.val = 30 + this.level;
    e.weak = Math.floor(Math.random() * 7); if (e.weak === 6 && this.energy < 25) e.weak = 2; if (e.weak === this.form) e.weak = (e.weak + 1) % 6;
    const a = rnd(0, 7); e.x = this.x + Math.cos(a) * 16; e.y = this.y + Math.sin(a) * 10; e.vx *= 0.3; e.vy *= 0.3; this.snd.warn();
    this.emit('toast', T(`精英出现 · 按 ${e.weak + 1} 破盾`, `Elite · press ${e.weak + 1} to break it`));
  }
  cycle(d: number) { const n = this.combat ? 7 : FORMS.length - (this.mode === 'sandbox' ? 12 : 0); this.setForm((this.form + d + n) % n); }

  addShock(x: number, y: number, s: number, speed = 26, life = 0.7, r0 = 0.5) {
    if (this.shocks.length >= 6) this.shocks.shift();
    this.shocks.push({ x, y, r: r0, v: speed, s, life });
  }
  ring(x: number, y: number, r: number, c: THREE.Color, life = 0.5) { this.fx.push({ k: 'ring', x, y, x2: 0, y2: 0, t: 0, life, r, c }); }
  line(x: number, y: number, x2: number, y2: number, c: THREE.Color, life = 0.18, w = 0.45) { this.fx.push({ k: 'line', x, y, x2, y2, t: 0, life, r: w, c }); }

  release() {
    const ch = this.charge; this.charge = 0; this.snd.chargeSet(0);
    if (ch < 0.3 || this.deathT >= 0 || this.paused || this.choosing) return;
    const p = this.stats.pulse, big = 1 + (p - 1) * 0.25;
    const at = this.combat ? this : { x: this.input.px, y: this.input.py };
    const R = (5 + ch * 6) * big * (0.8 + this.coreR * 0.35);
    this.addShock(at.x, at.y, (160 + ch * 420), R * 2.6, 0.55);
    this.ring(at.x, at.y, R, this.themeA, 0.55);
    this.snd.release(ch); this.zoomKick = 0.06 * ch; this.shake = Math.max(this.shake, ch * 0.45);
    if (this.combat) {
      this.damageArea(this.x, this.y, R, (18 + ch * 45) * p, 14, 'pulse');
      this.energy = Math.max(0, this.energy - 6 * ch);
      this.emit('tut', 'pulse');
    }
  }
  dash() {
    if (!this.combat && this.mode !== 'zen') return;
    if (this.dashCd > 0 || this.paused || this.choosing || this.deathT >= 0 || this.energy < 18) return;
    let dx = this.vx, dy = this.vy;
    if (Math.hypot(dx, dy) < 1) { dx = this.input.px - this.x; dy = this.input.py - this.y; }
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    // perfect dodge: something was about to hit
    const near = this.combat && (this.ents.some((e) => !e.dead && !e.own && (e.k === 'bolt' || e.k === 'rock' || e.k === 'anti' || e.k === 'seeker') && Math.hypot(e.x - this.x, e.y - this.y) < this.coreR + e.r + 2.2)
      || this.ents.some((e) => e.k === 'wave' && Math.abs(Math.hypot(e.x - this.x, e.y - this.y) - e.r) < 2));
    const len = 7.5 * (1 + 0.3 * this.stats.dash) * (0.8 + this.stage.radius * 0.2);
    this.dashX = dx * len / 0.14; this.dashY = dy * len / 0.14; this.dashT = 0.14; this.inv = Math.max(this.inv, 0.38); this.hit.clear();
    this.dashCd = 1.1 * Math.max(0.3, 1 - 0.18 * this.stats.dash); this.energy -= 18; this.warp = 1; this.snd.dash();
    this.gfx.burst(this.x, this.y, this.themeA, 60, 9, 0.6, 0.45); this.addShock(this.x, this.y, 120, 18, 0.3);
    if (near) {
      this.slowmo = 0.7; this.score += 250; this.energy = Math.min(this.maxEnergy, this.energy + 25); this.emit('toast', T('完美闪避 +250', 'PERFECT DODGE +250'));
      this.ring(this.x, this.y, 5, COL.white, 0.5);
      if (this.stats.perfect) { this.energy = this.maxEnergy; this.damageArea(this.x, this.y, 9, 50, 16, 'pulse'); this.ring(this.x, this.y, 9, COL.gold); }
    }
    this.emit('tut', 'dash');
  }
  ult() {
    if (!this.combat || this.ultCd > 0 || this.paused || this.choosing || this.deathT >= 0 || this.evoT >= 0) return;
    const i = this.stageIdx, x = this.x, y = this.y;
    this.ultCd = this.stage.cd * this.stats.ult; this.snd.skill(); this.zoomKick = 0.14; this.shake = 0.7; this.flash = settings.lowFlash ? 0.15 : 0.5;
    this.emit('toast', T(this.stage.ult[0], this.stage.ult[1]));
    const F = (k: Fx['k'], life: number, r: number) => this.fx.push({ k, x, y, x2: 0, y2: 0, t: 0, life, r, c: this.themeA });
    if (i === 0) { this.damageArea(x, y, 11, 45, 22, 'ult'); this.addShock(x, y, 600, 30); this.ring(x, y, 11, this.themeA, 0.7); }
    else if (i === 1) F('nebula', 7, 14);
    else if (i === 2) for (let n = 0; n < 16; n++) {
      const foes = this.ents.filter((e) => HOSTILE[e.k]); const tg = this.boss ?? foes[n % Math.max(1, foes.length)] ?? { x: x + rnd(-10, 10), y: y + rnd(-8, 8) };
      const sx = tg.x + rnd(-6, 6), sy = tg.y + rnd(18, 30); const d = Math.hypot(tg.x - sx, tg.y - sy) || 1;
      const m = this.add('rock', sx, sy, rnd(0.6, 1.1)); m.own = true; m.vx = (tg.x - sx) / d * 30; m.vy = (tg.y - sy) / d * 30; m.hp = 1e9;
    }
    else if (i === 3) { F('ring', 0.9, 24); this.damageArea(x, y, 24, 90, 18, 'ult'); this.clearBolts(24); this.addShock(x, y, 700, 30, 0.9); }
    else if (i === 4) F('flare', 5, 15);
    else if (i === 5) F('pulsar', 4.5, 30);
    else if (i === 6) F('horizon', 5, 22);
    else if (i === 7) F('spiral', 6, 26);
    else F('crunch', 1.4, 34);
    this.emit('tut', 'ult');
  }
  private clearBolts(r: number) { for (const e of this.ents) if (e.k === 'bolt' && !e.own && Math.hypot(e.x - this.x, e.y - this.y) < r) e.dead = true; }

  // ------------------------------------------------------------------ entities
  add(k: Kind, x: number, y: number, r: number): Ent {
    const e = this.pool.pop() ?? ({} as Ent);
    e.k = k; e.x = x; e.y = y; e.r = r; e.vx = e.vy = 0; e.hp = e.max = 1; e.t = e.cd = e.st = e.val = e.ax = e.ay = e.hit = 0; e.seed = Math.random(); e.own = false; e.dead = false; e.stun = 0; e.weak = -1;
    this.ents.push(e); return e;
  }
  private spawnDust(dist: number) {
    const a = rnd(0, Math.PI * 2), x = this.x + Math.cos(a) * dist, y = this.y + Math.sin(a) * dist * 0.75, roll = Math.random();
    const k: Kind = roll < 0.035 * this.stats.gold ? 'gold' : roll < 0.11 ? 'shard' : 'dust';
    const e = this.add(k, x, y, k === 'gold' ? 0.5 : k === 'shard' ? 0.34 : rnd(0.17, 0.3));
    e.val = k === 'gold' ? 8 : k === 'shard' ? 2 : 1; e.vx = rnd(-0.5, 0.5); e.vy = rnd(-0.5, 0.5);
  }
  private drop(x: number, y: number, total: number, n: number) {
    for (let i = 0; i < n; i++) { const m = this.add('mote', x, y, 0.3); const a = rnd(0, 7), s = rnd(3, 11); m.vx = Math.cos(a) * s; m.vy = Math.sin(a) * s; m.val = total / n; }
  }
  spawnEnemy(force?: Kind) {
    const L = this.mode === 'surv' ? 6 + this.time / 12 : this.level;
    const bag: [Kind, number][] = [['rock', L >= 2 ? 5 : 0], ['seeker', L >= 5 ? 3 : 0], ['anti', L >= 9 ? 2 : 0], ['trap', L >= 14 ? 0.8 : 0], ['sun', L >= 18 ? 1.3 : 0], ['hole', L >= 24 ? 0.6 : 0]];
    let k = force;
    if (!k) { let w = Math.random() * bag.reduce((s, b) => s + b[1], 0); for (const [kk, ww] of bag) { w -= ww; if (w <= 0 && ww) { k = kk; break; } } }
    if (!k) return;
    if ((k === 'hole' && this.ents.some((e) => e.k === 'hole')) || (k === 'trap' && this.ents.filter((e) => e.k === 'trap').length > 1)) k = 'seeker';
    const a = rnd(0, Math.PI * 2), d = k === 'trap' ? rnd(7, 14) : this.stage.cam * 0.8 + 4;
    const x = this.x + Math.cos(a) * d, y = this.y + Math.sin(a) * d * 0.7, th = this.threat, sc = 1 + th * 2.6;
    const e = this.add(k, x, y, 1);
    const toP = Math.atan2(this.y - y, this.x - x) + rnd(-0.25, 0.25);
    if (k === 'rock') { const big = L >= 6 && Math.random() < 0.28; e.r = big ? rnd(1.3, 1.9) : rnd(0.45, 0.85); e.hp = (big ? 60 : 12) * sc; const s = rnd(3.5, 6) + th * 3; e.vx = Math.cos(toP) * s; e.vy = Math.sin(toP) * s; e.val = big ? 8 : 3; }
    else if (k === 'seeker') { e.r = 0.75; e.hp = 34 * sc; e.val = 7; }
    else if (k === 'anti') { e.r = 0.55; e.hp = 18 * sc; e.val = 6; }
    else if (k === 'trap') { e.r = 4.2; e.hp = 45 * sc; e.val = 10; this.snd.warn(); }
    else if (k === 'sun') { e.r = 1.5; e.hp = 110 * sc; e.val = 22; e.cd = 2; }
    else if (k === 'hole') { e.r = 1.3; e.hp = 220 * sc; e.val = 45; e.vx = Math.cos(toP) * 1.4; e.vy = Math.sin(toP) * 1.4; this.emit('toast', T('流浪黑洞正在接近', 'A rogue black hole approaches')); }
    e.max = e.hp;
    return e;
  }

  // ------------------------------------------------------------------ damage
  damageArea(x: number, y: number, R: number, dmg: number, push: number, src: string) {
    for (let i = 0, n = this.ents.length; i < n; i++) {
      const e = this.ents[i]; if (e.dead || !HOSTILE[e.k]) continue;
      const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy);
      if (d > R + e.r) continue;
      if (e.k !== 'trap' && e.k !== 'hole') { e.vx += dx / (d + 0.1) * push; e.vy += dy / (d + 0.1) * push; if (e.k === 'rock') e.own = true; }
      this.damage(e, dmg, src);
    }
    const b = this.boss;
    if (b) for (const p of b.parts) if (Math.hypot(p.x - x, p.y - y) < R + p.r) { this.damageBoss(dmg, src); break; }
  }
  damage(e: Ent, dmg: number, src = '', quiet = false) {
    if (e.dead) return;
    dmg *= this.stats.dmg * (this.frenzy > 0 ? 1.5 : 1);
    if (e.weak >= 0) dmg *= 0.08;
    if (!quiet && this.stats.crit && Math.random() < this.stats.crit) { dmg *= 3; this.gfx.burst(e.x, e.y, COL.gold, 14, 8, 0.4); }
    e.hp -= dmg; e.hit = 0.12;
    if (!quiet && dmg >= 8 && this.pops.length < 12) this.pops.push({ x: e.x + rnd(-0.6, 0.6), y: e.y + e.r, n: String(Math.round(dmg)), t: 0 });
    if (e.hp <= 0) this.kill(e, src);
  }
  kill(e: Ent, src = '') {
    if (e.dead) return;
    e.dead = true; this.kills++; this.combo++; this.comboT = 3 + this.stats.combo; this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.score += Math.round(e.val * 20 * this.mult);
    const col = e.k === 'rock' ? COL.rock : e.k === 'seeker' ? COL.seeker : e.k === 'anti' ? COL.anti : e.k === 'sun' ? COL.sun : COL.hole;
    this.gfx.burst(e.x, e.y, col, Math.min(120, 25 + e.r * 30), 8 + e.r * 3, 0.9, 0.55);
    this.ring(e.x, e.y, e.r * 2.6, col, 0.35); this.addShock(e.x, e.y, 90 * e.r, 16, 0.35);
    this.drop(e.x, e.y, e.val, Math.min(10, 3 + Math.floor(e.val / 4)));
    this.snd.boom(e.r); if (e.r > 1.2 && this.combat) this.freeze = Math.max(this.freeze, 0.05); this.shake = Math.max(this.shake, Math.min(0.4, e.r * 0.12));
    if (e.k === 'rock' && e.r > 1.1) for (let i = 0; i < 3; i++) {
      const c = this.add('rock', e.x, e.y, 0.55); c.vx = rnd(-7, 7); c.vy = rnd(-7, 7); c.hp = c.max = 12; c.val = 2; c.own = e.own;
    }
    if (e.val >= 30) { this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.15); for (let i = 0; i < 4; i++) { const g = this.add('gold', e.x + rnd(-2, 2), e.y + rnd(-2, 2), 0.5); g.val = 8; } }
    const s = this.stats;
    if (s.chain && src !== 'chain' && Math.random() < 0.4) this.chain(e.x, e.y, 25 * s.chain);
    if (s.nova && ++this.novaKills >= 12) { this.novaKills = 0; this.supernova(this.x, this.y, 10 + s.nova, 90 * s.nova); }
  }
  private chain(x: number, y: number, dmg: number) {
    let n = 0;
    for (const o of this.ents) {
      if (o.dead || !HOSTILE[o.k] || Math.hypot(o.x - x, o.y - y) > 11) continue;
      this.line(x, y, o.x, o.y, COL.friend, 0.22, 0.35); this.damage(o, dmg, 'chain'); this.snd.zap(); if (++n >= 3) break;
    }
  }
  private supernova(x: number, y: number, R: number, dmg: number) {
    this.ring(x, y, R, COL.gold, 0.8); this.addShock(x, y, 500, R * 2.2, 0.6); this.damageArea(x, y, R, dmg, 18, 'nova'); this.snd.boom(3); this.shake = 0.8;
    this.gfx.burst(x, y, COL.gold, 200, 18, 1.1, 0.6); this.flash = settings.lowFlash ? 0.1 : 0.35;
  }
  damageBoss(dmg: number, src: string) {
    const b = this.boss; if (!b || b.dying > 0 || b.spawnT > 0) return;
    dmg *= this.stats.dmg * (this.frenzy > 0 ? 1.5 : 1);
    if (b.shield > 0) {
      const eff = src === 'repel' || src === 'rock' || src === 'reflect' ? 2.2 : 0.18;
      b.shield = Math.max(0, b.shield - dmg * eff);
      if (b.shield === 0) { this.emit('toast', T('护盾已破碎！', 'SHIELD BROKEN!')); this.ring(b.x, b.y, 9, COL.white, 0.7); this.snd.boom(3); this.shake = 0.8; }
      return;
    }
    b.hp -= dmg; this.score += Math.round(dmg);
    if (b.hp <= 0) { b.hp = 0; b.dying = 3; this.slowmo = 1.6; this.emit('toast', T('首领崩解', 'BOSS COLLAPSING')); }
  }
  hurt(amount: number, sx = this.x, sy = this.y, silent = false) {
    if (this.inv > 0 || this.deathT >= 0 || this.evoT >= 0 || !this.combat || this.winT >= 0) return;
    if (this.stats.shield && this.shieldCd <= 0) { this.shieldCd = 14 - 3 * (this.stats.shield - 1); this.inv = 0.8; this.ring(this.x, this.y, this.coreR * 4, COL.friend, 0.5); this.snd.zap(); return; }
    amount *= (this.form === 0 ? 0.8 : this.form === 1 ? 1.15 : 1) * (1 + this.threat * (this.mode === 'surv' ? 1.3 : 0.9)) * (this.mode === 'evo' ? 0.8 : 1);
    this.hp -= amount; if (!silent) this.inv = 0.7;
    this.combo = 0; this.hurtFlash = 1; this.shake = Math.max(this.shake, 0.55); this.snd.hurt();
    const a = Math.atan2(this.y - sy, this.x - sx);
    this.gfx.burst(this.x - Math.cos(a) * this.coreR, this.y - Math.sin(a) * this.coreR, this.themeA, 45, 10, 1.4, 0.5);
    this.addShock(sx, sy, 200, 20, 0.3);
    if (this.hp <= 0) {
      if (this.stats.revive) { this.stats.revive = 0; this.hp = this.maxHp * 0.6; this.inv = 3; this.emit('toast', T('死亡重生', 'REBIRTH')); this.supernova(this.x, this.y, 14, 200); }
      else { this.hp = 0; this.deathT = 0; this.snd.boom(4); this.snd.chargeSet(0); this.gfx.burst(this.x, this.y, this.themeA, 500, 10, 3, 0.55); }
    }
  }
  get mult() { return 1 + Math.min(4, Math.floor(this.combo / 8) * 0.25) * (1 + 0.25 * this.stats.combo); }

  // ------------------------------------------------------------------ growth
  private gain(e: Ent) {
    const s = this.stats;
    let v = e.val * s.xp * (1 + this.level * 0.025);
    if (Math.random() < s.dup) v *= 2;
    this.mass += e.val; this.combo++; this.comboT = 2.2 + s.combo; this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.score += Math.round((e.k === 'gold' ? 120 : 10) * this.mult);
    if (e.k === 'shard') this.energy = Math.min(this.maxEnergy, this.energy + 12); else this.energy = Math.min(this.maxEnergy, this.energy + 1.2);
    this.flash = Math.min(0.12, this.flash + 0.03); this.snd.absorb(this.combo);
    this.gfx.burst(this.x, this.y, e.k === 'gold' ? COL.gold : COL.dust, e.k === 'gold' ? 26 : 3, 4, 0.5, 0.35);
    if (e.k === 'gold') this.ring(this.x, this.y, this.coreR * 4.5, COL.gold, 0.4);
    else if (this.combo % 6 === 0) this.ring(this.x, this.y, this.coreR * 3, this.themeA, 0.3);
    this.addXp(v); this.emit('tut', 'absorb');
  }
  addXp(v: number) {
    if (this.level >= 50) return;
    this.xp += v;
    while (this.level < 50 && this.xp >= this.need()) {
      this.xp -= this.need(); this.level++;
      if (this.level <= 3 || this.level % 2 === 1) { this.pending++; this.chooseDelay = Math.max(this.chooseDelay, 0.35); }
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.06);
      const ni = STAGES.reduce((a, s, i) => (this.level >= s.lv ? i : a), 0);
      if (ni > this.stageIdx && this.evoT < 0) this.evolve(ni);
    }
  }
  evolve(i: number) {
    this.stageIdx = i; this.evoT = 0; this.ultCd = 0; this.charge = 0; this.snd.chargeSet(0); this.snd.evolve(); this.emit('cinema', true); this.emit('tut', 'evolve');
  }
  rollChoices() {
    const pool = UPGRADES.filter((u) => (this.picks.get(u.id) ?? 0) < u.max);
    this.choices = [];
    while (this.choices.length < 3 && pool.length) {
      let w = Math.random() * pool.reduce((s, u) => s + RARITY[u.r][3] * (this.level > 25 && u.r > 1 ? 1.8 : 1), 0), k = 0;
      for (; k < pool.length - 1; k++) { w -= RARITY[pool[k].r][3] * (this.level > 25 && pool[k].r > 1 ? 1.8 : 1); if (w <= 0) break; }
      this.choices.push(pool.splice(k, 1)[0]);
    }
  }
  synergyFor(id: string): string {
    for (const [a, b, zh, en] of SYNERGY) if ((id === a && this.picks.has(b)) || (id === b && this.picks.has(a))) return T(zh, en);
    return '';
  }
  applyUpgrade(u: Upgrade) {
    this.picks.set(u.id, (this.picks.get(u.id) ?? 0) + 1);
    const before = this.maxHp; u.f(this.stats); this.hp += this.maxHp - before;
  }
  pick(i: number) {
    const u = this.choices[i]; if (!u || !this.choosing) return;
    this.applyUpgrade(u); this.pending--; this.choosing = false; this.inv = Math.max(this.inv, 0.8); this.snd.ui();
    this.ring(this.x, this.y, 6, this.themeA);
    if (this.pending > 0) this.chooseDelay = 0.12;
  }

  // ------------------------------------------------------------------ update
  update(dt: number) {
    this.clock += dt;
    const u = this.gfx.sim.uniforms, inp = this.input;
    if (this.paused || this.choosing || this.over) { this.flash = Math.max(0, this.flash - dt * 2.5); this.warp = Math.max(0, this.warp - dt * 3.5); this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.2); return; }
    if (this.mode === 'intro') { this.updateIntro(dt); return; }
    for (let i = this.pops.length - 1; i >= 0; i--) { const p = this.pops[i]; p.t += dt; p.y += dt * 2.2; if (p.t > 0.7) this.pops.splice(i, 1); }
    if (this.freeze > 0) { this.freeze -= dt; return; } // hit-stop: the world holds its breath on big hits

    // slow motion & evolution pacing
    let scale = 1;
    if (this.slowmo > 0) { this.slowmo -= dt; scale = 0.35; }
    if (this.evoT >= 0) {
      // 0–1.5 gather · 1.5–1.9 silence · 1.9 burst · 1.9–3.6 rebirth
      const before = this.evoT; this.evoT += dt; scale = 0.04; this.inv = Math.max(this.inv, 0.5); this.shake = Math.max(this.shake, before < 1.5 ? before * 0.3 : 0);
      const at = (t: number) => before < t && this.evoT >= t;
      const s = this.stage;
      if (before < 1.5 && Math.random() < 0.7) { const a = rnd(0, 7), r = rnd(12, 26); this.gfx.burst(this.x + Math.cos(a) * r, this.y + Math.sin(a) * r, C(s.a), 3, 1, 1.2, 0.8); }
      if (at(1.9)) {
        this.applyTheme([s.a, s.b, s.c], true); this.snd.burst();
        this.addShock(this.x, this.y, 1400, 40, 1.1); this.damageArea(this.x, this.y, 24, 40, 34, 'evo'); this.clearBolts(40);
        this.gfx.burst(this.x, this.y, C(s.a), 900, 34, 1.8, 0.8); this.gfx.burst(this.x, this.y, C(s.c), 500, 18, 2.2, 0.7); this.gfx.burst(this.x, this.y, COL.white, 250, 50, 0.9, 0.6);
        this.shake = 1.5; this.flash = settings.lowFlash ? 0.2 : 1.25; this.warp = 1;
        this.emit('banner', { t: T(s.zh, s.en), s: `Lv.${s.lv} — ${s.en} · ${T('终极技能', 'Ultimate')}: ${T(s.ult[0], s.ult[1])}`, evo: true });
      }
      if (at(2.15) || at(2.45)) { this.ring(this.x, this.y, at(2.15) ? 30 : 42, C(at(2.15) ? s.c : s.b), 1.2); this.addShock(this.x, this.y, 500, 30, 0.9); }
      if (this.evoT >= 3.6) { this.evoT = -1; this.inv = 1.5; this.emit('cinema', false); }
    }
    if (this.chooseDelay > 0 && this.evoT < 0 && this.deathT < 0) {
      this.chooseDelay -= dt; scale = Math.min(scale, 0.25);
      if (this.chooseDelay <= 0 && this.pending > 0 && this.combat) { this.rollChoices(); if (this.choices.length) { this.choosing = true; this.snd.chargeSet(0); this.charge = 0; this.holding = false; this.emit('levelup'); return; } this.pending = 0; }
    }
    if (this.mode === 'sandbox') scale *= this.sb.timeScale;
    const gdt = dt * scale;
    this.time += this.combat && this.deathT < 0 && this.winT < 0 ? gdt : 0;

    // --- core movement: critically damped follow with inertia
    const alive = this.deathT < 0;
    const held = inp.lmb && alive && !(this.mode === 'sandbox' && this.tool) && this.mode !== 'title';
    if (held) { this.charge = Math.min(1, this.charge + dt * 0.75 * this.stats.charge); if (this.charge > 0.25) this.emit('tut', 'hold'); }
    else if (this.holding) this.release();
    this.holding = held;
    this.snd.chargeSet(held ? this.charge : 0);
    const repel = inp.rmb && alive && this.mode !== 'title' && !(this.mode === 'sandbox' && this.tool) && (!this.combat || this.energy > 1);
    if (repel) this.emit('tut', 'repel');

    if (this.mode === 'title') { this.x = this.y = this.vx = this.vy = 0; }
    else if (this.mode === 'sandbox') { this.x = this.y = this.vx = this.vy = 0; }
    else if (alive) {
      const max = 17 * (this.form === 3 ? 1.45 : this.form === 5 ? 0.85 : 1) * this.stats.speed * (held ? 0.75 : 1);
      // in Zen the cloud only leans towards the cursor; text and large shapes stay near the centre
      const lean = this.mode !== 'zen' ? 1 : inp.lmb || inp.rmb || !inp.inside || this.form === 18 ? 0 : this.form >= 7 ? 0.12 : 0.8;
      let tx = (inp.px * lean - this.x) * 3.2, ty = (inp.py * lean - this.y) * 3.2; const l = Math.hypot(tx, ty);
      if (l > max) { tx *= max / l; ty *= max / l; }
      const k = 1 - Math.exp(-gdt * 6.5);
      this.vx += (tx - this.vx) * k; this.vy += (ty - this.vy) * k;
      if (this.dashT > 0) { this.dashT -= dt; this.x += this.dashX * dt; this.y += this.dashY * dt; this.vx = this.dashX * 0.12; this.vy = this.dashY * 0.12; this.gfx.burst(this.x, this.y, this.themeA, 6, 2, 0.45, 0.5);
        const dd = this.stats.dash ? 30 * this.stats.dash : 8;
        for (const e of this.ents) if (!e.dead && HOSTILE[e.k] && !this.hit.has(e) && Math.hypot(e.x - this.x, e.y - this.y) < e.r + this.coreR * 2.2) { this.hit.add(e); this.damage(e, dd, 'dash'); }
        if (this.boss) for (const p of this.boss.parts) if (Math.hypot(p.x - this.x, p.y - this.y) < p.r + 1.5 && !this.hit.has(p as any)) { this.hit.add(p as any); this.damageBoss(dd, 'dash'); }
        if (this.dashT <= 0 && this.stats.dash && this.stats.nova) this.supernova(this.x, this.y, 5, 40);
      }
      this.x += this.vx * gdt; this.y += this.vy * gdt;
    } else { this.vx *= 0.97; this.vy *= 0.97; this.x += this.vx * gdt; this.y += this.vy * gdt; }
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > 1.5) { let d = Math.atan2(this.vy, this.vx) - this.moveAng; d = Math.atan2(Math.sin(d), Math.cos(d)); this.moveAng += d * Math.min(1, dt * 8); }

    // timers
    for (let i = 0; i < 7; i++) this.formCd[i] = Math.max(0, this.formCd[i] - gdt * (this.frenzy > 0 ? 2.5 : 1));
    this.chainT = Math.max(0, this.chainT - gdt); this.mirrorT = Math.max(0, this.mirrorT - gdt);
    if (this.frenzy > 0) this.frenzy -= gdt; else if ((this.frenzyCd -= this.combat ? gdt : 0) <= 0 && this.combat && this.combo >= 25) { this.frenzy = 7; this.frenzyCd = 30; this.emit('banner', { t: T('超载', 'OVERDRIVE'), s: T('7 秒：冷却加快 · 伤害 +50% · 连按 1–7！', '7s: fast cooldowns, +50% damage — mash 1–7!') }); this.ring(this.x, this.y, 14, COL.gold, 0.9); this.snd.skill(); }
    if (this.collapseT > 0) {
      this.collapseT -= gdt;
      for (const e of this.ents) { const dx = this.x - e.x, dy = this.y - e.y, d = Math.hypot(dx, dy) + 0.1; if (d < 17 && HOSTILE[e.k] && e.k !== 'trap') { e.x += dx / d * Math.min(d, 16 * gdt); e.y += dy / d * Math.min(d, 16 * gdt); e.stun = Math.max(e.stun, 0.2); } }
      if (this.collapseT <= 0) { const m = 1 + this.chainN * 0.25; this.damageArea(this.x, this.y, 15, (90 + this.level * 4) * m, 26, 'skill'); this.ring(this.x, this.y, 16, COL.purple, 0.8); this.ring(this.x, this.y, 10, COL.white, 0.5); this.addShock(this.x, this.y, 900, 36, 0.8); this.gfx.burst(this.x, this.y, COL.purple, 320, 26, 1.2, 0.6); this.shake = 1; this.flash = settings.lowFlash ? 0.15 : 0.5; this.snd.boom(4); }
    }
    this.mix = Math.min(1, this.mix + dt / this.morphDur);
    this.inv = Math.max(0, this.inv - gdt); this.dashCd = Math.max(0, this.dashCd - gdt); this.ultCd = Math.max(0, this.ultCd - gdt); this.shieldCd = Math.max(0, this.shieldCd - gdt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.2); this.shake = Math.max(0, this.shake - dt * 2); this.flash = Math.max(0, this.flash - dt * 2.5);
    this.warp = Math.max(0, this.warp - dt * 3.5); this.zoomKick = Math.max(0, this.zoomKick - dt * 0.22);
    if (this.comboT > 0 && (this.comboT -= gdt) <= 0) this.combo = 0;
    if (alive) this.energy = clamp(this.energy + gdt * (held || repel || this.form === 6 ? 0 : 7 * this.stats.regenE) - (repel && this.combat ? gdt * 14 : 0) + (held ? gdt * 2 : 0), 0, this.maxEnergy);
    for (let i = this.shocks.length - 1; i >= 0; i--) { const s = this.shocks[i]; s.r += s.v * dt; s.life -= dt; if (s.life <= 0) this.shocks.splice(i, 1); }

    if (this.combat) this.updateCombat(gdt, held, repel);
    if (this.mode === 'sandbox') this.updateSandbox(gdt);
    this.updateFx(gdt);
    this.gfx.updateSparks(gdt, this.x, this.y, alive ? 40 : 0);

    if (this.deathT >= 0) { this.deathT += dt; if (this.deathT > 3.6) this.finish(false); }
    if (this.winT >= 0) { this.winT += dt; if (this.winT > 7) this.finish(true); }
    void u;
  }

  private finish(win: boolean) {
    if (this.over) return;
    this.over = true; this.won = win;
    const surv = this.mode === 'surv';
    const prev = surv ? records.bestSurv : records.bestEvo;
    if (surv) { records.bestSurv = Math.max(records.bestSurv, this.score); records.longest = Math.max(records.longest, this.time); }
    else records.bestEvo = Math.max(records.bestEvo, this.score);
    if (win) records.wins++;
    write('stardust.records', records);
    this.emit('over', { win, record: this.score > prev });
  }

  private updateIntro(dt: number) {
    this.introT += dt;
    if (this.introT > 2.8) { const m = (this as any).next as Mode; this.start(m); this.emit('playing', m); }
  }
  intro(next: Mode) {
    (this as any).next = next; this.mode = 'intro'; this.introT = 0; this.snd.dash();
  }

  // ------------------------------------------------------------------ combat world
  private updateCombat(dt: number, held: boolean, repel: boolean) {
    const s = this.stats, cr = this.coreR, R = this.stage.radius;
    const alive = this.deathT < 0;
    this.hp = Math.min(this.maxHp, this.hp + (alive ? s.regen * dt : 0));
    const pullR = (4.5 + cr * 3) * s.range * (this.form === 1 ? 1.6 : 1) * (held ? 1.5 + this.charge : 1);
    const pullF = (30 + (held ? 70 * this.charge + 30 : 0)) * s.pull;
    const repelR = (5 + cr * 2) * s.repel;

    // population
    let dust = 0, foes = 0;
    for (const e of this.ents) { if (e.k === 'dust' || e.k === 'gold' || e.k === 'shard') dust++; else if (HOSTILE[e.k]) foes++; }
    for (let i = 0; dust < 95 && i < 3; i++, dust++) this.spawnDust(rnd(this.stage.cam * 0.35, this.stage.cam * 0.95));
    if (alive && this.winT < 0 && this.evoT < 0) {
      this.spawnT -= dt;
      if ((this.eliteT -= dt) <= 0 && !this.boss) { if (this.ents.filter((e) => e.weak >= 0).length < 2) this.spawnElite(); this.eliteT = rnd(17, 24); }
      const cap = (this.boss ? 4 : 5) + this.threat * 20;
      if (this.spawnT <= 0 && this.time > 9 && foes < cap) { this.spawnT = Math.max(this.mode === 'surv' ? 0.4 : 0.6, 3.2 - this.threat * 2.6) * (this.boss ? 2.6 : 1); for (let n = 0; n <= (this.boss ? 0 : Math.floor(this.threat * 1.6)); n++) this.spawnEnemy(); }
      this.eventT -= dt;
      if (this.eventT <= 0 && !this.boss) {
        this.eventT = rnd(28, 45);
        const L = this.mode === 'surv' ? this.time / 10 : this.level;
        if (L >= 20 && Math.random() < 0.45) { this.storm = 13; this.stormAng = rnd(0, 6.28); this.emit('toast', T('宇宙风暴来袭', 'COSMIC STORM')); this.snd.warn(); }
        else if (L >= 14) { const n = this.add('nova', this.x + rnd(-8, 8), this.y + rnd(-6, 6), 7); n.cd = 2.6; this.snd.warn(); this.emit('toast', T('超新星即将爆发', 'SUPERNOVA IMMINENT')); }
      }
      if (this.storm > 0) {
        this.storm -= dt;
        const wx = Math.cos(this.stormAng), wy = Math.sin(this.stormAng);
        this.x += wx * 2.6 * dt; this.y += wy * 2.6 * dt;
        if (Math.random() < dt * 4) { const m = this.add('rock', this.x - wx * 30 + rnd(-18, 18), this.y - wy * 24 + rnd(-18, 18), rnd(0.35, 0.8)); m.vx = wx * rnd(11, 17); m.vy = wy * rnd(11, 17); m.hp = m.max = 10; m.val = 2; }
      }
      // boss schedule
      if (!this.boss) {
        if (this.mode === 'evo') { const gates = [12, 26, 40]; if (this.bossesDone < 3 && this.level >= gates[this.bossesDone]) this.spawnBoss(this.bossesDone as 0 | 1 | 2); }
        else { this.bossClock -= dt; if (this.bossClock <= 0) this.spawnBoss((this.bossesDone % 3) as 0 | 1 | 2); }
      }
    }

    // formation + passive weapons
    let threat: Ent | null = null, td = 1e9;
    for (const e of this.ents) if (!e.dead && !e.own && (HOSTILE[e.k] || e.k === 'bolt')) { const d = Math.hypot(e.x - this.x, e.y - this.y) - e.r; if (d < td) { td = d; threat = e; } }
    const tx = threat && td < 16 ? threat.x : this.boss ? this.boss.x : this.input.px, ty = threat && td < 16 ? threat.y : this.boss ? this.boss.y : this.input.py;
    { let d = Math.atan2(ty - this.y, tx - this.x) - this.shieldAng; d = Math.atan2(Math.sin(d), Math.cos(d)); this.shieldAng += d * Math.min(1, dt * 7); }
    const formed = this.mix > 0.5 && alive;
    if (formed && this.form === 4) { this.waveT -= dt; if (this.waveT <= 0) { this.waveT = 2.3; const wr = 8 + R * 1.5; this.ring(this.x, this.y, wr, this.themeA, 0.7); this.addShock(this.x, this.y, 150, wr * 1.5, 0.6); this.damageArea(this.x, this.y, wr, 20 + this.level * 0.7, 9, 'wave'); } }
    if (this.form === 6 && alive) { this.energy -= dt * 9 * (s.singu ? 0.4 : 1); if (this.energy <= 0) { this.energy = 0; this.setForm(0); } }
    if (s.rail && alive && (this.railT -= dt) <= 0) {
      this.railT = 2.4 / (0.5 + s.rail * 0.5);
      if (threat && td < 20 && HOSTILE[threat.k]) { this.line(this.x, this.y, threat.x, threat.y, COL.white); const t2 = threat; this.damage(threat, 40, 'rail'); this.snd.zap(); if (s.chain) this.chain(t2.x, t2.y, 18 * s.chain); }
      else if (this.boss) { this.line(this.x, this.y, this.boss.x, this.boss.y, COL.white); this.damageBoss(40, 'rail'); this.snd.zap(); }
    }
    // helpers: companions and quantum clone
    const helpers: { x: number; y: number; r: number; ring: number }[] = [];
    for (let i = 0; i < s.companions; i++) { const a = this.clock * 1.7 + i * Math.PI; helpers.push({ x: this.x + Math.cos(a) * (3.4 * R + 1), y: this.y + Math.sin(a) * (3.4 * R + 1), r: 0.55, ring: s.rings ? 2 : 0 }); }
    if (s.quantum) helpers.push({ x: this.x + Math.cos(-this.clock * 0.6) * 9, y: this.y + Math.sin(-this.clock * 0.9) * 6, r: 0.7, ring: 0 });
    (this as any).helpers = helpers;
    const clone = s.quantum ? helpers[helpers.length - 1] : null;
    if (formed && this.form === 3 && Math.hypot(this.vx, this.vy) > 3) { this.trail.push(this.x, this.y); if (this.trail.length > 90) this.trail.splice(0, 2); }
    else if (this.trail.length) this.trail.splice(0, 2);

    for (let i = 0, n = this.ents.length; i < n; i++) {
      const e = this.ents[i]; if (e.dead) continue;
      e.t += dt; e.hit = Math.max(0, e.hit - dt);
      let dx = this.x - e.x, dy = this.y - e.y, d = Math.hypot(dx, dy) + 1e-4;
      const ux = dx / d, uy = dy / d;
      const slow = s.slow && d < 14 && HOSTILE[e.k] ? 1 - Math.min(0.55, s.slow) : 1;

      if (e.k === 'dust' || e.k === 'gold' || e.k === 'shard' || e.k === 'mote') {
        const reach = e.k === 'mote' ? pullR * 2.2 : pullR;
        if (alive && d < reach && (e.k !== 'mote' || e.t > 0.25)) {
          const f = pullF * (1 - d / reach * 0.7) * (e.k === 'mote' ? 1.7 : 1);
          e.vx += (ux * f - uy * f * 0.35) * dt; e.vy += (uy * f + ux * f * 0.35) * dt;
          const k = Math.exp(-dt * (d < cr * 4 ? 5 : 2)); e.vx *= k; e.vy *= k;
          if (d < cr * 3.5) { e.vx += ux * 90 * dt; e.vy += uy * 90 * dt; }
        } else { const k = Math.exp(-dt * 0.8); e.vx *= k; e.vy *= k; }
        e.x += e.vx * dt; e.y += e.vy * dt;
        if (alive && d < cr * 1.25 + e.r + 0.25) { e.dead = true; this.gain(e); continue; }
        for (const h of helpers) if (Math.hypot(h.x - e.x, h.y - e.y) < 2.2) { e.dead = true; this.gain(e); break; }
        if (d > this.stage.cam * 1.6 || (e.k === 'mote' && e.t > 14)) e.dead = true;
        continue;
      }
      if (e.k === 'nova') {
        e.cd -= dt;
        if (e.cd <= 0) { e.dead = true; if (d < e.r + cr) this.hurt(28, e.x, e.y); this.ring(e.x, e.y, e.r * 1.2, COL.sun, 0.8); this.addShock(e.x, e.y, 500, 22, 0.6); this.snd.boom(3); this.shake = 0.8; this.gfx.burst(e.x, e.y, COL.sun, 220, 20, 1.2, 0.6);
          for (const o of this.ents) if (o !== e && HOSTILE[o.k] && Math.hypot(o.x - e.x, o.y - e.y) < e.r) this.damage(o, 120, 'nova'); this.drop(e.x, e.y, 20, 8); const g = this.add('gold', e.x, e.y, 0.5); g.val = 8; }
        continue;
      }
      if (e.k === 'wave') {
        e.r += e.vx * dt; if (alive && Math.abs(d - e.r) < 0.6 + cr * 0.5 && e.st === 0) { if (this.inv <= 0) { this.hurt(16, e.x, e.y); e.st = 1; } }
        if (e.r > 40) e.dead = true; continue;
      }
      if (e.k === 'beam') { // x,y -> ax,ay ; cd = warning time, st = live time
        if (e.cd > 0) e.cd -= dt; else { if (e.st > 0.55 && e.max === 1) { this.snd.boom(1); e.max = 0; } e.st -= dt; if (alive && segDist(this.x, this.y, e.x, e.y, e.ax, e.ay) < e.r + cr * 0.6) this.hurt(20, this.x - 1, this.y); if (e.st <= 0) e.dead = true; }
        continue;
      }
      if (e.k === 'bolt') {
        e.x += e.vx * dt * (s.slow && d < 14 ? 1 - s.slow : 1); e.y += e.vy * dt * (s.slow && d < 14 ? 1 - s.slow : 1);
        if (this.mirrorT > 0 && !e.own && d < 2.4 * R + 2) { e.own = true; e.vx = -ux * 28; e.vy = -uy * 28; this.gfx.burst(e.x, e.y, COL.friend, 8, 7, 0.3); this.snd.zap(); }
        if (repel && d < repelR) { if (s.reflect) { e.own = true; e.vx = -ux * 26; e.vy = -uy * 26; } else { e.vx -= ux * 80 * dt; e.vy -= uy * 80 * dt; } }
        if (this.form === 5 && formed && !e.own && d < 2.5 * R + 0.6 && Math.abs(Math.atan2(Math.sin(Math.atan2(-dy, -dx) - this.shieldAng), Math.cos(Math.atan2(-dy, -dx) - this.shieldAng))) < 1.1 + s.guard * 0.35) {
          if (s.guard) { e.own = true; e.vx = -ux * 24; e.vy = -uy * 24; } else e.dead = true; this.gfx.burst(e.x, e.y, COL.friend, 16, 8, 0.4); this.snd.zap(); this.score += 30; continue; }
        if (e.own) {
          for (const o of this.ents) if (!o.dead && HOSTILE[o.k] && Math.hypot(o.x - e.x, o.y - e.y) < o.r + 0.4) { this.damage(o, 60 * (s.sling > 1 ? 2 : 1), 'reflect'); e.dead = true; break; }
          if (this.boss) for (const p of this.boss.parts) if (Math.hypot(p.x - e.x, p.y - e.y) < p.r + 0.4) { this.damageBoss(60 * (s.sling > 1 ? 2 : 1), 'reflect'); e.dead = true; break; }
        } else if (alive && d < cr + e.r) { this.hurt(12, e.x, e.y); e.dead = true; }
        if (d > 60 || e.t > 7) e.dead = true;
        continue;
      }

      // ---- hostiles
      if (e.stun > 0 && !e.own) { e.stun -= dt; e.vx *= Math.exp(-dt * 3); e.vy *= Math.exp(-dt * 3); e.x += e.vx * dt; e.y += e.vy * dt;
        if (s.rings || this.form === 2) { if (this.form === 2 && d > 1.5 * R - e.r && d < 3.3 * R + e.r) this.damage(e, 36 * s.ringSpd * dt, 'ring', true); } continue; }
      if (e.k === 'rock') {
        const k = Math.exp(-dt * 0.02); e.vx *= k; e.vy *= k;
      } else if (e.k === 'seeker') {
        const aimC = clone && e.seed < 0.5; const gx = aimC ? clone!.x : this.x, gy = aimC ? clone!.y : this.y;
        const gd = Math.hypot(gx - e.x, gy - e.y) + 1e-4;
        e.cd -= dt * slow;
        if (e.st === 0) { const sp = 4.6 + this.threat * 2.4; e.vx += ((gx - e.x) / gd * sp - e.vx) * dt * 2; e.vy += ((gy - e.y) / gd * sp - e.vy) * dt * 2; if (gd < 9 + R && alive && e.cd <= 0) { e.st = 1; e.cd = 0.75; this.snd.warn(); } }
        else if (e.st === 1) { e.vx *= 0.9; e.vy *= 0.9; if (e.cd > 0.2) { e.ax = (gx - e.x) / gd; e.ay = (gy - e.y) / gd; } if (e.cd <= 0) { e.st = 2; e.cd = 0.5; e.vx = e.ax * 24; e.vy = e.ay * 24; } }
        else if (e.st === 2) { if (e.cd <= 0) { e.st = 3; e.cd = 1.3; } }
        else { e.vx *= 0.95; e.vy *= 0.95; if (e.cd <= 0) { e.st = 0; e.cd = 0.4; } }
      } else if (e.k === 'anti') {
        const sp = 3 + this.threat * 2; const w = Math.sin(e.t * 3 + e.seed * 9) * 2.4;
        e.vx += ((ux * sp - uy * w) - e.vx) * dt * 1.4; e.vy += ((uy * sp + ux * w) - e.vy) * dt * 1.4;
        if (s.antiImm && d < pullR) { e.x += ux * 9 * dt; e.y += uy * 9 * dt; }
      } else if (e.k === 'sun') {
        const want = 13; const dir = d > want ? 1 : -1;
        e.vx += (ux * dir * 2.6 - uy * 1.2 - e.vx) * dt; e.vy += (uy * dir * 2.6 + ux * 1.2 - e.vy) * dt;
        e.cd -= dt * slow;
        if (e.st === 0 && e.cd <= 0 && d < 24 && alive) { e.st = 1; e.cd = 0.9; e.ax = this.x + this.vx * 0.5; e.ay = this.y + this.vy * 0.5; this.snd.warn(); }
        else if (e.st === 1 && e.cd <= 0) {
          e.st = 0; e.cd = 3.2 - this.threat;
          const base = Math.atan2(e.ay - e.y, e.ax - e.x), shots = this.threat > 0.6 ? 3 : 1;
          for (let k = 0; k < shots; k++) { const a = base + (k - (shots - 1) / 2) * 0.2; const b = this.add('bolt', e.x, e.y, 0.4); b.vx = Math.cos(a) * 17; b.vy = Math.sin(a) * 17; }
        }
      } else if (e.k === 'trap') {
        e.vx = e.vy = 0;
        if (e.t > 1.2 && alive && d < e.r * 1.4) { const f = 13 * (1 - d / (e.r * 1.4)); this.x -= ux * f * dt; this.y -= uy * f * dt; if (d < 1.2) this.hurt(14, e.x, e.y); }
        if (e.t > 15) e.dead = true;
      } else if (e.k === 'hole') {
        e.vx += ux * 0.25 * dt; e.vy += uy * 0.25 * dt;
        if (alive && d < 16) { const f = 46 / (d + 2); this.x -= ux * f * dt; this.y -= uy * f * dt; }
        if (alive && d < e.r + cr) this.hurt(30, e.x, e.y);
        for (const o of this.ents) {
          if (o === e || o.dead || o.k === 'trap' || o.k === 'hole' || o.k === 'nova' || o.k === 'wave' || o.k === 'beam') continue;
          const hx = e.x - o.x, hy = e.y - o.y, hd = Math.hypot(hx, hy) + 0.1;
          if (hd < 11) { o.vx += hx / hd * 60 / (hd + 1) * dt; o.vy += hy / hd * 60 / (hd + 1) * dt; if (o.k === 'dust') { o.x += o.vx * dt; o.y += o.vy * dt; } }
          if (hd < e.r + 0.3) { if (HOSTILE[o.k]) this.kill(o, 'hole'); else o.dead = true; }
        }
        if (e.t > 40 && d > 30) e.dead = true;
      }

      // player fields act on hostiles
      const fixed = e.k === 'trap' || e.k === 'hole';
      if (repel && d < repelR + e.r && !fixed) {
        const f = (110 * (1 - d / (repelR + e.r)) + 30) / Math.max(1, e.r);
        e.vx -= ux * f * dt; e.vy -= uy * f * dt;
        if (e.k === 'rock' && e.vx * ux + e.vy * uy < -1) { if (!e.own) { e.own = true; e.vx *= s.sling; e.vy *= s.sling; } }
        if (e.st === 1 || e.st === 2) { if (e.k === 'seeker') { e.st = 3; e.cd = 1; } }
        this.damage(e, 7 * s.repel * dt, 'repel', true);
      } else if (held && !fixed && d < pullR) {
        const f = 9 * s.pull / Math.max(1, e.r * e.r) * this.charge; e.vx += (ux * 0.5 - uy) * f * dt; e.vy += (uy * 0.5 + ux) * f * dt;
      }
      if (this.mirrorT > 0 && !fixed && d < 2.4 * R + e.r + 0.5) { e.vx = -ux * 18; e.vy = -uy * 18; if (e.k === 'rock') e.own = true; else e.stun = 0.8; this.damage(e, 30, 'mirror'); }
      if (e.dead) continue;
      e.x += e.vx * dt * slow; e.y += e.vy * dt * slow;
      dx = this.x - e.x; dy = this.y - e.y; d = Math.hypot(dx, dy) + 1e-4;

      // formation weapons
      if (formed) {
        if (this.form === 2 && d > 1.5 * R - e.r && d < 3.3 * R + e.r) { this.damage(e, 36 * s.ringSpd * dt, 'ring', true); if (Math.random() < dt * 14) this.gfx.burst(e.x, e.y, this.themeC, 3, 7, 0.3, 0.4); }
        if (this.form === 6) {
          if (d < 12) { e.vx += (this.x - e.x) / d * 26 * dt / Math.max(1, e.r); e.vy += (this.y - e.y) / d * 26 * dt / Math.max(1, e.r); }
          if (d < 2.4 * R + e.r) { if (e.max <= (s.singu ? 180 : 70) * (1 + this.threat)) this.devour(e); else this.damage(e, 32 * dt, 'singu', true); }
        }
        if (this.form === 3) for (let k = 0; k < this.trail.length; k += 6) if (Math.hypot(e.x - this.trail[k], e.y - this.trail[k + 1]) < e.r + 1.2) { this.damage(e, 26 * dt, 'comet', true); break; }
        if (this.form === 5 && e.k !== 'trap' && e.k !== 'hole' && d < 2.5 * R + e.r + 0.3) {
          const a = Math.atan2(-dy, -dx) - this.shieldAng;
          if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 1.1 + s.guard * 0.35) {
            const nx = -dx / d, ny = -dy / d; e.vx = nx * 12; e.vy = ny * 12; e.x = this.x + nx * (2.55 * R + e.r + 0.3); e.y = this.y + ny * (2.55 * R + e.r + 0.3);
            if (e.k === 'rock') e.own = true; if (e.st) { e.st = 3; e.cd = 1; }
            this.damage(e, 10 + 40 * s.guard, 'shield'); this.gfx.burst(e.x, e.y, COL.friend, 14, 7, 0.4); this.snd.zap();
          }
        }
      }
      for (let k = 0; k < s.rings; k++) { const rr = (3 + k * 0.9) * R; if (Math.abs(d - rr) < e.r + 0.35) this.damage(e, 18 * s.ringSpd * dt, 'ring', true); }
      for (const h of helpers) { const hd = Math.hypot(h.x - e.x, h.y - e.y); if (hd < h.r + e.r + 0.3 || (h.ring && Math.abs(hd - h.ring) < e.r + 0.25)) this.damage(e, 28 * dt, 'companion', true); }
      if (e.dead) continue;
      if (s.devour && held && d < cr * 3 + e.r && e.max <= s.devour * (1 + this.threat * 2.6)) { this.devour(e); continue; }
      // flung rocks smash others
      if (e.k === 'rock' && e.own) {
        const sp = Math.hypot(e.vx, e.vy);
        if (sp > 5) {
          for (const o of this.ents) if (o !== e && !o.dead && HOSTILE[o.k] && Math.hypot(o.x - e.x, o.y - e.y) < o.r + e.r) { this.damage(o, (20 + sp) * e.r * s.sling * s.repel, 'rock'); if (e.hp < 1e8) this.damage(e, 30, 'rock'); break; }
          if (this.boss && !e.dead) for (const p of this.boss.parts) if (Math.hypot(p.x - e.x, p.y - e.y) < p.r + e.r) { this.damageBoss((30 + sp) * e.r * s.sling * s.repel, 'rock'); this.gfx.burst(e.x, e.y, COL.rock, 40, 10, 0.6); e.dead = true; break; }
        }
        if (d > 45) e.dead = true;
        continue;
      }
      // contact
      if (alive && d < cr + e.r * 0.85 && e.k !== 'trap' && e.k !== 'hole') {
        if (s.thorns) this.damage(e, s.thorns * dt, 'thorns', true);
        if (e.k === 'anti') { if (s.antiImm) this.devour(e); else { this.hurt(15, e.x, e.y); e.dead = true; this.gfx.burst(e.x, e.y, COL.anti, 60, 11); } }
        else if (e.k === 'rock' && e.r < cr * 0.62) this.devour(e);
        else if (e.k === 'rock') { if (this.inv <= 0) { this.hurt(7 + e.r * 7, e.x, e.y); this.kill(e, 'crash'); } }
        else this.hurt(e.k === 'sun' ? 18 : 12, e.x, e.y);
      }
      if (d > 75) e.dead = true;
    }
    // compact + recycle
    let w = 0;
    for (const e of this.ents) if (e.dead) { if (this.pool.length < 500) this.pool.push(e); } else this.ents[w++] = e;
    this.ents.length = w;
    if (this.boss) this.updateBoss(dt, repel, repelR, formed);
  }
  private devour(e: Ent) {
    this.gfx.burst(this.x, this.y, COL.purple, 20, 5, 0.5, 0.45);
    if (this.stats.devour && this.stats.regen) this.hp = Math.min(this.maxHp, this.hp + 3);
    this.kill(e, 'devour');
  }

  // ------------------------------------------------------------------ bosses
  spawnBoss(type: 0 | 1 | 2) {
    const loop = this.mode === 'surv' ? 1 + Math.floor(this.bossesDone / 3) * 0.8 + this.time / 900 : 1;
    const hp = [3000, 5500, 8500][type] * loop;
    this.boss = { type, x: this.x, y: this.y + 17, hp, max: hp, shield: type === 0 ? 260 * loop : 0, shieldMax: 260 * loop, t: 0, cd: 4, cd2: 7, ang: 0, phase: 1, dying: 0, chargeT: 0, vx: 0, vy: 0, grav: 0, parts: [], spawnT: 2.4 };
    this.snd.warn(); this.snd.boom(3); this.shake = 0.6; this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.35);
    this.emit('banner', { t: T(BOSS_NAMES[type][0], BOSS_NAMES[type][1]), s: T(['用斥力 (右键) 击碎外层护盾', '冲刺穿越能量连接', '引力方向会改变 · 躲避裂缝'][type], ['Break its shield with repulsion (RMB)', 'Dash through the energy link', 'Gravity shifts · dodge the rifts'][type]), warn: true });
  }
  private updateBoss(dt: number, repel: boolean, repelR: number, formed: boolean) {
    const b = this.boss!, R = this.stage.radius, cr = this.coreR, alive = this.deathT < 0;
    b.t += dt; b.spawnT = Math.max(0, b.spawnT - dt);
    if (b.dying > 0) {
      b.dying -= dt;
      if (Math.random() < dt * 9) { const p = b.parts[Math.floor(Math.random() * b.parts.length)] ?? b; const x = p.x + rnd(-3, 3), y = p.y + rnd(-3, 3); this.gfx.burst(x, y, b.type === 2 ? COL.purple : COL.sun, 70, 14, 1, 0.6); this.ring(x, y, rnd(2, 6), COL.white, 0.4); this.snd.boom(2); this.shake = 0.5; }
      if (b.dying <= 0) {
        this.supernova(b.x, b.y, 22, 300); this.gfx.burst(b.x, b.y, COL.white, 700, 30, 2, 0.6); this.addShock(b.x, b.y, 900, 40, 1);
        this.drop(b.x, b.y, this.need() * 1.6, 40); this.score += 5000 * (b.type + 1); this.bossesDone++; this.bossClock = 180; this.boss = null; this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.4);
        for (const e of this.ents) if (e.k === 'beam' || e.k === 'wave' || e.k === 'bolt') e.dead = true;
        if (this.mode === 'evo' && b.type === 2) {
          this.level = 50; this.pending = 0; this.chooseDelay = 0; this.evolve(STAGES.length - 1); this.winT = 0; this.inv = 99;
          for (const e of this.ents) if (HOSTILE[e.k]) this.kill(e);
        } else this.emit('toast', T('首领已击败 · 稳定度恢复', 'BOSS DEFEATED · integrity restored'));
      }
      return;
    }
    const frac = b.hp / b.max, phase = frac > 0.62 ? 1 : frac > 0.3 ? 2 : 3;
    if (phase !== b.phase) { b.phase = phase; this.freeze = 0.18; this.ring(b.x, b.y, 14, COL.red, 0.9); this.addShock(b.x, b.y, 400, 24, 0.8); this.shake = 0.8; this.snd.boom(3); this.emit('toast', T(`阶段 ${phase}`, `PHASE ${phase}`)); if (b.type === 0 && phase === 3) b.shield = b.shieldMax * 0.6; }
    const dx = this.x - b.x, dy = this.y - b.y, d = Math.hypot(dx, dy) + 1e-4, ux = dx / d, uy = dy / d;
    const ready = b.spawnT <= 0 && alive && this.evoT < 0;
    if (ready) { b.cd -= dt; b.cd2 -= dt; }
    const bolt = (x: number, y: number, a: number, sp: number) => { const o = this.add('bolt', x, y, 0.45); o.vx = Math.cos(a) * sp; o.vy = Math.sin(a) * sp; };
    const wave = (x: number, y: number) => { const o = this.add('wave', x, y, 1); o.vx = 11; this.snd.boom(1); };

    if (b.type === 0) {
      // drift / charge
      if (b.chargeT > 0) { b.chargeT -= dt; if (b.chargeT < 0.7) { b.x += b.vx * dt; b.y += b.vy * dt; this.gfx.burst(b.x, b.y, COL.boss, 4, 4, 0.6, 0.8); } }
      else { const want = d > 9 ? 1 : -0.4; const sp = 2.2 + b.phase * 0.5; b.x += ux * sp * want * dt; b.y += uy * sp * want * dt; }
      b.parts = [{ x: b.x, y: b.y, r: 3 }];
      // steals dust
      for (const e of this.ents) if ((e.k === 'dust' || e.k === 'mote') && !e.dead) { const hx = b.x - e.x, hy = b.y - e.y, hd = Math.hypot(hx, hy) + 0.1; if (hd < 15) { e.vx += hx / hd * 16 * dt; e.vy += hy / hd * 16 * dt; e.x += e.vx * dt; e.y += e.vy * dt; if (hd < 2.6) { e.dead = true; b.hp = Math.min(b.max, b.hp + 1.5); } } }
      if (ready && b.cd <= 0) { b.cd = 3.6 - b.phase * 0.4; const a = Math.atan2(dy, dx); for (let i = -1; i <= b.phase - 1; i++) { const m = this.add('rock', b.x + Math.cos(a) * 3.4, b.y + Math.sin(a) * 3.4, 0.9); m.vx = Math.cos(a + i * 0.28) * 9; m.vy = Math.sin(a + i * 0.28) * 9; m.hp = m.max = 40; m.val = 4; } }
      if (ready && b.cd2 <= 0) {
        b.cd2 = 7.5 - b.phase;
        if (b.phase === 3) wave(b.x, b.y);
        if (b.phase >= 2) { b.chargeT = 1.6; b.vx = ux * 26; b.vy = uy * 26; const t = this.add('beam', b.x, b.y, 2.2); t.ax = b.x + ux * 19; t.ay = b.y + uy * 19; t.cd = 0.9; t.st = 0.05; t.max = 0; this.spawnEnemy('seeker'); this.snd.warn(); }
      }
    } else if (b.type === 1) {
      b.x += (this.x - b.x) * dt * 0.12; b.y += (this.y - b.y) * dt * 0.12;
      b.ang += dt * (0.34 + b.phase * 0.13);
      const sep = b.phase === 1 ? 8 : b.phase === 2 ? 8.5 + Math.sin(b.t * 1.1) * 4 : 6.5 + Math.sin(b.t * 1.7) * 3.5;
      const ox = Math.cos(b.ang) * sep, oy = Math.sin(b.ang) * sep;
      b.parts = [{ x: b.x + ox, y: b.y + oy, r: 2.2 }, { x: b.x - ox, y: b.y - oy, r: 2.2 }];
      if (ready) {
        if (segDist(this.x, this.y, b.parts[0].x, b.parts[0].y, b.parts[1].x, b.parts[1].y) < 0.55 + cr * 0.5) this.hurt(9, this.x + uy, this.y - ux);
        if (b.cd <= 0) { b.cd = 3 - b.phase * 0.35; for (const p of b.parts) { const a = Math.atan2(this.y - p.y, this.x - p.x); for (let i = -1; i <= 1; i++) if (b.phase > 1 || i === 0) bolt(p.x, p.y, a + i * 0.26, 12); } }
        if (b.cd2 <= 0) { b.cd2 = 8 - b.phase; if (b.phase >= 2) for (const p of b.parts) for (let i = 0; i < 10; i++) bolt(p.x, p.y, i * 0.628 + b.t, 8); if (b.phase === 3) { const n = this.add('nova', this.x, this.y, 5.5); n.cd = 2.2; this.snd.warn(); } }
      }
      for (const p of b.parts) if (alive && Math.hypot(p.x - this.x, p.y - this.y) < p.r + cr) this.hurt(14, p.x, p.y);
    } else {
      b.x += (this.x - b.x) * dt * 0.05; b.y += (this.y + 6 - b.y) * dt * 0.05;
      b.parts = [{ x: b.x, y: b.y, r: 3.4 }];
      if (ready) {
        b.grav += dt * (b.phase === 3 ? 0.55 : 0.3);
        const gf = 2.4 + b.phase * 0.5;
        this.x += Math.cos(b.grav) * gf * dt - ux * Math.min(3, 30 / (d + 3)) * dt; this.y += Math.sin(b.grav) * gf * dt - uy * Math.min(3, 30 / (d + 3)) * dt;
        for (const e of this.ents) if (e.k === 'bolt' && !e.own) { e.vx += Math.cos(b.grav) * 3 * dt; e.vy += Math.sin(b.grav) * 3 * dt; }
        b.ang += dt * 2.1;
        if (b.cd <= 0) { b.cd = 0.34 - b.phase * 0.05; for (let i = 0; i < (b.phase === 1 ? 2 : 3); i++) { const a = b.ang + i * Math.PI * 2 / (b.phase === 1 ? 2 : 3); bolt(b.x + Math.cos(a) * 3, b.y + Math.sin(a) * 3, a + 0.5, 8.5); } }
        if (b.cd2 <= 0) {
          b.cd2 = 5.8 - b.phase * 0.6;
          wave(b.x, b.y);
          if (b.phase >= 2) for (let i = 0; i < b.phase; i++) { const a = rnd(0, 3.14), px = this.x + rnd(-6, 6) * (i ? 1 : 0), py = this.y + rnd(-5, 5) * (i ? 1 : 0); const t = this.add('beam', px - Math.cos(a) * 24, py - Math.sin(a) * 24, 0.8); t.ax = px + Math.cos(a) * 24; t.ay = py + Math.sin(a) * 24; t.cd = 1.35; t.st = 0.6; t.max = 1; this.snd.warn(); }
        }
      }
      if (alive && d < 3 + cr) this.hurt(26, b.x, b.y);
    }
    // player weapons on boss
    for (const p of b.parts) {
      const pd = Math.hypot(p.x - this.x, p.y - this.y);
      if (repel && pd < repelR + p.r) this.damageBoss(16 * this.stats.repel * dt, 'repel');
      if (formed && this.form === 2 && pd < 3.3 * R + p.r && pd > 1.5 * R - p.r) this.damageBoss(34 * this.stats.ringSpd * dt, 'ring');
      if (formed && this.form === 6 && pd < 4 * R + p.r) this.damageBoss(45 * dt, 'singu');
      for (let k = 0; k < this.stats.rings; k++) if (Math.abs(pd - (3 + k * 0.9) * R) < p.r) this.damageBoss(16 * this.stats.ringSpd * dt, 'ring');
    }
  }

  // ------------------------------------------------------------------ skill effects
  private updateFx(dt: number) {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i]; f.t += dt;
      if (f.k !== 'line' && f.k !== 'ring') {
        f.x = this.x; f.y = this.y;
        const hurtAll = (fn: (e: { x: number; y: number; r: number }) => number) => {
          for (let j = 0, n = this.ents.length; j < n; j++) { const e = this.ents[j]; if (!e.dead && HOSTILE[e.k]) { const v = fn(e); if (v) this.damage(e, v * dt, 'ult', true); } }
          if (this.boss) for (const p of this.boss.parts) { const v = fn(p); if (v) { this.damageBoss(v * dt, 'ult'); break; } }
        };
        const near = (e: { x: number; y: number; r: number }) => Math.hypot(e.x - f.x, e.y - f.y) < f.r + e.r;
        if (f.k === 'nebula') { hurtAll((e) => (near(e) ? 12 : 0)); for (const e of this.ents) if (HOSTILE[e.k] && near(e)) { e.vx *= 1 - dt * 2.5; e.vy *= 1 - dt * 2.5; } this.addShockRare(f, dt); }
        else if (f.k === 'flare' || f.k === 'pulsar') {
          const beams = f.k === 'flare' ? 4 : 2, spin = f.k === 'flare' ? 1.3 : 2.4, dps = f.k === 'flare' ? 70 : 160;
          hurtAll((e) => { for (let b = 0; b < beams; b++) { const a = f.t * spin + b * Math.PI * 2 / beams; if (segDist(e.x, e.y, f.x, f.y, f.x + Math.cos(a) * f.r, f.y + Math.sin(a) * f.r) < e.r + 1.1) return dps; } return 0; });
          this.clearBolts(6);
        } else if (f.k === 'horizon' || f.k === 'spiral' || f.k === 'crunch') {
          const pull = f.k === 'crunch' ? 90 : f.k === 'horizon' ? 34 : 14;
          for (const e of this.ents) {
            if (e.dead || e.k === 'nova' || e.k === 'wave' || e.k === 'beam') continue;
            const dx = f.x - e.x, dy = f.y - e.y, d = Math.hypot(dx, dy) + 0.1; if (d > f.r) continue;
            e.vx += dx / d * pull * dt; e.vy += dy / d * pull * dt;
            if (!HOSTILE[e.k]) { e.x += dx / d * pull * 0.3 * dt; e.y += dy / d * pull * 0.3 * dt; }
            if (f.k === 'horizon' && HOSTILE[e.k] && d < 3 * this.stage.radius && e.max <= 120 * (1 + this.threat * 2.6)) this.devour(e);
          }
          if (f.k !== 'crunch') hurtAll((e) => (near(e) ? (f.k === 'horizon' ? 45 : 65) : 0));
          if (f.k === 'crunch' && f.t >= f.life) { this.damageArea(this.x, this.y, f.r + 6, 420, 30, 'ult'); this.clearBolts(60); this.addShock(this.x, this.y, 1000, 44, 1); this.ring(this.x, this.y, 34, COL.white, 1.1); this.gfx.burst(this.x, this.y, COL.white, 600, 34, 1.6, 0.6); this.shake = 1; this.flash = settings.lowFlash ? 0.2 : 0.8; this.snd.boom(5); }
        }
      }
      if (f.t >= f.life) this.fx.splice(i, 1);
    }
  }
  private addShockRare(f: Fx, dt: number) { if (Math.random() < dt * 1.5) this.addShock(f.x, f.y, 60, 12, 1); }

  // ------------------------------------------------------------------ sandbox
  place(type: string, x: number, y: number) {
    if (this.placed.length >= 60) { this.emit('toast', T('场景天体已达上限 (60)', 'Scene is full (60)')); return; }
    const o: Placed = { type, x, y, vx: 0, vy: 0, t: 0 };
    if (type === 'planet' || type === 'meteor') {
      // circular orbit around the strongest nearby source
      let best: Placed | null = null, bs = 0;
      for (const p of this.placed) { const m = this.massOf(p.type); if (m > 0) { const s = m / ((p.x - x) ** 2 + (p.y - y) ** 2 + 1); if (s > bs) { bs = s; best = p; } } }
      const c = best ?? { x: 0, y: 0, type: 'core' } as Placed, m = best ? this.massOf(best.type) : 90 * this.sb.coreMass;
      const dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy) + 0.1, v = Math.sqrt(m * this.sb.gravity * d / (d + 1)) / Math.sqrt(d) * this.sb.orbit;
      o.vx = -dy / d * v; o.vy = dx / d * v;
    }
    this.placed.push(o); this.ring(x, y, 2.5, this.themeA); this.addShock(x, y, 120, 12, 0.5); this.snd.ui();
  }
  removeNear(x: number, y: number) {
    let bi = -1, bd = 3;
    this.placed.forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; bi = i; } });
    if (bi >= 0) { this.gfx.burst(this.placed[bi].x, this.placed[bi].y, COL.white, 50, 8); this.placed.splice(bi, 1); this.snd.boom(0.6); }
  }
  massOf(t: string) { return t === 'star' ? 130 : t === 'hole' ? 260 : t === 'attract' ? 160 : t === 'repel' ? -140 : t === 'planet' ? 20 : 0; }
  private updateSandbox(dt: number) {
    const P = this.placed;
    for (let i = P.length - 1; i >= 0; i--) {
      const o = P[i]; o.t += dt;
      if (o.type === 'emitter' && o.t > 0.9) { o.t = 0; if (P.length < 45) { const a = rnd(0, 6.28); P.push({ type: 'meteor', x: o.x, y: o.y, vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, t: 0 }); } }
      if (o.type !== 'planet' && o.type !== 'meteor') continue;
      let ax = 0, ay = 0, gone = false;
      const pull = (x: number, y: number, m: number) => { const dx = x - o.x, dy = y - o.y, r2 = dx * dx + dy * dy + 1, d = Math.sqrt(r2); ax += dx / d * m * this.sb.gravity / r2 * d / (d + 1); ay += dy / d * m * this.sb.gravity / r2 * d / (d + 1); };
      pull(0, 0, 90 * this.sb.coreMass);
      for (const p of P) if (p !== o) { const m = this.massOf(p.type); if (!m) continue; pull(p.x, p.y, m); if (p.type === 'hole' && Math.hypot(p.x - o.x, p.y - o.y) < 1.4) gone = true; }
      o.vx += ax * dt; o.vy += ay * dt; o.x += o.vx * dt; o.y += o.vy * dt;
      if (Math.hypot(o.x, o.y) < this.coreR + 0.3 || Math.hypot(o.x, o.y) > 90 || (o.type === 'meteor' && o.t > 40)) gone = true;
      if (o.type === 'meteor' && Math.random() < dt * 14) this.gfx.burst(o.x, o.y, COL.rock, 1, 0.6, 1.2, 0.4);
      if (gone) { this.gfx.burst(o.x, o.y, COL.purple, 30, 6); const j = P.indexOf(o); if (j >= 0) P.splice(j, 1); }
    }
  }
  saveScene() { write('stardust.scene', { placed: this.placed, sb: this.sb, theme: this.theme, form: this.form }); this.emit('toast', T('场景已保存', 'Scene saved')); }
  loadScene(silent = false) {
    this.placed = [];
    try {
      const d = JSON.parse(localStorage.getItem('stardust.scene') || 'null');
      if (d?.placed) { this.placed = d.placed; Object.assign(this.sb, d.sb); this.theme = d.theme ?? 0; this.applyTheme(THEMES[this.theme]); if (d.form) this.setForm(d.form); if (!silent) this.emit('toast', T('场景已载入', 'Scene loaded')); return; }
    } catch { /* corrupted save */ }
    this.placed = [{ type: 'star', x: -11, y: 4, vx: 0, vy: 0, t: 0 }, { type: 'planet', x: -11, y: 8.5, vx: 5, vy: 0, t: 0 }, { type: 'hole', x: 12, y: -4, vx: 0, vy: 0, t: 0 }];
  }
  resetScene() { this.placed = []; Object.assign(this.sb, { gravity: 1, timeScale: 1, coreMass: 1, orbit: 1, damping: 1, trail: 1, bloom: 0.75 }); this.gfx.clearSparks(); this.gfx.sim.uniforms.uInit.value = 1; }

  // ------------------------------------------------------------------ particle field parameters
  syncParticles() {
    const u = this.gfx.sim.uniforms, inp = this.input, st = this.stage, combat = this.combat;
    const col = this.gfx.pUni;
    col.uColA.value.lerp(this.themeA, 0.05); col.uColB.value.lerp(this.themeB, 0.05); col.uColC.value.lerp(this.themeC, 0.05);
    const wells = u.uWells.value as THREE.Vector4[], sw = u.uWellSwirl.value as number[];
    let n = 0;
    const well = (x: number, y: number, g: number, swirl = 0.3) => { if (n < 10) { wells[n].set(x, y, 0, g); sw[n] = swirl; n++; } };
    const title = this.mode === 'title', intro = this.mode === 'intro';
    let radius = combat ? st.radius : title ? 2.5 : this.mode === 'zen' ? 2.2 : 1.5 * Math.cbrt(this.sb.coreMass);
    let spring = 15, damp = 4.6, free = 0, collapse = 0, noise = combat ? st.noise : 0.8, swirl = combat ? st.swirl : 0;
    let form = this.form, from = this.prevForm, mix = this.mix;
    let cx = this.x, cy = this.y, vx = this.vx, vy = this.vy;
    const hold = inp.lmb && (title || this.holding);
    if (title && window.innerHeight > window.innerWidth) radius = 1.7;
    if (this.form === 18 || this.form === 7 || this.form === 16) radius = combat ? radius : Math.min(radius, window.innerWidth < window.innerHeight ? 1.1 : 2.2);
    if (title || this.mode === 'zen') {
      if (hold) { spring = 1.6; damp = 1.6; well(inp.px, inp.py, (title ? 190 : 170 + 160 * this.charge) * this.zenGravity, 0.45); }
      else { well(inp.px, inp.py, inp.inside ? 16 * this.zenGravity : 0, 1.6); if (this.mode === 'zen') { spring = 11 * Math.min(1.5, 0.4 + this.zenGravity * 0.6); } }
      if (inp.rmb) { well(inp.px, inp.py, -260, 0.1); spring = 3; }
    } else if (this.mode === 'sandbox') {
      if (!this.tool && inp.lmb) { spring = 1.6; damp = 1.6; well(inp.px, inp.py, 220 * this.sb.gravity, 0.5 * this.sb.orbit); }
      if (!this.tool && inp.rmb) well(inp.px, inp.py, -260, 0.1);
      spring *= this.sb.gravity; damp *= this.sb.damping;
      for (const p of this.placed) { const m = this.massOf(p.type); if (m) well(p.x, p.y, m * 0.8 * this.sb.gravity, (p.type === 'hole' ? 1.3 : 0.6) * this.sb.orbit); }
      swirl = this.sb.orbit * 0.3 - 0.3;
    } else if (combat) {
      if (this.holding) { radius *= 1 - 0.32 * this.charge; well(this.x, this.y, 50 + 130 * this.charge, 0.8); swirl += this.charge * 1.6; }
      if (inp.rmb && this.energy > 1) { well(this.x, this.y, -190, 0.15); radius *= 1.5; }
      if (this.form === 6) { swirl += 1.5; radius *= 0.95; }
      let k = 0;
      for (const e of this.ents) { if (k >= 5) break; if (e.k === 'hole') { well(e.x, e.y, 200, 1.2); k++; } else if (e.k === 'trap') { well(e.x, e.y, 80, 1); k++; } else if (e.k === 'sun') { well(e.x, e.y, 28, 0.6); k++; } else if (e.k === 'anti') { well(e.x, e.y, -30, 0); k++; } }
      if (this.boss) for (const p of this.boss.parts) well(p.x, p.y, this.boss.type === 1 ? 70 : this.boss.type === 0 ? 190 : 230, 1);
    }
    if (this.evoT >= 0) {
      const t = this.evoT;
      if (t < 1.9) { collapse = Math.min(1, Math.pow(t / 1.5, 2)); swirl += t * 3.5; spring = 15 + t * 12; noise *= Math.max(0, 1 - t); }
      else if (t < 2.8) { free = 1 - Math.max(0, (t - 2.25) / 0.55); spring = 6; damp = 1.6; noise = 2.5; radius *= 1.7; }
      else { spring = 9; radius *= 1 + Math.max(0, 3.4 - t) * 0.5; }
    }
    if (this.deathT >= 0) free = Math.min(1, this.deathT * 1.6);
    if (intro) {
      const t = this.introT;
      cx = cy = vx = vy = 0; form = from = 0; mix = 1;
      if (t < 0.9) { collapse = -t * 0.3; spring = 3; } else if (t < 1.7) { free = 1; noise = 2; if (t < 1.0 && !this.shocks.length) this.addShock(0, 0, 900, 34, 0.7); }
      else { radius = 1; spring = 3 + (t - 1.7) * 14; damp = 5; }
      for (let i = this.shocks.length - 1; i >= 0; i--) { const s = this.shocks[i]; s.r += s.v / 60; s.life -= 1 / 60; if (s.life <= 0) this.shocks.splice(i, 1); }
    }
    if (form === 18 && this.mode === 'zen' && !hold && !inp.rmb) { spring = 24; damp = 6.5; noise = 0.15; }
    u.uFormA.value = from; u.uFormB.value = form; u.uMix.value = mix;
    u.uCenter.value.set(cx, cy, 0); u.uCenterVel.value.set(vx, vy, 0);
    u.uRadius.value += (radius - u.uRadius.value) * 0.09;
    u.uSpring.value = spring; u.uDamp.value = damp; u.uFree.value = free; u.uCollapse.value = collapse; u.uNoise.value = noise; u.uSwirl.value = swirl;
    u.uSpin.value = combat ? st.spin : 1; u.uShieldAng.value = this.shieldAng; u.uMoveAng.value = this.moveAng;
    u.uFreeFrac.value = form === 18 ? 0.04 : combat ? 0.13 : 0.1;
    u.uFollow.value = form === 3 ? 0.55 : 0.86;
    u.uPointer.value.set(inp.inside ? inp.px : 999, inp.py); u.uPointerVel.value.set(clamp(inp.pvx, -40, 40), clamp(inp.pvy, -40, 40));
    for (; n < 10; n++) { wells[n].w = 0; sw[n] = 0; }
    const sh = u.uShock.value as THREE.Vector4[];
    for (let i = 0; i < 6; i++) { const s = this.shocks[i]; if (s) sh[i].set(s.x, s.y, s.r, s.s * Math.min(1, s.life * 3)); else sh[i].w = 0; }
    const g = this.gfx;
    col.uIntensity.value = (combat ? 1 - this.stageIdx * 0.04 : 1) * clamp(Math.sqrt(16000 / g.particleCount), 0.3, 1.5) * (combat ? 0.4 : 0.62) * (this.deathT >= 0 ? Math.max(0.25, 1 - this.deathT * 0.2) : 1);
    col.uFlash.value = Math.min(1.2, this.flash) + this.charge * 0.35 + (this.evoT >= 0 && this.evoT < 1.9 ? this.evoT * 0.45 : 0);
    col.uDark.value = form === 6 ? mix : 0;
    col.uTrail.value = 0.065 * (form === 3 ? 1.8 : 1) * (this.mode === 'sandbox' ? this.sb.trail : 1);
  }

  // ------------------------------------------------------------------ drawing
  draw() {
    const g = this.gfx, t = this.clock;
    g.begin();
    const tmp = this.tmp;
    if (this.mode === 'title' || this.mode === 'intro') { g.body(0, 0, 0, 1.1, 0, this.themeA, this.mode === 'title' ? 0.45 : Math.max(0, 1 - this.introT)); return; }
    if (this.combat) { // faint world grid: you can feel where you are moving
      const gs = 9, ox = Math.round(this.x / gs) * gs, oy = Math.round(this.y / gs) * gs;
      for (let i = -5; i <= 5; i++) for (let j = -3; j <= 3; j++) g.body(ox + i * gs, oy + j * gs, -2, 0.3, 0, COL.clone, 0.3);
    }
    const beam = (x: number, y: number, x2: number, y2: number, w: number, c: THREE.Color, a: number, live: number) => {
      const len = Math.hypot(x2 - x, y2 - y) / 2; g.body((x + x2) / 2, (y + y2) / 2, 0, w, 11, c, a, live, Math.atan2(y2 - y, x2 - x), len / w);
    };
    for (const e of this.ents) {
      const h = e.hit > 0 ? 1.8 : 1;
      switch (e.k) {
        case 'dust': g.body(e.x, e.y, Math.sin(t + e.seed * 9) * 0.3, e.r * 1.7, 0, COL.dust, 0.75); break;
        case 'mote': g.body(e.x, e.y, 0, e.r * 1.5, 0, this.themeA, 0.9); break;
        case 'gold': g.body(e.x, e.y, 0, e.r * 1.9 * (1 + Math.sin(t * 4 + e.seed * 9) * 0.12), 1, COL.gold, 1); break;
        case 'shard': g.body(e.x, e.y, 0, e.r * 1.3, 2, COL.shard, 1, 0, t * 1.4 + e.seed * 6); break;
        case 'rock': g.body(e.x, e.y, 0, e.r, 3, e.own ? COL.friend : COL.rock, h > 1 ? 1.3 : 1, e.seed, t * (e.seed - 0.5) * 2); break;
        case 'seeker': g.body(e.x, e.y, 0, e.r, 4, COL.seeker, (e.st === 1 ? 1 + Math.sin(e.t * 30) * 0.5 : 1) * h, e.seed);
          if (e.st === 1) beam(e.x, e.y, e.x + e.ax * 12, e.y + e.ay * 12, 0.7, COL.warn, 0.8, 0.4); break;
        case 'anti': g.body(e.x, e.y, 0, e.r * 1.2, 5, COL.anti, h, e.seed); break;
        case 'sun': g.body(e.x, e.y, 0, e.r, 7, COL.sun, h, e.seed); if (e.st === 1) beam(e.x, e.y, e.x + (e.ax - e.x) * 1.5, e.y + (e.ay - e.y) * 1.5, 0.45, COL.warn, 0.9, 1 - e.cd); break;
        case 'hole': g.body(e.x, e.y, 0, e.r, 6, COL.hole, h, e.seed); break;
        case 'trap': if (e.t < 1.2) g.body(e.x, e.y, 0, e.r, 9, COL.trap, 1, e.t / 1.2); else g.body(e.x, e.y, 0, e.r, 8, COL.trap, 0.8 * h, e.seed); break;
        case 'nova': g.body(e.x, e.y, 0, e.r, 9, COL.sun, 1, clamp(1 - e.cd / 2.6, 0, 1)); g.body(e.x, e.y, 0, 0.6 + (2.6 - e.cd) * 0.3, 7, COL.gold, 0.9, e.seed); break;
        case 'bolt': g.body(e.x, e.y, 0, 0.8, 0, e.own ? COL.friend : COL.bolt, 1.6); g.body(e.x - e.vx * 0.04, e.y - e.vy * 0.04, 0, 0.5, 0, e.own ? COL.friend : COL.bolt, 1); break;
        case 'wave': g.body(e.x, e.y, 0, e.r, 12, COL.red, 0.9, 1.6 / Math.max(2, e.r)); break;
        case 'beam': if (e.cd > 0) beam(e.x, e.y, e.ax, e.ay, e.r, COL.warn, 0.85, clamp(1 - e.cd, 0, 0.99)); else beam(e.x, e.y, e.ax, e.ay, e.r * 1.6, COL.rift, Math.min(1, e.st * 3), 2); break;
      }
    }
    if (this.mode === 'sandbox') for (const p of this.placed) {
      const m: Record<string, [number, number, THREE.Color]> = { star: [7, 1.7, COL.sun], planet: [10, 0.8, COL.friend], hole: [6, 1.4, COL.hole], attract: [8, 2.4, COL.friend], repel: [12, 2, COL.red], nebula: [13, 7, COL.purple], meteor: [3, 0.45, COL.rock], emitter: [5, 0.8, COL.gold] };
      const [ty, r, c] = m[p.type] ?? m.planet; g.body(p.x, p.y, p.type === 'nebula' ? -3 : 0, r, ty, c, 1, p.type === 'planet' ? 2 : p.type === 'repel' ? 0.3 : (p.x * 0.37) % 1);
    }
    if (this.combat) for (const e of this.ents) {
      if (!HOSTILE[e.k] || e.own || e.k === 'trap') continue;
      g.over(e.x, e.y, e.r * 1.5 + 0.25, 15, e.weak >= 0 ? COL.gold : COL.red, e.weak >= 0 ? 1 : 0.75, 0, e.weak >= 0 ? t * 2 : 0.0);
      if (e.weak >= 0) g.over(e.x, e.y, e.r * 2.1 + 0.4, 12, COL.gold, 0.8 + Math.sin(t * 6) * 0.2, 0.3);
    }
    // bosses
    const b = this.boss;
    if (b) {
      const appear = 1 - b.spawnT / 2.4, fl = b.dying > 0 ? 1 + Math.sin(t * 40) * 0.5 : 1;
      if (b.type === 0) for (const p of b.parts) { g.body(p.x, p.y, 0, p.r * appear, 7, COL.boss, fl, 0.3); g.body(p.x, p.y, 0, 1.5 * appear, 6, COL.red, 1, 0); if (b.shield > 0) g.body(p.x, p.y, 0, 4.4 + Math.sin(t * 3) * 0.15, 12, COL.white, 0.35 + 0.6 * b.shield / b.shieldMax, 0.25); }
      if (b.type === 1 && b.parts.length === 2) { const [p, q] = b.parts; for (const s of b.parts) g.body(s.x, s.y, 0, s.r * appear, 7, s === p ? COL.sun : C(0x6fb8ff), fl, s === p ? 0.2 : 0.8); if (b.spawnT <= 0 && b.dying <= 0) beam(p.x, p.y, q.x, q.y, 0.9, COL.gold, 0.85, 2); }
      if (b.type === 2) for (const p of b.parts) { g.body(p.x, p.y, -1, p.r * 4, 13, COL.purple, 0.55 * appear, 0.4); g.body(p.x, p.y, 0, p.r * appear, 6, COL.rift, fl); g.body(p.x, p.y, 0, p.r * 0.45 * appear, 4, COL.red, 0.8, 0.5);
        const gx = Math.cos(b.grav), gy = Math.sin(b.grav); for (let i = 1; i < 6; i++) g.body(this.x + gx * (3 + i * 0.9 + (t * 3 % 0.9)), this.y + gy * (3 + i * 0.9 + (t * 3 % 0.9)), 0, 0.32, 2, COL.rift, 0.9 - i * 0.12, 0, b.grav - Math.PI / 2); }
    }
    // player
    const alive = this.deathT < 0, cr = this.coreR;
    if (this.combat) {
      const st = this.stageIdx, pulse = 1 + this.flash * 1.6 + this.charge * 0.5;
      if (alive) {
        g.body(this.x, this.y, -0.5, cr * 3.2, 0, this.themeA, 0.16 + this.charge * 0.3 + this.flash);
        const k = this.evoT >= 0 && this.evoT < 1.9 ? Math.max(0.25, 1 - this.evoT * 0.5) : this.evoT >= 1.9 ? Math.min(1, (this.evoT - 1.9) * 2 + 0.3) : 1;
        g.body(this.x, this.y, 0, cr * (st === 0 ? 1.5 : 1) * k, 10, this.themeA, this.inv > 0 && this.evoT < 0 && Math.sin(t * 24) > 0.3 ? 0.6 : Math.min(1.25, pulse), st);
        if (this.charge > 0.1) g.body(this.x, this.y, 0, cr * (5.5 - this.charge * 2.5), 12, this.themeA, this.charge * 0.7, 0.1);
        if (this.input.rmb && this.energy > 1) for (let i = 0; i < 3; i++) { const p = (t * 1.6 + i / 3) % 1; g.body(this.x, this.y, 0, (5 + cr * 2) * this.stats.repel * (0.15 + p * 0.85), 12, C(0xbfe4ff), (1 - p) * 0.8, 0.12); }
        if (this.stats.shield && this.shieldCd <= 0) g.body(this.x, this.y, 0, cr * 2.1, 12, COL.friend, 0.45, 0.15);
      } else g.body(this.x, this.y, 0, cr, 10, this.themeA, Math.max(0, 1 - this.deathT), st);
      if (alive) {
        for (let k = 0; k < this.stats.rings; k++) { const rr = (3 + k * 0.9) * this.stage.radius; g.body(this.x, this.y, 0, rr, 12, this.themeC, 0.28, 0.05); for (let j = 0; j < 3; j++) { const a = t * (2.2 - k * 0.3) * this.stats.ringSpd + j * 2.09; g.body(this.x + Math.cos(a) * rr, this.y + Math.sin(a) * rr, 0, 0.55, 1, this.themeC, 0.9); } }
        const helpers = (this as any).helpers as { x: number; y: number; r: number; ring: number }[] | undefined;
        helpers?.forEach((h, i) => { const clone = this.stats.quantum && i === helpers.length - 1; g.body(h.x, h.y, 0, h.r, 10, clone ? COL.clone : COL.gold, clone ? 0.6 : 1, clone ? st : 4); if (h.ring) g.body(h.x, h.y, 0, h.ring, 12, COL.gold, 0.6, 0.1); });
      }
    } else if (this.mode === 'sandbox') g.body(0, 0, 0, cr, 10, this.themeA, 1, 3);
    else if (this.mode === 'zen') { g.body(this.x, this.y, -0.5, 1.6, 0, this.themeA, 0.2 + this.charge * 0.5); if (this.input.rmb) for (let i = 0; i < 3; i++) { const p = (t * 1.6 + i / 3) % 1; g.body(this.input.px, this.input.py, 0, 1 + p * 8, 12, C(0xbfe4ff), (1 - p) * 0.7, 0.1); } }
    if (this.evoT >= 0 && this.combat) {
      const q = this.evoT, x = this.x, y = this.y, sa = C(this.stage.a), sc = C(this.stage.c);
      const ray = (a: number, r0: number, r1: number, w: number, c: THREE.Color, al: number) => { const half = (r1 - r0) / 2, m = r0 + half; if (half > 0.1) g.over(x + Math.cos(a) * m, y + Math.sin(a) * m, w, 11, c, al, 2, a, half / w); };
      if (q < 1.5) {
        for (let i = 0; i < 40; i++) { const a = i * 2.39996 + q * 0.6, p = (q * (1.1 + (i % 5) * 0.18) + i * 0.137) % 1, r = 2 + (1 - p * p) * 26; ray(a, r, r + 1.5 + p * 7, 0.12 + p * 0.16, i % 3 ? sa : sc, p * Math.min(1, q * 2)); }
        for (let i = 0; i < 3; i++) { const p = (q * 1.5 + i / 3) % 1; g.over(x, y, 18 * (1 - p) + 1, 12, sa, p * 0.9, 0.04); }
      }
      if (q >= 1.3 && q < 1.9) { const p = (q - 1.3) / 0.6; g.over(x, y, 0.5 + Math.sin(q * 70) * 0.08 + p * 0.5, 0, COL.white, 2.5); ray(0, -30 * p, 30 * p, 0.12, COL.white, p); }
      if (q >= 1.9) {
        const p = (q - 1.9) / 1.7, fade = Math.pow(1 - p, 2) * (settings.lowFlash ? 0.35 : 0.85);
        for (let i = 0; i < 18; i++) ray(i * Math.PI / 9 + p * 0.5 + (i % 2) * 0.09, 1.5, 6 + Math.min(1, p * 5) * (i % 3 ? 22 : 36), (i % 3 ? 0.5 : 1.1) * (0.4 + fade), i % 2 ? sa : sc, fade * 0.8);
        ray(0, -44, 44, 1.6 * fade + 0.1, COL.white, fade); ray(Math.PI / 2, -15, 15, 0.7 * fade + 0.1, sa, fade);
        g.over(x, y, 1 + p * 34, 12, COL.white, fade, 0.06); g.over(x, y, 3 + p * 8, 0, sa, fade * 1.4);
      }
    }
    if (this.combat && this.deathT < 0 && this.evoT < 0) {
      const gold = tmp.set(this.frenzy > 0 ? 0xffd494 : 0xffffff), br = Math.max(1.5, cr * 2.1);
      g.over(this.x, this.y, br, 14, gold, 1, clamp(this.hp / this.maxHp, 0, 1));
      g.over(this.x, this.y, cr * 0.5, 0, COL.white, 1.1);
      if (this.mirrorT > 0) g.over(this.x, this.y, 2.4 * this.stage.radius + 1, 12, COL.friend, Math.min(1, this.mirrorT), 0.5);
      const dx = this.input.px - this.x, dy = this.input.py - this.y, l = Math.hypot(dx, dy);
      if (l > br + 1) for (let d = br + 0.8; d < l; d += 1.3) g.over(this.x + dx / l * d, this.y + dy / l * d, 0.13, 0, COL.white, 0.55);
      const edge = (x: number, y: number, c: THREE.Color, s: number) => { const ex = x - this.x, ey = y - this.y, k = Math.max(Math.abs(ex) / (this.viewW * 0.86), Math.abs(ey) / (this.viewH * 0.74)); if (k > 1) g.over(this.x + ex / k, this.y + ey / k, s, 2, c, 1, 0, Math.atan2(ey, ex) - Math.PI / 2); };
      if (this.boss) edge(this.boss.x, this.boss.y, COL.red, 1.3);
      for (const e of this.ents) if (e.weak >= 0) edge(e.x, e.y, COL.gold, 0.9);
    }
    // effects
    for (const f of this.fx) {
      const p = f.t / f.life, fade = Math.min(1, (f.life - f.t) * 3);
      if (f.k === 'ring') g.body(f.x, f.y, 0, Math.max(0.1, f.r * (1 - Math.pow(1 - p, 3))), 12, f.c, (1 - p) * 0.95, 0.08 * (1 - p));
      else if (f.k === 'line') beam(f.x, f.y, f.x2, f.y2, f.r, f.c, 1 - p, 2);
      else if (f.k === 'nebula') for (let i = 0; i < 6; i++) g.body(f.x + Math.cos(t * 0.5 + i) * f.r * 0.45, f.y + Math.sin(t * 0.7 + i * 1.7) * f.r * 0.45, -1, f.r * 0.7, 13, i % 2 ? this.themeA : this.themeC, fade * 0.7, i * 0.13);
      else if (f.k === 'flare' || f.k === 'pulsar') { const n = f.k === 'flare' ? 4 : 2, sp = f.k === 'flare' ? 1.3 : 2.4; for (let i = 0; i < n; i++) { const a = f.t * sp + i * Math.PI * 2 / n; beam(f.x, f.y, f.x + Math.cos(a) * f.r, f.y + Math.sin(a) * f.r, f.k === 'flare' ? 1.4 : 1, f.k === 'flare' ? COL.sun : COL.friend, fade, 2); } }
      else if (f.k === 'horizon') { g.body(f.x, f.y, 0, this.stage.radius * 2.2 * Math.min(1, f.t * 3), 6, tmp.set(0xffa050), fade); g.body(f.x, f.y, 0, f.r * (1 - (f.t * 1.4 % 1)), 12, COL.purple, fade * 0.5, 0.1); }
      else if (f.k === 'spiral') for (let i = 0; i < 90; i++) { const rr = (i / 90) * f.r, a = f.t * 3 + (i % 3) * 2.09 + rr * 0.28; g.body(f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr, 0, 0.9, 0, i % 7 ? this.themeA : this.themeC, fade); }
      else if (f.k === 'crunch') { g.body(f.x, f.y, 0, f.r * (1 - p) + 1, 12, COL.white, p, 0.1); g.body(f.x, f.y, 0, 2 + p * 3, 6, COL.rift, 1); }
    }
  }

  lenses(out: { x: number; y: number; r: number; s: number }[]) {
    out.length = 0;
    if (this.combat && (this.stageIdx === 6 || this.stageIdx === 8) && this.deathT < 0) out.push({ x: this.x, y: this.y, r: this.coreR * 1.9, s: 0.8 });
    else if (this.combat && this.charge > 0.2) out.push({ x: this.x, y: this.y, r: this.coreR * 2.6, s: this.charge * 0.22 });
    for (const e of this.ents) if (e.k === 'hole' && out.length < 3) out.push({ x: e.x, y: e.y, r: e.r * 2, s: 1 });
    if (this.boss?.type === 2) out.push({ x: this.boss.x, y: this.boss.y, r: 6.5, s: 1 });
    if (this.mode === 'sandbox') for (const p of this.placed) if (p.type === 'hole' && out.length < 4) out.push({ x: p.x, y: p.y, r: 2.8, s: 1 });
  }
}
