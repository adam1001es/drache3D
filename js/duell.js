/* Drache 3D – Duell: Flüge werden aufgezeichnet und fliegen als Geist mit.
   Der ganze Flug steckt im Link (hinter #d=), es braucht keinen Server. */

const WEB = 'https://adam1001es.github.io/drache3D/';   // Adresse für geteilte Links aus der App
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const Geist = (() => {
  const KEY = 'drache3d-geister', SS = 'drache3d-duell', MAXN = 220, STEP = .15;
  let own = {}, rec = null, recT = 0, wy = null, cur = null, alpha = 0, yaw = 0, pit = 0, rol = 0;
  try { own = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  const p0 = new R.Vector3(), p1 = new R.Vector3(), scr = new R.Vector3();
  const tag = document.createElement('div'); tag.id = 'gname'; tag.hidden = true; document.body.append(tag);

  /* ---- Flug ↔ Text: Kopf, Name, Startpunkt, dann je Stützstelle drei kleine Schritte ---- */
  const cleanName = s => [...String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim()].slice(0, 12).join('');
  const b64 = a => btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const sample = (a, u, o) => {   // weicher Verlauf durch die Stützstellen
    const n = a.length, f = clamp(u, 0, 1) * (n - 1), i = Math.min(n - 2, Math.floor(f)), k = f - i, A = a[Math.max(0, i - 1)], B = a[i], C0 = a[i + 1], D0 = a[Math.min(n - 1, i + 2)];
    const h = q => .5 * (2 * B[q] + (C0[q] - A[q]) * k + (2 * A[q] - 5 * B[q] + 4 * C0[q] - D0[q]) * k * k + (3 * B[q] - A[q] - 3 * C0[q] + D0[q]) * k * k * k);
    return o.set(h(0), h(1), h(2));
  };
  const encode = (l, t, name, path) => {
    const n = clamp(Math.ceil(t / .3), 8, MAXN), q = []; for (let i = 0; i < n; i++) { sample(path, i / (n - 1), p0); q.push([p0.x, p0.y, p0.z]); }
    let m = 0; for (let i = 1; i < n; i++) for (let k = 0; k < 3; k++) m = Math.max(m, Math.abs(q[i][k] - q[i - 1][k]));
    const u4 = clamp(Math.ceil(m / 120 * 4), 1, 255), u = u4 / 4, nm = new TextEncoder().encode(cleanName(name)), T10 = Math.min(65535, Math.round(t * 10)), sk = Math.max(0, WARE.skin.findIndex(w => w.id === P.wear.skin));
    const o = [1, l.i, T10 >> 8, T10 & 255, sk, u4, nm.length, ...nm], at = q[0].map(v => Math.round(v * 4)); for (const v of at) o.push(v >> 8 & 255, v & 255);
    const c = at.map(v => v / 4); for (let i = 1; i < n; i++) for (let k = 0; k < 3; k++) { const d = clamp(Math.round((q[i][k] - c[k]) / u), -127, 127); c[k] += d * u; o.push(d & 255); }
    return b64(o);
  };
  /* fremde Daten: alles prüfen, bei Unsinn null */
  const decode = s => {
    try {
      if (typeof s !== 'string' || s.length > 4000 || !/^[\w-]+$/.test(s)) return null;
      const a = un64(s), l = LV_ALL[a[1]]; if (a[0] !== 1 || !l || !lvTimed(l) || a[6] > 48) return null;
      let i = 7 + a[6]; const name = cleanName(new TextDecoder().decode(a.slice(7, i))), t = (a[2] << 8 | a[3]) / 10, u = a[5] / 4, c = []; if (!(t > 1) || !u) return null;
      for (let k = 0; k < 3; k++, i += 2) c.push(((a[i] << 8 | a[i + 1]) << 16 >> 16) / 4);
      const path = [c.slice()]; for (; i + 2 < a.length; i += 3) { for (let k = 0; k < 3; k++) c[k] = clamp(c[k] + (a[i + k] << 24 >> 24) * u, -2500, 2500); path.push(c.slice()); }
      return path.length < 4 ? null : { l, t, name, path, skin: WARE.skin[a[4]] || WARE.skin[0], code: s };
    } catch (e) { return null; }
  };

  const hide = () => { if (wy) wy.g.visible = false; tag.hidden = true; alpha = 0; };
  const api = {
    duel: null, last: null, encode, decode, cleanName,
    /* Herausforderung merken, auch über das Laden einer anderen Stadt hinweg */
    set(code) { const d = decode(code); this.duel = d; try { if (d) sessionStorage.setItem(SS, code); else sessionStorage.removeItem(SS); } catch (e) {} return d; },
    start(l) {
      hide(); this.last = null; rec = null; cur = null; if (!lvTimed(l)) return; rec = []; recT = 0;
      cur = this.duel && this.duel.l === l ? this.duel : own[l.id] ? decode(own[l.id]) : null; if (!cur) return;
      if (!wy) wy = new Wyrm(0xffffff, 1); const w = wy, me = cur;
      w.load().then(() => {
        if (!w.ready || cur !== me) return;
        if (!w.gh) { w.gh = []; w.o.traverse(c => { if (c.isMesh) { c.castShadow = c.receiveShadow = false; c.material.transparent = true; c.renderOrder = 3; w.gh.push(c.material); } }); }
        w.tint.value.copy(C(0xcdeeff)).lerp(C(me.skin.sw[0]), .25); w.g.scale.setScalar(Math.max(.75, D.size)); for (const m of w.gh) m.emissive.setRGB(.2, .5, .75);   /* heller Geist, hebt sich von den Dächern ab */ w.fly = 1; sample(me.path, 0, w.g.position); yaw = dragon.yaw; tag.textContent = me === this.duel ? me.name || 'Freund' : 'Deine Bestzeit';
      });
    },
    stop() { hide(); rec = null; cur = null; },
    update(dt) {
      const l = Lv.run; if (!l) return;
      if (rec && !Lv.fin && (recT -= dt) <= 0) { recT += STEP; const p = dragon.pos; rec.push([p.x, p.y, p.z]); }
      if (!cur || !wy || !wy.ready || !wy.gh) return;
      const u = Lv.t / cur.t, g = wy.g; if (u > 1.06) { alpha = Math.max(0, alpha - dt * 2); if (!alpha) { hide(); return; } }
      sample(cur.path, u, p0); sample(cur.path, u + .35 / cur.t, p1).sub(p0); const h = Math.hypot(p1.x, p1.z), k = Math.min(1, dt * 5);
      if (h > .6) { const w = wrapA(Math.atan2(-p1.x, -p1.z) - yaw); yaw += w * k; rol += (clamp(w * 1.6, -.7, .7) - rol) * k; } pit += (clamp(Math.atan2(p1.y, h + 4), -.7, .7) - pit) * k;
      g.position.copy(p0); g.rotation.set(pit, yaw, rol, 'YXZ');
      /* nah am eigenen Drachen blendet der Geist weich aus */
      const d = g.position.distanceTo(dragon.pos), want = u > 1 ? 0 : clamp((d - 10) / 18, 0, .85); alpha += (want - alpha) * Math.min(1, dt * 4); g.visible = alpha > .02; for (const m of wy.gh) m.opacity = alpha; wy.pose(dt);
      scr.set(p0.x, p0.y + 6 * g.scale.x, p0.z).project(camera); const on = g.visible && scr.z < 1 && Math.abs(scr.x) < .95 && Math.abs(scr.y) < .9 && d > 22; tag.hidden = !on;
      if (on) { tag.style.transform = `translate(${((scr.x + 1) * innerWidth / 2).toFixed(1)}px,${((1 - scr.y) * innerHeight / 2).toFixed(1)}px) translate(-50%,-100%)`; tag.style.opacity = Math.min(1, alpha * 2); }
    },
    /* Ziel erreicht: Flug verpacken, Bestzeit als Geist behalten */
    finish(l, t) {
      if (!rec || rec.length < 4) return; const p = dragon.pos; rec.push([p.x, p.y, p.z]); this.last = { l, t, path: rec }; rec = null;
      if (P.best[l.id] === Math.round(t * 10) / 10 || !own[l.id]) { own[l.id] = encode(l, t, '', this.last.path); try { localStorage.setItem(KEY, JSON.stringify(own)); } catch (e) {} }
    },
    link(name) { const q = this.last; return q && (/^https?:$/.test(location.protocol) && !window.Capacitor ? location.origin + location.pathname : WEB) + '#d=' + encode(q.l, q.t, name, q.path); }
  };
  try { const s = sessionStorage.getItem(SS); if (s) api.duel = decode(s); } catch (e) {}
  return api;
})();
const sec1 = v => v.toFixed(1).replace('.', ',') + ' s';

/* ---------- Karten: fordern und gefordert werden ---------- */
const Duell = (() => {
  const mk = id => { const e = document.createElement('div'); e.id = id; e.className = 'screen duel'; e.hidden = true; e.innerHTML = '<div class="card"></div>'; document.body.append(e); return e; };
  const sh = mk('dus'), inv = mk('dui');
  const share = () => {
    const q = Geist.last; if (!q) return; const c = sh.firstChild;
    c.innerHTML = `<h2>Schlag mich!</h2><p>${esc(q.l.n)} · ${mmss(q.t)}</p><p class="small">Dein Freund öffnet den Link und fliegt gegen dich.</p><input maxlength="12" placeholder="Dein Name" autocomplete="off" enterkeyhint="done"><div class="row"><button class="go">Link teilen</button><button class="ghost">Zurück</button></div>`;
    const inp = c.querySelector('input'); inp.value = P.name || ''; show(sh, 1);
    c.querySelector('.ghost').onclick = () => show(sh, 0);
    c.querySelector('.go').onclick = async e => {
      const n = P.name = Geist.cleanName(inp.value); saveP(); const url = Geist.link(n), text = `Ich habe „${q.l.n}“ in ${mmss(q.t)} geschafft. Schlägst du mich?`, b = e.target;
      const copy = async () => { try { await navigator.clipboard.writeText(text + ' ' + url); b.textContent = 'Link kopiert'; } catch (x) { inp.maxLength = 9999; inp.value = url; inp.focus(); inp.select(); b.textContent = 'Link markiert'; } };
      const N = window.Capacitor;
      if (N && N.nativePromise) { try { await N.nativePromise('Share', 'share', { title: 'Drache 3D', text, url }); show(sh, 0); } catch (x) { if (!/cancel/i.test(String(x && x.message))) await copy(); } }
      else if (navigator.share) { try { await navigator.share({ title: 'Drache 3D', text, url }); show(sh, 0); } catch (x) { if (!x || x.name !== 'AbortError') await copy(); } } else await copy();
    };
  };
  const invite = () => {
    const d = Geist.duel; if (!d) return; const c = inv.firstChild;
    c.innerHTML = `<div class="ic">${svg(LV_KIND[d.l.k].ic)}</div><h2>${esc(d.name || 'Ein Freund')} fordert dich!</h2><p>${esc(d.l.n)} · ${CITIES[d.l.city].name}</p><p class="rw">${svg('clock')}${mmss(d.t)}</p><div class="row"><button class="go">Los!</button><button class="ghost">Später</button></div>`; show(inv, 1);
    c.querySelector('.ghost').onclick = () => show(inv, 0);
    c.querySelector('.go').onclick = e => { e.target.textContent = 'Lädt …'; e.target.disabled = true; sfx.init(); goFull(); Lv.go(d.l); };
  };
  /* Link geöffnet: Adresse aufräumen, Karte zeigen, sobald das Spiel bereit ist */
  const fromHash = () => {
    const m = /^#d=([\w-]+)$/.exec(location.hash); if (!m) return; history.replaceState(null, '', location.pathname + location.search); const d = Geist.set(m[1]);
    if (!d) { setTimeout(() => toast('Dieser Link ist leider kaputt', 3), 1500); return; }
    const w = setInterval(() => { if (ui.bNew.disabled) return; clearInterval(w); if (mode === 'menu' && !Shop.on) invite(); }, 200);
  };
  addEventListener('hashchange', fromHash);
  return { share, invite, fromHash, close() { sh.hidden = inv.hidden = true; } };
})();
const goFull = () => { if (coarse && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); };
