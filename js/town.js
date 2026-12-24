/* Drache 3D – Stadt: Häuserblöcke, Fassaden, Dächer, Bäume, Straßenleben, Stadtmauer, Drachenhort.
   Alles wird in echten Metern gerechnet: Stockwerk 3 m, Fenster 1 m, Tür 2,3 m. */

/* ---------- Bauteile zusammenfügen: viele Formen, ein Netz, Farbe pro Ecke ---------- */
const DUM = new R.Object3D();
const piece = (g, hex, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
  DUM.position.set(x, y, z); DUM.scale.set(sx, sy, sz); DUM.rotation.set(rx, ry, rz); DUM.updateMatrix();
  return { g, c: hex, m: DUM.matrix.clone() };
};
const mergeGeo = list => {
  const pos = [], nor = [], col = [], v = new R.Vector3(), nm = new R.Matrix3(), c = new R.Color();
  for (const { g, c: hex, m } of list) {
    const q = g.index ? g.toNonIndexed() : g, P = q.attributes.position, N = q.attributes.normal, CO = q.attributes.color; nm.getNormalMatrix(m); c.set(hex).convertSRGBToLinear();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
      const k = CO ? CO.getX(i) : 1; col.push(c.r * k, c.g * k, c.b * k);
    }
  }
  const o = new R.BufferGeometry();
  o.setAttribute('position', new R.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new R.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new R.Float32BufferAttribute(col, 3));
  return o;
};
/* Gleiche Ecken zusammenlegen: bis zu sechsmal weniger Eckpunkt-Arbeit für die Grafikkarte */
const weld = g => {
  if (g.index) return g; const at = Object.entries(g.attributes), n = g.attributes.position.count, map = new Map(), idx = [], keep = [];
  for (let i = 0; i < n; i++) { let k = ''; for (const [, a] of at) for (let j = 0; j < a.itemSize; j++) k += Math.round(a.array[i * a.itemSize + j] * 1000) + ','; let q = map.get(k); if (q === undefined) { q = keep.length; map.set(k, q); keep.push(i); } idx.push(q); }
  const o = new R.BufferGeometry(); for (const [nm, a] of at) { const v = new Float32Array(keep.length * a.itemSize); keep.forEach((i, q) => { for (let j = 0; j < a.itemSize; j++) v[q * a.itemSize + j] = a.array[i * a.itemSize + j]; }); o.setAttribute(nm, new R.BufferAttribute(v, a.itemSize)); }
  o.setIndex(idx); return o;
};
/* Viele gleiche Dinge, nach Gegend in Abschnitte geteilt: nur was im Bild oder im Schattenbereich liegt, wird gezeichnet.
   items: [{ m: Matrix, c: Farbe, x, y, z, a: [Zusatzwerte] }]; far: ab dieser Entfernung ausblenden; low/lowAt: einfachere Form für die Ferne */
const fields = [];
class Field {
  constructor(geom, material, items, o = {}) {
    this.at = new Array(items.length); this.parts = []; this.far = o.far || 1e9; this.lowAt = o.lowAt || 1e9; const cells = new Map(), S = o.size || 300;
    items.forEach((q, i) => { const k = Math.floor(q.x / S) + ',' + Math.floor(q.z / S); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); });
    for (const ids of cells.values()) {
      const g = new R.BufferGeometry(); g.index = geom.index; for (const n in geom.attributes) g.setAttribute(n, geom.attributes[n]);
      if (o.attr) { const v = new Float32Array(ids.length * o.n); ids.forEach((i, k) => v.set(items[i].a, k * o.n)); g.setAttribute(o.attr, new R.InstancedBufferAttribute(v, o.n)); }
      const b = new R.Box3(), v = new R.Vector3(); for (const i of ids) b.expandByPoint(v.set(items[i].x, items[i].y, items[i].z));
      g.boundingSphere = b.getBoundingSphere(new R.Sphere()); g.boundingSphere.radius += o.r || 16;
      const m = new R.InstancedMesh(g, material, ids.length);
      if (o.low) { const l = new R.BufferGeometry(); l.index = o.low.index; for (const n in o.low.attributes) l.setAttribute(n, o.low.attributes[n]); if (o.attr) l.setAttribute(o.attr, g.attributes[o.attr]); l.boundingSphere = g.boundingSphere; m.userData.lod = [g, l]; } m.castShadow = o.cast !== false; m.receiveShadow = true; if (o.depth) m.customDepthMaterial = o.depth;
      ids.forEach((i, k) => { m.setMatrixAt(k, items[i].m); if (items[i].c) m.setColorAt(k, items[i].c); this.at[i] = [m, k]; });
      scene.add(m); this.parts.push(m); m.userData.cast = m.castShadow;
    }
    fields.push(this);
  }
  getMatrixAt(i, t) { const [m, k] = this.at[i]; m.getMatrixAt(k, t); }
  setMatrixAt(i, t) { const [m, k] = this.at[i]; m.setMatrixAt(k, t); m.instanceMatrix.needsUpdate = true; }
  getColorAt(i, t) { const [m, k] = this.at[i]; m.getColorAt(k, t); }
  setColorAt(i, t) { const [m, k] = this.at[i]; m.setColorAt(k, t); m.instanceColor.needsUpdate = true; }
}
const cullFields = (p, k) => { for (const f of fields) for (const m of f.parts) { const s = m.geometry.boundingSphere, d = s.center.distanceTo(p) - s.radius; m.visible = d < f.far * k; if (f.far < 400) m.castShadow = m.userData.cast && d < 90; const l = m.userData.lod; if (l) m.geometry = l[d > f.lowAt ? 1 : 0]; } };

/* Matte Farbflächen (Requisiten, Laub) mit Wolkenschatten und feiner Körnung; sway: im Wind wiegen */
const propMat = (key, o = {}, sway = 0, leaf = 0) => patch(new R.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .9, envMapIntensity: .35 }, o)), 'prop' + key, sh => {
  if (sway) sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader;
  /* Marktstände: nur helle Teile (Stoff) nehmen die Farbe des Standes an, Holz und Ware nicht */
  if (key === 'street') sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', `vColor = color.rgb;
  #ifdef USE_INSTANCING_COLOR
    if (min(color.r, min(color.g, color.b)) > .7) vColor *= instanceColor;
  #endif`);
  sh.vertexShader = 'varying vec3 vPP;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec4 wp = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
  #endif
    wp = modelMatrix * wp; vPP = wp.xyz;
    ${sway ? `float sw = sin(uTime * 1.7 + wp.x * .13 + wp.z * .09) + .5 * sin(uTime * 3.9 + wp.x * .4); transformed.xz += sw * ${sway.toFixed(3)} * max(0., position.y);` : ''} }`);
  sh.fragmentShader = 'varying vec3 vPP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { float fw = max(fwidth(vPP.x) + fwidth(vPP.z), fwidth(vPP.y)); float k = 1. - smoothstep(.25, 1.2, fw);
    float n = texture2D(uNz, vPP.xz * ${leaf ? '.16' : '.4'} + vPP.y * .13).b; diffuseColor.rgb *= mix(1., ${leaf ? '.5 + 1. * n' : '.82 + .36 * n'}, k) * cloudSh(vPP.xz); }`);
});

/* ---------- Häuserblöcke ----------
   Jeder Block zwischen den Straßen bekommt eine geschlossene Häuserzeile am Gehsteig und innen einen Hof. */
const ROAD = 60, BASE = 2.5, SLOT = 11.2;
const onRoad = v => { const m = ((v % ROAD) + ROAD) % ROAD; return m < 7 || m > ROAD - 7; };
const lanternPos = [], houses = [], gardens = [], yards = [];
const HS = CITY.house;
const inKeep = (x, z, k = 1) => keepClear.some(([kx, kz, r]) => (x - kx) ** 2 + (z - kz) ** 2 < (r * k) ** 2);
const HL = [];
for (let bi = -20; bi < 20; bi++) for (let bj = -15; bj < 13; bj++) {
  const X0 = bi * ROAD + 7.6, Z0 = bj * ROAD + 7.6;
  if (cityD(X0 + 22, Z0 + 22) < .05 && cityD(X0, Z0) < .05 && cityD(X0 + 44, Z0 + 44) < .05) continue;
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    const edge = c === 0 || c === 3 || r === 0 || r === 3, corner = (c === 0 || c === 3) && (r === 0 || r === 3);
    let x = X0 + (c + .5) * SLOT, z = Z0 + (r + .5) * SLOT; const d = cityD(x, z), roll = srand(), a = srand(), b = srand(), e = srand();
    if (d < .06) continue;
    if (!edge) { if (roll < .2 * d) { /* Hinterhaus */ } else { (roll < .72 ? gardens : yards).push(x + a * 4 - 2, z + b * 4 - 2); continue; } }
    else if (roll > d * 1.35 + .08) { if (roll < .9) gardens.push(x + a * 4 - 2, z + b * 4 - 2); continue; }
    /* Front zur Straße: 0 -x, 1 +x, 2 -z, 3 +z */
    let f = c === 0 ? 0 : c === 3 ? 1 : r === 0 ? 2 : 3; if (corner && a < .5) f = r === 0 ? 2 : 3;
    const along = f < 2, dense = d > .5 && edge;
    let wF = dense ? SLOT - (e < .24 && !corner ? 2.6 : 0) : 7 + a * 2.6, dF = edge ? 8.6 + b * 2.4 : 6.5 + b * 1.5;
    if (corner && dense) wF = dF = SLOT - .2;
    const w = along ? dF : wF, dp = along ? wF : dF, set = dense ? e * .35 : e * 1.6;
    if (edge) { if (c === 0) x = X0 + w / 2 + (along ? set : 0); if (c === 3) x = X0 + 4 * SLOT - w / 2 - (along ? set : 0); if (r === 0) z = Z0 + dp / 2 + (along ? 0 : set); if (r === 3) z = Z0 + 4 * SLOT - dp / 2 - (along ? 0 : set); }
    if (inKeep(x, z) || waterDist(x, z) > -15) continue;
    const g = [G(x - w / 2, z), G(x + w / 2, z), G(x, z - dp / 2), G(x, z + dp / 2)], h0 = G(x, z);
    if (Math.abs(g[0] - g[1]) + Math.abs(g[2] - g[3]) > 7.5) continue;
    const want = (5 + srand() * 6 + d * 5 + (srand() < .07 ? 5 : 0)) * HS.hMul * (edge ? 1 : .6), fl = Math.max(1, Math.round(want / 3.1)), ht = fl * 3.1 + .5;
    HL.push({ x, z, w, d: dp, h: ht, b: h0, f, fl, corner, dense, sd: srand(), dist: d });
  }
}
/* Fassaden je Stadt: Fensterform, Läden, Fachwerk, Farben */
const STY = {
  istanbul: { win: [.5, .78, 1.0], bay: 2.35, sh: [[.17, .075, .04], [.09, .15, .13]], shP: .62, arch: 1, timber: .22, door: [.2, .09, .04], trim: [.62, .52, .38], plinth: [.33, .29, .23], ashlar: 0, bar: 1 },
  athen: { win: [.46, .72, 1.0], bay: 2.7, sh: [[.05, .17, .36], [.1, .27, .27]], shP: .85, arch: 0, timber: 0, door: [.05, .16, .33], trim: [.74, .7, .6], plinth: [.42, .4, .36], ashlar: 0, bar: 1 },
  wien: { win: [.48, .82, .95], bay: 2.3, sh: [[.1, .17, .08], [.26, .07, .045]], shP: .45, arch: 0, timber: .75, door: [.13, .06, .03], trim: [.6, .52, .4], plinth: [.3, .28, .25], ashlar: 0, bar: 1 },
  paris: { win: [.5, 1.05, .45], bay: 2.2, sh: [[.3, .32, .33], [.2, .26, .32]], shP: .7, arch: 0, timber: 0, door: [.05, .1, .13], trim: [.7, .64, .52], plinth: [.4, .37, .31], ashlar: 1, bar: 1 },
  tokio: { win: [.78, .72, .8], bay: 2.6, sh: [[.14, .075, .035], [.2, .11, .05]], shP: 0, arch: 0, timber: 1, door: [.12, .06, .03], trim: [.09, .05, .03], plinth: [.25, .24, .22], ashlar: 0, bar: 2 }
}[CITY.id];
const v3 = a => `vec3(${a.map(n => n.toFixed(3)).join(',')})`, f1 = n => Number(n).toFixed(3);
const cityMat = {
  wall: patch(new R.MeshStandardMaterial({ roughness: .93, envMapIntensity: .4 }), 'wall' + CITY.id, sh => {
    sh.vertexShader = 'attribute vec4 iH; varying vec4 vFa; varying vec4 vHs; varying vec3 vWP;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); float sx = step(.5, abs(normal.x));
    float fid = sx > .5 ? (normal.x < 0. ? 0. : 1.) : (normal.z < 0. ? 2. : 3.);
    vFa = vec4(sx > .5 ? (position.z + .5) * sc.z : (position.x + .5) * sc.x, position.y * sc.y - ${f1(BASE)}, sx > .5 ? sc.z : sc.x, fid);
    vHs = vec4(sc.y - ${f1(BASE)}, iH.x, abs(iH.y - fid) < .5 ? 1. : 0., iH.z); vWP = (instanceMatrix * vec4(position, 1.)).xyz; }`);
    sh.fragmentShader = 'varying vec4 vFa; varying vec4 vHs; varying vec3 vWP; float gW = 0.; vec3 gE = vec3(0.);\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec2 p = vFa.xy, w = fwidth(p) + 1e-4; float fw = max(w.x, w.y), Hh = vHs.x, sq0 = floor(vHs.y + .5), sd = sq0 + floor(vFa.w + .5) * 13.7, seed = sq0 / 997.;   // ganzzahlig gerundet, sonst rauscht es im Bild
    float far = smoothstep(.5, 1.5, fw), nearK = 1. - smoothstep(.02, .12, fw);
    vec3 wall = diffuseColor.rgb, n1 = texture2D(uNz, p * .06 + seed * 7.).rgb, n2 = texture2D(uNz, p * .31 + seed * 3.).rgb;
    wall *= .8 + .36 * n1.r; wall *= mix(1., .86 + .28 * n2.b, nearK);
    /* abgeplatzter Putz zeigt Ziegel, manche Häuser aus Quadern */
    float br = smoothstep(.76, .79, n1.g + (seed - .5) * .16) * (1. - far) * ${f1(STY.ashlar ? 0 : .8)};
    { vec2 bs = vec2(.27, .09); float rw = floor(p.y / bs.y); vec2 q = vec2(p.x + mod(rw, 2.) * bs.x * .5, p.y); vec2 c = floor(q / bs); float b = bx(q - (c + .5) * bs, bs * .5 - .008, w); wall = mix(wall, mix(vec3(.34, .29, .23), vec3(.36, .15, .085) * (.7 + .6 * h21(c)), mix(.8, b, nearK)), br); }
    ${STY.ashlar ? `{ vec2 bs = vec2(1.1, .46); float rw = floor(p.y / bs.y); vec2 q = vec2(p.x + mod(rw, 2.) * bs.x * .5, p.y); vec2 c = floor(q / bs); wall *= mix(.93, mix(.72, .94 + .12 * h21(c + sd), bx(q - (c + .5) * bs, bs * .5 - .014, w)), 1. - smoothstep(.1, .3, fw)); }` : ''}
    if (Hh > 2.6 && vHs.w > .5) {
      float N = floor(vHs.w + .5), fh = Hh / N, W = floor(vFa.z * 20. + .5) / 20., nb = max(1., floor(W / ${f1(STY.bay)} + .013)), bw = W / nb;
      float ci = clamp(floor(p.x / bw), 0., nb - 1.), fi = clamp(floor(p.y / fh), 0., N - 1.);
      vec2 q = vec2(p.x - (ci + .5) * bw, p.y - fi * fh); float ra = h21(vec2(ci + sd, fi)), rb = h21(vec2(fi * 7. + sd, ci + 3.)), rc = h21(vec2(sd + ci * 5., fi + 11.));
      float ground = step(p.y, fh), front = step(.5, vHs.z), below = step(p.y, 0.);
      vec3 trim = ${v3(STY.trim)}, wood = mix(${v3(STY.sh[0])}, ${v3(STY.sh[1])}, step(.5, seed));
      /* Fachwerk */
      ${STY.timber ? `if (h11(seed * 91.) < ${f1(STY.timber)}${CITY.id === 'tokio' ? '' : ' && fi > .5'}) { vec3 tb = ${CITY.id === 'tokio' ? 'vec3(.075,.045,.028)' : 'vec3(.115,.062,.034)'}; float t = bx(vec2(q.x - (q.x > 0. ? .5 : -.5) * bw, 0.), vec2(.09, 1.), w); t = max(t, bx(vec2(0., q.y - .1), vec2(9., .11), w)); t = max(t, bx(vec2(0., q.y - fh + .08), vec2(9., .08), w));
        ${CITY.id === 'tokio' ? 't = max(t, bx(vec2(0., q.y - fh * .62), vec2(9., .045), w));' : 'if (rc < .4 && ra < .5) { float dg = abs(q.x / bw * fh - (q.y - fh * .5)) ; t = max(t, clamp(.5 - (dg - .12) / (fw * 1.4), 0., 1.)); }'} wall = mix(wall, tb * (.8 + .5 * n2.b), t * (1. - far * .5)); }` : ''}
      /* Gesims und Sockel */
      if (p.y > .5) { float bd = bx(vec2(0., q.y - .06), vec2(99., .08), w) * step(.5, fi); wall = mix(wall, trim, bd * .8); wall *= 1. - .35 * bx(vec2(0., q.y + .09 - (fi < N - .5 ? fh : 0.)), vec2(99., .06), w) * (1. - far); }
      wall = mix(wall, ${v3(STY.plinth)} * (.7 + .6 * n2.g), bx(vec2(0., p.y - .1), vec2(99., .55), w) * .92);
      /* Öffnungen */
      float ww = ${f1(STY.win[0])} * (.92 + .2 * h11(seed * 13.)), wh = ${f1(STY.win[1])}, sill = ${f1(STY.win[2])} * min(1., fh / 3.);
      float dc = floor(h11(seed * 53.) * nb), isDoor = ground * front * step(abs(ci - dc), .1), shop = ground * front * (1. - isDoor) * step(h11(seed * 77.), .42);
      vec2 wc = vec2(0., sill + wh); vec2 hs = vec2(ww, wh);
      if (isDoor > .5) { hs = vec2(.58, 1.16); wc = vec2(0., 1.2); }
      if (shop > .5) { hs = vec2(bw * .39, 1.08); wc = vec2(0., 1.3); }
      float solid = (1. - isDoor) * (1. - shop) * step(.93, rb) + below; vec2 o = q - wc;
      float op = bx(o, hs, w), fr = bx(o, hs + .1, w);
      ${STY.arch ? `if (shop < .5) { float ar = hs.y - hs.x * .8; if (o.y > ar) { float l = length(vec2(o.x, (o.y - ar) * 1.25)); op = clamp(.5 - (l - hs.x) / fw, 0., 1.); fr = clamp(.5 - (l - hs.x - .11) / fw, 0., 1.); } }` : ''}
      op *= 1. - min(1., solid); fr *= 1. - min(1., solid);
      if (q.y > fh * .97) { op = 0.; fr = 0.; }
      vec3 glass = mix(vec3(.025, .032, .042), vec3(.075, .095, .12), smoothstep(-hs.y, hs.y, o.y + o.x * .4)); 
      float cur = step(.45, rc) * smoothstep(hs.x * .35, hs.x * .8, abs(o.x)); glass = mix(glass, vec3(.34, .3, .24), cur * .55);
      float bar = max(bx(vec2(o.x, 0.), vec2(.035, 1.), w), bx(vec2(0., o.y - hs.y * .2), vec2(1., .03), w));
      ${STY.bar === 2 ? 'bar = 0.; { float sl = abs(fract(o.x / .16) - .5) * .16; bar = mix(clamp(.5 - (sl - .025) / w.x, 0., 1.), .35, smoothstep(.05, .14, fw)); glass = vec3(.42, .37, .27); }' : ''}
      glass = mix(glass, trim * .62, bar * .9);
      float lit = step(ra * .999, uNight * .38) * step(.05, uNight); vec3 em = vec3(1., .5, .16) * lit * (1. - bar * .8) * (.7 + .6 * smoothstep(hs.y, -hs.y, o.y));
      if (isDoor > .5) { float pl = abs(fract(o.x / .23) - .5) * .23; glass = ${v3(STY.door)} * (1.1 + .5 * h11(floor(o.x / .23) + sd)) * mix(1., smoothstep(.004, .016 + w.x, pl) * .5 + .5, nearK); glass += vec3(.35, .25, .08) * bx(o - vec2(.4, -.15), vec2(.045), w); em = vec3(0.); }
      if (shop > .5) { float sf = step(0., sin(o.y * 7.)); vec3 gd = mix(vec3(.3, .12, .05), vec3(.32, .26, .08), h21(floor(o * vec2(3.4, 2.2)) + sd)); glass = mix(vec3(.05, .032, .02), gd, step(o.y, .1) * .75 * (.5 + .5 * h21(floor(o * vec2(7., 4.4)) + sd))); em = vec3(1., .55, .2) * uNight * .8; }
      /* Tiefe: Schatten der Laibung oben und seitlich */
      glass *= mix(1., .38, clamp(1. - smoothstep(.0, .24, hs.y - o.y), 0., 1.)); glass *= mix(1., .55, clamp(1. - smoothstep(.0, .12, o.x + hs.x), 0., 1.));
      float sq = step(rb, ${f1(STY.shP)}) * (1. - isDoor) * (1. - shop) * (1. - min(1., solid)), cl = step(rc, .16) * sq;
      vec3 shc = wood * (.85 + .4 * h11(sd + ci)) * mix(1., .72 + .45 * smoothstep(.2, .6, abs(fract(o.y / .1) - .5) * 2.), 1. - smoothstep(.03, .08, fw));
      vec3 c = mix(wall, trim * (.85 + .3 * n2.g), fr);
      wall *= 1. - .3 * bx(o - vec2(.05, -hs.y - .3), vec2(hs.x + .1, .22), w + .12) * (1. - isDoor) * (1. - shop) * (1. - far);
      c = mix(wall, trim * (.85 + .3 * n2.g), fr); c = mix(c, glass, op);
      c = mix(c, shc, max(bx(vec2(abs(o.x) - hs.x - .36, o.y), vec2(.25, hs.y + .03), w) * sq * (1. - cl), bx(o, hs, w) * cl));
      float sl = bx(o + vec2(0., hs.y + .1), vec2(hs.x + .2, .07), w) * (1. - isDoor) * (1. - min(1., solid)); c = mix(c, trim * 1.12, sl);
      float fb = step(.78, h21(vec2(ci * 3. + sd, fi + 5.))) * front * (1. - ground) * bx(o + vec2(0., hs.y - .06), vec2(hs.x + .06, .13), w); c = mix(c, mix(vec3(.05, .13, .03), h21(floor(p * 9.)) > .5 ? vec3(.5, .04, .06) : vec3(.6, .3, .05), step(.62, h21(floor(p * 13.)))), fb);
      gW = op * (1. - cl) * (1. - isDoor) * (1. - shop) * ${STY.bar === 2 ? '.2' : '1.'} * (1. - far); gE = em * op * (1. - cl);
      /* weit weg: Mittelwert statt Muster */
      wall = c;
    }
    wall *= mix(.55, 1., smoothstep(-.6, 1.9, p.y)); wall *= mix(.62, 1., smoothstep(.0, 1.1, Hh - p.y));
    wall *= 1. - .22 * smoothstep(.55, .8, texture2D(uNz, vec2(p.x * .4 + seed, p.y * .035)).r);
    diffuseColor.rgb = wall * cloudSh(vWP.xz);
  }`)
      .replace('#include <roughness_fragment>', '#include <roughness_fragment>\n  roughnessFactor = mix(roughnessFactor, .22, gW);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += gE * .62;');
  })
};
/* Dachformen: Grat r (0 = Zeltdach … .5 = Satteldach), Knick T1/Y1 je Stadt (Mansarde, geschwungenes Dach) */
const RP = { istanbul: [.5, .5], athen: [.5, .5], wien: [.5, .44], paris: [.24, .72], tokio: [.52, .36] }[CITY.id];
const roofGeo = (() => {
  const pos = [], nor = [], rp = [], v = (a, k) => { rp.push(a[0], a[1], a[2], k); const t = a[1] === 2 ? 1 : a[1] === 1 ? RP[0] : 0; pos.push(a[0] * .5 * (1 - t), a[1] === 2 ? 1 : a[1] === 1 ? RP[1] : 0, a[2] * .5 * (1 - t)); };
  const quad = (a, b, c, d, k, n) => { for (const q of [a, b, c, a, c, d]) { v(q, k); nor.push(...n); } };
  /* k: 0 Dachfläche Längsseite, 1 Giebelseite, 2 Traufe und Unterseite, 3 Schornstein */
  for (const s of [1, -1]) for (const l of [0, 1]) {
    const f = (x, y, z) => [x, y, z];
    if (s > 0) quad(f(-1, l, 1), f(1, l, 1), f(1, l + 1, 1), f(-1, l + 1, 1), 0, [0, 0, 1]); else quad(f(1, l, -1), f(-1, l, -1), f(-1, l + 1, -1), f(1, l + 1, -1), 0, [0, 0, -1]);
    if (s > 0) quad(f(1, l, 1), f(1, l, -1), f(1, l + 1, -1), f(1, l + 1, 1), 1, [1, 0, 0]); else quad(f(-1, l, -1), f(-1, l, 1), f(-1, l + 1, 1), f(-1, l + 1, -1), 1, [-1, 0, 0]);
  }
  quad([-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], 2, [0, -1, 0]);
  const box = (g, k) => { const q = g.toNonIndexed(), P = q.attributes.position, N = q.attributes.normal; for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); rp.push(P.getX(i), P.getY(i), P.getZ(i), k); } };
  /* Traufbrett rundum, Schornstein mit Kranz */
  box(new R.BoxGeometry(1.012, .07, 1.012).translate(0, -.035, 0), 2);
  box(new R.BoxGeometry(.075, .8, .1).translate(.26, .78, .17), 3); box(new R.BoxGeometry(.095, .06, .125).translate(.26, 1.17, .17), 3);
  const g = new R.BufferGeometry(); g.setAttribute('position', new R.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new R.Float32BufferAttribute(nor, 3)); g.setAttribute('rp', new R.Float32BufferAttribute(rp, 4));
  return g;
})();
const ROOF_V = `
  float rg = iR.x; float kd = rp.w;
  if (kd < 1.5) {
    float lv = rp.y, t = lv < .5 ? 0. : lv < 1.5 ? ${f1(RP[0])} : 1., yy = lv < .5 ? 0. : lv < 1.5 ? ${f1(RP[1])} : 1.;
    rPos = vec3(rp.x * mix(.5, rg, t), yy, rp.z * .5 * (1. - t));
  } else { rPos = position; if (kd > 2.5) rPos *= iR.y; }
`;
const roofDecl = 'attribute vec4 rp; attribute vec3 iR;\n';
cityMat.roof = patch(new R.MeshStandardMaterial({ roughness: .86, envMapIntensity: .35 }), 'roof' + CITY.id, sh => {
  sh.vertexShader = roofDecl + 'varying vec3 vRP; varying vec3 vRW; varying float vSeed;\n' + sh.vertexShader
    .replace('#include <beginnormal_vertex>', `vec3 rPos; ${ROOF_V}
  vec3 objectNormal = normal;
  if (kd < 1.5) { bool lo = gl_VertexID_LO; float a = lo ? ${f1(RP[0])} : ${f1(1 - RP[0])}, b = lo ? ${f1(RP[1])} : ${f1(1 - RP[1])}; objectNormal = kd < .5 ? vec3(0., .5 * a, normal.z * b) : vec3(normal.x * b, (.5 - rg) * a, 0.); }`.replace('gl_VertexID_LO', 'seg < .5'))
    .replace('#include <begin_vertex>', `vec3 transformed = rPos;
  { vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vSeed = iR.z;
    float sl = length(vec2(sc.y, (kd < .5 ? sc.z : sc.x) * .5));
    vRP = vec3(kd > .5 && kd < 1.5 ? rPos.z * sc.z : rPos.x * sc.x, rPos.y * (kd > 2.5 || (kd > .5 && rg > .47) ? sc.y : sl), kd < .5 ? 0. : kd < 1.5 ? (rg > .47 ? 4. : 0.) : kd); vRW = (instanceMatrix * vec4(rPos, 1.)).xyz; }`);
  sh.vertexShader = sh.vertexShader.replace('attribute vec4 rp;', 'attribute vec4 rp; attribute float seg;');
  sh.fragmentShader = 'varying vec3 vRP; varying vec3 vRW; varying float vSeed;\n' + sh.fragmentShader.replace('#include <color_fragment>', `
  { vec3 base = vColor; float vS = floor(vSeed + .5) / 97.; vec2 p = vRP.xy, w = fwidth(p) + 1e-4; float fw = max(w.x, w.y);
    vec3 n1 = texture2D(uNz, vRW.xz * .045 + vS).rgb, n2 = texture2D(uNz, p * .21 + vS).rgb; vec3 c;
    if (vRP.z < .5) {
      ${CITY.id === 'paris' ? 'vec2 ts = vec2(.3, .24);' : CITY.id === 'tokio' ? 'vec2 ts = vec2(.3, .32);' : 'vec2 ts = vec2(.26, .36);'}
      float row = floor(p.y / ts.y); vec2 q = vec2(p.x + ${CITY.id === 'paris' ? 'mod(row, 2.) * ts.x * .5' : '0.'}, p.y); vec2 ce = floor(q / ts), f = q / ts - ce;
      float prof = ${CITY.id === 'paris' ? '.86 + .14 * smoothstep(0., .12, min(f.x, 1. - f.x))' : '.5 + .62 * sin(f.x * 3.14159)'} ; prof *= mix(.55, 1.08, smoothstep(0., .3, f.y)) ;
      float hh = h21(ce + floor(vSeed + .5)); float k = 1. - smoothstep(.12, .34, fw), k2 = 1. - smoothstep(.3, 1.1, fw);
      c = base * mix(.86, prof, k) * mix(1., .74 + .5 * hh, k2);
      c *= .74 + .5 * n1.g; c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, .84); c = mix(c, vec3(.13, .13, .07), smoothstep(.6, .85, n2.g * .5 + n1.r * .5) * .55);
    } else if (vRP.z < 2.5) { c = vec3(.1, .062, .04) * (.7 + .5 * n2.b); }
    else if (vRP.z < 3.5) { vec2 bs = vec2(.26, .1); float rw = floor(vRW.y / bs.y); vec2 q = vec2(vRW.x + vRW.z + mod(rw, 2.) * .13, vRW.y); vec2 ce = floor(q / bs); c = mix(vec3(.2, .11, .08), mix(vec3(.24, .2, .17), vec3(.27, .11, .065) * (.7 + .6 * h21(ce)), bx(q - (ce + .5) * bs, bs * .5 - .008, w + .004)), 1. - smoothstep(.05, .15, fw)); }
    else { c = ${v3(HS.gable || [.62, .52, .38])} * (.75 + .4 * n1.r) * (.55 + .45 * smoothstep(0., 1., vRP.y)); float wn = bx(vec2(p.x, p.y - 1.1), vec2(.34, .42), w), wf = bx(vec2(p.x, p.y - 1.1), vec2(.45, .53), w); c = mix(c, vec3(.2, .12, .07), wf); c = mix(c, vec3(.03, .035, .045), wn); }
    diffuseColor.rgb = c * cloudSh(vRW.xz); }`);
});
cityMat.roof.vertexColors = false;
const roofDepth = new R.MeshDepthMaterial({ depthPacking: R.RGBADepthPacking });
roofDepth.onBeforeCompile = sh => { sh.vertexShader = roofDecl + sh.vertexShader.replace('#include <begin_vertex>', `vec3 rPos; ${ROOF_V} vec3 transformed = rPos;`); };
{ /* Segment je Ecke: untere oder obere Dachfläche */
  const n = roofGeo.attributes.position.count, sg = new Float32Array(n); let k = 0; for (let s = 0; s < 2; s++) for (let l = 0; l < 2; l++) for (let q = 0; q < 12; q++) sg[k++] = l;
  roofGeo.setAttribute('seg', new R.BufferAttribute(sg, 1));
}
/* Für die Ferne: nur die Dachflächen */
const roofLow = (() => { const g = new R.BufferGeometry(); for (const n in roofGeo.attributes) { const a = roofGeo.attributes[n]; g.setAttribute(n, new R.BufferAttribute(a.array.slice(0, 54 * a.itemSize), a.itemSize)); } return g; })();
const EMPTY = new R.Matrix4().makeScale(0, 0, 0);
let cityWalls = null, cityRoofs = null;
/* Zubehör am Haus (Markisen): verschwindet, wenn das Haus niederbrennt */
const houseExtras = (h, show) => { if (h.ex) for (const [m, i, mt] of h.ex) { m.setMatrixAt(i, show ? mt : EMPTY); } };
{
  const pal = HS.pal.map(C), rp = HS.roofs.map(C), o = new R.Object3D(), c = new R.Color(), aS = aoCv.width / AO_S, awn = [], W = [], Rf = [];
  HL.forEach((q, i) => {
    const { x, z, w, d, h, b, f, corner, dense, sd } = q, at = { x, y: b + h * .5, z };
    o.position.set(x, b - BASE, z); o.scale.set(w, h + BASE, d); o.rotation.set(0, 0, 0); o.updateMatrix();
    c.copy(pal[Math.floor(srand() * pal.length)]); c.offsetHSL((srand() - .5) * .02, (srand() - .5) * .08, (srand() - .5) * .06);
    W.push({ ...at, m: o.matrix.clone(), c: c.clone(), a: [Math.floor(sd * 997), f, q.fl, 0] });
    /* First längs der Straße in der Zeile, Walmdach an Ecken und frei stehend */
    const row = dense && !corner && CITY.id !== 'tokio', gable = row || (sd > .55 && CITY.id !== 'paris'), turnR = row ? f < 2 : d > w * 1.04, L = turnR ? d : w, B = turnR ? w : d;
    const ov = (HS.over - 1) * 6 + .35, r = gable ? .5 : clamp((L - B * .8) / L * .5, .02, .34);
    o.position.y = b + h; o.rotation.y = turnR ? Math.PI / 2 : 0; o.scale.set(L + (row ? .06 : ov * 2), (1.5 + B * .24) * HS.roofK * (.9 + srand() * .25), B + ov * 2); o.updateMatrix();
    Rf.push({ ...at, m: o.matrix.clone(), c: rp[Math.floor(srand() * rp.length)].clone().multiplyScalar(.85 + srand() * .3), a: [r, CITY.id === 'tokio' ? 0 : sd < .75 ? 1 : 0, Math.floor(sd * 97)] });
    const hb = addBox(x, z, w / 2, d / 2, h, b);
    hb.house = { i, x, z, w, d, h, b, heat: 0, burn: 0, dead: false, box: hb, f };
    houses.push(hb.house);
    /* Schatten am Hausfuß */
    aoCx.fillStyle = 'rgba(0,0,0,.2)'; for (const e of [2.6, 1.5, .6]) aoCx.fillRect((x - w / 2 - e + AO_S / 2) * aS, (z - d / 2 - e + AO_S / 2) * aS, (w + e * 2) * aS, (d + e * 2) * aS);
    if (q.dist > .3 && (sd * 77 % 1) < .34) awn.push([hb.house, sd]);
  });
  cityWalls = new Field(geo.boxB, cityMat.wall, W, { attr: 'iH', n: 4, r: 20 });
  cityRoofs = new Field(weld(roofGeo), cityMat.roof, Rf, { attr: 'iR', n: 3, r: 24, depth: roofDepth, low: weld(roofLow), lowAt: 160 });
  /* Markisen über den Läden, gestreift */
  const strips = []; for (let k = 0; k < 8; k++) strips.push(piece(geo.box, k % 2 ? 0xffffff : 0xa8a8a8, -.4375 + k * .125, 0, 0, .125, .05, 1), piece(geo.box, k % 2 ? 0xffffff : 0xa8a8a8, -.4375 + k * .125, -.11, .5, .125, .24, .03));
  const ac = [0xc0523e, 0x4a7f96, 0xd6a04c, 0x5f8c5c, 0xe2d2ae].map(C), al = awn.map(([h, sd]) => {
    const nx = h.f === 0 ? -1 : h.f === 1 ? 1 : 0, nz = h.f === 2 ? -1 : h.f === 3 ? 1 : 0, L = nx ? h.d : h.w;
    o.position.set(h.x + nx * (h.w / 2 + .75), h.b + 2.95, h.z + nz * (h.d / 2 + .75)); o.rotation.set(.32, Math.atan2(nx, nz), 0, 'YXZ'); o.scale.set(L * .62, 1, 1.6); o.updateMatrix();
    return { x: h.x, y: h.b + 3, z: h.z, m: o.matrix.clone(), c: ac[Math.floor(sd * 991) % 5] };
  });
  const am = new Field(weld(mergeGeo(strips)), propMat('awn', { side: R.DoubleSide }), al, { far: 420, cast: true });
  awn.forEach(([h], i) => { (h.ex = h.ex || []).push([am, i, al[i].m]); });
}

/* ---------- Bäume ---------- */
const lump = (r, det, k, sd, sq = 1) => { /* unregelmäßige Laubkugel, unten dunkler */
  const g = new R.IcosahedronGeometry(1, det), p = g.attributes.position, col = [], v = new R.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + (hash(Math.round(v.x * 50) + sd * 131, Math.round(v.y * 50) * 7 + Math.round(v.z * 50) * 13) - .5) * k; const s = .5 + .5 * clamp(v.y * .75 + .42, 0, 1); p.setXYZ(i, v.x * r * n, v.y * r * n * sq, v.z * r * n); col.push(s, s, s); }
  g.setAttribute('color', new R.Float32BufferAttribute(col, 3));
  /* weiche, nach außen zeigende Normalen */
  const N = g.attributes.normal; for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i) / sq, p.getZ(i)).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
  return g;
};
const trunkG = new R.CylinderGeometry(.6, 1, 1, 6).translate(0, .5, 0);
const DET = 1;
const treeLow = {
  laub: mergeGeo([piece(new R.CylinderGeometry(.24, .34, 4.2, 4, 1, true).translate(0, 2.1, 0), 0x5b4632, 0, 0, 0), piece(lump(2.7, 0, .2, 1, .84), 0xffffff, .1, 5.6, 0), piece(lump(1.5, 0, .2, 3, .86), 0xf4f4f4, -.5, 6.7, .3)]),
  tanne: mergeGeo([piece(new R.ConeGeometry(2.6, 5.4, 6, 1, true), 0xc8c8c8, 0, 4.2, 0), piece(new R.ConeGeometry(1.7, 4.6, 6, 1, true), 0xe0e0e0, 0, 7.6, 0)]),
  zypresse: mergeGeo([piece(lump(1, 0, .16, 7, 4.8), 0xffffff, 0, 5.4, 0)])
};
const treeGeo = {
  laub: mergeGeo([piece(trunkG, 0x5b4632, 0, 0, 0, .34, 4.2, .34), piece(lump(2.3, DET, .3, 1, .86), 0xffffff, 0, 5.6, 0), piece(lump(1.6, 1, .34, 2, .86), 0xf2f2f2, 1.5, 4.7, .5), piece(lump(1.5, 1, .34, 3, .86), 0xf4f4f4, -1.2, 4.9, -.9), piece(lump(1.3, 1, .34, 4, .86), 0xfafafa, -.4, 6.9, .6)]),
  tanne: mergeGeo([piece(trunkG, 0x4e3a2a, 0, 0, 0, .3, 3, .3), ...[0, 1, 2, 3].map(i => {
    const g = new R.ConeGeometry(2.7 - i * .56, 3.5 - i * .3, 11, 1, true).toNonIndexed(), p = g.attributes.position, col = [], q = new R.Vector3();
    for (let k = 0; k < p.count; k++) { const lowV = p.getY(k) < 0; if (lowV) { const a = Math.round(Math.atan2(p.getZ(k), p.getX(k)) / Math.PI * 5.5), ctr = Math.hypot(p.getX(k), p.getZ(k)) < .1, s = a % 2 ? .8 : 1.1; if (!ctr) p.setXYZ(k, p.getX(k) * s, p.getY(k) - (a % 2 ? -.35 : .2), p.getZ(k) * s); } const c = lowV ? .95 : .55; col.push(c, c, c); }
    g.computeVertexNormals(); const N = g.attributes.normal; for (let k = 0; k < p.count; k++) { q.set(N.getX(k) * .5 + p.getX(k) * .25, Math.max(.2, N.getY(k)), N.getZ(k) * .5 + p.getZ(k) * .25).normalize(); N.setXYZ(k, q.x, q.y, q.z); }
    g.setAttribute('color', new R.Float32BufferAttribute(col, 3)); return piece(g, 0xffffff, 0, 3 + i * 1.75, 0, 1, 1, 1, 0, i * .7, 0);
  })]),
  zypresse: mergeGeo([piece(trunkG, 0x5b4632, 0, 0, 0, .22, 1.4, .22), piece(lump(1, DET, .22, 7, 4.6), 0xffffff, 0, 5.4, 0)])
};
const leafMat = propMat('leaf', { roughness: 1, envMapIntensity: .28 }, .008, 1);
const plant = (kind, list, cols) => { /* list: [x, z, Größe] */
  if (!list.length) return; const o = new R.Object3D();
  return new Field(weld(treeGeo[kind]), leafMat, list.map(([x, z, s]) => { const y = G(x, z); o.position.set(x, y - .3, z); o.scale.set(s, s * (.85 + srand() * .35), s); o.rotation.y = srand() * 6; o.updateMatrix(); aoSpot(x, z, 2.6 * s); return { x, y, z, m: o.matrix.clone(), c: C(cols[Math.floor(srand() * cols.length)]).multiplyScalar(.85 + srand() * .35) }; }), { size: 600, low: weld(treeLow[kind]), lowAt: 60 });
};
const aoSpot = (x, z, r) => { const k = aoCv.width / AO_S; aoCx.fillStyle = 'rgba(0,0,0,.16)'; for (const e of [1.15, .75, .4]) { aoCx.beginPath(); aoCx.arc((x + AO_S / 2) * k, (z + AO_S / 2) * k, r * e * k, 0, 7); aoCx.fill(); } };
const FLORA = {
  istanbul: { town: [['laub', .75], ['zypresse', .25]], land: ['laub', 'tanne', 'zypresse'], leaf: [0x6f8f3e, 0x5f8238, 0x7d9644, 0x557833] },
  athen: { town: [['zypresse', .55], ['laub', .45]], land: ['zypresse', 'laub', 'laub'], leaf: [0x8a9a5c, 0x7a8c4c, 0x94a266, 0x66803f] },
  wien: { town: [['laub', .9], ['tanne', .1]], land: ['tanne', 'laub', 'tanne'], leaf: [0x5f8838, 0x6d9440, 0x4f7a32, 0x86963c] },
  paris: { town: [['laub', 1]], land: ['laub', 'laub', 'tanne'], leaf: [0x6a9040, 0x7a9c48, 0x5b8338, 0x9a9440] },
  tokio: { town: [['laub', .8], ['tanne', .2]], land: ['tanne', 'laub', 'tanne'], leaf: [0xe6a8b8, 0xdd93a8, 0x6f8f42, 0xf0bfca, 0x5f8238] }
}[CITY.id];
const TREE_C = { laub: FLORA.leaf, tanne: [0x3f6636, 0x4a7040, 0x38592f], zypresse: [0x4c6a34, 0x436030, 0x587540] };
{
  const L = { laub: [], tanne: [], zypresse: [] };
  for (let i = 0; i < gardens.length; i += 2) { const x = gardens[i], z = gardens[i + 1]; if (inKeep(x, z) || boxAt(x, z) || H(x, z) < 3) continue; let q = srand(), k = FLORA.town[0][0]; for (const [t, w] of FLORA.town) { if (q < w) { k = t; break; } q -= w; } L[k].push([x, z, .8 + srand() * .55]); }
  /* Wälder und Haine */
  const N = coarse ? 1000 : 2000; let k = 0, t = 0;
  while (k < N && t++ < 60000) {
    const x = srand() * 3000 - 1500, z = srand() * 3000 - 1500, h = H(x, z), f = noise(x * .008, z * .008), r = srand();
    if (h < 4 || cityD(x, z) > .05 || (f < .05 && r > .07) || Math.hypot(x - LM.lair[0], z - LM.lair[1]) < 48 || inKeep(x, z)) continue;
    L[FLORA.land[Math.floor(srand() * 3)]].push([x, z, .9 + srand() * .75]); k++;
  }
  for (const n in L) plant(n, L[n], TREE_C[n]);
}

/* ---------- Straßenleben: Laternen, Fässer, Kisten, Karren, Stände, Brunnen, Wäscheleinen ---------- */
{
  const WD = 0x7a5636, WD2 = 0x5c3f28, IR = 0x2c2c30, cyl = new R.CylinderGeometry(1, 1, 1, 7).translate(0, .5, 0), bxg = geo.boxB, disc = new R.CylinderGeometry(1, 1, 1, 10), ball = new R.SphereGeometry(1, 7, 5);
  const kit = {
    lamp: [piece(cyl, IR, 0, 0, 0, .16, .5, .16), piece(cyl, IR, 0, 0, 0, .06, 3.7, .06), piece(geo.box, IR, 0, 3.72, 0, .5, .06, .06), piece(geo.box, 0xffd9a0, 0, 4.02, 0, .26, .42, .26), piece(geo.cone8, IR, 0, 4.22, 0, .26, .3, .26)],
    barrel: [piece(cyl, WD, 0, 0, 0, .34, .95, .34), piece(cyl, IR, 0, .2, 0, .355, .06, .355), piece(cyl, IR, 0, .68, 0, .355, .06, .355), piece(cyl, WD2, .72, 0, .2, .34, .95, .34), piece(cyl, IR, .72, .45, .2, .355, .06, .355), piece(cyl, WD, .3, .35, .75, .32, .9, .32, Math.PI / 2, 0, 0)],
    crate: [piece(bxg, WD, 0, 0, 0, .9, .8, .9), piece(bxg, WD2, 0, 0, 0, .94, .1, .94), piece(bxg, WD2, 0, .7, 0, .94, .1, .94), piece(bxg, 0x8a6440, .95, 0, .15, .75, .65, .75, 0, .4), piece(bxg, 0x8a6440, .2, .8, 0, .65, .55, .65, 0, .5), piece(ball, 0xb9a37c, -.8, .3, .2, .42, .38, .4)],
    cart: [piece(geo.box, WD, 0, .95, 0, 1.3, .1, 2.2), piece(geo.box, WD2, .62, 1.2, 0, .06, .45, 2.2), piece(geo.box, WD2, -.62, 1.2, 0, .06, .45, 2.2), piece(disc, WD2, .75, .6, .1, .6, .09, .6, 0, 0, Math.PI / 2), piece(disc, WD2, -.75, .6, .1, .6, .09, .6, 0, 0, Math.PI / 2), piece(geo.box, WD, .45, .9, -1.8, .07, .07, 1.6, .15), piece(geo.box, WD, -.45, .9, -1.8, .07, .07, 1.6, .15), piece(ball, 0xc9ac5e, 0, 1.15, .1, .6, .5, 1)],
    stall: [piece(geo.box, WD, 0, .9, 0, 2.7, .1, 1.1), piece(bxg, WD2, 0, 0, .5, 2.6, .9, .06), ...[[-1.3, -.7], [1.3, -.7], [-1.3, .7], [1.3, .7]].map(([x, z]) => piece(cyl, WD2, x, 0, z, .05, 2.4 + (z < 0 ? .4 : 0), .05)), piece(geo.box, 0xffffff, 0, 2.62, 0, 3.1, .05, 1.9, .26), ...[-1, -.5, 0, .5, 1].map((x, i) => piece(ball, [0xc8472e, 0xd9a63a, 0x6f9440, 0xd9803a, 0x8a4a6a][i], x, 1.02, .05, .22, .16, .36))],
    well: [piece(new R.CylinderGeometry(1, 1.06, .9, 14, 1, true).translate(0, .45, 0), 0x9a8f7e, 0, 0, 0), piece(new R.CylinderGeometry(.78, .78, .9, 14, 1, true).scale(-1, 1, 1).translate(0, .45, 0), 0x4a443c, 0, 0, 0), piece(new R.TorusGeometry(.9, .13, 5, 16).rotateX(Math.PI / 2), 0xb0a592, 0, .9, 0), piece(disc, 0x1d3640, 0, .35, 0, .8, .02, .8), piece(cyl, WD2, -.95, 0, 0, .07, 2.4, .07), piece(cyl, WD2, .95, 0, 0, .07, 2.4, .07), piece(cyl, WD, 1, 2, 0, .07, 2, .07, 0, 0, Math.PI / 2), piece(new R.ConeGeometry(1.5, .8, 4).rotateY(Math.PI / 4), 0x8a4630, 0, 2.75, 0)],
    laundry: [piece(cyl, WD2, -3.2, 0, 0, .06, 2.7, .06), piece(cyl, WD2, 3.2, 0, 0, .06, 2.7, .06), piece(geo.box, 0xcfc4aa, 0, 2.6, 0, 6.4, .025, .025), ...[-2.4, -1.4, -.5, .5, 1.5, 2.4].map((x, i) => piece(geo.box, [0xf2ede0, 0x8fb0c8, 0xf0e4c8, 0xc87f6a, 0xf4f0e6, 0x9cb487][i], x, 2.08 - (i % 2) * .1, 0, .72, .95 + (i % 2) * .2, .03))]
  };
  const at = { lamp: [], barrel: [], crate: [], cart: [], stall: [], well: [], laundry: [] };
  const ok = (x, z) => cityD(x, z) > .3 && H(x, z) > 3 && !boxAt(x, z) && !inKeep(x, z, .85);
  /* entlang der Straßen: Laternen im festen Abstand abwechselnd links und rechts, Waren vor den Häusern */
  for (let i = -19; i <= 19; i++) for (let k = -14; k < 13; k++) for (const vert of [1, 0]) {
    if (!vert && (i < -14 || i > 12)) continue;
    const put = (list, m, off, turn) => { const v = k * ROAD + m, s = Math.sign(off), x = vert ? i * ROAD + off : v, z = vert ? v : i * ROAD + off; if (ok(x, z)) list.push([x, z, (vert ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI) + turn]); };
    const e = (i + k) & 1 ? 1 : -1; put(at.lamp, 15, e * 4.6, 0); put(at.lamp, 45, -e * 4.6, 0);
    for (const m of [10.5, 20, 30, 39.5, 49.5]) {
      const s = srand() < .5 ? 1 : -1, r = srand(), t = srand(), j = m + srand() * 3 - 1.5;
      if (r < .17) put(at.barrel, j, s * 6.6, t); else if (r < .34) put(at.crate, j, s * 6.6, t); else if (r < .42) put(at.cart, j, s * 6.6, 1.57 + t * .3); else if (r < .5) put(at.stall, j, s * 6, Math.PI);
    }
  }
  for (let i = 0; i < yards.length; i += 2) { const x = yards[i], z = yards[i + 1]; if (!ok(x, z)) continue; const r = srand(); (r < .3 ? at.well : r < .75 ? at.laundry : at.crate).push([x, z, srand() * 6]); }
  /* Markt rund um den Händler */
  { const [bx0, bz0] = LM.bazaar; for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28 + .3, x = bx0 + Math.cos(a) * 13, z = bz0 + Math.sin(a) * 13; if (H(x, z) > 3 && !boxAt(x, z)) at.stall.push([x, z, -a + Math.PI / 2 + Math.PI]); } }
  const cloth = [0xc04a34, 0xe0b04a, 0x4a86a0, 0x6a9a58, 0xe8dcc0].map(C), pm = propMat('street'), o = new R.Object3D();
  for (const k in kit) {
    const l = at[k]; if (!l.length) continue;
    new Field(weld(mergeGeo(kit[k])), pm, l.map(([x, z, yaw], i) => { const y = G(x, z); o.position.set(x, y - .05, z); o.rotation.set(0, yaw, 0); const s = k === 'lamp' ? 1 : .92 + srand() * .25; o.scale.set(s, s, s); o.updateMatrix(); if (k === 'lamp') lanternPos.push(x, y + 4, z); else aoSpot(x, z, k === 'stall' ? 2.4 : 1.5); if (k === 'stall' || k === 'well' || k === 'cart') addBox(x, z, k === 'stall' ? 1.5 : 1.1, k === 'stall' ? 1.5 : 1.1, k === 'stall' ? 2.6 : 1.2, y);
      return { x, y, z, m: o.matrix.clone(), c: k === 'stall' ? cloth[i % 5] : C(0xffffff) }; }), { cast: k !== 'lamp', far: k === 'lamp' ? 230 : k === 'stall' || k === 'laundry' ? 200 : 130, size: 180 });
  }
}

/* ---------- Stadtmauer am Rand der Stadtgebiete, mit Zinnen, Türmen und Toren an den Straßen ---------- */
{
  const segs = [], towers = [];
  const inOther = (x, z, self) => CITY.regions.some((r, i) => i !== self && x > r[0] - 25 && x < r[1] + 25 && z > r[2] - 25 && z < r[3] + 25);
  const free = (x, z) => waterDist(x, z) < -16 && !keepClear.some(([kx, kz, r]) => (x - kx) ** 2 + (z - kz) ** 2 < (r + 12) ** 2) && Math.hypot(x - LM.lair[0], z - LM.lair[1]) > 120;
  CITY.regions.forEach(([x0, x1, z0, z1, f], ri) => {
    if (f < .8) return;
    const edges = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]];
    for (const [ax, az, bx, bz] of edges) {
      const L = Math.hypot(bx - ax, bz - az), n = Math.floor(L / 16), horiz = az === bz;
      for (let i = 0; i < n; i++) {
        const t = (i + .5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        if (!free(x, z) || inOther(x, z, ri) || boxAt(x, z)) continue;
        if (onRoad(horiz ? x : z)) continue;   // Tor, wo eine Straße durch die Mauer geht
        segs.push([x, z, horiz]);
        if (i % 7 === 3) towers.push([x, z]);
      }
    }
  });
  /* Mauerstück mit Zinnen: eine Form, Länge 1 */
  const wallP = [piece(geo.boxB, 0xffffff, 0, 0, 0, 1, 1, 1)]; for (let i = 0; i < 7; i++) wallP.push(piece(geo.boxB, 0xffffff, -.43 + i * .1433, 1, .42, .075, .1, .16), piece(geo.boxB, 0xffffff, -.43 + i * .1433, 1, -.42, .075, .1, .16));
  const towP = [piece(new R.CylinderGeometry(1, 1.12, 1, 16).translate(0, .5, 0), 0xffffff, 0, 0, 0), piece(new R.CylinderGeometry(1.14, 1.02, .08, 16), 0xf0f0f0, 0, .96, 0)];
  const W = new R.InstancedMesh(weld(mergeGeo(wallP)), M.stone2, segs.length), Tw = new R.InstancedMesh(weld(mergeGeo(towP)), M.stone2, towers.length), TR = new R.InstancedMesh(new R.ConeGeometry(1, 1, 16).translate(0, .5, 0), mat(0x7e3a26, { flatShading: false }), towers.length);
  const o = new R.Object3D();
  segs.forEach(([x, z, horiz], i) => { const b = G(x, z); o.position.set(x, b - 3, z); o.rotation.y = horiz ? 0 : Math.PI / 2; o.scale.set(16.5, 13.5, 4); o.updateMatrix(); W.setMatrixAt(i, o.matrix); addBox(x, z, horiz ? 8.2 : 2, horiz ? 2 : 8.2, 11, b); });
  o.rotation.y = 0;
  towers.forEach(([x, z], i) => { const b = G(x, z); o.position.set(x, b - 2, z); o.scale.set(6, 19, 6); o.updateMatrix(); Tw.setMatrixAt(i, o.matrix); o.position.y = b + 17; o.scale.set(7.2, 7, 7.2); o.updateMatrix(); TR.setMatrixAt(i, o.matrix); addBox(x, z, 6, 6, 24, b); aoSpot(x, z, 9); });
  for (const m of [W, Tw, TR]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
}

/* Küstenschaum: helle, langsam ziehende Brandung am Ufer */
const foam = (() => {
  const pos = [], uvs = [], k = [], S2 = 10;
  for (let x = -1700; x < 1700; x += S2) for (let z = -1700; z < 1700; z += S2) {
    const w = waterDist(x + S2 / 2, z + S2 / 2);
    if (w < -2 || w > 16) continue;
    const a = 1 - clamp(w / 16, 0, 1);
    for (const [dx, dz] of [[0, 0], [S2, 0], [S2, S2], [0, 0], [S2, S2], [0, S2]]) { pos.push(x + dx, .35, z + dz); uvs.push((x + dx) / 40, (z + dz) / 40); k.push(clamp(1 - waterDist(x + dx, z + dz) / 16, 0, 1)); }
  }
  const g = new R.BufferGeometry(); g.setAttribute('position', new R.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new R.Float32BufferAttribute(uvs, 2)); g.setAttribute('fk', new R.Float32BufferAttribute(k, 1));
  const m = new R.ShaderMaterial({
    uniforms: R.UniformsUtils.merge([R.UniformsLib.fog, { time: { value: 0 } }]), transparent: true, depthWrite: false, fog: true,
    vertexShader: 'attribute float fk;varying float vK;varying vec2 vUv;\n#include <fog_pars_vertex>\nvoid main(){vK=fk;vUv=uv;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: 'uniform float time;varying float vK;varying vec2 vUv;\n#include <fog_pars_fragment>\nfloat h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}\nvoid main(){float band=sin(vK*14.-time*1.2)*.5+.5;float nn=n(vUv*3.+time*.05)*.6+n(vUv*7.-time*.04)*.4;float a=smoothstep(.35,1.,vK)*(.35+.65*band)*smoothstep(.35,.75,nn);gl_FragColor=vec4(vec3(.92,.95,.95),a*.55);\n#include <fog_fragment>\n}'
  });
  const mesh = new R.Mesh(g, m); mesh.renderOrder = 1; scene.add(mesh); return m;
})();
/* ---------- Felsen ---------- */
const rockGeo = (() => { /* rund geschliffener Brocken mit Kanten */
  const g = new R.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new R.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + noise(v.x * 1.7 + 5, v.z * 1.7 + v.y * 2.3) * .26 + noise(v.x * 4 + v.y * 3, v.z * 4) * .09; v.multiplyScalar(n); for (const [a, b, c, d] of [[.7, .5, .5, .78], [-.6, .2, .77, .8], [.1, -.2, -.97, .76], [-.5, .8, -.33, .82]]) { const q = v.x * a + v.y * b + v.z * c; if (q > d) { v.x -= a * (q - d); v.y -= b * (q - d); v.z -= c * (q - d); } } p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
})();
const rockMat = patch(new R.MeshStandardMaterial({ color: C(0x9d9384), roughness: .95, envMapIntensity: .3, flatShading: true }), 'rock', sh => {
  sh.vertexShader = 'varying vec3 vKP; varying vec3 vKN;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec4 wp = vec4(transformed, 1.); vec3 wn = normal;
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp; wn = mat3(instanceMatrix) * wn;
  #endif
    vKP = (modelMatrix * wp).xyz; vKN = mat3(modelMatrix) * wn; }`);
  sh.fragmentShader = 'varying vec3 vKP; varying vec3 vKN;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { vec3 a = texture2D(uNz, vKP.xz * .07 + vKP.y * .05).rgb, b = texture2D(uNz, vec2(vKP.x + vKP.z, vKP.y * 2.2) * .19).rgb; vec3 c = diffuseColor.rgb * (.55 + .5 * a.r + .4 * b.g) ;
    float up = normalize(vKN).y; c = mix(c, vec3(.12, .15, .05) * (.7 + .6 * b.b), smoothstep(.45, .85, up + (a.g - .5) * .7) * .8); diffuseColor.rgb = c * cloudSh(vKP.xz); }`);
});
{
  const N = coarse ? 160 : 260, rk = new R.InstancedMesh(rockGeo, rockMat, N), o = new R.Object3D(); let k = 0, t = 0;
  while (k < N && t++ < 20000) {
    const x = srand() * 3000 - 1500, z = srand() * 3000 - 1500, h = H(x, z);
    if (h < 9 || cityD(x, z) > .02 || Math.hypot(x - LM.lair[0], z - LM.lair[1]) < 60 || inKeep(x, z, 1.3)) continue;
    o.position.set(x, h - .4, z); const s = 1 + srand() * 3; o.scale.set(s * (1 + srand() * .6), s * (.6 + srand() * .5), s); o.rotation.set(srand() * .5, srand() * 6, srand() * .5); o.updateMatrix(); rk.setMatrixAt(k++, o.matrix); aoSpot(x, z, s * 1.6);
  }
  rk.count = k; rk.castShadow = rk.receiveShadow = true; rk.frustumCulled = false; scene.add(rk);
}

/* ---------- Drachenhort: Felskranz, Nest mit Eiern, Lager des Reiters ---------- */
const camp = { x: LM.lair[0] - 7, z: LM.lair[1] + 13, y: 0 };
{
  const [x, z] = LM.lair, h = G(x, z), put = (m, px, pz, sx, sy, sz, ry, dy = 0) => { const o = new R.Mesh(rockGeo, rockMat); o.position.set(px, G(px, pz) + dy, pz); o.scale.set(sx, sy, sz); o.rotation.set(0, ry, 0); o.castShadow = o.receiveShadow = true; scene.add(o); aoSpot(px, pz, sx * 1.4); return o; };
  /* Felsen im Halbkreis hinter dem Drachen, zur Stadt hin offen */
  const open = Math.atan2(CITY.center[1] - z, CITY.center[0] - x);
  for (let i = 0; i < 9; i++) { const a = open + .95 + i / 8 * 4.4, r = 29 + hash(i, 5) * 6, s = 5 + hash(i, 9) * 4.5; const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; put(0, px, pz, s, s * (1 + hash(i, 3) * .8), s * .9, hash(i, 7) * 6, -1); addBox(px, pz, s * .75, s * .7, s * 1.3, G(px, pz)); put(0, x + Math.cos(a + .22) * (r - 3), z + Math.sin(a + .22) * (r - 3), s * .35, s * .3, s * .35, i, -.3); }
  /* Nest */
  const nx = x + Math.cos(open + Math.PI) * 17, nz = z + Math.sin(open + Math.PI) * 17, ny = G(nx, nz), tw = [];
  for (let i = 0; i < 46; i++) { const a = i / 46 * 6.28 + hash(i, 1) * .2, r = 2.1 + hash(i, 2) * .5; tw.push(piece(geo.box, [0x6e5336, 0x8a6c44, 0x5a432c][i % 3], Math.cos(a) * r, .2 + hash(i, 3) * .55, Math.sin(a) * r, .13, .13, 2 + hash(i, 4), (hash(i, 5) - .5) * .5, -a + (hash(i, 6) - .5) * .7, 0)); }
  const pm = propMat('camp'), nest = new R.Mesh(mergeGeo(tw), pm); nest.position.set(nx, ny, nz); nest.castShadow = nest.receiveShadow = true; scene.add(nest); aoSpot(nx, nz, 4);
  const eggM = patch(new R.MeshStandardMaterial({ color: C(0xe6d6b4), roughness: .5, envMapIntensity: .5 }), 'egg', sh => {
    sh.vertexShader = 'varying vec3 vE;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vE = position;');
    sh.fragmentShader = 'varying vec3 vE;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n { vec3 n = texture2D(uNz, vec2(atan(vE.x, vE.z) * .6, vE.y * .55)).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .15, .07), smoothstep(.6, .72, n.g)); diffuseColor.rgb *= .75 + .4 * n.r; }');
  });
  const eg = new R.SphereGeometry(1, 20, 16); { const p = eg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) { p.setX(i, p.getX(i) * (1 - y * .16)); p.setZ(i, p.getZ(i) * (1 - y * .16)); } } eg.computeVertexNormals(); }
  for (const [ex, ez, t] of [[-.55, .1, .2], [.55, .35, -.25], [.1, -.65, .1]]) { const e = new R.Mesh(eg, eggM); e.position.set(nx + ex, ny + .75, nz + ez); e.scale.set(.55, .78, .55); e.rotation.set(t, ex, -t); e.castShadow = e.receiveShadow = true; scene.add(e); }
  /* Zelt, Feuerstelle, Gepäck */
  camp.y = G(camp.x, camp.z);
  const ts = new R.Shape(); ts.moveTo(-1.7, 0); ts.lineTo(0, 2.3); ts.lineTo(1.7, 0); ts.lineTo(1.6, 0); ts.lineTo(0, 2.12); ts.lineTo(-1.6, 0); ts.closePath();
  const tent = new R.ExtrudeGeometry(ts, { depth: 3.6, bevelEnabled: false }).translate(0, 0, -1.8), fire0 = [];
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; fire0.push(piece(geo.ico0, 0x8a8276, Math.cos(a) * .75, .08, Math.sin(a) * .75, .22, .17, .22, i, i)); }
  for (let i = 0; i < 4; i++) fire0.push(piece(geo.cyl8, 0x3e2a1c, 0, .1, 0, .08, 1, .08, .95, i * 1.57 + .4, 0));
  const bits = [...fire0, piece(tent, 0xc2ab80, -3.6, 0, 2.4, 1, 1, 1, 0, 2.2), piece(geo.box, 0x7d3428, -3.6, .06, 2.4, 1.1, .1, 2.6, 0, 2.2), piece(geo.cyl8, 0x8d3a2c, 1.7, .22, -1.6, .24, 1.7, .24, 0, .4, Math.PI / 2), piece(geo.boxB, 0x7a5636, 2.4, 0, 1.2, .9, .6, .6, 0, .5), piece(geo.box, 0x5c3f28, 2.4, .62, 1.2, .96, .08, .66, 0, .5), piece(geo.sph, 0xa98f63, -1.6, .3, -1.5, .5, .38, .4), piece(geo.cyl8, 0x6b4a2e, 1.3, 0, 2.2, .3, .5, .3)];
  const cm = new R.Mesh(mergeGeo(bits), pm); cm.position.set(camp.x, camp.y, camp.z); cm.castShadow = cm.receiveShadow = true; scene.add(cm); aoSpot(camp.x, camp.z, 2.4); aoSpot(camp.x - 3.4, camp.z + 2.6, 3.4);
}

/* ---------- Grasbüschel rund um die Figur: nur in der Nähe, wandern mit ---------- */
const tuftMat = propMat('tuft', { side: R.DoubleSide, roughness: 1, envMapIntensity: .2 }, .2);
{ const f = tuftMat.onBeforeCompile; tuftMat.onBeforeCompile = sh => { f(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', 'normal = normalize(vNormal);'); }; }
const tufts = (() => {
  const blades = []; for (let i = 0; i < 12; i++) { const a = i * 2.4, r = .06 + (i % 5) * .085, g = new R.BufferGeometry(), h = .16 + (i % 4) * .055, lx = Math.cos(a * 1.7) * .1, lz = Math.sin(a * 1.7) * .1, wx = Math.cos(a) * .017, wz = Math.sin(a) * .017;
    g.setAttribute('position', new R.Float32BufferAttribute([-wx, 0, -wz, wx, 0, wz, lx, h, lz], 3)); g.setAttribute('normal', new R.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('color', new R.Float32BufferAttribute([.6, .6, .6, .6, .6, .6, 1.2, 1.2, 1.2], 3)); blades.push(piece(g, 0xffffff, Math.cos(a) * r, 0, Math.sin(a) * r)); }
  const NN = coarse ? 34 : 46, ST = coarse ? .95 : .8, m = new R.InstancedMesh(mergeGeo(blades), tuftMat, NN * NN), o = new R.Object3D(), c = new R.Color(), g1 = C(0x708a3a), g2 = C(0xa89a58);
  m.frustumCulled = false; m.receiveShadow = true; m.layers.set(1); scene.add(m); for (let i = 0; i < NN * NN; i++) { m.setMatrixAt(i, EMPTY); m.setColorAt(i, g1); }
  const cell = new Int32Array(NN * NN * 2).fill(1e8); let lx = 1e9, lz = 1e9;
  return { m, update(p, on) {
    if (m.visible !== on) { m.visible = on; } if (!on) return;
    const cx = Math.round(p.x / ST), cz = Math.round(p.z / ST); if (cx === lx && cz === lz) return; lx = cx; lz = cz; let n = 0;
    for (let a = 0; a < NN; a++) for (let b = 0; b < NN; b++) {
      const i = a * NN + b, ix = cx - NN / 2 + ((((a - cx + NN / 2) % NN) + NN) % NN), iz = cz - NN / 2 + ((((b - cz + NN / 2) % NN) + NN) % NN);
      if (cell[i * 2] === ix && cell[i * 2 + 1] === iz) continue; cell[i * 2] = ix; cell[i * 2 + 1] = iz; n++;
      const x = (ix + hash(ix, iz)) * ST, z = (iz + hash(iz, ix + 7)) * ST, h = H(x, z), r = hash(ix + 3, iz + 9), rd = Math.min(((x % 60) + 60) % 60, 60 - ((x % 60) + 60) % 60, ((z % 60) + 60) % 60, 60 - ((z % 60) + 60) % 60), cd = cityD(x, z);
      if (h < 3.4 || r < .18 || (cd > .08 && (rd < 8.5 || r < .72)) || boxAt(x, z) || Math.hypot(x - camp.x, z - camp.z) < 2.2) { m.setMatrixAt(i, EMPTY); continue; }
      const s = .75 + r * .9; o.position.set(x, h - .04, z); o.rotation.y = r * 40; o.scale.set(s, s * (.8 + hash(ix, iz + 50) * .7), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.copy(g1).lerp(g2, clamp(noise(x * .06, z * .06) * .8 + .3, 0, 1)));
    }
    if (n) { m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
  } };
})();
aoTex.needsUpdate = true;
