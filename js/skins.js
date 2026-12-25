/* Drache 3D – Profil und Aussehen.
   Das Profil (Gold, gekaufte Skins, Sterne der Levels) gehört dem Spieler und überlebt ein neues Spiel.
   Drachenhäute sind ein Schuppen-Shader über den vorhandenen Modellen, Rückenschmuck wird auf den Rücken gesetzt. */

/* ---------- Profil ---------- */
const PKEY = 'drache3d-profil';
const P = { v: 1, gold: null, own: {}, wear: { skin: 'natur', flame: 'rot', back: 'ohne', cloth: 'natur' }, stars: {}, best: {}, seen: {} };
try { const o = JSON.parse(localStorage.getItem(PKEY) || 'null'); if (o) { const w = Object.assign({}, P.wear, o.wear); Object.assign(P, o); P.wear = w; } } catch (e) {}
/* erster Start mit Profil: Gold aus dem laufenden Abenteuer übernehmen */
if (P.gold === null) { let g = 40; try { const s = JSON.parse(localStorage.getItem('drache3d-istanbul-v1') || 'null'); if (s && s.gold >= 0) g = Math.max(40, s.gold | 0); } catch (e) {} P.gold = g; }
const saveP = () => { try { localStorage.setItem(PKEY, JSON.stringify(P)); } catch (e) {} };

/* ---------- Angebot ----------
   skin: a Rücken, b Bauch und Flughaut, g Leuchtadern, m Muster (0 schlicht, 1 Adern, 2 Metall, 3 Sterne, 4 Streifen, 5 Schimmer, 6 Geist), ga Leuchtstärke */
const WARE = {
  skin: [
    { id: 'natur', name: 'Natur', cost: 0, sw: ['#8a6a3a', '#d9b27a'] },
    /* eigene Gestalt und eigenes Material: arten.js */
    { id: 'kristall', name: 'Kristalldrache', cost: 400, art: 1, sw: ['#1c6fc0', '#c9f6ff'] },
    { id: 'fels', name: 'Felsendrache', cost: 400, art: 1, sw: ['#6d675c', '#7a9a3a'] },
    { id: 'wald', name: 'Walddrache', cost: 500, art: 1, sw: ['#5a3d22', '#86b52f'] },
    { id: 'meer', name: 'Meeresdrache', cost: 500, art: 1, sw: ['#0c3f6e', '#e0508f'] },
    { id: 'klotz', name: 'Klötzchendrache', cost: 600, art: 1, sw: ['#b98a4a', '#6a4a28'] },
    { id: 'fell', name: 'Schneepelz', cost: 700, art: 1, sw: ['#ffffff', '#9fb0c4'] },
    { id: 'feder', name: 'Federdrache', cost: 800, art: 1, sw: ['#19b3a6', '#d8306a'] },
    { id: 'uhr', name: 'Uhrwerkdrache', cost: 900, art: 1, sw: ['#8b929b', '#d9a441'] },
    { id: 'lava', name: 'Vulkandrache', cost: 1000, art: 1, sw: ['#15100f', '#ff5a12'] },
    { id: 'knochen', name: 'Knochendrache', cost: 1200, art: 1, sw: ['#e8dfc8', '#19e08c'] },
    /* nur andere Schuppenfarben */
    { id: 'smaragd', name: 'Smaragd', cost: 60, a: 0x1f7a3c, b: 0xbfe07a, g: 0, m: 4, sw: ['#1f7a3c', '#bfe07a'] },
    { id: 'rubin', name: 'Rubin', cost: 60, a: 0xa3161c, b: 0xf0a35c, g: 0, m: 4, sw: ['#a3161c', '#f0a35c'] },
    { id: 'saphir', name: 'Saphir', cost: 80, a: 0x1b4fa8, b: 0xa9d4f2, g: 0, m: 4, sw: ['#1b4fa8', '#a9d4f2'] },
    { id: 'tiger', name: 'Tiger', cost: 120, a: 0xd8721a, b: 0xf6dca0, g: 0x140a06, m: 7, sw: ['#d8721a', '#2a1408'] },
    { id: 'glut', name: 'Glut', cost: 200, a: 0x1c1412, b: 0x4a2418, g: 0xff5a12, ga: 2.3, m: 1, sw: ['#1c1412', '#ff5a12'] },
    { id: 'frost', name: 'Frost', cost: 200, a: 0x9cc6dc, b: 0xf2fbff, g: 0x48d4ff, ga: 1.2, m: 1, sw: ['#9cc6dc', '#48d4ff'] },
    { id: 'gold', name: 'Goldschuppen', cost: 300, a: 0xe0a02a, b: 0xffe9a0, g: 0, m: 2, sw: ['#e0a02a', '#fff0b8'] },
    { id: 'schatten', name: 'Schatten', cost: 300, a: 0x0c0a14, b: 0x2a1c40, g: 0xa03cff, ga: 2, m: 1, sw: ['#0c0a14', '#a03cff'] },
    { id: 'perle', name: 'Perlmutt', cost: 350, a: 0xcfc6dc, b: 0xffffff, g: 0, m: 5, sw: ['#f3c6e6', '#a8e6ef'] },
    { id: 'sterne', name: 'Sternenhimmel', cost: 400, a: 0x0d1440, b: 0x4a2a80, g: 0xdfe8ff, ga: 2.4, m: 3, sw: ['#0d1440', '#b9c8ff'] }
  ],
  /* c: Farben (Kern, Rand, Kern aus Reitersicht), form: eigene Gestalt aus flammen.js, h: Farbe brennender Häuser */
  flame: [
    { id: 'rot', name: 'Drachenrot', cost: 0, c: [[1, .95, .65], [.9, .14, .02], [1, .62, .18]], sw: ['#ffe28a', '#e2300c'] },
    { id: 'bluete', name: 'Blütensturm', cost: 350, form: 1, h: [[1, .85, .92], [1, .16, .5]], c: [[1, .85, .92], [1, .2, .5], [1, .6, .8]], sw: ['#ffd0e2', '#ff5a94'] },
    { id: 'eis', name: 'Eissturm', cost: 450, form: 1, h: [[.86, .97, 1], [.1, .45, 1]], c: [[.85, .96, 1], [.1, .45, 1], [.5, .8, 1]], sw: ['#e2f7ff', '#3a9cff'] },
    { id: 'gift', name: 'Giftwolke', cost: 500, form: 1, h: [[.9, 1, .5], [.1, .6, .06]], c: [[.85, 1, .4], [.12, .6, .06], [.6, .95, .2]], sw: ['#b8f03a', '#7a2a9a'] },
    { id: 'lava', name: 'Lavaregen', cost: 600, form: 1, c: [[1, .8, .35], [.85, .1, .01], [1, .5, .12]], sw: ['#ff8a1e', '#2a1410'] },
    { id: 'stern', name: 'Sternenfeuer', cost: 700, form: 1, h: [[1, .95, .7], [1, .55, .1]], c: [[1, .95, .7], [1, .55, .1], [1, .8, .35]], sw: ['#ffe27a', '#ff9a1e'] },
    { id: 'blitz', name: 'Blitzstrahl', cost: 800, form: 1, c: [[.9, .96, 1], [.2, .4, 1], [.6, .78, 1]], sw: ['#e8f2ff', '#3a62ff'] },
    { id: 'geist', name: 'Geisterfeuer', cost: 900, form: 1, h: [[.65, 1, .9], [.02, .5, .42]], c: [[.65, 1, .9], [.02, .5, .42], [.4, .95, .8]], sw: ['#aefff0', '#0c7a6a'] },
    { id: 'sonne', name: 'Sonnenstrahl', cost: 1100, form: 1, c: [[1, .95, .7], [1, .45, .05], [1, .75, .3]], sw: ['#fff2b8', '#ff8a10'] },
    /* nur andere Farben */
    { id: 'blau', name: 'Eisblau', cost: 80, c: [[.78, .95, 1], [.04, .3, 1], [.4, .74, 1]], sw: ['#c8f2ff', '#1257ff'] },
    { id: 'gruen', name: 'Giftgrün', cost: 80, c: [[.92, 1, .6], [.06, .7, .1], [.6, 1, .28]], sw: ['#eaff9a', '#17a51f'] },
    { id: 'rosa', name: 'Rosenfeuer', cost: 80, c: [[1, .85, .95], [1, .1, .5], [1, .5, .78]], sw: ['#ffd6ee', '#ff2f8a'] },
    { id: 'weiss', name: 'Sternenlicht', cost: 120, c: [[1, 1, 1], [.7, .78, 1], [.95, .97, 1]], sw: ['#ffffff', '#b8c8ff'] },
    { id: 'bunt', name: 'Regenbogen', cost: 250, c: [[1, 1, 1], [1, .2, .2], [1, .8, .8]], rainbow: 1, sw: ['#ff5a5a', '#5aa8ff'] }
  ],
  back: [
    { id: 'ohne', name: 'Ohne', cost: 0, sw: ['#4a4a58', '#2a2a36'] },
    { id: 'dornen', name: 'Dornenkamm', cost: 160, kind: 'spike', c: 0xe9dcc0, sw: ['#e9dcc0', '#8a7a5a'] },
    { id: 'eisen', name: 'Eisenpanzer', cost: 300, kind: 'plate', c: 0x9aa3ad, t: 0xd8a63a, sw: ['#9aa3ad', '#d8a63a'] },
    { id: 'kristall', name: 'Kristallkamm', cost: 450, kind: 'crystal', c: 0x49d8ff, sw: ['#49d8ff', '#d8f8ff'] },
    { id: 'koenig', name: 'Königspanzer', cost: 750, kind: 'plate', c: 0xe8b43a, t: 0xb3182a, gem: 1, sw: ['#e8b43a', '#b3182a'] }
  ],
  cloth: [
    { id: 'natur', name: 'Drachenreiter', cost: 0, sw: ['#4a2a5a', '#1f5a68'] },
    /* echte Kostüme: kleider.js */
    { id: 'ritter', name: 'Ritterrüstung', cost: 300, kit: 1, h: [.6, .05, 1.2], sw: ['#9aa3ad', '#a81522'] },
    { id: 'wald', name: 'Waldgewand', cost: 350, kit: 5, h: [.27, .6, .7], sw: ['#356f1c', '#c98a24'] },
    { id: 'pirat', name: 'Seeräuber', cost: 400, kit: 6, h: [.6, .5, .55], sw: ['#2a1c16', '#e0a83a'] },
    { id: 'magier', name: 'Sternenmagier', cost: 500, kit: 2, h: [.65, .75, .7], sw: ['#1c2470', '#ffe49a'] },
    { id: 'koenig', name: 'Königsmantel', cost: 650, kit: 3, h: [.98, .8, .8], sw: ['#a81522', '#e0a83a'] },
    { id: 'drache', name: 'Drachenrüstung', cost: 800, kit: 4, h: [.43, .55, .7], sw: ['#1e4a3a', '#57b08a'] },
    /* nur andere Stofffarben */
    { id: 'rot', name: 'Feuerrot', cost: 40, h: [.0, .78, .9], sw: ['#a3202a', '#5a1018'] },
    { id: 'gruen', name: 'Moosgrün', cost: 40, h: [.33, .5, .8], sw: ['#3a6a3a', '#1f3a24'] },
    { id: 'blau', name: 'Meerblau', cost: 40, h: [.6, .75, 1], sw: ['#2a5aa8', '#142a5a'] },
    { id: 'weiss', name: 'Schneeweiß', cost: 80, h: [.6, .06, 2.6], sw: ['#eef2f6', '#a8b4c0'] },
    { id: 'schwarz', name: 'Nachtschatten', cost: 80, h: [.7, .2, .42], sw: ['#1c1c26', '#3a3a4a'] },
    { id: 'gold', name: 'Goldstoff', cost: 120, h: [.12, .8, 1.9], sw: ['#e8b43a', '#8a5a14'] }
  ]
};
const WARE_NAME = { skin: 'Drache', flame: 'Flamme', back: 'Rücken', cloth: 'Kleidung' };
const wareOf = (k, id) => WARE[k].find(w => w.id === id) || WARE[k][0];
const owns = (k, w) => !w.cost || !!P.own[k + ':' + w.id];

/* ---------- Schuppen-Shader ---------- */
const skinU = { skA: { value: new THREE.Color(1, 1, 1) }, skB: { value: new THREE.Color(1, 1, 1) }, skG: { value: new THREE.Color(0, 0, 0) }, skM: { value: 0 }, skOn: { value: 0 }, skT: { value: 0 } };
const SKIN_FN = `
uniform vec3 skA; uniform vec3 skB; uniform vec3 skG; uniform float skM; uniform float skOn; uniform float skT;
varying vec3 vSk; varying float vLea; uniform vec2 skL;
vec3 skEm = vec3(0.0); float skRough = -1.0; float skMetal = -1.0;
float skH(vec3 p){ p = fract(p * .3183099 + vec3(.71, .113, .419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float skN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(skH(i), skH(i + vec3(1,0,0)), f.x), mix(skH(i + vec3(0,1,0)), skH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(skH(i + vec3(0,0,1)), skH(i + vec3(1,0,1)), f.x), mix(skH(i + vec3(0,1,1)), skH(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;
/* vor den Lichtern: Farbe umrechnen; Leder und Sattel (rötlich) behalten ihre Farbe */
const SKIN_COL = `
if (skOn > 0.5) {
  vec3 c0 = diffuseColor.rgb; float g = dot(c0, vec3(.3, .59, .11));
  float leather = max(smoothstep(skL.x, skL.y, c0.r / max(c0.g, .002)) * min(vLea, 1.0), smoothstep(1.2, 1.7, vLea));
  float bel = smoothstep(.10, .34, g); skRough = .82;
  float det = clamp(g / mix(.09, .34, bel), .35, 1.75);
  vec3 col = mix(skA, skB, bel) * (.42 + .58 * det);
  if (skM > 3.5 && skM < 4.5) { float s = skN(vSk * vec3(5.0, 5.0, 11.0)); col *= .82 + .4 * smoothstep(.35, .7, s); }
  if (skM > 6.5) { float w = vSk.z * 15.0 + skN(vSk * 7.0) * 3.4 + vSk.x * 3.0; float st = smoothstep(.34, .52, abs(fract(w * .5) - .5) * 2.0 - .22 + (1.0 - bel) * .12); col = mix(skG, col, mix(st, 1.0, bel * .55)); }
  if (skM > .5 && skM < 1.5) {
    float n = skN(vSk * 17.0) * .66 + skN(vSk * 38.0) * .34, hm = smoothstep(.3, .62, skN(vSk * 6.0 + 3.7));
    float v = 1.0 - smoothstep(.0, .012 + .03 * hm, abs(n - .5)); float puls = .72 + .28 * sin(skT * 1.4 + vSk.z * 9.0);
    skEm = skG * v * puls * (1.0 - bel * .55); }
  if (skM > 1.5 && skM < 2.5) { skMetal = .82; skRough = .34; col *= 1.05; }
  if (skM > 2.5 && skM < 3.5) {
    float neb = skN(vSk * 5.0 + vec3(0.0, skT * .03, 0.0)); col = mix(col, vec3(.42, .12, .55), smoothstep(.45, .8, neb) * .6);
    vec3 q = vSk * 46.0, id = floor(q); float r = skH(id); vec3 o = fract(q) - .5; float tw = .55 + .45 * sin(skT * 1.7 + r * 40.0);
    skEm = skG * step(.93, r) * smoothstep(.36, .05, length(o)) * tw + vec3(.10, .05, .22) * smoothstep(.5, .9, neb); }
  if (skM > 4.5 && skM < 5.5) { float f = pow(1.0 - abs(dot(normalize(vViewPosition), normalize(vNormal))), 1.2); float ph = f * 5.2 + vSk.z * 3.0 + skN(vSk * 5.0) * 1.6; col *= .74 + .34 * cos(vec3(0.0, 2.1, 4.2) + ph); skRough = .32; skMetal = .25; }
  diffuseColor.rgb = mix(col, c0, leather); skEm *= 1.0 - leather; if (leather > .5) { skMetal = -1.0; skRough = -1.0; }
}
`;
/* in den bestehenden onBeforeCompile der Drachenmodelle einhängen; box: Ausmaße der Geometrie in Ruhestellung */
const skinPatch = (sh, geom, lea = [1.42, 1.7], art = {}) => {
  if (!geom.boundingBox) geom.computeBoundingBox();
  const b = geom.boundingBox, s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), k = (art.k || 1) / Math.max(s.x, s.y, s.z, 1e-6), E = art.eyes || [[9, 9, 9, .01], [9, 9, 9, .01], [9, 9, 9, .01]];
  Object.assign(sh.uniforms, skinU, { skK: { value: new THREE.Vector4(c.x, c.y, c.z, k) }, skL: { value: new THREE.Vector2(lea[0], lea[1]) }, arE1: { value: new THREE.Vector4(...E[0]) }, arE2: { value: new THREE.Vector4(...E[1]) }, arNo: { value: new THREE.Vector4(...E[2]) } });
  const dA = '#ifndef ART\n#define ART 0\n#endif\n';
  sh.vertexShader = dA + 'uniform vec4 skK;\nvarying vec3 vSk;\nattribute float aLea;\nvarying float vLea;\n#if ART > 0\nattribute vec4 aArt; attribute vec4 aFl; varying vec4 vArt; varying vec4 vFl; varying float vNy;\n#endif\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSk = (position - skK.xyz) * skK.w; vLea = aLea;' + ART_VERT);
  sh.fragmentShader = dA + SKIN_FN + ART_FN + sh.fragmentShader
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + ART_NORM)
    .replace('#include <alphatest_fragment>', SKIN_COL + ART_COL + '#include <alphatest_fragment>')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (skRough >= 0.0) roughnessFactor = skRough;\nif (skMetal >= 0.0) metalnessFactor = skMetal;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += skEm;');
};
/* Stoff der Figur umfärben: Haut, Haare und Leder (warme Töne) bleiben, nur Violett, Blau und Rosé des Umhangs wechseln */
const clothU = { clH: { value: new THREE.Vector3(0, 0, 1) }, clOn: { value: 0 }, clM: { value: 0 }, skT: skinU.skT };
const clothPatch = sh => {
  Object.assign(sh.uniforms, clothU);
  sh.vertexShader = 'varying vec3 vCl;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vCl = position * CLK;');
  sh.fragmentShader = 'uniform vec3 clH; uniform float clOn; uniform float clM; uniform float skT; varying vec3 vCl; float clR = -1.0; float clMt = -1.0; vec3 clE = vec3(0.0);\nfloat clHs(vec3 p){ p = fract(p * .3183099 + vec3(.71, .113, .419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\nvec3 clRgb(vec3 c){ vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0); return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y); }\n' +
    sh.fragmentShader.replace('#include <alphatest_fragment>', `
if (clOn > 0.5) { vec3 c0 = diffuseColor.rgb; float mx = max(c0.r, max(c0.g, c0.b)), cool = smoothstep(-.12, .1, (c0.b - c0.g) / max(mx, .004)) ;
  float teal = smoothstep(.02, .2, (c0.b - c0.r) / max(mx, .004)); float k = max(cool, teal) * smoothstep(.0, .012, mx);
  float lum = min(1.0, mx * 1.25 * clH.z); vec3 cn = clRgb(vec3(clH.x, clH.y, lum));
  if (clM > .5) { float th = atan(vCl.z, vCl.x), y = vCl.y, m = 0.0, r = .8; lum = clamp(mx * 1.6, .12, 1.0);
    if (clM < 1.5) { float b = fract(y * 19.0), s = smoothstep(.0, .12, b); cn = vec3(.40, .43, .47) * (.55 + .7 * lum) * (.35 + .65 * s) * (1.0 + .5 * smoothstep(.82, .97, b)); m = .9; r = .34; }
    else if (clM < 2.5) { vec3 q = vCl * 26.0, id = floor(q); float h = clHs(id); cn = mix(vec3(.012, .018, .10), vec3(.05, .05, .26), lum); clE = vec3(1.0, .82, .42) * step(.86, h) * smoothstep(.30, .05, length(fract(q) - .5)) * (.7 + .3 * sin(skT * 1.6 + h * 40.0)) * 1.4 * k; }
    else if (clM < 3.5) { vec2 g = vec2(th * 5.0, y * 16.0); float d = abs(fract(g.x + g.y * .5) - .5) + abs(fract(g.x - g.y * .5) - .5), l = smoothstep(.10, .04, abs(d - .5)); cn = mix(vec3(.30, .012, .03) * (.4 + 1.1 * lum), vec3(.72, .42, .09) * (.5 + .8 * lum), l); m = l * .85; r = mix(.75, .35, l); }
    else if (clM < 4.5) { vec2 g = vec2(th * 7.0, y * 30.0); float row = floor(g.y); vec2 f = vec2(fract(g.x + row * .5) - .5, fract(g.y)); float d = length(f * vec2(1.0, .8) - vec2(0.0, .55)); cn = mix(vec3(.012, .06, .045), vec3(.10, .34, .24), smoothstep(.62, .2, d)) * (.5 + .9 * lum); m = .55; r = .38; }
    else if (clM < 5.5) { vec3 q = vCl * 22.0; float h = clHs(floor(q)), h2 = clHs(floor(q * 2.3 + 7.0)); cn = mix(vec3(.035, .09, .016), vec3(.17, .24, .05), h * .6 + h2 * .4) * (.5 + 1.0 * lum); cn = mix(cn, vec3(.34, .19, .04), step(.93, h2) * .7); }
    else { cn = vec3(.016, .030, .075) * (.45 + 1.7 * lum); float warm = smoothstep(.02, .22, (c0.r - c0.b) / max(mx, .004)); cn = mix(cn, vec3(.30, .018, .025) * (.4 + 1.1 * lum), warm); float gr = smoothstep(.55, .8, mx); cn = mix(cn, vec3(.60, .38, .10), gr * .7); m = gr * .6; r = .7; }
    clR = mix(-1.0, r, step(.5, k)); clMt = m; }
  diffuseColor.rgb = mix(c0, cn, k); }
#include <alphatest_fragment>`)
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (clR >= 0.0) { roughnessFactor = clR; metalnessFactor = clMt; }')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += clE;');
};

/* ---------- Flammenfarbe des eigenen Drachen (brennende Häuser bleiben rot) ---------- */
const DF0 = [1, .95, .65], DF1 = [.9, .14, .02], DF0b = [1, .62, .18];
const flameU = { a: { value: new THREE.Color(1, .9, .5) }, b: { value: new THREE.Color(.9, .14, .02) } };
let flameRainbow = false;
const RB0 = [], RB1 = []; for (let i = 0; i < 12; i++) { const c = new THREE.Color().setHSL(i / 12, 1, .8), d = new THREE.Color().setHSL(i / 12, 1, .45); RB0.push([c.r, c.g, c.b]); RB1.push([d.r, d.g, d.b]); }

/* ---------- Rückenschmuck: Punkte auf dem Rückgrat suchen und Teile am nächsten Knochen befestigen ---------- */
const backParts = {};
const backGeo = {
  spike: (() => { const g = new THREE.ConeGeometry(.5, 1, 7, 3); g.translate(0, .5, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, p.getZ(i) * .55 + y * y * .5); p.setX(i, p.getX(i) * .42); } g.computeVertexNormals(); return g; })(),
  crystal: (() => { const g = new THREE.OctahedronGeometry(.5, 0); g.scale(.62, 1.5, .62); g.translate(0, .45, 0); return g; })(),
  plate: (() => { /* gewölbte Schuppenplatte, vorn höher, hinten über die nächste greifend */
    const n = 8, m = 4, pos = [], ix = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, v = j / m, w = 1 - .22 * v; pos.push(u * w, .34 * (1 - u * u) + .16 * v - .32 * Math.pow(Math.abs(u), 3), (v - .5) * 1.25 + .3 * v * (1 - Math.abs(u))); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; ix.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; })()
};
backGeo.rim = (() => { const pts = []; for (let i = 0; i <= 10; i++) { const u = i / 5 - 1, w = .78; pts.push(new THREE.Vector3(u * w, .34 * (1 - u * u) + .19 - .32 * Math.pow(Math.abs(u), 3), .625 + .3 * (1 - Math.abs(u)))); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, .055, 5); })();
const backMats = {};
const backMat = (key, c, o) => backMats[key] || (backMats[key] = new THREE.MeshStandardMaterial(Object.assign({ color: new THREE.Color(c).convertSRGBToLinear(), side: THREE.DoubleSide }, o)));
/* Modell kurz in Ruhestellung bringen und alle Punkte in Weltlage rechnen (Drache schaut nach -Z) */
const restPoints = (r, fn) => {
  const o = r.model; let mesh = null; o.traverse(c => { if (c.isSkinnedMesh) mesh = c; }); if (!mesh) return;
  const now = new Map(); for (const [b, q] of r.rest) { now.set(b, b.quaternion.clone()); b.quaternion.copy(q); }
  const par = o.parent, vis = o.visible; o.visible = true; if (par) par.remove(o); o.updateMatrixWorld(true); mesh.skeleton.update();
  const pa = mesh.geometry.attributes.position, N = pa.count, W = new Float32Array(N * 3), v = new THREE.Vector3();
  for (let i = 0; i < N; i++) { v.fromBufferAttribute(pa, i); mesh.boneTransform(i, v); v.applyMatrix4(mesh.matrixWorld); W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z; }
  fn(mesh, W, N);
  for (const [b, q] of now) b.quaternion.copy(q);
  if (par) par.add(o); o.visible = vis; o.updateMatrixWorld(true);
};
/* Sattel und Gurte sitzen am Rumpf: nur dort darf der Shader Leder erkennen */
const markLeather = r => restPoints(r, (mesh, W, N) => {
  const [c, q] = r.cfg.torso, a = new Float32Array(N);
  for (let i = 0; i < N; i++) { const d = Math.hypot((W[i * 3] - c[0]) / q[0], (W[i * 3 + 1] - c[1]) / q[1], (W[i * 3 + 2] - c[2]) / q[2]); a[i] = clamp((1.15 - d) / .3, 0, 1);
    if (r.cfg.sat) { const s = r.cfg.seat, z = r.cfg.sat, y = W[i * 3 + 1] - (s[1] - r.cfg.ground), e = Math.hypot(W[i * 3] / z[0], y / z[1], (W[i * 3 + 2] - s[2]) / z[2]); if (e < 1) a[i] = 2; } }
  mesh.geometry.setAttribute('aLea', new THREE.BufferAttribute(a, 1));
});
/* Rückenlinie entlang der Wirbel bis zum Schwanz: Punkt auf der Haut, Ausrichtung, Breite, Knochen */
const spineOf = r => {
  if (r.spine) return r.spine; const out = r.spine = [];
  restPoints(r, (mesh, W, N) => {
    const c = r.cfg.spine, bs = c.line.map(n => r.bones[n]).filter(Boolean), pt = bs.map(b => b.getWorldPosition(new THREE.Vector3())); if (pt.length < 2) return;
    pt[0].lerp(pt[1], c.from || 0);
    const cu = new THREE.CatmullRomCurve3(pt), len = cu.getLength(), st = len / (c.n - 1), up = new THREE.Vector3(0, 1, 0), t = new THREE.Vector3(), n = new THREE.Vector3(), x = new THREE.Vector3(), d = new THREE.Vector3(), M = new THREE.Matrix4();
    for (let i = 0; i < c.n; i++) {
      const f = i / (c.n - 1), o = cu.getPointAt(f); cu.getTangentAt(f, t); n.copy(up).addScaledVector(t, -up.dot(t)).normalize(); x.crossVectors(n, t).normalize();
      let h = 0, w = 0; const R = Math.max(1.2, len * .16);
      for (let k = 0; k < N; k++) { d.set(W[k * 3] - o.x, W[k * 3 + 1] - o.y, W[k * 3 + 2] - o.z); const dt = Math.abs(d.dot(t)); if (dt > st * .42) continue; const dx = Math.abs(d.dot(x)), dn = d.dot(n); if (dn > R || dn < -.3 * R) continue; if (dx < len * .022) h = Math.max(h, dn); if (dx < R && dn > 0) w = Math.max(w, dx); }
      const b = bs[Math.min(bs.length - 1, Math.round(f * (bs.length - 1)))]; M.makeBasis(x, n, t);
      out.push({ p: o.addScaledVector(n, h), q: new THREE.Quaternion().setFromRotationMatrix(M), w, f, b, st, inv: b.matrixWorld.clone().invert() });
    }
  });
  return out;
};
const dressBack = r => {
  if (!r || !r.model) return; const w = wareOf('back', wearNow.back);
  if (r.backId === w.id) return; r.backId = w.id;
  for (const m of r.backM || []) m.parent && m.parent.remove(m); r.backM = [];
  if (!w.kind) return;
  const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler();
  const add = (sp, g, mat, sx, sy, sz, dy = 0, rx = 0, rz = 0, dx = 0) => {
    const o = new THREE.Mesh(g, mat); M4.compose(v.set(dx, dy, 0).applyQuaternion(sp.q).add(sp.p), q.copy(sp.q).multiply(q2.setFromEuler(e.set(rx, 0, rz))), s.set(sx, sy, sz)).premultiply(sp.inv);
    o.matrixAutoUpdate = false; o.matrix.copy(M4); o.castShadow = true; o.frustumCulled = false; o.userData.model = true; o.userData.back = 1; sp.b.add(o); r.backM.push(o);
  };
  const sp = spineOf(r), tone = c => new THREE.Color(c).getHexString();
  sp.forEach((k, i) => {
    const u = 1 - .72 * k.f, st = k.st;
    if (w.kind === 'spike') { const h = st * 1.35 * u; add(k, backGeo.spike, backMat('spike', w.c, { roughness: .55, envMapIntensity: .5 }), h * .5, h, h * .62, -h * .1, .25); }
    else if (w.kind === 'crystal') { const h = st * 1.05 * u, cm = backMat('cry', w.c, { roughness: .12, metalness: .1, flatShading: true, emissive: new THREE.Color(w.c).convertSRGBToLinear(), emissiveIntensity: .55, envMapIntensity: 1 }); add(k, backGeo.crystal, cm, h, h * 1.15, h, -h * .1, .3); for (const d of [1, -1]) add(k, backGeo.crystal, cm, h * .5, h * .6, h * .5, -h * .16, .2, -d * .55, d * h * .42); }
    else { const pw = Math.max(st * .45, Math.min(k.w * .8, st * 1.2)); add(k, backGeo.plate, backMat('pl' + tone(w.c), w.c, { metalness: .85, roughness: .36, envMapIntensity: 1 }), pw, pw * .95, st * .98, -pw * .16); add(k, backGeo.rim, backMat('rim' + tone(w.t), w.t, { metalness: .7, roughness: .35, envMapIntensity: .9 }), pw, pw * .95, st * .98, -pw * .15);
      if (w.gem && i % 2 === 0) add(k, backGeo.crystal, backMat('gem', 0xff2038, { roughness: .1, flatShading: true, emissive: new THREE.Color(.5, 0, .03), envMapIntensity: 1 }), pw * .34, pw * .3, pw * .34, pw * .24); }
  });
};

/* ---------- Anziehen: übernimmt P.wear (oder eine Vorschau) auf alle Modelle ---------- */
let wearNow = P.wear;
const applyWear = (w = P.wear) => {
  wearNow = w;
  const k = wareOf('skin', w.skin), lin = c => new THREE.Color(c || 0).convertSRGBToLinear();
  skinU.skOn.value = k.a === undefined ? 0 : 1;
  if (k.a !== undefined) { skinU.skA.value.copy(lin(k.a)); skinU.skB.value.copy(lin(k.b)); skinU.skG.value.copy(lin(k.g)).multiplyScalar(k.ga || 1); skinU.skM.value = k.m; }
  const f = wareOf('flame', w.flame); [DF0, DF1, DF0b].forEach((d, i) => { for (let c = 0; c < 3; c++) d[c] = f.c[i][c]; }); flameRainbow = !!f.rainbow; flameU.a.value.setRGB(...DF0); flameU.b.value.setRGB(...DF1);
  for (let c = 0; c < 3; c++) { BR0[c] = (f.h ? f.h[0] : F0)[c]; BR1[c] = (f.h ? f.h[1] : F1)[c]; } if (typeof Flamme !== 'undefined') Flamme.wear(w.flame);
  const c = wareOf('cloth', w.cloth); clothU.clOn.value = c.h ? 1 : 0; clothU.clM.value = c.kit || 0; if (c.h) clothU.clH.value.set(...c.h);
  if (typeof rigs !== 'undefined') { for (const q in rigs) { dressBack(rigs[q]); dressArt(rigs[q]); } for (const q in rides) rideArt(q); for (const q in heroes) heroKit(heroes[q]); }
};
applyWear();
