/* Drache 3D – Spiellogik, Steuerung, Oberfläche */

/* ---------- Ton ---------- */
const sfx = {
  ac: null, on: true,
  init() {
    if (this.ac) { this.ac.resume(); return; }
    try {
      const ac = this.ac = new (window.AudioContext || window.webkitAudioContext)();
      this.master = ac.createGain(); this.master.gain.value = .5; this.master.connect(ac.destination);
      const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.buf = buf;
      const loop = (f, type) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; const g = ac.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(this.master); s.start(); return g; };
      this.fireG = loop(1100, 'lowpass'); this.windG = loop(380, 'lowpass'); this.seaG = loop(600, 'bandpass');
    } catch (e) { this.ac = null; }
  },
  set(g, v) { if (this.ac && g) g.gain.setTargetAtTime(this.on ? v : 0, this.ac.currentTime, .08); },
  boom(vol = 1, f = 500, dur = 1.2) {
    if (!this.ac || !this.on) return;
    const ac = this.ac, s = ac.createBufferSource(); s.buffer = this.buf;
    const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(f, ac.currentTime); fl.frequency.exponentialRampToValueAtTime(60, ac.currentTime + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(vol, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + dur);
    s.connect(fl).connect(g).connect(this.master); s.start(); s.stop(ac.currentTime + dur);
  },
  tone(f1, f2, dur, type = 'sine', vol = .15) {
    if (!this.ac || !this.on) return;
    const ac = this.ac, o = ac.createOscillator(), g = ac.createGain(); o.type = type;
    o.frequency.setValueAtTime(f1, ac.currentTime); o.frequency.exponentialRampToValueAtTime(f2, ac.currentTime + dur);
    g.gain.setValueAtTime(vol, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + dur);
    o.connect(g).connect(this.master); o.start(); o.stop(ac.currentTime + dur);
  }
};

/* ---------- Spielstand ---------- */
const SAVE = 'drache3d-istanbul-v1';
const lvl = (xp, base) => { let L = 1; while (L < 10 && xp >= base * L * (L + 1) / 2) L++; return L; };
const lvlFrac = (xp, base) => { const L = lvl(xp, base); if (L >= 10) return 1; const a = base * (L - 1) * L / 2, b = base * L * (L + 1) / 2; return (xp - a) / (b - a); };
const dStats = L => ({ hp: 90 + L * 30, st: 75 + L * 20, fire: 60 + L * 14, speed: 34 + L * 3.5, fireSpd: 64 + L * 8, fireDmg: (.6 + L * .15) * (1 + .25 * ((typeof S !== 'undefined' && S.upFire) || 0)), size: .6 + L * .07, armor: (L >= 5 ? .3 : 0) + .12 * ((typeof S !== 'undefined' && S.upArmor) || 0) });
const fresh = () => ({
  gold: 40, rxp: 0, dxp: 0, dhp: 1e9, dst: 1e9, dfire: 1e9, wounded: 0,
  city: CITY.id, era: CITY.era, eraP: 0, alarm: 0, dayT: .396, day: 1, faceKnown: false, disguise: 0,
  helper: null, informantAway: 0, roarCd: 0, won: false,
  susp: 0, hunted: false, huntLost: 0,
  tg: {}, cam: 'tp', burnt: [], freed: [], wd: {}, upFire: 0, upArmor: 0
});
let S = fresh();
/* Stützpunkt nach Rolle (Kommandoposten, Kaserne) – in jeder Stadt anders */
const tgt = tag => targets.find(t => t.d.tag === tag) || { dead: false };
let mode = 'menu';           /* menu | foot | fly | crash | msg */
let paused = false;
let D = dStats(1);
const dL = () => lvl(S.dxp, 80), rL = () => lvl(S.rxp, 50);
const atLair = p => Math.hypot(p.x - LM.lair[0], p.z - LM.lair[1]) < 40;

let leaving = false;
const save = () => {
  if (leaving) return;
  try {
    const o = Object.assign({}, S, { susp: 0, hunted: false });
    o.tg = {}; for (const t of targets) o.tg[t.id] = { hp: t.hp, revealed: t.revealed, weak: t.weak, dead: t.dead };
    o.dpos = [dragon.pos.x, dragon.pos.z]; o.rpos = [rider.pos.x, rider.pos.z]; o.mode = mode === 'fly' ? 'fly' : 'foot';
    localStorage.setItem(SAVE, JSON.stringify(o));
  } catch (e) {}
};
const hasSave = () => { try { return !!localStorage.getItem(SAVE); } catch (e) { return false; } };

/* ---------- Oberfläche ---------- */
const ui = {};
for (const id of ['hud', 'menu', 'bCont', 'bNew', 'dl', 'bhp', 'bst', 'bfi', 'bxp', 'rl', 'rxp', 'gold', 'city', 'erab', 'eran', 'alarmb', 'clock', 'found', 'susp', 'suspb', 'suspl', 'hint', 'prog', 'progb', 'toast', 'log', 'mini', 'dlg', 'dlgT', 'dlgX', 'dlgB', 'bigmap', 'bigc', 'tlist', 'msg', 'msgT', 'msgX', 'msgB', 'pause', 'tbtns', 'hurt', 'sys', 'keyl', 'cross']) ui[id] = $(id);
let toastT = 0;
const MO = () => typeof Motion !== 'undefined' && Motion.ok ? Motion : null;
const toast = (t, d = 2.2) => { if (MO() && MO().toast(ui.toast, t, d)) { toastT = 0; return; } ui.toast.textContent = t; ui.toast.classList.add('on'); toastT = d; };
const log = t => {
  const e = document.createElement('div'); e.textContent = t; ui.log.prepend(e);
  while (ui.log.children.length > 5) ui.log.lastChild.remove();
  setTimeout(() => e.classList.add('old'), 9000);
};
const bar = (el, f) => { el.style.transform = `scaleX(${clamp(f, 0, 1)})`; };
const show = (el, on) => {
  const was = el.hidden; el.hidden = !on;
  const m = MO(); if (!m || !on || !was) return;
  if (el === ui.menu) m.menuIntro(); else if (el === ui.hud) m.hudIntro(); else m.screen(el, true);
};

let dlgOpen = null;
const dialog = (title, text, opts, who) => {
  ui.dlgT.textContent = title; ui.dlgX.textContent = text; ui.dlgB.innerHTML = '';
  for (const o of opts) {
    const b = document.createElement('button'); b.textContent = o.label; b.disabled = !!o.off;
    b.onclick = () => { o.fn(); if (!o.keep) closeDialog(); else dialog(...dlgOpen.args); };
    ui.dlgB.append(b);
  }
  const c = document.createElement('button'); c.textContent = 'Schließen'; c.className = 'ghost'; c.onclick = closeDialog; ui.dlgB.append(c);
  show(ui.dlg, 1); dlgOpen = { who, args: [title, text, opts, who] };
};
const closeDialog = () => { show(ui.dlg, 0); dlgOpen = null; };
const message = (title, text, btn, fn) => {
  ui.msgT.textContent = title; ui.msgX.textContent = text; ui.msgB.textContent = btn;
  ui.msgB.onclick = () => { show(ui.msg, 0); fn(); };
  show(ui.msg, 1);
};

/* ---------- Eingabe ---------- */
const keys = {};
const stick = { x: 0, y: 0 };
const look = { yaw: 0, pitch: 0, fpYaw: 0, fpPitch: 0, drag: false };
let camYaw = 0, camPitch = .35;
const onPress = code => {
  if (code === 'KeyP' || code === 'Escape') { if (ui.bigmap.hidden === false) { show(ui.bigmap, 0); return; } if (dlgOpen) { closeDialog(); return; } togglePause(); return; }
  if (code === 'KeyN') { toggleMute(); return; }
  if (paused || mode === 'menu') return;
  if (code === 'KeyM' || code === 'Tab') { toggleMap(); return; }
  if (code === 'KeyE') interact();
  if (code === 'KeyF' && mode === 'foot') callDragon();
  if (code === 'KeyV' && mode === 'fly') { S.cam = S.cam === 'fp' ? 'tp' : 'fp'; }
  if (code === 'KeyR' && mode === 'fly') fireball();
  if (code === 'KeyT' && mode === 'fly') roar();
  if (code === 'KeyG' && mode === 'fly') startTrick('loop');
  if (code === 'KeyH' && mode === 'fly') startTrick('roll');
  if (code === 'trick' && mode === 'fly') startTrick(Math.abs(stick.x) > .4 || keys.KeyA || keys.KeyD ? 'roll' : 'loop');
};
addEventListener('keydown', e => {
  if (e.code === 'Tab') e.preventDefault();
  if (mode !== 'menu' && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (!e.repeat) onPress(e.code);
  keys[e.code] = true;
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
{
  const c = renderer.domElement; let lx = 0, ly = 0;
  c.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; look.drag = true; lx = e.clientX; ly = e.clientY; });
  addEventListener('pointermove', e => {
    if (!look.drag || e.pointerType !== 'mouse') return;
    const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY; dragLook(dx, dy);
  });
  addEventListener('pointerup', e => { if (e.pointerType === 'mouse') look.drag = false; });
  c.addEventListener('wheel', e => { if (mode === 'foot') camDist = clamp(camDist + e.deltaY * .01, 3, 14); }, { passive: true });
}
let camDist = 6.5;
const dragLook = (dx, dy) => {
  if (mode === 'foot') { camYaw -= dx * .006; camPitch = clamp(camPitch + dy * .005, -.2, 1.25); }
  else if (mode === 'fly') { look.fpYaw = clamp(look.fpYaw - dx * .005, -2.2, 2.2); look.fpPitch = clamp(look.fpPitch - dy * .004, -.9, .7); }
};
/* Touch */
if (coarse) document.documentElement.classList.add('coarse');
{
  const st = $('stick'), kn = $('knob'); let id = null, ox = 0, oy = 0;
  const R0 = 50, DZ = .12;
  // Schwebender Joystick: erscheint dort, wo der Daumen aufsetzt; in Ruhe halbtransparent unten links
  st.addEventListener('pointerdown', e => {
    id = e.pointerId; ox = e.clientX; oy = e.clientY; st.setPointerCapture(id);
    kn.classList.add('on'); kn.style.left = ox + 'px'; kn.style.top = oy + 'px'; kn.style.bottom = 'auto'; kn.style.margin = '-52px 0 0 -52px'; kn.firstChild.style.transform = '';
  });
  st.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    let dx = (e.clientX - ox) / R0, dy = (e.clientY - oy) / R0; const l = Math.hypot(dx, dy);
    if (l > 1) { dx /= l; dy /= l; ox = e.clientX - dx * R0; oy = e.clientY - dy * R0; kn.style.left = ox + 'px'; kn.style.top = oy + 'px'; }
    kn.firstChild.style.transform = `translate(${dx * 30}px,${dy * 30}px)`;
    const m = Math.min(1, l), k = m < DZ ? 0 : Math.pow((m - DZ) / (1 - DZ), 1.35) / (m || 1);
    stick.x = dx * k; stick.y = dy * k; stick.src = 'touch';
  });
  const end = e => { if (e.pointerId !== id) return; id = null; stick.x = stick.y = 0; kn.classList.remove('on'); kn.removeAttribute('style'); kn.firstChild.style.transform = ''; };
  st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
  const lk = $('look'); let lid = null, lx = 0, ly = 0;
  lk.addEventListener('pointerdown', e => { lid = e.pointerId; look.drag = true; lx = e.clientX; ly = e.clientY; lk.setPointerCapture(lid); });
  lk.addEventListener('pointermove', e => { if (e.pointerId !== lid) return; const k = 900 / Math.max(innerWidth, innerHeight) * 1.5; dragLook((e.clientX - lx) * k, (e.clientY - ly) * k); lx = e.clientX; ly = e.clientY; });
  const lend = e => { if (e.pointerId === lid) { lid = null; look.drag = false; } };
  lk.addEventListener('pointerup', lend); lk.addEventListener('pointercancel', lend);
}
let popKey = '', runToggle = false, tbKey = '', sysKey = '', ctxLabel = '', ctxOk = true, sysOpen = false;
const IC = {
  fire: '<path d="M12 2.5c.8 3.6 5.5 5.6 5.5 10.8a5.5 5.5 0 0 1-11 0c0-2.8 1.6-4.3 2.2-6.6 1.6 1.1 2.6 2.8 2.6 4.7 1.2-2.3 1.4-5.4.7-8.9z"/>',
  loop: '<path d="M12 20a7 7 0 1 1 6.5-4.4M18.5 15.6l.3-3.6M18.5 15.6l-3.5-.6"/>',
  turbo: '<path d="M6 17l6-5-6-5M13 17l6-5-6-5"/>',
  ball: '<circle cx="15" cy="9" r="4.5"/><path d="M11.5 12.5L4 20M10 9.5l-5 2.5M14.5 13.5l-2.5 5.5"/>',
  roar: '<path d="M3 9.5v5h4l5 4v-13l-5 4H3zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  land: '<path d="M12 3v11M7.5 9.5L12 14l4.5-4.5M4 20h16"/>',
  act: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M7.5 12h9"/>',
  eye: '<path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  call: '<path d="M2.5 13c3-5.5 7-6 9.5-1 2.5-5 6.5-4.5 9.5 1M12 12v7"/>',
  cam: '<path d="M3.5 8h3.5l2-3h6l2 3h3.5v11h-17z"/><circle cx="12" cy="13" r="3.5"/>',
  map: '<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5zM9 4v13.5M15 6.5V20"/>',
  pause: '<path d="M8.5 5v14M15.5 5v14"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  snd: '<path d="M3 9.5v5h4l5 4v-13l-5 4H3zM15.5 9a4 4 0 0 1 0 6"/>',
  mute: '<path d="M3 9.5v5h4l5 4v-13l-5 4H3zM15.5 9.5l5 5M20.5 9.5l-5 5"/>'
};
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg>`;
/* Aktionsknöpfe (Touch): Hauptknopf unten rechts, verwandte Aktionen im Bogen daneben, Kontextaktion darüber */
const buildButtons = () => {
  const L = dL();
  const set = mode === 'fly'
    ? [['p0', 'fire', 'Feuer', 'Space', 1], ['p1', 'turbo', 'Turbo', 'ShiftLeft', 1], L >= 3 && ['p2', 'ball', 'Feuerball', 'KeyR'], L >= 7 && ['p3', 'roar', 'Brüllen', 'KeyT']]
    : [['p0', 'act', ctxLabel || 'Aktion', 'KeyE'], ['p1', 'turbo', 'Rennen', 'run'], ['p2', 'eye', 'Beobachten', 'KeyQ', 1], ['p3', 'call', 'Drache rufen', 'KeyF']];
  const k = mode + L + ctxLabel;
  if (k !== tbKey) {
    tbKey = k; ui.tbtns.innerHTML = '';
    for (const b of set.filter(Boolean)) {
      const el = document.createElement('div'); el.className = 'tb ' + b[0]; el.innerHTML = svg(b[1]) + `<small>${b[2]}</small>`; el.dataset.k = b[3];
      if (b[3] === 'run') { el.classList.toggle('on', runToggle); el.onpointerdown = e => { e.stopPropagation(); runToggle = !runToggle; el.classList.toggle('on', runToggle); }; }
      else if (b[4]) {
        el.onpointerdown = e => { e.stopPropagation(); keys[b[3]] = true; el.setPointerCapture(e.pointerId); el.classList.add('on'); };
        el.onpointerup = el.onpointercancel = () => { keys[b[3]] = false; el.classList.remove('on'); };
      } else el.onpointerdown = e => { e.stopPropagation(); onPress(b[3]); };
      ui.tbtns.append(el);
    }
    const pk = mode + L; if (pk !== popKey) { popKey = pk; if (MO()) MO().pop('#tbtns .tb'); }
  }
  const ctx = mode === 'foot' && ui.tbtns.querySelector('.p0');
  if (ctx) ctx.classList.toggle('dim', !ctxOk);
  /* Systemknöpfe oben rechts (auch mit Maus bedienbar) */
  /* Ein Menüknopf unter der Karte klappt Kamera, Karte, Pause und Ton auf */
  const sk = mode + (sfx.on ? 1 : 0) + (sysOpen ? 'o' : '');
  if (sk !== sysKey) {
    sysKey = sk; ui.sys.innerHTML = ''; ui.sys.classList.toggle('open', sysOpen);
    const sysB = [['menu', sysOpen ? 'Menü zuklappen' : 'Menü', 'menu'], ...(sysOpen ? [mode === 'fly' && ['cam', 'Kamera wechseln (V)', 'KeyV'], ['map', 'Karte (M)', 'KeyM'], ['pause', 'Pause (P)', 'KeyP'], [sfx.on ? 'snd' : 'mute', 'Ton an/aus (N)', 'KeyN']] : [])];
    for (const b of sysB.filter(Boolean)) {
      const el = document.createElement('div'); el.className = 'ib' + (b[2] === 'menu' ? ' menu' + (sysOpen ? ' on' : '') : ''); el.innerHTML = svg(sysOpen && b[2] === 'menu' ? 'close' : b[0]); el.title = b[1];
      el.onpointerdown = e => { e.stopPropagation(); e.preventDefault(); sysOpen = b[2] === 'menu' ? !sysOpen : false; if (b[2] !== 'menu') onPress(b[2]); buildButtons(); }; ui.sys.append(el);
    }
    if (sysOpen && MO()) MO().sysOpen([...ui.sys.children].slice(1));
    /* Tastenleiste für Laptop/PC */
    const kl = mode === 'fly'
      ? [['W A S D', 'Lenken'], ['Leertaste', 'Feuer'], ['Shift', 'Turbo'], L >= 3 && ['R', 'Feuerball'], L >= 7 && ['T', 'Brüllen'], ['G / H', 'Looping / Rolle'], ['loslassen', 'Schweben'], ['E', 'Landen'], ['V', 'Kamera'], ['M', 'Karte']]
      : [['W A S D', 'Laufen'], ['E', 'Aktion'], ['Q halten', 'Beobachten'], ['Shift', 'Rennen'], ['F', 'Drache rufen'], ['Maus ziehen', 'Kamera']];
    ui.keyl.innerHTML = kl.filter(Boolean).map(([a, b]) => `<span><b>${a}</b>${b}</span>`).join('');
  }
};
/* Gamepad (Tablet, Laptop, Konsole-Controller): linker Stick lenken/laufen, rechter Stick umsehen,
   RT Feuer/Aktion, LT Turbo/Rennen, A Aktion/Landen, B Drache rufen/Brüllen, X Feuerball/Beobachten, Y Kamera, Start Pause, Back Karte */
const pad = { prev: [], used: false };
const pollPad = dt => {
  const gp = navigator.getGamepads && [...navigator.getGamepads()].find(g => g && g.connected);
  if (!gp) return;
  const ax = i => { const v = gp.axes[i] || 0; return Math.abs(v) < .15 ? 0 : Math.sign(v) * Math.pow((Math.abs(v) - .15) / .85, 1.3); };
  const lx = ax(0), ly = ax(1), rx = ax(2), ry = ax(3);
  if (lx || ly) { stick.x = lx; stick.y = ly; stick.src = 'pad'; } else if (stick.src === 'pad') { stick.x = stick.y = 0; stick.src = ''; }
  if (rx || ry) { look.drag = true; dragLook(rx * dt * 520, ry * dt * 420); pad.looking = true; } else if (pad.looking) { look.drag = false; pad.looking = false; }
  const btn = i => gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > .4);
  const hold = (i, code) => { const b = !!btn(i); if (b !== !!pad.prev[i]) keys[code] = b; };
  const tap = (i, code) => { if (btn(i) && !pad.prev[i]) onPress(code); };
  hold(7, mode === 'fly' ? 'Space' : 'KeyQ'); hold(6, 'ShiftLeft');
  tap(0, 'KeyE'); tap(1, mode === 'fly' ? 'KeyT' : 'KeyF'); tap(3, 'KeyV'); tap(9, 'Escape'); tap(8, 'KeyM'); if (mode === 'fly') { tap(4, 'KeyG'); tap(5, 'KeyH'); }
  if (mode === 'fly') tap(2, 'KeyR'); else hold(2, 'KeyQ');
  pad.prev = gp.buttons.map((b, i) => !!btn(i));
};

/* ---------- Spielfunktionen ---------- */
const addXP = (who, n) => {
  if (who === 'd') {
    const L0 = dL(); S.dxp += n; const L = dL();
    if (L > L0) {
      D = dStats(L); S.dhp = D.hp; S.dst = D.st; S.dfire = D.fire;
      const u = { 3: ' Feuerball freigeschaltet (R).', 5: ' Panzerschuppen: weniger Schaden.', 7: ' Brüllen freigeschaltet (T).' }[L] || '';
      toast(`Dein Drache wächst! Stufe ${L}`, 3); log(`Drache Stufe ${L}: mehr Kraft, Ausdauer und Feuer.${u}`); sfx.tone(300, 900, .8, 'sawtooth', .1);
    }
  } else {
    const L0 = rL(); S.rxp += n;
    if (rL() > L0) { if (mode === 'foot') heroCheer(); toast(`Reiter Stufe ${rL()}`, 2.5); log(`Reiter Stufe ${rL()}: unauffälliger und schneller beim Beobachten.`); sfx.tone(400, 800, .5, 'triangle', .1); }
  }
};
const reveal = (t, weak, how) => {
  if (t.dead) return;
  const nw = !t.revealed || (weak && !t.weak);
  t.revealed = true; if (weak) t.weak = true;
  if (nw) { log(`${how}: ${t.name}${weak ? ` – Schwachstelle: ${t.d.weak}` : ''}${t.ward && !t.ward.dead ? ` · geschützt durch ${t.ward.name}` : ''}`); toast(weak ? `Schwachstelle entdeckt` : `Entdeckt: ${t.name}`, 1.8); }
};
const hurtDragon = dmg => {
  if (MO()) MO().flash(ui.bhp);
  if (mode !== 'fly') return;
  S.dhp -= dmg * (1 - D.armor); shake = Math.max(shake, .5); hurtFlash = .4;
  sfx.boom(.5, 900, .35);
  if (S.dhp <= 0) crash();
};
let shake = 0, hurtFlash = 0;
/* Der Baby-Drache wird erwachsen (Modellwechsel in gfx.js) */
const grownUp = () => {
  if (S.grown || mode === 'menu') return;
  S.grown = true;
  const p = dragon.pos;
  /* goldener Funkenwirbel statt Explosion */
  const G0 = [1, .95, .7], G1 = [1, .55, .1];
  for (let i = 0; i < 90; i++) { const a = i * .7, r = rnd(4, 9), up = rnd(2, 14); fire.emit(p.x + Math.cos(a) * r, p.y + up * .3, p.z + Math.sin(a) * r, -Math.sin(a) * 9, rnd(3, 9), Math.cos(a) * 9, rnd(1.4, 2.6), 1.2, 3, G0, G1, .8, { drag: .6, rise: 2 }); }
  sfx.tone(110, 330, 2.5, 'triangle', .14); setTimeout(() => sfx.tone(70, 40, 1.4, 'sawtooth', .2), 1600); setTimeout(() => { shake = .5; }, 1600);
  toast('Dein Drache ist erwachsen geworden!', 3.5);
  log('Dein Drache ist erwachsen: größer, stärker, mit mächtigen Schwingen.');
};
const crash = () => {
  S.dhp = 0; mode = 'crash'; dragon.state = 'falling'; crashT = 0;
  dragon.vel.copy(dragon.fwd).multiplyScalar(dragon.speed);
  burst(dragon.pos.x, dragon.pos.y, dragon.pos.z, 50, 30, true); sfx.boom(1, 700, 2);
  S.cam = 'tp';
};
let crashT = 0;
const wakeAtLair = (text, title) => {
  const [x, z] = LM.lair;
  dragon.pos.set(x + 6, G(x + 6, z), z); dragon.state = 'landed'; dragon.yaw = 0; dragon.pitch = dragon.roll = 0;
  rider.pos.set(x + 1, G(x + 1, z + 7), z + 7);
  mode = 'msg'; S.hunted = false; S.susp = 0; closeDialog();
  for (const n of npcs) if (n.state === 'chase') n.state = 'patrol';
  message(title, text, 'Weiter', () => { mode = 'foot'; tbKey = ''; save(); });
};
const captured = () => {
  const freed = S.helper && S.helper.loyal >= 70;
  S.dayT += .22; S.faceKnown = true; S.alarm = clamp(S.alarm + 20, 0, 100);
  if (S.helper) S.helper.loyal -= 15;
  let lost = 0;
  if (!freed) { lost = Math.floor(S.gold / 2); S.gold -= lost; }
  sfx.tone(200, 60, 1, 'square', .12);
  wakeAtLair(freed
    ? 'Die Wachen haben dich gefasst und in den Kerker geworfen. In der Nacht schließt dein Informant die Zelle auf. Die Wachen kennen jetzt aber dein Gesicht.'
    : `Die Wachen haben dich gefasst. Nach Stunden im Kerker kannst du fliehen, doch sie haben dir ${lost} Gold abgenommen und kennen jetzt dein Gesicht. Eine Verkleidung hilft.`, 'Gefangen genommen');
};
const nearDragon = p => Math.hypot(p.x - dragon.pos.x, p.z - dragon.pos.z) < 6 + D.size * 4 && Math.abs(p.y - dragon.pos.y) < 30;
const mount = () => {
  if (S.wounded > 0) { toast(`Dein Drache ist verletzt (${Math.ceil(S.wounded)} s Ruhe)`); return; }
  mode = 'fly'; dragon.state = 'ridden'; dragon.trick = null; dragon.hover = 0; dragon.pitch = .5; dragon.speed = D.speed * .6; dragon.pos.y += 2;
  rider.g.visible = false; closeDialog(); tbKey = '';
  if (S.hunted) { S.hunted = false; S.susp = 0; S.alarm = clamp(S.alarm + 15, 0, 100); for (const n of npcs) if (n.state === 'chase') n.state = 'patrol'; log('Auf dem Drachen entkommen, aber die Stadt hat ihn gesehen.'); }
  sfx.tone(120, 240, .5, 'sawtooth', .08);
};
const dismount = () => {
  const sH = surfaceH(dragon.pos.x, dragon.pos.z);
  if (dragon.pos.y - sH > 14 * D.size + 4) { toast('Zu hoch zum Landen, geh tiefer'); return; }
  if (sH < .8) { toast('Über Wasser kannst du nicht landen'); return; }
  dragon.pos.y = sH; landT = 0;
  dragon.state = 'landed'; dragon.pitch = 0; dragon.roll = 0; mode = 'foot'; tbKey = '';
  const rx = Math.cos(dragon.yaw) * 5 * D.size, rz = -Math.sin(dragon.yaw) * 5 * D.size;
  rider.pos.set(dragon.pos.x + rx, 0, dragon.pos.z + rz); rider.pos.y = G(rider.pos.x, rider.pos.z);
  rider.g.visible = true; camYaw = dragon.yaw; look.fpYaw = look.fpPitch = 0;
  if (S.cheer) { S.cheer = false; setTimeout(heroCheer, 300); }
  if (cityD(dragon.pos.x, dragon.pos.z) > .15) log('Dein Drache steht mitten in der Stadt. Das bleibt nicht unbemerkt.');
};
const callDragon = () => {
  if (dragon.state === 'coming') return;
  if (dragon.state !== 'landed') return;
  if (S.wounded > 0) { toast(`Dein Drache ist verletzt (${Math.ceil(S.wounded)} s Ruhe)`); return; }
  if (rider.pos.distanceTo(dragon.pos) < 15) { toast('Dein Drache ist schon hier'); return; }
  dragon.state = 'coming'; dragon.pitch = .5; dragon.speed = 30; dragon.pos.y += 3;
  log('Du pfeifst nach deinem Drachen.'); sfx.tone(1400, 2200, .35, 'sine', .08);
};
const interact = () => {
  if (mode === 'fly') { dismount(); return; }
  if (mode !== 'foot') return;
  const p = rider.pos;
  if (dragon.state === 'landed' && nearDragon(p)) { mount(); return; }
  if (Math.hypot(p.x - merchant.x, p.z - merchant.z) < 6) { shop(); return; }
  if (S.informantAway <= 0 && Math.hypot(p.x - informant.x, p.z - informant.z) < 6) { spy(); return; }
  if (atLair(p)) { rest(); return; }
  const w = nearWard(p); if (w) { sab = { w, t: 0 }; log(`Du machst dich an der ${w.name} zu schaffen …`); }
};
/* Sabotage am Schutzbann */
let sab = null;
const nearWard = p => wards.find(w => !w.dead && !w.t.dead && Math.hypot(p.x - w.x, p.z - w.z) < 6);
const wardDown = w => {
  w.dead = true; S.wd = S.wd || {}; S.wd[w.t.id] = true; wardDownLook(w);
  burst(w.x, G(w.x, w.z) + 3, w.z, 40, 14, true); sfx.boom(.7, 700, .7);
  S.gold += 30; addXP('r', 35); S.alarm = clamp(S.alarm + 6, 0, 100);
  if (!w.t.revealed) reveal(w.t, false, 'Bei der Sabotage erfahren');
  toast(`${w.name} sabotiert! +30 Gold`, 2.4);
  log(`${w.name} zerstört: ${w.t.name} ist jetzt verwundbar.${w.kind === 'glocke' ? ' Die Stadt wird nicht mehr so schnell gewarnt.' : w.kind === 'netz' ? ' Keine Netze mehr von dort.' : ' Die schwere Harpune schweigt.'}`);
  save();
};
const shop = () => dialog(CITY.shop, `„Feine Ware, Fremder. Und keine Fragen.“ Du hast ${S.gold} Gold.`, [
  { label: 'Verkleidung (20 Gold)', off: S.gold < 20, keep: 1, fn: () => { S.gold -= 20; S.disguise = 240; addXP('r', 5); log('Verkleidet: Die Wachen beachten dich kaum (4 Minuten).'); } },
  { label: 'Drachenfutter (15 Gold)', off: S.gold < 15, keep: 1, fn: () => { S.gold -= 15; S.dhp = Math.min(D.hp, S.dhp + D.hp * .5); S.wounded = 0; log('Drachenfutter gekauft: Dein Drache ist wieder bei Kräften.'); } },
  { label: `Feuerdrüse stärken (${60 + S.upFire * 40} Gold) · Stufe ${S.upFire}/3`, off: S.gold < 60 + S.upFire * 40 || S.upFire >= 3, keep: 1, fn: () => { S.gold -= 60 + S.upFire * 40; S.upFire++; D = dStats(dL()); log('Feuerdrüse gestärkt: Dein Feuer brennt heißer.'); } },
  { label: `Panzerschuppen (${60 + S.upArmor * 40} Gold) · Stufe ${S.upArmor}/3`, off: S.gold < 60 + S.upArmor * 40 || S.upArmor >= 3, keep: 1, fn: () => { S.gold -= 60 + S.upArmor * 40; S.upArmor++; D = dStats(dL()); log('Panzerschuppen angelegt: Geschosse richten weniger Schaden an.'); } },
  { label: 'Gerüchte kaufen (25 Gold)', off: S.gold < 25 || !targets.some(t => !t.revealed && !t.dead), keep: 1, fn: () => { S.gold -= 25; const t = pick(targets.filter(t => !t.revealed && !t.dead)); reveal(t, false, 'Gerücht'); } }
], 'm');
const spy = () => {
  const h = S.helper;
  if (!h) dialog('Ein Fremder in der Taverne', '„Der Orden zahlt schlecht, du vielleicht besser. Ich höre mich für dich um. Aber vergiss nicht, mich zu bezahlen.“', [
    { label: 'Als Informanten anwerben (40 Gold)', off: S.gold < 40, fn: () => { S.gold -= 40; S.helper = { loyal: 65, tip: 50, check: 60 }; addXP('r', 20); log('Informant angeworben. Er meldet sich, wenn er etwas weiß.'); } }
  ], 'i');
  else dialog('Dein Informant', `„Ich bin dir ${h.loyal >= 70 ? 'treu ergeben' : h.loyal >= 45 ? 'noch verbunden' : 'nicht mehr so sicher, Freund'}.“ Loyalität: ${Math.round(h.loyal)} von 100.`, [
    { label: 'Bezahlen (15 Gold, mehr Loyalität)', off: S.gold < 15, keep: 1, fn: () => { S.gold -= 15; h.loyal = Math.min(100, h.loyal + 22); } },
    { label: 'Nach Neuigkeiten fragen', keep: 0, fn: () => { h.tip = Math.min(h.tip, 3); } }
  ], 'i');
};
const rest = () => {
  if (dragon.state !== 'landed' || !atLair(dragon.pos)) { dialog('Drachenhort', 'Hier kannst du mit deinem Drachen rasten, wenn er im Hort ist. Ruf ihn mit F.', []); return; }
  dialog('Drachenhort', 'Rasten lässt die Zeit vergehen. Dein Drache heilt vollständig, aber die Stadt rüstet in der Zeit weiter auf.', [
    { label: 'Ein paar Stunden rasten', fn: () => { S.dayT += .15; S.eraP += .12; S.dhp = D.hp; S.dst = D.st; S.wounded = 0; S.alarm *= .5; log('Ausgeruht. Die Stadt hat die Zeit genutzt.'); save(); } }
  ]);
};
/* Feuerball & Brüllen */
const balls = [];
/* Feuerball-Modell (Flammenkopf vorn, Schweif hinten); bis es geladen ist, eine leuchtende Kugel */
let flameProto = null;
loadModelFile('assets/flame').then(gl => {
  const o = gl.scene, bb = new R.Box3().setFromObject(o), sz = bb.getSize(new R.Vector3()), c = bb.getCenter(new R.Vector3());
  o.position.sub(c); const g = new R.Group(); g.add(o); g.scale.setScalar(7 / Math.max(sz.x, sz.y, sz.z));
  o.traverse(n => { if (n.isMesh) { const m = n.material; m.emissive = new R.Color(1, 1, 1); m.emissiveMap = m.map; m.emissiveIntensity = 1.3; m.roughness = 1; m.metalness = 0; m.envMapIntensity = 0; n.castShadow = false; n.frustumCulled = false; } });
  flameProto = g;
}).catch(() => {});
const UPV = new R.Vector3(0, 1, 0);
const fireball = () => {
  if (dL() < 3) { toast('Feuerball ab Drachenstufe 3'); return; }
  if (S.dfire < 25) { toast('Zu wenig Feuer'); return; }
  S.dfire -= 25;
  const d = dragon, p = new R.Vector3(), dir = new R.Vector3();
  d.g.updateMatrixWorld(); mouthPos(p);
  if (S.cam === 'fp') {
    // Sattel-Ansicht: aus dem Maul vor der Kamera, genau dorthin, wo die Bildmitte zeigt
    camera.localToWorld(p.set(0, -1.3, -6)); camera.getWorldDirection(dir);
  } else { const fp = d.pitch - d.aim; dir.set(-Math.sin(d.yaw) * Math.cos(fp), Math.sin(fp), -Math.cos(d.yaw) * Math.cos(fp)); }
  let m;
  if (flameProto) { m = flameProto.clone(); m.quaternion.setFromUnitVectors(UPV, dir.clone().normalize()); }
  else { m = new R.Mesh(geo.sph, M.glow); m.scale.setScalar(1.4); }
  m.position.copy(p); m.layers.set(1); scene.add(m);
  balls.push({ m, v: dir.multiplyScalar(140).add(d.vel), life: 3 });
  sfx.boom(.6, 1500, .5);
};
const roar = () => {
  if (dL() < 7) { toast('Brüllen ab Drachenstufe 7'); return; }
  if (S.roarCd > 0) { toast(`Brüllen in ${Math.ceil(S.roarCd)} s`); return; }
  S.roarCd = 30; stunT = 6;
  for (const n of npcs) if (n.g.position.distanceTo(dragon.pos) < 200) { n.state = 'flee'; n.t = 6; }
  sfx.tone(90, 50, 1.5, 'sawtooth', .25); shake = 1; toast('Die Geschütze verstummen vor Angst', 2);
};
let stunT = 0;
const explode = (p, r, dmg) => {
  burst(p.x, p.y, p.z, 50, 30, true); sfx.boom(.9, 600, 1.2);
  for (const t of targets) if (!t.dead && Math.hypot(p.x - t.x, p.z - t.z) < r + t.d.r && p.y < t.base + t.d.h + r) damageTarget(t, dmg);
  for (const t of targets) for (const g of t.guns) if (!g.dead && Math.hypot(p.x - g.x, p.y - g.y, p.z - g.z) < r) killGun(g);
  for (const s of ships) if (!s.dead && Math.hypot(p.x - s.x, p.z - s.z) < r + 8) damageShip(s, dmg);
  for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283, q = houseAt(p.x + Math.cos(a) * r * .6 * (k % 2 + .5), p.z + Math.sin(a) * r * .6 * (k % 2 + .5)); if (q && !q.house.dead) igniteHouse(q.house); }
};
const damageTarget = (t, dmg) => {
  if (t.dead) return;
  if (!t.revealed) reveal(t, false, 'Im Kampf entdeckt');
  const warded = t.ward && !t.ward.dead;
  if (warded && T - (t.wardMsg || -99) > 9) { t.wardMsg = T; toast(`Schutzbann! ${t.ward.name} schützt ${t.name}`, 2.2); log(`Dein Feuer prallt an ${t.name} ab. Sabotiere zuerst zu Fuß die ${t.ward.name} daneben.`); }
  t.hp -= dmg * (t.weak ? 3 : 1) * (warded ? .1 : 1); t.burn = 2.5; S.alarm = clamp(S.alarm + dmg * .08, 0, 100);
  if (t.hp <= 0) destroyTarget(t);
};
const destroyTarget = t => {
  t.dead = true; t.hp = 0;
  for (const g of t.guns) scene.remove(g.m); t.guns = [];
  burnTarget(t); burst(t.x, t.base + t.d.h * .6, t.z, 90, 45, true); sfx.boom(1, 600, 2); shake = 1;
  S.gold += 60; addXP('d', 150); S.alarm = clamp(S.alarm + 25, 0, 100);
  if (mode === 'foot') heroCheer(); else S.cheer = true;
  toast(`${t.name} zerstört!`, 2.5); log(`${t.name} zerstört. +60 Gold.`);
  if (CITY.chain && t.id.startsWith('chain') && targets.filter(x => x.id.startsWith('chain')).every(x => x.dead)) log(CITY.notes.chain);
  if (t.d.tag === 'command') log(CITY.notes.command);
  if (t.d.tag === 'barracks') log(CITY.notes.barracks);
  if (!S.won && targets.every(x => x.dead)) { S.won = true; if (!S.freed.includes(CITY.id)) S.freed.push(CITY.id); save(); setTimeout(winDialog, 2500); }
  save();
};
const killGun = g => {
  if (g.dead) return; g.dead = true; scene.remove(g.m);
  burst(g.x, g.y, g.z, 20, 18, false); addXP('d', 25); sfx.boom(.6, 800, .8);
};
const damageShip = (s, dmg) => {
  s.hp -= dmg; s.burn = 2;
  if (s.hp <= 0 && !s.dead) { s.dead = 1; S.gold += 30; addXP('d', 40); S.eraP = Math.max(0, S.eraP - .05); burst(s.x, 4, s.z, 40, 25, true); sfx.boom(.8, 500, 1.5); log('Versorgungsschiff versenkt: +30 Gold, die Aufrüstung stockt.'); }
};

/* ---------- Geschosse der Stadt ---------- */
const shots = [];
const B0 = [.75, .95, 1], B1 = [.2, .4, 1], K0 = [1, .9, .5], K1 = [1, .3, 0];
const NET = { name: 'Netz', spd: 80, dmg: 2, cd: 3, range: 240, grav: 3, kind: 'net' };
const HARPOON = { name: 'Harpune', spd: 125, dmg: 26, cd: 4.5, range: 290, grav: 2, kind: 'bolt' };
const fireGun = (g, E0) => {
  const warded = g.t && g.t.ward && !g.t.ward.dead;
  // Netze: von Stützpunkten mit Drachennetz und bei hohem Alarm
  if (!E0 && warded && g.t.ward.kind === 'netz' && S.alarm > 30 && Math.random() < .4) E0 = NET;
  const E = E0 || ERA_GUN[S.era], tp = dragon.pos, d = Math.hypot(tp.x - g.x, tp.y - g.y, tp.z - g.z), tt = d / E.spd;
  const night = sunDir.y < 0 ? 1.6 : 1, cmd = tgt('command').dead ? 1.4 : 1;
  const err = (.05 + (1 - S.alarm / 100) * .07) * night * cmd * (warded ? .6 : 1);
  const aim = tp.clone().addScaledVector(dragon.vel, tt * .9);
  aim.y += E.grav * tt * tt * .5;
  const v = aim.sub(new R.Vector3(g.x, g.y, g.z)).normalize();
  v.x += rnd(-err, err); v.y += rnd(-err, err); v.z += rnd(-err, err); v.normalize().multiplyScalar(E.spd);
  const net = E.kind === 'net';
  const m = new R.Mesh(net ? netGeo : E.kind === 'ball' ? geo.sph : geo.box, net ? netMat : E.kind === 'ball' ? M.iron : E.kind === 'flak' ? M.glow : M.wood);
  if (net) m.scale.setScalar(2.2); else if (E.kind === 'ball') m.scale.setScalar(.6); else if (E.kind === 'flak') m.scale.set(.25, .25, 2); else m.scale.set(E === HARPOON ? .35 : .15, E === HARPOON ? .35 : .15, E === HARPOON ? 6 : 3);
  m.position.set(g.x, g.y, g.z); m.layers.set(1); scene.add(m);
  shots.push({ m, v, life: E.kind === 'flak' ? tt : 6, E, mul: warded ? 1.5 : 1 });
  sfx.tone(E.kind === 'ball' ? 120 : 700, E.kind === 'ball' ? 50 : 250, .25, E.kind === 'ball' ? 'square' : 'triangle', .06);
};

/* ---------- Karte ---------- */
const MAPN = coarse ? 256 : 320, MAPW = 3400;
const mapBase = (() => {
  const c = document.createElement('canvas'); c.width = c.height = MAPN;
  const x = c.getContext('2d'), img = x.createImageData(MAPN, MAPN);
  for (let j = 0; j < MAPN; j++) for (let i = 0; i < MAPN; i++) {
    const wx = (i / MAPN - .5) * MAPW, wz = (j / MAPN - .5) * MAPW, w = waterDist(wx, wz), k = (j * MAPN + i) * 4;
    let r, g, b;
    if (w > 0) { r = 30; g = 74; b = 104; }
    else { const cd = cityD(wx, wz), h = H(wx, wz); r = 120 + cd * 90 + h * .3; g = 128 + cd * 60 + h * .2; b = 80 + cd * 50; if (w > -6) { r = 200; g = 185; b = 150; } }
    img.data[k] = r; img.data[k + 1] = g; img.data[k + 2] = b; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0); return c;
})();
const w2m = (wx, wz, s) => [(wx / MAPW + .5) * s, (wz / MAPW + .5) * s];
const drawMarkers = (cx, s, toPx, big) => {
  const dot = (p, r, f, st) => { cx.beginPath(); cx.arc(p[0], p[1], r, 0, 7); cx.fillStyle = f; cx.fill(); if (st) { cx.strokeStyle = st; cx.lineWidth = 2; cx.stroke(); } };
  dot(toPx(...LM.lair), 6 * s, '#6b4a2e', '#f2c14e');
  dot(toPx(merchant.x, merchant.z), 5 * s, '#3fae6a', '#fff');
  if (S.informantAway <= 0) dot(toPx(informant.x, informant.z), 5 * s, '#5a7fd6', '#fff');
  for (const t of targets) if (t.revealed || t.dead) dot(toPx(t.x, t.z), 8 * s, t.dead ? '#555' : '#e2412e', t.weak && !t.dead ? '#f2c14e' : '#fff');
  for (const w of wards) if (w.t.revealed && !w.dead && !w.t.dead) dot(toPx(w.x, w.z), 4.5 * s, '#9a5ad6', '#fff');
  if (big) for (const n of npcs) if (n.kind === 'guard' && n.state === 'chase') dot(toPx(n.x, n.z), 3 * s, '#ff5040');
  const arrow = (p, yaw, col) => { cx.save(); cx.translate(p[0], p[1]); cx.rotate(-yaw); cx.fillStyle = col; cx.beginPath(); cx.moveTo(0, -9 * s); cx.lineTo(7 * s, 7 * s); cx.lineTo(0, 3 * s); cx.lineTo(-7 * s, 7 * s); cx.closePath(); cx.fill(); cx.strokeStyle = '#000'; cx.lineWidth = 1; cx.stroke(); cx.restore(); };
  if (mode !== 'fly') arrow(toPx(dragon.pos.x, dragon.pos.z), dragon.yaw, '#9bbf6a');
  const me = mode === 'fly' ? dragon.pos : rider.pos;
  arrow(toPx(me.x, me.z), mode === 'fly' ? dragon.yaw : rider.yaw, '#f2c14e');
};
const drawMini = () => {
  const c = ui.mini, x = c.getContext('2d'), W = c.width, me = mode === 'fly' ? dragon.pos : rider.pos;
  const span = mode === 'fly' ? 900 : 380, k = W / span;
  x.clearRect(0, 0, W, W); x.save(); x.beginPath(); x.arc(W / 2, W / 2, W / 2, 0, 7); x.clip();
  const src = span / MAPW * MAPN, [mx, mz] = w2m(me.x, me.z, MAPN);
  x.drawImage(mapBase, mx - src / 2, mz - src / 2, src, src, 0, 0, W, W);
  const toPx = (wx, wz) => [W / 2 + (wx - me.x) * k, W / 2 + (wz - me.z) * k];
  drawMarkers(x, 1, toPx, false);
  x.restore();
};
const toggleMap = () => {
  if (!ui.bigmap.hidden) { show(ui.bigmap, 0); return; }
  show(ui.bigmap, 1);
  const c = ui.bigc, x = c.getContext('2d'), W = c.width;
  x.imageSmoothingEnabled = true; x.drawImage(mapBase, 0, 0, W, W);
  x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '600 22px "Alegreya Sans",sans-serif'; x.textAlign = 'center';
  for (const [t, wx, wz] of [...CITY.labels, ['Drachenhort', LM.lair[0], LM.lair[1] - 60]]) { const p = w2m(wx, wz, W); x.fillText(t, p[0], p[1]); }
  drawMarkers(x, 1.8, (wx, wz) => w2m(wx, wz, W), true);
  const known = targets.filter(t => t.revealed || t.dead);
  ui.tlist.innerHTML = `<p>Ziel: Zerstöre die ${targets.length} Stützpunkte des Drachenjäger-Ordens. ${targets.length - known.length} sind noch unbekannt.</p>` +
    targets.map(t => t.revealed || t.dead
      ? `<div class="ti ${t.dead ? 'dead' : ''}"><b>${t.name}</b><span>${t.dead ? 'Zerstört' : `${t.d.role} · ${Math.ceil(t.hp / t.max * 100)} %`}</span>${t.weak && !t.dead ? `<em>Schwachstelle: ${t.d.weak} (dreifacher Schaden)</em>` : ''}${t.ward && !t.dead ? `<em>Schutzbann: ${t.ward.name} – ${t.ward.dead ? 'sabotiert' : 'aktiv, zu Fuß sabotieren'}</em>` : ''}</div>`
      : `<div class="ti unk"><b>Unbekannter Stützpunkt</b><span>Erkunde die Stadt, frag den Informanten oder flieg drüber.</span></div>`).join('') +
    `<p class="legend">Grün: Händler · Blau: Informant · Braun: Drachenhort · Gold umrandet: Schwachstelle bekannt · Violett: Schutzbann</p>`;
};

/* ---------- Spielstart ---------- */
const applyTargets = () => {
  for (const t of targets) {
    const s = S.tg[t.id];
    if (s) { t.hp = s.hp; t.revealed = s.revealed; t.weak = s.weak; if (s.dead && !t.dead) { t.dead = true; burnTarget(t); t.sink = 1; t.g.position.y = -t.d.h * .45; } }
    placeGuns(t, S.era);
  }
  if (CITY.chain && targets.filter(t => t.id.startsWith('chain')).every(t => t.dead)) chain.position.y = -6;
  S.wd = S.wd || {};
  for (const w of wards) if (S.wd[w.t.id] && !w.dead) { w.dead = true; wardDownLook(w); }
  for (const sh of ships) buildShip(sh, S.era);
};
const syncNPCs = () => {
  const want = Math.min(48, 14 + S.era * 6 + (tgt('barracks').dead ? 0 : 6));
  let g = npcs.filter(n => n.kind === 'guard').length;
  while (g++ < want) makeNPC('guard');
};
/* Reise in die nächste Stadt: Spielstand mitnehmen, Seite mit der neuen Stadt neu aufbauen */
const travelTo = id => {
  const C = CITIES[id], keep = ['dxp', 'rxp', 'gold', 'hero', 'cam', 'camV2', 'freed', 'day'];
  const o = fresh(); for (const k of keep) o[k] = S[k];
  Object.assign(o, { city: id, era: C.era, arrive: true, mode: 'foot', dhp: 1e9, dst: 1e9, dfire: 1e9 });
  o.dpos = [C.LM.lair[0] + 6, C.LM.lair[1]]; o.rpos = [C.LM.lair[0] + 1, C.LM.lair[1] + 7];
  leaving = true;
  try { localStorage.setItem(SAVE, JSON.stringify(o)); sessionStorage.setItem('drache3d-go', id); } catch (e) {}
  location.href = location.pathname;
};
const winDialog = () => {
  const N = CITY.next && CITIES[CITY.next];
  dialog(`${CITY.name} ist befreit!`, CITY.won, [
    ...(N ? [{ label: `Weiter nach ${N.name}`, fn: () => travelTo(CITY.next) }] : []),
    { label: N ? `In ${CITY.name} bleiben` : 'Weiterspielen', fn: () => {} }
  ], 'Drachenhort');
};
const startGame = cont => {
  sfx.init();
  // Handy/Tablet: Vollbild, wo der Browser es erlaubt (Android; auf dem iPhone über „Zum Home-Bildschirm“)
  if (coarse && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
  setTimeout(() => { setHero(S.hero || 'f'); if (!S.camV2) { S.cam = 'tp'; S.camV2 = true; } }, 0);
  if (cont) {
    try {
      const o = JSON.parse(localStorage.getItem(SAVE));
      S = Object.assign(fresh(), o);
      dragon.pos.set(o.dpos[0], 0, o.dpos[1]); rider.pos.set(o.rpos[0], 0, o.rpos[1]);
    } catch (e) { S = fresh(); cont = false; }
  }
  if (!cont && CITY.id !== 'istanbul' && !new URLSearchParams(location.search).get('stadt')) {
    leaving = true;
    try { localStorage.removeItem(SAVE); sessionStorage.setItem('drache3d-new', newHero); } catch (e) {}
    location.href = location.pathname; return;
  }
  if (!cont) {
    S = fresh(); S.hero = newHero; try { localStorage.removeItem(SAVE); } catch (e) {}
    const [x, z] = LM.lair; dragon.pos.set(x + 6, 0, z); rider.pos.set(x + 1, 0, z + 7);
  }
  D = dStats(dL()); S.dhp = Math.min(S.dhp, D.hp); S.dst = Math.min(S.dst, D.st); S.dfire = Math.min(S.dfire, D.fire);
  dragon.pos.y = G(dragon.pos.x, dragon.pos.z); rider.pos.y = G(rider.pos.x, rider.pos.z);
  dragon.state = 'landed'; dragon.yaw = -2.4; dragon.pitch = dragon.roll = 0; rider.g.visible = true;
  applyTargets(); applyHouses(); syncNPCs();
  mode = 'foot'; tbKey = ''; camYaw = dragon.yaw + .8;
  show(ui.menu, 0); show(ui.hud, 1);
  ui.log.innerHTML = '';
  if (!cont || S.arrive) {
    for (const l of CITY.intro) log(l);
    log('Jeder Stützpunkt hat einen Schutzbann (Netz, Harpune oder Glocke). Sabotiere ihn zu Fuß, sonst prallt dein Feuer ab.');
    if (!cont) log('Dein Drache ist noch jung: kurze Flüge, schwaches Feuer. Steig auf mit E.');
    else log('Dein Drache hat die lange Reise geschafft und landet am neuen Hort.');
    toast(`${CITY.name} · ${ERAS[S.era]}`, 3); S.arrive = false; save();
  } else log('Willkommen zurück im Drachenhort.');
};
ui.bCont.onclick = () => startGame(true);
/* Neues Spiel: erst Heldin oder Held wählen */
let newHero = 'f';
const menuRow = ui.bNew.parentElement, heroRow = document.createElement('div');
heroRow.className = 'row'; heroRow.hidden = true;
heroRow.innerHTML = '<button data-h="f">Als Heldin</button><button data-h="m">Als Held</button><button class="ghost" data-h="">Zurück</button>';
menuRow.after(heroRow);
heroRow.onclick = e => {
  const h = e.target.dataset && e.target.dataset.h; if (h === undefined) return;
  if (!h) { heroRow.hidden = true; menuRow.hidden = false; return; }
  newHero = h;
  // Figur erst starten, wenn ihr 3D-Modell geladen ist
  const btn = e.target, txt = btn.textContent; btn.textContent = 'Lädt …'; heroRow.style.pointerEvents = 'none';
  loadHero(h).then(() => {
    btn.textContent = txt; heroRow.style.pointerEvents = ''; heroRow.hidden = true; menuRow.hidden = false;
    startGame(false);
  });
};
/* Vorladen: Das Menü wartet auf die Modelle, die beim Start gebraucht werden; der Rest lädt danach im Hintergrund */
(() => {
  let sv = null; try { sv = JSON.parse(localStorage.getItem(SAVE)); } catch (e) {}
  const hero = sv && sv.hero === 'm' ? 'm' : 'f', adult = !!sv && lvl(sv.dxp || 0, 80) >= ADULT_LEVEL;
  const need = [MODELS.dragon.url, RIDES.dragon.url, HEROES[hero]];
  const jobs = [loadRig('dragon'), loadRide('dragon'), loadHero(hero)];
  if (adult) { need.push(MODELS.dragonAdult.url, RIDES.dragonAdult.url); jobs.push(loadRig('dragonAdult'), loadRide('dragonAdult')); }
  const st = document.createElement('p'); st.className = 'small'; st.id = 'loadst';
  menuRow.before(st);
  const btns = [ui.bCont, ui.bNew]; btns.forEach(b => { b.disabled = true; });
  const tick = setInterval(() => { st.textContent = `3D-Modelle werden geladen … ${Math.round(modelsReady(need) * 100)} %`; }, 200);
  Promise.all(jobs).then(() => {
    clearInterval(tick); st.remove(); btns.forEach(b => { b.disabled = false; });
    loadHero(hero === 'f' ? 'm' : 'f'); loadRig('dragonAdult'); loadRide('dragonAdult');
    let nh = null; try { nh = sessionStorage.getItem('drache3d-new'); sessionStorage.removeItem('drache3d-new'); } catch (e) {}
    if (nh) { newHero = nh; loadHero(nh).then(() => startGame(false)); }
  });
})();
ui.bNew.onclick = () => { menuRow.hidden = true; heroRow.hidden = false; };
addEventListener('pointerdown', () => { if (sfx.ac) sfx.ac.resume(); });
$('msub').textContent = `${CITY.name} · ${['Die erste', 'Die zweite', 'Die dritte', 'Die vierte', 'Die letzte'][CITY_ORDER.indexOf(CITY.id)]} Stadt`;
try { if (sessionStorage.getItem('drache3d-go')) { sessionStorage.removeItem('drache3d-go'); ui.bCont.textContent = `Ankunft in ${CITY.name}`; } } catch (e) {}
if (hasSave()) ui.bCont.hidden = false;
const togglePause = () => {
  if (mode === 'menu') return;
  paused = !paused; show(ui.pause, paused);
  const tr = $('travel'), N = CITY.next && CITIES[CITY.next];
  tr.hidden = !(paused && S.won && N); if (N) { tr.textContent = `Nach ${N.name} reisen`; tr.onclick = () => { save(); travelTo(CITY.next); }; }
  if (paused) $('pinfo').innerHTML = [ui.dl.textContent, ui.rl.textContent, ui.gold.textContent, ui.city.textContent + ' · ' + ui.clock.textContent, ui.found.textContent].map(t => `<div>${t}</div>`).join('');
  if (paused) { sfx.set(sfx.fireG, 0); sfx.set(sfx.windG, 0); sfx.set(sfx.seaG, 0); save(); }
};
$('resume').onclick = togglePause;
$('toMenu').onclick = () => { save(); paused = false; show(ui.pause, 0); show(ui.hud, 0); show(ui.menu, 1); mode = 'menu'; ui.bCont.hidden = !hasSave(); };
$('mapX').onclick = () => show(ui.bigmap, 0);
const toggleMute = () => { sfx.on = !sfx.on; sysKey = ''; if (!sfx.on) { sfx.set(sfx.fireG, 0); sfx.set(sfx.windG, 0); sfx.set(sfx.seaG, 0); } };
ui.mini.onclick = () => onPress('KeyM');
ui.dlgX.parentElement.addEventListener('pointerdown', e => e.stopPropagation());
document.addEventListener('visibilitychange', () => { if (document.hidden && !paused && mode !== 'menu') togglePause(); });
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

/* ---------- Hauptschleife ---------- */
const tmp = new R.Vector3(), tmp2 = new R.Vector3(), mouth = new R.Vector3(), fdir = new R.Vector3(), camT = new R.Vector3(), lookT = new R.Vector3();
const mouthPos = (out, side = 0) => {
  const d = dragon;
  if (d.mouthAnchor) { d.mouthAnchor.getWorldPosition(out); if (side) out.add(tmp3.set(Math.cos(d.yaw), 0, -Math.sin(d.yaw)).multiplyScalar(side * .45 * d.size)); return out; }
  return d.head.localToWorld(out.set(side * .45, side ? -.35 : -.2, side ? -.9 : -1.8));
};
const tmp3 = new R.Vector3();
const qa = new R.Quaternion(), qe = new R.Euler(0, 0, 0, 'YXZ');
let last = performance.now(), T = 0, saveT = 10, obsP = 0, obsTarget = null;

let lastNight = 0;
const updateTime = dt => {
  S.dayT += dt / 1800 * (lastNight > .5 ? 2.5 : 1); if (S.dayT >= 1) { S.dayT -= 1; S.day++; }
  const L = setSky(S.dayT); lastNight = L.night;
  const h = (6 + S.dayT * 24) % 24;
  ui.clock.textContent = `Tag ${S.day} · ${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}${L.night > .5 ? ' · Nacht' : ''}`;
  return L;
};
const updateCity = dt => {
  const gal = tgt('command').dead, kas = tgt('barracks').dead;
  if (S.era < 3 && !S.won) {
    S.eraP += dt / 480 * (1 + S.alarm / 80) * (gal ? .7 : 1) * (kas ? .75 : 1);
    if (S.eraP >= 1) {
      S.era++; S.eraP = 0;
      for (const t of targets) placeGuns(t, S.era);
      for (const s of ships) buildShip(s, S.era);
      syncNPCs();
      toast(`${CITY.name} erreicht: ${ERAS[S.era]}`, 3.5); log(`Die Stadt rüstet auf: ${ERAS[S.era]}. Ihre Türme haben jetzt ${ERA_GUN[S.era].name}.`); sfx.tone(160, 80, 1.2, 'sawtooth', .12);
      save();
    }
  }
  const nearCity = Math.hypot(dragon.pos.x - CITY.center[0], dragon.pos.z - CITY.center[1]) < 900;
  if ((mode === 'fly' || dragon.state === 'coming') && nearCity && dragon.pos.y < 260) S.alarm += dt * 1.2 * (wards.some(w => w.kind === 'glocke' && !w.dead && !w.t.dead) ? 2 : .7);
  else if (dragon.state === 'landed' && cityD(dragon.pos.x, dragon.pos.z) > .15) S.alarm += dt * 3;
  else S.alarm -= dt * (gal ? .9 : .45);
  S.alarm = clamp(S.alarm, 0, 100);
  /* Informant */
  if (S.informantAway > 0) S.informantAway -= dt;
  const hp = S.helper;
  if (hp) {
    hp.loyal -= dt * (.08 + S.alarm / 1200);
    hp.tip -= dt; hp.check -= dt;
    if (hp.tip <= 0) {
      hp.tip = 75;
      const c = targets.filter(t => !t.dead && (!t.revealed || !t.weak));
      if (c.length) { const t = pick(c); reveal(t, true, 'Dein Informant meldet'); addXP('r', 10); }
      else log('Dein Informant: „Ich weiß nichts Neues.“');
    }
    if (hp.check <= 0) {
      hp.check = 50;
      if (Math.random() * 100 < Math.max(0, 50 - hp.loyal) * (1 + S.alarm / 100)) {
        S.helper = null; S.informantAway = 300; S.alarm = clamp(S.alarm + 35, 0, 100); S.faceKnown = true;
        toast('Verrat!', 3); log('Dein Informant hat dich an den Orden verkauft. Die Stadt ist alarmiert und kennt dein Gesicht.'); sfx.tone(300, 100, 1, 'square', .1);
      }
    }
  }
  S.disguise = Math.max(0, S.disguise - dt); S.roarCd = Math.max(0, S.roarCd - dt);
};

const updateFoot = dt => {
  let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + stick.x;
  let iz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + stick.y;
  const l = Math.hypot(ix, iz); if (l > 1) { ix /= l; iz /= l; }
  const run = keys.ShiftLeft || keys.ShiftRight || runToggle;
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  const dx = fx * -iz + rx * ix, dz = fz * -iz + rz * ix, m = Math.hypot(dx, dz);
  const p = rider.pos;
  if (m > .05) {
    const sp = (run ? 9.5 : 4.8) * Math.min(1, m);
    const nx = p.x + dx / m * sp * dt, nz = p.z + dz / m * sp * dt;
    if (H(nx, nz) > .6) { p.x = nx; p.z = nz; }
    collide(p, .45);
    let d = Math.atan2(-dx, -dz) - rider.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); rider.yaw += d * Math.min(1, dt * 10);
    rider.walk += dt * sp * 1.6;
  }
  p.y = G(p.x, p.z);
  const mv = m > .05 ? 1 : 0, sw = Math.sin(rider.walk) * .7 * mv;
  if (riderPose(dt, mv * (run ? 9.5 : 4.8) * Math.min(1, m))) rider.g.position.set(p.x, p.y, p.z);
  else {
    rider.legs[0].rotation.x = sw; rider.legs[1].rotation.x = -sw; rider.arms[0].rotation.x = -sw * .7; rider.arms[1].rotation.x = sw * .7;
    rider.g.position.set(p.x, p.y + Math.abs(Math.sin(rider.walk)) * .06 * mv, p.z);
  }
  rider.g.rotation.y = rider.yaw;
  const disg = S.disguise > 0;
  rider.cape.material = rider.hood.material = disg ? civCols[5] : riderMat.cloak; rider.fez.visible = disg; rider.hood.visible = !disg;
  /* Beobachten */
  obsTarget = null;
  const camF = tmp.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  let best = 1e9;
  for (const t of targets) {
    if (t.dead || (t.revealed && t.weak)) continue;
    const ddx = t.x - p.x, ddz = t.z - p.z, d = Math.hypot(ddx, ddz);
    if (d < 110 && (ddx * camF.x + ddz * camF.z) / d > .75 && d < best) { best = d; obsTarget = t; }
  }
  const observing = keys.KeyQ && obsTarget;
  if (observing) {
    obsP += dt / Math.max(1, 2.8 - (rL() - 1) * .2);
    if (obsP >= 1) { reveal(obsTarget, true, 'Ausgespäht'); addXP('r', 30); obsP = 0; }
  } else obsP = Math.max(0, obsP - dt);
  /* Sabotage: ein paar Sekunden still an der Anlage arbeiten */
  if (sab) {
    if (S.hunted || Math.hypot(p.x - sab.w.x, p.z - sab.w.z) > 7 || sab.w.dead) { if (!sab.w.dead) log('Sabotage abgebrochen.'); sab = null; }
    else { sab.t += dt / Math.max(2, 4.5 - (rL() - 1) * .25); if (sab.t >= 1) { const w = sab.w; sab = null; wardDown(w); } }
  }
  /* Verdacht */
  const night = sunDir.y < -.05 ? .6 : 1;
  let seen = 0;
  for (const n of npcs) {
    if (n.kind !== 'guard' || n.state === 'flee') continue;
    const ddx = p.x - n.x, ddz = p.z - n.z, d = Math.hypot(ddx, ddz), rng = (26 + S.alarm * .15) * night;
    if (d > rng) continue;
    const dot = (ddx * -Math.sin(n.yaw) + ddz * -Math.cos(n.yaw)) / (d || 1);
    if (dot > .4 || d < 4) seen = Math.max(seen, 1 - d / rng * .6);
  }
  if (!S.hunted) {
    if (seen > 0) {
      let f = 20 * seen * (run ? 1.8 : 1) * (observing ? 2.5 : 1) * (sab ? 3 : 1) * (S.disguise > 0 ? .3 : 1) * (S.faceKnown ? 1.6 : 1) * (1 + S.alarm / 100) * Math.max(.4, 1 - (rL() - 1) * .07);
      if (cityD(p.x, p.z) < .05) f *= .4;
      S.susp += f * dt;
    } else S.susp -= dt * 9;
    S.susp = clamp(S.susp, 0, 100);
    if (S.susp >= 100) {
      S.hunted = true; S.huntLost = 0; S.alarm = clamp(S.alarm + 10, 0, 100);
      for (const n of npcs) if (n.kind === 'guard' && Math.hypot(n.x - p.x, n.z - p.z) < 170) n.state = 'chase';
      toast('Enttarnt! Lauf!', 2); sfx.tone(800, 400, .6, 'square', .1);
    }
  } else {
    const ch = npcs.filter(n => n.state === 'chase');
    const close = ch.some(n => Math.hypot(n.x - p.x, n.z - p.z) < 55);
    S.huntLost = close ? 0 : S.huntLost + dt;
    if (S.huntLost > 7 || !ch.length) {
      S.hunted = false; S.susp = 55; for (const n of ch) n.state = 'patrol';
      log('Du hast die Wachen abgehängt.'); addXP('r', 40);
    }
  }
};

const steerFlight = (dt, turn, pin, boost, slow = 1) => {
  const d = dragon;
  d.yaw += turn * 1.35 * dt;
  d.roll += (turn * .8 - d.roll) * Math.min(1, dt * 4);
  d.pitch += (pin * .85 - d.pitch) * Math.min(1, dt * 2.4);
  if (d.pos.y > 330 && d.pitch > -.2) d.pitch -= dt * 1.5;
  const target = (boost ? D.speed * 1.75 : D.speed) - Math.sin(d.pitch) * 24;
  d.speed += (Math.max(14 * slow, target * slow) - d.speed) * Math.min(1, dt * (slow < 1 ? 2.2 : 1.5));
  d.fwd.set(-Math.sin(d.yaw) * Math.cos(d.pitch), Math.sin(d.pitch), -Math.cos(d.yaw) * Math.cos(d.pitch));
  d.vel.copy(d.fwd).multiplyScalar(d.speed);
  d.pos.addScaledVector(d.vel, dt);
};
const startTrick = type => {
  const d = dragon;
  if (d.trick || mode !== 'fly') return;
  if (d.pos.y - surfaceH(d.pos.x, d.pos.z) < 30 * D.size) { toast('Zu tief für Kunststücke'); return; }
  if (S.dst < 8) { toast('Zu erschöpft'); return; }
  S.dst -= 6; d.hover = 0;
  d.trick = { type, t: 0, p0: clamp(d.pitch, -.3, .3), r0: d.roll, dir: (stick.x > 0 || keys.KeyD) ? -1 : 1 };
  sfx.tone(260, 520, .5, 'sawtooth', .06);
};
const updateFly = (dt, L) => {
  const d = dragon;
  let turn = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0) - stick.x;
  let pin = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - stick.y;
  turn = clamp(turn, -1, 1); pin = clamp(pin, -1, 1);
  /* Schweben: ohne Lenken bremst er ab und bleibt flatternd auf der Stelle */
  /* Stick nach oben: steigen, nach kurzer Zeit wieder fast waagrecht (Sicht bleibt frei).
     Stick zurück, stufenweise: bremsen → stehen und langsam rückwärts → rückwärts und sinken */
  d.upT = pin > .1 ? (d.upT || 0) + dt : 0;
  const back = Math.max(0, -pin);
  const idle = !turn && !pin && !(keys.ShiftLeft || keys.ShiftRight) && !d.trick;
  d.hover += ((idle ? 1 : 0) - d.hover) * Math.min(1, dt * (idle ? 1.8 : 3));
  const rad = Math.hypot(d.pos.x, d.pos.z + 100);
  if (Math.max(Math.abs(d.pos.x), Math.abs(d.pos.z)) > 1450) {
    let w = Math.atan2(d.pos.x, d.pos.z) - d.yaw; w = Math.atan2(Math.sin(w), Math.cos(w)); turn = clamp(turn + w, -1.2, 1.2);
    ui.hint.textContent = 'Zu weit draußen, dein Drache kehrt um';
  }
  void rad;
  let boost = (keys.ShiftLeft || keys.ShiftRight) && S.dst > 3;
  const tired = S.dst <= 0;
  if (tired) { pin = Math.min(pin, -.35); boost = false; }
  const backMode = false; void back;
  if (S.dfire < 1) fireLock = true; else if (S.dfire > 10) fireLock = false;
  const firing = keys.Space && !fireLock;
  // Ausdauer: Gleiten und Sinken erholt, Steigen und Turbo kosten (deutlich weniger als vorher)
  S.dst = clamp(S.dst - dt * (.25 + Math.max(0, d.pitch) * 1.4 + (boost ? 3 : 0) - (d.pitch < -.12 ? 1.6 : 0)), 0, D.st);
  S.dfire = clamp(S.dfire + dt * (firing ? -10 : 11), 0, D.fire);
  if (d.net > 0) { d.net -= dt; d.speed = Math.min(d.speed, D.speed * .55); S.dst = Math.max(0, S.dst - dt * 3); }
  /* Nah am Boden oder an einem Dach: ohne Turbo und ohne Hochziehen bremst er sanft ab, je tiefer desto langsamer */
  const clear = 2.2 * D.size;
  const sH0 = surfaceH(d.pos.x, d.pos.z), hgt0 = d.pos.y - sH0, landable = sH0 > .8;
  const calm = !boost && !firing && pin < .1;
  let slow = calm && landable ? clamp((hgt0 - clear) / (9 * D.size), .3, 1) : 1;
  slow = Math.min(slow, 1 - d.hover);
  if (d.hover > .2 && !backMode) d.speed *= Math.exp(-d.hover * 1.6 * dt);
  if (d.trick) {
    /* Kunststücke: Looping (Nase hoch, einmal ganz herum) oder Fassrolle */
    const k = d.trick, dur = k.type === 'loop' ? 2.4 : 1.1; k.t += dt;
    const u = Math.min(1, k.t / dur), e = u * u * (3 - 2 * u);
    if (k.type === 'loop') { d.pitch = k.p0 + e * Math.PI * 2; d.roll *= .9; }
    else { d.roll = k.r0 + e * Math.PI * 2 * k.dir; turn = 0; }
    d.speed = Math.max(d.speed, D.speed * 1.1);
    d.yaw += turn * .6 * dt;
    d.fwd.set(-Math.sin(d.yaw) * Math.cos(d.pitch), Math.sin(d.pitch), -Math.cos(d.yaw) * Math.cos(d.pitch));
    d.vel.copy(d.fwd).multiplyScalar(d.speed); d.pos.addScaledVector(d.vel, dt);
    if (u >= 1) { d.pitch = k.type === 'loop' ? k.p0 : d.pitch; d.roll = 0; d.trick = null; addXP('d', 3); }
  } else if (backMode) {
    const tsp = back < .35 ? D.speed * (1 - back / .35) * .8 : -(back - .35) / .65 * (8 + 6 * D.size);
    const sink = back > .7 ? (back - .7) / .3 * 12 : 0;
    d.yaw += turn * 1.2 * dt;
    d.roll += (turn * .4 - d.roll) * Math.min(1, dt * 4);
    d.pitch += (0 - d.pitch) * Math.min(1, dt * 3);
    d.speed += (tsp - d.speed) * Math.min(1, dt * 2.2);
    d.hover += (Math.min(1, back * 1.6) - d.hover) * Math.min(1, dt * 3);
    d.fwd.set(-Math.sin(d.yaw) * Math.cos(d.pitch), Math.sin(d.pitch), -Math.cos(d.yaw) * Math.cos(d.pitch));
    d.vel.copy(d.fwd).multiplyScalar(d.speed); d.vel.y -= sink;
    d.pos.addScaledVector(d.vel, dt);
  } else steerFlight(dt, turn, pin, boost, slow);
  if (d.hover > .05) d.pos.y += Math.sin(T * 2.6) * .9 * d.hover * dt;
  addXP('d', dt * .4);
  /* Boden & Gebäude: über Dächer gleitet er hinweg, nur harte Stöße tun weh */
  const g = H(d.pos.x, d.pos.z);
  if (d.pos.y < Math.max(g, 0) + clear) {
    if (g > .5) {
      if (d.fwd.y * d.speed < -11) { hurtDragon(8); burst(d.pos.x, g + 1, d.pos.z, 14, 14, false); sfx.boom(.8, 300, .6); d.pitch = .35; }
      d.pos.y = g + clear; if (d.pitch < 0) d.pitch *= .3;
    } else { d.pos.y = clear; if (d.pitch < 0) d.pitch *= .5; if (Math.random() < .6) smoke.emit(d.pos.x + rnd(-3, 3), .5, d.pos.z + rnd(-3, 3), rnd(-4, 4), rnd(4, 9), rnd(-4, 4), .8, 2, 6, [.85, .92, 1], [.7, .85, 1], .7, { drag: 1 }); }
  }
  // Vorausschauen: steht ein Haus im Weg, hebt er sich rechtzeitig darüber
  const hx = -Math.sin(d.yaw), hz = -Math.cos(d.yaw);
  let ahead = 0;
  for (const k of [4, 9, 15]) { const b = houseAt(d.pos.x + hx * k * D.size, d.pos.z + hz * k * D.size); if (b) ahead = Math.max(ahead, (b.base != null ? b.base : g) + b.h + clear); }
  if (ahead > d.pos.y) { d.pos.y += Math.min(ahead - d.pos.y, dt * (14 + d.speed * .6)); if (d.pitch < .05) d.pitch += (0.05 - d.pitch) * Math.min(1, dt * 4); }
  const sb = houseAt(d.pos.x, d.pos.z), hard = bl0(d.pos);
  if (sb) {
    const top = (sb.base != null ? sb.base : g) + sb.h + clear;
    if (d.pos.y < top - 6 && d.speed > D.speed * 1.2) { hurtDragon(4); burst(d.pos.x, d.pos.y, d.pos.z, 8, 10, false); }
    if (d.pos.y < top) { d.pos.y += Math.min(top - d.pos.y, Math.max(dt * 30, (top - d.pos.y) * .5)); if (d.pitch < 0) d.pitch *= .3; }
  } else if (hard) { /* Wahrzeichen und Mauern bleiben hart */
    const b = hard; hurtDragon(10); d.pos.y = g + b.h + 2; d.pitch = .5; burst(d.pos.x, d.pos.y, d.pos.z, 10, 12, false);
  }
  /* Automatisch landen: sanft und langsam auf Boden oder Dach zusteuern */
  const sH = surfaceH(d.pos.x, d.pos.z), hgt = d.pos.y - sH;
  if (calm && sH > .8 && hgt < clear + 1.5 && d.speed < D.speed * .55) landT += dt * (pin < -.1 ? 1.6 : 1); else landT = Math.max(0, landT - dt * 2);
  if (landT > .6) { landT = 0; dismount(); return false; }
  /* Hals senken: im Tiefflug zielt das Feuer schräg nach unten auf Dächer und Ziele vor ihm */
  let want = 0;
  { const L2 = 24 * D.size, ax = d.pos.x + hx * L2, az = d.pos.z + hz * L2;
    const drop = d.pos.y - surfaceH(ax, az);
    if (drop < 90) want = clamp(Math.atan2(drop, L2) + d.pitch, 0, .8) * clamp((90 - drop) / 30, 0, 1); }
  d.aim += (want - d.aim) * Math.min(1, dt * 4);
  /* Feuer speien */
  if (firing) {
    d.g.updateMatrixWorld();
    mouthPos(mouth);
    // Sattel-Ansicht: Feuer kommt sichtbar vorn aus dem Maul vor der Kamera
    const fpv = S.cam === 'fp';
    const n = (coarse ? 11 : 14) + (fpv ? 5 : 0);
    const fp = d.pitch - d.aim;
    let fdx = -Math.sin(d.yaw) * Math.cos(fp), fdy = Math.sin(fp), fdz = -Math.cos(d.yaw) * Math.cos(fp);
    // Sattel-Ansicht: Strahl kommt vor dem Kopf aus dem Bild und fliegt Richtung Bildmitte, leicht nach unten
    if (fpv) { camera.localToWorld(mouth.set(0, Math.tan(camera.fov * Math.PI / 360) * 16 * .1, -16)); camera.getWorldDirection(fdir); fdx = fdir.x; fdy = fdir.y - .02 - d.aim * .4; fdz = fdir.z; const l = Math.hypot(fdx, fdy, fdz); fdx /= l; fdy /= l; fdz /= l; }
    for (let i = 0; i < n; i++) {
      const s = D.fireSpd * 1.5 + rnd(0, 25);
      const vx = fdx * s + d.vel.x + rnd(-8, 8), vy = fdy * s + d.vel.y + rnd(-8, 8), vz = fdz * s + d.vel.z + rnd(-8, 8), o = rnd(0, .04);
      fire.emit(mouth.x + vx * o, mouth.y + vy * o, mouth.z + vz * o, vx, vy, vz, rnd(.6, .95) * (fpv ? 1.1 : .75), (fpv ? 2.2 : 1.4) * D.size, rnd(13, 20) * D.size * (fpv ? 1.3 : 1), fpv ? F0b : F0, F1, 1, { drag: .45, rise: 6, dmg: i < 11 ? 1 : 0 });
    }
  }
  sfx.set(sfx.fireG, firing ? .5 : 0);
  /* Ziele vom Drachen aus entdecken */
  for (const t of targets) if (!t.revealed && !t.dead && Math.hypot(t.x - d.pos.x, t.z - d.pos.z) < 160) reveal(t, false, 'Aus der Luft entdeckt');
  if (tired) ui.hint.textContent = 'Dein Drache ist erschöpft! Lande, um Kraft zu sammeln.';
  return firing;
};
let fireLock = false, landT = 0;
const bl0 = p => { const l = boxes.get(Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL)); if (l) for (const b of l) if (!b.house && Math.abs(p.x - b.x) < b.hw + 1 && Math.abs(p.z - b.z) < b.hd + 1 && p.y < H(p.x, p.z) + b.h + 1) return b; return null; };
const houseAt = (x, z) => { const b = boxAt(x, z); return b && b.house ? b : null; };

const dragonAI = dt => {
  const d = dragon;
  if (d.state === 'landed') {
    d.pos.y = surfaceH(d.pos.x, d.pos.z);
    const lair = atLair(d.pos);
    S.dhp = Math.min(D.hp, S.dhp + dt * (lair ? 6 : 2));
    S.dst = Math.min(D.st, S.dst + dt * (lair ? 12 : 8));
    S.dfire = Math.min(D.fire, S.dfire + dt * 6);
    if (S.wounded > 0) S.wounded -= dt * (lair ? 2 : 1);
    d.speed = 0; d.vel.set(0, 0, 0);
    // Zu Fuß folgt der Drache seinem Reiter (nicht in die Stadt, nicht ins Wasser)
    d.walk = 0;
    if (mode === 'foot') {
      const dx = rider.pos.x - d.pos.x, dz = rider.pos.z - d.pos.z, dist = Math.hypot(dx, dz);
      if (dist > 14 && dist < 90 && cityD(rider.pos.x, rider.pos.z) < .15) {
        const want = Math.atan2(-dx, -dz); let w = want - d.yaw; w = Math.atan2(Math.sin(w), Math.cos(w));
        d.yaw += clamp(w, -1.5 * dt, 1.5 * dt);
        const sp = clamp((dist - 12) * .4, 2, 7) * d.size * (Math.abs(w) > 1 ? .4 : 1);
        const nx = d.pos.x - Math.sin(d.yaw) * sp * dt, nz = d.pos.z - Math.cos(d.yaw) * sp * dt;
        if (H(nx, nz) > 1 && !boxAt(nx, nz)) { d.pos.x = nx; d.pos.z = nz; d.pos.y = G(nx, nz); d.walk = sp / (4 * d.size); }
      }
    }
  } else if (d.state === 'coming') {
    const p = rider.pos, dx = p.x - d.pos.x, dz = p.z - d.pos.z, hd = Math.hypot(dx, dz);
    const want = Math.atan2(-dx, -dz); let w = want - d.yaw; w = Math.atan2(Math.sin(w), Math.cos(w));
    const alt = hd > 60 ? G(d.pos.x, d.pos.z) + 45 : G(p.x, p.z) + 3;
    const pin = clamp((alt - d.pos.y) * .05, -1, 1);
    steerFlight(dt, clamp(w * 2, -1, 1), pin, false);
    if (hd < 60) d.speed = Math.max(10, hd * .5);
    if (hd < 10 && d.pos.y < G(d.pos.x, d.pos.z) + 6) { d.state = 'landed'; d.pitch = d.roll = 0; log('Dein Drache ist gelandet. Steig auf mit E.'); if (cityD(d.pos.x, d.pos.z) > .15) S.alarm = clamp(S.alarm + 10, 0, 100); }
    if (Math.max(Math.abs(d.pos.x), Math.abs(d.pos.z)) > 1650) d.pos.set(p.x + 20, G(p.x, p.z) + 40, p.z + 20);
  } else if (d.state === 'menu') {
    const a = T * .05, cx = CITY.menuC[0], cz = CITY.menuC[1], R0 = 420;
    const tx = cx + Math.cos(a + .3) * R0, tz = cz + Math.sin(a + .3) * R0;
    let w = Math.atan2(-(tx - d.pos.x), -(tz - d.pos.z)) - d.yaw; w = Math.atan2(Math.sin(w), Math.cos(w));
    steerFlight(dt, clamp(w * 1.5, -.6, .6), clamp((70 - d.pos.y) * .03, -.4, .4), false);
  } else if (d.state === 'falling') {
    d.vel.y -= 40 * dt; d.vel.multiplyScalar(Math.exp(-.4 * dt)); d.pos.addScaledVector(d.vel, dt);
    d.pitch = Math.max(d.pitch - dt, -1.1); d.roll += dt * 3;
    if (Math.random() < .7) smoke.emit(d.pos.x, d.pos.y, d.pos.z, 0, 4, 0, 2, 6, 18, SM0, SM1, .6, { rise: 3, fin: .1 });
    crashT += dt;
    if (d.pos.y < Math.max(H(d.pos.x, d.pos.z), 0) + 1 || crashT > 6) {
      d.state = 'crashed'; burst(d.pos.x, d.pos.y + 2, d.pos.z, 70, 35, true); sfx.boom(1, 400, 2); shake = 1.2;
      setTimeout(() => {
        S.wounded = 90; S.dhp = D.hp * .25; S.dst = D.st * .5; S.alarm = clamp(S.alarm + 10, 0, 100); S.dayT += .08;
        wakeAtLair('Dein Drache wurde vom Himmel geholt. Mit letzter Kraft habt ihr euch in den Hort geschleppt. Er braucht Ruhe, bevor er wieder fliegen kann. Im Hort heilt er schneller, Drachenfutter vom Basar hilft sofort.', 'Abgestürzt');
      }, 1800);
    }
  }
};

const animateDragon = (dt, firing) => {
  const d = dragon, b = d.body;
  D = dStats(dL()); d.size = lerp(d.size, D.size, Math.min(1, dt * 2)); b.scale.setScalar(d.size);
  setDragonStage(dL());
  const flying = d.state !== 'landed' && d.state !== 'crashed';
  d.fold += ((flying ? 0 : 1) - d.fold) * Math.min(1, dt * 3);
  const gliding = d.pitch < -.25 && flying, climbing = d.pitch > .15;
  d.flap += dt * (gliding ? 2 : climbing ? 8.5 : 5.5 + (d.hover || 0) * 2.5);
  const modelPosed = poseModel(dt, 1 - d.fold, gliding, firing, d.state === 'landed' ? d.walk || 0 : 0, mode === 'fly' ? d.aim : 0);
  const amp = (gliding ? .1 : .6) * (1 - d.fold), f = Math.sin(d.flap);
  d.g.position.copy(d.pos);
  if (flying) d.g.position.y -= f * .3 * d.size; else d.g.position.y += 1.5 * d.size;
  d.g.rotation.set(d.pitch + (flying ? (d.hover || 0) * .3 : 0), d.yaw, d.roll);
  for (const w of d.wings) {
    w.sh.rotation.z = w.s * (f * amp + .1 - d.fold * .5); w.sh.rotation.y = -w.s * 1.15 * d.fold;
    w.el.rotation.z = w.s * (Math.sin(d.flap - .7) * amp * .8 - d.fold * 1.4);
  }
  d.tail.forEach((t, i) => { t.rotation.y = Math.sin(T * 2.2 - i * .6) * (flying ? .1 : .18); t.rotation.x = Math.sin(T * 1.7 - i * .5) * .05 + (flying ? 0 : .06); });
  d.head.rotation.x = flying ? -d.pitch * .3 + (firing ? -.12 : 0) : Math.sin(T * .7) * .08 - .1;
  d.head.rotation.y = flying ? 0 : Math.sin(T * .4) * .3;
  for (const l of d.legs) l.position.y = flying ? -.85 : -1.25;
  seated.visible = mode === 'fly' && S.cam === 'tp' || d.state === 'falling';
  if (d.seat && heroSeated) seated.position.copy(d.seat).multiplyScalar(d.size);
  else if (d.eye) seated.position.set(d.eye.x * d.size, d.eye.y * d.size - 1.05, d.eye.z * d.size); else seated.position.set(0, 1.12 * d.size, .2 * d.size);
  heroSeat(seated.visible);
  d.visible = d.state !== 'crashed';
  d.g.visible = d.state !== 'crashed';
  const gy = Math.max(H(d.pos.x, d.pos.z), 0);
  dragonShadow.position.set(d.pos.x, gy + .4, d.pos.z); dragonShadow.rotation.z = d.yaw; dragonShadow.scale.set(1.6 * d.size, 2.2 * d.size, 1);
  dragonShadow.material.opacity = clamp(.4 - (d.pos.y - gy) / 160, 0, .4) * (sunDir.y > 0 ? 1 : .3);
};

const coneGeo = new R.CircleGeometry(1, 20, Math.PI / 2 - 1.16, 2.32).rotateX(-Math.PI / 2);
const coneMat = new R.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: .22, depthWrite: false, side: R.DoubleSide });
const updateNPCs = dt => {
  const p = rider.pos, foot = mode === 'foot';
  for (const n of npcs) {
    let sp = n.speed, tx = n.tx, tz = n.tz;
    if (n.state === 'chase' && foot) { tx = p.x; tz = p.z; sp = 8.6 + S.era * .3; }
    else if (n.state === 'chase') n.state = 'patrol';
    if (n.state === 'flee') { n.t -= dt; const a = Math.atan2(n.x - dragon.pos.x, n.z - dragon.pos.z); tx = n.x + Math.sin(a) * 10; tz = n.z + Math.cos(a) * 10; sp = 7; if (n.t <= 0) n.state = 'patrol'; }
    // Löschtrupp: hinrennen, dann stehen bleiben und schütten
    if (n.state === 'douse') {
      while (n.wp && n.wp.length && Math.hypot(n.wp[0][0] - n.x, n.wp[0][1] - n.z) < 1.2) n.wp.shift();
      const q = n.wp && n.wp.length ? n.wp[0] : [n.dx, n.dz]; tx = q[0]; tz = q[1]; sp = 6.5;
      if (Math.hypot(n.dx - n.x, n.dz - n.z) < 1.2) { n.atFire = true; sp = 0; }
    }
    // Posten an einer Schutzanlage: stehen und sich umschauen; nach einer Jagd zurück zum Posten
    if (n.post && n.state === 'patrol') { tx = n.post.x; tz = n.post.z; sp = 3; if (Math.hypot(tx - n.x, tz - n.z) < 1) n.state = 'post'; }
    if (n.state === 'post') { tx = n.x; tz = n.z; sp = 0; n.yaw = n.post.yaw + Math.sin(T * .45 + n.post.ph) * 1.3; }
    const dx = tx - n.x, dz = tz - n.z, d = Math.hypot(dx, dz);
    if (n.state === 'douse' && n.atFire) { const ny = n.yaw; n.g.position.set(n.x, G(n.x, n.z), n.z); n.g.rotation.y = ny; if (n.bucket) n.bucket.rotation.x = -.6 + Math.sin(T * 9) * .5; n.g.visible = true; continue; }
    if (n.state === 'patrol' && !n.post && d < 1) {
      const nb = nbrs(n.next).filter(q => q[0] !== n.node[0] || q[1] !== n.node[1]);
      n.node = n.next; n.next = nb.length ? pick(nb) : n.node; n.tx = n.next[0] * ROAD + rnd(-2, 2); n.tz = n.next[1] * ROAD + rnd(-2, 2);
      if (Math.random() < .2) n.wait = rnd(1, 4);
      continue;
    }
    if (n.wait > 0 && n.state === 'patrol') { n.wait -= dt; sp = 0; }
    if (d > .01 && sp > 0) {
      n.x += dx / d * sp * dt; n.z += dz / d * sp * dt;
      let w = Math.atan2(-dx, -dz) - n.yaw; w = Math.atan2(Math.sin(w), Math.cos(w)); n.yaw += w * Math.min(1, dt * 6);
      if (n.state !== 'patrol') { tmp2.set(n.x, 0, n.z); collide(tmp2, .4); n.x = tmp2.x; n.z = tmp2.z; }
      n.walk += dt * sp * 2;
    }
    if (n.state === 'chase' && foot && Math.hypot(p.x - n.x, p.z - n.z) < 1.4) { captured(); return; }
    const near = Math.abs(n.x - camera.position.x) + Math.abs(n.z - camera.position.z) < 700;
    n.g.visible = near;
    if (near) { n.g.position.set(n.x, G(n.x, n.z) + Math.abs(Math.sin(n.walk)) * .08 * (sp > 0 ? 1 : 0), n.z); n.g.rotation.y = n.yaw; }
    /* Sichtkegel der Wachen: zeigt, wo sie dich sehen */
    if (n.kind === 'guard') {
      const show = foot && n.state !== 'flee' && Math.abs(n.x - p.x) + Math.abs(n.z - p.z) < 110;
      if (show && !n.cone) { n.cone = new R.Mesh(coneGeo, coneMat.clone()); n.cone.renderOrder = 2; scene.add(n.cone); }
      if (n.cone) {
        n.cone.visible = show;
        if (show) { const rng = (26 + S.alarm * .15) * (sunDir.y < -.05 ? .6 : 1); n.cone.position.set(n.x, G(n.x, n.z) + .25, n.z); n.cone.rotation.y = n.yaw; n.cone.scale.setScalar(rng);
          n.cone.material.color.setHex(n.state === 'chase' ? 0xff3020 : S.susp > 60 ? 0xffa020 : 0xfff0a0); }
      }
    }
  }
};

/* ---------- Häuser in Brand stecken ---------- */
const tmpC = new R.Color(), burning = [], hM = new R.Matrix4(), hP = new R.Vector3(), hQ = new R.Quaternion(), hS = new R.Vector3(), CHAR = new R.Color(0x2b2420);
const heatHouse = h => {
  h.heat = Math.max(0, h.heat - (T - (h.hT || 0)) * 4) + 1; h.hT = T;
  if (h.burn > 0) h.fire = Math.min(2.5, (h.fire || 0) + .03);   // weiter draufhalten: der Brand wird heftiger
  if (h.heat > 14) igniteHouse(h);
};
const SOOT = new R.Color(0x5a4a40), charred = [], scorched = [];
const keepOrig = h => {
  if (h.orig) return;
  const c = new R.Color(); cityWalls.getColorAt(h.i, c);
  const mw = new R.Matrix4(), mr = new R.Matrix4(); cityWalls.getMatrixAt(h.i, mw); cityRoofs.getMatrixAt(h.i, mr);
  h.orig = { c, mw, mr };
};
/* Mauern, Türme, Hort usw.: brennen eine Weile und rußen, gehen aber nicht kaputt */
const scorchBox = (b, pt) => {
  b.heat = Math.max(0, (b.heat || 0) - (T - (b.hT || 0)) * 4) + 1; b.hT = T;
  if (b.heat > 10 && !(b.sc > 0) && scorched.length < 12) { b.sc = 9; b.px = pt.x; b.pz = pt.z; b.py = pt.y; scorched.push(b); }
};
/* Trümmerhaufen: Schutt-Brocken und verkohlte Balken (Pool, wird pro Haus belegt) */
const RUB_N = coarse ? 360 : 600, BEAM_N = coarse ? 180 : 300;
const rubMesh = new R.InstancedMesh(new R.IcosahedronGeometry(1, 0), new R.MeshStandardMaterial({ color: 0x15100d, roughness: 1, flatShading: true, envMapIntensity: .1 }), RUB_N);
const beamMesh = new R.InstancedMesh(new R.BoxGeometry(1, 1, 1), new R.MeshStandardMaterial({ color: 0x1c1512, roughness: .95 }), BEAM_N);
for (const m of [rubMesh, beamMesh]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; hM.makeScale(0, 0, 0); for (let i = 0; i < m.count; i++) { m.setMatrixAt(i, hM); } scene.add(m); }
const rubFree = [...Array(RUB_N).keys()], beamFree = [...Array(BEAM_N).keys()], rubE = new R.Euler();
const placeRubble = h => {
  if (h.rub || rubFree.length < 5 || beamFree.length < 3) return;
  let sd = h.i * 9301 + 49297; const rn = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280);
  const y0 = h.b + h.h * .06; h.rub = { r: [], b: [] };
  for (let k = 0; k < 5; k++) {
    const j = rubFree.pop(); h.rub.r.push(j);
    hP.set(h.x + (rn() - .5) * h.w * .6, y0, h.z + (rn() - .5) * h.d * .6);
    hQ.setFromEuler(rubE.set(rn() * 3, rn() * 3, rn() * 3)); hS.set(h.w * (.28 + rn() * .2), h.h * (.12 + rn() * .1) + 1.2, h.d * (.28 + rn() * .2));
    hM.compose(hP, hQ, hS); rubMesh.setMatrixAt(j, hM);
  }
  for (let k = 0; k < 3; k++) {
    const j = beamFree.pop(); h.rub.b.push(j);
    hP.set(h.x + (rn() - .5) * h.w * .5, y0 + h.h * .12, h.z + (rn() - .5) * h.d * .5);
    hQ.setFromEuler(rubE.set((rn() - .5) * 1.1, rn() * 3.1, (rn() - .5) * .9)); hS.set(.55, .55, Math.max(h.w, h.d) * (.6 + rn() * .3));
    hM.compose(hP, hQ, hS); beamMesh.setMatrixAt(j, hM);
  }
  rubMesh.instanceMatrix.needsUpdate = beamMesh.instanceMatrix.needsUpdate = true;
};
const clearRubble = h => {
  if (!h.rub) return; hM.makeScale(0, 0, 0);
  for (const j of h.rub.r) { rubMesh.setMatrixAt(j, hM); rubFree.push(j); }
  for (const j of h.rub.b) { beamMesh.setMatrixAt(j, hM); beamFree.push(j); }
  h.rub = null; rubMesh.instanceMatrix.needsUpdate = beamMesh.instanceMatrix.needsUpdate = true;
};
const restoreHouse = h => {
  if (!h.orig) return; clearRubble(h);
  cityWalls.setMatrixAt(h.i, h.orig.mw); cityRoofs.setMatrixAt(h.i, h.orig.mr); cityWalls.setColorAt(h.i, h.orig.c);
  h.dead = false; h.burn = 0; h.heat = 0; h.fire = 0; h.ruin = 0; h.roofDown = false; h.box.h = h.h; h.sooty = false;
  cityWalls.instanceMatrix.needsUpdate = cityRoofs.instanceMatrix.needsUpdate = true; cityWalls.instanceColor.needsUpdate = true;
  const k = S.burnt.indexOf(h.i); if (k >= 0) S.burnt.splice(k, 1);
};
const igniteHouse = (h, quiet) => {
  if (h.burn > 0 || h.dead || burning.length >= 40) return;
  h.burn = .001; h.fire = quiet ? .35 : .6; h.ruin = h.ruin || 0; burning.push(h);
  keepOrig(h); if (!h.sooty) { h.sooty = true; tmpC.copy(h.orig.c).lerp(SOOT, .55); cityWalls.setColorAt(h.i, tmpC); cityWalls.instanceColor.needsUpdate = true; }
  if (quiet) return;
  addXP('d', 1.5); S.alarm = clamp(S.alarm + .5, 0, 100);
  if (!S.fireLog) { S.fireLog = true; log('Die Häuser brennen! In der Stadt bricht Panik aus.'); }
};
const charHouse = (h, silent) => {
  keepOrig(h);
  // Schutt und Asche: nur ein niedriger, verkohlter Trümmerhaufen bleibt
  h.dead = true; h.rb = rnd(320, 520); h.ash = 40; if (!charred.includes(h)) charred.push(h); h.burn = 0; h.heat = 0; h.fire = 0; h.ruin = 0; h.box.h = h.h * .2;
  h.orig.mw.decompose(hP, hQ, hS); hS.y = h.h * .07 + 1.5; hS.x *= .96; hS.z *= .96; placeRubble(h); hM.compose(hP, hQ, hS); cityWalls.setMatrixAt(h.i, hM);
  hM.makeScale(0, 0, 0); cityRoofs.setMatrixAt(h.i, hM);
  cityWalls.setColorAt(h.i, CHAR);
  cityWalls.instanceMatrix.needsUpdate = cityRoofs.instanceMatrix.needsUpdate = true; cityWalls.instanceColor.needsUpdate = true;
  if (!silent && !S.burnt.includes(h.i)) S.burnt.push(h.i);
};
const applyHouses = () => {
  burning.length = 0; charred.length = 0;
  for (const h of houses) if (h.orig && (h.dead || h.burn || h.sooty)) {
    h.sooty = false;
    cityWalls.setMatrixAt(h.i, h.orig.mw); cityRoofs.setMatrixAt(h.i, h.orig.mr); cityWalls.setColorAt(h.i, h.orig.c);
    h.dead = false; h.burn = 0; h.heat = 0; h.box.h = h.h;
  }
  for (const h of houses) h.burn = 0;
  cityWalls.instanceMatrix.needsUpdate = cityRoofs.instanceMatrix.needsUpdate = true; cityWalls.instanceColor.needsUpdate = true;
  for (const i of S.burnt || []) if (houses[i]) charHouse(houses[i], true);
};
const updateHouses = dt => {
  for (let i = burning.length - 1; i >= 0; i--) {
    const h = burning[i]; h.burn += dt;
    /* Brand: wächst von selbst, Löscher drücken ihn herunter; je heftiger, desto weniger hilft Wasser */
    const nd = h.dousers || 0, f0 = h.fire;
    h.fire += dt * (.035 - nd * .06 * Math.max(.15, 1 - f0 * .55));
    h.ruin += dt * Math.max(0, h.fire) / 28;          // Bausubstanz brennt weg
    const top = h.b + h.h * (1 - Math.min(.6, h.ruin * .6)), k = clamp(h.fire, 0, 1.6) * Math.min(1, h.burn / 1.2);
    for (let e = k * (coarse ? 1.2 : 1.8); e > 0; e--) if (Math.random() < Math.min(1, e)) fire.emit(h.x + rnd(-h.w, h.w) * .45, top + rnd(-3, 2), h.z + rnd(-h.d, h.d) * .45, rnd(-1, 1), rnd(5, 10), rnd(-1, 1), rnd(.6, 1.1), 3, rnd(7, 11) * (.7 + k * .4), F0, F1, .9, { rise: 6 });
    if (Math.random() < .35 * k) smoke.emit(h.x, top + 4, h.z, rnd(-1, 1), rnd(6, 10), rnd(-1, 1), 3, 6, 24 + k * 10, SM0, SM1, .5, { rise: 2, fin: .1 });
    if (nd && Math.random() < dt * 3) smoke.emit(h.x + rnd(-3, 3), top, h.z + rnd(-3, 3), 0, rnd(4, 7), 0, 1.6, 3, 10, [.85, .87, .9], [.95, .95, .97], .45, { rise: 2, fin: .1 });
    // Dach sackt ein, Wände werden schwarz
    if (h.ruin > .35 && !h.roofDown) { h.roofDown = true; h.orig.mr.decompose(hP, hQ, hS); hP.y -= h.h * .25; hS.multiplyScalar(.75); hM.compose(hP, hQ, hS); cityRoofs.setMatrixAt(h.i, hM); cityRoofs.instanceMatrix.needsUpdate = true; tmpC.copy(h.orig.c).lerp(CHAR, .8); cityWalls.setColorAt(h.i, tmpC); cityWalls.instanceColor.needsUpdate = true; }
    if (h.burn > 3 && Math.random() < dt * .22 * clamp(h.fire, .2, 1.5)) {
      const a = Math.random() * 6.283, n = houseAt(h.x + Math.cos(a) * 15, h.z + Math.sin(a) * 15);
      if (n && n.house !== h) igniteHouse(n.house, true);
    }
    // gelöscht: verrußt, aber es steht noch
    if (h.fire <= 0) {
      burning.splice(i, 1); h.burn = 0; h.heat = 0; h.fire = 0; h.rb = rnd(60, 120); charred.push(h);
      if (h.roofDown) { h.roofDown = false; cityRoofs.setMatrixAt(h.i, h.orig.mr); cityRoofs.instanceMatrix.needsUpdate = true; }
      for (let k2 = 0; k2 < 10; k2++) smoke.emit(h.x + rnd(-3, 3), top, h.z + rnd(-3, 3), rnd(-1, 1), rnd(5, 9), rnd(-1, 1), 2, 4, 14, [.85, .87, .9], [.95, .95, .97], .6, { rise: 2, fin: .1 });
      continue;
    }
    // zu lange gebrannt: Einsturz zu Schutt und Asche
    if (h.ruin >= 1) {
      burning.splice(i, 1); h.roofDown = false; charHouse(h);
      burst(h.x, h.b + h.h * .3, h.z, 30, 12, false); sfx.boom(.5, 300, .9);
      for (let k2 = 0; k2 < 14; k2++) smoke.emit(h.x + rnd(-h.w, h.w) * .5, h.b + 2, h.z + rnd(-h.d, h.d) * .5, rnd(-4, 4), rnd(3, 8), rnd(-4, 4), 2.5, 6, 20, [.35, .32, .3], [.6, .58, .55], .7, { drag: 1, rise: 1 });
    }
  }
  // Glut und Rauch über den Trümmern
  for (const h of charred) if (h.ash > 0) { h.ash -= dt; if (Math.random() < .5 * dt * 6) smoke.emit(h.x + rnd(-3, 3), h.b + h.h * .2 + 1, h.z + rnd(-3, 3), 0, rnd(3, 6), 0, 3, 4, 14, SM0, SM1, .35, { rise: 1.5, fin: .1 }); if (Math.random() < dt * 3) fire.emit(h.x + rnd(-h.w, h.w) * .4, h.b + h.h * .2 + .5, h.z + rnd(-h.d, h.d) * .4, 0, rnd(1, 3), 0, .5, 1.2, 2.5, F0, F1, .8); }
  updateDousers(dt);
  // Wiederaufbau: verkohlte und verrußte Häuser werden nach und nach wieder hergerichtet
  for (let i = charred.length - 1; i >= 0; i--) {
    const h = charred[i]; if (h.burn > 0) continue;
    h.rb -= dt; if (h.rb <= 0) { charred.splice(i, 1); restoreHouse(h); }
  }
  for (let i = scorched.length - 1; i >= 0; i--) {
    const b = scorched[i]; b.sc -= dt;
    const k = Math.min(1, b.sc / 3);
    if (Math.random() < .7 * k) fire.emit(b.px + rnd(-3, 3), b.py + rnd(-1, 2), b.pz + rnd(-3, 3), rnd(-1, 1), rnd(4, 8), rnd(-1, 1), rnd(.5, .9), 2.5, 7, F0, F1, .9, { rise: 5 });
    if (Math.random() < .25 * k) smoke.emit(b.px, b.py + 3, b.pz, rnd(-1, 1), rnd(5, 9), rnd(-1, 1), 2, 5, 18, SM0, SM1, .45, { rise: 2, fin: .1 });
    if (b.sc <= 0) { scorched.splice(i, 1); b.heat = 0; }
  }
};
/* ---------- Löschtrupps: Leute rennen mit Eimern zu brennenden Häusern und schütten Wasser ---------- */
const splash = new PS(coarse ? 360 : 600, false), WA0 = [.75, .88, 1], WA1 = [.55, .7, .9];
const bucketGeo = new R.CylinderGeometry(.22, .17, .35, 8), bucketMat = mat(0x7a5a38);
const updateDousers = dt => {
  const dp = dragon.pos, dragonNear = h => mode === 'fly' && Math.hypot(dp.x - h.x, dp.z - h.z) < 45 && dp.y - h.b < 60;
  for (const h of houses) h.dousers = 0;
  for (const n of npcs) {
    if (n.kind !== 'civ') continue;
    if (n.state === 'douse') {
      const h = n.dh;
      if (!h || !(h.burn > 0) || h.dead || dragonNear(h)) { n.state = dragonNear(h || n) ? 'flee' : 'patrol'; n.t = 4; n.dh = null; n.wp = null; n.cool = 6; n.next = n.node = [Math.round(n.x / ROAD), Math.round(n.z / ROAD)]; n.tx = n.next[0] * ROAD; n.tz = n.next[1] * ROAD; if (n.bucket) n.bucket.visible = false; continue; }
      if (n.atFire) {
        h.dousers++;
        n.yaw = Math.atan2(-(h.x - n.x), -(h.z - n.z));
        if (Math.random() < dt * 9) {  // Wasserschwall im Bogen aufs Haus
          const sy = G(n.x, n.z) + 1.5, ty = h.b + h.h * .8, dx = h.x - n.x, dz = h.z - n.z, t = .75;
          splash.emit(n.x, sy, n.z, dx / t + rnd(-1.5, 1.5), (ty - sy) / t + 14 * t * .5 + rnd(-1, 1), dz / t + rnd(-1.5, 1.5), t, 1, 3.4, WA0, WA1, .9, { rise: -14 });
        }
      }
    } else if (n.state === 'patrol' && !(n.cool > 0)) {
      // freie Leute in der Nähe eines Brandes helfen mit (höchstens 3 je Haus)
      for (const h of burning) {
        if (Math.abs(h.x - n.x) + Math.abs(h.z - n.z) > 200 || (h.crew || 0) >= 3 || dragonNear(h)) continue;
        h.crew = (h.crew || 0) + 1; n.state = 'douse'; n.dh = h; n.atFire = false;
        // Standplatz auf der nächsten Straße vor dem Haus, Weg über die Kreuzungen (nicht durch Häuser)
        const gx = Math.round(h.x / ROAD) * ROAD, gz = Math.round(h.z / ROAD) * ROAD, nx = Math.round(n.x / ROAD) * ROAD, nz = Math.round(n.z / ROAD) * ROAD, j = rnd(-5, 5);
        const vert = Math.abs(h.x - gx) < Math.abs(h.z - gz);
        if (vert) { n.dx = gx + Math.sign(h.x - gx || 1) * 2.5; n.dz = h.z + j; n.wp = [[nx, nz], [gx, nz], [gx, n.dz]]; }
        else { n.dz = gz + Math.sign(h.z - gz || 1) * 2.5; n.dx = h.x + j; n.wp = [[nx, nz], [nx, gz], [n.dx, gz]]; }
        if (Math.abs(n.x - nx) > 1 && Math.abs(n.z - nz) > 1) n.wp.shift();
        if (!n.bucket) { n.bucket = new R.Mesh(bucketGeo, bucketMat); n.bucket.position.set(.38, .95, -.1); n.g.add(n.bucket); }
        n.bucket.visible = true; break;
      }
    } else if (n.cool > 0) n.cool -= dt;
  }
  for (const h of burning) h.crew = 0;
  for (const n of npcs) if (n.state === 'douse' && n.dh) n.dh.crew = (n.dh.crew || 0) + 1;
  splash.update(dt);
};
/* ---------- Die Stadt wehrt sich: Netze, Harpunen, Ballons ---------- */
const netGeo = new R.IcosahedronGeometry(1, 1), netMat = new R.MeshBasicMaterial({ color: 0xd8c8a0, wireframe: true });
const netWrap = new R.Mesh(new R.IcosahedronGeometry(1, 2), new R.MeshBasicMaterial({ color: 0x3a2a18, wireframe: true, transparent: true, opacity: .8 }));
netWrap.visible = false; netWrap.layers.set(1); scene.add(netWrap);
const netDragon = () => {
  const d = dragon; d.net = 4.5; d.netHits = (d.netHits || 0) + 1; d.netHitT = 14;
  shake = Math.max(shake, .6); sfx.tone(300, 120, .5, 'sawtooth', .1);
  if (d.netHits >= 3) { d.netHits = 0; toast('Die Netze reißen deinen Drachen zu Boden!', 3); log('Zu viele Netze: Dein Drache stürzt ab. Sabotiere die Drachennetze vorher zu Fuß.'); crash(); return; }
  toast(`Im Netz! (${d.netHits}/3) – Raus aus der Stadt!`, 2);
};
const balloons = [], balloonMat = mat(0x4a2f66, { emissive: 0x14081e }), stripeMat = mat(0xc8191a);
const spawnBalloon = () => {
  const alive = targets.filter(t => !t.dead); if (!alive.length) return;
  const t = pick(alive), g = new R.Group();
  part(g, geo.sph, balloonMat, 0, 9, 0, 5, 6.5, 5); part(g, geo.sph, stripeMat, 0, 9, 0, 5.1, 1.2, 5.1);
  part(g, geo.boxB, M.wood, 0, 0, 0, 2.2, 1.6, 2.2); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) part(g, geo.cyl8, M.dark, x, 1.6, z, .06, 3.4, .06);
  L1(g); scene.add(g);
  const b = { g, x: t.x + rnd(-30, 30), z: t.z + rnd(-30, 30), y: t.base + 8, top: t.base + rnd(70, 105), hp: 30 * CITY.hpMul, cd: rnd(2, 4), dead: false, fall: 0, ph: rnd(0, 6) };
  g.position.set(b.x, b.y, b.z); balloons.push(b);
  log('Ballons steigen über der Stadt auf: Sie schießen Netze!');
};
const popBalloon = b => { b.dead = true; burst(b.x, b.y + 9, b.z, 40, 18, true); sfx.boom(.6, 900, .5); S.gold += 8; addXP('d', 15); toast('Ballon abgeschossen', 1.5); };
const updateDefense = (dt, flying) => {
  const d = dragon, dp = d.pos;
  if (d.netHitT > 0) { d.netHitT -= dt; if (d.netHitT <= 0) d.netHits = 0; }
  netWrap.visible = mode === 'fly' && d.net > 0;
  if (netWrap.visible) { netWrap.position.copy(dp); netWrap.position.y += 2 * D.size; netWrap.scale.setScalar(5 * D.size); netWrap.rotation.y += dt; }
  // Harpunen-Ballisten am Boden
  for (const w of wards) {
    if (w.dead || w.t.dead || w.kind !== 'harpune' || !flying || stunT > 0) continue;
    const gy = G(w.x, w.z) + 4, dd = Math.hypot(dp.x - w.x, dp.y - gy, dp.z - w.z);
    if (dd < HARPOON.range) { w.cd -= dt; if (w.cd <= 0) { fireGun({ x: w.x, y: gy, z: w.z, t: w.t }, HARPOON); w.cd = HARPOON.cd * rnd(.8, 1.2); } }
  }
  // Ballons bei hohem Alarm
  const want = flying && S.alarm > 50 ? 2 + (S.era >= 2 ? 1 : 0) + (S.alarm > 80 ? 1 : 0) : 0;
  if (balloons.filter(b => !b.dead).length < want && Math.random() < dt * .25) spawnBalloon();
  for (let i = balloons.length - 1; i >= 0; i--) {
    const b = balloons[i];
    if (b.dead) { b.fall += dt; b.y -= dt * (6 + b.fall * 14); b.g.rotation.z += dt; if (Math.random() < .5) fire.emit(b.x, b.y + 9, b.z, rnd(-2, 2), rnd(2, 6), rnd(-2, 2), .8, 3, 8, F0, F1, .9);
      if (b.y < G(b.x, b.z) - 5) { scene.remove(b.g); balloons.splice(i, 1); } else b.g.position.set(b.x, b.y, b.z); continue; }
    if (!want && S.alarm < 25) { b.top += dt * 20; if (b.y > 400) { scene.remove(b.g); balloons.splice(i, 1); continue; } }
    b.y += (b.top - b.y) * Math.min(1, dt * .3); b.x += Math.sin(T * .1 + b.ph) * dt * 3; b.z += Math.cos(T * .13 + b.ph) * dt * 3;
    b.g.position.set(b.x, b.y + Math.sin(T * .8 + b.ph) * .8, b.z);
    if (flying && stunT <= 0 && Math.hypot(dp.x - b.x, dp.y - b.y, dp.z - b.z) < NET.range) { b.cd -= dt; if (b.cd <= 0) { fireGun({ x: b.x, y: b.y, z: b.z, t: null }, NET); b.cd = rnd(2.8, 4.2); } }
  }
};
const updateCombat = (dt, firing) => {
  const dp = dragon.pos, flyingAtCity = mode === 'fly';
  stunT -= dt;
  /* Feuer trifft */
  for (const pt of fire.a) {
    if (pt.l <= 0 || !pt.dmg) continue;
    for (const t of targets) {
      if (t.dead) continue;
      const dx = pt.x - t.x, dz = pt.z - t.z;
      if (dx * dx + dz * dz < t.d.r * t.d.r && pt.y > t.base - 3 && pt.y < t.base + t.d.h + 4) { damageTarget(t, D.fireDmg); pt.dmg = 0; pt.l = Math.min(pt.l, .15); break; }
      for (const g of t.guns) if (!g.dead && (pt.x - g.x) ** 2 + (pt.y - g.y) ** 2 + (pt.z - g.z) ** 2 < 12) { g.hp -= D.fireDmg * 2; pt.dmg = 0; if (g.hp <= 0) killGun(g); break; }
      if (!pt.dmg) break;
    }
    if (!pt.dmg) continue;
    for (const s of ships) if (!s.dead && (pt.x - s.x) ** 2 + (pt.z - s.z) ** 2 < 90 && pt.y < 22) { damageShip(s, D.fireDmg); pt.dmg = 0; break; }
    for (const bl of balloons) if (!bl.dead && (pt.x - bl.x) ** 2 + (pt.y - bl.y - 6) ** 2 + (pt.z - bl.z) ** 2 < 64) { bl.hp -= D.fireDmg; pt.dmg = 0; if (bl.hp <= 0) popBalloon(bl); break; }
    if (pt.dmg) {
      const hb = boxAt(pt.x, pt.z);
      if (hb && hb.holy) { if (pt.y < G(pt.x, pt.z) + hb.h + 6) { pt.dmg = 0; pt.l = Math.min(pt.l, .15); continue; } }   // geschützte Gebäude bleiben unversehrt
      else if (hb && hb.house) { if (!hb.house.dead && pt.y < hb.house.b + hb.h + 4) { heatHouse(hb.house); pt.dmg = 0; pt.l = Math.min(pt.l, .25); continue; } }
      else if (hb && pt.y < G(pt.x, pt.z) + hb.h + 3) { scorchBox(hb, pt); pt.dmg = 0; pt.l = Math.min(pt.l, .25); continue; }
    }
    if (!pt.dmg || Math.random() > .1) continue;
    for (const n of npcs) if (n.state !== 'flee' && Math.abs(pt.x - n.x) < 8 && Math.abs(pt.z - n.z) < 8) { n.state = 'flee'; n.t = 5; }
  }
  updateHouses(dt);
  /* Geschütze */
  const E = ERA_GUN[S.era];
  for (const t of targets) {
    if (t.dead) {
      if (t.sink < 1) { t.sink += dt / 3; t.g.position.y = -t.sink * t.d.h * .45; if (Math.random() < .5) smoke.emit(t.x + rnd(-t.d.r, t.d.r) * .5, t.base + rnd(0, 10), t.z + rnd(-t.d.r, t.d.r) * .5, 0, rnd(6, 12), 0, 3, 8, 26, SM0, SM1, .6, { rise: 2, fin: .1 }); }
      else if (Math.random() < .06) smoke.emit(t.x + rnd(-4, 4), t.base + 2, t.z + rnd(-4, 4), 0, 6, 0, 4, 6, 22, SM0, SM1, .35, { rise: 1, fin: .2 });
      if (CITY.chain && t.id.startsWith('chain') && targets.filter(x => x.id.startsWith('chain')).every(x => x.dead) && chain.position.y > -6) chain.position.y -= dt;
      continue;
    }
    if (t.burn > 0) {
      t.burn -= dt;
      if (Math.random() < .7) fire.emit(t.x + rnd(-t.d.r, t.d.r) * .5, t.base + rnd(2, t.d.h), t.z + rnd(-t.d.r, t.d.r) * .5, 0, rnd(4, 9), 0, rnd(.5, 1), 3, 8, F0, F1, .9, { rise: 6 });
      if (Math.random() < .4) smoke.emit(t.x, t.base + t.d.h, t.z, rnd(-1, 1), rnd(6, 10), rnd(-1, 1), 3, 6, 22, SM0, SM1, .5, { rise: 2, fin: .1 });
    }
    for (const g of t.guns) {
      if (g.dead) continue;
      const dx = dp.x - g.x, dy = dp.y - g.y, dz = dp.z - g.z, d = Math.hypot(dx, dy, dz);
      if (flyingAtCity && d < E.range * 1.3) { const a = g.m.userData.aim; g.m.rotation.y = Math.atan2(-dx, -dz); a.rotation.x = Math.atan2(dy, Math.hypot(dx, dz)); }
      if (flyingAtCity && d < E.range && stunT <= 0) { g.cd -= dt; if (g.cd <= 0) { fireGun(g); g.cd = E.cd * rnd(.8, 1.3) * (1.2 - S.alarm / 250); } }
    }
  }
  updateDefense(dt, flyingAtCity);
  /* Geschosse */
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i], E2 = s.E; s.life -= dt;
    s.v.y -= E2.grav * dt; s.m.position.addScaledVector(s.v, dt); s.m.lookAt(tmp.copy(s.m.position).add(s.v));
    const q = s.m.position;
    if (E2.kind === 'ball') { if (Math.random() < .6) smoke.emit(q.x, q.y, q.z, 0, 1, 0, .8, 1, 3, SM0, SM1, .5); }
    else if (Math.random() < .7) fire.emit(q.x, q.y, q.z, 0, 0, 0, .3, E2.kind === 'flak' ? 1.5 : 1, .3, K0, K1, .8);
    let kill = q.y < H(q.x, q.z) || q.y < -1;
    const hd = q.distanceTo(dp);
    if (mode === 'fly') {
      if (E2.kind === 'flak') { if (s.life <= 0 || hd < 5) { if (hd < 12) hurtDragon(E2.dmg * (1 - hd / 14)); for (let k = 0; k < 14; k++) smoke.emit(q.x, q.y, q.z, rnd(-8, 8), rnd(-8, 8), rnd(-8, 8), 1.4, 3, 9, [.15, .15, .15], [.4, .4, .4], .8, { drag: 2 }); fire.emit(q.x, q.y, q.z, 0, 0, 0, .25, 12, 4, K0, K1, 1); sfx.boom(.4, 1200, .4); kill = true; } }
      else if (E2.kind === 'net') { if (hd < 4 * D.size + 3) { netDragon(); kill = true; } }
      else if (hd < 2.6 * D.size + 1.5) { hurtDragon(E2.dmg * (s.mul || 1)); kill = true; }
    }
    if (s.life <= 0) kill = true;
    if (kill) { scene.remove(s.m); shots.splice(i, 1); }
  }
  /* Feuerbälle */
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i]; b.life -= dt; b.v.y -= 10 * dt; b.m.position.addScaledVector(b.v, dt);
    if (!b.m.isMesh) b.m.quaternion.setFromUnitVectors(UPV, tmp.copy(b.v).normalize());
    const q = b.m.position;
    for (let k = 0; k < 3; k++) fire.emit(q.x, q.y, q.z, rnd(-3, 3), rnd(-3, 3), rnd(-3, 3), .5, 4, 1, F0, F1, 1);
    let hit = q.y < G(q.x, q.z) + 1 || b.life <= 0;
    for (const t of targets) if (!t.dead && Math.hypot(q.x - t.x, q.z - t.z) < t.d.r && q.y < t.base + t.d.h + 2) hit = true;
    for (const s of ships) if (!s.dead && Math.hypot(q.x - s.x, q.z - s.z) < 9 && q.y < 20) hit = true;
    if (hit) { explode(q, 22, 45 + dL() * 4); scene.remove(b.m); balls.splice(i, 1); }
  }
  /* Schiffe */
  for (const s of ships) {
    if (s.dead) {
      s.dead += dt; s.g.position.y = -s.dead * 2; s.g.rotation.z = s.dead * .15;
      if (s.dead < 4 && Math.random() < .4) smoke.emit(s.x, 3, s.z, 0, 6, 0, 3, 6, 20, SM0, SM1, .5, { rise: 2, fin: .1 });
      if (s.dead > 60) { s.dead = 0; s.hp = 40; s.s = -1400; buildShip(s, S.era); }
      continue;
    }
    s.s += s.spd * dt; if (s.s > 1400) s.s = -1400;
    const [x, z] = s.lane(s.s), [x2, z2] = s.lane(s.s + 5);
    s.x = x; s.z = z;
    s.g.position.set(x, Math.sin(T + s.spd) * .2, z); s.g.rotation.y = Math.atan2(-(x2 - x), -(z2 - z)); s.g.rotation.z = Math.sin(T * .8 + s.spd) * .03;
    if (s.burn > 0) { s.burn -= dt; if (Math.random() < .6) fire.emit(x + rnd(-3, 3), rnd(2, 10), z + rnd(-6, 6), 0, 5, 0, .8, 3, 7, F0, F1, .9, { rise: 5 }); }
    if (S.era >= 2 && Math.random() < .2) smoke.emit(x, 12, z, 0, 3, 0, 3, 2, 10, SM0, SM1, .4, { rise: 1, fin: .2 });
  }
};

const updateCamera = dt => {
  const d = dragon;
  fpHands.visible = false; reins[0].visible = reins[1].visible = false;
  if (mode === 'foot' || (mode === 'msg' && dragon.state !== 'menu')) {
    rideView(false);
    const p = rider.pos, cp = Math.cos(camPitch);
    camT.set(p.x + Math.sin(camYaw) * cp * camDist, p.y + 1.7 + Math.sin(camPitch) * camDist, p.z + Math.cos(camYaw) * cp * camDist);
    camera.position.lerp(camT, 1 - Math.exp(-dt * 12));
    const cg = G(camera.position.x, camera.position.z) + .6; if (camera.position.y < cg) camera.position.y = cg;
    camera.lookAt(lookT.set(p.x, p.y + 1.6, p.z));
  } else if ((mode === 'fly' || d.state === 'menu') && S.cam === 'fp' || d.state === 'menu') {
    d.g.updateMatrixWorld();
    d.body.localToWorld(d.eye ? camT.copy(d.eye) : camT.set(0, 2.25, .95));
    camera.position.copy(camT);
    if (!look.drag && Math.abs(stick.x) + Math.abs(stick.y) >= 0) { look.fpYaw *= Math.exp(-dt * (look.drag ? 0 : 1.2)); look.fpPitch *= Math.exp(-dt * (look.drag ? 0 : 1.2)); }
    qe.set(d.pitch * .35 - (camera.aspect < 1 ? .38 : .26) + look.fpPitch, d.yaw + look.fpYaw, d.roll * .8);
    qa.setFromEuler(qe);
    camera.quaternion.slerp(qa, 1 - Math.exp(-dt * 9));
    camera.updateMatrixWorld();
    rideView(true);
  } else {
    rideView(false);
    /* Verfolgerkamera: schräg hinter und über dem Drachen; er sitzt im unteren Bilddrittel, Horizont und Spielfeld bleiben frei */
    const portrait = camera.aspect < 1, back = (12 * d.size + 7) * (portrait ? 1.3 : 1), up = 4 * d.size + 2.5;
    const yaw = d.yaw + look.fpYaw, pit = clamp(.3 - look.fpPitch * .8 - d.pitch * .3, -.25, 1.1);
    camT.set(d.pos.x + Math.sin(yaw) * Math.cos(pit) * back, d.pos.y + up + Math.sin(pit) * back, d.pos.z + Math.cos(yaw) * Math.cos(pit) * back);
    camera.position.lerp(camT, 1 - Math.exp(-dt * 6));
    const cg = G(camera.position.x, camera.position.z) + 2; if (camera.position.y < cg) camera.position.y = cg;
    /* nicht in Türme und Häuser hineinfahren: vom Drachen zur Kamera prüfen und vor dem ersten Hindernis stoppen */
    { const cp = camera.position, dx = cp.x - d.pos.x, dy = cp.y - (d.pos.y + up), dz = cp.z - d.pos.z;
      for (let k = 1; k <= 10; k++) { const f = k / 10, x = d.pos.x + dx * f, z = d.pos.z + dz * f, y = d.pos.y + up + dy * f;
        if (y < surfaceH(x, z) + 1.5) { const ff = Math.max(.15, f - .12); cp.set(d.pos.x + dx * ff, d.pos.y + up + dy * ff, d.pos.z + dz * ff); break; } } }
    lookT.copy(d.pos).addScaledVector(d.fwd, 28); lookT.y += up * .85 - d.fwd.y * 28 * .65;
    camera.lookAt(lookT);
    look.fpYaw *= Math.exp(-dt * (look.drag ? 0 : 1.5)); look.fpPitch *= Math.exp(-dt * (look.drag ? 0 : 1.5));
  }
  if (shake > 0) { shake -= dt; camera.position.x += rnd(-shake, shake) * .6; camera.position.y += rnd(-shake, shake) * .6; }
  let fov = mode === 'fly' ? 70 + clamp((d.speed - D.speed) * .3, 0, 12) : 62;
  // Hochformat/schmale Bildschirme: Sichtfeld weiten, damit seitlich genug zu sehen ist
  const fpView = (mode === 'fly' || d.state === 'menu') && S.cam === 'fp' && d.state !== 'menu';
  if (fpView) fov = camera.aspect < 1 ? 80 : 68;
  else if (camera.aspect < 1.5) fov = Math.min(100, 2 * Math.atan(Math.tan(fov * Math.PI / 360) * 1.5 / camera.aspect) * 180 / Math.PI);
  if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); }
  const sc = renderer.domElement.height / 2 / Math.tan(camera.fov * Math.PI / 360);
  fire.m.uniforms.scale.value = smoke.m.uniforms.scale.value = lanterns.m.uniforms.scale.value = sc;
  stars.position.copy(camera.position);
};

const updateHUD = (dt, firing) => {
  const L = dL();
  ui.dl.textContent = `Drache · Stufe ${L}${S.wounded > 0 ? ` · verletzt (${Math.ceil(S.wounded)} s)` : ''}`;
  bar(ui.bhp, S.dhp / D.hp); bar(ui.bst, S.dst / D.st); bar(ui.bfi, S.dfire / D.fire); bar(ui.bxp, lvlFrac(S.dxp, 80));
  ui.bfi.style.opacity = fireLock ? .4 : 1;
  ui.rl.textContent = `Reiter · Stufe ${rL()}${S.disguise > 0 ? ' · verkleidet' : ''}${S.faceKnown ? ' · Gesicht bekannt' : ''}`;
  bar(ui.rxp, lvlFrac(S.rxp, 50));
  ui.gold.textContent = `${S.gold} Gold${S.helper ? ` · Informant ${Math.round(S.helper.loyal)} %` : ''}`;
  ui.city.textContent = `${CITY.name} · ${ERAS[S.era]}`;
  bar(ui.erab, S.era >= 3 ? 1 : S.eraP); ui.eran.textContent = S.era >= 3 ? 'Höchste Stufe erreicht' : `Nächstes Zeitalter: ${ERAS[S.era + 1]}`;
  bar(ui.alarmb, S.alarm / 100); $('rp').classList.toggle('off', S.alarm < 1);
  const dead = targets.filter(t => t.dead).length, known = targets.filter(t => t.revealed || t.dead).length;
  ui.found.textContent = `Stützpunkte: ${known} von ${targets.length} bekannt · ${dead} zerstört`;
  const sv = mode === 'foot' && (S.susp > 1 || S.hunted);
  ui.susp.classList.toggle('on', sv); bar(ui.suspb, S.hunted ? 1 : S.susp / 100);
  ui.suspl.textContent = S.hunted ? 'Verfolgt! Häng sie ab' : S.susp > 60 ? 'Die Wachen werden misstrauisch' : 'Verdacht';
  ui.susp.classList.toggle('hot', S.hunted || S.susp > 60);
  /* Hinweise */
  if (mode === 'foot') {
    const p = rider.pos; let h = '';
    if (dragon.state === 'landed' && nearDragon(p)) h = S.wounded > 0 ? 'Dein Drache ruht sich aus' : 'E: Aufsteigen';
    else if (Math.hypot(p.x - merchant.x, p.z - merchant.z) < 6) h = 'E: Mit dem Händler reden';
    else if (S.informantAway <= 0 && Math.hypot(p.x - informant.x, p.z - informant.z) < 6) h = 'E: Mit dem Fremden reden';
    else if (atLair(p)) h = 'E: Im Hort rasten';
    else if (sab) h = `Sabotage an der ${sab.w.name} … bleib unentdeckt`;
    else if (nearWard(p)) h = `E: ${nearWard(p).name} sabotieren`;
    else if (obsTarget) h = `Q gedrückt halten: ${obsTarget.revealed ? obsTarget.name : 'Verdächtiges Gebäude'} beobachten`;
    else if (dragon.state === 'landed' && p.distanceTo(dragon.pos) > 40) h = 'F: Drache rufen';
    ctxLabel = /^E: Aufsteigen/.test(h) ? 'Aufsteigen' : /^E: Mit/.test(h) ? 'Reden' : /^E: Im Hort/.test(h) ? 'Rasten' : / sabotieren$/.test(h) ? 'Sabotieren' : '';
    ctxOk = !!ctxLabel;
    if (coarse) h = /^E:/.test(h) ? '' : h.replace(/^Q gedrückt halten:/, 'Beobachten halten:').replace(/^F:/, '');
    ui.hint.textContent = h;
  } else if (mode === 'fly' && !ui.hint.textContent.startsWith('Dein Drache ist erschöpft') && !ui.hint.textContent.startsWith('Zu weit')) {
    const hgt = dragon.pos.y - G(dragon.pos.x, dragon.pos.z);
    ctxOk = hgt < 14 * D.size + 4 && H(dragon.pos.x, dragon.pos.z) > .8;
    ui.hint.textContent = ctxOk && dragon.pos.y - surfaceH(dragon.pos.x, dragon.pos.z) < 6 * D.size + 3 ? (coarse ? 'Sanft tiefer: Landung' : 'Sanft tiefer oder E: Landen') : '';
  }
  ui.prog.classList.toggle('on', (obsP > 0 || !!sab) && mode === 'foot'); bar(ui.progb, sab ? sab.t : obsP);
  hurtFlash -= dt; ui.hurt.style.opacity = hurtFlash > 0 ? 1 : mode === 'fly' && S.dhp < D.hp * .25 ? .45 : 0;
  ui.cross.style.opacity = mode === 'fly' ? 1 : 0;
  drawMini();
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) ui.toast.classList.remove('on'); }
  if (dlgOpen && mode === 'foot') { const w = dlgOpen.who === 'm' ? merchant : dlgOpen.who === 'i' ? informant : null; if (w && Math.hypot(rider.pos.x - w.x, rider.pos.z - w.z) > 9) closeDialog(); }
  buildButtons();
};

const step = dt => {
  T += dt;
  pollPad(dt);
  const L = updateTime(dt);
  let firing = false;
  if (mode !== 'menu') updateCity(dt);
  if (mode === 'fly') { ui.hint.textContent = ''; firing = updateFly(dt, L); }
  else if (mode === 'foot') updateFoot(dt);
  if (mode !== 'fly') { sfx.set(sfx.fireG, 0); dragonAI(dt); }
  animateDragon(dt, firing);
  updateNPCs(dt);
  updateCombat(dt, firing);
  for (const g of gulls) { g.a += dt * g.s * .6; g.m.position.set(g.cx + Math.cos(g.a) * g.r, g.y + Math.sin(T + g.r) * 2, g.cz + Math.sin(g.a) * g.r); g.m.rotation.set(Math.sin(T * 6 + g.r) * .3, -g.a + (g.s > 0 ? Math.PI : 0), 0); }
  fire.update(dt); smoke.update(dt);
  water.material.uniforms.time.value += dt * .6; foam.uniforms.time.value += dt;
  updateCamera(dt);
  // Dauergeräusche (Wind, Meer) sind aus, bis eigene Tonaufnahmen kommen
  if (mode !== 'menu') { updateHUD(dt, firing); saveT -= dt; if (saveT <= 0) { saveT = 15; save(); } }
};
const frame = now => {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, .05); last = now;
  if (!paused) step(dt);
  renderFrame(mode === 'fly' || mode === 'crash' || dragon.state === 'menu' ? dragon.pos : rider.pos, lastNight);
};

/* Startbild: Ritt über die Stadt bei Sonnenuntergang */
for (let i = 0; i < (coarse ? 26 : 36); i++) makeNPC('civ');
dragon.state = 'menu'; dragon.pos.set(CITY.menuStart[0], CITY.menuStart[1], CITY.menuStart[2]); dragon.yaw = CITY.menuStart[3]; dragon.speed = 32; S.cam = 'fp';
requestAnimationFrame(frame);
