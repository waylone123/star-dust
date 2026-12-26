export type Lang = 'zh' | 'en';
export type Settings = { lang: Lang; quality: 'auto' | 'low' | 'medium' | 'high' | 'ultra'; master: number; sfx: number; music: number; mute: boolean;
  shake: boolean; reduceMotion: boolean; lowFlash: boolean; trails: boolean; debug: boolean; tutorialDone: boolean };
export type Records = { bestEvo: number; bestSurv: number; longest: number; wins: number };

const read = <T>(k: string, d: T): T => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch { return d; } };
export const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } };
const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
export const settings: Settings = read<Settings>('stardust.settings', { lang: 'zh', quality: 'auto', master: 0.7, sfx: 0.8, music: 0.5, mute: false,
  shake: true, reduceMotion: false, lowFlash: false, trails: true, debug: false, tutorialDone: false });
export const records: Records = read<Records>('stardust.records', { bestEvo: 0, bestSurv: 0, longest: 0, wins: 0 });
export const saveSettings = () => write('stardust.settings', settings);
export const isTouch = coarse;
export const T = (zh: string, en: string) => (settings.lang === 'zh' ? zh : en);

/** formations: index matches the shader. first 7 are the gameplay set. */
export const FORMS: [string, string, string, string][] = [
  ['球体', 'Sphere', '均衡 · 受伤 -20%', 'Balanced · -20% damage'],
  ['星系', 'Galaxy', '吸收范围 +60% · 受伤 +15%', '+60% absorb · +15% damage taken'],
  ['星环', 'Saturn', '星环切割敌人', 'Ring shreds enemies'],
  ['彗星', 'Comet', '移速 +45% · 尾迹灼伤', '+45% speed · burning wake'],
  ['波浪', 'Wave', '周期性能量波', 'Periodic energy waves'],
  ['护盾', 'Shield', '朝威胁方向格挡', 'Blocks toward threats'],
  ['奇点', 'Singularity', '吞噬 · 持续耗能', 'Devour · drains energy'],
  ['DNA 双螺旋', 'DNA Helix', '', ''], ['莫比乌斯环', 'Möbius', '', ''], ['玫瑰曲线', 'Rose', '', ''], ['爱心', 'Heart', '', ''],
  ['土星', 'Planet Saturn', '', ''], ['龙卷风', 'Tornado', '', ''], ['星系碰撞', 'Collision', '', ''], ['环面', 'Torus', '', ''],
  ['吸积盘', 'Accretion', '', ''], ['三维波浪', '3D Wave', '', ''], ['烟花', 'Fireworks', '', ''], ['粒子文字', 'Text', '', ''],
];

/** casting: pressing 1-7 switches formation and fires its skill. [zh, en, desc zh, desc en, cooldown s] */
export const SKILLS: [string, string, string, string, number][] = [
  ['聚核', 'Core Guard', '回血 12% · 1.5 秒无敌 · 震开敌人', 'Heal 12%, 1.5s invulnerable, shove', 16],
  ['引潮', 'Tidal Pull', '吸光远处星尘 · 把敌人拽成一团', 'Vacuum dust, bunch enemies up', 12],
  ['环斩', 'Ring Slash', '环形斩击 · 清除子弹', 'Ring cut that clears bolts', 8],
  ['突刺', 'Comet Lance', '朝鼠标贯穿冲撞', 'Pierce toward the cursor', 7],
  ['震荡', 'Shockstun', '周围敌人定身 2.5 秒', 'Stun nearby foes 2.5s', 13],
  ['镜盾', 'Mirror', '3 秒内反弹一切弹体', 'Reflect everything for 3s', 14],
  ['坍缩', 'Collapse', '吸入后引爆 · 最强一击', 'Implode then detonate', 20],
];
export type Stage = { lv: number; zh: string; en: string; a: number; b: number; c: number; ult: [string, string]; cd: number; radius: number; cam: number; swirl: number; noise: number; spin: number };
export const STAGES: Stage[] = [
  { lv: 1, zh: '星际尘埃', en: 'Cosmic Dust', a: 0x6fe4ff, b: 0x3550c8, c: 0xffd494, ult: ['尘暴', 'Dust Burst'], cd: 24, radius: 1.0, cam: 29, swirl: 0, noise: 0.9, spin: 1 },
  { lv: 5, zh: '原始星云', en: 'Nebula', a: 0xa38bff, b: 0x2aa9c9, c: 0xff9ecb, ult: ['星云迷雾', 'Nebula Veil'], cd: 28, radius: 1.12, cam: 31, swirl: 0.15, noise: 2.6, spin: 0.85 },
  { lv: 10, zh: '原行星', en: 'Protoplanet', a: 0xff9a62, b: 0x7a4a8a, c: 0xffe0b0, ult: ['陨石雨', 'Meteor Rain'], cd: 28, radius: 1.24, cam: 34, swirl: 0.25, noise: 0.7, spin: 1 },
  { lv: 15, zh: '星环行星', en: 'Ringed Planet', a: 0x91dfff, b: 0x6a62c8, c: 0xffd494, ult: ['环刃', 'Ring Blade'], cd: 26, radius: 1.36, cam: 37, swirl: 0.45, noise: 0.5, spin: 1.2 },
  { lv: 20, zh: '恒星', en: 'Star', a: 0xffd494, b: 0xe0622c, c: 0xfff1d0, ult: ['日珥喷发', 'Solar Flare'], cd: 30, radius: 1.5, cam: 40, swirl: 0.3, noise: 2.0, spin: 1.1 },
  { lv: 25, zh: '中子星', en: 'Neutron Star', a: 0xcdf3ff, b: 0x3d7bff, c: 0x4eeaff, ult: ['脉冲束', 'Pulsar Beams'], cd: 30, radius: 1.55, cam: 43, swirl: 0.9, noise: 0.3, spin: 2.2 },
  { lv: 30, zh: '黑洞', en: 'Black Hole', a: 0xffb36b, b: 0x7c3fd0, c: 0x91dfff, ult: ['事件视界', 'Event Horizon'], cd: 34, radius: 1.72, cam: 46, swirl: 1.4, noise: 0.4, spin: 1.5 },
  { lv: 40, zh: '星系', en: 'Galaxy', a: 0x91dfff, b: 0xa38bff, c: 0xffd494, ult: ['星系旋臂', 'Spiral Sweep'], cd: 32, radius: 2.0, cam: 52, swirl: 0.8, noise: 0.8, spin: 1.3 },
  { lv: 50, zh: '宇宙奇点', en: 'Singularity', a: 0xffffff, b: 0x8a5cff, c: 0x4eeaff, ult: ['大坍缩', 'Big Crunch'], cd: 40, radius: 2.15, cam: 56, swirl: 1.8, noise: 1.2, spin: 1.8 },
];

export type Stats = Record<'pull' | 'range' | 'xp' | 'dup' | 'rings' | 'ringSpd' | 'companions' | 'quantum' | 'slow' | 'devour' | 'sling' | 'nova' | 'dash' | 'regenE' | 'shield' |
  'chain' | 'rail' | 'regen' | 'antiImm' | 'revive' | 'maxHp' | 'pulse' | 'charge' | 'repel' | 'reflect' | 'speed' | 'combo' | 'perfect' | 'gold' | 'ult' | 'crit' | 'thorns' |
  'maxE' | 'dmg' | 'singu' | 'guard', number>;
export const baseStats = (): Stats => ({ pull: 1, range: 1, xp: 1, dup: 0, rings: 0, ringSpd: 1, companions: 0, quantum: 0, slow: 0, devour: 0, sling: 1, nova: 0, dash: 0, regenE: 1,
  shield: 0, chain: 0, rail: 0, regen: 0, antiImm: 0, revive: 0, maxHp: 0, pulse: 1, charge: 1, repel: 1, reflect: 0, speed: 1, combo: 0, perfect: 0, gold: 1, ult: 1, crit: 0,
  thorns: 0, maxE: 0, dmg: 1, singu: 0, guard: 0 });

export type Rarity = 0 | 1 | 2 | 3 | 4;
export const RARITY: [string, string, string, number][] = [['普通', 'Common', '#9db4cc', 60], ['稀有', 'Rare', '#4eeaff', 26], ['史诗', 'Epic', '#a38bff', 10], ['传说', 'Legendary', '#ffd494', 3], ['宇宙', 'Cosmic', '#ff536b', 1]];
export type Upgrade = { id: string; r: Rarity; max: number; n: [string, string]; d: [string, string]; f: (s: Stats) => void };
const U = (id: string, r: Rarity, max: number, zh: string, en: string, dz: string, de: string, f: (s: Stats) => void): Upgrade => ({ id, r, max, n: [zh, en], d: [dz, de], f });
export const UPGRADES: Upgrade[] = [
  U('pull', 0, 5, '引力增强', 'Gravity Surge', '吸引力 +25%', '+25% attraction', (s) => (s.pull += 0.25)),
  U('range', 0, 5, '吸收范围', 'Wide Horizon', '吸收半径 +20%', '+20% absorb radius', (s) => (s.range += 0.2)),
  U('mass', 0, 5, '质量增幅', 'Mass Amplifier', '获得质量 +15%', '+15% mass gained', (s) => (s.xp += 0.15)),
  U('dup', 1, 4, '星尘复制', 'Dust Mirror', '吸收时 +12% 几率双倍', '+12% chance to double pickups', (s) => (s.dup += 0.12)),
  U('rings', 1, 3, '星环增殖', 'Ring Genesis', '+1 道伤敌星环（18 伤害/秒）', '+1 damaging ring (18 dps)', (s) => s.rings++),
  U('ringspd', 0, 4, '星环转速', 'Ring Velocity', '星环阵型与增殖星环伤害 +30%', '+30% damage for Saturn form and extra rings', (s) => (s.ringSpd += 0.3)),
  U('binary', 2, 2, '双星伴随', 'Binary Companion', '+1 伴星：撞击敌人并收集星尘', '+1 companion star: rams and gathers', (s) => s.companions++),
  U('quantum', 2, 1, '量子分身', 'Quantum Double', '镜像分身：引开追踪者并吸收', 'Mirror clone: lures chasers, gathers', (s) => (s.quantum = 1)),
  U('slow', 1, 2, '时空减速', 'Time Dilation', '14 范围内敌人减速 22%', 'Enemies within 14 slowed 22%', (s) => (s.slow += 0.22)),
  U('devour', 3, 1, '黑洞吞噬', 'Event Devour', '蓄力时直接吞噬生命 ≤45 的敌人', 'While charging, swallow foes with ≤45 HP', (s) => (s.devour = 45)),
  U('sling', 1, 2, '引力弹弓', 'Slingshot', '弹飞的陨石速度/伤害 +70%', 'Flung rocks +70% speed/damage', (s) => (s.sling += 0.7)),
  U('nova', 2, 2, '超新星爆炸', 'Supernova', '每击杀 12 个敌人引爆（90 伤害）', 'Every 12 kills: blast for 90', (s) => s.nova++),
  U('dash', 1, 3, '冲刺强化', 'Warp Drive', '跃迁距离 +30%，冷却 -18%，撞击 30 伤害', '+30% dash, -18% cooldown, 30 impact', (s) => s.dash++),
  U('energy', 0, 4, '能量恢复', 'Reactor', '能量恢复 +35%', '+35% energy regen', (s) => (s.regenE += 0.35)),
  U('shield', 1, 3, '自动护盾', 'Auto Aegis', '每 14 秒抵挡一次攻击（每层 -3 秒）', 'Block a hit every 14s (-3s/stack)', (s) => s.shield++),
  U('chain', 2, 3, '连锁闪电', 'Chain Lightning', '击杀时 40% 电击 3 个敌人（25）', 'Kills: 40% to zap 3 foes (25)', (s) => s.chain++),
  U('rail', 2, 3, '轨道炮', 'Orbital Lance', '每 2.4 秒射击最近敌人（40 伤害）', 'Shoot nearest foe every 2.4s (40)', (s) => s.rail++),
  U('regen', 0, 4, '星尘再生', 'Regrowth', '每秒恢复 0.8 稳定度', 'Restore 0.8 integrity/s', (s) => (s.regen += 0.8)),
  U('anti', 2, 1, '反物质免疫', 'Antimatter Ward', '免疫反物质并将其吸收', 'Immune to antimatter; absorb it', (s) => (s.antiImm = 1)),
  U('revive', 3, 1, '死亡重生', 'Rebirth', '死亡时以 60% 稳定度重生一次', 'Revive once at 60% integrity', (s) => (s.revive = 1)),
  U('hp', 0, 4, '致密核心', 'Dense Core', '最大稳定度 +25', '+25 max integrity', (s) => (s.maxHp += 25)),
  U('pulse', 0, 4, '脉冲增幅', 'Pulse Amplifier', '脉冲伤害 +40%，半径 +10%', '+40% pulse damage, +10% radius', (s) => (s.pulse += 0.4)),
  U('charge', 0, 3, '快速蓄力', 'Quick Charge', '蓄力速度 +30%', '+30% charge speed', (s) => (s.charge += 0.3)),
  U('repel', 1, 3, '斥力强化', 'Repulsor', '斥力半径 +22%，反弹伤害 +25%', '+22% repel radius, +25% deflect', (s) => (s.repel += 0.22)),
  U('reflect', 1, 1, '弹性反射', 'Mirror Field', '弹开的敌弹变为己方（60 伤害）', 'Repelled bolts become yours (60)', (s) => (s.reflect = 1)),
  U('speed', 0, 3, '惯性精通', 'Momentum', '移动速度 +12%', '+12% move speed', (s) => (s.speed += 0.12)),
  U('combo', 1, 3, '连击共鸣', 'Resonance', '连击窗口 +1 秒，连击得分 +25%', '+1s combo window, +25% combo score', (s) => s.combo++),
  U('perfect', 1, 1, '完美闪避', 'Perfect Phase', '完美闪避引爆冲击波并回满能量', 'Perfect dodge: shockwave + full energy', (s) => (s.perfect = 1)),
  U('gold', 1, 2, '黄金引力', 'Golden Pull', '金色星尘出现率 +80%', '+80% golden dust', (s) => (s.gold += 0.8)),
  U('ult', 1, 3, '终极充能', 'Overcharge', '终极技能冷却 -20%', '-20% ultimate cooldown', (s) => (s.ult *= 0.8)),
  U('crit', 2, 2, '坍缩暴击', 'Collapse Strike', '+18% 几率造成 3 倍伤害', '+18% chance of triple damage', (s) => (s.crit += 0.18)),
  U('thorns', 1, 3, '辐射外壳', 'Corona', '贴身敌人每秒受 22 伤害', 'Touching foes take 22 dps', (s) => (s.thorns += 22)),
  U('energymax', 0, 3, '能量容器', 'Capacitor', '最大能量 +30', '+30 max energy', (s) => (s.maxE += 30)),
  U('heart', 4, 1, '宇宙之心', 'Heart of the Cosmos', '所有伤害 +60%，吸收范围 +25%', '+60% all damage, +25% range', (s) => { s.dmg += 0.6; s.range += 0.25; }),
  U('singu', 3, 1, '奇点延展', 'Deep Singularity', '奇点阵型耗能 -60%，吞噬上限提高', 'Singularity drains 60% less, eats bigger', (s) => (s.singu = 1)),
  U('guard', 1, 2, '护盾棱镜', 'Prism Guard', '护盾弧度更大、反伤 40，镜盾 +1 秒', 'Wider arc, reflects 40, Mirror +1s', (s) => s.guard++),
  U('omega', 4, 1, '万有归一', 'Omega Law', '引力 +60%，质量 +30%，脉冲 +60%', '+60% gravity, +30% mass, +60% pulse', (s) => { s.pull += 0.6; s.xp += 0.3; s.pulse += 0.6; }),
];
export const SYNERGY: [string, string, string, string][] = [
  ['binary', 'rings', '协同：伴星获得独立星环', 'Synergy: companions gain rings'],
  ['dash', 'nova', '协同：跃迁终点爆炸', 'Synergy: dashes end in a blast'],
  ['rail', 'chain', '协同：轨道炮触发连锁闪电', 'Synergy: lance hits chain'],
  ['reflect', 'sling', '协同：反射弹伤害翻倍', 'Synergy: reflected bolts hit double'],
  ['devour', 'regen', '协同：吞噬回复稳定度', 'Synergy: devouring heals'],
];
