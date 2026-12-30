import { BOSS_NAMES, Game, Mode, SANDBOX_TYPES, THEMES } from './game';
import { FORMS, SKILLS, RARITY, UPGRADES, T, settings, records, saveSettings, isTouch } from './data';

export type Actions = { start(m: Mode): void; menu(): void; restart(): void; resume(): void; pause(): void; quality(): void; audio(): void; fullscreen(): void; lang(): void; text(s: string): void; screenshot(): void };
const $ = <E extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as E;
const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class UI {
  hidden = false;
  private toastT = 0; private bannerT = 0; private tutStep = 0; private tutT = 0; private lastHud = 0; private zenOpen = !isTouch;
  private cache = new Map<string, string>();
  constructor(private g: Game, private a: Actions) { this.build(); }

  private set(id: string, v: string) { if (this.cache.get(id) !== v) { this.cache.set(id, v); $('#' + id).textContent = v; } }
  private css(id: string, prop: string, v: string) { const k = id + prop; if (this.cache.get(k) !== v) { this.cache.set(k, v); $('#' + id).style.setProperty(prop, v); } }

  build() {
    this.cache.clear();
    document.documentElement.lang = settings.lang === 'zh' ? 'zh-CN' : 'en';
    const root = $('#ui');
    root.innerHTML = `
    <section id="menu" class="screen">
      <header><h1>STARDUST</h1><p class="sub">Gravity of the Universe</p>${settings.lang === 'zh' ? '<p class="cn">星尘引力</p>' : ''}<p style="margin-top:12px;color:#dff1ff;font-size:13px;letter-spacing:.06em;font-weight:500">Original project by Soo Wai Lun · © 2026</p><a href="https://github.com/waylone123/star-dust" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:4px;color:#91dfff;font-size:11px;pointer-events:auto">github.com/waylone123/star-dust</a></header>
      <div class="menu-bottom">
        <p class="hint">${isTouch ? T('滑动扰动星尘 · 长按聚集', 'Swipe to stir · hold to gather') : T('移动鼠标扰动星尘 · 按住左键聚集 · 右键排斥', 'Move to stir · hold to gather · right-click to repel')}</p>
        <nav>
          <button data-go="evo" class="primary">${T('开始进化', 'Evolve')}</button>
          <button data-go="surv">${T('生存模式', 'Survival')}</button>
          <button data-go="zen">${T('自由星尘', 'Zen Mode')}</button>
          <button data-go="sandbox">${T('宇宙沙盒', 'Sandbox')}</button>
        </nav>
        <div class="quick"><button data-act="help">${T('玩法教学','How to play')}</button><button data-act="language">${T('English','中文')}</button><button data-act="settings">${T('设置','Settings')}</button></div>
        <p class="rec">${T('进化最高分', 'Evolution best')} <b>${records.bestEvo}</b> · ${T('生存最高分', 'Survival best')} <b>${records.bestSurv}</b> · ${T('最长生存', 'Longest')} <b>${fmt(records.longest)}</b></p>
      </div>
    </section>
    <div id="hud" hidden>
      <div class="tl"><div class="brand">STARDUST</div><div id="stage"></div><div class="row"><span>Lv <b id="lv"></b></span><span>${T('质量', 'Mass')} <b id="mass"></b></span></div>
        <div class="bar xp"><i id="xpbar"></i></div><div class="bar hp"><i id="hpbar"></i></div><div class="small">${T('核心稳定度', 'Integrity')} <b id="hpv"></b></div></div>
      <div class="tr"><div class="stats"><div id="time"></div><div id="score"></div><div id="combo"></div></div><button id="pausebtn" data-act="pause" aria-label="Pause">❚❚</button></div>
      <div id="bossbar" hidden><div id="bossname"></div><div class="bar boss"><i id="bosshp"></i><em id="bosssh"></em></div></div>
      <div class="bottom">
        <div class="forms">${FORMS.slice(0, 7).map((f, i) => `<button data-form="${i}" title="${T(SKILLS[i][2], SKILLS[i][3])}"><i></i><span><s>${i + 1}</s>${T(SKILLS[i][0], SKILLS[i][1])}</span><small>${T(f[0], f[1])}</small></button>`).join('')}</div>
        <div class="skills"><div class="skill" id="sk-dash"><i></i><span>${T('跃迁', 'Dash')}<s>Space</s></span></div>
          <div class="energy"><div class="bar en"><i id="enbar"></i></div><div class="small">${T('能量', 'Energy')} <b id="env"></b></div></div>
          <div class="skill ult" id="sk-ult"><i></i><span><em id="ultname"></em><s>R</s></span></div></div>
      </div>
      <canvas id="radar" width="140" height="140"></canvas>
    </div>
    <div id="touch" hidden><button id="t-repel">${T('斥力', 'Repel')}</button><button id="t-dash">${T('跃迁', 'Dash')}</button><button id="t-ult">${T('终极', 'Ult')}</button><button id="t-form">${T('阵型', 'Form')}</button></div>
    <div id="zen" class="side" hidden></div>
    <div id="sandbox" class="side" hidden></div>
    <button id="corner" data-act="pause" hidden aria-label="Menu">☰</button>
    <div id="tags"></div>
    <div id="banner"><h2 id="bt"></h2><p id="bs"></p></div>
    <div id="toast"></div><div id="tut"></div>
    <div id="modal" class="screen" hidden></div>
    <pre id="debug" hidden></pre>`;
    root.onclick = (e) => {
      const el = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
      if (!el) return;
      el.blur(); this.g.snd.unlock(); this.g.snd.ui();
      const d = el.dataset;
      if (d.go) this.a.start(d.go as Mode);
      else if (d.form) this.g.setForm(+d.form);
      else if (d.pick) this.g.pick(+d.pick), this.closeModal();
      else if (d.act) this.act(d.act);
      else if (d.tool !== undefined) { this.g.tool = d.tool; this.sandboxPanel(); }
      else if (d.theme) { this.g.theme = +d.theme; this.g.applyTheme(THEMES[this.g.theme]); this.g.mode === 'zen' ? this.zenPanel() : this.sandboxPanel(); }
      else if (el.id === 't-dash') this.g.dash();
      else if (el.id === 't-ult') this.g.ult();
      else if (el.id === 't-form') this.g.cycle(1);
    };
    const rep = $('#t-repel');
    const stop = () => (this.g.input.rmb = false);
    rep.addEventListener('pointerdown', (e) => { e.preventDefault(); this.g.input.rmb = true; rep.setPointerCapture(e.pointerId); });
    rep.addEventListener('pointerup', stop); rep.addEventListener('pointercancel', stop);
    this.showMode(this.g.mode);
  }

  guide(page = isTouch ? 1 : 0) {
    const tabs = [T('键鼠','Desktop'),T('触屏','Touch'),T('技能','Skills'),T('模式','Modes')];
    const rows: string[][][] = [
      [
        [T('移动鼠标','Move'),T('引导星核。沿着星尘密集的路线移动，避开弹幕。','Steer the core through dust and away from incoming fire.')],
        [T('按住左键','Hold left'),T('吸入星尘并蓄力。','Pull dust inward and charge your pulse.')],
        [T('松开左键','Release'),T('蓄力至少 0.4 秒，等敌人靠近再松手释放脉冲。','Charge for at least 0.4s, then release near enemies to fire a pulse.')],
        [T('按住右键','Hold right'),T('推开威胁。战斗中会消耗能量。','Repel threats. This drains energy in combat.')],
        [T('滚轮','Wheel'),T('缩放视野。拉远能更早看到威胁。','Zoom out to spot threats earlier, or in for detail.')],
        ['Space',T('沿移动方向跃迁，消耗 18 能量。快被击中时用可触发完美闪避。','Dash along your path for 18 energy. Dash just before impact for a perfect dodge.')],
        ['Q / E',T('切换到上一个 / 下一个阵型。','Switch to the previous / next formation.')],
        ['1 – 7',T('直接切换阵型，战斗中自动施放就绪的技能。详见「技能」。','Select a formation and cast its ready combat skill. See Skills for each key.')],
        ['R',T('冷却结束后释放当前进化阶段的终极技能。','Use your current stage’s ultimate when ready.')],
        ['1 / 2 / 3',T('升级时从左到右选择一张卡。','At level-up, pick the first, second or third upgrade.')],
        ['Esc / P',T('暂停或继续。教学中可返回。','Pause or resume. In this guide, go back.')],
        ['K',T('打开或关闭教学。战斗会暂停。','Open or close this guide. Play pauses while you read.')],
        ['H',T('隐藏或恢复界面。','Hide or restore the interface.')],
        ['F',T('切换全屏。','Toggle fullscreen.')],
        ['Enter',T('自由星尘模式中，提交输入的文字。','In Zen, submit your text to shape the dust.')],
        ['`',T('显示或隐藏性能数据。','Toggle the performance monitor.')]
      ], [
        [T('拖动','Drag'),T('在空白处拖动，引导星核收集星尘。','Drag across open space to lead the core through dust.')],
        [T('长按','Hold'),T('按住约 0.22 秒开始吸引星尘并蓄力。','Hold for about 0.22 seconds to start gathering and charging.')],
        [T('抬手','Lift'),T('按住约 0.7 秒再抬手，释放脉冲震开敌人。','Hold about 0.7s in total, then lift to pulse nearby enemies away.')],
        [T('双指捏合','Pinch'),T('用两指缩放视野。','Move two fingers together or apart to zoom.')],
        [T('斥力','Repel'),T('按住推开威胁，松开停止。','Hold to push threats away. Lift to stop.')],
        [T('跃迁','Dash'),T('快被击中时点按闪避，消耗 18 能量。','Tap just before impact to dodge for 18 energy.')],
        [T('阵型','Form'),T('切换到下一个阵型。点技能栏可直接选择。','Cycle forward or tap a specific skill in the bar.')],
        [T('终极','Ult'),T('战斗中就绪后点按释放大招。','Tap when ready to fire your combat ultimate.')],
        [T('升级卡','Cards'),T('升级时点一张卡，立即强化。','Tap one card to apply an upgrade.')],
        ['❚❚ / ☰',T('打开暂停菜单查看教学或切换语言。沉浸模式下点右上角恢复界面。','Pause for help or language options. Tap the top right to restore hidden controls.')]
      ], [
        ...SKILLS.map(([cn,en,c,e,cd],i) => [String(i+1)+' · '+T(cn,en), T(c,e)+' · '+cd+T(' 秒','s')]),
        [T('连招','Chain'),T('连续切换不同技能提高倍率。冷却结束后，可再按当前技能键。','Chain different skills for a multiplier. Press the same key again after cooldown to recast.')],
        [T('奇点','Singularity'),T('切换到 7 需至少 25 能量，持续消耗能量。','Switching to 7 requires 25 energy and drains it over time.')]
      ], [
        [T('开始进化','Evolve'),T('吸收星尘成长，升级时选卡。先用 2 聚敌，再用 3 清弹，挑战首领。','Gather dust and choose upgrades. Try 2 to pull enemies in, then 3 to clear bolts. Take on bosses as you evolve.')],
        [T('生存模式','Survival'),T('尽量活得更久。保留 18 能量用于闪避，危急时用 1 回血。','Stay alive as long as possible. Save 18 energy for a dash and use 1 to heal.')],
        [T('自由星尘','Zen Mode'),T('展开面板选造型和颜色，调整引力。输入文字后点「聚合」。点沉浸模式隐藏界面。','Expand the panel, pick a shape and color, then tune gravity. Type a word and press Form. Immersive hides the interface.')],
        [T('宇宙沙盒','Sandbox'),T('选天体后点空白处放置，选中工具时右键删除附近天体。选「引力手」恢复引力操作。','Select a body and tap to place it. With a body selected, right-click to remove one. Hand restores gravity controls.')],
        [T('模拟','Physics'),T('调整时间、引力和核心质量。提高轨道速度或阻尼，观察轨迹变化。','Tune time, gravity and core mass. Raise orbit speed or damping to see paths change.')],
        [T('外观','Visuals'),T('调整粒子数量、尾迹、发光和配色。','Adjust particle count, trail length, glow and color.')],
        [T('场景','Scene'),T('暂停或继续模拟。保存当前布局，载入上次保存的场景，或重置重来。','Pause or play the simulation. Save your layout, load your last save or reset the scene.')]
      ]
    ];
    this.open(`<div class="box manual" data-page="${page}">
      <div class="guidebar"><button data-act="back">${T('返回','Back')}</button><strong>${T('玩法教学','How to play')}</strong><button data-act="language">${T('English','中文')}</button></div>
      <div class="guidetabs">${tabs.map((t,i)=>`<button data-act="guide${i}" aria-pressed="${page===i}">${t}</button>`).join('')}</div>
      <div class="guidebody" tabindex="0">${rows[page].map(([key,desc])=>`<div><kbd>${key}</kbd><span>${desc}</span></div>`).join('')}</div></div>`, 'dim');
    $('#modal .guidebody').focus();
  }

  private act(a: string) {
    const g = this.g;
    if (a === 'language') {
      const page = document.querySelector<HTMLElement>('.manual')?.dataset.page;
      settings.lang = settings.lang === 'en' ? 'zh' : 'en';
      saveSettings(); this.build();
      if (page !== undefined) this.guide(+page);
      else if (g.paused) this.pauseMenu();
    }
    else if (a === 'help') this.guide();
    else if (a.startsWith('guide')) this.guide(+a.slice(5));
    else if (a === 'back') g.paused ? this.pauseMenu() : this.closeModal();
    else if (a === 'settings') this.settingsPanel(g.mode !== 'title');
    else if (a === 'pause') this.a.pause();
    else if (a === 'resume') this.a.resume();
    else if (a === 'menu') this.a.menu();
    else if (a === 'restart') this.a.restart();
    else if (a === 'close') this.closeModal();
    else if (a === 'fullscreen') this.a.fullscreen();
    else if (a === 'zentoggle') { this.zenOpen = !this.zenOpen; g.mode === 'zen' ? this.zenPanel() : this.sandboxPanel(); }
    else if (a === 'immerse') this.toggleHud();
    else if (a === 'text') { const v = $<HTMLInputElement>('#textin').value.trim(); this.a.text(v || 'STARDUST'); }
    else if (a === 'sbpause') { g.sb.timeScale = g.sb.timeScale ? 0 : 1; this.sandboxPanel(); }
    else if (a === 'sbreset') { g.resetScene(); this.sandboxPanel(); }
    else if (a === 'sbsave') g.saveScene();
    else if (a === 'sbload') { g.loadScene(); this.sandboxPanel(); }
  }

  showMode(m: Mode) {
    $('#menu').hidden = m !== 'title';
    const combat = m === 'evo' || m === 'surv';
    $('#hud').hidden = !combat || this.hidden;
    $('#t-ult').hidden = !combat;
    $('#touch').hidden = !(isTouch && (combat || m === 'zen')) || this.hidden;
    $('#zen').hidden = m !== 'zen' || this.hidden;
    $('#sandbox').hidden = m !== 'sandbox' || this.hidden;
    $('#corner').hidden = !(m === 'zen' || m === 'sandbox') || this.hidden;
    if (m === 'zen') this.zenPanel();
    if (m === 'sandbox') this.sandboxPanel();
    if (m !== 'evo' && m !== 'surv') this.cinema(false);
    if (m === 'title' || m === 'intro') { $('#tut').className = ''; $('#banner').className = ''; }
  }
  toggleHud() {
    this.hidden = !this.hidden; this.showMode(this.g.mode);
    if (this.hidden) this.toast(T('沉浸模式 · 按 H 或轻点右上角恢复', 'Immersive · press H or tap top-right to restore'));
    let b = document.getElementById('unhide') as HTMLButtonElement | null;
    if (this.hidden && !b) { b = document.createElement('button'); b.id = 'unhide'; b.setAttribute('aria-label', 'Show UI'); b.onclick = () => this.toggleHud(); document.body.appendChild(b); }
    if (!this.hidden) b?.remove();
  }

  private swatches() { return `<div class="swatches">${THEMES.map((t, i) => `<button data-theme="${i}" class="${i === this.g.theme ? 'on' : ''}" style="--a:#${t[0].toString(16).padStart(6, '0')};--b:#${t[1].toString(16).padStart(6, '0')}" aria-label="theme ${i + 1}"></button>`).join('')}</div>`; }
  private slider(label: string, key: string, min: number, max: number, step: number, val: number) { return `<label class="sl">${label}<output>${+val.toFixed(2)}</output><input type="range" data-s="${key}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`; }
  private wire(root: HTMLElement, fn: (k: string, v: number) => void) {
    root.querySelectorAll<HTMLInputElement>('input[type=range]').forEach((i) => (i.oninput = () => { i.previousElementSibling!.textContent = i.value; fn(i.dataset.s!, +i.value); }));
  }
  zenPanel() {
    const g = this.g, el = $('#zen');
    el.innerHTML = `<button class="head" data-act="zentoggle">${T('自由星尘', 'Zen')} ${this.zenOpen ? '−' : '+'}</button>${this.zenOpen ? `
      <div class="grid">${FORMS.slice(0, 18).map((f, i) => `<button data-form="${i}" class="${i === g.form ? 'on' : ''}">${T(f[0], f[1])}</button>`).join('')}</div>
      <div class="textrow"><input id="textin" maxlength="14" placeholder="${T('输入文字…', 'Type text…')}" value=""><button data-act="text">${T('聚合', 'Form')}</button></div>
      ${this.swatches()}${this.slider(T('引力强度', 'Gravity'), 'g', 0.2, 2.5, 0.1, g.zenGravity)}
      <button data-act="immerse" class="wide">${T('沉浸模式 (H)', 'Immersive (H)')}</button>` : ''}`;
    this.wire(el, (_k, v) => (g.zenGravity = v));
    const inp = el.querySelector<HTMLInputElement>('#textin');
    if (inp) inp.onkeydown = (e) => { if (e.key === 'Enter') { this.act('text'); inp.blur(); } };
  }
  sandboxPanel() {
    const g = this.g, el = $('#sandbox'), s = g.sb;
    el.innerHTML = `<button class="head" data-act="zentoggle">${T('宇宙沙盒', 'Sandbox')} ${this.zenOpen ? '−' : '+'}</button>
      <div class="grid tools"><button data-tool="" class="${g.tool === '' ? 'on' : ''}">${T('引力手', 'Hand')}</button>${SANDBOX_TYPES.map(([k, zh, en]) => `<button data-tool="${k}" class="${g.tool === k ? 'on' : ''}">${T(zh, en)}</button>`).join('')}</div>${this.zenOpen ? `
      <p class="small">${T('选择天体后点击放置 · 右键删除', 'Pick a body, click to place · right-click removes')}</p>
      ${this.slider(T('引力强度', 'Gravity'), 'gravity', 0.2, 3, 0.1, s.gravity)}${this.slider(T('时间流速', 'Time'), 'timeScale', 0, 3, 0.1, s.timeScale)}
      ${this.slider(T('粒子数量 %', 'Particles %'), 'count', 10, 100, 5, Math.round(g.gfx.activeRows / g.gfx.size * 100))}${this.slider(T('核心质量', 'Core mass'), 'coreMass', 0.3, 4, 0.1, s.coreMass)}
      ${this.slider(T('轨道速度', 'Orbit speed'), 'orbit', 0, 3, 0.1, s.orbit)}${this.slider(T('阻尼', 'Damping'), 'damping', 0.2, 3, 0.1, s.damping)}
      ${this.slider(T('尾迹长度', 'Trail'), 'trail', 0, 3, 0.1, s.trail)}${this.slider(T('发光强度', 'Glow'), 'bloom', 0, 1.6, 0.05, s.bloom)}
      ${this.swatches()}
      <div class="grid"><button data-act="sbpause">${s.timeScale ? T('暂停', 'Pause') : T('继续', 'Play')}</button><button data-act="sbreset">${T('重置', 'Reset')}</button><button data-act="sbsave">${T('保存', 'Save')}</button><button data-act="sbload">${T('载入', 'Load')}</button></div>` : ''}`;
    this.wire(el, (k, v) => {
      if (k === 'count') { g.gfx.activeRows = Math.max(4, Math.round(g.gfx.size * v / 100)); g.gfx.applyRows(); }
      else (g.sb as any)[k] = v;
    });
  }

  // ---------------- modals
  closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; if (this.g.mode !== 'title' && this.g.paused) this.a.resume(); }
  private open(html: string, cls = '') { const m = $('#modal'); m.className = 'screen ' + cls; m.innerHTML = html; m.hidden = false; }
  levelUp() {
    const g = this.g;
    this.open(`<div class="lvl"><h3>${T('引力跃升', 'Ascension')} · Lv ${g.level - g.pending + 1}</h3><div class="cards">${g.choices.map((u, i) => {
      const r = RARITY[u.r], have = g.picks.get(u.id) ?? 0, syn = g.synergyFor(u.id);
      return `<button class="card" data-pick="${i}" style="--c:${r[2]}"><span class="rar">${T(r[0], r[1])}</span><strong>${T(u.n[0], u.n[1])}</strong><span class="desc">${T(u.d[0], u.d[1])}</span>${syn ? `<span class="syn">${syn}</span>` : ''}<span class="have">${have}/${u.max}</span><s>${i + 1}</s></button>`;
    }).join('')}</div></div>`, 'dim');
  }
  pauseMenu() {
    const g = this.g, list = [...g.picks].map(([id, n]) => { const u = UPGRADES.find((x) => x.id === id)!; return `<span style="--c:${RARITY[u.r][2]}" title="${T(u.d[0], u.d[1])}">${T(u.n[0], u.n[1])}${n > 1 ? ' ×' + n : ''}</span>`; }).join('');
    this.open(`<div class="box"><h3>${T('已暂停', 'Paused')}</h3>${list ? `<div class="chips">${list}</div>` : ''}<div class="col">
      <button data-act="resume" class="primary">${T('继续', 'Resume')}</button>${g.combat ? `<button data-act="restart">${T('重新开始', 'Restart')}</button>` : ''}
      <div class="quick"><button data-act="help">${T('玩法教学','How to play')}</button><button data-act="language">${T('English','中文')}</button></div>
      <button data-act="settings">${T('设置', 'Settings')}</button><button data-act="fullscreen">${T('全屏 (F)', 'Fullscreen (F)')}</button><button data-act="menu">${T('返回主菜单', 'Main menu')}</button></div>
      </div>`, 'dim');
  }
  settingsPanel(inGame: boolean) {
    const opt = (k: string, label: string) => `<label class="tg"><input type="checkbox" data-k="${k}" ${(settings as any)[k] ? 'checked' : ''}>${label}</label>`;
    this.open(`<div class="box wide-box"><h3>${T('设置', 'Settings')}</h3>
      <label class="sel">${T('画质', 'Quality')}<select id="q">${['auto', 'low', 'medium', 'high', 'ultra'].map((q) => `<option value="${q}" ${q === settings.quality ? 'selected' : ''}>${{ auto: T('自动', 'Auto'), low: 'Low · 5k', medium: 'Medium · 20k', high: 'High · 50k', ultra: 'Ultra · 102k' }[q]}</option>`).join('')}</select></label>
      <label class="sel">${T('语言', 'Language')}<select id="lang"><option value="zh" ${settings.lang === 'zh' ? 'selected' : ''}>中文</option><option value="en" ${settings.lang === 'en' ? 'selected' : ''}>English</option></select></label>
      ${this.slider(T('主音量', 'Master'), 'master', 0, 1, 0.05, settings.master)}${this.slider(T('音效', 'Effects'), 'sfx', 0, 1, 0.05, settings.sfx)}${this.slider(T('环境音', 'Ambience'), 'music', 0, 1, 0.05, settings.music)}
      <div class="tgs">${opt('mute', T('静音', 'Mute'))}${opt('shake', T('镜头震动', 'Screen shake'))}${opt('trails', T('粒子拖尾', 'Trails'))}${opt('reduceMotion', T('减少动态效果', 'Reduce motion'))}${opt('lowFlash', T('降低闪光', 'Reduce flashing'))}${opt('debug', T('性能面板', 'Performance panel'))}</div>
      <button class="primary" data-act="${inGame ? 'resume' : 'close'}">${T('完成', 'Done')}</button></div>`, 'dim');
    const m = $('#modal');
    this.wire(m, (k, v) => { (settings as any)[k] = v; saveSettings(); this.a.audio(); });
    m.querySelectorAll<HTMLInputElement>('input[type=checkbox]').forEach((c) => (c.onchange = () => { (settings as any)[c.dataset.k!] = c.checked; saveSettings(); this.a.audio(); this.a.quality(); }));
    $<HTMLSelectElement>('#q').onchange = (e) => { settings.quality = (e.target as HTMLSelectElement).value as any; saveSettings(); this.a.quality(); };
    $<HTMLSelectElement>('#lang').onchange = (e) => { settings.lang = (e.target as HTMLSelectElement).value as any; saveSettings(); this.build(); this.settingsPanel(inGame); };
  }
  results(win: boolean, record: boolean) {
    const g = this.g;
    this.open(`<div class="box"><h3>${win ? T('宇宙奇点 · 达成', 'The Singularity') : T('星体解体', 'Disintegrated')}</h3>
      <p class="lead">${win ? T('你吞下了虚空。万物归于一点，又将从这一点重新开始。', 'You swallowed the Void. Everything returns to a single point, ready to begin again.') : T('星尘散去，但引力仍在。', 'The dust drifts apart. Gravity remains.')}</p>
      ${record ? `<p class="newrec">${T('新纪录！', 'New record!')}</p>` : ''}
      <dl><dt>${T('得分', 'Score')}</dt><dd>${g.score}</dd><dt>${T('生存时间', 'Time')}</dt><dd>${fmt(g.time)}</dd><dt>${T('阶段', 'Stage')}</dt><dd>${T(g.stage.zh, g.stage.en)} Lv.${g.level}</dd>
      <dt>${T('最高连击', 'Best combo')}</dt><dd>${g.bestCombo}</dd><dt>${T('击碎天体', 'Destroyed')}</dt><dd>${g.kills}</dd><dt>${T('首领', 'Bosses')}</dt><dd>${g.bossesDone}</dd></dl>
      <div class="col"><button class="primary" data-act="restart">${T('再次进化', 'Play again')}</button><button data-act="menu">${T('返回主菜单', 'Main menu')}</button></div></div>`, 'dim');
  }

  // ---------------- messages
  toast(s: string) { const t = $('#toast'); t.textContent = s; t.className = 'on'; this.toastT = 2.2; }
  cinema(on: boolean) { $('#ui').classList.toggle('cinema', on); if (on) { $('#banner').className = ''; $('#toast').className = ''; } }
  banner(t: string, s: string, warn = false, evo = false) { $('#bt').textContent = t; $('#bs').textContent = s; const el = $('#banner'); el.className = ''; void el.offsetWidth; el.className = evo ? 'on evo' : warn ? 'on warn' : 'on'; this.bannerT = evo ? 3 : 2.8; }
  private tuts(): [string, string][] {
    return isTouch ? [['absorb', T('单指拖动，让核心靠近星尘', 'Drag to steer into the stardust')], ['hold', T('按住不放，引力会越来越强', 'Keep holding to strengthen gravity')], ['pulse', T('抬起手指，释放引力脉冲', 'Lift to release a pulse')], ['form', T('点下面的招式：变阵的同时放招', 'Tap a skill below: reshape and strike')], ['dash', T('点「跃迁」冲刺躲避', 'Tap Dash to evade')]]
      : [['absorb', T('移动鼠标，引导核心靠近星尘', 'Move the mouse to drift into stardust')], ['hold', T('按住左键，引力会越来越强', 'Hold left button to strengthen gravity')], ['pulse', T('蓄力后松开，释放引力脉冲', 'Release to fire a gravity pulse')],
        ['repel', T('按住右键，弹开危险之物', 'Hold right button to repel danger')], ['form', T('按 1–7 放招！接着换别的数字可以连携增伤', 'Press 1–7 to cast; chain different numbers for bonus damage')], ['dash', T('按空格跃迁，在危险瞬间闪避', 'Space to dash; time it to dodge')], ['ult', T('按 R 释放终极技能', 'Press R for your ultimate')]];
  }
  tutEvent(e: string) {
    if (settings.tutorialDone || !this.g.combat) return;
    const list = this.tuts(), i = list.findIndex((t) => t[0] === e);
    if (i === this.tutStep && this.tutT > 1.5) { this.tutStep++; this.tutT = 0; if (this.tutStep >= list.length) { settings.tutorialDone = true; saveSettings(); } }
  }
  resetTut() { this.tutStep = 0; this.tutT = 0; }

  update(dt: number) {
    const g = this.g;
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) $('#toast').className = '';
    if (this.bannerT > 0 && (this.bannerT -= dt) <= 0) $('#banner').className = '';
    const tut = $('#tut');
    if (g.combat && !g.paused && !g.over && !settings.tutorialDone && !this.hidden) {
      this.tutT += dt;
      const cur = this.tuts()[this.tutStep];
      const show = cur && this.tutT > 1.2 && this.tutT < 16;
      if (show) { this.set('tut', cur[1]); tut.className = 'on'; } else tut.className = '';
      if (this.tutT >= 20) { this.tutStep++; this.tutT = 0; }
    } else tut.className = '';
    this.lastHud += dt;
    if (!g.combat || this.lastHud < 1 / 15) return;
    this.lastHud = 0;
    this.set('stage', T(g.stage.zh, g.stage.en)); this.set('lv', String(g.level)); this.set('mass', String(g.mass));
    this.css('xpbar', 'width', `${g.level >= 50 ? 100 : Math.min(100, g.xp / g.need() * 100).toFixed(0)}%`);
    this.css('hpbar', 'width', `${(g.hp / g.maxHp * 100).toFixed(0)}%`); this.set('hpv', `${Math.ceil(g.hp)} / ${Math.round(g.maxHp)}`);
    this.css('enbar', 'width', `${(g.energy / g.maxEnergy * 100).toFixed(0)}%`); this.set('env', String(Math.floor(g.energy)));
    this.set('time', fmt(g.time)); this.set('score', String(g.score)); this.set('combo', g.combo > 2 ? `${g.combo} ${T('连击', 'combo')} ×${g.mult.toFixed(2)}` : '');
    this.set('ultname', T(g.stage.ult[0], g.stage.ult[1]));
    this.css('sk-ult', '--p', String(1 - g.ultCd / (g.stage.cd * g.stats.ult))); this.css('sk-dash', '--p', String(1 - g.dashCd / 1.1));
    $('#sk-ult').classList.toggle('ready', g.ultCd <= 0);
    document.querySelectorAll<HTMLElement>('.forms button').forEach((b) => { const i = +b.dataset.form!; b.classList.toggle('on', i === g.form); b.classList.toggle('ready', g.formCd[i] <= 0); b.style.setProperty('--p', String(1 - g.formCd[i] / SKILLS[i][4])); });
    const b = g.boss; $('#bossbar').hidden = !b;
    if (b) { this.set('bossname', T(BOSS_NAMES[b.type][0], BOSS_NAMES[b.type][1]) + ` · ${T('阶段', 'Phase')} ${b.phase}`); this.css('bosshp', 'width', `${(b.hp / b.max * 100).toFixed(1)}%`); this.css('bosssh', 'width', `${b.shieldMax ? (b.shield / b.shieldMax * 100).toFixed(1) : 0}%`); }
    this.radar();
  }
  tags(list: { x: number; y: number; n: string; you?: boolean; dmg?: boolean }[]) {
    const root = document.getElementById('tags'); if (!root) return;
    while (root.children.length < list.length) root.appendChild(document.createElement('b'));
    [...root.children].forEach((el, i) => { const t = list[i], h = el as HTMLElement; h.hidden = !t; if (!t) return; if (h.textContent !== t.n) h.textContent = t.n; h.className = t.you ? 'you' : t.dmg ? 'dmg' : ''; h.style.transform = `translate(${t.x}px,${t.y}px) translate(-50%,-50%)`; });
  }
  private radar() {
    const c = $<HTMLCanvasElement>('#radar').getContext('2d')!, g = this.g, R = 60, scale = R / 55;
    c.clearRect(0, 0, 140, 140); c.save(); c.translate(70, 70);
    c.strokeStyle = 'rgba(145,223,255,.25)'; c.lineWidth = 1;
    for (const r of [R, R * 0.5]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
    let danger = 0, da = 0;
    const dot = (x: number, y: number, col: string, s: number) => { let dx = (x - g.x) * scale, dy = -(y - g.y) * scale; const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; } c.fillStyle = col; c.fillRect(dx - s / 2, dy - s / 2, s, s); };
    for (const e of g.ents) {
      if (e.k === 'gold') dot(e.x, e.y, '#ffd494', 3);
      else if (e.k === 'rock' || e.k === 'seeker' || e.k === 'anti' || e.k === 'sun' || e.k === 'hole' || e.k === 'trap' || e.k === 'nova') {
        if (e.own) continue;
        dot(e.x, e.y, e.k === 'hole' ? '#a38bff' : '#ff536b', e.k === 'hole' || e.k === 'sun' ? 5 : 3);
        const d = Math.hypot(e.x - g.x, e.y - g.y) - e.r; if (d < 14 && 14 - d > danger) { danger = 14 - d; da = Math.atan2(-(e.y - g.y), e.x - g.x); }
      }
    }
    if (g.boss) for (const p of g.boss.parts) dot(p.x, p.y, '#ff536b', 9);
    if (danger) { c.strokeStyle = `rgba(255,83,107,${Math.min(1, danger / 8)})`; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, R + 4, da - 0.35, da + 0.35); c.stroke(); }
    c.fillStyle = '#dff4ff'; c.beginPath(); c.arc(0, 0, 2.5, 0, 7); c.fill(); c.restore();
  }
  debug(text: string) { const d = $('#debug'); d.hidden = !settings.debug; if (settings.debug) d.textContent = text; }
}
