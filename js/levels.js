/* Drache 3D – Levels: kurze Aufträge neben dem Abenteuer. Der Spielstand des Abenteuers bleibt unberührt;
   Gold und Sterne landen im Profil (skins.js). Zeiten: b ist die Zeit des Testfliegers in Sekunden (fehlerfreier Durchgang),
   daraus ergeben sich mit viel Luft Sterne und Zeitgrenze. */

Object.assign(IC, {
  ring: '<ellipse cx="12" cy="12" rx="6.500" ry="9.500"/><path d="M2 12h7M16.500 12H22M19 9l3 3-3 3"/>',
  egg: '<path d="M12 3c3.800 0 6.500 6 6.500 10.300a6.500 6.500 0 0 1-13 0C5.500 9 8.200 3 12 3z"/><path d="M6 12l3 2 3-2.500 3 2.500 3-2"/>',
  balloon: '<path d="M12 2.500a6.500 6.500 0 0 1 6.500 6.500c0 4-4 7-5 8.500h-3C9.500 16 5.500 13 5.500 9A6.500 6.500 0 0 1 12 2.500zM10 20.500h4v-3h-4z"/>',
  ship: '<path d="M3 15h18l-3 5.500H6zM12 15V3l7 9h-7M9.500 6L5 12h4.500"/>',
  boss: '<path d="M4 4c1 5 3 6 4 7-1 3 0 6 4 10 4-4 5-7 4-10 1-1 3-2 4-7-3 1-5 3-5.500 4.500h-5C9 7 7 5 4 4zM9.500 13.500h.01M14.500 13.500h.01"/>',
  moon: '<path d="M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z"/>',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 8.500V13l3 2M9.500 2.500h5"/>',
  storm: '<path d="M7 15a4.500 4.500 0 0 1 .5-9 5.500 5.500 0 0 1 10.500 1.500A3.800 3.800 0 0 1 17.500 15M12.500 11l-3 5h4l-2.500 5"/>',
  star: '<path d="M12 2.800l2.800 5.900 6.400.8-4.700 4.400 1.200 6.400L12 17.200l-5.700 3.100 1.200-6.400L2.800 9.500l6.400-.8z"/>',
  lock: '<rect x="5" y="11" width="14" height="9.500" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  coin: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500l1.400 3 3.100.4-2.300 2.100.6 3.100-2.800-1.500-2.800 1.500.6-3.100-2.300-2.100 3.100-.4z"/>',
  again: '<path d="M4.500 12a7.500 7.500 0 1 0 2.500-5.600M4 3.500v4h4"/>',
  life: '<path d="M12 20S3.500 14.500 3.500 8.800A4.300 4.300 0 0 1 12 7.500a4.300 4.300 0 0 1 8.500 1.300C20.500 14.500 12 20 12 20z"/>'
});

/* ---------- Die Levels ----------
   k Art, n Name, t Stützpunkte, c Anzahl, dl Drachenstufe, z Tageszeit, sh mit Schild, st Sturm, hot Geschütze wach, era Zeitalter, b Richtzeit */
const DAY = .3, EVE = .468, DUSK = .5, NIGHT = .76, MORN = .06;
const LEVELS = {
  istanbul: [
    { k: 'rings', n: 'Erster Flug', c: 10, dl: 3, z: DAY, w: 'lap' },
    { k: 'burn', n: 'Der Möwenturm', t: ['kiz'], dl: 3, z: EVE },
    { k: 'balloons', n: 'Ballonjagd', c: 4, dl: 3, z: DAY },
    { k: 'stealth', n: 'Leise Sohlen', t: ['topkapi'], dl: 3, z: NIGHT, g: 1 },
    { k: 'burn', n: 'Schild am Ostufer', t: ['uskudar'], sh: 1, dl: 3, z: EVE },
    { k: 'ships', n: 'Nachschub', c: 3, dl: 3, z: MORN },
    { k: 'eggs', n: 'Verlorene Eier', c: 4, dl: 3, z: DUSK, g: 3 },
    { k: 'rings', n: 'Sturmflug', c: 15, dl: 4, z: DAY, st: 1, w: 'eight' },
    { k: 'time', n: 'Beide Winden', t: ['chainN', 'chainS'], dl: 4, z: EVE },
    { k: 'stealth', n: 'Zwei Kristalle', t: ['galata', 'chainN'], dl: 4, z: NIGHT, g: 2 },
    { k: 'burn', n: 'Nachtangriff', t: ['kaserne', 'topkapi', 'uskudar'], dl: 5, z: NIGHT },
    { k: 'boss', n: 'Rauchschwinge', dl: 5, z: EVE, col: 0x5b5560, hp: 1, mv: 1 }
  ],
  athen: [
    { k: 'rings', n: 'Über den Golf', c: 14, dl: 4, z: EVE, w: 'line' },
    { k: 'ships', n: 'Vor dem Hafen', c: 4, dl: 4, z: DAY },
    { k: 'burn', n: 'Leuchtfeuer', t: ['leucht'], sh: 1, dl: 4, z: DUSK },
    { k: 'eggs', n: 'Eier im Töpferviertel', c: 5, dl: 4, z: MORN, g: 4 },
    { k: 'balloons', n: 'Himmel voller Netze', c: 6, dl: 4, z: DAY },
    { k: 'time', n: 'Blitzangriff', t: ['pir', 'phil'], dl: 5, z: EVE },
    { k: 'stealth', n: 'Schatten am Fels', t: ['lyka', 'stad'], dl: 5, z: NIGHT, g: 2 },
    { k: 'rings', n: 'Slalom unter Beschuss', c: 18, dl: 5, z: DAY, hot: 1, w: 'eight' },
    { k: 'burn', n: 'Gewitterbrand', t: ['ker', 'phil'], sh: 1, dl: 5, z: DAY, st: 1 },
    { k: 'ships', n: 'Nachtkonvoi', c: 4, dl: 5, z: NIGHT, st: 1 },
    { k: 'time', n: 'Drei auf einen Streich', t: ['stad', 'lyka', 'phil'], dl: 6, z: EVE },
    { k: 'boss', n: 'Dornrücken', dl: 6, z: DAY, col: 0x3f7a3a, hp: 1.15, mv: 2 }
  ],
  wien: [
    { k: 'balloons', n: 'Morgen über Falkenburg', c: 6, dl: 5, z: MORN },
    { k: 'rings', n: 'Dächerflug', c: 18, dl: 5, z: DAY, w: 'lap', low: 1 },
    { k: 'burn', n: 'Der Kommandoturm', t: ['turm'], sh: 1, dl: 5, z: EVE },
    { k: 'eggs', n: 'Eier im Schnürlregen', c: 5, dl: 5, z: DAY, st: 1, g: 4 },
    { k: 'ships', n: 'Auf dem Strom', c: 3, dl: 5, z: EVE },
    { k: 'stealth', n: 'Im Schlossgarten', t: ['belv', 'arsenal'], dl: 5, z: NIGHT, g: 2 },
    { k: 'time', n: 'Eilige Flammen', t: ['bastei', 'donau', 'turm'], dl: 6, z: DAY },
    { k: 'rings', n: 'Nachtflug', c: 20, dl: 6, z: NIGHT, w: 'eight' },
    { k: 'burn', n: 'Sturm auf die Kahlhöhe', t: ['kahlen', 'bastei'], sh: 1, dl: 6, z: DUSK, st: 1 },
    { k: 'balloons', n: 'Netzgewitter', c: 8, dl: 6, z: EVE, st: 1 },
    { k: 'burn', n: 'Falkenburg brennt', t: ['arsenal', 'belv', 'donau', 'turm'], dl: 7, z: NIGHT },
    { k: 'boss', n: 'Eisfang', dl: 7, z: MORN, col: 0x7fb4cf, hp: 1.3, mv: 3 }
  ],
  paris: [
    { k: 'rings', n: 'Silberfluss', c: 18, dl: 6, z: MORN, w: 'line', low: 1 },
    { k: 'eggs', n: 'Eier am Kai', c: 6, dl: 6, z: EVE, g: 5 },
    { k: 'burn', n: 'Die Schwarze Feste', t: ['bastille'], sh: 1, dl: 6, z: DUSK },
    { k: 'balloons', n: 'Ballonparade', c: 8, dl: 6, z: DAY },
    { k: 'stealth', n: 'Lichter aus', t: ['stjacques', 'montp'], dl: 6, z: NIGHT, g: 3 },
    { k: 'time', n: 'Fluss in Flammen', t: ['seine', 'invalides'], dl: 6, z: EVE },
    { k: 'rings', n: 'Durch die Blitze', c: 22, dl: 7, z: NIGHT, st: 1, w: 'eight' },
    { k: 'ships', n: 'Versenkt sie alle', c: 3, dl: 7, z: DAY, hot: 1 },
    { k: 'burn', n: 'Paradeplatz', t: ['invalides', 'montp', 'stjacques'], sh: 1, dl: 7, z: EVE },
    { k: 'stealth', n: 'Drei Kristalle', t: ['stjacques', 'bastille', 'invalides'], dl: 7, z: NIGHT, g: 3 },
    { k: 'time', n: 'Sturmlauf', t: ['vinc', 'bastille', 'stjacques'], dl: 8, z: DAY, st: 1 },
    { k: 'boss', n: 'Goldzahn', dl: 8, z: EVE, col: 0xb8892c, hp: 1.45, mv: 4 }
  ],
  tokio: [
    { k: 'ships', n: 'Bucht der Boote', c: 4, dl: 7, z: MORN },
    { k: 'rings', n: 'Kirschblütenflug', c: 22, dl: 7, z: EVE, w: 'lap', low: 1 },
    { k: 'burn', n: 'Die Inselforts', t: ['odai1', 'odai2'], sh: 1, dl: 7, z: DUSK },
    { k: 'balloons', n: 'Laternen am Himmel', c: 10, dl: 7, z: NIGHT },
    { k: 'eggs', n: 'Eier im Regen', c: 7, dl: 7, z: DAY, st: 1, g: 6 },
    { k: 'stealth', n: 'Pfad der Schatten', t: ['ueno', 'edo'], dl: 7, z: NIGHT, g: 3 },
    { k: 'time', n: 'Ein Atemzug', t: ['kaserne', 'edo', 'shina'], dl: 8, z: EVE },
    { k: 'rings', n: 'Meisterflug', c: 28, dl: 8, z: DAY, hot: 1, w: 'eight', low: 1 },
    { k: 'burn', n: 'Taifun', t: ['shina', 'kaserne', 'ueno'], sh: 1, dl: 8, z: DAY, st: 1 },
    { k: 'stealth', n: 'Burg ohne Licht', t: ['edo', 'kaserne', 'shina'], dl: 8, z: NIGHT, g: 3 },
    { k: 'time', n: 'Alles in Flammen', t: ['ueno', 'edo', 'kaserne', 'shina', 'odai1'], dl: 9, z: NIGHT },
    { k: 'boss', n: 'Nachtklaue', dl: 9, z: NIGHT, col: 0x4a2f86, hp: 1.6, mv: 5 }
  ]
};
/* gemessene Zeiten (Testflug), siehe LV_B[Stadt][Nummer] */
const LV_B = {
  istanbul: [19, 16, 52, 60, 45, 22, 96, 26, 20, 60, 36, 40],
  athen: [24, 37, 25, 106, 60, 22, 90, 30, 80, 36, 35, 45],
  wien: [50, 25, 30, 92, 37, 60, 40, 31, 75, 54, 35, 50],
  paris: [24, 105, 35, 56, 60, 20, 31, 20, 90, 100, 38, 50],
  tokio: [36, 26, 30, 45, 130, 60, 36, 34, 90, 100, 59, 55]
};
const LV_ALL = []; for (const c of CITY_ORDER) LEVELS[c].forEach((l, i) => { LV_ALL.push(Object.assign(l, { id: c + '-' + (i + 1), city: c, no: i + 1, i: LV_ALL.length, b: LV_B[c][i] })); });
const LV_KIND = {
  rings: { ic: 'ring', say: n => `Fliege durch ${n} Ringe.`, goal: 'Durch die Ringe' },
  burn: { ic: 'fire', say: (n, l) => (n > 1 ? `Brenne ${n} Stützpunkte nieder.` : 'Brenne den Stützpunkt nieder.') + (l.sh ? ' Schalte erst den Schild aus.' : ''), goal: 'Abbrennen' },
  time: { ic: 'clock', say: n => `Brenne ${n} Stützpunkte nieder, bevor die Zeit abläuft.`, goal: 'Schnell abbrennen' },
  stealth: { ic: 'shield', say: n => `Schleich dich an und schalte ${n > 1 ? n + ' Kristalle' : 'den Kristall'} aus.`, goal: 'Kristall ausschalten' },
  eggs: { ic: 'egg', say: n => `Finde ${n} Dracheneier in den Gassen.`, goal: 'Eier einsammeln' },
  balloons: { ic: 'balloon', say: n => `Schieß ${n} Ballons ab.`, goal: 'Ballons abschießen' },
  ships: { ic: 'ship', say: n => `Versenke ${n} Schiffe des Ordens.`, goal: 'Schiffe versenken' },
  boss: { ic: 'boss', say: (n, l) => `${l.n} steht im Bann des Ordens. Brich den Bann.`, goal: 'Bann brechen' }
};
const lvTimed = l => l.k !== 'stealth' && l.k !== 'eggs' && l.k !== 'boss';
const up5 = v => Math.ceil(v / 5) * 5;
const lvLimit = l => l.k === 'time' ? up5(l.b * 3.4 + 20) : l.k === 'rings' || l.k === 'balloons' || l.k === 'ships' ? up5(l.b * 4.5 + 25) : 0;
const lvPar = (l, s) => up5(s === 3 ? l.b * 2 + 8 : l.k === 'time' ? l.b * 2.7 + 14 : l.b * 3.2 + 12);
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/* drei Bedingungen je Level: Zeichen und kurzer Text */
const lvStars = l => l.k === 'boss' ? [['boss', 'Geschafft'], ['life', 'Noch 35 % Leben'], ['life', 'Noch 65 % Leben']]
  : lvTimed(l) ? [[LV_KIND[l.k].ic, 'Geschafft'], ['clock', `Unter ${mmss(lvPar(l, 2))}`], ['clock', `Unter ${mmss(lvPar(l, 3))}`]]
  : [[LV_KIND[l.k].ic, 'Geschafft'], ['eye', 'Keine Wache jagt dich'], ['moon', 'Fast nie gesehen']];
const lvDone = l => (P.stars[l.id] || 0) > 0;
/* offen: bis zu zwei Levels darf man überspringen */
const lvOpen = l => LV_ALL.slice(0, l.i).filter(lvDone).length >= l.i - 2;
const lvGold = l => l.k === 'boss' ? [60, 40, 60] : [30, 20, 30];
const starSum = c => LV_ALL.reduce((a, l) => a + (!c || l.city === c ? P.stars[l.id] || 0 : 0), 0);
const lvCount = l => l.t ? l.t.length : l.c || 1;

/* ---------- Wetter: Regenschleier, schwerer Himmel, Böen (ohne Blitzflackern) ---------- */
const Weather = (() => {
  const N = coarse ? 420 : 700, base = new Float32Array(N * 12), cor = new Float32Array(N * 8), ix = [];
  for (let i = 0; i < N; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); for (let k = 0; k < 4; k++) { base.set([x, y, z], (i * 4 + k) * 3); cor.set([k % 2 ? 1 : -1, k > 1 ? 1 : 0], (i * 4 + k) * 2); } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); }
  const g = new R.BufferGeometry(); g.setAttribute('position', new R.BufferAttribute(base, 3)); g.setAttribute('cor', new R.BufferAttribute(cor, 2)); g.setIndex(ix);
  const m = new R.ShaderMaterial({ uniforms: { t: { value: 0 }, wd: { value: new R.Vector2() }, a: { value: 0 }, c: { value: new R.Color(.7, .78, .9) } }, transparent: true, depthWrite: false, side: R.DoubleSide,
    vertexShader: `attribute vec2 cor; uniform float t; uniform vec2 wd; varying float vA; varying float vY;
void main(){ vec3 B = vec3(64., 44., 64.); vec3 fall = vec3(wd.x, -46., wd.y); vec3 p = position * B + fall * t; vec3 w = mod(p - cameraPosition, B) - B * .5; vec3 q = w + cameraPosition;
 vec3 d = normalize(fall); vec3 s = normalize(cross(d, normalize(w + vec3(.001)))); float l = length(w); q += s * cor.x * (.012 + l * .0009) + d * cor.y * 1.5; vA = smoothstep(3., 9., l) * (1. - smoothstep(24., 32., l)); vY = cor.y;
 gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
    fragmentShader: 'uniform float a; uniform vec3 c; varying float vA; varying float vY; void main(){ gl_FragColor = vec4(c, a * vA * (.25 + .75 * vY)); }' });
  const o = new R.Mesh(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = 9; o.layers.set(1); scene.add(o);
  let k = 0, th = 6; const wind = new R.Vector3();
  return {
    wind, get k() { return k; }, set(v) { k = v; o.visible = k > 0; if (!k) wind.set(0, 0, 0); },
    /* nach setSky: alles grauer, dunkler, dichter */
    sky(night) {
      if (!k) return; const u = sky.material.uniforms, gr = night > .5 ? .05 : .2;
      for (const [q, f] of [[u.zen.value, .55], [u.hor.value, .62], [u.clL.value, .5], [u.clD.value, .75]]) { const l = (q.r * .3 + q.g * .59 + q.b * .11) * f; q.setRGB(l * .92, l, l * 1.12); }
      u.cov.value = .92; u.sunC.value.multiplyScalar(.15);
      const l = Math.max(gr, (mood.fog[0] + mood.fog[1] + mood.fog[2]) / 3 * .72); u.fogC.value.setRGB(l * .9, l, l * 1.1); scene.fog.color.copy(u.fogC.value);
      sunL.intensity *= .42; hemi.intensity *= .95; hemi.color.lerp(sunL.color, 0).setRGB(.62, .7, .82); WU.uCl.value *= .3;
    },
    update(dt) {
      if (!k) return; const t = m.uniforms.t.value += dt, s = 7 + 5 * Math.sin(t * .31) + 3 * Math.sin(t * .83), a = .8 + Math.sin(t * .11) * .7;
      wind.set(Math.cos(a) * s, 0, Math.sin(a) * s); m.uniforms.wd.value.set(9, 5); m.uniforms.a.value = .34 * (lastNight > .5 ? .6 : 1);
      th -= dt; if (th < 0) { th = rnd(9, 16); sfx.boom(.28, 170, 3.2); }
    }
  };
})();

/* ---------- Ringe ---------- */
const ringMat = c => { const m = new R.MeshStandardMaterial({ color: C(c), emissive: C(c), emissiveIntensity: .9, metalness: .3, roughness: .35, envMapIntensity: .6 }); return m; };
const Rings = (() => {
  const geoR = new R.TorusGeometry(11, .75, 10, 56), geoG = new R.CircleGeometry(10.4, 40), list = [];
  const mNow = ringMat(0xffb52e), mNext = ringMat(0xc79a45), mOff = ringMat(0xa89c86); mNext.emissiveIntensity = .45; mOff.emissiveIntensity = .3;
  const film = new R.ShaderMaterial({ uniforms: { t: WU.uTime }, transparent: true, depthWrite: false, side: R.DoubleSide, blending: R.AdditiveBlending,
    vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 v; uniform float t; void main(){ float r = length(v), a = atan(v.y, v.x); float s = .5 + .5 * sin(a * 6. + r * 5. - t * 2.2); gl_FragColor = vec4(1., .62, .16, (pow(r, 4.) * .42 + .05) * (.65 + .35 * s)); }' });
  const clear = () => { for (const q of list.splice(0)) scene.remove(q.g); };
  /* Kurs: Kurve über der Stadt, Ringe in gleichem Abstand, immer frei über Dächern und Türmen */
  const build = l => {
    clear(); const [cx, cz] = CITY.center, n = l.c, gap = l.low ? 92 : 108, L = gap * (n + (l.w === 'line' ? 0 : .2)), pt = [], sd = l.i * 1.7, M = 72;
    const R0 = l.w === 'lap' ? L / 6.6 : L / 9.2;
    for (let i = 0; i <= M; i++) {
      const u = i / M; let x, z;
      if (l.w === 'line') { const s = (u - .5) * L * .97; x = s * Math.cos(sd) - Math.sin(u * 13 + sd) * 46 * Math.sin(sd); z = s * Math.sin(sd) + Math.sin(u * 13 + sd) * 46 * Math.cos(sd); }
      else if (l.w === 'eight') { const a = u * 6.283 + sd; x = Math.sin(a) * R0 * 1.75; z = Math.sin(a * 2) * R0 * .98; }
      else { const a = u * 6.283 + sd, r = R0 * (1 + .16 * Math.sin(a * 3)); x = Math.cos(a) * r; z = Math.sin(a) * r; }
      pt.push(new R.Vector3(cx + x, 0, cz + z));
    }
    const cu = new R.CatmullRomCurve3(pt), len = cu.getLength(), ps = [];
    for (let i = 0; i < n; i++) {
      const u = Math.min(.999, (i + .5) * gap / len % 1), p = cu.getPointAt(u); let h = 0;
      for (let a = 0; a < 12; a++) for (const r of [0, 7, 14, 20]) h = Math.max(h, surfaceH(p.x + Math.cos(a * .5236) * r, p.z + Math.sin(a * .5236) * r));
      for (const t of targets) if (Math.hypot(t.x - p.x, t.z - p.z) < t.d.r + 22) h = Math.max(h, t.base + t.d.h + 6);
      p.y = h + (l.low ? 14.5 : 17) + (l.low ? 5 : 26) * (.5 + .5 * Math.sin(i * 1.9 + sd)); ps.push(p);
    }
    /* Höhenunterschied zwischen Nachbarn begrenzen */
    for (let k = 0; k < 3; k++) for (let i = 1; i < n; i++) { const m = 42; if (ps[i].y < ps[i - 1].y - m) ps[i].y = ps[i - 1].y - m; if (ps[i - 1].y < ps[i].y - m) ps[i - 1].y = ps[i].y - m; }
    ps.forEach((p, i) => {
      const a = ps[Math.max(0, i - 1)], b = ps[Math.min(n - 1, i + 1)], g = new R.Group(), r = new R.Mesh(geoR, mOff), f = new R.Mesh(geoG, film);
      r.castShadow = true; g.add(r, f); f.visible = false; g.position.copy(p); g.lookAt(p.x + b.x - a.x, p.y + (b.y - a.y) * .5, p.z + b.z - a.z); L1(g); f.castShadow = false; scene.add(g); list.push({ g, r, f, p, d: 0 });
    });
    return list;
  };
  const look = cur => list.forEach((q, i) => { q.r.material = i === cur ? mNow : i === cur + 1 ? mNext : mOff; q.f.visible = i === cur; });
  return { list, build, clear, look, update(dt, cur) { list.forEach((q, i) => { if (i < cur) { q.d = Math.min(1, q.d + dt * 2.6); q.g.scale.setScalar(1 + q.d * .5); q.g.visible = q.d < 1; if (q.r.material !== mNow) q.r.material = mNow; q.f.visible = false; } else if (i === cur) q.g.scale.setScalar(1 + Math.sin(T * 3.2) * .02); }); } };
})();

/* ---------- Dracheneier: leuchten in den Gassen, erreichbar vom Startpunkt aus ---------- */
const Eggs = (() => {
  const list = [], ge = new R.SphereGeometry(1, 20, 16); { const p = ge.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 - .16 * y; p.setXYZ(i, p.getX(i) * k * .72, y, p.getZ(i) * k * .72); } ge.computeVertexNormals(); }
  const beamG = new R.CylinderGeometry(1, 1, 1, 18, 1, true).translate(0, .5, 0);
  const clear = () => { for (const q of list.splice(0)) scene.remove(q.g); };
  /* Wege vom Start aus: Breitensuche auf einem 3-m-Raster */
  const reach = (x0, z0, rad) => {
    const s = 3, n = Math.ceil(rad / s), W = n * 2 + 1, d = new Int16Array(W * W).fill(-1), q = [n * W + n]; d[q[0]] = 0;
    const free = (x, z) => H(x, z) > .8 && waterDist(x, z) < -2 && !boxAt(x, z) && !boxAt(x + 1, z + 1) && !boxAt(x - 1, z + 1) && !boxAt(x + 1, z - 1) && !boxAt(x - 1, z - 1);
    for (let h = 0; h < q.length; h++) { const c = q[h], i = c % W, j = (c / W) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= W || v >= W) continue; const e = v * W + u; if (d[e] >= 0 || !free(x0 + (u - n) * s, z0 + (v - n) * s)) continue; d[e] = d[c] + 1; q.push(e); } }
    return { cells: q.map(c => ({ x: x0 + (c % W - n) * s, z: z0 + (((c / W) | 0) - n) * s, d: d[c] * s, c })), d, W, n, s, x0, z0 };
  };
  const build = (l, x0, z0) => {
    clear(); const re = reach(x0, z0, 230), rr = i => hash(l.i * 13.7 + i * 3.1, i * 7.3 + 2), pick0 = [];
    const cand = re.cells.filter(c => { const u = Math.abs(((c.x / ROAD) % 1 + 1) % 1 - .5) < .42 && Math.abs(((c.z / ROAD) % 1 + 1) % 1 - .5) < .42; return c.d > 50 && c.d < 260 && u !== undefined; });
    for (let i = 0, t = 0; i < l.c && t < 4000; t++) { const c = cand[Math.floor(rr(t) * cand.length)]; if (!c) break; if (pick0.every(q => Math.hypot(q.x - c.x, q.z - c.z) > (t < 2000 ? 62 : 34))) { pick0.push(c); i++; } }
    const col = C(CITY.tint);
    for (const c of pick0) {
      const g = new R.Group(), m = new R.Mesh(ge, new R.MeshStandardMaterial({ color: col, emissive: C(0xffa030), emissiveIntensity: .55, roughness: .35, envMapIntensity: .8 }));
      m.position.y = 1.15; g.add(m); g.position.set(c.x, G(c.x, c.z), c.z); L1(g);
      const b = new R.Mesh(beamG, glowMat({ col: { value: C(0xffb52e) }, on: { value: 1 }, cut: { value: 0 }, grow: { value: 1 }, foc: { value: 1 }, wide: { value: .0012 } }, 'a = pow(e, 1.6) * pow(1. - vUv.y, 1.5) * .5;')); b.scale.set(.8, 34, .8); b.layers.set(1); b.renderOrder = 4; g.add(b);
      scene.add(g); list.push({ g, m, x: c.x, z: c.z, d: c.d, got: 0 });
    }
    list.re = re; return list;
  };
  return { list, build, clear, reach };
})();

/* ---------- Verzauberter Drache ---------- */
const Boss = (() => {
  const v1 = new R.Vector3(), v2 = new R.Vector3(), FB = { name: 'Feuerkugel', spd: 70, dmg: 20, cd: 1, range: 260, grav: 0, kind: 'bolt' };
  const b = { w: null, on: false, hp: 1, max: 1, pos: new R.Vector3(), vel: new R.Vector3(), yaw: 0, st: 'circle', t: 0, a: 0, tick: 0, r: 9 };
  const V0a = [.95, .8, 1], V1a = [.45, .1, 1];
  b.load = l => { if (!b.w || b.col !== l.col) { if (b.w) scene.remove(b.w.g); b.w = new Wyrm(l.col, 1.45); b.col = l.col; } return b.w.load(); };
  b.start = (l, dps) => {
    const [cx, cz] = CITY.center; b.l = l; b.on = true; b.max = b.hp = dps * 16 * l.hp; b.st = 'circle'; b.t = 3; b.a = 0; b.c = [cx, cz]; b.sp = dStats(l.dl).speed; b.vol = 0; b.tick = 0; b.end = 0;
    b.top = 0; for (let k = 0; k < 24; k++) b.top = Math.max(b.top, surfaceH(cx + Math.cos(k * .26) * 150, cz + Math.sin(k * .26) * 150)); b.top += 52;
    b.pos.set(cx + 150, b.top, cz); b.vel.set(0, 0, -20); b.w.g.visible = true; b.w.fly = 1; b.w.gape = b.w.struggle = b.w.look = 0; b.w.bow = 0;
  };
  b.stop = () => { b.on = false; if (b.w) b.w.g.visible = false; };
  b.hurt = n => {
    if (!b.on || b.end || mode === 'cine') return; b.hp -= n * (b.st === 'tired' ? 1.6 : 1); b.hit = T;
    if (Math.random() < .25) fire.emit(b.pos.x + rnd(-4, 4), b.pos.y + rnd(0, 6), b.pos.z + rnd(-4, 4), rnd(-8, 8), rnd(2, 12), rnd(-8, 8), rnd(.3, .7), 2.4, 6, V0a, V1a, .8, { drag: 1.2 });
    if (b.hp <= 0) { b.hp = 0; b.end = .001; glass(); wyrmRoar(1); shake = .8; for (let i = 0; i < 110; i++) { v1.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); fire.emit(b.pos.x + v1.x * 7, b.pos.y + 3 + v1.y * 5, b.pos.z + v1.z * 7, v1.x * rnd(10, 26), v1.y * rnd(10, 26), v1.z * rnd(10, 26), rnd(.8, 2), rnd(1.5, 3), .4, V0a, V1a, 1, { drag: 1, rise: -5 }); } }
  };
  const breathe = dt => {
    if (!b.w.mouth) return; b.w.mouth.getWorldPosition(v1); v2.copy(dragon.pos); v2.y += D.size; v2.sub(v1); const d = v2.length(); v2.normalize();
    /* der Strahl hängt dem Ziel etwas nach: wer quer wegfliegt, entkommt */
    b.dir.lerp(v2, Math.min(1, dt * 1.5)).normalize(); const s = 62;
    for (let i = 0; i < (coarse ? 5 : 7); i++) fire.emit(v1.x, v1.y, v1.z, b.dir.x * s + b.vel.x + rnd(-6, 6), b.dir.y * s + b.vel.y + rnd(-6, 6), b.dir.z * s + b.vel.z + rnd(-6, 6), rnd(.5, .85), 2.6, rnd(12, 19), V0a, V1a, 1, { drag: .4, rise: 4 });
    b.tick -= dt; if (d < 58 && b.dir.dot(v2) > .95 && b.tick <= 0) { b.tick = .34; hurtDragon(6 + b.l.mv * 1.3); }
  };
  b.update = dt => {
    if (!b.on || !b.w.ready) return; const w = b.w, g = w.g, p = dragon.pos, play = mode === 'fly';
    b.t -= dt; const dx = p.x - b.pos.x, dy = p.y + 3 - b.pos.y, dz = p.z - b.pos.z, d = Math.hypot(dx, dy, dz) || 1; let sp = b.sp * .7, tx, ty, tz, face = null;
    if (b.end) { b.end += dt; w.gape = Math.max(0, 1 - b.end); w.struggle = Math.max(0, 1 - b.end * .7); tx = b.pos.x + Math.cos(b.a) * 50; tz = b.pos.z + Math.sin(b.a) * 50; ty = b.pos.y + 34; sp = b.end < 1.4 ? 4 : b.sp * .8; w.tint.value.lerp(b.free || (b.free = C(CITY.tint).lerp(C(0xffc860), .5)), Math.min(1, dt * 1.2)); }
    else if (mode === 'cine' || b.st === 'circle') {
      b.a += dt * sp / 150; tx = b.c[0] + Math.cos(b.a + .35) * 150; tz = b.c[1] + Math.sin(b.a + .35) * 150; ty = b.top + Math.sin(b.a * 2.3) * 14; w.gape = Math.max(0, w.gape - dt * 2);
      if (play && b.t <= 0) { b.st = b.l.mv >= 2 && b.vol++ % 2 && d < 240 ? 'volley' : 'charge'; b.t = b.st === 'volley' ? 2.6 : 9; b.shot = .9; b.wind = 1; wyrmRoar(.7); }
    } else if (b.st === 'volley') {
      sp = b.sp * .25; tx = b.pos.x + dx; ty = b.pos.y; tz = b.pos.z + dz; face = 1; w.gape = 1; b.shot -= dt;
      if (b.shot <= 0 && play && T > safeT && w.mouth) { b.shot = b.l.mv >= 4 ? .42 : .6; w.mouth.getWorldPosition(v1); fireGun({ x: v1.x, y: v1.y, z: v1.z, t: null }, FB); }
      if (b.t <= 0) { b.st = 'tired'; b.t = 3.4; }
    } else if (b.st === 'charge') {
      b.wind -= dt; w.gape = 1; tx = p.x + dragon.vel.x * .5; ty = p.y + 5; tz = p.z + dragon.vel.z * .5; sp = b.wind > 0 ? 8 : b.sp * (1.1 + b.l.mv * .05);
      if (d < 54 && b.wind <= 0 || b.fire > 0) { if (!(b.fire > 0)) { b.fire = 1.5 + b.l.mv * .15; b.dir = (b.dir || new R.Vector3()).set(dx / d, dy / d, dz / d); sfx.boom(.6, 900, 1.2); } b.fire -= dt; sp = b.sp * .55; if (play) breathe(dt); if (d < 26) { tx = b.pos.x - dx; tz = b.pos.z - dz; ty = b.pos.y + 6; face = 1; } if (b.fire <= 0) { b.st = 'tired'; b.t = 4.6 - b.l.mv * .3; } }
      if (b.t <= 0 || !play) { b.st = 'tired'; b.t = 2; b.fire = 0; }
    } else { sp = b.sp * .16; tx = b.pos.x + dx; tz = b.pos.z + dz; ty = b.pos.y; w.gape = Math.max(0, w.gape - dt * 2); w.bow = Math.min(.35, w.bow + dt); if (b.t <= 0) { b.st = 'circle'; b.t = Math.max(3, 6.5 - b.l.mv * .6); b.a = Math.atan2(b.pos.z - b.c[1], b.pos.x - b.c[0]); } }
    if (b.st !== 'tired') w.bow = Math.max(0, w.bow - dt * 2);
    const fl = surfaceH(b.pos.x, b.pos.z) + 17; ty = Math.max(ty, fl); v1.set(tx - b.pos.x, ty - b.pos.y, tz - b.pos.z); const l1 = v1.length() || 1; v1.multiplyScalar(Math.min(1, l1 / 14) * sp / l1);
    b.vel.lerp(v1, Math.min(1, dt * 1.7)); b.pos.addScaledVector(b.vel, dt); if (b.pos.y < fl) b.pos.y += (fl - b.pos.y) * Math.min(1, dt * 4);
    const hv = Math.hypot(b.vel.x, b.vel.z), wy = b.end ? b.yaw : face || hv < 9 ? Math.atan2(-dx, -dz) : Math.atan2(-b.vel.x, -b.vel.z), ty2 = wrapA((b.end > 1.4 ? Math.atan2(-b.vel.x, -b.vel.z) : wy) - b.yaw), yr = clamp(ty2 * 3, -2.2, 2.2); b.yaw += yr * dt; b.roll = (b.roll || 0) + (clamp(yr * .4, -.6, .6) - (b.roll || 0)) * Math.min(1, dt * 4);
    g.position.copy(b.pos); g.position.y += Math.sin(w.flap) * -.45; g.rotation.set(clamp(b.vel.y / 40, -.5, .5) + (hv < 9 ? .25 : 0), b.yaw, b.roll, 'YXZ'); w.pose(dt);
    /* Bannsplitter um den Hals, solange der Zauber wirkt */
    if (!b.end && Math.random() < .35) fire.emit(b.pos.x + rnd(-5, 5), b.pos.y + rnd(1, 7), b.pos.z + rnd(-5, 5), rnd(-1, 1), rnd(1, 3), rnd(-1, 1), rnd(.5, 1.1), 1.1, .3, V0a, V1a, .8);
    if (b.end > 3.4 && !b.said) { b.said = 1; Lv.win(); }
  };
  b.touch = (x, y, z, r) => b.on && !b.end && (x - b.pos.x) ** 2 + (y - b.pos.y - 4) ** 2 + (z - b.pos.z) ** 2 < r * r;
  return b;
})();

/* ---------- Ablauf eines Levels ---------- */
const Lv = {
  run: null, t: 0, n: 0, over: false, susp: 0, hunted: false,
  /* Level starten; liegt es in einer anderen Stadt, wird diese erst geladen */
  go(l) {
    if (l.city !== CITY.id) { if (mode !== 'menu' && !this.run) save(); leaving = true; saveP(); try { sessionStorage.setItem('drache3d-level', l.id); } catch (e) {} location.href = location.pathname; return; }
    if (!this.run && mode !== 'menu') save();
    const h = P.hero || 'f', jobs = [loadHero(h)];
    if (l.dl >= ADULT_LEVEL || l.k === 'boss') jobs.push(loadRig('dragonAdult'));
    if (l.k === 'boss') jobs.push(Boss.load(l));
    Promise.all(jobs).then(() => this.begin(l));
  },
  begin(l) {
    sfx.init(); this.stop(); resetCity(); played = false; paused = false;
    this.run = l; this.t = 0; this.n = 0; this.over = false; this.susp = 0; this.hunted = false; this.tg = (l.t || []).map(id => targets.find(t => t.id === id)).filter(Boolean); this.total = lvCount(l); this.limit = lvLimit(l); this.started = false;
    S = fresh(); Object.assign(S, { les: true, shown: true, won: true, hv: 2, hero: P.hero || 'f', camV2: true, cam: 'tp', era: l.era !== undefined ? l.era : Math.min(2, Math.floor((l.dl - 3) / 2)), dayT: l.z, dxp: 40 * (l.dl - 1) * l.dl, grown: true, alarm: l.k === 'stealth' || l.k === 'eggs' ? 0 : 25 });
    D = dStats(l.dl); S.dhp = D.hp; S.dst = D.st; S.dfire = D.fire; dragon.size = D.size; grow = null; { const w = l.dl >= ADULT_LEVEL ? 'dragonAdult' : 'dragon'; if (rigs[w] && rigs[w].model) { rigWant = w; useRig(w, false); for (const k in rigs) if (rigs[k].model) { rigs[k].model.visible = k === w; } } }
    setHero(S.hero); setTimeout(() => setHero(S.hero), 0);
    for (const w of wards) w.dead = !((l.sh || l.k === 'stealth') && this.tg.includes(w.t));
    for (const t of targets) { placeGuns(t, S.era); if (this.tg.includes(t)) t.revealed = true; if (l.k === 'burn' || l.k === 'time') t.weak = false; }
    if (this.tg.length) S.track = '';
    syncNPCs(); Weather.set(l.st ? 1 : 0); Story.sync(); captive.gone = true;
    /* Startplatz */
    const [lx, lz] = CITY.look, d = dragon; d.net = d.netHits = 0; d.trick = null; d.landing = false; d.pitch = d.roll = 0; d.vel.set(0, 0, 0); d.speed = 0; stunT = 0; safeT = 0; grabT = 0; shake = 0; hurtFlash = 0;
    const air = (x, y, z, yaw) => { d.pos.set(x, y, z); d.yaw = camYaw = yaw; d.state = 'ridden'; d.hover = 1; rider.pos.set(x, G(x, z), z); rider.g.visible = false; this.back = 'fly'; };
    const foot = (x, z, yaw) => { rider.pos.set(x, G(x, z), z); collide(rider.pos, .45); rider.pos.y = G(rider.pos.x, rider.pos.z); rider.yaw = camYaw = yaw; rider.g.visible = true; rider.g.position.copy(rider.pos); rider.g.rotation.y = yaw; d.state = 'landed'; this.back = 'foot'; };
    if (l.k === 'rings') { const q = Rings.build(l), a = q[0].p, b = q[1].p, dx = b.x - a.x, dz = b.z - a.z, m = Math.hypot(dx, dz), x = a.x - dx / m * 85, z = a.z - dz / m * 85; air(x, Math.max(a.y, surfaceH(x, z) + 14), z, Math.atan2(-dx, -dz)); Rings.look(0); this.total = q.length; }
    else if (l.k === 'eggs') {
      /* Kreuzung nahe der Mitte, von der aus viele Gassen erreichbar sind */
      const [cx, cz] = CITY.center, no = nodeList.map(n => [n[0] * ROAD, n[1] * ROAD]).filter(n => Math.hypot(n[0] - prison.x, n[1] - prison.z) > 90 && waterDist(n[0], n[1]) < -30).sort((a, b) => Math.hypot(a[0] - cx, a[1] - cz) - Math.hypot(b[0] - cx, b[1] - cz)); const s = no[(l.i * 7) % Math.min(24, no.length)];
      const e = Eggs.build(l, s[0], s[1]); this.total = e.length; foot(s[0], s[1], Math.atan2(-(e[0].x - s[0]), -(e[0].z - s[1]))); d.pos.set(LM.lair[0], 0, LM.lair[1]); d.pos.y = G(d.pos.x, d.pos.z);
      this.guards(l.g, no.filter(n => { const r = Math.hypot(n[0] - s[0], n[1] - s[1]); return r > 55 && r < 190; }));
    } else if (l.k === 'stealth') {
      const w = this.tg[0].ward, t = w.t; let best = null; for (let k = 0; k < 40; k++) { const a = k * .157, r = 82 + (k % 3) * 9, x = w.px + Math.cos(a) * r, z = w.pz + Math.sin(a) * r; if (waterDist(x, z) > -8 || boxAt(x, z) || boxAt(x + 3, z) || boxAt(x - 3, z)) continue; const re = this.path(x, z, w.px, w.pz); if (re && (!best || re < best[2])) best = [x, z, re]; }
      const [x, z] = best || [w.px + 80, w.pz]; foot(x, z, Math.atan2(-(w.px - x), -(w.pz - z))); const a = rider.yaw; let px = x + Math.sin(a) * 9 + Math.cos(a) * 6, pz = z + Math.cos(a) * 9 - Math.sin(a) * 6; d.pos.set(px, surfaceH(px, pz), pz); d.yaw = a;
      /* auf dem kürzesten Weg vom Start steht niemand direkt im Weg */
      const lx1 = w.px - x, lz1 = w.pz - z, ll = Math.hypot(lx1, lz1) || 1, lane = n => ((n[0] - x) * lx1 + (n[1] - z) * lz1) / ll > ll ? 99 : Math.abs((n[0] - x) * lz1 - (n[1] - z) * lx1) / ll;
      for (const q of this.tg) this.guards(l.g, [0, 1, 2, 3, 4].map(k => { const b = k * 1.256 + q.x, r = 15 + (k % 2) * 8; return [q.ward.px + Math.cos(b) * r, q.ward.pz + Math.sin(b) * r]; }).filter(n => !boxAt(n[0], n[1]) && waterDist(n[0], n[1]) < -4 && (q !== t || lane(n) > 9)), q);
    } else {
      const q = this.tg[0] || { x: CITY.center[0], z: CITY.center[1] }, a = Math.atan2(-(q.x - lx), -(q.z - lz)), R1 = l.k === 'boss' ? 1 : 1; let x = lx, z = lz;
      if (Math.hypot(q.x - lx, q.z - lz) > 620) { const f = 620 / Math.hypot(q.x - lx, q.z - lz); x = q.x - (q.x - lx) * f; z = q.z - (q.z - lz) * f; }
      air(x, surfaceH(x, z) + 46 * R1, z, a);
      if (l.k === 'balloons') this.balloons(l.c);
      if (l.k === 'ships') this.ships(l);
      if (l.k === 'boss') { Boss.said = 0; Boss.start(l, this.dps()); }
    }
    camPitch = .2; aimPitch = 0; look.idle = 9; releaseAll(); goal.t = 0; goal.tg = null; lvHud.build(l);
    show(ui.menu, 0); show(ui.pause, 0); show(ui.msg, 0); show(ui.hud, 1); lvUi.close(); ROOT.classList.add('inlevel'); if (l.k === 'eggs') ROOT.classList.add('nodragon');
    mode = this.back; Geist.start(l); this.intro(l);
  },
  /* Schaden je Sekunde bei vollem Treffer: Grundlage für die Lebenspunkte des Gegners */
  dps() { return D.fireDmg * 200; },
  path(x0, z0, x1, z1) { const re = Eggs.reach(x0, z0, 150), u = Math.round((x1 - x0) / 3) + re.n, v = Math.round((z1 - z0) / 3) + re.n; let b = 1e9; for (let a = -2; a < 3; a++) for (let c = -2; c < 3; c++) { const d = re.d[(v + c) * re.W + u + a]; if (d >= 0) b = Math.min(b, d); } return b < 1e8 ? b * 3 : 0; },
  guards(n, spots, t) {
    for (let k = 0; k < n && spots.length; k++) {
      const g = makeNPC('guard'), s = spots.splice(Math.floor(hash(k * 3.3 + this.run.i, k) * spots.length), 1)[0]; g.lv = 1; g.x = s[0]; g.z = s[1];
      if (t) { g.post = { t, x: s[0], z: s[1], yaw: Math.atan2(-(s[0] - t.ward.px), -(s[1] - t.ward.pz)), ph: rnd(0, 6) }; g.state = 'post'; g.yaw = g.post.yaw; }
      else { const nd = [Math.round(s[0] / ROAD), Math.round(s[1] / ROAD)], nb = nbrs(nd); g.node = nd; g.next = nb.length ? pick(nb) : nd; g.tx = g.next[0] * ROAD; g.tz = g.next[1] * ROAD; }
    }
  },
  balloons(n) {
    const [cx, cz] = CITY.center; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + this.run.i, r = 110 + 190 * hash(i * 2.7, this.run.i), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; spawnBalloon(x, surfaceH(x, z) + 48 + 42 * hash(i, 5.5), z); }
  },
  ships(l) {
    /* Schiffe in die Nähe der Stadt holen, auseinandergezogen */
    this.sh = []; const [cx, cz] = CITY.center; ships.forEach((s, i) => { let b = null, bd = 1e9; for (let q = -1200; q <= 1200; q += 40) { const [x, z] = s.lane(q); if (waterDist(x, z) < 12 || Math.max(Math.abs(x), Math.abs(z)) > 1200) continue; const near = this.sh.reduce((m, o) => Math.min(m, Math.hypot(o.x - x, o.z - z)), 1e9), v = Math.hypot(x - cx, z - cz) + (near < 230 ? 900 : 0); if (v < bd) { bd = v; b = [q, x, z]; } } if (b && this.sh.length < l.c) { s.s = b[0]; s.x = b[1]; s.z = b[2]; s.max = s.hp = this.dps() * 1.6; s.lv = 1; this.sh.push(s); } });
    this.total = this.sh.length;
  },
  /* kurzer Blick aufs Ziel, ein Satz, los */
  intro(l) {
    const K = LV_KIND[l.k], say = K.say(this.total, l), me = (this.back === 'fly' ? dragon.pos : rider.pos).clone(); let A, h = 10, r = 60;
    if (l.k === 'rings') { const q = Rings.list[Math.min(2, Rings.list.length - 1)]; A = q.p.clone(); r = 62; h = 16; }
    else if (l.k === 'eggs') { const q = Eggs.list[0]; A = new R.Vector3(q.x, G(q.x, q.z) + 1.5, q.z); r = 10; h = 6; }
    else if (l.k === 'balloons') { const q = balloons[0]; A = new R.Vector3(q.x, q.top + 8, q.z); r = 42; h = 8; }
    else if (l.k === 'ships') { const q = this.sh[0]; A = new R.Vector3(q.x, 6, q.z); r = 58; h = 20; }
    else if (l.k === 'boss') { A = Boss.pos; r = 40; h = 9; }
    else if (l.k === 'stealth') { const w = this.tg[0].ward; A = new R.Vector3(w.px, G(w.px, w.pz) + 3, w.pz); r = 24; h = 15; }
    else { const t = this.tg[0]; A = new R.Vector3(t.x, t.base + t.d.h * .5, t.z); r = t.d.r + 58; h = t.d.h * .5 + 26; }
    /* freie Seite suchen, möglichst aus Richtung des Spielers */
    const a0 = Math.atan2(me.z - A.z, me.x - A.x); let a = a0; for (const o of [0, .4, -.4, .8, -.8, 1.3, -1.3, 1.9, -1.9, 2.6]) { let ok = true; for (let k = 1; k <= 8; k++) if (surfaceH(A.x + Math.cos(a0 + o) * r * k / 8, A.z + Math.sin(a0 + o) * r * k / 8) > A.y + (h - 1) * k / 8) { ok = false; break; } if (ok) { a = a0 + o; break; } }
    const y = this.back === 'foot' ? [camYaw, .2, 0] : [camYaw, .2, 0]; this.cine = true;
    Cine.play([{ d: l.k === 'boss' ? 4.2 : 3.1, fi: .3, fo: .25, wide: 1.6, say, ini() { if (l.k === 'boss') wyrmRoar(1); }, cam(u, t, c) { const q = a + .28 - u * .5, k = r * (1.12 - .14 * eio(u)); c.p.set(A.x + Math.cos(q) * k, A.y + h, A.z + Math.sin(q) * k); const s = surfaceH(c.p.x, c.p.z) + 3; if (c.p.y < s) c.p.y = s; c.l.copy(A); c.fov = 50; } }], () => {
      this.cine = false; if (this.run !== l) return; [camYaw, camPitch, aimPitch] = y; this.started = true; safeT = T + 3; toast(l.n, 2); sfx.tone(520, 780, .3, 'triangle', .09);
    });
    Cine.back = this.back;
  },
  /* Wer ist wach? Nur die Ziele des Levels, bei „hot“ alle */
  awake(t) { return this.tg.includes(t) || !!this.run.hot; },
  open() { return this.tg.filter(t => this.run.k === 'stealth' ? t.ward && !t.ward.dead : !t.dead); },
  /* eigenes Ziel für Arten ohne Stützpunkte; false: übliche Zielführung */
  goal(set, me, foot) {
    const l = this.run, K = LV_KIND[l.k], near = a => a.reduce((x, y) => !x || (y.x - me.x) ** 2 + (y.z - me.z) ** 2 < (x.x - me.x) ** 2 + (x.z - me.z) ** 2 ? y : x, null);
    if (this.over) { goal.step = 3; goal.tg = null; goal.on = false; goal.text = ''; return true; }
    if (l.k === 'stealth' || l.k === 'burn' || l.k === 'time') return !this.open().length && (goal.on = false, goal.step = 3, goal.tg = null, goal.text = '', true);
    goal.step = 3; goal.tg = null; goal.word = '';
    if (foot && l.k !== 'eggs' && dragon.state === 'landed') { const p = dragon.pos; set('Auf den Drachen', p.x, p.y + 5 + 5 * D.size, p.z, 'mount'); goal.mount = true; return true; }
    goal.t = 0;
    if (l.k === 'rings') { const q = Rings.list[this.n]; if (q) set(K.goal, q.p.x, q.p.y, q.p.z, K.ic); }
    else if (l.k === 'eggs') { const q = near(Eggs.list.filter(e => !e.got)); if (q) set(K.goal, q.x, G(q.x, q.z) + 4, q.z, K.ic); }
    else if (l.k === 'balloons') { const q = near(balloons.filter(b => !b.dead)); if (q) set(K.goal, q.x, q.y + 18, q.z, K.ic); }
    else if (l.k === 'ships') { const q = near(this.sh.filter(s => !s.dead)); if (q) set(K.goal, q.x, 24, q.z, K.ic); }
    else if (l.k === 'boss') { goal.on = false; if (Boss.on && !Boss.end) set(Boss.st === 'tired' ? 'Jetzt! Feuer!' : Boss.st === 'charge' && Boss.fire > 0 ? 'Weich aus!' : K.goal, Boss.pos.x, Boss.pos.y + 13, Boss.pos.z, K.ic); }
    return true;
  },
  lock(list) { if (Boss.on && !Boss.end) list.push({ o: Boss, x: Boss.pos.x, y: Boss.pos.y + 4, z: Boss.pos.z, r: 8, name: this.run.n, hp: Boss.hp / Boss.max, w: .6 }); },
  hit(pt) { if (Boss.on && Boss.touch(pt.x, pt.y, pt.z, 10.5)) { Boss.hurt(D.fireDmg); return true; } return false; },
  blast(p, r, dmg) { if (Boss.touch(p.x, p.y, p.z, r)) Boss.hurt(dmg * 1.5); },
  noLand() { return this.run && this.run.k === 'stealth' && this.open().some(t => Math.hypot(t.ward.px - dragon.pos.x, t.ward.pz - dragon.pos.z) < 58); },
  point(txt) { this.n++; buzz(20); sfx.tone(620 + this.n * 25, 940 + this.n * 40, .22, 'triangle', .1); goal.t = 0; if (this.n >= this.total) { if (this.run.k !== 'boss') setTimeout(() => this.win(), 900); this.doneAt = this.doneAt || this.t; this.fin = true; } else if (txt) toast(txt, 1.2); },
  update(dt) {
    const l = this.run; if (!l) return; Weather.update(dt);
    if (l.k === 'rings') Rings.update(dt, this.n);
    if (l.k === 'eggs') for (const e of Eggs.list) { if (e.got) { e.got += dt; e.g.position.y += dt * 5; e.g.scale.setScalar(Math.max(.001, 1 - e.got * 1.6)); if (e.got > .62) e.g.visible = false; } else { e.m.rotation.y += dt * .8; e.m.position.y = 1.15 + Math.sin(T * 2 + e.x) * .12; } }
    Boss.update(dt);
    if (this.over || !this.started || mode === 'cine') return;
    if (!this.fin) this.t += dt;
    Geist.update(dt);
    const p = dragon.pos;
    if (l.k === 'rings' && mode === 'fly' && !this.fin) { const q = Rings.list[this.n]; if (q && p.distanceTo(tmpL.set(q.p.x, q.p.y - 2.5 * D.size, q.p.z)) < 13) { for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; tmpL.set(Math.cos(a) * 11, Math.sin(a) * 11, 0).applyQuaternion(q.g.quaternion); fire.emit(q.p.x + tmpL.x, q.p.y + tmpL.y, q.p.z + tmpL.z, tmpL.x * 1.4, tmpL.y * 1.4, tmpL.z * 1.4, rnd(.5, 1), 2, .4, [1, .95, .7], [1, .55, .1], 1, { drag: 1 }); } this.point(); Rings.look(this.n); } }
    if (l.k === 'eggs' && mode === 'foot') for (const e of Eggs.list) if (!e.got && Math.hypot(e.x - rider.pos.x, e.z - rider.pos.z) < 2.6) { e.got = .001; for (let i = 0; i < 26; i++) fire.emit(e.x, G(e.x, e.z) + 1.2, e.z, rnd(-5, 5), rnd(2, 9), rnd(-5, 5), rnd(.4, .9), .7, .1, [1, .95, .7], [1, .55, .1], 1, { drag: 1 }); this.point(); }
    if (l.k === 'stealth' || l.k === 'eggs') { this.susp = Math.max(this.susp, S.susp); if (S.hunted) this.hunted = true; }
    if (l.k === 'balloons') { const a = balloons.filter(b => !b.dead).sort((x, y) => Math.hypot(x.x - p.x, x.z - p.z) - Math.hypot(y.x - p.x, y.z - p.z)); a.forEach((b, i) => { b.calm = i > (l.dl > 6 ? 2 : 1); }); }
    S.alarm = clamp(S.alarm, 0, l.k === 'stealth' || l.k === 'eggs' ? 15 : l.sh ? 29 : 45); S.won = true;   // unter 30 schießen Schildanlagen keine Netze
    if (this.limit && this.t > this.limit && !this.fin) this.lose('Die Zeit ist um.');
  },
  win() {
    if (!this.run || this.over) return; this.over = true; const l = this.run, t = this.doneAt || this.t, hp = S.dhp / D.hp;
    const two = l.k === 'boss' ? hp >= .35 : lvTimed(l) ? t <= lvPar(l, 2) : !this.hunted, three = two && (l.k === 'boss' ? hp >= .65 : lvTimed(l) ? t <= lvPar(l, 3) : this.susp < 60), st = 1 + two + three;
    const had = P.stars[l.id] || 0; let g = 0; const w = lvGold(l); for (let i = had; i < st; i++) g += w[i]; if (!g) g = 15; P.gold += g; P.stars[l.id] = Math.max(had, st); if (!P.best[l.id] || t < P.best[l.id]) P.best[l.id] = Math.round(t * 10) / 10; saveP(); Geist.finish(l, t);
    if (mode === 'foot') heroCheer(); S.dhp = Math.max(S.dhp, 1); safeT = T + 99; buzz(60); [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => sfx.tone(f, f * 1.01, .35, 'triangle', .1), i * 110));
    setTimeout(() => this.result(l, st, g, t), 700);
  },
  lose(why) { if (!this.run || this.over) return; this.over = true; safeT = T + 99; sfx.tone(300, 90, .9, 'triangle', .12); const l = this.run; setTimeout(() => this.result(l, 0, 0, this.t, why), mode === 'crash' ? 100 : 500); },
  result(l, st, g, t, why) { if (this.run !== l) return; releaseAll(); freeMouse(); this.hold = true; paused = true; lvUi.result(l, st, g, t, why); },
  /* alles Level-Eigene wegräumen */
  stop() { Geist.stop(); if (Cine.on && this.cine) Cine.end(); this.run = null; this.fin = false; this.doneAt = 0; this.started = false; Rings.clear(); Eggs.clear(); Boss.stop(); Weather.set(0); ROOT.classList.remove('inlevel', 'nodragon'); for (let i = npcs.length - 1; i >= 0; i--) if (npcs[i].lv) { scene.remove(npcs[i].g); npcs.splice(i, 1); } for (const s of ships) { s.lv = 0; s.max = 40; } },
  quit() { this.stop(); resetCity(); played = false; paused = false; mode = 'menu'; S = fresh(); Story.sync(); dragon.state = 'menu'; dragon.pos.set(...CITY.menuStart.slice(0, 3)); dragon.yaw = CITY.menuStart[3]; dragon.speed = 32; dragon.pitch = dragon.roll = 0; rider.g.visible = false; S.cam = 'fp'; closeDialog(); show(ui.pause, 0); show(ui.hud, 0); show(ui.msg, 0); show(ui.menu, 1); ui.bCont.hidden = !hasSave(); }
};
const tmpL = new R.Vector3();
/* Stadt in den Ausgangszustand versetzen, ohne die Seite neu zu laden */
const resetCity = () => {
  for (const t of targets) { unburnTarget(t); t.dead = false; t.hp = t.max; t.sink = 0; t.burn = 0; t.revealed = t.weak = false; t.g.position.y = 0; }
  for (const w of wards) { w.dead = false; wardUpLook(w); }
  for (const s of ships) { s.dead = 0; s.burn = 0; s.hp = 40; buildShip(s, S.era); s.g.rotation.z = 0; }
  S.burnt = []; S.hv = 2; applyHouses();
  for (const n of npcs) { if (n.post) { n.state = 'post'; n.x = n.post.x; n.z = n.post.z; } else n.state = 'patrol'; n.sees = false; }
  for (const b of balloons.splice(0)) scene.remove(b.g); for (const q of shots.splice(0)) scene.remove(q.m); for (const q of balls.splice(0)) scene.remove(q.m);
  if (CITY.chain) chain.position.y = 0;
  sab = null; context = null; dragon.net = 0; S.track = '';
};

/* ---------- Anzeige im Level: Zeichen, Zähler, Uhr ---------- */
const lvHud = (() => {
  const e = document.createElement('div'); e.id = 'lvh'; $('goalc').prepend(e); let a, b, c, k1 = '', k2 = '';
  const bb = document.createElement('div'); bb.id = 'bossb'; bb.hidden = true; bb.innerHTML = '<b></b><span class="bar"><i></i></span>'; $('hud').append(bb); const bn = bb.firstChild, bi = bb.querySelector('i');
  return {
    build(l) { e.innerHTML = `<span class="sp on">${svg(LV_KIND[l.k].ic)}</span><b></b><u>${svg('clock')}<i></i></u>`; a = e.querySelector('b'); b = e.querySelector('u'); c = b.querySelector('i'); b.hidden = !lvTimed(l); a.hidden = l.k === 'boss' || Lv.total < 2; k1 = k2 = ''; bb.hidden = l.k !== 'boss'; bn.textContent = l.n; },
    update() {
      if (!Lv.run) { if (!bb.hidden) bb.hidden = true; return; }
      const l = Lv.run, x = `${Lv.n} / ${Lv.total}`; if (x !== k1) { k1 = x; a.textContent = x; }
      const rest = Lv.limit ? Lv.limit - Lv.t : Lv.t, y = mmss(Math.max(0, Math.ceil(rest))); if (y !== k2) { k2 = y; c.textContent = y; b.classList.toggle('low', !!Lv.limit && rest < 11); if (Lv.limit && rest < 6 && rest > 0 && !Lv.fin) sfx.tone(880, 880, .08, 'square', .04); }
      if (l.k === 'boss') { bi.style.transform = `scaleX(${clamp(Boss.hp / Boss.max, 0, 1)})`; bb.classList.toggle('open', Boss.st === 'tired' && !Boss.end); }
    }
  };
})();
