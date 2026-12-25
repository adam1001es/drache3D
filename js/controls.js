/* Drache 3D – Bedienung: Einstellungen, Tastatur/Maus, Touch, Gamepad, Knöpfe.
   Grundregel überall gleich: linker Daumen (WASD) bewegt, rechter Daumen (Maus) schaut und zielt.
   Wohin die Bildmitte zeigt, dorthin fliegt der Drache und dorthin speit er Feuer. */

/* ---------- Einstellungen ---------- */
const OPT = { sens: 1, invY: false, left: false, btn: 1, assist: true, vib: true, tips: true };
try { Object.assign(OPT, JSON.parse(localStorage.getItem('drache3d-opt') || '{}')); } catch (e) {}
const ROOT = document.documentElement;
if (coarse) ROOT.classList.add('coarse');
const applyOpt = () => { ROOT.classList.toggle('lefty', !!OPT.left); ROOT.style.setProperty('--bs', OPT.btn); };
const saveOpt = () => { applyOpt(); try { localStorage.setItem('drache3d-opt', JSON.stringify(OPT)); } catch (e) {} };
applyOpt();
/* In der App übernimmt die Haptik des Telefons, im Browser navigator.vibrate (fehlt auf dem iPhone) */
const buzz = ms => {
  if (!OPT.vib) return; const N = window.Capacitor;
  try { if (N && N.nativePromise) N.nativePromise('Haptics', 'impact', { style: ms < 15 ? 'LIGHT' : ms < 45 ? 'MEDIUM' : 'HEAVY' }).catch(() => {}); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
};

/* ---------- Zustand ---------- */
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const keys = {}, hold = {};
const stick = { x: 0, y: 0, src: '' };
/* idle: Sekunden seit der letzten Blickbewegung; mouse: Maus steuert gerade den Blick */
const look = { drag: false, idle: 9, mouse: false };
let camYaw = 0, camPitch = .32, aimPitch = 0, camDist = 5.4;
const KEYMAP = { fire: ['KeyF', 'Enter'], turbo: ['ShiftLeft', 'ShiftRight'], up: ['Space'], down: ['KeyC', 'KeyX'], spy: ['KeyQ'] };
const on = a => !!hold[a] || KEYMAP[a].some(k => keys[k]);
const playing = () => !paused && (mode === 'foot' || mode === 'fly');
const releaseAll = () => {
  for (const k in keys) keys[k] = false;
  for (const k in hold) hold[k] = false;
  stick.x = stick.y = 0; look.drag = false;
  document.querySelectorAll('.tb.on').forEach(e => e.classList.remove('on'));
};
/* Bewegung: x rechts, y vorwärts, m Stärke 0…1 */
const move = { x: 0, y: 0, m: 0 };
const readMove = () => {
  let x = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + stick.x, y = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) - stick.y;
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  move.x = x; move.y = y; move.m = Math.min(1, l); return move;
};
/* Blick drehen (dx, dy in Pixeln) */
const dragLook = (dx, dy) => {
  if (!dx && !dy) return;
  const k = .0052 * OPT.sens; if (OPT.invY) dy = -dy;
  look.idle = 0; look.moved = (look.moved || 0) + Math.abs(dx) + Math.abs(dy);
  camYaw -= dx * k;
  if (mode === 'fly') aimPitch = clamp(aimPitch - dy * k * .8, -1.15, .85);
  else camPitch = clamp(camPitch + dy * k * .85, -.35, 1.2);
};
/* Pfeiltasten schauen (Laptop ohne Maus) */
const keyLook = dt => {
  const x = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), y = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0);
  if (x || y) dragLook(x * dt * 420, y * dt * 300);
  look.idle += look.drag ? 0 : dt;
};

/* ---------- Tasten ---------- */
const onPress = code => {
  if (mode === 'cine') { Cine.skip(); return; }
  if (code === 'Escape' || code === 'KeyP') {
    if (!$('opts').hidden) { show($('opts'), 0); return; }
    if (!ui.bigmap.hidden) { toggleMap(); return; }
    if (dlgOpen) { closeDialog(); return; }
    togglePause(); return;
  }
  if (code === 'KeyN') { toggleMute(); return; }
  if (paused || mode === 'menu') return;
  if (code === 'KeyM' || code === 'Tab') { toggleMap(); return; }
  if (code === 'KeyE') interact();
  if (code === 'KeyF' && mode === 'foot') callDragon();
  if (mode !== 'fly') return;
  if (code === 'KeyV') S.cam = S.cam === 'fp' ? 'tp' : 'fp';
  if (code === 'KeyR') fireball();
  if (code === 'KeyT') roar();
  if (code === 'KeyG') startTrick('loop');
  if (code === 'KeyH') startTrick('roll');
};
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;   // Name eintippen steuert nicht das Spiel
  if (e.code === 'Tab') e.preventDefault();
  if (mode !== 'menu' && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (!e.repeat) onPress(e.code);
  keys[e.code] = true;
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', releaseAll);

/* ---------- Maus: Klick ins Bild fängt den Zeiger, danach schaut die Maus frei; links Feuer, rechts Feuerball ---------- */
const canvas = renderer.domElement;
const locked = () => document.pointerLockElement === canvas;
let unlockOk = false;
const freeMouse = () => { if (locked()) { unlockOk = true; document.exitPointerLock(); } };
{
  let lx = 0, ly = 0;
  canvas.addEventListener('mousedown', e => {
    if (coarse || !playing()) return;
    if (locked()) { if (mode === 'fly') { if (e.button === 0) hold.fire = true; if (e.button === 2) fireball(); } else if (e.button === 0) hold.spy = true; return; }
    look.drag = true; lx = e.clientX; ly = e.clientY;
    if (canvas.requestPointerLock) { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (err) {} }
  });
  addEventListener('mousemove', e => {
    if (!playing()) return;
    if (locked()) { look.mouse = true; dragLook(clamp(e.movementX, -160, 160) * .5, clamp(e.movementY, -160, 160) * .5); }
    else if (look.drag && !coarse) { dragLook(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; }
  });
  addEventListener('mouseup', e => { if (coarse) return; look.drag = false; if (e.button === 0) hold.fire = hold.spy = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { if (mode === 'foot') camDist = clamp(camDist + e.deltaY * .01, 2.6, 11); }, { passive: true });
  document.addEventListener('pointerlockchange', () => {
    if (locked()) return;
    look.mouse = false; hold.fire = hold.spy = false;
    // Esc löst den Zeiger: dann gleich Pause zeigen
    if (!unlockOk && playing() && !dlgOpen && ui.bigmap.hidden) togglePause();
    unlockOk = false;
  });
}

/* ---------- Touch ---------- */
/* Langes Drücken darf auf dem iPhone keinen Text markieren (sonst schiebt der Browser „Suchen“ über das Spiel) */
document.addEventListener('touchstart', e => { const t = e.target; if (e.cancelable && (t === canvas || t.closest && t.closest('#stick,#look,.tb'))) e.preventDefault(); }, { passive: false });
document.addEventListener('selectstart', e => { if (!(e.target.closest && e.target.closest('input,textarea'))) e.preventDefault(); });
document.addEventListener('selectionchange', () => { const s = getSelection(); if (playing() && s && !s.isCollapsed) s.removeAllRanges(); });
{
  const st = $('stick'), kn = $('knob'), dot = kn.firstElementChild; let id = null, ox = 0, oy = 0;
  const R0 = 54, DZ = .1;
  /* Schwebender Joystick: erscheint, wo der Daumen aufsetzt, und wandert mit */
  const place = () => { kn.style.transform = `translate(${ox - 60}px,${oy - 60}px)`; };
  st.addEventListener('pointerdown', e => {
    if (id !== null) return;
    id = e.pointerId; ox = e.clientX; oy = e.clientY; try { st.setPointerCapture(id); } catch (err) {}
    kn.classList.add('on'); place(); dot.style.transform = '';
  });
  st.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    let dx = (e.clientX - ox) / R0, dy = (e.clientY - oy) / R0; const l = Math.hypot(dx, dy);
    if (l > 1) { dx /= l; dy /= l; ox = e.clientX - dx * R0; oy = e.clientY - dy * R0; place(); }
    dot.style.transform = `translate(${dx * 34}px,${dy * 34}px)`;
    const m = Math.min(1, l), k = m < DZ ? 0 : Math.pow((m - DZ) / (1 - DZ), 1.2) / (m || 1);
    stick.x = dx * k; stick.y = dy * k; stick.src = 'touch';
    kn.classList.toggle('full', m > .95);
  });
  const end = e => { if (e.pointerId !== id) return; id = null; stick.x = stick.y = 0; kn.classList.remove('on', 'full'); kn.style.transform = ''; dot.style.transform = ''; };
  st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end); st.addEventListener('lostpointercapture', end);
}
/* Wischfläche: gleiche Strecke auf dem Glas = gleicher Drehwinkel, schnelle Wischer drehen etwas weiter */
const swipe = (el, start, stop) => {
  let id = null, lx = 0, ly = 0;
  el.addEventListener('pointerdown', e => {
    if (id !== null) return; e.stopPropagation();
    id = e.pointerId; lx = e.clientX; ly = e.clientY; try { el.setPointerCapture(id); } catch (err) {}
    look.drag = true; if (start) start();
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - lx, dy = e.clientY - ly, a = 1 + Math.min(.8, Math.hypot(dx, dy) / 40); lx = e.clientX; ly = e.clientY;
    dragLook(dx * a * 1.15, dy * a * 1.15);
  });
  const end = e => { if (e.pointerId !== id) return; id = null; look.drag = false; if (stop) stop(); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end);
};
swipe($('look'));

/* ---------- Symbole ---------- */
const IC = {
  fire: '<path d="M12 2.5c.8 3.6 5.5 5.6 5.5 10.8a5.5 5.5 0 0 1-11 0c0-2.8 1.6-4.3 2.2-6.6 1.6 1.1 2.6 2.8 2.6 4.7 1.2-2.3 1.4-5.4.7-8.9z"/>',
  turbo: '<path d="M6 17l6-5-6-5M13 17l6-5-6-5"/>',
  ball: '<circle cx="15" cy="9" r="4.5"/><path d="M11.5 12.5L4 20M10 9.5l-5 2.5M14.5 13.5l-2.5 5.5"/>',
  roar: '<path d="M3 9.5v5h4l5 4v-13l-5 4H3zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  land: '<path d="M12 3v11M7.5 9.5L12 14l4.5-4.5M4 20h16"/>',
  up: '<path d="M6 14.5l6-6 6 6"/>', down: '<path d="M6 9.5l6 6 6-6"/>',
  mount: '<path d="M2.5 13c3-5.5 7-6 9.5-1 2.5-5 6.5-4.5 9.5 1M12 12v7"/>',
  talk: '<path d="M4 5h16v11h-9l-5 4v-4H4z"/>', rest: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.500 10.500z"/>',
  sab: '<path d="M14.500 6.500a4 4 0 0 1 5-1l-2.500 2.500 1.500 1.500 2.500-2.500a4 4 0 0 1-5.500 5L9 18.500a2.100 2.100 0 0 1-3-3L12.500 9a4 4 0 0 1 2-2.500z"/>',
  eye: '<path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.800 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  call: '<path d="M3 11h9l7-4v9l-7-1H9.500a3.500 3.500 0 1 1-6.500-4z"/><path d="M21 4.500l-1.500 1M22 8.500h-1.500"/>',
  cam: '<path d="M3.5 8h3.5l2-3h6l2 3h3.5v11h-17z"/><circle cx="12" cy="13" r="3.5"/>',
  pause: '<path d="M8.5 5v14M15.5 5v14"/>',
  heart: '<path d="M12 20S3.500 14.500 3.500 8.800A4.300 4.300 0 0 1 12 7.500a4.300 4.300 0 0 1 8.500 1.300C20.500 14.500 12 20 12 20z"/>',
  shield: '<path d="M12 3l7.500 2.800v5.400c0 4.600-3.200 7.800-7.500 9.800-4.300-2-7.500-5.200-7.500-9.800V5.800z"/><path d="M4 3.500l16 17"/>',
  hand: '<path d="M7 13V6.500a1.500 1.500 0 0 1 3 0V11M10 10.500V4.800a1.500 1.500 0 0 1 3 0V10.500M13 10.500V5.800a1.500 1.500 0 0 1 3 0V11.500M16 9.500a1.500 1.500 0 0 1 3 0V15a6 6 0 0 1-6 6h-1c-2.500 0-4-1-5.200-2.800L3.900 14.200a1.450 1.450 0 0 1 2.300-1.700L7 13.500"/>',
  skip: '<path d="M5 6l7 6-7 6zM13 6l7 6-7 6z"/>',
  swords: '<path d="M4 4l11 11M20 4L9 15M13 17l4-4M7 13l4 4M16.500 16.500L20 20M7.500 16.500L4 20"/>',
  star: '<path d="M12 2.800l2.800 5.900 6.400.8-4.700 4.400 1.200 6.400L12 17.200l-5.700 3.100 1.200-6.400L2.800 9.500l6.400-.8z"/>',
  shirt: '<path d="M8.500 3.500L3 7l2.200 4.200L7 10.300V20.500h10V10.300l1.800.9L21 7l-5.500-3.500a3.500 3.500 0 0 1-7 0z"/>',
  gear: '<circle cx="12" cy="12" r="3.200"/><path d="M12 2.800v3M12 18.200v3M2.800 12h3M18.200 12h3M5.500 5.500l2.100 2.100M16.400 16.400l2.100 2.100M18.500 5.500l-2.100 2.100M7.600 16.400l-2.100 2.100"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 20.500h4"/>'
};
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg>`;
document.querySelectorAll('[data-ic]').forEach(e => { e.innerHTML = svg(e.dataset.ic); });

/* ---------- Knöpfe ----------
   Jeder Knopf wird einmal gebaut und nur ein- und ausgeblendet, nie unter dem Finger ausgetauscht. */
const TB = {};
{
  const box = $('tbtns');
  const ring = '<svg class="ring" viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="47"/><circle class="fg" cx="50" cy="50" r="47" pathLength="100"/></svg>';
  const add = (id, icon, label, o) => {
    const el = document.createElement('div'); el.className = 'tb b-' + id; el.hidden = true; el.setAttribute('role', 'button'); el.setAttribute('aria-label', label);
    el.innerHTML = (o.ring ? ring : '') + `<span class="ic">${svg(icon)}</span><small>${label}</small>`;
    const down = () => { el.classList.add('on'); buzz(8); if (o.hold) hold[o.hold] = true; if (o.tap) o.tap(); };
    const up = () => { el.classList.remove('on'); if (o.hold) hold[o.hold] = false; };
    /* Halteknöpfe lassen sich ziehen: Feuer halten und mit demselben Daumen zielen */
    swipe(el, down, up);
    box.append(el); TB[id] = { el, ic: el.querySelector('.ic'), sm: el.querySelector('small'), fg: el.querySelector('.fg'), icon, label, v: -1 };
  };
  add('fire', 'fire', 'Feuer', { hold: 'fire', ring: 1 });
  add('turbo', 'turbo', 'Turbo', { hold: 'turbo', ring: 1 });
  add('ball', 'ball', 'Feuerball', { tap: () => fireball() });
  add('roar', 'roar', 'Brüllen', { tap: () => roar() });
  add('up', 'up', 'Steigen', { hold: 'up' });
  add('down', 'down', 'Sinken', { hold: 'down' });
  add('act', 'mount', 'Aktion', { tap: () => interact() });
  add('spy', 'eye', 'Ausspähen', { hold: 'spy', ring: 1 });
  add('call', 'call', 'Rufen', { tap: () => callDragon() });
  const sys = $('sys');
  for (const [id, icon, label, fn] of [['pause', 'pause', 'Pause', () => togglePause()], ['cam', 'cam', 'Sicht wechseln', () => onPress('KeyV')]]) {
    const el = document.createElement('div'); el.className = 'ib'; el.innerHTML = svg(icon); el.title = label; el.setAttribute('role', 'button'); el.setAttribute('aria-label', label);
    el.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); buzz(8); fn(); });
    sys.append(el); TB[id] = { el };
  }
}
const setBtn = (id, vis, label, icon, v) => {
  const b = TB[id];
  if (b.el.hidden === !!vis) { b.el.hidden = !vis; if (!vis) { b.el.classList.remove('on'); } }
  if (!vis) return;
  if (label && b.label !== label) { b.label = label; if (b.sm) b.sm.textContent = label; b.el.setAttribute('aria-label', label); }
  if (icon && b.icon !== icon) { b.icon = icon; b.ic.innerHTML = svg(icon); }
  if (v !== undefined && b.fg) { const r = Math.round(clamp(v, 0, 1) * 100); if (r !== b.v) { b.v = r; b.fg.style.strokeDasharray = `${r} 100`; b.el.classList.toggle('low', r < 12); } }
};
const updateButtons = () => {
  const fly = mode === 'fly', foot = mode === 'foot', L = dL();
  setBtn('cam', fly);
  if (!coarse) return;
  setBtn('fire', fly, null, null, S.dfire / D.fire);
  setBtn('turbo', fly, null, null, S.dst / D.st);
  setBtn('up', fly); setBtn('down', fly);
  setBtn('ball', fly && L >= 3); if (fly) TB.ball.el.classList.toggle('dim', S.dfire < 25);
  setBtn('roar', fly && L >= 7); if (fly) TB.roar.el.classList.toggle('dim', S.roarCd > 0);
  /* Ein Aktionsknopf für alles, was hier gerade möglich ist; ohne Möglichkeit verschwindet er */
  const c = context;
  setBtn('act', !!c, c && c.label, c && c.icon); TB.act.el.classList.toggle('mini', fly);
  setBtn('spy', foot && !!obsTarget && !sab, null, null, obsP);
  setBtn('call', foot && dragon.state === 'landed' && rider.pos.distanceTo(dragon.pos) > 30);
};

/* ---------- Gamepad ----------
   Links bewegen, rechts schauen, RT Feuer, LT Turbo, RB Feuerball, A Aktion/Steigen, B Sinken und landen/Drache rufen, X Ausspähen/Brüllen, Y Sicht */
const pad = { prev: [] };
const pollPad = dt => {
  const gp = navigator.getGamepads && [...navigator.getGamepads()].find(g => g && g.connected);
  if (!gp) return;
  const ax = i => { const v = gp.axes[i] || 0; return Math.abs(v) < .15 ? 0 : Math.sign(v) * Math.pow((Math.abs(v) - .15) / .85, 1.4); };
  const lx = ax(0), ly = ax(1), rx = ax(2), ry = ax(3);
  if (lx || ly) { stick.x = lx; stick.y = ly; stick.src = 'pad'; } else if (stick.src === 'pad') { stick.x = stick.y = 0; stick.src = ''; }
  if (rx || ry) dragLook(rx * dt * 520, ry * dt * 380);
  const btn = i => gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > .4);
  const held = (i, a) => { const b = !!btn(i); if (b !== !!pad.prev[i]) hold[a] = b; };
  const tap = (i, code) => { if (btn(i) && !pad.prev[i]) onPress(code); };
  held(7, 'fire'); held(6, 'turbo');
  if (mode === 'fly') { held(0, 'up'); held(1, 'down'); tap(2, 'KeyT'); tap(5, 'KeyR'); tap(4, 'KeyH'); }
  else { tap(0, 'KeyE'); tap(1, 'KeyF'); held(2, 'spy'); }
  tap(3, 'KeyV'); tap(9, 'Escape'); tap(8, 'KeyM');
  pad.prev = gp.buttons.map((b, i) => !!btn(i));
};

/* ---------- Einstellungsfenster ---------- */
const buildOptions = () => {
  const box = $('optL'); box.innerHTML = '';
  const row = (label, el) => { const r = document.createElement('label'); r.className = 'or'; const s = document.createElement('span'); s.textContent = label; r.append(s, el); box.append(r); };
  const range = (label, key, a, b, st) => {
    const w = document.createElement('div'), i = document.createElement('input'), o = document.createElement('b'); w.className = 'rg';
    i.type = 'range'; i.min = a; i.max = b; i.step = st; i.value = OPT[key]; const t = () => { o.textContent = Math.round(OPT[key] * 100) + ' %'; }; t();
    i.oninput = () => { OPT[key] = +i.value; t(); saveOpt(); }; w.append(i, o); row(label, w);
  };
  const toggle = (label, get, set) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'sw'; b.setAttribute('role', 'switch');
    const t = () => { b.classList.toggle('on', !!get()); b.setAttribute('aria-checked', !!get()); }; t(); b.onclick = () => { set(!get()); t(); }; row(label, b);
  };
  const opt = (label, key) => toggle(label, () => OPT[key], v => { OPT[key] = v; saveOpt(); });
  range('Blick-Empfindlichkeit', 'sens', .4, 2.2, .1);
  if (coarse) range('Knopfgröße', 'btn', .8, 1.35, .05);
  opt('Oben und unten vertauschen', 'invY');
  opt('Zielhilfe', 'assist');
  if (coarse) opt('Knöpfe für Linkshänder', 'left');
  if (navigator.vibrate) opt('Vibration', 'vib');
  toggle('Ton', () => sfx.on, () => toggleMute());
  const q = document.createElement('div'); q.className = 'seg';
  QUALITY.forEach((n, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.className = i === quality ? 'on' : ''; b.onclick = () => { applyQuality(i); [...q.children].forEach((c, k) => { c.className = k === i ? 'on' : ''; }); }; q.append(b); });
  row('Grafik', q);
  const tb = document.createElement('button'); tb.type = 'button'; tb.className = 'lite'; tb.textContent = 'Neu starten'; tb.onclick = () => { Tips.restart(); tb.textContent = 'Startet beim Weiterspielen'; }; row('Einführung', tb);
  const K = coarse
    ? [['Links schieben', 'Laufen und fliegen, ganz durchdrücken: rennen'], ['Rechts ziehen', 'Umsehen, zielen, Flugrichtung'], ['Loslassen', 'Der Drache schwebt auf der Stelle'], ['Feuer halten und ziehen', 'Speien und dabei zielen'], ['Karte antippen', 'Große Karte, Ziel auswählen']]
    : [['W A S D', 'Laufen und fliegen'], ['Maus', 'Umsehen, zielen, Flugrichtung (ins Bild klicken)'], ['Linke Maustaste, F', 'Feuer'], ['Rechte Maustaste, R', 'Feuerball'], ['Leertaste, C', 'Steigen, sinken'], ['Umschalt', 'Rennen, Turbo'], ['E', 'Aktion, landen'], ['Q halten', 'Ausspähen'], ['F', 'Zu Fuß: Drache rufen'], ['V · M · P', 'Sicht · Karte · Pause'], ['G · H · T', 'Looping · Rolle · Brüllen']];
  $('optK').innerHTML = K.map(([a, b]) => `<b>${a}</b><span>${b}</span>`).join('');
};
document.querySelectorAll('.bopt').forEach(b => { b.onclick = () => { buildOptions(); show($('opts'), 1); }; });
$('optX').onclick = () => show($('opts'), 0);
