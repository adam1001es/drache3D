/* Drache 3D – Orientierung: Zielpunkt und Zielhilfe, Auftrag in drei Zeichen, Wegmarken im Bild, vorgemachte Gesten */

/* ---------- Zielen ----------
   aim.p ist der Punkt unter der Bildmitte; steht ein Gegner nah genug daran, rastet die Zielhilfe auf ihm ein. */
const aim = { p: new R.Vector3(), dir: new R.Vector3(), lock: null, dist: 999, near: false };
const FIRE_REACH = 60;
const lockList = [];
const updateAim = dt => {
  const o = camera.position, dir = camera.getWorldDirection(aim.dir), d = dragon;
  /* Strahl durch die Bildmitte bis Boden, Dach oder Stützpunkt */
  const t0 = S.cam === 'fp' ? 4 : o.distanceTo(d.pos) * .9;
  let t = t0, hit = 300;
  while (t < 300) {
    const x = o.x + dir.x * t, y = o.y + dir.y * t, z = o.z + dir.z * t;
    if (y < surfaceH(x, z) || targets.some(q => !q.dead && y < q.base + q.d.h * .85 && (x - q.x) ** 2 + (z - q.z) ** 2 < (q.d.r * .7) ** 2)) { hit = t; break; }
    t += 1.5 + t * .02;
  }
  aim.p.copy(o).addScaledVector(dir, hit);
  /* Zielhilfe */
  lockList.length = 0;
  if (OPT.assist) {
    for (const q of targets) if (!q.dead && awake(q)) {
      if (Math.hypot(q.x - d.pos.x, q.z - d.pos.z) < 190) lockList.push({ o: q, x: q.x, y: q.base + q.d.h * .5, z: q.z, r: q.d.r * .7, name: q.revealed ? q.name : 'Unbekannter Stützpunkt', hp: q.hp / q.max, ward: q.ward && !q.ward.dead, w: 1 });
      for (const g of q.guns) if (!g.dead) lockList.push({ o: g, x: g.x, y: g.y, z: g.z, r: 2, name: ERA_GUN[S.era].name.replace(/n$/, ''), hp: g.hp / 70, w: .55 });
    }
    for (const b of balloons) if (!b.dead) lockList.push({ o: b, x: b.x, y: b.y + 6, z: b.z, r: 6, name: 'Fesselballon', w: .6 });
    for (const s of ships) if (!s.dead) lockList.push({ o: s, x: s.x, y: 5, z: s.z, r: 8, name: 'Versorgungsschiff', hp: s.hp / (s.max || 40), w: .8 });
    if (Lv.run) Lv.lock(lockList);
  }
  let best = null, bs = 1;
  for (const q of lockList) {
    const x = q.x - o.x, y = q.y - o.y, z = q.z - o.z, l = Math.hypot(x, y, z), f = (x * dir.x + y * dir.y + z * dir.z) / l;
    if (l > 210 || f < .9) continue;
    const ang = Math.max(0, Math.acos(Math.min(1, f)) - Math.atan2(q.r, l)), lim = (coarse ? .13 : .07) * (aim.lock && aim.lock.o === q.o ? 1.5 : 1);
    const sc = ang / lim * q.w + l / 900;
    if (ang < lim && sc < bs) { bs = sc; best = q; }
  }
  aim.lock = best;
  if (best) {
    aim.p.set(best.x, best.y, best.z);
    /* Beim Feuern zieht der Blick auf dem Handy sanft zum Ziel mit */
    if (on('fire') && !look.mouse && d.pos.distanceTo(aim.p) < 130) {
      const x = best.x - o.x, y = best.y - o.y, z = best.z - o.z, k = Math.min(1, dt * (look.drag && look.idle < .1 ? .5 : 1.8));
      camYaw += wrapA(Math.atan2(-x, -z) - camYaw) * k;
      aimPitch += clamp(Math.atan2(y, Math.hypot(x, z)) + VIEW_DOWN() - aimPitch, -.6, .6) * k;
    }
  }
  aim.dist = d.pos.distanceTo(aim.p); aim.near = aim.dist < FIRE_REACH + D.size * 6;
};
/* Die Kamera schaut im Flug etwas nach unten auf die Stadt; Geradeausflug bleibt trotzdem waagrecht */
const VIEW_DOWN = () => S.cam === 'fp' ? (camera.aspect < 1 ? .3 : .2) : (camera.aspect < 1 ? .24 : .19);

/* ---------- Auftrag ----------
   Drei Schritte je Stützpunkt, überall mit demselben Zeichen: 0 Auge (finden), 1 Schild aus (Kristall ausschalten), 2 Flamme (abbrennen); dazu höchstens drei Worte */
const goal = { text: '', x: 0, y: 0, z: 0, on: false, t: 0, step: 0, tg: null, icon: 'eye', mount: false, word: '' };
const STEP_IC = ['eye', 'shield', 'fire'];
const updateGoal = dt => {
  goal.t -= dt; if (goal.t > 0) return; goal.t = .3;
  const me = mode === 'fly' ? dragon.pos : rider.pos, foot = mode === 'foot', dist = q => Math.hypot(q.x - me.x, q.z - me.z);
  const set = (text, x, y, z, icon) => { goal.text = text; goal.on = x !== undefined; goal.x = x; goal.y = y; goal.z = z; goal.icon = icon; };
  goal.mount = false;
  if (Lv.run && Lv.goal(set, me, foot)) return;
  const open = Lv.run ? Lv.open() : targets.filter(t => !t.dead && awake(t));
  if (!open.length) { goal.tg = null; goal.step = 3; const N = CITY.next && CITIES[CITY.next]; set(N ? `${CITY.name} ist frei. Pause öffnen, um nach ${N.name} zu reisen` : 'Alle Städte sind frei'); return; }
  /* gewähltes Ziel, sonst das nächste; ein angefangenes Ziel bleibt, bis ein anderes deutlich näher liegt */
  let t = open.find(q => q.id === S.track);
  if (!t) { const n = open.reduce((a, b) => dist(a) <= dist(b) ? a : b), c = goal.tg; t = c && open.includes(c) && (c.ward && c.ward.dead || dist(n) > dist(c) * .55) ? c : n; }
  const atWard = t.ward && !t.ward.dead && Math.hypot(t.ward.px - me.x, t.ward.pz - me.z) < 45;   // schon beim Kristall: nicht mehr suchen lassen
  goal.tg = t; goal.step = !t.revealed && !atWard ? 0 : t.ward && !t.ward.dead ? 1 : 2;
  let gx = t.x, gz = t.z, gy = t.base + t.d.h + 15, text;
  if (goal.step === 0) { text = foot ? 'Finde den Stützpunkt' : 'Folge der Kette'; goal.word = ''; }
  else if (goal.step === 1) { gx = t.ward.px; gz = t.ward.pz; gy = G(gx, gz) + (foot ? 8 : 12); text = 'Schild ausschalten'; goal.word = foot ? 'Ausschalten' : 'Hier landen'; }
  else { gy = t.base + t.d.h + 6; text = 'Abbrennen'; goal.word = ''; }
  /* Zu Fuß: für weite Wege und fürs Feuer erst zum Drachen */
  if (foot && dragon.state === 'landed' && !(S.wounded > 0) && (goal.step === 2 || Math.hypot(gx - me.x, gz - me.z) > 170)) { const p = dragon.pos; set('Auf den Drachen', p.x, p.y + 5 + 5 * D.size, p.z, 'mount'); goal.mount = true; goal.word = ''; }
  else set(text, gx, gy, gz, STEP_IC[goal.step]);
};
/* Welcher Knopf bringt mich jetzt weiter? Er leuchtet. */
const nextButton = () => {
  if (!playing() || dlgOpen || !goal.on) return '';
  const c = context, d = Math.hypot(goal.x - (mode === 'fly' ? dragon.pos.x : rider.pos.x), goal.z - (mode === 'fly' ? dragon.pos.z : rider.pos.z));
  if (mode === 'foot') {
    if (S.hunted) return c && c.icon === 'mount' ? 'act' : 'call';
    if (c && (c.icon === 'shield' || goal.mount && c.icon === 'mount')) return 'act';
    if (goal.mount && !c && d > 30) return 'call';
    return goal.step === 0 && obsTarget ? 'spy' : '';
  }
  if (goal.step === 1) return d < 75 && c && c.icon === 'land' ? 'act' : '';
  return goal.step === 2 && aim.lock && aim.lock.o === goal.tg && aim.near && !on('fire') ? 'fire' : '';
};
/* Anzeige oben links: drei Zeichen und darunter eine Kette je Stützpunkt */
const Steps = (() => {
  const a = $('steps'), b = $('chains'); let st = -1, key = '', nb = '';
  a.innerHTML = STEP_IC.map(k => `<span class="sp">${svg(k)}</span>`).join('<i></i>');
  b.innerHTML = linkOf.map(() => '<svg viewBox="0 0 26 14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 3H7a4 4 0 0 0 0 8h5"/><path d="M14 3h5a4 4 0 0 1 0 8h-5"/><path class="m" d="M9 7h8"/></svg>').join('');
  return {
    update() {
      if (goal.step !== st) {
        const was = st; st = goal.step; a.hidden = st > 2;
        [...a.querySelectorAll('.sp')].forEach((e, i) => { e.classList.toggle('on', i === st); e.classList.toggle('ok', i < st); });
        if (was >= 0 && st > was && st < 3) { sfx.tone(620, 930, .22, 'triangle', .08); buzz(15); }
      }
      const n = linkOf.filter(l => !l.t.dead).length, k = n + '/' + NC;
      if (k !== key) { key = k; [...b.children].forEach((e, i) => e.classList.toggle('cut', i < NC - n)); b.setAttribute('aria-label', `${NC - n} von ${NC} Ketten gesprengt`); }
      const x = nextButton(); if (x !== nb) { if (TB[nb]) TB[nb].el.classList.remove('next'); if (TB[x]) TB[x].el.classList.add('next'); nb = x; }
    }
  };
})();

/* ---------- Wegmarken ---------- */
const Marks = (() => {
  const box = $('marks'), pool = {}, v = new R.Vector3();
  const get = (id, cls) => pool[id] || (() => { const e = document.createElement('div'); e.className = 'mk ' + cls; e.innerHTML = '<i></i><u></u><span></span>'; box.append(e); return pool[id] = { e, i: e.firstChild, u: e.children[1], s: e.lastChild, t: '', ic: '', used: 0 }; })();
  let n = 0;
  const put = (id, cls, x, y, z, text, edge, icon) => {
    v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
    const behind = v.z > -1; v.applyMatrix4(camera.projectionMatrix);
    let sx = v.x, sy = v.y; if (behind) { sx = -sx; sy = -Math.abs(sy) - 1; }
    const W = innerWidth, Hh = innerHeight, off = behind || Math.abs(sx) > .9 || Math.abs(sy) > .82;
    if (off && !edge) return;
    let rot = 0;
    /* am Rand entlang, aber nie unter den Knöpfen */
    if (off) { const po = W < Hh, bt = coarse ? (po ? .1 : .38) : .6, bs = coarse ? (po ? .62 : .58) : .86, right = (sx > 0) !== OPT.left; rot = Math.atan2(sx * W, sy * Hh); const k = Math.min((right ? bs : .86) / Math.max(.001, Math.abs(sx)), (sy > 0 ? .5 : bt) / Math.max(.001, Math.abs(sy))); sx *= k; sy *= k; }
    const m = get(id, cls); m.used = n;
    m.e.classList.toggle('off', off);
    m.e.style.transform = `translate(${(sx * .5 + .5) * W}px,${(-sy * .5 + .5) * Hh}px)`;
    m.i.style.transform = off ? `rotate(${rot}rad)` : '';
    if (icon && m.ic !== icon) { m.ic = icon; m.u.innerHTML = svg(icon); }
    if (m.t !== text) { m.t = text; m.s.textContent = text; }
    if (m.e.hidden) m.e.hidden = false;
  };
  const lk = $('lock'), lkN = lk.querySelector('b'), lkH = lk.querySelector('i');
  return {
    update() {
      n++;
      const show1 = playing() && !dlgOpen;
      if (show1) {
        const me = mode === 'fly' ? dragon.pos : rider.pos, foot = mode === 'foot', dist = (x, z) => Math.hypot(x - me.x, z - me.z);
        const m = x => x < 1000 ? Math.round(x / 5) * 5 + ' m' : (x / 1000).toFixed(1) + ' km';
        if (goal.on && !(goal.step === 2 && aim.lock && mode === 'fly' && dist(goal.x, goal.z) < 60)) { const gd = dist(goal.x, goal.z); if (gd > (goal.mount ? 4 : 7)) put('goal', 'goal', goal.x, goal.y, goal.z, (goal.word && gd < 220 ? goal.word + ' · ' : '') + m(gd), true, goal.icon); }
        for (const t of targets) if (t.revealed && !t.dead && t !== goal.tg && dist(t.x, t.z) < 700 && !(aim.lock && aim.lock.o === t)) put('t' + t.id, 'foe', t.x, t.base + t.d.h + 6, t.z, dist(t.x, t.z) < 260 ? t.name : '');
        if (foot) {
          /* Wachen, die dich sehen (?), jagen (!) oder schlafen */
          for (let i = 0; i < npcs.length; i++) { const q = npcs[i]; if (q.kind !== 'guard' || dist(q.x, q.z) > 60) continue; const y = G(q.x, q.z);
            if (q.asleep) put('z' + i, 'zzz', q.x, y + 1.6, q.z, 'z z z'); else if (q.state === 'chase') put('x' + i, 'see hot', q.x, y + 2.9, q.z, '!', true); else if (q.sees) put('q' + i, 'see', q.x, y + 2.9, q.z, '?', true); }
          if (dist(merchant.x, merchant.z) < 130) put('m', 'npc', merchant.x, G(merchant.x, merchant.z) + 3.6, merchant.z, 'Händler');
          if (S.informantAway <= 0 && dist(informant.x, informant.z) < 130) put('i', 'npc', informant.x, G(informant.x, informant.z) + 3, informant.z, 'Informant');
        }
      }
      for (const k in pool) if (pool[k].used !== n && !pool[k].e.hidden) pool[k].e.hidden = true;
      /* Zielrahmen */
      const L = show1 && mode === 'fly' && aim.lock;
      if (lk.hidden === !!L) lk.hidden = !L;
      if (L) {
        v.set(L.x, L.y, L.z).project(camera);
        const px = (v.x * .5 + .5) * innerWidth, py = (-v.y * .5 + .5) * innerHeight;
        const dd = camera.position.distanceTo(aim.p), sz = clamp(L.r * 2.2 / dd / Math.tan(camera.fov * Math.PI / 360) * innerHeight * .5, 34, 150);
        lk.style.transform = `translate(${px}px,${py}px)`; lk.style.setProperty('--s', sz + 'px'); lk.classList.toggle('hot', aim.near); lk.classList.toggle('ward', !!L.ward);
        lkN.style.opacity = toastT > .4 ? 0 : 1; const nm = L.name; if (lkN.textContent !== nm) lkN.textContent = nm;
        lkH.style.transform = `scaleX(${clamp(L.hp === undefined ? 1 : L.hp, 0, 1)})`;
      }
      ui.cross.classList.toggle('on', !!(show1 && mode === 'fly')); ui.cross.classList.toggle('hot', aim.near);
    }
  };
})();

/* ---------- Einführung: Gesten vormachen statt beschreiben; erledigt wird jede durch Tun ---------- */
const Tips = (() => {
  const KEY = 'drache3d-tips2', el = $('coach');
  let i = 0, st = null, wait = .9;
  try { i = +localStorage.getItem(KEY) || 0; } catch (e) {}
  const cap = (...k) => k.map(x => `<kbd>${x}</kbd>`).join(''), thumb = '<b class="th"></b>', mouse = '<svg class="ms" viewBox="0 0 40 56" fill="none" stroke="currentColor" stroke-width="3"><rect x="4" y="4" width="32" height="48" rx="16"/><path d="M20 14v8" stroke-linecap="round"/></svg>';
  const mv = coarse ? `<div class="gs mv"><u></u>${thumb}</div>` : `<div class="gs kb"><div>${cap('W')}</div><div>${cap('A', 'S', 'D')}</div></div>`;
  const lk = coarse ? `<div class="gs lk"><u></u>${thumb}</div>` : `<div class="gs mo">${mouse}</div>`;
  const STEPS = [
    { m: 'foot', h: mv, l: 'Links schieben: laufen', ini: () => ({ x: rider.pos.x, z: rider.pos.z }), ok: s => Math.hypot(rider.pos.x - s.x, rider.pos.z - s.z) > 2.5 || mode === 'fly' },
    { m: 'foot', h: lk, l: 'Rechts ziehen: umsehen', ini: () => ({ m: look.moved || 0 }), ok: s => (look.moved || 0) - s.m > 90 || mode === 'fly' },
    { m: 'fly', h: mv, l: 'Links schieben: fliegen', ini: () => ({ d: 0 }), ok: (s, dt) => (s.d += dragon.speed * dt) > 70 },
    { m: 'fly', h: lk, l: 'Rechts ziehen: lenken', ini: () => ({ m: look.moved || 0 }), ok: s => (look.moved || 0) - s.m > 160 }
  ];
  const hide = () => { if (!el.hidden) el.hidden = true; };
  const next = () => { i++; st = null; wait = .5; hide(); try { localStorage.setItem(KEY, i); } catch (e) {} };
  return {
    get active() { return i < STEPS.length; },
    restart() { i = 0; st = null; try { localStorage.removeItem(KEY); } catch (e) {} },
    update(dt) {
      ROOT.classList.toggle('learn', i < STEPS.length || lessonOn());
      const s = STEPS[i]; if (!s || dlgOpen || !playing()) { hide(); return; }
      if (wait > 0) { wait -= dt; return; }
      if (s.m !== mode && !st) { hide(); if (mode === 'fly' && s.m === 'foot') next(); return; }
      if (!st) { st = s.ini(); el.innerHTML = s.h; el.setAttribute('aria-label', s.l); el.hidden = false; }
      if (s.ok(st, dt)) { buzz(12); next(); }
    }
  };
})();
