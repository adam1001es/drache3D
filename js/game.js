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
/* Gold liegt im Profil (skins.js) und gilt überall: Abenteuer, Levels, Laden */
const fresh = () => ({
  get gold() { return P.gold; }, set gold(v) { P.gold = Math.max(0, Math.round(v)); }, rxp: 0, dxp: 0, dhp: 1e9, dst: 1e9, dfire: 1e9, wounded: 0,
  city: CITY.id, era: CITY.era, eraP: 0, alarm: 0, dayT: .396, day: 1, faceKnown: false, disguise: 0,
  helper: null, informantAway: 0, roarCd: 0, won: false,
  susp: 0, hunted: false, huntLost: 0,
  tg: {}, cam: 'tp', burnt: [], freed: [], wd: {}, upFire: 0, upArmor: 0, les: false, shown: false
});
let S = fresh();
/* Stützpunkt nach Rolle (Kommandoposten, Kaserne) – in jeder Stadt anders */
const tgt = tag => targets.find(t => t.d.tag === tag) || { dead: false };
let mode = 'menu';           /* menu | foot | fly | crash | msg | cine (Kamerafahrt, siehe story.js) */
let paused = false, mapHold = false;   /* die große Karte hält das Spiel an */
let D = dStats(1);
const dL = () => lvl(S.dxp, 80), rL = () => lvl(S.rxp, 50);
const atLair = p => Math.hypot(p.x - LM.lair[0], p.z - LM.lair[1]) < 40;

let leaving = false;
const earn = n => { if (!Lv.run) S.gold += n; };
const save = () => {
  saveP(); if (leaving || mode === 'cine' || mode === 'menu' || Lv.run) return;
  try {
    const o = Object.assign({}, S, { susp: 0, hunted: false });
    o.tg = {}; for (const t of targets) o.tg[t.id] = { hp: t.hp, revealed: t.revealed, weak: t.weak, dead: t.dead };
    o.dpos = [dragon.pos.x, dragon.pos.z]; o.rpos = [rider.pos.x, rider.pos.z]; o.mode = mode === 'fly' ? 'fly' : 'foot'; o.v = 3;
    localStorage.setItem(SAVE, JSON.stringify(o));
  } catch (e) {}
};
const hasSave = () => { try { return !!localStorage.getItem(SAVE); } catch (e) { return false; } };

/* ---------- Oberfläche ---------- */
const ui = {};
for (const id of ['hud', 'menu', 'bCont', 'bNew', 'dl', 'bhp', 'bst', 'bfi', 'bxp', 'rl', 'rxp', 'gold', 'city', 'erab', 'eran', 'alarmb', 'clock', 'found', 'susp', 'suspb', 'suspl', 'hint', 'prog', 'progb', 'toast', 'log', 'mini', 'dlg', 'dlgT', 'dlgX', 'dlgB', 'bigmap', 'bigc', 'tlist', 'msg', 'msgT', 'msgX', 'msgB', 'pause', 'tbtns', 'hurt', 'cross', 'goalT', 'goldh']) ui[id] = $(id);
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
  if (who === 'frei') ui.dlgB.lastChild.className = 'ghost';
  else { const c = document.createElement('button'); c.textContent = 'Schließen'; c.className = 'ghost'; c.onclick = closeDialog; ui.dlgB.append(c); }
  if (!dlgOpen) { releaseAll(); freeMouse(); }
  ui.dlg.classList.toggle('low', who === 'frei'); show(ui.dlg, 1); dlgOpen = { who, args: [title, text, opts, who] };
};
const closeDialog = () => { show(ui.dlg, 0); dlgOpen = null; };
const message = (title, text, btn, fn) => {
  ui.msgT.textContent = title; ui.msgX.textContent = text; ui.msgB.textContent = btn;
  ui.msgB.onclick = () => { show(ui.msg, 0); fn(); };
  releaseAll(); freeMouse(); show(ui.msg, 1);
};

/* ---------- Spielfunktionen ---------- */
const addXP = (who, n) => {
  if (Lv.run) return;   // im Level ist die Drachenstufe fest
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
  if (nw) { log(`${how}: ${t.name}${weak ? ` – Schwachstelle: ${t.d.weak}` : ''}${t.ward && !t.ward.dead ? ` · geschützt durch ${t.ward.name}` : ''}`); if (weak) toast('Schwachstelle entdeckt', 1.8); sfx.tone(520, 780, .25, 'triangle', .07); buzz(15); goal.t = 0; }
};
const hurtDragon = dmg => {
  if (MO()) MO().flash(ui.bhp);
  if (mode !== 'fly' || T < safeT) return;
  S.dhp -= dmg * (1 - D.armor) * (lessonOn() ? .35 : Lv.run ? .8 : 1); if (lessonOn()) S.dhp = Math.max(S.dhp, D.hp * .15);   // im Lehrstück wird niemand abgeschossen
  shake = Math.max(shake, .5); hurtFlash = .4;
  sfx.boom(.5, 900, .35);
  if (S.dhp <= 0) crash();
};
let shake = 0, hurtFlash = 0;
/* Nach einem Sieg schweigen die Geschütze kurz und nichts trifft; so gehört der Moment der Kette */
let safeT = 0;
const breather = s => { safeT = T + s; stunT = Math.max(stunT, s); dragon.net = 0; dragon.netHits = 0; for (const q of shots.splice(0)) scene.remove(q.m); };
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
  if (Lv.run) { Lv.lose('Dein Drache ist abgestürzt.'); return; }
  const [x, z] = LM.lair;
  dragon.pos.set(x + 6, G(x + 6, z), z); dragon.state = 'landed'; dragon.yaw = 0; dragon.pitch = dragon.roll = 0;
  rider.pos.set(x + 1, G(x + 1, z + 7), z + 7);
  camYaw = placeAtHill(); camPitch = .16; for (const o of [rider, dragon]) o.pos.y = G(o.pos.x, o.pos.z);   // zurück auf den Hügel vor der Stadt
  mode = 'msg'; S.hunted = false; S.susp = 0; closeDialog();
  for (const n of npcs) if (n.state === 'chase') n.state = 'patrol';
  message(title, text, 'Weiter', () => { mode = 'foot'; save(); });
};
const captured = () => {
  if (Lv.run) { grabT = 0; Lv.lose('Eine Wache hat dich erwischt.'); return; }
  const lost = Math.min(10, S.gold); S.gold -= lost; S.alarm = Math.min(S.alarm, 20); grabT = 0;
  sfx.tone(200, 60, 1, 'square', .12);
  wakeAtLair('Eine Wache hat dich in ihrer Staubwolke gesehen. Geh außen um den Staub herum. Wird er orange: raus da! Wird er rot: lauf oder ruf deinen Drachen.', 'Erwischt!');
};
const nearDragon = p => Math.hypot(p.x - dragon.pos.x, p.z - dragon.pos.z) < 8.5 + D.size * 4 && Math.abs(p.y - dragon.pos.y) < 30;
const mount = () => {
  if (S.wounded > 0) { toast(`Dein Drache ist verletzt (${Math.ceil(S.wounded)} s Ruhe)`); return; }
  const d = dragon;
  mode = 'fly'; d.state = 'ridden'; d.trick = null; d.hover = 1; d.pitch = 0; d.speed = 0; d.landing = false; d.lift = 1.1; d.yr = 0;
  d.vel.set(0, 4, 0); d.pos.y += 1;
  rider.g.visible = false; closeDialog(); releaseAll(); aimPitch = 0; look.idle = 9;
  if (S.hunted) { S.hunted = false; S.susp = 0; S.alarm = clamp(S.alarm + 15, 0, 100); for (const n of npcs) if (n.state === 'chase') n.state = 'patrol'; log('Auf dem Drachen entkommen, aber die Stadt hat ihn gesehen.'); }
  sfx.tone(120, 240, .5, 'sawtooth', .08); buzz(25);
};
/* Landen: ein Druck genügt, der Drache sinkt selbst sanft bis zum Boden oder aufs Dach */
const canLand = () => surfaceH(dragon.pos.x, dragon.pos.z) > .8 && !Lv.noLand();
const startLanding = () => {
  const d = dragon;
  if (d.landing) { d.landing = false; return; }
  if (!canLand()) { toast(Lv.noLand() ? 'Zu laut! Lande weiter weg' : 'Über Wasser kannst du nicht landen'); return; }
  d.landing = true; d.trick = null;
};
const dismount = () => {
  const d = dragon, sH = surfaceH(d.pos.x, d.pos.z);
  d.pos.y = sH; d.landing = false; d.speed = 0; d.vel.set(0, 0, 0);
  d.state = 'landed'; d.pitch = 0; d.roll = 0; mode = 'foot'; releaseAll();
  /* auf der freieren Seite absteigen */
  let best = null;
  for (const k of [1, -1, 2, -2, 0]) { const a = d.yaw + k * .8, r = 5.5 * D.size, x = d.pos.x + Math.cos(a) * r * (k < 0 ? -1 : 1), z = d.pos.z - Math.sin(a) * r * (k < 0 ? -1 : 1); if (!boxAt(x, z) && H(x, z) > .8) { best = [x, z]; break; } }
  const [x, z] = best || [d.pos.x + Math.cos(d.yaw) * 5 * D.size, d.pos.z - Math.sin(d.yaw) * 5 * D.size];
  rider.pos.set(x, 0, z); collide(rider.pos, .45); rider.pos.y = G(rider.pos.x, rider.pos.z); rider.yaw = camYaw;
  rider.g.visible = true; camPitch = .3; look.idle = 9; buzz(25);
  if (S.cheer) { S.cheer = false; setTimeout(heroCheer, 300); }
  if (cityD(d.pos.x, d.pos.z) > .15) log('Dein Drache steht mitten in der Stadt. Das bleibt nicht unbemerkt.');
};
const callDragon = () => {
  if (Lv.run && Lv.run.k === 'eggs') { toast('Hier geht es nur zu Fuß'); return; }
  if (dragon.state === 'coming') return;
  if (dragon.state !== 'landed') return;
  if (S.wounded > 0) { toast(`Dein Drache ist verletzt (${Math.ceil(S.wounded)} s Ruhe)`); return; }
  if (rider.pos.distanceTo(dragon.pos) < 15) { toast('Dein Drache ist schon hier'); return; }
  dragon.state = 'coming'; dragon.pitch = .5; dragon.speed = 30; dragon.pos.y += 3;
  log('Du pfeifst nach deinem Drachen.'); sfx.tone(1400, 2200, .35, 'sine', .08);
};
/* Was ist hier gerade möglich? Ein Knopf (E) für alles; die Anzeige liest dieselbe Liste */
let context = null;
const findContext = () => {
  if (mode === 'fly') {
    if (dragon.landing) return { label: 'Abbrechen', icon: 'up', fn: startLanding };
    return canLand() && dragon.pos.y - surfaceH(dragon.pos.x, dragon.pos.z) < 130 ? { label: 'Landen', icon: 'land', fn: startLanding } : null;
  }
  if (mode !== 'foot' || sab) return null;
  const p = rider.pos;
  if (!Lv.run && Math.hypot(p.x - merchant.x, p.z - merchant.z) < 6) return { label: 'Handeln', icon: 'talk', fn: bazaar };
  if (!Lv.run && S.informantAway <= 0 && Math.hypot(p.x - informant.x, p.z - informant.z) < 6) return { label: 'Reden', icon: 'talk', fn: spy };
  const w = nearWard(p); if (w) return { label: 'Ausschalten', icon: 'shield', fn: () => { sab = { w, t: 0 }; log(`Du machst dich an der ${w.name} zu schaffen …`); } };
  if (dragon.state === 'landed' && nearDragon(p) && !(S.wounded > 0)) return { label: 'Aufsteigen', icon: 'mount', fn: mount };
  if (!Lv.run && atLair(p)) return { label: 'Rasten', icon: 'rest', fn: rest };
  return null;
};
const interact = () => { const c = findContext(); if (c) c.fn(); else if (mode === 'fly') toast('Hier kannst du nicht landen'); };
/* Sabotage am Schutzbann */
let sab = null;
const nearWard = p => wards.find(w => !w.dead && !w.t.dead && Math.min(Math.hypot(p.x - w.x, p.z - w.z), Math.hypot(p.x - w.px, p.z - w.pz)) < 6);
const wardDown = w => {
  w.dead = true; S.wd = S.wd || {}; S.wd[w.t.id] = true; wardDownLook(w); Story.shatter(w); goal.t = 0;
  burst(w.x, G(w.x, w.z) + 3, w.z, 24, 12, false); sfx.boom(.7, 700, .7);
  earn(30); addXP('r', 35); S.alarm = clamp(S.alarm + 6, 0, 100);
  if (Lv.run) { if (Lv.run.k === 'stealth') Lv.point('Kristall aus'); return; }
  if (!w.t.revealed) reveal(w.t, false, 'Bei der Sabotage erfahren');
  log(`${w.name} zerstört: ${w.t.name} ist jetzt verwundbar.${w.kind === 'glocke' ? ' Die Stadt wird nicht mehr so schnell gewarnt.' : w.kind === 'netz' ? ' Keine Netze mehr von dort.' : ' Die schwere Harpune schweigt.'}`);
  save();
};
const bazaar = () => dialog(CITY.shop, `„Feine Ware, Fremder. Und keine Fragen.“ Du hast ${S.gold} Gold.`, [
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
  if (dragon.state !== 'landed' || !atLair(dragon.pos)) { dialog('Drachenhort', 'Hier kannst du mit deinem Drachen rasten, wenn er im Hort ist. Ruf ihn zuerst zu dir.', []); return; }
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
  o.traverse(n => { if (n.isMesh) { const m = n.material; m.emissive = new R.Color(1, 1, 1); m.emissiveMap = m.map; m.emissiveIntensity = 1.3; m.roughness = 1; m.metalness = 0; m.envMapIntensity = 0; m.onBeforeCompile = sh => { sh.uniforms.fA = flameU.a; sh.uniforms.fB = flameU.b; sh.fragmentShader = 'uniform vec3 fA; uniform vec3 fB;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float l = dot(totalEmissiveRadiance, vec3(.4, .5, .1)); totalEmissiveRadiance = mix(fB, fA, smoothstep(.1, 1.1, l)) * (.25 + l * 1.7); diffuseColor.rgb *= 0.0; }'); }; n.castShadow = false; n.frustumCulled = false; } });
  flameProto = g;
}).catch(() => {});
const UPV = new R.Vector3(0, 1, 0);
const fireball = () => {
  if (dL() < 3) { toast('Feuerball ab Drachenstufe 3'); return; }
  if (S.dfire < 25) { toast('Zu wenig Feuer'); return; }
  S.dfire -= 25;
  const d = dragon, p = new R.Vector3(), dir = new R.Vector3();
  d.g.updateMatrixWorld(); mouthPos(p);
  if (S.cam === 'fp') camera.localToWorld(p.set(0, -1.3, -6));
  /* auf das Ziel unter der Bildmitte, Flugbogen eingerechnet */
  { const q = aim.p, t = p.distanceTo(q) / 140; dir.set(q.x - p.x, q.y - p.y + 5 * t * t, q.z - p.z).normalize(); }
  let m;
  if ((m = Flamme.ball())) m.quaternion.setFromUnitVectors(UPV, dir.clone().normalize());
  else if (flameProto) { m = flameProto.clone(); m.quaternion.setFromUnitVectors(UPV, dir.clone().normalize()); }
  else { m = new R.Mesh(geo.sph, M.glow); m.scale.setScalar(1.4); }
  m.position.copy(p); m.layers.set(1); scene.add(m);
  balls.push({ m, v: dir.multiplyScalar(140), life: 3 }); buzz(20);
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
const explode = (p, r, dmg, own) => {
  if (!own) burst(p.x, p.y, p.z, 50, 30, true); sfx.boom(.9, 600, 1.2);
  for (const t of targets) if (!t.dead && Math.hypot(p.x - t.x, p.z - t.z) < r + t.d.r && p.y < t.base + t.d.h + r) damageTarget(t, dmg);
  for (const t of targets) for (const g of t.guns) if (!g.dead && Math.hypot(p.x - g.x, p.y - g.y, p.z - g.z) < r) killGun(g);
  for (const s of ships) if (!s.dead && Math.hypot(p.x - s.x, p.z - s.z) < r + 8) damageShip(s, dmg);
  if (Lv.run) Lv.blast(p, r, dmg);
  for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283, q = houseAt(p.x + Math.cos(a) * r * .6 * (k % 2 + .5), p.z + Math.sin(a) * r * .6 * (k % 2 + .5)); if (q && !q.house.dead) igniteHouse(q.house); }
};
const damageTarget = (t, dmg) => {
  if (t.dead || Lv.run && (!Lv.tg.includes(t) || Lv.run.k === 'stealth' || Lv.fin)) return;
  if (!t.revealed) reveal(t, false, 'Im Kampf entdeckt');
  const warded = t.ward && !t.ward.dead;
  if (warded) return;   // die Kuppel hält alles ab
  t.hp -= dmg * (t.weak ? 3 : 1) * (lessonOn() ? 1.5 : 1); t.burn = 2.5; S.alarm = clamp(S.alarm + dmg * .08, 0, 100);
  if (t.hp <= 0) destroyTarget(t);
};
const destroyTarget = t => {
  t.dead = true; t.hp = 0;
  for (const g of t.guns) scene.remove(g.m); t.guns = [];
  burnTarget(t); burst(t.x, t.base + t.d.h * .6, t.z, 90, 45, true); sfx.boom(1, 600, 2); shake = 1;
  if (Lv.run) { Lv.point(Lv.n + 1 < Lv.total ? 'Noch ' + (Lv.total - Lv.n - 1) : ''); return; }
  earn(60); addXP('d', 150); S.alarm = clamp(S.alarm + 25, 0, 100);
  if (mode === 'foot') heroCheer(); else S.cheer = true;
  log(`${t.name} zerstört. +60 Gold.`);
  if (CITY.chain && t.id.startsWith('chain') && targets.filter(x => x.id.startsWith('chain')).every(x => x.dead)) log(CITY.notes.chain);
  if (t.d.tag === 'command') log(CITY.notes.command);
  if (t.d.tag === 'barracks') log(CITY.notes.barracks);
  const opens = !S.les; S.les = true; goal.t = 0; breather(4); if (opens) { S.dhp = D.hp; S.alarm = Math.min(S.alarm, 30); }
  if (!S.won && targets.every(x => x.dead)) { S.won = true; if (!S.freed.includes(CITY.id)) S.freed.push(CITY.id); save(); setTimeout(() => { if (mode === 'foot' || mode === 'fly') Story.finale(); else { Story.sync(); setTimeout(winDialog, 3000); } }, 1500); }
  else Story.chainCut(t, opens);
  save();
};
const killGun = g => {
  if (g.dead) return; g.dead = true; scene.remove(g.m);
  burst(g.x, g.y, g.z, 20, 18, false); addXP('d', 25); sfx.boom(.6, 800, .8);
};
const damageShip = (s, dmg) => {
  s.hp -= dmg; s.burn = 2;
  if (s.hp <= 0 && !s.dead) { s.dead = 1; if (Lv.run) { burst(s.x, 4, s.z, 40, 25, true); sfx.boom(.8, 500, 1.5); if (s.lv) Lv.point(); return; } earn(30); addXP('d', 40); S.eraP = Math.max(0, S.eraP - .05); burst(s.x, 4, s.z, 40, 25, true); sfx.boom(.8, 500, 1.5); log('Versorgungsschiff versenkt: +30 Gold, die Aufrüstung stockt.'); }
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
const WING2D = new Path2D('M2.5 13c3-5.5 7-6 9.5-1 2.5-5 6.5-4.5 9.5 1M12 12v7');
const drawMarkers = (cx, s, toPx, big) => {
  const dot = (p, r, f, st) => { cx.beginPath(); cx.arc(p[0], p[1], r, 0, 7); cx.fillStyle = f; cx.fill(); if (st) { cx.strokeStyle = st; cx.lineWidth = 2; cx.stroke(); } };
  /* Ketten vom Gefangenen zu den Stützpunkten */
  if (linkOf.some(l => l.alive)) {
    const c0 = toPx(prison.x, prison.z); cx.lineWidth = 2.5 * s; cx.strokeStyle = '#b98cff'; cx.setLineDash([5 * s, 3 * s]);
    for (const l of linkOf) if (l.alive && awake(l.t)) { const q = toPx(l.t.x, l.t.z); cx.beginPath(); cx.moveTo(...c0); cx.lineTo(...q); cx.stroke(); if (!l.t.revealed) dot(q, 6 * s, '#3a2a5e', '#b98cff'); }
    cx.setLineDash([]); dot(c0, 9 * s, '#2c2440', '#b98cff');
    cx.save(); cx.translate(c0[0], c0[1]); cx.scale(.72 * s, .72 * s); cx.strokeStyle = '#fff'; cx.lineWidth = 2.4; cx.lineCap = 'round'; cx.translate(-12, -11); cx.stroke(WING2D); cx.restore();
  }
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
  if (!ui.bigmap.hidden) { show(ui.bigmap, 0); mapHold = false; return; }
  releaseAll(); freeMouse(); mapHold = true; show(ui.bigmap, 1);
  const c = ui.bigc, x = c.getContext('2d'), W = c.width;
  x.imageSmoothingEnabled = true; x.drawImage(mapBase, 0, 0, W, W);
  x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '600 22px "Alegreya Sans",sans-serif'; x.textAlign = 'center';
  for (const [t, wx, wz] of [...CITY.labels, ['Drachenhort', LM.lair[0], LM.lair[1] - 60]]) { const p = w2m(wx, wz, W); x.fillText(t, p[0], p[1]); }
  drawMarkers(x, 1.8, (wx, wz) => w2m(wx, wz, W), true);
  const known = targets.filter(t => t.revealed || t.dead);
  ui.tlist.innerHTML = `<p>Jeder Stützpunkt hält eine Kette des Drachen.</p>` +
    targets.map(t => t.revealed || t.dead
      ? `<div class="ti ${t.dead ? 'dead' : 'sel'}${S.track === t.id ? ' cur' : ''}" data-t="${t.dead ? '' : t.id}"><b>${t.name}</b><span>${t.dead ? 'Zerstört' : `${t.d.role} · ${Math.ceil(t.hp / t.max * 100)} %`}</span>${t.weak && !t.dead ? `<em>Schwachstelle: ${t.d.weak} (dreifacher Schaden)</em>` : ''}${t.ward && !t.dead ? `<em>Schutzbann: ${t.ward.name} – ${t.ward.dead ? 'sabotiert' : 'aktiv, zu Fuß sabotieren'}</em>` : ''}</div>`
      : `<div class="ti unk"><b>Unbekannter Stützpunkt</b><span>Folge der violetten Kette.</span></div>`).join('') +
    `<p class="legend">Grün: Händler · Blau: Informant · Braun: Drachenhort · Gold umrandet: Schwachstelle bekannt · Violett: Schutzbann</p>`;
};

/* In der Liste angetippt: dieses Ziel verfolgen */
ui.tlist.addEventListener('click', e => {
  const c = e.target.closest('.ti'); if (!c || !c.dataset.t) return;
  S.track = S.track === c.dataset.t ? '' : c.dataset.t; goal.t = 0;
  ui.tlist.querySelectorAll('.ti').forEach(x => x.classList.toggle('cur', !!S.track && x.dataset.t === S.track));
});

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
  const o = fresh(); for (const k of keep) o[k] = S[k]; o.les = true; o.v = 3;
  Object.assign(o, { city: id, era: C.era, arrive: true, mode: 'foot', dhp: 1e9, dst: 1e9, dfire: 1e9 });
  o.dpos = [C.LM.lair[0] + 6, C.LM.lair[1]]; o.rpos = [C.LM.lair[0] + 1, C.LM.lair[1] + 7];
  leaving = true;
  try { localStorage.setItem(SAVE, JSON.stringify(o)); sessionStorage.setItem('drache3d-go', id); } catch (e) {}
  location.href = location.pathname;
};
const winDialog = () => {
  const N = CITY.next && CITIES[CITY.next];
  dialog('Frei!', N ? '' : CITY.won, [
    ...(N ? [{ label: `Weiter nach ${N.name}`, fn: () => travelTo(CITY.next) }] : []),
    { label: N ? 'Hier bleiben' : 'Weiterspielen', fn: () => {} }
  ], 'frei');
};
/* played: in dieser Sitzung läuft schon ein Spiel; Weiterspielen kehrt dorthin zurück, ein neues lädt die Stadt frisch */
let played = false;
const startGame = cont => {
  P.hero = cont ? P.hero : newHero;
  if (cont && played) { mode = dragon.state === 'ridden' ? 'fly' : 'foot'; show(ui.menu, 0); show(ui.hud, 1); return; }
  sfx.init();
  // Handy/Tablet: Vollbild, wo der Browser es erlaubt (Android; auf dem iPhone über „Zum Home-Bildschirm“)
  if (coarse && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
  setTimeout(() => { setHero(S.hero || 'f'); if (!S.camV2) { S.cam = 'tp'; S.camV2 = true; } }, 0);
  if (cont) {
    try {
      const o = JSON.parse(localStorage.getItem(SAVE));
      /* nach einem Level in einer anderen Stadt: erst die Stadt des Abenteuers laden */
      if ((o.city || 'istanbul') !== CITY.id && !new URLSearchParams(location.search).get('stadt')) { leaving = true; sessionStorage.setItem('drache3d-cont', '1'); location.href = location.pathname; return; }
      delete o.gold; S = Object.assign(fresh(), o); P.hero = S.hero || 'f'; S.alarm = Math.min(S.alarm, 40); S.faceKnown = false;
      if (!o.v && Object.values(o.tg || {}).some(q => q.dead || q.revealed)) S.les = true;   // älterer Spielstand mit Fortschritt: kein Lehrstück mehr
      dragon.pos.set(o.dpos[0], 0, o.dpos[1]); rider.pos.set(o.rpos[0], 0, o.rpos[1]);
    } catch (e) { S = fresh(); cont = false; }
  }
  if (!cont && (played || CITY.id !== 'istanbul' && !new URLSearchParams(location.search).get('stadt'))) {
    leaving = true;
    try { localStorage.removeItem(SAVE); sessionStorage.setItem('drache3d-new', newHero); } catch (e) {}
    location.href = location.pathname; return;
  }
  if (!cont) {
    S = fresh(); S.hero = newHero; try { localStorage.removeItem(SAVE); } catch (e) {}
  }
  /* Neues Spiel und Ankunft beginnen auf dem Hügel vor der Stadt mit dem Vorspann */
  const opening = !cont || S.arrive, face = opening ? placeAtHill() : 0;
  D = dStats(dL()); S.dhp = Math.min(S.dhp, D.hp); S.dst = Math.min(S.dst, D.st); S.dfire = Math.min(S.dfire, D.fire);
  dragon.pos.y = G(dragon.pos.x, dragon.pos.z); rider.pos.y = G(rider.pos.x, rider.pos.z);
  dragon.state = 'landed'; if (!opening) dragon.yaw = -2.4; dragon.pitch = dragon.roll = 0; rider.g.visible = true;
  applyTargets(); applyHouses(); syncNPCs(); Story.sync();
  mode = 'foot'; camYaw = opening ? face : dragon.yaw + .8; camPitch = .22; look.idle = 9; goal.t = 0; played = true;
  show(ui.menu, 0); show(ui.hud, 1);
  ui.log.innerHTML = '';
  if (!cont || S.arrive) {
    for (const l of CITY.intro) log(l);
    log('Jeder Stützpunkt hat einen Schutzbann (Netz, Harpune oder Glocke). Sabotiere ihn zu Fuß, sonst prallt dein Feuer ab.');
    if (!cont) log('Dein Drache ist noch jung und sein Feuer schwach.');
    else log('Dein Drache hat die lange Reise geschafft und landet am neuen Hort.');
    S.arrive = false; save();
    const mate = S.freed[S.freed.length - 1]; if (mate && mate !== CITY.id && STORY[mate]) { friend.w = new Wyrm(STORY[mate].tint, 1.5); friend.w.load(); }
    Story.intro(() => { toast(CITY.name, 2.4); if (MO()) MO().hudIntro(); });
  } else log('Willkommen zurück im Drachenhort.');
};
/* Der Vorspann braucht den großen Drachen; dauert das Laden zu lange, geht es ohne ihn los */
const captiveReady = () => Promise.race([captive.load(), new Promise(r => setTimeout(r, 9000))]);
ui.bCont.onclick = () => {
  let ar = false; try { ar = !!JSON.parse(localStorage.getItem(SAVE)).arrive; } catch (e) {}
  if (!ar || captive.ready) { startGame(true); return; }
  const t = ui.bCont.textContent; ui.bCont.textContent = 'Lädt …'; ui.bCont.disabled = true;
  captiveReady().then(() => { ui.bCont.textContent = t; ui.bCont.disabled = false; startGame(true); });
};
/* Neues Spiel: erst Heldin oder Held wählen */
let newHero = 'f';
const menuRow = ui.bNew.parentElement, heroRow = document.createElement('div');
heroRow.className = 'row'; heroRow.hidden = true;
heroRow.innerHTML = '<button data-h="f">Als Heldin</button><button data-h="m">Als Held</button><button class="ghost" data-h="">Zurück</button>';
menuRow.after(heroRow);
heroRow.onclick = e => {
  const h = e.target.dataset && e.target.dataset.h; if (h === undefined) return;
  if (!h) { heroRow.hidden = true; menuRow.hidden = $('menu2').hidden = false; return; }
  newHero = h;
  // Figur erst starten, wenn ihr 3D-Modell geladen ist
  const btn = e.target, txt = btn.textContent; btn.textContent = 'Lädt …'; heroRow.style.pointerEvents = 'none';
  Promise.all([loadHero(h), captiveReady()]).then(() => {
    btn.textContent = txt; heroRow.style.pointerEvents = ''; heroRow.hidden = true; menuRow.hidden = $('menu2').hidden = false;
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
    captive.load(); loadHero(hero === 'f' ? 'm' : 'f'); loadRide('dragonAdult');
    let nh = null, lv = null, go = null; try { nh = sessionStorage.getItem('drache3d-new'); lv = sessionStorage.getItem('drache3d-level'); go = sessionStorage.getItem('drache3d-cont'); for (const k of ['new', 'level', 'cont']) sessionStorage.removeItem('drache3d-' + k); } catch (e) {}
    lv = lv && LV_ALL.find(l => l.id === lv && l.city === CITY.id); if (lv) { Lv.go(lv); return; }
    if (go && hasSave()) { startGame(true); return; }
    if (nh) { newHero = nh; Promise.all([loadHero(nh), captiveReady()]).then(() => startGame(false)); }
  });
})();
ui.bNew.onclick = () => { menuRow.hidden = $('menu2').hidden = true; heroRow.hidden = false; };
addEventListener('pointerdown', () => { if (sfx.ac) sfx.ac.resume(); });
$('msub').textContent = `${CITY.name} · ${['Die erste', 'Die zweite', 'Die dritte', 'Die vierte', 'Die letzte'][CITY_ORDER.indexOf(CITY.id)]} Stadt`;
try { if (sessionStorage.getItem('drache3d-go')) { sessionStorage.removeItem('drache3d-go'); ui.bCont.textContent = `Ankunft in ${CITY.name}`; } } catch (e) {}
if (hasSave()) ui.bCont.hidden = false;
const togglePause = () => {
  if (mode === 'menu') return;
  paused = !paused; if (paused) { releaseAll(); freeMouse(); } show(ui.pause, paused);
  const tr = $('travel'), N = CITY.next && CITIES[CITY.next];
  $('again').hidden = !Lv.run; $('toMenu').textContent = Lv.run ? 'Levelkarte' : 'Hauptmenü'; $('pause').querySelector('h2').textContent = Lv.run ? Lv.run.n : 'Pause';
  tr.hidden = !(paused && S.won && N && !Lv.run); if (N) { tr.textContent = `Nach ${N.name} reisen`; tr.onclick = () => { save(); travelTo(CITY.next); }; }
  if (paused && Lv.run) $('pinfo').innerHTML = lvUi.crit(Lv.run);
  else if (paused) $('pinfo').innerHTML = [ui.dl.textContent, ui.rl.textContent, ui.gold.textContent, ui.city.textContent + ' · ' + ui.clock.textContent, ui.found.textContent].map(t => `<div>${t}</div>`).join('');
  if (paused) { sfx.set(sfx.fireG, 0); sfx.set(sfx.windG, 0); sfx.set(sfx.seaG, 0); save(); }
};
$('resume').onclick = togglePause;
$('again').onclick = () => { const l = Lv.run; if (l) { paused = false; show(ui.pause, 0); Lv.begin(l); } };
$('toMenu').onclick = () => { if (Lv.run) { Lv.quit(); lvUi.refresh(); lvUi.open(); return; } save(); lvUi.refresh(); paused = false; show(ui.pause, 0); show(ui.hud, 0); show(ui.menu, 1); mode = 'menu'; ui.bCont.hidden = !hasSave(); };
$('mapX').onclick = toggleMap;
const toggleMute = () => { sfx.on = !sfx.on; if (!sfx.on) { sfx.set(sfx.fireG, 0); sfx.set(sfx.windG, 0); sfx.set(sfx.seaG, 0); } };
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
  const L = setSky(S.dayT); lastNight = L.night; Weather.sky(L.night);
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
  else if (dragon.state === 'landed' && cityD(dragon.pos.x, dragon.pos.z) > .15) S.alarm += S.alarm < 45 ? dt * .5 : -dt * .3;
  else S.alarm -= dt * (gal ? .9 : .45);
  S.alarm = clamp(S.alarm, 0, lessonOn() ? 25 : 100);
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

/* Wie weit Wachen sehen, und ob ein Haus dazwischen steht */
const sightR = () => (17 + S.alarm * .05) * (sunDir.y < -.05 ? .65 : 1);
const clearLine = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.6); for (let i = 1; i < n; i++) { const b = boxAt(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n); if (b && b.h > 2.2 && !(b.house && b.house.dead)) return false; } return true; };
let grabT = 0;
const updateFoot = dt => {
  const mv0 = readMove(), ix = mv0.x, iz = -mv0.y;
  /* Stick ganz durchgedrückt oder Umschalt: rennen */
  const run = mv0.m > .05 && (on('turbo') || (stick.src && mv0.m > .94));
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  const dx = fx * -iz + rx * ix, dz = fz * -iz + rz * ix, m = Math.hypot(dx, dz);
  const p = rider.pos;
  /* weich anlaufen und ausrollen */
  rider.sp = (rider.sp || 0) + ((m > .05 ? (run ? 9.5 : 4.8) * Math.min(1, m) : 0) - (rider.sp || 0)) * Math.min(1, dt * 11);
  if (m > .05) {
    const sp = rider.sp;
    const nx = p.x + dx / m * sp * dt, nz = p.z + dz / m * sp * dt;
    if (H(nx, nz) > .6) { p.x = nx; p.z = nz; } else if (H(nx, p.z) > .6) p.x = nx; else if (H(p.x, nz) > .6) p.z = nz;
    collide(p, .45);
    let d = Math.atan2(-dx, -dz) - rider.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); rider.yaw += d * Math.min(1, dt * 12);
    rider.walk += dt * sp * 1.6;
    /* Kamera schwenkt beim Laufen von selbst hinter die Figur, solange niemand umschaut */
    if (!look.mouse && look.idle > .5) { const a = Math.atan2(ix, -iz); if (Math.abs(a) < 2.5) camYaw -= Math.sin(a) * 1.15 * m * dt; camPitch += (.28 - camPitch) * Math.min(1, dt * .8); }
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
  const observing = on('spy') && obsTarget;
  if (observing) {
    obsP += dt / Math.max(1, 2.8 - (rL() - 1) * .2);
    if (obsP >= 1) { reveal(obsTarget, true, 'Ausgespäht'); addXP('r', 30); obsP = 0; }
  } else obsP = Math.max(0, obsP - dt);
  /* Sabotage: ein paar Sekunden still an der Anlage arbeiten */
  if (sab) {
    if (S.hunted || Math.min(Math.hypot(p.x - sab.w.x, p.z - sab.w.z), Math.hypot(p.x - sab.w.px, p.z - sab.w.pz)) > 7 || sab.w.dead) { if (!sab.w.dead) log('Sabotage abgebrochen.'); sab = null; }
    else { sab.t += dt / Math.max(2, 4.5 - (rL() - 1) * .25); if (sab.t >= 1) { const w = sab.w; sab = null; wardDown(w); } }
  }
  /* Verdacht */
  const calm = lessonOn(); let seen = 0;   // im Lehrstück bleibt es ruhig
  for (const n of npcs) {
    if (n.kind !== 'guard' || n.state === 'flee') continue;
    n.sees = false; const ddx = p.x - n.x, ddz = p.z - n.z, d = Math.hypot(ddx, ddz), rng = sightR();
    if (d > rng || calm || n.asleep) continue;
    const dot = (ddx * -Math.sin(n.yaw) + ddz * -Math.cos(n.yaw)) / (d || 1);
    if ((dot > .4 || d < 3) && clearLine(n.x, n.z, p.x, p.z)) { n.sees = true; seen = Math.max(seen, 1 - d / rng * .6); }
  }
  if (!S.hunted) {
    if (seen > 0) {
      let f = 21 * seen * (run ? 1.3 : 1) * (observing ? 1.3 : 1) * (sab ? 1.4 : 1) * (S.disguise > 0 ? .3 : 1) * (1 + S.alarm / 250) * Math.max(.4, 1 - (rL() - 1) * .07);
      if (cityD(p.x, p.z) < .05) f *= .4;
      if (Lv.run) f *= Lv.run.k === 'burn' ? .5 : .75;
      S.susp += f * dt;
    } else S.susp -= dt * 16;
    S.susp = clamp(S.susp, 0, 100);
    if (S.susp >= 100) {
      S.hunted = true; S.huntLost = 0; S.alarm = clamp(S.alarm + 5, 0, 100);
      /* nur wer dich gesehen hat, läuft los, höchstens zwei */
      npcs.filter(n => n.kind === 'guard' && !n.asleep && Math.hypot(n.x - p.x, n.z - p.z) < 45).sort((a, b) => (b.sees - a.sees) || Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 2).forEach(n => { n.state = 'chase'; });
      toast('Lauf!', 1.6); sfx.tone(800, 400, .6, 'square', .1);
    }
  } else {
    const ch = npcs.filter(n => n.state === 'chase');
    const close = ch.some(n => { const d = Math.hypot(n.x - p.x, n.z - p.z); return d < 9 || d < 32 && clearLine(n.x, n.z, p.x, p.z); });
    /* festhalten dauert: wer weiterläuft, reißt sich los */
    grabT = clamp(grabT + (ch.some(n => Math.hypot(n.x - p.x, n.z - p.z) < 1.9) ? dt / 2.4 : -dt * .7), 0, 1); if (grabT >= 1) { captured(); return; }
    S.huntLost = close ? 0 : S.huntLost + dt;
    if (S.huntLost > 4 || !ch.length) {
      S.hunted = false; S.susp = 0; grabT = 0; for (const n of ch) n.state = 'patrol';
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
  S.dst -= 6; d.hover = 0; d.landing = false;
  d.trick = { type, t: 0, p0: clamp(d.pitch, -.3, .3), r0: d.roll, dir: move.x > 0 ? -1 : 1 };
  d.speed = Math.max(d.speed, D.speed);
  sfx.tone(260, 520, .5, 'sawtooth', .06);
};
const vT = new R.Vector3();
let bumpT = 0;
/* Fliegen: Bewegen relativ zum Blick. Vorwärts fliegt er dorthin, wohin die Bildmitte zeigt; loslassen heißt schweben;
   zurück bremst und fliegt langsam rückwärts. Beim Feuern dreht sich der Körper zum Ziel und er fliegt seitwärts weiter. */
const updateFly = dt => {
  const d = dragon, mv = readMove(), fp = S.cam === 'fp';
  const tired = S.dst <= 0; if (tired) d.tired = true; else if (S.dst > 14) d.tired = false;
  let boost = on('turbo') && !d.tired, m = mv.m;
  if (S.dfire < 1) fireLock = true; else if (S.dfire > 10) fireLock = false;
  const firing = on('fire') && !fireLock && !d.trick; d.fireOn = firing;
  const lift = (on('up') ? 1 : 0) - (on('down') ? 1 : 0);
  const a = Math.atan2(mv.x, mv.y), back = m > .15 && (fp ? mv.y < -.35 : Math.abs(a) > 2.2);
  if (d.landing && (m > .4 || lift > 0 || boost)) d.landing = false;
  /* Sattel-Ansicht: seitlich lenkt, Außenansicht: Kamera schwenkt in die Kurve nach */
  if (fp) { if (Math.abs(mv.x) > .1 && !firing) camYaw -= mv.x * 1.5 * dt; m = back ? -mv.y : Math.max(mv.y, Math.abs(mv.x) * .55); }
  else if (!look.mouse && look.idle > .45 && m > .08 && !back && !firing) camYaw -= Math.sin(a) * 1.25 * m * dt;
  if (boost && m < .3 && !back) m = 1;
  const pushing = m > .08;
  /* Blick kehrt nach einer Weile zum Geradeausflug zurück (nicht bei Maus und nicht beim Zielen) */
  if (!look.mouse && look.idle > 1.3 && pushing && !firing) aimPitch *= Math.exp(-dt * 1.1);
  const yawT = !fp && pushing && !back ? camYaw - (boost && mv.m < .3 ? 0 : a) : camYaw;
  const th = Math.sign(aimPitch) * Math.max(0, Math.abs(aimPitch) - .05) * (fp || back ? 1 : Math.max(0, Math.cos(a)));
  let sp = D.speed * (boost ? 1.8 : 1) * m * (1 - Math.sin(th) * .45) * (firing ? .75 : 1);
  if (back) sp = -D.speed * .38 * m;
  if (d.net > 0) { d.net -= dt; sp *= .5; S.dst = Math.max(0, S.dst - dt * 3); }
  vT.set(-Math.sin(yawT) * Math.cos(th) * sp, back ? 0 : Math.sin(th) * sp, -Math.cos(yawT) * Math.cos(th) * sp);
  vT.y += lift * (13 + D.speed * .2); if (Weather.k && !d.landing) vT.add(Weather.wind);
  if (d.lift > 0) { d.lift -= dt; vT.y = Math.max(vT.y, 11); }
  const clear = 2.2 * D.size;
  const sH = surfaceH(d.pos.x, d.pos.z), hgt = d.pos.y - sH;
  if (d.landing) {
    if (sH < .8) d.landing = false;
    else { vT.set(0, -clamp((hgt - clear) * 1.3, 3.5, 24), 0); if (hgt < clear + .9) { dismount(); return false; } }
  }
  /* Sinken bis zum Boden heißt auch landen */
  if (lift < 0 && hgt < clear + .6 && sH > .8 && !pushing) { landT += dt; if (landT > .35) { landT = 0; dismount(); return false; } } else landT = 0;
  if (d.pos.y > 320) vT.y = Math.min(vT.y, (330 - d.pos.y) * .6);
  if (Math.max(Math.abs(d.pos.x), Math.abs(d.pos.z)) > 1450) { const l = Math.hypot(d.pos.x, d.pos.z); vT.x -= d.pos.x / l * D.speed * 1.6; vT.z -= d.pos.z / l * D.speed * 1.6; hintMsg = 'Zu weit draußen, dein Drache kehrt um'; }
  /* Ausdauer ist der Turbo: sie füllt sich von selbst wieder */
  S.dst = clamp(S.dst + dt * (boost && pushing ? -8 : vT.y > 9 ? -1 : 5), 0, D.st);
  S.dfire = clamp(S.dfire + dt * (firing ? -10 : 11), 0, D.fire);
  if (d.trick) {
    /* Kunststücke: Looping (Nase hoch, einmal ganz herum) oder Fassrolle */
    const k = d.trick, dur = k.type === 'loop' ? 2.4 : 1.1; k.t += dt;
    const u = Math.min(1, k.t / dur), e = u * u * (3 - 2 * u);
    if (k.type === 'loop') { d.pitch = k.p0 + e * Math.PI * 2; d.roll *= .9; }
    else d.roll = k.r0 + e * Math.PI * 2 * k.dir;
    d.speed = Math.max(d.speed, D.speed * 1.1);
    d.fwd.set(-Math.sin(d.yaw) * Math.cos(d.pitch), Math.sin(d.pitch), -Math.cos(d.yaw) * Math.cos(d.pitch));
    d.vel.copy(d.fwd).multiplyScalar(d.speed); d.pos.addScaledVector(d.vel, dt);
    if (u >= 1) { d.pitch = k.type === 'loop' ? k.p0 : d.pitch; d.roll = 0; d.trick = null; addXP('d', 3); }
  } else {
    /* träge Masse: weich beschleunigen, in der Höhe etwas direkter */
    const kh = 1 - Math.exp(-dt * (pushing ? 2.1 : 1.7)), kv = 1 - Math.exp(-dt * 3.4);
    d.vel.x += (vT.x - d.vel.x) * kh; d.vel.z += (vT.z - d.vel.z) * kh; d.vel.y += (vT.y - d.vel.y) * kv;
    d.pos.addScaledVector(d.vel, dt);
    const hv = Math.hypot(d.vel.x, d.vel.z), hs = hv / D.speed;
    const want = firing || back || fp ? camYaw : pushing ? yawT : Math.abs(wrapA(camYaw - d.yaw)) > .9 ? camYaw : d.yaw;
    const lim = fp ? 3.4 : 2.5;
    d.yr = (d.yr || 0) + (clamp(wrapA(want - d.yaw) * (fp ? 5 : 3.2), -lim, lim) - (d.yr || 0)) * Math.min(1, dt * 7);
    d.yaw += d.yr * dt;
    const side = (d.vel.x * Math.cos(d.yaw) - d.vel.z * Math.sin(d.yaw)) / D.speed;
    d.roll += (clamp(d.yr * .42 * Math.min(1, hs * 1.3) - side * .3, -.85, .85) - d.roll) * Math.min(1, dt * 4.5);
    d.pitch += ((back || hs < .12 ? 0 : clamp(Math.atan2(d.vel.y, Math.max(hv, 8)) * .9, -1, .8)) - d.pitch) * Math.min(1, dt * 4);
    d.speed = d.vel.length();
    d.fwd.set(-Math.sin(d.yaw) * Math.cos(d.pitch), Math.sin(d.pitch), -Math.cos(d.yaw) * Math.cos(d.pitch));
    d.hover += (1 - clamp(hs / .45, 0, 1) - d.hover) * Math.min(1, dt * 3);
  }
  if (d.hover > .05 && !d.landing) d.pos.y += Math.sin(T * 2.6) * .9 * d.hover * dt;
  addXP('d', dt * .4);
  Story.repel(d);
  /* Boden & Gebäude: über Dächer gleitet er hinweg, nur harte Stöße tun weh */
  bumpT -= dt;
  const g = H(d.pos.x, d.pos.z);
  if (d.pos.y < Math.max(g, 0) + clear) {
    if (g > .5) {
      if (d.vel.y < -22 && !d.landing && bumpT <= 0) { bumpT = 1; hurtDragon(8); burst(d.pos.x, g + 1, d.pos.z, 14, 14, false); sfx.boom(.8, 300, .6); }
      d.pos.y = g + clear;
    } else { d.pos.y = clear; if (d.speed > 8 && Math.random() < .6) smoke.emit(d.pos.x + rnd(-3, 3), .5, d.pos.z + rnd(-3, 3), rnd(-4, 4), rnd(4, 9), rnd(-4, 4), .8, 2, 6, [.85, .92, 1], [.7, .85, 1], .7, { drag: 1 }); }
    if (d.vel.y < 0) d.vel.y = 0;
  }
  /* Vorausschauen: steht ein Haus in der Flugbahn, hebt er sich rechtzeitig darüber */
  const hl = Math.hypot(d.vel.x, d.vel.z), hx = hl > 1 ? d.vel.x / hl : 0, hz = hl > 1 ? d.vel.z / hl : 0;
  let ahead = 0;
  if (hl > 3) for (const k of [4, 9, 15]) { const b = houseAt(d.pos.x + hx * k * D.size, d.pos.z + hz * k * D.size); if (b) ahead = Math.max(ahead, (b.base != null ? b.base : g) + b.h + clear); }
  if (ahead > d.pos.y) { d.pos.y += Math.min(ahead - d.pos.y, dt * (14 + d.speed * .6)); if (d.vel.y < 0) d.vel.y = 0; }
  const sb = houseAt(d.pos.x, d.pos.z), hard = bl0(d.pos);
  if (sb) {
    const top = (sb.base != null ? sb.base : g) + sb.h + clear;
    if (d.pos.y < top - 6 && d.speed > D.speed * 1.2 && bumpT <= 0) { bumpT = 1; hurtDragon(4); burst(d.pos.x, d.pos.y, d.pos.z, 8, 10, false); }
    if (d.pos.y < top) { d.pos.y += Math.min(top - d.pos.y, Math.max(dt * 30, (top - d.pos.y) * .5)); if (d.vel.y < 0) d.vel.y = 0; }
  } else if (hard) {
    /* Türme und Mauern sind hart: knapp unter der Kante hebt es ihn darüber, sonst gleitet er an der Wand entlang */
    const top = Math.max(g, 0) + hard.h + 2;
    if (top - d.pos.y < 9) { d.pos.y += Math.min(top - d.pos.y, dt * 40); if (d.vel.y < 0) d.vel.y = 0; }
    else {
      if (d.speed > D.speed * .9 && bumpT <= 0) { bumpT = 1.5; hurtDragon(10); burst(d.pos.x, d.pos.y, d.pos.z, 10, 12, false); buzz(40); }
      const ox = hard.hw + 1 - Math.abs(d.pos.x - hard.x), oz = hard.hd + 1 - Math.abs(d.pos.z - hard.z);
      if (ox < oz) { d.pos.x += Math.sign(d.pos.x - hard.x || 1) * (ox + .2); d.vel.x *= -.2; } else { d.pos.z += Math.sign(d.pos.z - hard.z || 1) * (oz + .2); d.vel.z *= -.2; }
    }
  }
  /* Kopf und Hals folgen dem Ziel unter der Bildmitte */
  updateAim(dt);
  d.g.updateMatrixWorld();
  mouthPos(mouth);
  fdir.copy(aim.p).sub(mouth); if (fdir.lengthSq() < 60) fdir.copy(aim.dir); fdir.normalize();
  const fPitch = Math.asin(clamp(fdir.y, -1, 1)), fYaw = Math.atan2(-fdir.x, -fdir.z);
  d.aim += (clamp(d.pitch - fPitch, -.5, .9) - d.aim) * Math.min(1, dt * 6);
  d.aimY = (d.aimY || 0) + (clamp(wrapA(fYaw - d.yaw), -.8, .8) * (d.trick ? 0 : 1) - (d.aimY || 0)) * Math.min(1, dt * 6);
  /* Feuer speien: vom Maul genau auf den Zielpunkt */
  if (firing) {
    if (fp) { camera.localToWorld(mouth.set(0, Math.tan(camera.fov * Math.PI / 360) * 14 * -.34, -14)); fdir.copy(aim.p).sub(mouth); if (fdir.dot(aim.dir) < 4) fdir.copy(aim.dir); fdir.normalize(); }
    const along = Math.max(0, d.vel.dot(fdir)), sp0 = D.fireSpd * 1.5, n = Flamme.f ? 0 : (coarse ? 11 : 14) + (fp ? 5 : 0);
    if (Flamme.f) Flamme.strahl(mouth, fdir, dt, D.size, sp0, along, Math.min(mouth.distanceTo(aim.p), (sp0 + along) * .6), 1, fp);
    for (let i = 0; i < n; i++) {
      const rk = (T * 9 + i * .6 | 0) % 12, s = D.fireSpd * 1.5 + rnd(0, 25) + along;
      const vx = fdir.x * s + rnd(-7, 7), vy = fdir.y * s + rnd(-7, 7), vz = fdir.z * s + rnd(-7, 7), o = rnd(0, .04);
      fire.emit(mouth.x + vx * o, mouth.y + vy * o, mouth.z + vz * o, vx, vy, vz, rnd(.6, .95) * (fp ? 1.1 : .82), (fp ? 2.2 : 2.6) * D.size, rnd(15, 24) * D.size * (fp ? 1.3 : 1), flameRainbow ? RB0[rk] : fp ? DF0b : DF0, flameRainbow ? RB1[rk] : DF1, 1, { drag: .45, rise: 6, dmg: i < 11 && Math.random() < dt * 30 ? 1 : 0 });
    }
  }
  sfx.set(sfx.fireG, firing ? .5 : 0);
  /* Ziele vom Drachen aus entdecken */
  for (const t of targets) if (!t.revealed && !t.dead && awake(t) && Math.hypot(t.x - d.pos.x, t.z - d.pos.z) < 160) reveal(t, false, 'Aus der Luft entdeckt');
  return firing;
};
let hintMsg = '';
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
    if (hd < 10 && d.pos.y < G(d.pos.x, d.pos.z) + 6) { d.state = 'landed'; d.pitch = d.roll = 0; log('Dein Drache ist gelandet.'); if (cityD(d.pos.x, d.pos.z) > .15) S.alarm = clamp(S.alarm + 10, 0, 100); }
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
        S.wounded = 25; S.dhp = D.hp * .4; S.dst = D.st * .5; S.alarm = Math.min(S.alarm, 40);
        wakeAtLair('Dein Drache wurde vom Himmel geholt. Mit letzter Kraft habt ihr euch in den Hort geschleppt. Er braucht Ruhe, bevor er wieder fliegen kann. Im Hort heilt er schneller, Drachenfutter vom Basar hilft sofort.', 'Abgestürzt');
      }, 1800);
    }
  }
};

const animateDragon = (dt, firing) => {
  const d = dragon, b = d.body;
  const L0 = Shop.on ? Shop.lv : dL(); D = dStats(L0); d.size = lerp(d.size, D.size, Math.min(1, dt * 2)); b.scale.setScalar(d.size);
  setDragonStage(L0);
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
  seated.visible = mode === 'fly' && S.cam === 'tp' || d.state === 'falling' || mode === 'cine' && d.state === 'ridden';
  if (d.seat && heroSeated) seated.position.copy(d.seat).multiplyScalar(d.size);
  else if (d.eye) seated.position.set(d.eye.x * d.size, d.eye.y * d.size - 1.05, d.eye.z * d.size); else seated.position.set(0, 1.12 * d.size, .2 * d.size);
  heroSeat(seated.visible);
  d.visible = d.state !== 'crashed';
  d.g.visible = d.state !== 'crashed';
  const gy = Math.max(H(d.pos.x, d.pos.z), 0);
  dragonShadow.position.set(d.pos.x, gy + .4, d.pos.z); dragonShadow.rotation.z = d.yaw; dragonShadow.scale.set(1.6 * d.size, 2.2 * d.size, 1); dragonShadow.visible = !renderer.shadowMap.enabled || d.pos.y - gy > 60;
  dragonShadow.material.opacity = clamp(.4 - (d.pos.y - gy) / 160, 0, .4) * (sunDir.y > 0 ? 1 : .3);
};

/* Staubwolken vor den Wachen: so weit der Staub reicht, sehen sie dich. Er liegt auf der Straße, folgt dem Gefälle und endet an Hauswänden */
const dust = (() => {
  const GN = 7, PN = 44, RAY = 9, HALF = 1.16, max = GN * PN, g = new R.BufferGeometry();
  const P = new Float32Array(max * 3), K = new Float32Array(max * 4), Z = new Float32Array(max), A = new Float32Array(max * 2), put = (n, a, k) => g.setAttribute(n, new R.BufferAttribute(a, k));
  put('position', P, 3); put('col', K, 4); put('size', Z, 1); put('ag', A, 2);
  /* ein Drittel der Wölkchen steht am Rand, damit die Grenze lesbar ist */
  const seed = []; for (let i = 0; i < max; i++) { const k = i % PN, rim = k % 3 === 0; A[i * 2] = .3; A[i * 2 + 1] = Math.random(); seed.push({ rim, u: rim ? (k / PN * 2 - 1) * .97 : rnd(-.95, .95), r: Math.random(), s: rnd(.8, 1.25), w: rnd(0, 6.28) }); }
  const m = new R.ShaderMaterial({ uniforms: { scale: smoke.m.uniforms.scale, uNz: WU.uNz }, vertexShader: FVS, fragmentShader: FFS, transparent: true, depthWrite: false });
  const o = new R.Points(g, m); o.frustumCulled = false; o.renderOrder = 2; o.layers.set(1); o.visible = false; scene.add(o);
  const TINT = { calm: [.93, .8, .5], sees: [1, .6, .16], hunt: [1, .3, .16] }, slot = Array(GN).fill(null); let turn = 0;
  const update = (on, dt) => {
    const p = rider.pos, want = on ? npcs.filter(n => n.kind === 'guard' && !n.asleep && n.state !== 'flee' && Math.abs(n.x - p.x) + Math.abs(n.z - p.z) < 100).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, GN) : [];
    /* jede Wache behält ihren Platz, neue blenden ein, alte aus */
    for (const s of slot) if (s) s.on = want.includes(s.n);
    for (const n of want) if (!slot.some(s => s && s.n === n)) { const i = slot.indexOf(null); if (i >= 0) slot[i] = { n, on: true, a: 0, c: TINT.calm.slice(), ray: Array(RAY).fill(0), yaw: n.yaw }; }
    o.visible = slot.some(s => s); if (!o.visible) return;
    const rng = sightR(), day = sunDir.y < -.05 ? .62 : 1, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z; turn++;
    slot.forEach((s, i) => {
      if (!s) { for (let k = i * PN; k < (i + 1) * PN; k++) Z[k] = 0; return; }
      const n = s.n, hunt = n.state === 'chase', tint = hunt ? TINT.hunt : n.sees ? TINT.sees : TINT.calm;
      s.a += clamp((s.on ? 1 : 0) - s.a, -dt * 3, dt * 2.5); if (s.a <= 0 && !s.on) { slot[i] = null; for (let k = i * PN; k < (i + 1) * PN; k++) Z[k] = 0; return; }
      for (let c = 0; c < 3; c++) s.c[c] += (tint[c] - s.c[c]) * Math.min(1, dt * 6);
      /* freie Sicht je Richtung; reihum, damit es nichts kostet */
      const w = Math.atan2(Math.sin(n.yaw - s.yaw), Math.cos(n.yaw - s.yaw)); s.yaw += w * Math.min(1, dt * 12);
      if ((turn + i) % 3 === 0 || !s.far) { s.far = s.far || []; for (let q = 0; q < RAY; q++) { const a = s.yaw + (q / (RAY - 1) * 2 - 1) * HALF, dx = -Math.sin(a), dz = -Math.cos(a), top = hunt ? 5 : rng; let r = 1.2; for (; r < top; r += 1.2) { const b = boxAt(n.x + dx * r, n.z + dz * r); if (b && b.h > 2.2 && !(b.house && b.house.dead)) break; } s.far[q] = Math.min(r, top); } }
      for (let q = 0; q < RAY; q++) s.ray[q] += (s.far[q] - s.ray[q]) * Math.min(1, dt * 7);
      for (let k = 0; k < PN; k++) {
        const j = i * PN + k, e = seed[j], f = (e.u + 1) / 2 * (RAY - 1), q0 = Math.floor(f), reach = s.ray[q0] + (s.ray[Math.min(RAY - 1, q0 + 1)] - s.ray[q0]) * (f - q0);
        const t = e.rim ? .95 + Math.sin(T * .9 + e.w) * .03 : (e.r + T * .07) % 1, a = s.yaw + (e.u + Math.sin(T * .5 + e.w) * .03) * HALF, r = Math.max(.6, reach * (e.rim ? t : Math.sqrt(t) * .94) - .5);
        const x = n.x - Math.sin(a) * r, z = n.z - Math.cos(a) * r, sz = (e.rim ? 2.7 : 2 + t * 1.6) * e.s, d = Math.hypot(x - cx, z - cz);
        P[j * 3] = x; P[j * 3 + 1] = G(x, z) + sz * .2 + .12 * Math.sin(T * 1.1 + e.w); P[j * 3 + 2] = z; Z[j] = sz; A[j * 2] = .28 + .1 * Math.sin(T * .7 + e.w);
        K[j * 4] = s.c[0] * day; K[j * 4 + 1] = s.c[1] * day; K[j * 4 + 2] = s.c[2] * day;
        K[j * 4 + 3] = s.a * (e.rim ? .62 : .5 * Math.min(1, t * 6, (1 - t) * 5)) * clamp((d - 2) / 4, 0, 1);
      }
    });
    for (const n of ['position', 'col', 'size', 'ag']) g.attributes[n].needsUpdate = true;
  };
  return update;
})();
/* Belebte Straßen: Bürger, die weit weg sind, laufen in der Nähe weiter. Sie tauchen nur hinter der Kamera oder in der Ferne auf. */
let crowdI = 0;
const crowd = () => {
  const c = mode === 'foot' ? rider.pos : dragon.pos; if (mode !== 'foot' && c.y - G(c.x, c.z) > 120 || cityD(c.x, c.z) < .05) return;
  for (let k = 0; k < 6; k++) {
    const n = npcs[crowdI++ % npcs.length]; if (n.kind !== 'civ' || n.state !== 'patrol' || Math.hypot(n.x - c.x, n.z - c.z) < 150) continue;
    const vx = -Math.sin(camYaw), vz = -Math.cos(camYaw);
    const l = nodeList.filter(q => { const dx = q[0] * ROAD - c.x, dz = q[1] * ROAD - c.z, d = Math.hypot(dx, dz); return d < 135 && (d > 88 || d > 25 && (dx * vx + dz * vz) / d < .1); }); if (!l.length) return;
    const a = pick(l), nb = nbrs(a); if (!nb.length) continue;
    /* von weit vorn kommen sie einem entgegen */
    const far2 = q => Math.hypot(q[0] * ROAD - c.x, q[1] * ROAD - c.z); if (far2(a) > 88) nb.sort((q, r) => far2(q) - far2(r)).splice(1);
    n.node = a; n.next = pick(nb); n.x = a[0] * ROAD + rnd(-3, 3); n.z = a[1] * ROAD + rnd(-3, 3); n.tx = n.next[0] * ROAD + rnd(-3, 3); n.tz = n.next[1] * ROAD + rnd(-3, 3); n.wait = 0; return;
  }
};
const updateNPCs = dt => {
  const p = rider.pos, foot = mode === 'foot';
  crowd();
  for (const n of npcs) {
    let sp = n.speed, tx = n.tx, tz = n.tz;
    if (n.state === 'chase' && foot) { tx = p.x; tz = p.z; sp = Math.hypot(n.x - p.x, n.z - p.z) < 1.2 ? 0 : 5.7 + S.era * .2; }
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
    /* die beiden Posten am ersten Kristall schlafen */
    { const zz = !!n.post && n.post.t === FIRST && lessonOn(); if (n.asleep !== zz) { n.asleep = zz; n.g.rotation.x = 0; if (zz) { n.state = 'post'; n.x = n.post.x; n.z = n.post.z; } } }
    if (n.asleep) { n.g.visible = Math.abs(n.x - camera.position.x) + Math.abs(n.z - camera.position.z) < 380; n.g.position.set(n.x, G(n.x, n.z) + .28 + Math.sin(T * 1.6 + n.post.ph) * .03, n.z); n.g.rotation.set(-1.52, n.post.yaw, 0, 'YXZ'); continue; }
    if (n.state === 'post') { tx = n.x; tz = n.z; sp = 0; n.yaw = n.post.yaw + Math.sin(T * .45 + n.post.ph) * 1.3; }
    const dx = tx - n.x, dz = tz - n.z, d = Math.hypot(dx, dz);
    if (n.state === 'douse' && n.atFire) { const ny = n.yaw; n.g.position.set(n.x, G(n.x, n.z), n.z); n.g.rotation.y = ny; if (n.bucket) n.bucket.rotation.x = -.6 + Math.sin(T * 9) * .5; n.g.visible = true; continue; }
    if (n.state === 'patrol' && !n.post && d < 1) {
      const nb = nbrs(n.next).filter(q => q[0] !== n.node[0] || q[1] !== n.node[1]);
      n.node = n.next; n.next = nb.length ? pick(nb) : n.node; n.tx = n.next[0] * ROAD + rnd(-3.2, 3.2); n.tz = n.next[1] * ROAD + rnd(-3.2, 3.2);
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
    const near = Math.abs(n.x - camera.position.x) + Math.abs(n.z - camera.position.z) < (n.kind === 'civ' ? 240 : 380);
    n.g.visible = near;
    if (near) { n.g.position.set(n.x, G(n.x, n.z) + Math.abs(Math.sin(n.walk)) * .05 * (sp > 0 ? 1 : 0), n.z); n.g.rotation.y = n.yaw; const a = sp > 0 ? Math.sin(n.walk) * Math.min(.75, .28 + sp * .08) : 0; n.lg[0].rotation.x = a; n.lg[1].rotation.x = -a; n.ar[0].rotation.x = -a * .8; n.ar[1].rotation.x = n.kind === 'guard' ? 0 : a * .8; }
  }
  dust(foot && !lessonOn(), dt);
};

/* ---------- Häuser in Brand stecken ---------- */
const tmpC = new R.Color(), burning = [], hM = new R.Matrix4(), hP = new R.Vector3(), hQ = new R.Quaternion(), hS = new R.Vector3(), CHAR = new R.Color(.05, .042, .037);
const heatHouse = h => {
  h.heat = Math.max(0, h.heat - (T - (h.hT || 0)) * 4) + 1; h.hT = T;
  if (h.burn > 0) h.fire = Math.min(2.5, (h.fire || 0) + .03);   // weiter draufhalten: der Brand wird heftiger
  if (h.heat > 14) igniteHouse(h);
};
const SOOT = new R.Color(.16, .12, .1), charred = [], scorched = [];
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
/* Trümmerhaufen: Mauerreste, Ziegelbrocken, verkohlte Balken auf einem Aschehügel; eine Form, pro Haus gedreht und gestreckt */
const RUB_N = coarse ? 90 : 160;
const rubMesh = (() => {
  const l = [], rn = (i, k) => hash(i * 7 + 1, k * 13 + 5);
  const mound = new R.IcosahedronGeometry(1, 2), mp = mound.attributes.position; for (let i = 0; i < mp.count; i++) { const n = 1 + noise(mp.getX(i) * 3 + 4, mp.getZ(i) * 3) * .3; mp.setXYZ(i, mp.getX(i) * n, Math.max(-.1, mp.getY(i) * n), mp.getZ(i) * n); } mound.computeVertexNormals();
  l.push(piece(mound, 0x2a2522, 0, 0, 0, 4.4, 1.3, 4.4));
  for (let i = 0; i < 62; i++) { const a = rn(i, 1) * 6.28, r = Math.sqrt(rn(i, 2)) * 5, s = .16 + rn(i, 3) * .42; l.push(piece(geo.box, [0x54342a, 0x3a302b, 0x6a4435, 0x474240, 0x2b2623][i % 5], Math.cos(a) * r, Math.max(.1, 1.25 - r * .24) * (.7 + rn(i, 4) * .5), Math.sin(a) * r, s * 1.6, s * .7, s, rn(i, 5) * 3, rn(i, 6) * 3, rn(i, 7) * 3)); }
  for (let i = 0; i < 9; i++) l.push(piece(geo.box, i % 3 ? 0x17120f : 0x241a14, (rn(i, 8) - .5) * 5, .9 + rn(i, 9) * .9, (rn(i, 10) - .5) * 5, .26, .26, 3.4 + rn(i, 11) * 3, (rn(i, 12) - .5) * .9, rn(i, 13) * 3.1, 0));
  /* Stümpfe der Außenmauern, nach oben ausgezackt */
  for (let i = 0; i < 26; i++) { const side = i % 4, u = (rn(i, 14) - .5) * 9.4, hh = .8 + Math.pow(rn(i, 15), 2) * 3.4 * (Math.abs(u) > 3 ? 1 : .45), w = .9 + rn(i, 16) * 1.1; l.push(piece(geo.boxB, i % 3 ? 0x4a403a : 0x5c4a40, side < 2 ? u : (side === 2 ? 4.85 : -4.85), -.6, side < 2 ? (side ? 4.85 : -4.85) : u, side < 2 ? w : .42, hh + .6, side < 2 ? .42 : w)); }
  const m = new R.InstancedMesh(weld(mergeGeo(l)), propMat('rubble', { roughness: 1, envMapIntensity: .15 }), RUB_N);
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false; for (let i = 0; i < RUB_N; i++) m.setMatrixAt(i, EMPTY); scene.add(m); return m;
})();
const rubFree = [...Array(RUB_N).keys()], rubE = new R.Euler();
const placeRubble = h => {
  if (h.rub !== undefined && h.rub !== null || !rubFree.length) return;
  h.rub = rubFree.pop(); const q = h.i % 4;
  hP.set(h.x, h.b, h.z); hQ.setFromEuler(rubE.set(0, q * Math.PI / 2, 0)); hS.set((q % 2 ? h.d : h.w) / 10.2, .8 + Math.min(1, h.h / 18), (q % 2 ? h.w : h.d) / 10.2);
  hM.compose(hP, hQ, hS); rubMesh.setMatrixAt(h.rub, hM); rubMesh.instanceMatrix.needsUpdate = true;
};
const clearRubble = h => {
  if (h.rub === undefined || h.rub === null) return;
  rubMesh.setMatrixAt(h.rub, EMPTY); rubFree.push(h.rub); h.rub = null; rubMesh.instanceMatrix.needsUpdate = true;
};
const restoreHouse = h => {
  if (!h.orig) return; clearRubble(h); houseExtras(h, true);
  cityWalls.setMatrixAt(h.i, h.orig.mw); cityRoofs.setMatrixAt(h.i, h.orig.mr); cityWalls.setColorAt(h.i, h.orig.c);
  h.dead = false; h.burn = 0; h.heat = 0; h.fire = 0; h.ruin = 0; h.roofDown = false; h.box.h = h.h; h.sooty = false;
  
  const k = S.burnt.indexOf(h.i); if (k >= 0) S.burnt.splice(k, 1);
};
const igniteHouse = (h, quiet) => {
  if (h.burn > 0 || h.dead || burning.length >= 40) return;
  h.burn = .001; h.fire = quiet ? .35 : .6; h.ruin = h.ruin || 0; burning.push(h);
  keepOrig(h); if (!h.sooty) { h.sooty = true; tmpC.copy(h.orig.c).lerp(SOOT, .55); cityWalls.setColorAt(h.i, tmpC); }
  if (quiet) return;
  addXP('d', 1.5); S.alarm = clamp(S.alarm + .5, 0, 100);
  if (!S.fireLog) { S.fireLog = true; log('Die Häuser brennen! In der Stadt bricht Panik aus.'); }
};
const charHouse = (h, silent) => {
  keepOrig(h);
  // Schutt und Asche: nur ein niedriger, verkohlter Trümmerhaufen bleibt
  h.dead = true; h.rb = rnd(320, 520); h.ash = 40; if (!charred.includes(h)) charred.push(h); h.burn = 0; h.heat = 0; h.fire = 0; h.ruin = 0; h.box.h = h.h * .2;
  houseExtras(h, false); placeRubble(h); h.orig.mw.decompose(hP, hQ, hS); hS.y = BASE + .12; hM.compose(hP, hQ, hS); cityWalls.setMatrixAt(h.i, hM);
  hM.makeScale(0, 0, 0); cityRoofs.setMatrixAt(h.i, hM);
  cityWalls.setColorAt(h.i, CHAR);
  
  if (!silent && !S.burnt.includes(h.i)) S.burnt.push(h.i);
};
const applyHouses = () => {
  burning.length = 0; charred.length = 0;
  for (const h of houses) if (h.orig && (h.dead || h.burn || h.sooty)) {
    h.sooty = false; houseExtras(h, true); clearRubble(h);
    cityWalls.setMatrixAt(h.i, h.orig.mw); cityRoofs.setMatrixAt(h.i, h.orig.mr); cityWalls.setColorAt(h.i, h.orig.c);
    h.dead = false; h.burn = 0; h.heat = 0; h.box.h = h.h;
  }
  for (const h of houses) h.burn = 0;
  
  if (S.hv !== 2) { S.burnt = []; S.hv = 2; }   // neue Stadtanlage: alte Hausnummern gelten nicht mehr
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
    for (let e = k * (coarse ? 1.2 : 1.8); e > 0; e--) if (Math.random() < Math.min(1, e)) fire.emit(h.x + rnd(-h.w, h.w) * .45, top + rnd(-3, 2), h.z + rnd(-h.d, h.d) * .45, rnd(-1, 1), rnd(5, 10), rnd(-1, 1), rnd(.6, 1.1), 3, rnd(7, 11) * (.7 + k * .4), BR0, BR1, .9, { rise: 6 });
    if (Math.random() < .35 * k) smoke.emit(h.x, top + 4, h.z, rnd(-1, 1), rnd(6, 10), rnd(-1, 1), 3, 6, 24 + k * 10, SM0, SM1, .5, { rise: 2, fin: .1 });
    if (nd && Math.random() < dt * 3) smoke.emit(h.x + rnd(-3, 3), top, h.z + rnd(-3, 3), 0, rnd(4, 7), 0, 1.6, 3, 10, [.85, .87, .9], [.95, .95, .97], .45, { rise: 2, fin: .1 });
    // Dach sackt ein, Wände werden schwarz
    if (h.ruin > .35 && !h.roofDown) { h.roofDown = true; h.orig.mr.decompose(hP, hQ, hS); hP.y -= h.h * .25; hS.multiplyScalar(.75); hM.compose(hP, hQ, hS); cityRoofs.setMatrixAt(h.i, hM); tmpC.copy(h.orig.c).lerp(CHAR, .8); cityWalls.setColorAt(h.i, tmpC); }
    if (h.burn > 3 && Math.random() < dt * .22 * clamp(h.fire, .2, 1.5)) {
      const a = Math.random() * 6.283, n = houseAt(h.x + Math.cos(a) * 15, h.z + Math.sin(a) * 15);
      if (n && n.house !== h) igniteHouse(n.house, true);
    }
    // gelöscht: verrußt, aber es steht noch
    if (h.fire <= 0) {
      burning.splice(i, 1); h.burn = 0; h.heat = 0; h.fire = 0; h.rb = rnd(60, 120); charred.push(h);
      if (h.roofDown) { h.roofDown = false; cityRoofs.setMatrixAt(h.i, h.orig.mr); }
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
    if (Math.random() < .7 * k) fire.emit(b.px + rnd(-3, 3), b.py + rnd(-1, 2), b.pz + rnd(-3, 3), rnd(-1, 1), rnd(4, 8), rnd(-1, 1), rnd(.5, .9), 2.5, 7, BR0, BR1, .9, { rise: 5 });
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
  if (T < safeT) return;
  const d = dragon; d.net = 4.5; d.netHits = (d.netHits || 0) + 1; d.netHitT = 14;
  shake = Math.max(shake, .6); sfx.tone(300, 120, .5, 'sawtooth', .1);
  if (d.netHits >= 3 && Lv.run) { d.netHits = 0; hurtDragon(D.hp * .2); toast('Weiche den Netzen aus!', 2); return; }   // im Level kein sofortiger Absturz
  if (d.netHits >= 3 && !lessonOn()) { d.netHits = 0; toast('Die Netze reißen deinen Drachen zu Boden!', 3); log('Zu viele Netze: Dein Drache stürzt ab. Sabotiere die Drachennetze vorher zu Fuß.'); crash(); return; }
  toast(`Im Netz! (${d.netHits}/3) – Raus aus der Stadt!`, 2);
};
const balloons = [], balloonMat = mat(0x4a2f66, { emissive: 0x14081e }), stripeMat = mat(0xc8191a);
const spawnBalloon = (x, y, z) => {
  const alive = targets.filter(t => !t.dead); if (!alive.length) return;
  const t = pick(alive), g = new R.Group();
  part(g, geo.sph, balloonMat, 0, 9, 0, 5, 6.5, 5); part(g, geo.sph, stripeMat, 0, 9, 0, 5.1, 1.2, 5.1);
  part(g, geo.boxB, M.wood, 0, 0, 0, 2.2, 1.6, 2.2); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) part(g, geo.cyl8, M.dark, x, 1.6, z, .06, 3.4, .06);
  L1(g); scene.add(g);
  const b = { g, x: t.x + rnd(-30, 30), z: t.z + rnd(-30, 30), y: t.base + 8, top: t.base + rnd(70, 105), hp: 30 * CITY.hpMul, cd: rnd(2, 4), dead: false, fall: 0, ph: rnd(0, 6) };
  if (x !== undefined) { b.x = x; b.z = z; b.top = y; b.y = y - 14; b.cd = rnd(3, 7); }
  g.position.set(b.x, b.y, b.z); balloons.push(b); if (x !== undefined) return;
  log('Ballons steigen über der Stadt auf: Sie schießen Netze!');
};
const popBalloon = b => { b.dead = true; burst(b.x, b.y + 9, b.z, 40, 18, true); sfx.boom(.6, 900, .5); earn(8); addXP('d', 15); if (Lv.run) { if (Lv.run.k === 'balloons') Lv.point(); } else toast('Ballon abgeschossen', 1.5); };
const updateDefense = (dt, flying) => {
  const d = dragon, dp = d.pos;
  if (d.netHitT > 0) { d.netHitT -= dt; if (d.netHitT <= 0) d.netHits = 0; }
  netWrap.visible = mode === 'fly' && d.net > 0;
  if (netWrap.visible) { netWrap.position.copy(dp); netWrap.position.y += 2 * D.size; netWrap.scale.setScalar(5 * D.size); netWrap.rotation.y += dt; }
  // Harpunen-Ballisten am Boden
  for (const w of wards) {
    if (w.dead || w.t.dead || w.kind !== 'harpune' || !flying || stunT > 0 || !awake(w.t)) continue;
    const gy = G(w.x, w.z) + 4, dd = Math.hypot(dp.x - w.x, dp.y - gy, dp.z - w.z);
    if (dd < HARPOON.range) { w.cd -= dt; if (w.cd <= 0) { fireGun({ x: w.x, y: gy, z: w.z, t: w.t }, HARPOON); w.cd = HARPOON.cd * rnd(.8, 1.2); } }
  }
  // Ballons bei hohem Alarm
  const want = Lv.run ? balloons.length && 1 : flying && S.alarm > 50 ? 2 + (S.era >= 2 ? 1 : 0) + (S.alarm > 80 ? 1 : 0) : 0;
  if (!Lv.run && balloons.filter(b => !b.dead).length < want && Math.random() < dt * .25) spawnBalloon();
  for (let i = balloons.length - 1; i >= 0; i--) {
    const b = balloons[i];
    if (b.dead) { b.fall += dt; b.y -= dt * (6 + b.fall * 14); b.g.rotation.z += dt; if (Math.random() < .5) fire.emit(b.x, b.y + 9, b.z, rnd(-2, 2), rnd(2, 6), rnd(-2, 2), .8, 3, 8, F0, F1, .9);
      if (b.y < G(b.x, b.z) - 5) { scene.remove(b.g); balloons.splice(i, 1); } else b.g.position.set(b.x, b.y, b.z); continue; }
    if (!want && S.alarm < 25) { b.top += dt * 20; if (b.y > 400) { scene.remove(b.g); balloons.splice(i, 1); continue; } }
    b.y += (b.top - b.y) * Math.min(1, dt * .3); b.x += Math.sin(T * .1 + b.ph) * dt * 3; b.z += Math.cos(T * .13 + b.ph) * dt * 3;
    b.g.position.set(b.x, b.y + Math.sin(T * .8 + b.ph) * .8, b.z);
    if (flying && !b.calm && stunT <= 0 && Math.hypot(dp.x - b.x, dp.y - b.y, dp.z - b.z) < NET.range) { b.cd -= dt; if (b.cd <= 0) { fireGun({ x: b.x, y: b.y, z: b.z, t: null }, NET); b.cd = rnd(2.8, 4.2) * (Lv.run ? 1.8 : 1); } }
  }
};
const updateCombat = (dt, firing) => {
  const dp = dragon.pos, flyingAtCity = mode === 'fly';
  stunT -= dt;
  /* Feuer trifft */
  for (const pt of fire.a) {
    if (pt.l <= 0 || !pt.dmg) continue;
    if (Lv.run && Lv.hit(pt)) { pt.dmg = 0; pt.l = Math.min(pt.l, .12); continue; }
    for (const t of targets) {
      if (t.dead) continue;
      const dx = pt.x - t.x, dz = pt.z - t.z;
      if (dx * dx + dz * dz < 3600) { const sh = inShield(t, pt.x, pt.y, pt.z); if (sh) { if (!t.revealed) reveal(t, false, 'Im Kampf entdeckt'); Story.bounce(sh, pt); pt.dmg = 0; pt.l = Math.min(pt.l, .1); break; } }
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
      if (Math.random() < .7) fire.emit(t.x + rnd(-t.d.r, t.d.r) * .5, t.base + rnd(2, t.d.h), t.z + rnd(-t.d.r, t.d.r) * .5, 0, rnd(4, 9), 0, rnd(.5, 1), 3, 8, BR0, BR1, .9, { rise: 6 });
      if (Math.random() < .4) smoke.emit(t.x, t.base + t.d.h, t.z, rnd(-1, 1), rnd(6, 10), rnd(-1, 1), 3, 6, 22, SM0, SM1, .5, { rise: 2, fin: .1 });
    }
    if (awake(t)) for (const g of t.guns) {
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
    if (Flamme.f) Flamme.schweif(q, dt); else for (let k = 0; k < 3; k++) fire.emit(q.x, q.y, q.z, rnd(-3, 3), rnd(-3, 3), rnd(-3, 3), .5, 4, 1, flameRainbow ? RB0[(T * 9 + k | 0) % 12] : DF0, flameRainbow ? RB1[(T * 9 + k | 0) % 12] : DF1, 1);
    let hit = q.y < G(q.x, q.z) + 1 || b.life <= 0;
    for (const t of targets) if (!t.dead) { const sh = inShield(t, q.x, q.y, q.z); if (sh) { hit = true; sh.last = -9; Story.bounce(sh, q); } else if (Math.hypot(q.x - t.x, q.z - t.z) < t.d.r && q.y < t.base + t.d.h + 2) hit = true; }
    for (const s of ships) if (!s.dead && Math.hypot(q.x - s.x, q.z - s.z) < 9 && q.y < 20) hit = true;
    if (Boss.touch(q.x, q.y, q.z, 10)) hit = true;
    for (const s of balloons) if (!s.dead && Math.hypot(q.x - s.x, q.y - s.y - 6, q.z - s.z) < 9) { hit = true; popBalloon(s); }
    if (hit) { explode(q, 22, 45 + dL() * 4, Flamme.knall(q)); scene.remove(b.m); balls.splice(i, 1); }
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
    if (s.burn > 0) { s.burn -= dt; if (Math.random() < .6) fire.emit(x + rnd(-3, 3), rnd(2, 10), z + rnd(-6, 6), 0, 5, 0, .8, 3, 7, BR0, BR1, .9, { rise: 5 }); }
    if (S.era >= 2 && Math.random() < .2) smoke.emit(x, 12, z, 0, 3, 0, 3, 2, 10, SM0, SM1, .4, { rise: 1, fin: .2 });
  }
};

let camR = 5, camFx = 0, camSide = 0;
const camPiv = new R.Vector3(), camDir = new R.Vector3();
/* Weg vom Blickpunkt zur Kamera frei? Liefert die Entfernung vor dem ersten Hindernis */
const camClear = (dist, pad, st) => {
  for (let t = st; t <= dist + pad; t += st) {
    const x = camPiv.x - camDir.x * t, y = camPiv.y - camDir.y * t, z = camPiv.z - camDir.z * t;
    if (y < surfaceH(x, z) + pad * .8) return Math.max(st, t - pad);
  }
  return dist;
};
const updateCamera = dt => {
  const d = dragon;
  fpHands.visible = false; reins[0].visible = reins[1].visible = false;
  if (Shop.on) { rideView(false); Shop.camera(dt); }
  else if (mode === 'cine') { rideView(false); Cine.camera(dt); }
  else if (mode === 'foot' || (mode === 'msg' && d.state !== 'menu')) {
    rideView(false);
    /* Schulterkamera: steht nie in einer Wand, rückt in engen Gassen näher heran */
    const p = rider.pos, cp = Math.cos(camPitch), sd = .45;
    camPiv.set(p.x + Math.cos(camYaw) * sd, p.y + 1.72, p.z - Math.sin(camYaw) * sd);
    if (boxAt(camPiv.x, camPiv.z)) camPiv.set(p.x, p.y + 1.72, p.z);
    camDir.set(-Math.sin(camYaw) * cp, -Math.sin(camPitch), -Math.cos(camYaw) * cp);
    const free = camClear(camDist, .4, .25);
    camR = free < camR ? free : camR + (free - camR) * Math.min(1, dt * 3);
    camera.position.copy(camPiv).addScaledVector(camDir, -camR);
    camera.lookAt(lookT.copy(camPiv).addScaledVector(camDir, 4));
    rider.g.visible = camR > .9;
  } else if (d.state === 'menu') {
    d.g.updateMatrixWorld();
    d.body.localToWorld(d.eye ? camT.copy(d.eye) : camT.set(0, 2.25, .95));
    camera.position.copy(camT);
    qe.set(d.pitch * .35 - (camera.aspect < 1 ? .38 : .26), d.yaw, d.roll * .8);
    qa.setFromEuler(qe); camera.quaternion.slerp(qa, 1 - Math.exp(-dt * 9));
    camera.updateMatrixWorld();
    rideView(true);
  } else if (mode === 'fly' && S.cam === 'fp') {
    d.g.updateMatrixWorld();
    d.body.localToWorld(d.eye ? camT.copy(d.eye) : camT.set(0, 2.25, .95));
    camera.position.copy(camT);
    qe.set(aimPitch - VIEW_DOWN(), camYaw, d.roll * .45);
    camera.quaternion.setFromEuler(qe);
    camera.updateMatrixWorld();
    rideView(true);
  } else {
    rideView(false);
    /* Verfolgerkamera: dreht ohne Verzögerung mit dem Blick, der Drache sitzt unter der Bildmitte und verdeckt das Ziel nicht */
    const portrait = camera.aspect < 1, back = (12 * d.size + 7) * (portrait ? 1.35 : 1), up = (7.2 * d.size + 3.4) * (portrait ? 1.25 : 1);
    if (mode === 'fly') {
      const pt = aimPitch - VIEW_DOWN(), c = Math.cos(pt);
      camDir.set(-Math.sin(camYaw) * c, Math.sin(pt), -Math.cos(camYaw) * c);
      /* leichtes Nachziehen bei Tempo, damit man die Geschwindigkeit spürt */
      const want = back * (1 + clamp(d.speed / D.speed - .6, 0, 1.4) * .16);
      camFx += (want - camFx) * Math.min(1, dt * 2.5);
      /* beim Feuern rückt die Kamera zur Seite: der Strahl läuft sichtbar vom Maul zum Ziel */
      camSide += ((d.fireOn ? (portrait ? 3.6 : 6.5) * d.size : 0) - camSide) * Math.min(1, dt * 4);
      camPiv.set(d.pos.x + Math.cos(camYaw) * camSide, d.pos.y + up, d.pos.z - Math.sin(camYaw) * camSide);
      const free = camClear(camFx, 1.4, 1.2);
      camR = free < camR ? camR + (free - camR) * Math.min(1, dt * 14) : camR + (free - camR) * Math.min(1, dt * 3);
      camera.position.copy(camPiv).addScaledVector(camDir, -camR);
      camera.lookAt(lookT.copy(camPiv).addScaledVector(camDir, 60));
    } else { /* Absturz */
      camera.position.lerp(camT.set(d.pos.x + Math.sin(camYaw) * back, d.pos.y + up * 2, d.pos.z + Math.cos(camYaw) * back), 1 - Math.exp(-dt * 3));
      const cg = G(camera.position.x, camera.position.z) + 2; if (camera.position.y < cg) camera.position.y = cg;
      camera.lookAt(d.pos);
    }
  }
  if (shake > 0) { shake -= dt; camera.position.x += rnd(-shake, shake) * .6; camera.position.y += rnd(-shake, shake) * .6; }
  let fov = mode === 'fly' ? 66 + clamp((d.speed - D.speed) * .35, 0, 14) : 60;
  // Hochformat/schmale Bildschirme: Sichtfeld weiten, damit seitlich genug zu sehen ist
  const fpView = (mode === 'fly' || d.state === 'menu') && S.cam === 'fp' && d.state !== 'menu';
  if (fpView) fov = camera.aspect < 1 ? 80 : 68;
  else if (camera.aspect < 1.5) fov = Math.min(100, 2 * Math.atan(Math.tan(fov * Math.PI / 360) * 1.5 / camera.aspect) * 180 / Math.PI);
  if (Shop.on) fov = Shop.fov;
  if (mode !== 'cine' && Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); }
  const sc = renderer.domElement.height / 2 / Math.tan(camera.fov * Math.PI / 360);
  fire.m.uniforms.scale.value = smoke.m.uniforms.scale.value = lanterns.m.uniforms.scale.value = sc;
  stars.position.copy(camera.position); sky.position.copy(camera.position); cullFields(camera.position, camera.position.y - G(camera.position.x, camera.position.z) > 35 ? .7 : 1);
  for (const t of targets) for (const g of t.guns) if (!g.dead) g.m.visible = g.m.position.distanceTo(camera.position) < 420;
};

const updateHUD = (dt, firing) => {
  const L = dL();
  ui.dl.textContent = `Drache · Stufe ${L}${S.wounded > 0 ? ` · verletzt (${Math.ceil(S.wounded)} s)` : ''}`;
  bar(ui.bhp, S.dhp / D.hp); bar(ui.bst, S.dst / D.st); bar(ui.bfi, S.dfire / D.fire); bar(ui.bxp, lvlFrac(S.dxp, 80));
  ui.bfi.style.opacity = fireLock ? .4 : 1;
  ui.rl.textContent = `Reiter · Stufe ${rL()}${S.disguise > 0 ? ' · verkleidet' : ''}${S.faceKnown ? ' · Gesicht bekannt' : ''}`;
  bar(ui.rxp, lvlFrac(S.rxp, 50));
  ui.gold.textContent = `${S.gold} Gold${S.helper ? ` · Informant ${Math.round(S.helper.loyal)} %` : ''}`;
  { const g = `${S.gold} Gold`; if (ui.goldh.textContent !== g) ui.goldh.textContent = g; }
  ui.city.textContent = `${CITY.name} · ${ERAS[S.era]}`;
  bar(ui.erab, S.era >= 3 ? 1 : S.eraP); ui.eran.textContent = S.era >= 3 ? 'Höchste Stufe erreicht' : `Nächstes Zeitalter: ${ERAS[S.era + 1]}`;
  bar(ui.alarmb, S.alarm / 100); $('rp').hidden = S.alarm < 1;
  const dead = targets.filter(t => t.dead).length, known = targets.filter(t => t.revealed || t.dead).length;
  ui.found.textContent = `Stützpunkte: ${known} von ${targets.length} bekannt · ${dead} zerstört`;
  const sv = mode === 'foot' && (S.susp > 1 || S.hunted);
  ui.susp.classList.toggle('on', sv); bar(ui.suspb, S.hunted ? grabT : S.susp / 100);
  ui.suspl.textContent = S.hunted ? grabT > .05 ? 'Sie halten dich fest!' : 'Lauf!' : 'Eine Wache sieht dich';
  ui.susp.classList.toggle('hot', S.hunted || S.susp > 60);
  /* Hinweise: nur, was man sonst nicht sieht */
  context = findContext();
  let h = hintMsg; hintMsg = '';
  if (!h && mode === 'foot') {
    if (sab) h = 'Der Schild geht aus …';
    else if (S.wounded > 0 && nearDragon(rider.pos)) h = `Dein Drache ruht sich aus (${Math.ceil(S.wounded)} s)`;
    else if (S.hunted) h = grabT > .05 ? 'Reiß dich los: weiterlaufen!' : 'Lauf weg oder ruf deinen Drachen!';
    else if (S.susp > 8 && npcs.some(n => n.sees)) h = 'Raus aus dem Staub!';
    else if (obsTarget && on('spy')) h = `Du spähst aus: ${obsTarget.revealed ? obsTarget.name : 'verdächtiges Gebäude'}`;
  }
  if (!h && !coarse) h = context ? `<b>E</b> ${context.label}` : mode === 'foot' && obsTarget ? '<b>Q</b> halten: ausspähen' : mode === 'foot' && dragon.state === 'landed' && rider.pos.distanceTo(dragon.pos) > 40 ? '<b>F</b> Drache rufen' : '';
  if (ui.hint._h !== h) { ui.hint._h = h; ui.hint.innerHTML = h; }
  ui.prog.classList.toggle('on', mode === 'foot' && (!!sab || (!coarse && obsP > 0))); bar(ui.progb, sab ? sab.t : obsP);
  /* Drachenwerte im Flug oder wenn er angeschlagen ist, Gold zu Fuß */
  ui.hud.classList.toggle('fly', mode === 'fly'); ui.hud.classList.toggle('hurt', mode !== 'fly' && S.dhp < D.hp * .98);
  lvHud.update(); updateGoal(dt); if (ui.goalT.textContent !== goal.text) ui.goalT.textContent = goal.text;
  Steps.update(); Tips.update(dt); Marks.update();
  hurtFlash -= dt; ui.hurt.style.opacity = hurtFlash > 0 ? 1 : mode === 'foot' && grabT > .02 ? grabT : mode === 'fly' && S.dhp < D.hp * .25 ? .45 : 0;
  drawMini();
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) ui.toast.classList.remove('on'); }
  if (dlgOpen && mode === 'foot') { const w = dlgOpen.who === 'm' ? merchant : dlgOpen.who === 'i' ? informant : null; if (w && Math.hypot(rider.pos.x - w.x, rider.pos.z - w.z) > 9) closeDialog(); }
  updateButtons();
};

const step = dt => {
  T += dt;
  pollPad(dt);
  updateTime(dt); skinU.skT.value += dt; kitTick(dt); artTick(dt, camera.position.distanceToSquared(dragon.pos) < 3e4);
  let firing = false;
  if (mode !== 'menu') updateCity(dt);
  if (playing()) keyLook(dt);
  if (mode === 'fly') firing = updateFly(dt);
  else if (mode === 'foot') updateFoot(dt);
  if (mode !== 'fly') { sfx.set(sfx.fireG, 0); dragonAI(dt); }
  if (mode === 'cine' && rider.g.visible) riderPose(dt, 0);
  Cine.update(dt); Story.update(dt); Lv.update(dt); if (Shop.on) Shop.update(dt);
  animateDragon(dt, firing || Shop.fire);
  updateNPCs(dt);
  updateCombat(dt, firing);
  for (const g of gulls) { g.a += dt * g.s * .6; g.m.position.set(g.cx + Math.cos(g.a) * g.r, g.y + Math.sin(T + g.r) * 2, g.cz + Math.sin(g.a) * g.r); g.m.rotation.set(Math.sin(T * 6 + g.r) * .3, -g.a + (g.s > 0 ? Math.PI : 0), 0); }
  fire.update(dt); smoke.update(dt); Flamme.update(dt);
  WU.uTime.value += dt; tufts.update(mode === 'fly' ? dragon.pos : rider.pos, (mode !== 'menu' || Shop.on) && (mode !== 'fly' || dragon.pos.y - G(dragon.pos.x, dragon.pos.z) < 26));
  water.material.uniforms.time.value += dt * .6; foam.uniforms.time.value += dt;
  updateCamera(dt);
  // Dauergeräusche (Wind, Meer) sind aus, bis eigene Tonaufnahmen kommen
  if (mode !== 'menu') { updateHUD(dt, firing); saveT -= dt; if (saveT <= 0) { saveT = 15; save(); } }
};
const frame = now => {
  requestAnimationFrame(frame);
  const ms = now - last, dt = Math.min(ms / 1000, .05); last = now; dyn.frame(ms);
  if (!paused && !mapHold) step(dt);
  renderFrame(mode === 'cine' ? Cine.focus : mode === 'fly' || mode === 'crash' || dragon.state === 'menu' ? dragon.pos : rider.pos, lastNight);
};

/* Startbild: Ritt über die Stadt bei Sonnenuntergang */
for (let i = 0; i < (coarse ? 32 : 44); i++) makeNPC('civ');
dragon.state = 'menu'; dragon.pos.set(CITY.menuStart[0], CITY.menuStart[1], CITY.menuStart[2]); dragon.yaw = CITY.menuStart[3]; dragon.speed = 32; S.cam = 'fp';
requestAnimationFrame(frame);
