/* Drache 3D – Orientierung: Zielpunkt und Zielhilfe, Auftrag, Wegmarken im Bild, Einführung */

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
    for (const q of targets) if (!q.dead) {
      if (Math.hypot(q.x - d.pos.x, q.z - d.pos.z) < 190) lockList.push({ o: q, x: q.x, y: q.base + q.d.h * .5, z: q.z, r: q.d.r * .7, name: q.revealed ? q.name : 'Unbekannter Stützpunkt', hp: q.hp / q.max, ward: q.ward && !q.ward.dead, w: 1 });
      for (const g of q.guns) if (!g.dead) lockList.push({ o: g, x: g.x, y: g.y, z: g.z, r: 2, name: ERA_GUN[S.era].name.replace(/n$/, ''), hp: g.hp / 70, w: .55 });
    }
    for (const b of balloons) if (!b.dead) lockList.push({ o: b, x: b.x, y: b.y + 6, z: b.z, r: 6, name: 'Fesselballon', w: .6 });
    for (const s of ships) if (!s.dead) lockList.push({ o: s, x: s.x, y: 5, z: s.z, r: 8, name: 'Versorgungsschiff', hp: s.hp / 40, w: .8 });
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

/* ---------- Auftrag ---------- */
const goal = { text: '', x: 0, y: 0, z: 0, on: false, t: 0 };
const updateGoal = dt => {
  goal.t -= dt; if (goal.t > 0) return; goal.t = .4;
  const me = mode === 'fly' ? dragon.pos : rider.pos, foot = mode === 'foot';
  const set = (text, x, y, z) => { goal.text = text; goal.on = x !== undefined; goal.x = x; goal.y = y; goal.z = z; };
  if (targets.every(t => t.dead)) { const N = CITY.next && CITIES[CITY.next]; set(N ? `${CITY.name} ist frei. Pause öffnen, um nach ${N.name} zu reisen` : 'Alle Städte sind frei'); return; }
  const known = targets.filter(t => t.revealed && !t.dead);
  let t = known.find(q => q.id === S.track);
  if (!t && known.length) t = known.reduce((a, b) => Math.hypot(a.x - me.x, a.z - me.z) <= Math.hypot(b.x - me.x, b.z - me.z) ? a : b);
  let gx, gz, gy, text;
  if (!t) { [gx, gz] = CITY.center; gy = G(gx, gz) + 40; text = foot && cityD(me.x, me.z) < .1 ? 'Flieg zur Stadt und such die Stützpunkte' : 'Such die Stützpunkte: überfliegen oder ausspähen'; }
  else if (t.ward && !t.ward.dead) { gx = t.ward.x; gz = t.ward.z; gy = G(gx, gz) + 9; text = `Sabotiere zu Fuß: ${t.ward.name}`; if (!foot && Math.hypot(gx - me.x, gz - me.z) < 90) text = `Lande in der Nähe: ${t.ward.name}`; }
  else { gx = t.x; gz = t.z; gy = t.base + t.d.h + 6; text = `Brenn nieder: ${t.name}`; }
  /* Weit weg und zu Fuß: erst zum Drachen */
  if (foot && dragon.state === 'landed' && Math.hypot(gx - me.x, gz - me.z) > 170 && !(S.wounded > 0)) { const p = dragon.pos; set(text, p.x, p.y + 9, p.z); goal.mount = true; }
  else { set(text, gx, gy, gz); goal.mount = false; }
};

/* ---------- Wegmarken ---------- */
const Marks = (() => {
  const box = $('marks'), pool = {}, v = new R.Vector3();
  const get = (id, cls) => pool[id] || (() => { const e = document.createElement('div'); e.className = 'mk ' + cls; e.innerHTML = '<i></i><span></span>'; box.append(e); return pool[id] = { e, i: e.firstChild, s: e.lastChild, t: '', used: 0 }; })();
  let n = 0;
  const put = (id, cls, x, y, z, text, edge) => {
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
        if (goal.on && !(aim.lock && mode === 'fly' && dist(goal.x, goal.z) < 60)) { const gd = dist(goal.x, goal.z); if (gd > 9) put('goal', 'goal', goal.x, goal.y, goal.z, goal.mount ? 'Drache' : m(gd), true); }
        for (const t of targets) if (t.revealed && !t.dead && dist(t.x, t.z) < 700 && !(aim.lock && aim.lock.o === t)) put('t' + t.id, 'foe', t.x, t.base + t.d.h + 6, t.z, dist(t.x, t.z) < 260 ? t.name : '');
        if (foot) {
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
        lkN.style.opacity = toastT > .4 ? 0 : 1; const nm = L.ward ? L.name + ' · Schutzbann' : L.name; if (lkN.textContent !== nm) lkN.textContent = nm;
        lkH.style.transform = `scaleX(${clamp(L.hp === undefined ? 1 : L.hp, 0, 1)})`;
      }
      ui.cross.classList.toggle('on', !!(show1 && mode === 'fly')); ui.cross.classList.toggle('hot', aim.near);
    }
  };
})();

/* ---------- Einführung: ein Schritt nach dem anderen, erledigt wird er durch Tun ---------- */
const Tips = (() => {
  const KEY = 'drache3d-tips', el = $('tip'), tx = $('tipT');
  let i = 0, st = null, wait = 2.6;
  try { i = +localStorage.getItem(KEY) || 0; } catch (e) {}
  const C2 = (a, b) => coarse ? a : b;
  const STEPS = [
    { m: 'foot', t: C2('Links schieben, um zu laufen. Rechts ziehen, um dich umzusehen.', 'Mit W A S D laufen. Ins Bild klicken und mit der Maus umsehen.'), ini: () => ({ x: rider.pos.x, z: rider.pos.z }), ok: s => Math.hypot(rider.pos.x - s.x, rider.pos.z - s.z) > 3 },
    { m: 'foot', t: C2('Geh zu deinem Drachen und tippe auf Aufsteigen.', 'Geh zu deinem Drachen und drück E.'), ok: () => mode === 'fly' },
    { m: 'fly', t: C2('Links nach vorn schieben: Der Drache fliegt. Loslassen: Er schwebt.', 'W halten: Der Drache fliegt. Loslassen: Er schwebt.'), ini: () => ({ d: 0 }), ok: (s, dt) => (s.d += dragon.speed * dt) > 130 },
    { m: 'fly', t: C2('Rechts ziehen: Er fliegt, wohin du schaust. Hoch schauen heißt steigen.', 'Er fliegt, wohin du schaust. Leertaste steigt, C sinkt.'), ini: () => ({ m: look.moved || 0 }), ok: s => (look.moved || 0) - s.m > 420 },
    { m: 'fly', t: C2('Halte den Feuerknopf und zieh den Daumen: So zielst du beim Speien.', 'Linke Maustaste oder F: Feuer. Gezielt wird mit der Bildmitte.'), ini: () => ({ f: 0 }), ok: (s, dt) => (s.f += on('fire') ? dt : 0) > 1.2 },
    { m: 'fly', t: C2('Die goldene Raute zeigt dein Ziel. Zum Landen tippe auf Landen.', 'Die goldene Raute zeigt dein Ziel. Mit E landest du.'), ok: () => mode === 'foot' },
    { m: 'foot', t: 'Zu Fuß sabotierst du die Schutzanlagen. Bleib aus den gelben Sichtkegeln der Wachen.', ini: () => ({ t: 0 }), ok: (s, dt) => (s.t += dt) > 9 }
  ];
  const hide = () => { if (!el.hidden) el.hidden = true; };
  const next = () => { i++; st = null; wait = .7; hide(); try { localStorage.setItem(KEY, i); } catch (e) {} };
  $('tipX').addEventListener('pointerdown', e => { e.stopPropagation(); i = STEPS.length - 1; next(); });
  return {
    get active() { return i < STEPS.length; },
    restart() { i = 0; st = null; try { localStorage.removeItem(KEY); } catch (e) {} },
    update(dt) {
      ROOT.classList.toggle('learn', i < STEPS.length);
      const s = STEPS[i]; if (!s || dlgOpen || !playing()) { hide(); return; }
      if (wait > 0) { wait -= dt; return; }
      if (s.m !== mode && !(st && s.ok(st, dt))) { hide(); return; }
      if (!st) { st = s.ini ? s.ini() : {}; tx.textContent = s.t; el.hidden = false; }
      if (el.hidden && s.m === mode) { tx.textContent = s.t; el.hidden = false; }
      if (s.ok(st, dt)) { buzz(12); next(); }
    }
  };
})();
