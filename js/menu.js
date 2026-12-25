/* Drache 3D – Levelkarte, Ergebnis und Laden für das Aussehen */

const starRow = (n, k = 3) => Array.from({ length: k }, (_, i) => `<i class="${i < n ? 'on' : ''}">${svg('star')}</i>`).join('');
const lvUi = (() => {
  const mk = (id, h) => { const e = document.createElement('div'); e.id = id; e.className = 'screen'; e.hidden = true; e.innerHTML = h; document.body.append(e); return e; };
  const map = mk('lvm', '<header><h2>Levels</h2><span class="cnt st"></span><span class="cnt go"></span><button class="x" aria-label="Schließen">×</button></header><div class="scr"></div>');
  const sheet = mk('lvd', '<div class="card"></div>'), res = mk('lvr', '<div class="card"></div>');
  const scr = map.querySelector('.scr'), card = sheet.firstChild, rc = res.firstChild; let cols = 0;
  const crit = (l, st = P.stars[l.id] || 0) => `<div class="crit">${lvStars(l).map((q, i) => `<div class="${i < st ? 'on' : ''}"><i>${svg('star')}</i><span>${q[1]}</span></div>`).join('')}</div>`;
  /* Schlangenweg: die Verbindung zeigt, wohin es weitergeht */
  const build = () => {
    cols = innerWidth < innerHeight ? 3 : innerWidth > 980 ? 6 : 4;
    map.querySelector('.st').innerHTML = svg('star') + `${starSum()} / ${LV_ALL.length * 3}`; map.querySelector('.go').innerHTML = svg('coin') + P.gold;
    scr.innerHTML = CITY_ORDER.map(c => {
      const L = LEVELS[c];
      return `<section style="background-image:linear-gradient(180deg,#100e18 0,rgba(16,14,24,.5) 18%,rgba(16,14,24,.6) 80%,#100e18),url(assets/karte/${c}.jpg)"><h3>${CITIES[c].name}<small>${svg('star')}${starSum(c)} / ${L.length * 3}</small></h3><div class="path" style="--n:${cols}">` + L.map((l, i) => {
        const r = Math.floor(i / cols), q = i % cols, x = r % 2 ? cols - q : q + 1, last = i === L.length - 1, dir = last ? '' : q === cols - 1 ? 'dn' : r % 2 ? 'lf' : 'rt', s = P.stars[l.id] || 0, op = lvOpen(l);
        return `<div class="nd ${dir} ${s ? 'done' : op ? 'open' : 'shut'} ${l.k === 'boss' ? 'bs' : ''}" style="grid-area:${r + 1}/${x}"><button data-l="${l.id}" aria-label="Level ${l.no}: ${l.n}">${svg(op ? LV_KIND[l.k].ic : 'lock')}<b>${l.no}</b></button><span class="ss">${s ? starRow(s) : ''}</span></div>`;
      }).join('') + '</div></section>';
    }).join('');
    const nx = LV_ALL.find(l => !lvDone(l) && lvOpen(l)); if (nx) { const e = scr.querySelector(`[data-l="${nx.id}"]`); e.parentElement.classList.add('next'); }
  };
  const open = () => { build(); show(map, 1); const e = scr.querySelector('.next'); if (e) requestAnimationFrame(() => { const r = e.getBoundingClientRect(), s = scr.getBoundingClientRect(); scr.scrollTop += r.top - s.top - s.height * .42; }); };
  const detail = l => {
    const op = lvOpen(l), g = lvGold(l).slice(P.stars[l.id] || 0).reduce((a, b) => a + b, 0);
    card.innerHTML = `<div class="ic ${l.k === 'boss' ? 'bs' : ''}">${svg(LV_KIND[l.k].ic)}</div><h2>${l.n}</h2><p>${LV_KIND[l.k].say(lvCount(l), l)}</p>${crit(l)}
      <p class="rw">${g ? svg('coin') + `Noch ${g} Gold` : ''}${P.best[l.id] && lvTimed(l) ? `<span>${svg('clock')}${mmss(P.best[l.id])}</span>` : ''}</p>
      <div class="row"><button class="go" ${op ? '' : 'disabled'}>${op ? 'Los!' : 'Noch gesperrt'}</button><button class="ghost">Zurück</button></div>`;
    show(sheet, 1);
    card.querySelector('.go').onclick = e => { e.target.textContent = 'Lädt …'; e.target.disabled = true; sfx.init(); goFull(); Lv.go(l); };
    card.querySelector('.ghost').onclick = () => show(sheet, 0);
  };
  scr.addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (b) detail(LV_ALL.find(l => l.id === b.dataset.l)); });
  sheet.addEventListener('click', e => { if (e.target === sheet) show(sheet, 0); });
  map.querySelector('.x').onclick = () => { show(map, 0); refresh(); };
  addEventListener('resize', () => { if (!map.hidden && (innerWidth < innerHeight ? 3 : innerWidth > 980 ? 6 : 4) !== cols) build(); });
  /* Ergebnis: Sterne springen nacheinander auf */
  const result = (l, st, g, t, why) => {
    const nx = LV_ALL[l.i + 1], canNx = st && nx && lvOpen(nx), du = Geist.duel && Geist.duel.l === l ? Geist.duel : null, dn = du && esc(du.name || 'Dein Freund');
    rc.innerHTML = `<div class="big">${starRow(0)}</div><h2>${st ? du && t < du.t ? 'Gewonnen!' : 'Geschafft!' : 'Fast!'}</h2><p>${!st ? why : du ? t < du.t ? `Du warst ${sec1(du.t - t)} schneller als ${dn}.` : `${dn} war ${sec1(t - du.t)} schneller.` : l.n + (lvTimed(l) ? ` · ${mmss(t)}` : '')}</p>${crit(l, st)}${g ? `<p class="rw">${svg('coin')}+ ${g} Gold</p>` : ''}
      <div class="row">${canNx ? '<button data-a="next">Weiter</button>' : ''}<button data-a="again" class="${canNx ? 'ghost' : ''}">Nochmal</button><button data-a="map" class="ghost">Karte</button></div>${st && Geist.last ? `<button data-a="duel" class="lite ghost dl">${svg('swords')}${du ? 'Revanche schicken' : 'Freund herausfordern'}</button>` : ''}`;
    show(res, 1); [...rc.querySelectorAll('.big i')].forEach((e, i) => { if (i < st) setTimeout(() => { e.classList.add('on'); sfx.tone(660 + i * 190, 1000 + i * 260, .3, 'triangle', .1); buzz(20); }, 350 + i * 380); });
    rc.onclick = e => {
      const a = e.target.dataset && e.target.dataset.a; if (!a) return; if (a === 'duel') { Duell.share(); return; } e.target.textContent = 'Lädt …';
      if (a === 'map') { show(res, 0); Lv.quit(); open(); refresh(); } else { const n = a === 'next' ? nx : l; setTimeout(() => { if (n.city === CITY.id) { show(res, 0); paused = false; } Lv.go(n); }, 30); }
    };
  };
  const refresh = () => { $('bLv').querySelector('small').textContent = `${starSum()} von ${LV_ALL.length * 3} Sternen`; $('bShop').querySelector('small').textContent = `${P.gold} Gold`; };
  return { open, result, crit, refresh, close() { for (const e of [map, sheet, res]) e.hidden = true; Duell.close(); } };
})();
$('bLv').onclick = () => { sfx.init(); lvUi.open(); };

/* ---------- Laden: der Drache steht auf dem Hügel und trägt sofort, was man antippt ---------- */
const Shop = (() => {
  const el = document.createElement('div'); el.id = 'shop'; el.hidden = true;
  el.innerHTML = `<div class="view"></div><button class="x" aria-label="Schließen">×</button><button class="ghost sz"></button><div class="pan"><div class="hd"><nav></nav><span class="cnt go"></span></div><div class="its"></div><div class="buy"><b></b><button></button></div></div>`;
  document.body.append(el);
  const nav = el.querySelector('nav'), its = el.querySelector('.its'), nm = el.querySelector('.buy b'), bt = el.querySelector('.buy button'), sz = el.querySelector('.sz'), view = el.querySelector('.view'), pan = el.querySelector('.pan');
  const KEYS = ['skin', 'back', 'flame', 'cloth']; let tab = 'skin', sel = {}, keep = null, a = .7, da = 0, h = .3, idle = 9, cur = [0, 0, 0, 0], armed = '';
  const dist = { skin: [23, 5, 0], back: [20, 6.5, -.25], flame: [40, 5, .75], cloth: [5.2, 1.05, 0] };
  const PIC = { skin: ['', 'Eigene Gestalt', 'Schuppenfarben'], cloth: ['c_', 'Kostüme', 'Stofffarben'], flame: ['f_', 'Eigene Form', 'Flammenfarben'] }, kind = w => !!(w.art || w.kit || w.form);
  const items = () => {
    nav.innerHTML = KEYS.map(k => `<button data-k="${k}" class="${k === tab ? 'on' : ''}">${WARE_NAME[k]}</button>`).join(''); el.querySelector('.go').innerHTML = svg('coin') + P.gold;
    its.innerHTML = WARE[tab].map((w, i, l) => `${i && PIC[tab] && kind(w) !== kind(l[i - 1]) ? `<em>${PIC[tab][kind(w) ? 1 : 2]}</em>` : ''}<button data-w="${w.id}" class="${sel[tab] === w.id ? 'on' : ''} ${owns(tab, w) ? 'own' : ''} ${PIC[tab] ? 'pic' : ''}"><i style="background:${PIC[tab] ? `url(assets/skins/${PIC[tab][0]}${w.id}.jpg) center/cover` : `linear-gradient(135deg,${w.sw[0]} 42%,${w.sw[1]} 60%)`}">${P.wear[tab] === w.id ? '<u>✓</u>' : ''}</i><span>${w.name}</span><small>${owns(tab, w) ? '' : svg('coin') + w.cost}</small></button>`).join(''); foot();
  };
  const foot = () => {
    const w = wareOf(tab, sel[tab]), ow = owns(tab, w), wr = P.wear[tab] === w.id; nm.textContent = w.name;
    bt.disabled = wr || !ow && P.gold < w.cost; bt.textContent = wr ? 'Angezogen' : ow ? 'Anziehen' : P.gold < w.cost ? `Noch ${w.cost - P.gold} Gold` : armed === w.id ? `Für ${w.cost} Gold kaufen?` : `Kaufen · ${w.cost}`;
  };
  nav.onclick = e => { const k = e.target.dataset.k; if (!k) return; tab = k; armed = ''; idle = 9; a = .7; h = k === 'back' ? .62 : .3; items(); its.scrollLeft = its.scrollTop = 0; };
  its.onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; sel[tab] = b.dataset.w; armed = ''; applyWear(sel); buzz(10); const y = [its.scrollLeft, its.scrollTop]; items(); [its.scrollLeft, its.scrollTop] = y; };
  bt.onclick = () => {
    const w = wareOf(tab, sel[tab]);
    if (!owns(tab, w)) { if (P.gold < w.cost) return; if (armed !== w.id) { armed = w.id; foot(); return; } P.gold -= w.cost; P.own[tab + ':' + w.id] = 1; sfx.tone(700, 1400, .3, 'triangle', .12); buzz(40); sparkle(); }
    armed = ''; P.wear[tab] = w.id; saveP(); items();
  };
  const sparkle = () => { const p = tab === 'cloth' ? rider.pos : dragon.pos, s = tab === 'cloth' ? .12 : D.size; for (let i = 0; i < 80; i++) { const q = rnd(0, 6.28), r = rnd(4, 8) * s; fire.emit(p.x + Math.cos(q) * r, p.y + rnd(0, 9) * s, p.z + Math.sin(q) * r, 0, rnd(4, 12) * s, 0, rnd(.6, 1.4), 1.6 * s, .2, [1, .95, .7], [1, .6, .1], 1); } };
  sz.onclick = () => { api.lv = api.lv >= ADULT_LEVEL ? 1 : 8; size(); };
  const size = () => { const big = api.lv >= ADULT_LEVEL; sz.textContent = big ? 'Kleiner Drache' : 'Großer Drache'; if (big) loadRig('dragonAdult'); };
  el.querySelector('.x').onclick = () => api.close();
  let id = null, lx = 0, ly = 0; view.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; lx = e.clientX; ly = e.clientY; view.setPointerCapture(id); });
  view.addEventListener('pointermove', e => { if (e.pointerId !== id) return; a -= (e.clientX - lx) * .008; h = clamp(h + (e.clientY - ly) * .004, .02, 1); lx = e.clientX; ly = e.clientY; idle = 0; });
  const up = e => { if (e.pointerId === id) id = null; }; view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  const offs = () => { const W = innerWidth, Hh = innerHeight, por = W < Hh, r = pan.getBoundingClientRect(); return por ? [0, r.height / 2] : [r.width / 2, 0]; };
  const api = {
    on: false, fire: false, fov: 46, lv: 1,
    open() {
      if (this.on) return; sfx.init(); let sv = null; try { sv = JSON.parse(localStorage.getItem(SAVE)); } catch (e) {}
      const d = dragon; keep = { p: d.pos.clone(), yaw: d.yaw, st: d.state, pi: d.pitch, ro: d.roll, sp: d.speed, r: rider.pos.clone(), ry: rider.yaw, rv: rider.g.visible, size: d.size, fold: d.fold };
      this.lv = Math.max(1, played ? dL() : sv ? lvl(sv.dxp || 0, 80) : 1); if (this.lv < ADULT_LEVEL && LV_ALL.some(l => l.dl >= ADULT_LEVEL && lvDone(l))) this.lv = 8;
      const yaw = placeAtHill(); for (const o of [rider, d]) o.pos.y = G(o.pos.x, o.pos.z); d.yaw = yaw; d.pitch = d.roll = 0; d.speed = 0; d.vel.set(0, 0, 0); d.state = 'landed'; d.fold = 1; d.hover = 0; this.on = true;
      rider.pos.x += Math.cos(yaw) * 2; rider.pos.z -= Math.sin(yaw) * 2; rider.pos.y = G(rider.pos.x, rider.pos.z); rider.g.visible = true; loadHero(P.hero || 'f').then(() => setHero(P.hero || 'f'));
      sel = Object.assign({}, P.wear); tab = 'skin'; a = .7; h = .3; idle = 9; armed = ''; cur[3] = 0; size(); items(); show(ui.menu, 0); el.hidden = false; const m = MO(); if (m) m.screen(el, true);
    },
    close() {
      const d = dragon; this.on = this.fire = false; el.hidden = true; applyWear(P.wear); camera.clearViewOffset(); d.pos.copy(keep.p); d.yaw = keep.yaw; d.state = keep.st; d.pitch = keep.pi; d.roll = keep.ro; d.speed = keep.sp; d.fold = keep.fold; rider.pos.copy(keep.r); rider.yaw = keep.ry; rider.g.visible = keep.rv; rider.g.position.copy(rider.pos);
      show(ui.menu, 1); lvUi.refresh();
    },
    update(dt) {
      idle += dt; if (idle > 1.6 && tab !== 'cloth') a += tab === 'flame' ? (.62 + Math.sin(T * .35) * .32 - a) * Math.min(1, dt * 1.5) : dt * .22; riderPose(dt, 0); rider.g.position.copy(rider.pos); rider.g.rotation.y = rider.yaw;
      this.fire = tab === 'flame'; const d = dragon;
      if (this.fire && d.fold > .6) {
        mouthPos(mouth); const p = .16, fx = -Math.sin(d.yaw) * Math.cos(p), fy = Math.sin(p), fz = -Math.cos(d.yaw) * Math.cos(p), s = D.fireSpd * .5;
        if (Flamme.f) Flamme.strahl(mouth, tmp.set(fx, fy, fz), dt, d.size, s * 1.05, 0, 25 * d.size, 0, 0); else for (let i = 0; i < 6; i++) { const rk = (T * 9 + i * 1.7 | 0) % 12; fire.emit(mouth.x, mouth.y, mouth.z, fx * s + rnd(-3, 3), fy * s + rnd(-3, 3), fz * s + rnd(-3, 3), rnd(.5, .8), 1.7 * d.size, rnd(7, 11) * d.size, flameRainbow ? RB0[rk] : DF0, flameRainbow ? RB1[rk] : DF1, 1, { drag: .45, rise: 4 }); }
      }
    },
    camera(dt) {
      const q = dist[tab], c = tab === 'cloth'; if (c) { dragon.g.visible = false; dragonShadow.material.opacity = 0; }   // freier Blick auf die Kleidung
      const p = c ? rider.pos : dragon.pos, s = c ? 1 : dragon.size, por = innerWidth < innerHeight, k = Math.min(1, dt * 5), first = !cur[3];
      const want = [q[0] * s * (this.lv >= ADULT_LEVEL && (tab === 'skin' || tab === 'back') ? 1.32 : 1) * (por ? c ? 1.1 : 1.32 : 1), q[1] * s, c ? .16 : h]; for (let i = 0; i < 3; i++) cur[i] = first ? want[i] : cur[i] + (want[i] - cur[i]) * k; cur[3] = 1;
      const an = (c ? rider.yaw + Math.PI + a - .7 : dragon.yaw + a + q[2]), r = cur[0], fl = tab === 'flame' ? 10 * s : 0, fx = -Math.sin(dragon.yaw) * fl, fz = -Math.cos(dragon.yaw) * fl;
      lookT.set(p.x + fx, p.y + cur[1], p.z + fz); if (first) camT.copy(lookT); camT.lerp(lookT, first ? 1 : k);
      camera.position.set(camT.x + Math.sin(an) * r * Math.cos(cur[2]), camT.y + r * Math.sin(cur[2]), camT.z + Math.cos(an) * r * Math.cos(cur[2]));
      const g = G(camera.position.x, camera.position.z) + .6; if (camera.position.y < g) camera.position.y = g; camera.lookAt(camT);
      const [ox, oy] = offs(); camera.setViewOffset(innerWidth, innerHeight, ox, oy, innerWidth, innerHeight);
    }
  };
  return api;
})();
$('bShop').onclick = () => Shop.open();
lvUi.refresh();
Duell.fromHash();

/* ---------- Offline: nur auf der Webseite (in der App liegt alles schon auf dem Gerät) ----------
   Vom Startbildschirm geöffnet, holt sich das Spiel nach dem Laden auch die übrigen Modelle. */
if ('serviceWorker' in navigator && !window.Capacitor && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => {
  const inst = matchMedia('(display-mode: fullscreen)').matches && !document.fullscreenElement || matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const more = inst ? ['dragon', 'dragon_adult', 'ride_baby', 'ride_adult', 'rider', 'rider_m', 'flame'].map(n => `assets/${n}.glb`).concat(CITY_ORDER.map(c => `assets/karte/${c}.jpg`), WARE.skin.map(w => `assets/skins/${w.id}.jpg`), WARE.cloth.map(w => `assets/skins/c_${w.id}.jpg`), WARE.flame.map(w => `assets/skins/f_${w.id}.jpg`)).map(u => new URL(u, location.href).href) : [];
  /* Beim allerersten Besuch lief der Speicher noch nicht mit: alles Geladene nachholen. Mehrmals, weil große Modelle bei langsamem Netz spät fertig werden */
  const fill = async () => { const seen = performance.getEntriesByType('resource').map(r => r.name).filter(u => u.startsWith(location.origin)); for (const u of new Set([location.pathname, ...seen, ...more])) try { if (!await caches.match(u)) await fetch(u); } catch (e) {} };
  for (const t of [6, 20, 60, 180]) setTimeout(fill, t * 1000);
}).catch(() => {});
