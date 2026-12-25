/* Drache 3D – Drachenarten: Skins mit eigener Gestalt und eigenem Material.
   Jede Art besteht aus zwei Teilen:
   1. einer Oberfläche (Shader über dem Modell, gewählt mit define ART): Eis, Fels, Glut, Metall, Rinde …
   2. echten Bauteilen (Kristalle, Felsen, Zahnräder, Federn, Knochen …), die auf der Haut verteilt werden.
      Alle Teile einer Art sind ein einziges Netz am selben Skelett, bewegen sich also mit und kosten einen Zeichenaufruf. */

/* ---------- Oberflächen ---------- */
const ART_VERT = `
#if ART > 0
  vArt = aArt; vFl = aFl; vNy = normal.y;
  #if ART == 7
    { float hide = (1.0 - vArt.y) * (1.0 - vArt.x); transformed -= normal * hide * mix(.030, .013, vArt.z); }
  #elif ART == 2
    transformed += normal * (1.0 - vArt.x) * .006;
  #endif
#endif
`;
const ART_FN = `
#if ART > 0
varying vec4 vArt; varying vec4 vFl; varying float vNy;
uniform vec4 arE1; uniform vec4 arE2; uniform vec4 arNo;
vec2 arD = vec2(0.0); float arFlat = 0.0;
vec3 arH(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
/* Zellmuster: xyz Richtung zur Zellmitte, w Abstand zum Rand */
vec4 arV(vec3 x, out vec3 id){ vec3 n = floor(x), f = fract(x), best = vec3(0.0); float d1 = 9.0, d2 = 9.0; id = n;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec3 g = vec3(float(i), float(j), float(k)), r = g + arH(n + g) * .86 + .07 - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; best = r; id = n + g; } else if (d < d2) d2 = d; }
  return vec4(best, sqrt(d2) - sqrt(d1)); }
void arSlope(vec3 g){ arD += vec2(dot(g, dFdx(vSk)), dot(g, dFdy(vSk))); }
void arBand(float g){ arD += g * vec2(dFdx(vFl.w), dFdy(vFl.w)); }
void arNoise(float h){ arD += vec2(dFdx(h), dFdy(h)); }
vec3 arBump(vec3 sp, vec3 N, float fd){
  vec3 X = dFdx(sp), Y = dFdy(sp); float ws = (length(X) + length(Y)) / (length(dFdx(vSk)) + length(dFdy(vSk)) + 1e-7);
  vec3 R1 = cross(Y, N), R2 = cross(N, X); float det = dot(X, R1) * fd; vec3 g = sign(det) * (arD.x * R1 + arD.y * R2) * ws;
  return normalize(abs(det) * N - g); }
#endif
`;
/* Eingang: c0 Farbe der Textur, g Helligkeit, bel Bauch 0…1, det Feinzeichnung, leather Sattel. Ausgang: col, skRough, skMetal, skEm, arD */
const ART_COL = `
#if ART > 0
{
  vec3 c0 = diffuseColor.rgb; float g = dot(c0, vec3(.3, .59, .11));
  vec3 cL = c0;
#ifdef USE_MAP
  cL = mapTexelToLinear(texture2D(map, vUv, 3.5)).rgb; cL = max(mix(vec3(dot(cL, vec3(.3, .59, .11))), cL, 1.35) * vec3(1.06, 1.0, .9), 0.0);   // unscharf gelesen: keine Sprenkel am Rand
#endif
  float leather = max(smoothstep(skL.x, skL.y, cL.r / max(cL.g, .002)) * min(vLea, 1.0), smoothstep(1.2, 1.7, vLea));
  float bel = smoothstep(.10, .34, g), det = clamp(g / mix(.09, .34, bel), .35, 1.75);
  float wing = smoothstep(.35, .75, vArt.x), head = vArt.y, leg = vArt.z, rib = vArt.w, arc = vFl.w;
  vec3 vd = normalize(vViewPosition); float fr = 1.0 - abs(dot(vd, normalize(vNormal)));
  vec3 col = c0, id; vec3 ed = distance(vSk, arE1.xyz) < distance(vSk, arE2.xyz) ? vSk - arE1.xyz : vSk - arE2.xyz; float eye = 1.0 - smoothstep(arE1.w * .7, arE1.w * .95, length(ed)), pup = eye * (1.0 - smoothstep(.12, .30, length(ed * vec3(1.0, .42, 1.0)) / arE1.w));
#if ART == 1
  /* Kristall: große Schliffflächen, helle Kanten, kaltes Licht aus der Tiefe */
  vec4 v = arV(vSk * mix(23.0, 13.0, wing), id); vec3 h = arH(id + 3.7);
  arFlat = 1.0; arSlope((h - .5) * mix(1.5, .7, wing));
  float e = 1.0 - smoothstep(.0, .045, v.w), f2 = pow(fr, 2.2);
  col = mix(vec3(.003, .035, .15), vec3(.02, .24, .56), h.x * h.x * .9 + bel * .25); col = mix(col, vec3(.12, .46, .74), wing * .6 * (1.0 - rib * .7));
  col = mix(col, vec3(.50, .86, 1.0), clamp(f2 * .7 + e * .14, 0.0, 1.0));
  skRough = .05 + .16 * h.y; skMetal = .12; skEm = vec3(.0, .07, .20) * (.15 + 1.1 * h.z * h.z * h.z) + vec3(.05, .28, .46) * e * .16 + vec3(.02, .13, .21) * wing * (1.0 - rib) + vec3(.35, .85, 1.0) * eye * 1.1;
#elif ART == 2
  /* Fels: Brocken mit Fugen, oben Moos */
  vec4 v = arV(vSk * mix(12.0, 16.0, max(leg, head) * .8) * (1.0 + wing * .2), id); vec3 h = arH(id + 1.3);
  float n1 = skN(vSk * 34.0), n2 = skN(vSk * 90.0), crack = 1.0 - smoothstep(.02, .13, v.w);
  arFlat = 1.0; arSlope((h - .5) * 1.1 + v.xyz * -crack * 1.6); arNoise(n1 * .012 + n2 * .005);
  col = mix(vec3(.17, .155, .135), vec3(.36, .33, .28), h.x); col *= .7 + .5 * n1 + .22 * n2; col = mix(col, vec3(.44, .37, .27), wing * .5);
  float moss = smoothstep(.12, .55, vNy + (skN(vSk * 13.0) - .5) * 1.1) * (1.0 - head * .5); col = mix(col, mix(vec3(.05, .13, .02), vec3(.17, .29, .04), n2), moss * .92);
  col *= 1.0 - .82 * crack * (1.0 - moss * .5); skRough = .96; skMetal = 0.0;
  skEm = vec3(.10, .95, .50) * eye * 1.1;
#elif ART == 3
  /* Vulkan: schwarze Schollen, dazwischen fließende Glut */
  vec4 v = arV(vSk * mix(15.0, 9.0, wing) + vec3(0.0, 0.0, 0.0), id); vec3 h = arH(id + 5.1);
  float flow = skN(vSk * 7.0 + vec3(0.0, skT * -.06, skT * .11)), heat = smoothstep(.18, .75, flow + bel * .28 + wing * .16), n1 = skN(vSk * 60.0);
  float wd = mix(.035, .16, heat), glow = 1.0 - smoothstep(.0, wd, v.w), core = 1.0 - smoothstep(.0, wd * .45, v.w);
  arFlat = 1.0; arSlope((h - .5) * 1.0 - v.xyz * glow * 1.2); arNoise(n1 * .008);
  col = mix(vec3(.018, .015, .016), vec3(.075, .058, .052), h.x) * (.6 + .8 * n1); skRough = .72; skMetal = .1;
  skEm = mix(vec3(1.0, .10, .005), vec3(1.0, .52, .10), core) * glow * (.35 + 1.75 * heat);
  float mem = wing * (1.0 - rib); skEm += mem * mix(vec3(.10, .004, .0), vec3(1.0, .24, .02), smoothstep(.35, .8, skN(vSk * 11.0 + vec3(skT * .05, skT * -.1, 0.0)))) * .8;
  skEm += vec3(1.0, .50, .06) * eye * 1.5;
#elif ART == 4
  /* Uhrwerk: übereinandergreifende Blechringe, Nieten, Messingrippen */
  float per = mix(.052, .030, max(leg, head)), q = arc / per, b = fract(q), k = floor(q); vec3 h = arH(vec3(k, 7.0, floor(wing + .5)));
  float seam = 1.0 - smoothstep(.0, .10, b), lip = smoothstep(.80, .97, b), scr = skN(vec3(vSk.x * 260.0, vSk.y * 30.0, vSk.z * 260.0)), stain = skN(vSk * 9.0);
  arFlat = .85; arBand(.34 - seam * 2.4); arNoise(scr * .0016);
  vec3 iron = mix(vec3(.20, .22, .25), vec3(.36, .38, .41), h.x), brass = vec3(.74, .43, .12), cop = vec3(.70, .27, .13);
  col = mix(iron, brass, step(.72, h.y) * (1.0 - wing)); col = mix(col, cop, bel * .85 * (1.0 - wing)); col = mix(col, brass, lip * .85);
  col = mix(col, mix(vec3(.42, .20, .09), brass, rib), wing * .95);
  col *= (.72 + .4 * scr) * (1.0 - .72 * seam) * mix(.62, 1.08, smoothstep(.25, .6, stain)); skMetal = .92; skRough = .30 + .22 * stain + .1 * scr;
  skEm = vec3(1.0, .42, .05) * eye * 1.4;
#elif ART == 5
  /* Federkleid: Haut nur als Untergrund, Kopf mit feinem Flaum */
  float n1 = skN(vSk * 70.0); arFlat = 1.0; arNoise(n1 * .006);
  col = mix(vec3(.02, .16, .20), vec3(.80, .40, .06), bel * .85); col = mix(col, vec3(.03, .20, .34), wing); col = mix(col, vec3(.05, .30, .32) * (.7 + .6 * n1), head * (1.0 - bel)); skRough = .8; skMetal = 0.0;
  col = mix(col, c0 * vec3(1.1, .9, .5), eye);
#elif ART == 6
  /* Holz: längs gemaserte Rinde, Flügel aus Blattwerk */
  vec3 d = normalize(vFl.xyz + 1e-4), q = vSk - d * dot(vSk, d) * .84; float n1 = skN(q * 62.0), n2 = skN(q * 26.0 + 4.0), rg = abs(n1 * .6 + n2 * .4 - .5) * 2.0;
  arFlat = 1.0; arNoise(smoothstep(.0, .35, rg) * .010);
  col = mix(vec3(.060, .034, .017), vec3(.165, .098, .050), smoothstep(.0, .45, rg)) * (.7 + .6 * skN(vSk * 9.0)); col = mix(col, col * vec3(1.9, 1.75, 1.5), bel * .55 * (1.0 - wing));
  float moss = smoothstep(.3, .8, vNy + (skN(vSk * 15.0) - .5) * 1.3); col = mix(col, vec3(.045, .11, .016), moss * .8 * (1.0 - wing));
  float vein = 1.0 - smoothstep(.02, .10, abs(fract(arc * 24.0 + abs(vSk.x) * 6.0) - .5) * .5); vec3 leaf = mix(vec3(.05, .19, .025), vec3(.30, .44, .06), skN(vSk * 12.0)) * (1.0 + vein * .45);
  col = mix(col, leaf, wing * (1.0 - rib * .85)); skRough = .92; skMetal = 0.0; skEm = vec3(.03, .07, .0) * wing * (1.0 - rib) + vec3(.75, .85, .05) * eye * 1.0;
#elif ART == 7
  /* Knochen: Schädel und Glieder aus Gebein, Rumpf nur Schatten, Flughaut zerrissen */
  float n1 = skN(vSk * 48.0), n2 = skN(vSk * 14.0), hole = skN(vSk * 17.0 + 9.0) * .65 + skN(vSk * 41.0) * .35, mem = wing * (1.0 - smoothstep(.45, .8, rib));
  if (mem > .5 && hole > .60) discard;
  float bone = max(max(head, leg * .95), wing * smoothstep(.45, .8, rib)); vec3 iv = mix(vec3(.36, .29, .19), vec3(.80, .74, .60), smoothstep(.2, .7, det * .5 + n1 * .5)) * (.72 + .45 * n2);
  arNoise(n1 * .005 * bone);
  float cr = 1.0 - smoothstep(.0, .022, abs(skN(vSk * 21.0) - .5)); iv *= 1.0 - .6 * cr;
  vec3 dark = vec3(.012, .012, .020); col = mix(dark, vec3(.085, .070, .085) * (.6 + .8 * n2), mem); col = mix(col, iv, bone); skRough = .8; skMetal = 0.0;
  float rim = pow(fr, 1.6), fog = skN(vSk * 9.0 + vec3(0.0, skT * -.22, skT * .1)); skEm = vec3(.05, .95, .55) * (1.0 - bone) * (1.0 - wing) * (rim * .9 + smoothstep(.45, .8, fog) * .7) * .8;
  float edge = mem * smoothstep(.53, .60, hole); skEm += vec3(.05, .8, .45) * edge * .5;
  float de = min(distance(vSk, arE1.xyz), distance(vSk, arE2.xyz)) / arE1.w, sock = 1.0 - smoothstep(1.25, 1.9, de), nos = smoothstep(arNo.w * .9, arNo.w * .5, distance(vSk, arNo.xyz)); col *= (1.0 - sock * .97) * (1.0 - nos * .95); skEm = mix(skEm, vec3(.10, 1.0, .55) * 3.2, 1.0 - smoothstep(.35, .8, de));
#elif ART == 8
  /* Meer: gewölbte nasse Schuppen, schillernd, Leuchtpunkte */
  vec4 v = arV(vSk * mix(48.0, 34.0, wing), id); vec3 h = arH(id); float ds = 1.0 - wing * .75;
  arFlat = .9; arSlope(v.xyz * 1.1 * ds); float gap = 1.0 - smoothstep(.0, .16, v.w);
  float ph = fr * 3.6 + vSk.z * 5.0 + h.x * .7; vec3 iri = .5 + .5 * cos(vec3(3.6, 1.5, .4) + ph);
  col = mix(vec3(.004, .07, .16), vec3(.01, .30, .36), h.y * .6 + .2); col = mix(col, vec3(.72, .86, .70), bel * .6 * (1.0 - wing)); col = mix(col, iri * vec3(.35, .75, .85), .34 + .25 * fr); col *= 1.0 - .55 * gap * ds;
  float ray = smoothstep(.5, .95, rib); col = mix(col, mix(vec3(.02, .22, .38), vec3(.60, .18, .46), smoothstep(.30, .75, arc)) * (.75 + .5 * det), wing * .85 * (1.0 - ray * .6)); skRough = .16 + .12 * h.z; skMetal = .28;
  float spot = step(.88, h.z) * smoothstep(.34, .10, length(v.xyz)); skEm = vec3(.05, .85, 1.0) * spot * (.9 + .35 * sin(skT * 1.2 + h.x * 30.0)) * 1.3 + vec3(.02, .08, .14) * wing;
  col = mix(col, c0 * 1.1, eye);
#elif ART == 9
  if (leather < 2.0) discard;
#elif ART == 10
  /* Eisbär-Fell: heller Untergrund unter den Büscheln */
  float n1 = skN(vSk * 90.0); arFlat = 1.0; arNoise(n1 * .007); col = mix(vec3(.50, .56, .64), vec3(.86, .87, .88), clamp(det * .55 + .2, 0.0, 1.0)) * (.75 + .4 * n1);
  col = mix(col, vec3(.30, .36, .46) * (.7 + .5 * det), wing * (1.0 - rib * .6)); col = mix(col, vec3(.02, .022, .03), eye); skRough = mix(.95, .15, eye); skMetal = 0.0; col = mix(col, vec3(.03, .032, .042), smoothstep(arNo.w, arNo.w * .6, distance(vSk, arNo.xyz)));
#endif
#if ART == 11
  /* Klötzchen im Nahmodell: Farbe und Licht je Würfel */
  vec3 cb = floor(vSk * 52.0 + .5), fc = abs(fract(vSk * 52.0 + .5) - .5); float h = arH(cb).x; arFlat = 1.0; arSlope((arH(cb + 2.0) - .5) * 1.3); col = mix(vec3(.10, .065, .03), vec3(.46, .33, .17), clamp(dot(cL, vec3(1.3)) + (h - .5) * .5, 0.0, 1.0)); leather *= .6; skRough = .75; skMetal = 0.0;
#endif
#if ART != 7
  col *= 1.0 - pup; skEm *= 1.0 - pup * .97;
#endif
  diffuseColor.rgb = mix(col, c0, leather); skEm *= 1.0 - leather; arD *= 1.0 - leather; arFlat *= 1.0 - leather; if (leather > .5) { skMetal = -1.0; skRough = -1.0; }
}
#endif
`;
const ART_NORM = `
#if ART > 0
  normal = normalize(mix(normal, normalize(vNormal)
  #ifdef DOUBLE_SIDED
    * faceDirection
  #endif
  , arFlat)); normal = arBump(-vViewPosition, normal, faceDirection);
#endif
`;

/* ---------- Oberfläche des Modells vermessen ---------- */
/* Punkte und Normalen in Ruhestellung, dazu Körperteil, Laufrichtung der Schuppen und Länge entlang der Glieder */
const KT = { body: 0, wing: 1, head: 2, neck: 3, tail: 4, leg: 5, jaw: 6 };
const segD = (p, a, b) => { const ax = b.x - a.x, ay = b.y - a.y, az = b.z - a.z, t = clamp(((p.x - a.x) * ax + (p.y - a.y) * ay + (p.z - a.z) * az) / (ax * ax + ay * ay + az * az + 1e-9), 0, 1); return Math.hypot(p.x - a.x - ax * t, p.y - a.y - ay * t, p.z - a.z - az * t); };
const artSurf = r => {
  if (r.surf) return r.surf; let S = null;
  restPoints(r, (mesh, W, N) => {
    const m = r.cfg, bones = mesh.skeleton.bones, nb = bones.length, idx = new Map(bones.map((b, i) => [b, i])), kind = new Uint8Array(nb), pos = bones.map(b => b.getWorldPosition(new THREE.Vector3())), dir = bones.map(() => new THREE.Vector3()), len = new Float32Array(nb);
    const mark = (n, k) => { const b = r.bones[n]; if (b) b.traverse(c => { if (idx.has(c)) kind[idx.get(c)] = k; }); };
    mark(m.neckRoot, KT.neck); mark(m.headRoot, KT.head); mark(m.mouth, KT.jaw); for (const l of m.legs) mark(l, KT.leg); for (const w of m.wingRoots) mark(w, KT.wing); mark(m.tailRoot, KT.tail);
    bones.forEach((b, i) => { /* Richtung: zum Kind, am Ende vom Elternknochen weiter; Kopf und Hals zum Rumpf hin */
      const ch = b.children.filter(c => idx.has(c)).map(c => idx.get(c)).filter(c => kind[c] === kind[i]), pi = idx.get(b.parent);
      if (ch.length) { for (const c of ch) dir[i].add(pos[c]); dir[i].multiplyScalar(1 / ch.length).sub(pos[i]); } else if (pi !== undefined) dir[i].copy(pos[i]).sub(pos[pi]); if (dir[i].lengthSq() < 1e-6) dir[i].set(0, 0, 1); dir[i].normalize();
      if (kind[i] === KT.neck || kind[i] === KT.head || kind[i] === KT.jaw) dir[i].negate(); if (kind[i] === KT.head || kind[i] === KT.jaw) dir[i].set(0, .25, 1).normalize(); if (kind[i] === KT.body) dir[i].set(0, 0, 1);
      len[i] = pi !== undefined && kind[pi] === kind[i] ? len[pi] + pos[i].distanceTo(pos[pi]) : 0; });
    const si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight, na = mesh.geometry.attributes.normal, get = ['getX', 'getY', 'getZ', 'getW'], bm = mesh.skeleton.boneMatrices, M = new THREE.Matrix4(), T = new THREE.Matrix4();
    const V = new Float32Array(N * 3), reg = new Uint8Array(N), dom = new Uint8Array(N), F = new Float32Array(N * 3), arc = new Float32Array(N), aArt = new Float32Array(N * 4), aFl = new Float32Array(N * 4), v = new THREE.Vector3(), q = new THREE.Vector3(), d = new THREE.Vector3(), u = m.len / 15;
    const mats = bones.map((b, i) => new THREE.Matrix4().fromArray(bm, i * 16).multiply(mesh.bindMatrix));
    const wb = []; bones.forEach((b, i) => { if (kind[i] === KT.wing) for (const c of b.children) if (idx.has(c)) wb.push([pos[i], pos[idx.get(c)]]); });
    const skinM = i => { const e = M.elements; e.fill(0); for (let k = 0; k < 4; k++) { const w = sw[get[k]](i); if (!w) continue; const f = mats[si[get[k]](i)].elements; for (let c = 0; c < 16; c++) e[c] += f[c] * w; } return M; };
    for (let i = 0; i < N; i++) {
      let mx = -1; const w4 = [0, 0, 0, 0]; d.set(0, 0, 0); q.set(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]); let a = 0;
      for (let k = 0; k < 4; k++) { const w = sw[get[k]](i), b = si[get[k]](i); if (!w) continue; if (w > mx) { mx = w; dom[i] = b; } const kd = kind[b]; if (kd === KT.wing) w4[0] += w; else if (kd === KT.head || kd === KT.jaw) w4[1] += w; else if (kd === KT.leg) w4[2] += w; d.addScaledVector(dir[b], w); }
      reg[i] = kind[dom[i]]; a = kind[dom[i]] === KT.body ? q.z : len[dom[i]] + v.copy(q).sub(pos[dom[i]]).dot(dir[dom[i]]) * (kind[dom[i]] === KT.neck ? -1 : 1);
      if (reg[i] === KT.wing) { let e = 9; for (const s of wb) e = Math.min(e, segD(q, s[0], s[1])); w4[3] = clamp(1.25 - e / (.34 * u), 0, 1); }
      arc[i] = a; d.normalize(); F.set([d.x, d.y, d.z], i * 3); aArt.set(w4, i * 4);
      v.set(na.getX(i), na.getY(i), na.getZ(i)); { const e = skinM(i).elements; V.set(q.set(e[0] * v.x + e[4] * v.y + e[8] * v.z, e[1] * v.x + e[5] * v.y + e[9] * v.z, e[2] * v.x + e[6] * v.y + e[10] * v.z).normalize().toArray(), i * 3); }
      /* Laufrichtung für den Shader im Raum der Geometrie */
      T.copy(M).invert(); { const e = T.elements; aFl.set(v.set(e[0] * d.x + e[4] * d.y + e[8] * d.z, e[1] * d.x + e[5] * d.y + e[9] * d.z, e[2] * d.x + e[6] * d.y + e[10] * d.z).normalize().toArray(), i * 4); } aFl[i * 4 + 3] = a / m.len;
    }
    mesh.geometry.setAttribute('aArt', new THREE.BufferAttribute(aArt, 4)); mesh.geometry.setAttribute('aFl', new THREE.BufferAttribute(aFl, 4));
    S = r.surf = { mesh, W, N: V, F, arc, reg, dom, n: N, u, rib: i => aArt[i * 4 + 3], key: m, inv: i => skinM(i).clone().invert(), skin: i => [[si.getX(i), si.getY(i), si.getZ(i), si.getW(i)], [sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)]], bones, idx, mats, seat: [m.seat[0], m.seat[1] - m.ground, m.seat[2]] };
    S.eyes = (m.eyes || []); S.lines = {};
    { const pa = mesh.geometry.attributes.position; if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox(); const b = mesh.geometry.boundingBox, s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), k = 1 / Math.max(s.x, s.y, s.z);
      m.eyeSk = [...S.eyes, [...m.nose, .42 * u]].map(e => { let bi = 0, bd = 1e9; for (let i = 0; i < N; i++) { const q = Math.hypot(W[i * 3] - e[0], W[i * 3 + 1] - e[1], W[i * 3 + 2] - e[2]); if (q < bd) { bd = q; bi = i; } } return [(pa.getX(bi) - c.x) * k, (pa.getY(bi) - c.y) * k, (pa.getZ(bi) - c.z) * k, e[3] / m.len]; }); }
    /* Linien auf dem Rücken: Kopf → Schwanzspitze, für Kämme und Wirbel */
    for (const nm in m.crest) {
      const c = m.crest[nm], pt = c.line.map(n => pos[idx.get(r.bones[n])]).filter(Boolean).map(p => p.clone()), bi = c.line.map(n => idx.get(r.bones[n])); if (pt.length < 2) continue;
      if (c.from) pt[0].lerp(pt[1], c.from); const cu = new THREE.CatmullRomCurve3(pt), L = cu.getLength(), out = [], ref = new THREE.Vector3(...(c.ref || [0, 1, 0]));
      for (let i = 0; i < c.n; i++) {
        const f = i / (c.n - 1), o = cu.getPointAt(f), t = cu.getTangentAt(f), n = ref.clone().addScaledVector(t, -ref.dot(t)).normalize(), x = new THREE.Vector3().crossVectors(n, t).normalize(), st = L / (c.n - 1), prof = new Float32Array(24);
        for (let k = 0; k < N; k++) { if (reg[k] === KT.wing || reg[k] === KT.leg && nm !== 'back') continue; d.set(W[k * 3] - o.x, W[k * 3 + 1] - o.y, W[k * 3 + 2] - o.z); if (Math.abs(d.dot(t)) > Math.max(st * .45, .22 * u)) continue; const dx = d.dot(x), dn = d.dot(n), rr = Math.hypot(dx, dn); if (rr > (c.max || 3) * u) continue; const a = (Math.round(Math.atan2(dx, dn) / (Math.PI * 2) * 24) + 24) % 24; prof[a] = Math.max(prof[a], rr); }
        const h = Math.max(prof[0], (prof[1] + prof[23]) * .35), w = Math.max(prof[5], prof[6], prof[7], prof[17], prof[18], prof[19]); let bb = bi[Math.min(bi.length - 1, Math.floor(f * (bi.length - 1) + 1e-6))]; const bn = bi[Math.min(bi.length - 1, Math.floor(f * (bi.length - 1) + 1e-6) + 1)], bf = f * (bi.length - 1) % 1;
        out.push({ o, p: o.clone().addScaledVector(n, h), n, t, x, h, w, prof, st, f, b: bb, bn, bf: bb === bn ? 0 : bf });
      }
      S.lines[nm] = out;
    }
  });
  return S;
};
const hsh = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/* ---------- Bausatz: Teile sammeln und zu einem Netz verschmelzen ---------- */
class Bausatz {
  constructor(S) { this.S = S; this.pos = []; this.nor = []; this.col = []; this.fx = []; this.si = []; this.sw = []; this.ix = []; this.cache = new Map(); }
  /* Punkte mit Mindestabstand auswählen: d Zahl oder Funktion(i) */
  pick(d, ok, seed = 1) {
    const S = this.S, fn = typeof d === 'function' ? d : () => d, out = [], cell = new Map(), C = 1.2 * S.u, n = S.n, step = 7919; let k = Math.floor(hsh(seed) * n);
    for (let q = 0; q < n; q++) {
      k = (k + step) % n; if (!ok(k)) continue; const x = S.W[k * 3], y = S.W[k * 3 + 1], z = S.W[k * 3 + 2], r = fn(k), cx = Math.floor(x / C), cy = Math.floor(y / C), cz = Math.floor(z / C), R = Math.ceil(r / C); let good = true;
      for (let a = -R; a <= R && good; a++) for (let b = -R; b <= R && good; b++) for (let c = -R; c <= R && good; c++) { const l = cell.get((cx + a) * 73856093 ^ (cy + b) * 19349663 ^ (cz + c) * 83492791); if (l) for (const j of l) { const e = Math.hypot(S.W[j * 3] - x, S.W[j * 3 + 1] - y, S.W[j * 3 + 2] - z); if (e < r && (S.N[j * 3] * S.N[k * 3] + S.N[j * 3 + 1] * S.N[k * 3 + 1] + S.N[j * 3 + 2] * S.N[k * 3 + 2]) > -.2) { good = false; break; } } }
      if (!good) continue; const key = cx * 73856093 ^ cy * 19349663 ^ cz * 83492791; (cell.get(key) || cell.set(key, []).get(key)).push(k); out.push(k);
    }
    return out;
  }
  /* nahe am Sitz des Reiters bleibt Platz */
  free(i, r = 1.5) { const S = this.S, s = S.seat, u = S.u; return Math.hypot((S.W[i * 3] - s[0]) / 1.25, S.W[i * 3 + 1] - s[1], (S.W[i * 3 + 2] - s[2]) / 1.3) > r * u; }
  at(i) { const W = this.S.W, N = this.S.N, F = this.S.F; return { p: new THREE.Vector3(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]), n: new THREE.Vector3(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]), f: new THREE.Vector3(F[i * 3], F[i * 3 + 1], F[i * 3 + 2]) }; }
  near(p, ok) { const W = this.S.W; let b = 0, bd = 1e9; for (let i = 0; i < this.S.n; i++) { if (ok && !ok(i)) continue; const d = (W[i * 3] - p.x) ** 2 + (W[i * 3 + 1] - p.y) ** 2 + (W[i * 3 + 2] - p.z) ** 2; if (d < bd) { bd = d; b = i; } } return b; }
  /* Bindung: Punkt der Haut (Zahl) oder Knochen ({b, bn, bf}) */
  bind(a) {
    const key = typeof a === 'number' ? a : 'b' + a.b + '_' + a.bn + '_' + (a.bf || 0).toFixed(3); let c = this.cache.get(key); if (c) return c; const S = this.S;
    if (typeof a === 'number') { const [i, w] = S.skin(a); c = { inv: S.inv(a), i, w }; }
    else { const f = a.bf || 0, M = new THREE.Matrix4(), e = M.elements, A = S.mats[a.b].elements, B = S.mats[a.bn === undefined ? a.b : a.bn].elements; for (let k = 0; k < 16; k++) e[k] = A[k] * (1 - f) + B[k] * f; c = { inv: M.invert(), i: [a.b, a.bn === undefined ? a.b : a.bn, 0, 0], w: [1 - f, f, 0, 0] }; }
    this.cache.set(key, c); return c;
  }
  /* ein Punkt in Drachen-Koordinaten */
  vert(b, p, n, c, fx = 0) { const v = aV1.copy(p).applyMatrix4(b.inv), m = aV2.copy(n).transformDirection(b.inv); this.pos.push(v.x, v.y, v.z); this.nor.push(m.x, m.y, m.z); this.col.push(c[0], c[1], c[2]); this.fx.push(fx); this.si.push(...b.i); this.sw.push(...b.w); return this.pos.length / 3 - 1; }
  /* fertige Form einsetzen: y zeigt nach außen (up), z nach hinten (fw); Farbe läuft von c0 nach c1 (Merkmal g der Form) */
  put(a, geo, o) { if (!a.skip) this.place(a, geo, o); }
  place(a, geo, { p, up, fw, s = [1, 1, 1], tilt = 0, spin = 0, roll = 0, dy = 0, dz = 0, c0 = [1, 1, 1], c1 = c0, fx = 0, fx1 = fx, soft = 0 }) {
    const b = this.bind(a), X3 = aX, y = aY.copy(up).normalize(), y0 = soft ? y.clone() : null, z = aZ.copy(fw).addScaledVector(y, -fw.dot(y)); if (z.lengthSq() < 1e-5) z.set(.3, .2, 1).addScaledVector(y, -z.dot(y)); z.normalize(); X3.crossVectors(y, z).normalize();
    if (spin) { const c = Math.cos(spin), q = Math.sin(spin); aT.copy(X3).multiplyScalar(c).addScaledVector(z, q); z.multiplyScalar(c).addScaledVector(X3, -q); X3.copy(aT); }
    if (tilt) { const c = Math.cos(tilt), q = Math.sin(tilt); aT.copy(y).multiplyScalar(c).addScaledVector(z, q); z.multiplyScalar(c).addScaledVector(y, -q); y.copy(aT); }
    if (roll) { const c = Math.cos(roll), q = Math.sin(roll); aT.copy(y).multiplyScalar(c).addScaledVector(X3, q); X3.multiplyScalar(c).addScaledVector(y, -q); y.copy(aT); }
    const gp = geo.attributes.position, gn = geo.attributes.normal, gg = geo.attributes.g, base = this.pos.length / 3, c = [0, 0, 0];
    for (let k = 0; k < gp.count; k++) {
      const x = gp.getX(k) * s[0], yy = gp.getY(k) * s[1] + dy, zz = gp.getZ(k) * s[2] + dz, nx = gn.getX(k) / s[0], ny = gn.getY(k) / s[1], nz = gn.getZ(k) / s[2], t = gg ? gg.getX(k) : 0;
      aP.copy(p).addScaledVector(X3, x).addScaledVector(y, yy).addScaledVector(z, zz); aN.copy(X3).multiplyScalar(nx).addScaledVector(y, ny).addScaledVector(z, nz).normalize(); if (soft) aN.lerp(y0, soft).normalize(); for (let q = 0; q < 3; q++) c[q] = c0[q] + (c1[q] - c0[q]) * t; this.vert(b, aP, aN, c, fx + (fx1 - fx) * t);
    }
    if (geo.index) for (let k = 0; k < geo.index.count; k++) this.ix.push(base + geo.index.getX(k)); else for (let k = 0; k < gp.count; k++) this.ix.push(base + k);
  }
  mesh(mat) {
    const S = this.S, g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); f('position', this.pos, 3); f('normal', this.nor, 3); f('color', this.col, 3); f('aFx', this.fx, 1); f('skinWeight', this.sw, 4); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.si, 4)); g.setIndex(this.ix);
    const o = new THREE.SkinnedMesh(g, mat); o.position.copy(S.mesh.position); o.quaternion.copy(S.mesh.quaternion); o.scale.copy(S.mesh.scale); S.mesh.parent.add(o); o.bind(S.mesh.skeleton, S.mesh.bindMatrix); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.userData.model = true; o.userData.back = 1; o.userData.art = 1; return o;
  }
}
const aV1 = new THREE.Vector3(), aV2 = new THREE.Vector3(), aX = new THREE.Vector3(), aY = new THREE.Vector3(), aZ = new THREE.Vector3(), aT = new THREE.Vector3(), aP = new THREE.Vector3(), aN = new THREE.Vector3();

/* ---------- Grundformen (y nach außen, z nach hinten; Merkmal g: 0 unten … 1 Spitze) ---------- */
const aFORM = (() => {
  const mk = (pos, ix, g, flat) => { let q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('g', new THREE.Float32BufferAttribute(g, 1)); q.setIndex(ix); if (flat) q = q.toNonIndexed(); q.computeVertexNormals(); return q; };
  /* Schlauch entlang von Punkten [x,y,z] mit Radius rad(t); Spitze läuft zu */
  const tube = (pts, rad, sides = 6, flat = false, n = 0) => {
    const cu = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : new THREE.Vector3(...p))), m = n || Math.max(3, pts.length * 2), pos = [], g = [], ix = [], t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(0, .31, .95), o = new THREE.Vector3();
    for (let j = 0; j <= m; j++) { const f = j / m, r = rad(f); cu.getPoint(f, o); cu.getTangent(f, t); a.crossVectors(b, t); if (a.lengthSq() < 1e-6) a.set(1, 0, 0); a.normalize(); b.crossVectors(t, a).normalize(); for (let i = 0; i < sides; i++) { const w = i / sides * Math.PI * 2, c = Math.cos(w) * r, s = Math.sin(w) * r; pos.push(o.x + a.x * c + b.x * s, o.y + a.y * c + b.y * s, o.z + a.z * c + b.z * s); g.push(f); } }
    for (let j = 0; j < m; j++) for (let i = 0; i < sides; i++) { const p = j * sides + i, q = j * sides + (i + 1) % sides; ix.push(p, q, p + sides, q, q + sides, p + sides); }
    const e = pos.length / 3; cu.getPoint(1, o); pos.push(o.x, o.y, o.z); g.push(1); for (let i = 0; i < sides; i++) ix.push(m * sides + i, m * sides + (i + 1) % sides, e);
    return mk(pos, ix, g, flat);
  };
  const blade = (prof, fold, curve, tip = 1) => { /* Feder, Blatt: Länge 1 nach hinten */
    const pos = [], g = [], ix = [], n = prof.length - 1; prof.forEach((w, j) => { const z = j / n, y = -curve * z * z; pos.push(-w, y + fold * w, z, 0, y, z * tip, w, y + fold * w, z); g.push(z, z, z); });
    for (let j = 0; j < n; j++) { const a = j * 3; ix.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); } return mk(pos, ix, g); };
  const F = { tube, mk };
  F.shard = (() => { const pos = [], g = [], ix = [], S = 6, R = [[0, .13], [.70, .19], [.70, .19]]; for (const [y, r] of R.slice(0, 2)) for (let i = 0; i < S; i++) { const w = i / S * 6.2832, k = 1 + .22 * Math.sin(i * 2.4); pos.push(Math.cos(w) * r * k, y + .05 * Math.sin(i * 1.7) * (y > 0 ? 1 : 0), Math.sin(w) * r * k); g.push(y); } pos.push(.03, 1, .02); g.push(1); for (let i = 0; i < S; i++) { const j = (i + 1) % S; ix.push(i, i + S, j, j, i + S, j + S, i + S, 2 * S, j + S); } return mk(pos, ix, g, true); })();
  F.basalt = (() => { const pos = [], g = [], ix = [], S = 5; for (const [y, r] of [[0, .24], [.5, .2], [.86, .12]]) for (let i = 0; i < S; i++) { const w = i / S * 6.2832; pos.push(Math.cos(w) * r, y + .05 * Math.sin(i * 2.1) * y, Math.sin(w) * r); g.push(y > .8 ? .45 : y > .4 ? .02 : 0); } pos.push(0, 1, .02); g.push(1); for (let j = 0; j < 2; j++) for (let i = 0; i < S; i++) { const a = j * S + i, b = j * S + (i + 1) % S; ix.push(a, a + S, b, b, a + S, b + S); } for (let i = 0; i < S; i++) ix.push(2 * S + i, 3 * S, 2 * S + (i + 1) % S); return mk(pos, ix, g, true); })();
  F.rocks = [0, 1, 2, 3].map(k => { const q = new THREE.IcosahedronGeometry(.5, 1), p = q.attributes.position, g = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = .82 + .34 * hsh(Math.round(x * 97) + Math.round(y * 89) * 3 + Math.round(z * 83) * 7 + k * 51); p.setXYZ(i, x * f, y * f, z * f); g.push(clamp(y + .5, 0, 1)); } q.setAttribute('g', new THREE.Float32BufferAttribute(g, 1)); q.deleteAttribute('uv'); q.computeVertexNormals(); return q; });
  F.feather = blade([.10, .30, .40, .36, .20, .02], .16, .10);
  F.plume = blade([.05, .10, .16, .24, .34, .36, .20, .02], .14, .22);
  F.leaf = blade([.02, .26, .32, .20, .0], .30, .16);
  F.fern = blade([.04, .13, .11, .07, .0], .4, .55);
  F.tuft = (() => { const pos = [], g = [], ix = []; for (const [x, r, l, y] of [[-.20, -.24, .8, .02], [0, 0, 1, .05], [.20, .24, .82, .02]]) { const a = pos.length / 3; pos.push(x - .13, 0, 0, x + .13, 0, 0, x + r * .6 - .10, y + .05, l * .55, x + r * .6 + .10, y + .05, l * .55, x + r, y - .07, l); g.push(0, 0, .55, .55, 1); ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3, a + 2, a + 4, a + 3); } return mk(pos, ix, g); })();
  F.ball = (() => { const q = new THREE.SphereGeometry(.5, 8, 6); q.deleteAttribute('uv'); return q; })();
  F.rivet = (() => { const q = new THREE.SphereGeometry(.5, 6, 3, 0, 6.2832, 0, 1.6); q.deleteAttribute('uv'); return q; })();
  F.cap = (() => { const q = new THREE.SphereGeometry(.5, 9, 4, 0, 6.2832, 0, 1.75); q.deleteAttribute('uv'); return q; })();
  F.box = (() => { const q = new THREE.BoxGeometry(1, 1, 1); q.deleteAttribute('uv'); return q; })();
  F.horn = tube([[0, -.1, 0], [0, .35, .08], [0, .7, .28], [0, .95, .62]], t => .15 * (1 - t) + .004, 7);
  F.ram = tube(Array.from({ length: 12 }, (_, i) => { const a = i / 11 * 5.4, r = .5 - .22 * i / 11; return [.06 * i, Math.cos(a) * r - .5 + .55, .1 + Math.sin(a) * r]; }), t => .19 * (1 - t * .86), 8, false, 22);
  F.vert = (() => { const a = new THREE.SphereGeometry(.5, 8, 6).toNonIndexed(), p = [...a.attributes.position.array].map((v, i) => i % 3 === 2 ? v * .82 : v), c = [0, 1, -1].map(s => { const k = tube(s ? [[s * .3, .1, 0], [s * .72, .16, .12], [s * .95, .02, .3]] : [[0, .3, 0], [0, .75, .12], [0, 1.12, .4]], t => .17 * (1 - t * .8), 5, false, 4).toNonIndexed(); return [...k.attributes.position.array]; }); const all = p.concat(...c), q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(all, 3)); q.setAttribute('g', new THREE.Float32BufferAttribute(all.filter((_, i) => i % 3 === 1).map(y => clamp(y * .8, 0, 1)), 1)); q.computeVertexNormals(); return q; })();
  F.gear = (n, r = .5, th = .14) => { const s = new THREE.Shape(), T = Math.PI * 2 / n; for (let i = 0; i < n; i++) { const a = i * T; for (const [f, q] of [[0, .82], [.22, .82], [.32, 1], [.68, 1], [.78, .82]]) { const x = Math.cos(a + f * T) * r * q, y = Math.sin(a + f * T) * r * q; i || f ? s.lineTo(x, y) : s.moveTo(x, y); } } s.closePath();
    for (let k = 0; k < 5; k++) { const h = new THREE.Path(), a0 = k / 5 * 6.2832 + .16, a1 = (k + 1) / 5 * 6.2832 - .16; for (let j = 0; j <= 4; j++) { const a = a0 + (a1 - a0) * j / 4, x = Math.cos(a) * r * .66, y = Math.sin(a) * r * .66; j ? h.lineTo(x, y) : h.moveTo(x, y); } for (let j = 4; j >= 0; j--) { const a = a0 + (a1 - a0) * j / 4; h.lineTo(Math.cos(a) * r * .27, Math.sin(a) * r * .27); } h.closePath(); s.holes.push(h); }
    const q = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 1 }); q.rotateX(-Math.PI / 2); q.deleteAttribute('uv'); return q; };
  F.pipe = (() => { const q = tube([[0, -.2, 0], [0, .35, .02], [0, .7, .16], [0, .92, .45], [0, 1.0, .8]], t => t > .86 ? .20 : t > .8 ? .15 : .12, 9, false, 14); return q; })();
  return F;
})();
const lin3 = h => { const c = new THREE.Color(h).convertSRGBToLinear(); return [c.r, c.g, c.b]; };
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const aZERO = new THREE.Vector3(), aUP = new THREE.Vector3(0, 1, 0), aBK = new THREE.Vector3(0, 0, 1);

/* ---------- Bauanleitungen ----------
   build(B, S, o): B Bausatz, S vermessene Haut, o.back: Platz auf dem Rücken ist frei (kein gekaufter Rückenschmuck) */
const isB = (S, i) => S.reg[i] === KT.body, isW = (S, i) => S.reg[i] === KT.wing;
/* Hörner des Modells: höchster Punkt jeder Kopfseite */
const hornsAt = (B, S) => (S.key.horns || []).map(h => { const p = new THREE.Vector3(h[0], h[1], h[2]); return { i: B.near(p, i => S.reg[i] === KT.head), p, sd: Math.sign(h[0]) }; });
/* Schwanzspitze: Punkt, Richtung und Bindung */
const tailTip = S => { const L = S.lines.back, a = L[L.length - 1]; return a; };
/* freie Kante der Flughaut: dahinter liegt in Laufrichtung keine Haut mehr */
const wingEdge = (B, S) => { const W = S.W, F = S.F, w = []; for (let i = 0; i < S.n; i++) if (isW(S, i)) w.push(i); const out = [];
  for (const i of w) { let ok = true; for (const j of w) { const dx = W[j * 3] - W[i * 3], dy = W[j * 3 + 1] - W[i * 3 + 1], dz = W[j * 3 + 2] - W[i * 3 + 2], a = dx * F[i * 3] + dy * F[i * 3 + 1] + dz * F[i * 3 + 2]; if (a < .3 * S.u || a > 3 * S.u) continue; if (dx * dx + dy * dy + dz * dz - a * a < (.32 * S.u) ** 2) { ok = false; break; } } if (ok) out.push(i); } return new Set(out); };
/* gleichmäßige Rohre über den Fingerknochen der Flügel */
const wingBones = (B, S, fn) => { S.bones.forEach((b, i) => { const c = b.children.filter(q => S.idx.has(q)).map(q => S.idx.get(q)); if (!S.key.wingRoots.some(n => { let q = b; while (q) { if (q.name === n) return true; q = q.parent; } return false; })) return; for (const k of c) fn(i, k); }); };
const bonePos = (S, i) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(S.mats[i]).multiply(new THREE.Matrix4().multiplyMatrices(S.mesh.bindMatrix.clone().invert(), new THREE.Matrix4().copy(S.mesh.skeleton.boneInverses[i]).invert())));
/* Fächerflosse: Strahlen mit Haut dazwischen; pts Spitzen, o Ansatz */
const finFan = (B, a, o, tips, c0, c1, fx = 0, thick = .05) => {
  if (a.skip) return;
  const b = B.bind(a), n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let k = 0; k < tips.length - 1; k++) { const A = tips[k], C = tips[k + 1], M = A.clone().add(C).multiplyScalar(.5).lerp(o, .16); n.crossVectors(e1.copy(A).sub(o), e2.copy(C).sub(o)).normalize(); const q = [B.vert(b, o, n, c0, 0), B.vert(b, A, n, c1, fx), B.vert(b, M, n, c1, fx * .6), B.vert(b, C, n, c1, fx)]; B.ix.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
  for (const t of tips) { const L = t.distanceTo(o), g = aFORM.tube([[0, 0, 0], [0, .5, 0], [0, 1.03, 0]], f => (1 - f * .8), 4, false, 3); B.put(a, g, { p: o, up: t.clone().sub(o), fw: aBK, s: [thick * L * .3, L, thick * L * .3], c0: mul3(c0, .7), c1: mul3(c1, 1.2) }); }
};
const ARTEN = {
  kristall: { n: 1, env: .85, mat: { roughness: .06, metalness: .12, envMapIntensity: 1.0 },
    build(B, S, o) {
      const u = S.u, A = lin3(0x0a3474), Z = lin3(0x8fdcff), H = lin3(0x2a94dc), sh = (a, p, up, fw, h, t, r, w = 1) => B.put(a, aFORM.shard, { p, up, fw, s: [h * w, h, h * w], tilt: t, roll: r, spin: hsh(h * 91 + p.x) * 6, dy: -h * .08, c0: A, c1: mix3(H, Z, hsh(p.z * 7 + h)), fx: .02, fx1: .22 });
      for (const nm of ['neck', 'back']) { if (nm === 'back' && !o.back) continue; const L = S.lines[nm]; L.forEach((k, i) => { const f = nm === 'back' ? (1 - .66 * k.f) : .55 + .5 * k.f, h = (i % 2 ? 1.35 : 2.1) * u * f; sh(k, k.p, k.n, k.t, h, .42, 0, 1.15); for (const d of [1, -1]) sh(k, k.p.clone().addScaledVector(k.x, d * Math.min(k.w * .55, .5 * u)), k.n, k.t, h * (.45 + .25 * hsh(i * 3 + d)), .3, -d * .62, 1.2); }); }
      for (const i of B.pick(1.5 * u, i => (isB(S, i) || S.reg[i] === KT.leg && S.W[i * 3 + 1] > 1.2 * u) && S.N[i * 3 + 1] > .05 && Math.abs(S.N[i * 3]) > .25 && B.free(i, 1.9), 3)) { const q = B.at(i); for (let k = 0; k < 3; k++) sh(i, q.p.clone().addScaledVector(q.f, (k - 1) * .28 * u), q.n, q.f, (.55 + .75 * hsh(i + k * 9)) * u, .35 + k * .12, (k - 1) * .4, 1.25); }
      for (const i of B.pick(1.1 * u, i => S.reg[i] === KT.leg && S.F[i * 3 + 1] < -.3 && S.N[i * 3 + 2] > .6 && S.W[i * 3 + 1] < 1.6 * u, 5)) { const q = B.at(i); sh(i, q.p, q.n, aUP, .8 * u, -.5, 0); }
      { const k = tailTip(S); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = i ? .55 + .25 * hsh(i) : 0; const up = k.t.clone().addScaledVector(k.x, Math.cos(a) * r * 1.5).addScaledVector(k.n, Math.sin(a) * r * 1.5); sh(k, k.o, up, k.x, (i ? 1.1 + .7 * hsh(i * 7) : 2.3) * u, 0, 0, 1.2); } }
      for (const h of hornsAt(B, S)) { const v = new THREE.Vector3(h.sd * .35, .8, .75); sh(h.i, h.p, v, aBK, 2.1 * u, 0, 0, 1.1); for (let k = 0; k < 3; k++) sh(h.i, h.p.clone().add(new THREE.Vector3(h.sd * .25 * k * u, -.35 * k * u, -.1 * u)), new THREE.Vector3(h.sd * (.6 + k * .5), .7 - k * .3, .8), aBK, (1.2 - k * .2) * u, 0, 0, 1.2); }
      for (const i of B.pick(1.25 * u, i => isW(S, i) && S.rib(i) > .7 && S.N[i * 3 + 1] > .1, 8)) { const q = B.at(i); sh(i, q.p, q.n, q.f, (.45 + .5 * hsh(i)) * u, .4, 0, 1.3); }
    } },
  fels: { n: 2, env: .35, mat: { roughness: .95, metalness: 0, envMapIntensity: .35 },
    build(B, S, o) {
      const u = S.u, C = [0x6d675c, 0x8a8272, 0x575248, 0x7a6d57].map(lin3), MO = lin3(0x55732a), rk = (a, p, up, fw, s, k, m = .8) => B.put(a, aFORM.rocks[k & 3], { p, up, fw, s, spin: hsh(k * 3 + p.x) * 6, c0: C[(k * 7 + 1) & 3], c1: mix3(C[(k * 5) & 3], MO, up.y > .25 ? m : 0) });
      let n = 0;
      for (const nm of ['neck', 'back']) { if (nm === 'back' && !o.back) continue; S.lines[nm].forEach((k, i) => { const f = nm === 'back' ? 1 - .5 * k.f : .62 + .3 * k.f, h = [1.7, .8, 1.25, .95, 1.5][i % 5] * u * f; rk(k, k.p.clone().addScaledVector(k.n, h * .12), k.n, k.t, [h * .95, h * 1.25, h * .9], n++); for (const d of [1, -1]) rk(k, k.p.clone().addScaledVector(k.x, d * Math.max(.3 * u, k.w * .62)).addScaledVector(k.n, -h * .16), k.n, k.t, [h * .7, h * .62, h * .8], n++); }); }
      for (const i of B.pick(i => (1.05 + .5 * hsh(i)) * u, i => (isB(S, i) || S.reg[i] === KT.leg && S.W[i * 3 + 1] > .9 * u || S.reg[i] === KT.neck) && B.free(i, 1.9) && S.N[i * 3 + 1] > -.35, 2)) { const q = B.at(i), h = (.6 + 1.0 * hsh(i * 3) ** 2) * u * (S.reg[i] === KT.leg ? .72 : 1); rk(i, q.p, q.n, q.f, [h * 1.15, h * .62, h * 1.2], n++, .9); }
      for (const i of B.pick(.85 * u, i => S.reg[i] === KT.leg && S.W[i * 3 + 1] < .6 * u, 6)) { const q = B.at(i), h = (.45 + .3 * hsh(i)) * u; rk(i, q.p, q.n, q.f, [h, h * .7, h], n++, .3); }
      { const k = tailTip(S); [[0, 0, .5, 2.0], [.8, .1, .1, 1.35], [-.75, .15, .2, 1.4], [.1, .85, .1, 1.3], [0, -.6, .3, 1.2], [.35, .4, 1.2, 1.1]].forEach(([x, y, z, s], j) => rk(k, k.o.clone().addScaledVector(k.x, x * u).addScaledVector(k.n, y * u).addScaledVector(k.t, z * u), aUP, k.t, [s * u, s * u * .9, s * u], n++, .6 + .3 * (j & 1))); }
      for (const h of hornsAt(B, S)) for (let k = 0; k < 5; k++) { const s = (1.25 - k * .2) * u; rk(h.i, h.p.clone().add(new THREE.Vector3(h.sd * k * .2 * u, (.05 + k * .36) * u, k * .3 * u)), new THREE.Vector3(h.sd * .3, 1, .6), aBK, [s * .72, s, s * .72], n++, k ? .15 : .5); }
      /* Farn und Gras in den Fugen */
      const G0 = lin3(0x2f5518), G1 = lin3(0x9cc23f); for (const i of B.pick(1.15 * u, i => (isB(S, i) || S.reg[i] === KT.neck || S.reg[i] === KT.tail) && S.N[i * 3 + 1] > .45 && B.free(i, 1.7), 11)) { const q = B.at(i); for (let k = 0; k < 6; k++) B.put(i, aFORM.fern, { p: q.p, up: aUP, fw: aBK, s: [1.1 * u, 1.1 * u, (.7 + .5 * hsh(i + k)) * u], spin: k * 1.05 + hsh(i), tilt: -.95, dy: .1 * u, c0: G0, c1: G1 }); }
    } },
  wald: { n: 6, env: .3, mat: { roughness: .85, metalness: 0, envMapIntensity: .35 },
    build(B, S, o) {
      const u = S.u, BK = lin3(0x3d2716), BK1 = lin3(0x7a5836), GR = [0x1f5216, 0x356f1c, 0x4f8a22, 0x27602c].map(lin3), TIP = [0x7fae30, 0x9dbb3a, 0xc98a24].map(lin3), lf = (a, p, up, fw, l, sp, ti, k, w = 1) => B.put(a, aFORM.leaf, { p, up, fw, s: [l * w, l, l], spin: sp, tilt: ti, c0: GR[k & 3], c1: mix3(GR[(k + 1) & 3], TIP[k % 3], .55) });
      const edge = wingEdge(B, S);
      for (const i of B.pick(.62 * u, i => isW(S, i), 4)) { const q = B.at(i); lf(i, q.p, q.n, q.f, (1.0 + .5 * hsh(i)) * u, (hsh(i * 3) - .5) * .9, -.16, i, 1.05); }
      for (const i of B.pick(.45 * u, i => edge.has(i), 9)) { const q = B.at(i); lf(i, q.p, q.n, q.f, (1.4 + .9 * hsh(i)) * u, (hsh(i * 5) - .5) * .7, .1, i + 1, .95); }
      /* Geweih aus Ästen */
      for (const h of hornsAt(B, S)) { const d = h.sd, P = (x, y, z) => h.p.clone().add(new THREE.Vector3(d * x * u, y * u, z * u)), arm = (pts, r) => { B.put(h.i, aFORM.tube(pts, t => r * u * (1 - t * .75), 6, false, pts.length * 2), { p: new THREE.Vector3(), up: aUP, fw: aBK, c0: BK, c1: BK1 }); const e = pts[pts.length - 1], m = pts[pts.length - 2]; for (let k = 0; k < 7; k++) lf(h.i, m.clone().lerp(e, .3 + k * .12), new THREE.Vector3(Math.cos(k * 2.4), .8, Math.sin(k * 2.4)), aBK, .85 * u, k * 2.4, -.3, k + 1); };
        arm([P(0, -.15, 0), P(.35, .9, .5), P(.9, 1.7, .7), P(1.1, 2.7, .5)], .19); arm([P(.35, .9, .5), P(.4, 1.6, 1.2), P(.3, 2.2, 1.9)], .12); arm([P(.75, 1.5, .65), P(1.5, 1.8, .9), P(2.1, 2.3, 1.1)], .1); }
      const L = [...S.lines.neck, ...(o.back ? S.lines.back : [])]; L.forEach((k, i) => { const f = 1 - .5 * (i / L.length), h = 1.35 * u * f; for (let j = 0; j < 9; j++) { const a = j * 2.4; lf(k, k.p.clone().addScaledVector(k.x, Math.cos(a) * .3 * u * f), k.n, k.t, h * (.75 + .5 * hsh(i * 9 + j)), a, -.75 + .1 * (j % 3), i + j); } });
      /* Blumen und Pilze */
      const FL = [0xffffff, 0xff8fc0, 0xffd84a, 0xb18cff].map(lin3); let c = 0;
      for (const i of B.pick(1.25 * u, i => (isB(S, i) || S.reg[i] === KT.neck || S.reg[i] === KT.tail || S.reg[i] === KT.leg && S.W[i * 3 + 1] > 1.6 * u) && S.N[i * 3 + 1] > .1 && B.free(i, 1.75), 12)) { const q = B.at(i), up = q.n.clone().add(aUP).normalize(); c++;
        if (c % 3 === 0) { const s = (.5 + .35 * hsh(i)) * u; B.put(i, aFORM.tube([[0, -.1, 0], [0, .5, .04], [0, 1, 0]], () => .13, 6, false, 3), { p: q.p, up, fw: aBK, s: [s, s, s], c0: lin3(0xe9dcc0) }); B.put(i, aFORM.cap, { p: q.p.clone().addScaledVector(up, s * .92), up, fw: aBK, s: [s * 1.25, s * .9, s * 1.25], c0: lin3(0xc22a1c), c1: lin3(0xc22a1c) }); for (let k = 0; k < 5; k++) { const a = k * 1.26; B.put(i, aFORM.rivet, { p: q.p.clone().addScaledVector(up, s * (.92 + .32)).add(new THREE.Vector3(Math.cos(a) * s * .36, -.05 * s, Math.sin(a) * s * .36)), up, fw: aBK, s: [s * .22, s * .18, s * .22], c0: [1, 1, .95] }); } }
        else { const col = FL[c & 3], s = (.42 + .2 * hsh(i)) * u; for (let k = 0; k < 5; k++) lf(i, q.p, up, aBK, .7 * u, k * 1.26 + 1, -.12, k + c); for (let k = 0; k < 6; k++) B.put(i, aFORM.leaf, { p: q.p.clone().addScaledVector(up, .16 * u), up, fw: aBK, s: [s * 1.3, s, s], spin: k * 1.047, tilt: -.45, c0: mul3(col, .8), c1: col }); B.put(i, aFORM.ball, { p: q.p.clone().addScaledVector(up, .24 * u), up, fw: aBK, s: [s * .5, s * .4, s * .5], c0: lin3(0xf2b01e) }); } }
      { const k = tailTip(S); for (let j = 0; j < 16; j++) { const a = j * 2.4, r = .35 + .5 * (j / 16), dir = k.t.clone().addScaledVector(k.x, Math.cos(a) * r).addScaledVector(k.n, Math.sin(a) * r).normalize(); B.put(k, aFORM.leaf, { p: k.o, up: k.n.clone().addScaledVector(k.x, .3 * Math.cos(a)), fw: dir, s: [1.9 * u, 1.7 * u, (1.7 + .6 * hsh(j)) * u], tilt: 0, c0: GR[j & 3], c1: mix3(GR[(j + 1) & 3], TIP[j % 3], .5) }); } }
      for (const i of B.pick(.3 * u, i => S.reg[i] === KT.jaw && S.N[i * 3 + 1] < -.45, 3)) { const q = B.at(i); B.put(i, aFORM.fern, { p: q.p, up: aBK, fw: new THREE.Vector3(0, -1, .2), s: [1.2 * u, u, (.8 + .7 * hsh(i)) * u], c0: GR[0], c1: GR[2] }); }
    } },
  meer: { n: 8, env: 1.0, mat: { roughness: .3, metalness: .1, envMapIntensity: .9, side: 2 },
    build(B, S, o) {
      const u = S.u, A = lin3(0x0c3f6e), M = lin3(0x1f9fb8), Z = lin3(0xe0508f), bow = t => mix3(M, Z, smooth01((t - .3) / .7));
      /* Segel über Hals, Rücken und Schwanz */
      const sail = (L, hf) => { const n = L.length, sub = 4, row = []; for (let q = 0; q <= (n - 1) * sub; q++) { const f = q / ((n - 1) * sub), k0 = L[Math.min(n - 1, Math.floor(q / sub))], k1 = L[Math.min(n - 1, Math.floor(q / sub) + 1)], w = q % sub / sub, p = k0.p.clone().lerp(k1.p, w), nn = k0.n.clone().lerp(k1.n, w).normalize(), t = k0.t.clone().lerp(k1.t, w), sc = 1 - .22 * Math.sin(w * Math.PI), h = hf(f) * sc, a = w < .5 ? k0 : k1, b = B.bind(a), x = k0.x; const top = p.clone().addScaledVector(nn, h).addScaledVector(t, h * .55), r = []; for (const [g, sd] of [[-.06, 0], [.5, 0], [1, 0]]) r.push(B.vert(b, p.clone().lerp(top, g), x, g < 0 ? A : g < .9 ? M : bow(1), g > .9 ? .5 : .06)); row.push(r);
          if (w === 0) B.put(k0, aFORM.tube([[0, 0, 0], [0, .5, .26], [0, 1.06, .58]], e => .055 * (1 - e * .7), 5, false, 5), { p, up: nn, fw: t, s: [h, h, h], c0: mul3(A, .8), c1: mul3(Z, 1.3), fx1: .5 }); }
        for (let q = 0; q < row.length - 1; q++) for (let g = 0; g < 2; g++) B.ix.push(row[q][g], row[q + 1][g], row[q][g + 1], row[q][g + 1], row[q + 1][g], row[q + 1][g + 1]); };
      sail(S.lines.neck, f => (1.2 + .5 * Math.sin(f * 3)) * u); if (o.back) sail(S.lines.back, f => (2.3 * Math.pow(Math.sin(Math.min(1, f * 1.25 + .16) * Math.PI), .7) + .35) * u);
      /* Schwanzflosse */
      { const k = tailTip(S), T = [], n = 9; for (const sd of [1, -1]) { const t = []; for (let i = 0; i < n; i++) { const a = i / (n - 1), w = .06 + a * 1.25, r = (1.7 + 1.9 * Math.pow(a, 1.6)) * u; t.push(k.o.clone().addScaledVector(k.t, Math.cos(w) * r).addScaledVector(k.x, sd * Math.sin(w) * r).addScaledVector(k.n, .25 * a * u)); } finFan(B, k, k.o.clone().addScaledVector(k.t, -.5 * u), t, A, bow(1), .4); } }
      /* Kiemenfächer am Kopf, Bartfäden */
      for (const h of hornsAt(B, S)) { const d = h.sd, c = h.p.clone().add(new THREE.Vector3(d * .12 * u, -.75 * u, .1 * u)), i = B.near(c, i => S.reg[i] === KT.head), t = []; for (let k = 0; k < 8; k++) { const a = 1.5 - k * .42, r = (1.75 + .55 * Math.sin(k / 7 * Math.PI)) * u; t.push(c.clone().add(new THREE.Vector3(d * r * .72, Math.sin(a) * r, Math.cos(a) * r * .55 + r * .42))); } finFan(B, i, c, t, A, bow(1), .5);
        const j = B.near(new THREE.Vector3(d * .5 * u, S.key.mouthY || 5.6, -99), i => S.reg[i] === KT.jaw || S.reg[i] === KT.head), q = B.at(j); B.put(j, aFORM.tube([[0, 0, 0], [d * .5, -.3, .5], [d * .8, -.9, 1.3], [d * .7, -1.2, 2.2]], e => .07 * (1 - e * .75), 5, false, 8), { p: q.p, up: aUP, fw: aBK, s: [u, u, u], c0: A, c1: Z, fx1: .8 }); }
      for (const i of B.pick(1.5 * u, i => S.reg[i] === KT.leg && S.N[i * 3 + 2] > .75 && S.W[i * 3 + 1] > -.4 * u && S.W[i * 3 + 1] < 2.2 * u, 7)) { const q = B.at(i), t = [], x = Math.sign(q.p.x); for (let k = 0; k < 5; k++) { const a = .9 - k * .4; t.push(q.p.clone().add(new THREE.Vector3(x * .45 * u, Math.sin(a) * 1.25 * u, Math.cos(a) * 1.35 * u))); } finFan(B, i, q.p.clone().addScaledVector(q.n, -.12 * u), t, A, bow(.8), .25); }
    } },
  klotz: { n: 9, env: .4, mat: { roughness: .75, metalness: 0, envMapIntensity: .45 },
    build(B, S) {
      /* Würfel im Raster, Farbe aus der Haut des Modells */
      const q = (S.key.len > 18 ? .44 : .40) * S.u, g = S.mesh.geometry, ix = g.index, uv = g.attributes.uv, img = S.mesh.material.map.image, c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 256, 256); const px = x.getImageData(0, 0, 256, 256).data, W = S.W, vox = new Map(), flip = S.mesh.material.map.flipY;
      for (let t = 0; t < ix.count; t += 3) { const a = ix.getX(t), b = ix.getX(t + 1), d = ix.getX(t + 2), e = Math.max(Math.hypot(W[a * 3] - W[b * 3], W[a * 3 + 1] - W[b * 3 + 1], W[a * 3 + 2] - W[b * 3 + 2]), Math.hypot(W[a * 3] - W[d * 3], W[a * 3 + 1] - W[d * 3 + 1], W[a * 3 + 2] - W[d * 3 + 2])), n = Math.max(1, Math.ceil(e / (q * .55)));
        for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v, k = u > v && u > w ? a : v > w ? b : d, P = [0, 1, 2].map(z => Math.floor((W[a * 3 + z] * u + W[b * 3 + z] * v + W[d * 3 + z] * w) / q + (z ? 0 : .5))), key = P.join(), U = uv.getX(a) * u + uv.getX(b) * v + uv.getX(d) * w, Vv = uv.getY(a) * u + uv.getY(b) * v + uv.getY(d) * w, o = ((Math.floor((flip ? 1 - Vv : Vv) * 256) & 255) * 256 + (Math.floor(U * 256) & 255)) * 4; let z = vox.get(key); if (!z) vox.set(key, z = { P, k, n: 0, c: [0, 0, 0] }); z.n++; for (let y = 0; y < 3; y++) z.c[y] += (px[o + y] / 255) ** 2.2; } }
      /* Augen: ein dunkler und ein heller Würfel */
      for (const e of S.eyes) { let b = null, bd = 1e9, d = Math.sign(e[0]); for (const z of vox.values()) { const w = Math.hypot(z.P[0] * q - e[0], (z.P[1] + .5) * q - e[1], (z.P[2] + .5) * q - e[2]); if (w < bd) { bd = w; b = z; } } const [X0, Y0, Z0] = b.P, set = (i, j, k, c) => { const P = [X0 + i, Y0 + j, Z0 + k], key = P.join(), z = vox.get(key) || { P, k: b.k }; z.n = 1; z.c = c; z.raw = 1; vox.set(key, z); }; set(d, 0, 0, [.01, .01, .015]); set(d, 1, 0, [.01, .01, .015]); set(d, 0, 1, [.9, .9, .9]); set(d, 1, 1, [.9, .9, .9]); }
      const N6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], p = new THREE.Vector3(), n = new THREE.Vector3();
      for (const z of vox.values()) { const [X0, Y0, Z0] = z.P, b = B.bind(z.k), l = .92 + .16 * hsh(X0 * 3 + Y0 * 57 + Z0 * 131), m = z.c.map(v => v / z.n), gr = m[0] * .3 + m[1] * .59 + m[2] * .11, col = z.raw ? m : m.map(v => clamp((gr + (v - gr) * 1.45) * 1.12, 0, 1) * l);
        for (const [i, j, k] of N6) { const o = vox.get((X0 + i) + ',' + (Y0 + j) + ',' + (Z0 + k)); if (o && S.dom[o.k] === S.dom[z.k]) continue; n.set(i, j, k); const e1 = i ? [0, 1, 0] : [1, 0, 0], e2 = k ? [0, 1, 0] : [0, 0, 1], r = []; for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.set(X0 + i * .5 + (e1[0] * s + e2[0] * t) * .5, Y0 + .5 + j * .5 + (e1[1] * s + e2[1] * t) * .5, Z0 + .5 + k * .5 + (e1[2] * s + e2[2] * t) * .5).multiplyScalar(q); r.push(B.vert(b, p, n, col)); } const cr = (e1[1] * e2[2] - e1[2] * e2[1]) * i + (e1[2] * e2[0] - e1[0] * e2[2]) * j + (e1[0] * e2[1] - e1[1] * e2[0]) * k; cr > 0 ? B.ix.push(r[0], r[1], r[2], r[0], r[2], r[3]) : B.ix.push(r[0], r[2], r[1], r[0], r[3], r[2]); } }
    } },
  feder: { n: 5, env: .4, mat: { roughness: .62, metalness: .05, envMapIntensity: .5, side: 2 },
    build(B, S, o) {
      const u = S.u, T0 = lin3(0x0a5f6b), T1 = lin3(0x19b3a6), G0 = lin3(0xd98a1c), G1 = lin3(0xffd56a), R0 = lin3(0x1b3f9c), R1 = lin3(0xd8306a), R2 = lin3(0xff9a3c);
      const fe = (a, p, up, fw, l, w, ti, sp, c0, c1, g = aFORM.feather, soft) => B.put(a, g, { p, up, fw, s: [w, l, l], tilt: ti, spin: sp, c0, c1, soft });
      for (const i of B.pick(i => S.reg[i] === KT.leg ? .5 * u : .56 * u, i => (isB(S, i) || S.reg[i] === KT.neck || S.reg[i] === KT.tail || S.reg[i] === KT.leg && S.W[i * 3 + 1] > .5 * u) && B.free(i, 1.35), 2)) { const q = B.at(i), be = q.n.y < -.25 || S.reg[i] === KT.neck && q.n.z < -.35, k = hsh(i), l = (S.reg[i] === KT.leg ? .8 : 1.05 + .3 * k) * u; fe(i, q.p, q.n, q.f, l, l * .95, -.2, (k - .5) * .5, be ? G0 : mix3(T0, R0, k * .5), be ? G1 : mix3(T1, R0, k * .35)); }
      const edge = wingEdge(B, S);
      for (const i of B.pick(.66 * u, i => isW(S, i), 4)) { const q = B.at(i), t = clamp(S.arc[i] / (7 * u), 0, 1), k = hsh(i), l = (1.25 + .5 * t) * u; fe(i, q.p, q.n, q.f, l, l * .85, -.13, (k - .5) * .3, mix3(T0, R0, t), t < .55 ? mix3(T1, R1, t * 1.5) : mix3(R1, R2, (t - .55) * 2)); }
      for (const i of B.pick(.4 * u, i => edge.has(i), 9)) { const q = B.at(i), k = hsh(i), l = (2.5 + 1.1 * k) * u; fe(i, q.p.clone().addScaledVector(q.f, -.4 * u), q.n, q.f.clone().addScaledVector(aBK, .35), l, l * .42, .02, (k - .5) * .16, mix3(R0, R1, .3 + k * .3), k > .5 ? R2 : R1); }
      /* Haube, Mähne, Schwanzfächer */
      { const hs = hornsAt(B, S); if (hs.length > 1) { const p = hs[0].p.clone().add(hs[1].p).multiplyScalar(.5), i = B.near(p, i => S.reg[i] === KT.head); for (let k = 0; k < 9; k++) { const a = (k / 8 - .5) * 1.7; fe(i, p.clone().add(new THREE.Vector3(Math.sin(a) * .4 * u, -.25 * u, 0)), new THREE.Vector3(Math.sin(a) * .5, .5, -.8), new THREE.Vector3(Math.sin(a) * .8, 1.05 - Math.abs(a) * .35, .85), (2.5 - Math.abs(a) * .8) * u, 1.7 * u, 0, 0, T0, k % 2 ? R2 : R1, aFORM.plume); } } }
      const L = [...S.lines.neck, ...(o.back ? S.lines.back : [])]; L.forEach((k, i) => { for (const d of [-1, 0, 1]) fe(k, k.p.clone().addScaledVector(k.x, d * .16 * u), k.n.clone().addScaledVector(k.x, d * .5), k.t, (1.9 - .6 * i / L.length) * u, 1.2 * u, -.62 + Math.abs(d) * .2, 0, R0, d ? R1 : R2, aFORM.plume); });
      { const k = tailTip(S); for (let j = 0; j < 13; j++) { const a = (j / 12 - .5) * 2.1, l = (4.4 - Math.abs(a) * 1.1) * u; fe(k, k.o.clone().addScaledVector(k.t, -.4 * u), k.n, k.t.clone().multiplyScalar(Math.cos(a)).addScaledVector(k.x, Math.sin(a)).addScaledVector(k.n, .16), l, l * .55, 0, 0, T0, j % 2 ? R2 : R1, aFORM.plume); } }
    } },
  fell: { n: 10, env: .3, mat: { roughness: .95, metalness: 0, envMapIntensity: .4, side: 2 },
    build(B, S, o) {
      const u = S.u, W0 = lin3(0x7d90aa), W1 = lin3(0xf1f6fc), D0 = lin3(0x475a78), D1 = lin3(0xa3b6cd), H0 = lin3(0x5a3d26), H1 = lin3(0xc9a878), tu = (a, p, up, fw, l, w, ti, sp, c0, c1) => B.put(a, aFORM.tuft, { p, up, fw, s: [w, l, l], tilt: ti, spin: sp, c0, c1, soft: .75 });
      const edge = wingEdge(B, S);
      for (const i of B.pick(i => (S.reg[i] === KT.head ? .34 : .44) * u, i => !isW(S, i) && S.reg[i] !== KT.jaw && B.free(i, 1.35) && (S.reg[i] !== KT.head || S.N[i * 3 + 2] > .1 && S.N[i * 3 + 1] > -.5) && (S.reg[i] !== KT.leg || S.W[i * 3 + 1] > -.75 * u), 2)) { const q = B.at(i), k = hsh(i), R = S.reg[i], l = (R === KT.neck ? 1.35 : R === KT.head ? .6 : R === KT.leg ? (q.p.y < .4 * u ? 1.05 : .75) : R === KT.tail ? 1.05 : .95) * u * (.85 + .4 * k), top = clamp(q.n.y * .5 + .5, 0, 1); tu(i, q.p, q.n, q.f.clone().addScaledVector(aUP, R === KT.tail ? 0 : -.35), l, l * .95, -.28 - .14 * k, (k - .5) * .7, mix3(W0, D0, top * .4), mix3(W1, D1, top * .35 * k)); }
      for (const i of B.pick(.5 * u, i => isW(S, i) && (S.rib(i) > .55 || edge.has(i)), 4)) { const q = B.at(i), k = hsh(i); tu(i, q.p, q.n, q.f, (1.0 + .5 * k) * u, 1.0 * u, -.2, (k - .5) * .5, W0, W1); }
      const L = [...S.lines.neck, ...(o.back ? S.lines.back : [])]; L.forEach((k, i) => { const f = i < S.lines.neck.length ? 1.25 : 1 - .3 * k.f; for (let j = -2; j <= 2; j++) tu(k, k.p.clone().addScaledVector(k.x, j * .22 * u), k.n.clone().addScaledVector(k.x, j * .35), k.t, 1.7 * u * f, 1.3 * u, -.75 + Math.abs(j) * .14, 0, D0, W1); });
      { const k = tailTip(S); for (let j = 0; j < 34; j++) { const a = j * 2.4, r = Math.sqrt(j / 34) * 1.1, d = k.t.clone().addScaledVector(k.x, Math.cos(a) * r).addScaledVector(k.n, Math.sin(a) * r).normalize(); tu(k, k.o.clone().addScaledVector(k.t, -.5 * u * r), k.n.clone().multiplyScalar(Math.sin(a) || 1).addScaledVector(k.x, Math.cos(a)), d, 1.9 * u, 1.3 * u, 0, 0, W0, j % 4 ? W1 : D1); } }
      for (const h of hornsAt(B, S)) B.put(h.i, aFORM.ram, { p: h.p.clone().add(new THREE.Vector3(h.sd * .05 * u, -.15 * u, .05 * u)), up: aUP, fw: aBK, s: [h.sd * 1.7 * u, 1.7 * u, 1.7 * u], c0: H0, c1: H1 });
    } },
  uhr: { n: 4, env: 1.3, mat: { roughness: .32, metalness: .92, envMapIntensity: 1.35 },
    build(B, S, o, X) {
      const u = S.u, BR = lin3(0xd9a441), CO = lin3(0xb8622e), IR = lin3(0x8b929b), DK = lin3(0x2c2f35), P0 = new THREE.Vector3();
      for (const i of B.pick(.72 * u, i => (isB(S, i) || S.reg[i] === KT.neck || S.reg[i] === KT.leg && S.W[i * 3 + 1] > .4 * u || S.reg[i] === KT.tail) && B.free(i, 1.5), 2)) { const q = B.at(i), s = .17 * u; B.put(i, aFORM.rivet, { p: q.p, up: q.n, fw: q.f, s: [s, s * .9, s], c0: BR }); }
      /* Gestänge der Flügel */
      wingBones(B, S, (i, k) => { const a = bonePos(S, i), b = bonePos(S, k), L = a.distanceTo(b); if (L < .1) return; B.put({ b: i }, aFORM.tube([[0, 0, 0], [0, .5, 0], [0, 1, 0]], t => t > .4 && t < .62 ? 1.5 : 1, 7, false, 10), { p: a, up: b.clone().sub(a), fw: aBK, s: [.13 * u, L, .13 * u], c0: BR, c1: CO }); B.put({ b: i }, aFORM.ball, { p: a, up: aUP, fw: aBK, s: [.46 * u, .46 * u, .46 * u], c0: IR }); });
      if (o.back) S.lines.back.forEach((k, i) => { const w = Math.max(.35 * u, Math.min(k.w * .85, k.st * 1.15)); B.put(k, backGeo.plate, { p: k.p, up: k.n, fw: k.t, s: [w, w, k.st * 1.15], dy: -w * .12, c0: i % 2 ? IR : BR }); B.put(k, backGeo.rim, { p: k.p, up: k.n, fw: k.t, s: [w, w, k.st * 1.15], dy: -w * .1, c0: i % 2 ? BR : CO }); });
      S.lines.neck.forEach((k, i) => { const w = Math.max(.4 * u, k.w * .9); B.put(k, backGeo.plate, { p: k.p, up: k.n, fw: k.t, s: [w, w, k.st * 1.1], dy: -w * .14, c0: i % 2 ? BR : IR }); B.put(k, backGeo.rim, { p: k.p, up: k.n, fw: k.t, s: [w, w, k.st * 1.1], dy: -w * .12, c0: CO }); });
      /* Auspuffrohre hinter dem Sattel, Hörner als Rohre, Ring um die Augen */
      const Lb = S.lines.back; X.puff = []; for (const d of [1, -1]) { const k = Lb[2], p = k.p.clone().addScaledVector(k.x, d * Math.max(.6 * u, k.w * .7)).addScaledVector(k.n, -.25 * u), up = k.n.clone().addScaledVector(k.x, d * .55); B.put(k, aFORM.pipe, { p, up, fw: k.t, s: [1.5 * u, 1.9 * u, 1.5 * u], c0: CO, c1: BR }); X.puff.push({ b: k.b, p: p.clone().addScaledVector(up.normalize(), 1.8 * u).addScaledVector(k.t, 1.2 * u) }); }
      for (const h of hornsAt(B, S)) { B.put(h.i, aFORM.horn, { p: h.p, up: new THREE.Vector3(h.sd * .3, 1, .5), fw: aBK, s: [1.9 * u, 2.2 * u, 1.9 * u], c0: IR, c1: BR }); for (let k = 0; k < 3; k++) B.put(h.i, aFORM.tube(Array.from({ length: 9 }, (_, j) => [Math.cos(j / 8 * 6.283), 0, Math.sin(j / 8 * 6.283)]), () => .22, 5, false, 14), { p: h.p.clone().add(new THREE.Vector3(h.sd * k * .13 * u, (.08 + k * .36) * u, (.03 + k * .12) * u)), up: new THREE.Vector3(h.sd * .3, 1, .5 + k * .3), fw: aBK, s: [(.36 - k * .06) * u, .3 * u, (.36 - k * .06) * u], c0: BR }); }
      for (const e of S.eyes) { const i = B.near(P0.set(e[0], e[1], e[2]), i => S.reg[i] === KT.head), q = B.at(i); B.put(i, aFORM.tube(Array.from({ length: 13 }, (_, j) => [Math.cos(j / 12 * 6.283), 0, Math.sin(j / 12 * 6.283)]), () => .2, 6, false, 20), { p: new THREE.Vector3(e[0], e[1], e[2]).addScaledVector(q.n, .03 * u), up: q.n, fw: aBK, s: [e[3] * 1.5, e[3] * 1.5, e[3] * 1.5], c0: BR }); }
      /* drehende Teile: eigene Netze am Knochen */
      X.spin = []; const wheel = (a, p, up, r, n, sp, c, th = .16) => X.spin.push({ a, p, up, r, n, sp, c, th });
      for (const d of [1, -1]) {
        const side = (p, f) => { const i = B.near(p, f), q = B.at(i); return [i, q]; };
        const [i, q] = side(new THREE.Vector3(d * 9, S.seat[1] - .4 * u, S.seat[2] - 2.0 * u), i => isB(S, i) && Math.abs(S.N[i * 3]) > .6 && S.N[i * 3] * d > 0); wheel(i, q.p.clone().addScaledVector(q.n, .1 * u), q.n, 1.15 * u, 14, .7 * d, BR); wheel(i, q.p.clone().addScaledVector(q.n, .3 * u), q.n, .6 * u, 9, -1.3 * d, IR);
        const [j, w] = side(new THREE.Vector3(d * 9, S.seat[1] - 1.3 * u, S.seat[2] + 2.0 * u), i => (isB(S, i) || S.reg[i] === KT.leg) && S.N[i * 3] * d > .75 && S.W[i * 3 + 1] > 1.2 * u); wheel(j, w.p.clone().addScaledVector(w.n, .08 * u), w.n, .95 * u, 12, -.9 * d, CO); wheel(j, w.p.clone().addScaledVector(w.n, .26 * u), w.n, .45 * u, 8, 1.7 * d, BR);
      }
      { const k = Lb[Math.min(4, Lb.length - 1)]; X.key = { a: k, p: k.p.clone().addScaledVector(k.n, .05 * u), up: k.n.clone().addScaledVector(k.t, .25), u, c: BR }; }
    } },
  lava: { n: 3, env: .5, mat: { roughness: .8, metalness: .05, envMapIntensity: .5 }, pulse: 1,
    build(B, S, o, X) {
      const u = S.u, K0 = lin3(0x15100f), K1 = [1.0, .17, .012], K2 = lin3(0x2c2220), ba = (a, p, up, fw, h, t, r, w = 1, g = 1.25) => B.put(a, aFORM.basalt, { p, up, fw, s: [h * w, h, h * w], tilt: t, roll: r, spin: hsh(h * 77 + p.z) * 6, dy: -h * .08, c0: K0, c1: g ? K1 : K2, fx: 0, fx1: g });
      for (const nm of ['neck', 'back']) { if (nm === 'back' && !o.back) continue; S.lines[nm].forEach((k, i) => { const f = nm === 'back' ? 1 - .6 * k.f : .5 + .45 * k.f, h = (i % 2 ? 1.45 : 2.35) * u * f; ba(k, k.p, k.n, k.t, h, .5, 0, 1.0); for (const d of [1, -1]) { ba(k, k.p.clone().addScaledVector(k.x, d * Math.min(k.w * .6, .55 * u)), k.n, k.t, h * .62, .45, -d * .5, 1.1); ba(k, k.p.clone().addScaledVector(k.x, d * Math.min(k.w * .95, u)).addScaledVector(k.n, -.15 * u), k.n, k.t, h * .42, .4, -d * .95, 1.3, 0); } }); }
      for (const i of B.pick(1.35 * u, i => (isB(S, i) || S.reg[i] === KT.leg && S.W[i * 3 + 1] > .8 * u) && B.free(i, 1.9) && S.N[i * 3 + 1] > -.3 && Math.abs(S.N[i * 3]) > .3, 3)) { const q = B.at(i); ba(i, q.p, q.n, q.f, (.6 + .55 * hsh(i)) * u, .75, 0, 1.6, hsh(i * 3) > .5 ? 1.1 : 0); }
      for (const i of B.pick(.9 * u, i => S.reg[i] === KT.leg && S.N[i * 3 + 2] > .6 && S.W[i * 3 + 1] < 1.6 * u && S.W[i * 3 + 1] > -.6 * u, 5)) { const q = B.at(i); ba(i, q.p, q.n, aUP, .85 * u, -.5, 0, 1); }
      { const k = tailTip(S); for (let i = 0; i < 10; i++) { const a = i * 2.4, r = i ? 1 : 0; ba(k, k.o.clone().addScaledVector(k.t, -.25 * u * r), k.t.clone().addScaledVector(k.x, Math.cos(a) * r).addScaledVector(k.n, Math.sin(a) * r), k.x, (i ? 1.35 + .5 * hsh(i) : 2.4) * u, 0, 0, 1.1); } }
      for (const h of hornsAt(B, S)) { B.put(h.i, aFORM.horn, { p: h.p.clone().add(new THREE.Vector3(0, -.1 * u, 0)), up: new THREE.Vector3(h.sd * .55, .95, .35), fw: aBK, s: [2.3 * u, 2.9 * u, 2.3 * u], c0: K0, c1: K1, fx: 0, fx1: 1.3 }); for (let k = 0; k < 3; k++) ba(h.i, h.p.clone().add(new THREE.Vector3(h.sd * (.2 + k * .12) * u, (-.45 - k * .35) * u, (-.1 - k * .05) * u)), new THREE.Vector3(h.sd * (1 + k * .2), .5 - k * .35, .9), aBK, (1.15 - k * .15) * u, 0, 0, 1); }
      for (const i of B.pick(1.3 * u, i => isW(S, i) && S.rib(i) > .75 && S.N[i * 3 + 1] > 0, 8)) { const q = B.at(i); ba(i, q.p, q.n, q.f, (.5 + .4 * hsh(i)) * u, .5, 0, 1.2); }
      const k = S.lines.back[2]; X.puff = [{ b: k.b, p: k.p.clone().addScaledVector(k.n, 1.6 * u) }];
    } },
  knochen: { n: 7, env: .35, mat: { roughness: .72, metalness: 0, envMapIntensity: .4 },
    build(B, S, o) {
      const u = S.u, I0 = lin3(0x8f7f5f), I1 = lin3(0xe8dfc8), v = new THREE.Vector3(), rs = (k, a) => { const q = ((a / (Math.PI * 2) * 24) % 24 + 24) % 24, i = Math.floor(q), f = q - i; let A = k.prof[i % 24], C = k.prof[(i + 1) % 24]; if (!A) A = C; if (!C) C = A; return A + (C - A) * f; };
      /* Brustkorb: Rippen folgen dem Umriss des Körpers */
      const T = S.lines.torso; T.forEach((k, i) => { const mr = k.prof.reduce((a, b) => a + b, 0) / 24; for (const d of [1, -1]) { const pts = []; for (let j = 0; j <= 7; j++) { const a = .12 + j / 7 * 2.35, sm = (rs(k, d * a) + rs(k, d * (a + .26)) + rs(k, d * (a - .26))) / 3, r = Math.min(sm || mr, mr * 1.7) * (.97 - .06 * j / 7); pts.push(k.o.clone().addScaledVector(k.n, Math.cos(a) * r).addScaledVector(k.x, d * Math.sin(a) * r).addScaledVector(k.t, .35 * u * Math.sin(j / 7 * 2.4))); } B.put(k, aFORM.tube(pts, t => (.155 - .07 * t) * u, 6, false, 14), { p: v.set(0, 0, 0).clone(), up: aUP, fw: aBK, c0: I0, c1: I1 }); } });
      /* Wirbel von Kopf bis Schwanzspitze */
      const chain = (L, hf) => L.forEach((k, i) => { const r = Math.max(.24 * u, Math.min(k.h * .62, k.st * .62)), s = r * 1.25; B.put(k, aFORM.vert, { p: k.o.clone().addScaledVector(k.n, Math.max(0, k.h - s * hf)), up: k.n, fw: k.t, s: [s * 1.1, s * 1.15, Math.min(s, k.st * .92) * 1.05], c0: I0, c1: I1 }); });
      chain(S.lines.neck, .72); chain(S.lines.back, .72); chain(T.filter((k, i) => i % 2 === 0), .9);
      if (o.back) S.lines.back.forEach((k, i) => { const h = (1.7 - 1.1 * k.f) * u; B.put(k, aFORM.horn, { p: k.p, up: k.n, fw: k.t, s: [h * .8, h, h * .8], tilt: .25, dy: -.1 * u, c0: I0, c1: I1 }); });
      wingBones(B, S, (i, k) => { const a = bonePos(S, i), b = bonePos(S, k), L = a.distanceTo(b); if (L < .1) return; B.put({ b: i }, aFORM.tube([[0, -.04, 0], [0, .12, 0], [0, .5, 0], [0, .88, 0], [0, 1.04, 0]], t => .62 + .75 * Math.pow(Math.abs(t * 2 - 1), 3), 7, false, 10), { p: a, up: b.clone().sub(a), fw: aBK, s: [.17 * u, L, .17 * u], c0: I0, c1: I1 }); });
      for (const h of hornsAt(B, S)) B.put(h.i, aFORM.horn, { p: h.p, up: new THREE.Vector3(h.sd * .6, .9, .3), fw: aBK, s: [2.2 * u, 3.0 * u, 2.2 * u], c0: I0, c1: lin3(0x2a2320) });
      { const k = tailTip(S); for (const [a, l] of [[0, 1.8], [.75, 1.3], [-.75, 1.3]]) B.put(k, aFORM.horn, { p: k.o, up: k.t.clone().addScaledVector(k.x, a), fw: k.n, s: [1.1 * u, l * u, 1.1 * u], c0: I0, c1: I1 }); }
    } }
};
const smooth01 = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

/* ---------- Anziehen ---------- */
const artMats = {};
const artMat = id => {
  if (artMats[id]) return artMats[id]; const k = ARTEN[id];
  const mk = skin => { const m = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, skinning: skin }, k.mat)); m.onBeforeCompile = sh => artPartPatch(sh); return m; };
  return artMats[id] = { skin: mk(true), solid: mk(false) };
};
const artPartPatch = (sh, extra = '') => {
  Object.assign(sh.uniforms, wingU, { skT: skinU.skT });
  sh.vertexShader = 'attribute float aFx;\nvarying float vFx;\nvarying vec3 vWingP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFx = aFx;' + extra).replace('#include <project_vertex>', '#include <project_vertex>\n  vWingP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = 'uniform float skT;\nuniform float wingOnly;\nuniform vec3 wingC;\nuniform vec3 wingR;\nuniform float wingW;\nvarying float vFx;\nvarying vec3 vWingP;\n' + sh.fragmentShader
    .replace('void main() {', extra ? 'void main() {' : 'void main() {\n  if (wingOnly > 0.5 && abs(dot(vWingP - wingC, wingR)) < wingW * 1.3) discard;')
    .replace('#include <alphatest_fragment>', 'diffuseColor.rgb *= 1.0 - min(vFx, 1.0);\n#include <alphatest_fragment>')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor * vFx * (.86 + .14 * sin(skT * 1.3 + vWingP.y * .6));');
  stylize(sh, 1);
};
/* Ruhelage eines Knochens in Drachen-Koordinaten */
const boneRest = (S, i) => new THREE.Matrix4().copy(S.mats[i]).multiply(S.mesh.bindMatrix.clone().invert()).multiply(S.mesh.skeleton.boneInverses[i].clone().invert());
const artDrop = r => { for (const o of r.artM || []) { o.parent && o.parent.remove(o); if (o.geometry) o.geometry.dispose(); } r.artM = []; r.artX = null; };
const setDef = (m, n, env) => { m.userData.env = env; m.envMapIntensity = env; const d = m.defines || (m.defines = {}); if ((d.ART || 0) !== n) { d.ART = n; m.needsUpdate = true; } };
const dressArt = (r, w = wearNow) => {
  if (!r || !r.model) return; const k = wareOf('skin', w.skin), id = k.art ? k.id : '', back = !w.back || w.back === 'ohne', key = id + (id && back ? '+' : '');
  if (r.artId === key) return; r.artId = key; artDrop(r);
  let mesh = null; r.model.traverse(c => { if (c.isSkinnedMesh && !c.userData.art) mesh = c; }); if (!mesh) return;
  const A = ARTEN[id]; setDef(mesh.material, A ? A.n : 0, A ? A.env : .35); if (!A) return;
  const S = artSurf(r), B = new Bausatz(S), X = {}; A.build(B, S, { back }, X); if (B.ix.length) r.artM.push(B.mesh(artMat(id).skin));
  /* Räder und Schlüssel hängen einzeln am Knochen und drehen sich */
  const hang = (a, p, up, o) => { const b = typeof a === 'number' ? S.dom[a] : a.b, y = up.clone().normalize(), x = new THREE.Vector3(.31, .2, .93).cross(y).normalize(), z = new THREE.Vector3().crossVectors(x, y), h = new THREE.Object3D(); h.matrixAutoUpdate = false; h.matrix.copy(boneRest(S, b).invert().multiply(new THREE.Matrix4().makeBasis(x, y, z).setPosition(p))); h.userData.model = true; h.userData.back = 1; h.add(o); o.traverse(c => { c.userData.model = true; c.castShadow = true; c.frustumCulled = false; }); S.bones[b].add(h); r.artM.push(h); };
  X.turn = []; const metal = c => { const q = '#' + new THREE.Color(...c).getHexString(); return artMats[q] || (artMats[q] = (() => { const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(...c), metalness: .92, roughness: .3, envMapIntensity: 1.35 }); m.onBeforeCompile = sh => stylize(sh, 1); return m; })()); };
  for (const g of X.spin || []) { const m = new THREE.Mesh(aFORM.gear(g.n, g.r, g.th * S.u), metal(g.c)); hang(g.a, g.p, g.up, m); X.turn.push([m, g.sp]); const ax = new THREE.Mesh(aFORM.rivet, metal([.05, .05, .06])); ax.scale.setScalar(g.r * .5); ax.position.y = g.th * S.u; m.add(ax); }
  if (X.key) { const q = X.key, G = new THREE.Group(), u = q.u, m = metal(q.c), add = (g, x, y, rz) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, 0); o.rotation.z = rz || 0; G.add(o); }; add(new THREE.CylinderGeometry(.13 * u, .17 * u, 1.5 * u, 8), 0, .7 * u); add(new THREE.CylinderGeometry(.34 * u, .42 * u, .22 * u, 10), 0, .1 * u); const ring = new THREE.TorusGeometry(.52 * u, .14 * u, 6, 18); for (const d of [1, -1]) add(ring, d * .6 * u, 1.75 * u); add(new THREE.CylinderGeometry(.12 * u, .12 * u, .5 * u, 6), 0, 1.6 * u); hang(q.a, q.p, q.up, G); X.turn.push([G, .8]); }
  if (X.puff) X.puff = X.puff.map(q => ({ b: S.bones[q.b], l: q.p.clone().applyMatrix4(boneRest(S, q.b).invert()) }));
  X.id = id; r.artX = X;
};
/* Lebenszeichen der Arten: Räder, Rauch, Funken, Blätter; nur sparsam und nie in der Sattel-Ansicht */
let artTm = 0;
const artTick = (dt, near) => {
  const r = rig, X = r && r.artX; if (!X) return; for (const [m, s] of X.turn) m.rotation.y += dt * s;
  if (!near || !dragon.g.visible || wingU.wingOnly.value) return; artTm += dt; const s = dragon.size;
  if (X.puff) for (const q of X.puff) { aP.copy(q.l).applyMatrix4(q.b.matrixWorld);
    if (X.id === 'lava') { if (Math.random() < dt * 9) fire.emit(aP.x + rnd(-1, 1) * s, aP.y, aP.z + rnd(-1, 1) * s, rnd(-1.5, 1.5) * s, rnd(3, 7) * s, rnd(-1.5, 1.5) * s, rnd(.5, 1.1), .5 * s, .08 * s, [1, .8, .35], [1, .2, .02], 1); if (Math.random() < dt * 5) smoke.emit(aP.x, aP.y, aP.z, rnd(-.5, .5), rnd(2, 4) * s, rnd(-.5, .5), 1.3, .9 * s, 3.2 * s, [.16, .13, .12], [.3, .28, .27], .4, { rise: 1, fin: .1 }); }
    else if (artTm % 1.5 < .4 && Math.random() < dt * 22) smoke.emit(aP.x, aP.y, aP.z, rnd(-.4, .4), rnd(2.5, 4.5) * s, rnd(-.4, .4), .9, .5 * s, 2.2 * s, [.92, .94, .96], [.98, .98, 1], .42, { rise: 1, fin: .1 }); }
  const drift = (rate, c0, c1, w, vy, life) => { if (Math.random() < dt * rate) { const a = rnd(0, 6.283), q = rnd(1, 5) * s; dragon.body.getWorldPosition(aP); fire.emit(aP.x + Math.cos(a) * q, aP.y + rnd(1, 7) * s, aP.z + Math.sin(a) * q, rnd(-.6, .6) * s, vy * s, rnd(-.6, .6) * s, life, w * s, w * .4 * s, c0, c1, .9); } };
  if (X.id === 'kristall') drift(7, [.8, .97, 1], [.3, .75, 1], .28, -.5, 1.4); else if (X.id === 'knochen') drift(8, [.5, 1, .8], [.05, .8, .45], .7, 1.6, 1.3); else if (X.id === 'meer') drift(4, [.6, 1, 1], [.1, .5, .9], .3, .8, 1.2);
};
/* ---------- Sattel-Ansicht: gleiche Oberfläche und Teile an Hals und Kopf des Nahmodells ---------- */
const rideSurf = r => {
  if (r.surf) return r.surf; const m = RIDES[r.key], cfg = MODELS[r.key], u = cfg.len / 15, k = m.len / cfg.len, list = [];
  for (const mesh of r.skinM) {
    const g = mesh.geometry, W = g.attributes.position.array, V = g.attributes.normal.array, N = W.length / 3, F = new Float32Array(N * 3), arc = new Float32Array(N), reg = new Uint8Array(N), aArt = new Float32Array(N * 4), aFl = new Float32Array(N * 4), hs = r.hs, H = r.half;
    let top = 0; for (let i = 0; i < N; i++) if (W[i * 3 + 1] > W[top * 3 + 1] && Math.abs(W[i * 3]) < H.x * .3) top = i; const hp = [0, W[top * 3 + 1], W[top * 3 + 2]];
    for (let i = 0; i < N; i++) {
      const x = W[i * 3], y = W[i * 3 + 1], f = W[i * 3 + 2] * hs, wg = clamp((Math.abs(x) - H.x * .40) / (H.x * .14), 0, 1), nk = f - H.z * .05, hd = clamp(1.5 - Math.hypot(y - hp[1], (W[i * 3 + 2] - hp[2])) / (H.y * .62), 0, 1);
      reg[i] = wg > .5 ? KT.wing : hd > .5 && f > 0 ? KT.head : nk > 0 ? KT.neck : KT.body; aArt.set([wg, hd * (1 - wg), 0, 0], i * 4);
      if (reg[i] === KT.wing) F.set([Math.sign(x) * .75, -.1, -.65 * hs], i * 3); else if (reg[i] === KT.neck) F.set([0, -.75, -.66 * hs], i * 3); else F.set([0, 0, -hs], i * 3);
      arc[i] = reg[i] === KT.neck ? (y - f) * .7 : reg[i] === KT.wing ? Math.abs(x) : -f; aFl.set([F[i * 3], F[i * 3 + 1], F[i * 3 + 2], arc[i] / cfg.len], i * 4);
    }
    g.setAttribute('aArt', new THREE.BufferAttribute(aArt, 4)); g.setAttribute('aFl', new THREE.BufferAttribute(aFl, 4));
    /* Kamm: oberste Punkte entlang der Mittellinie vom Kopf zum Sattel */
    const neck = [], n = 8; for (let q = 0; q < n; q++) { const f0 = H.z * (.92 - .74 * q / (n - 1)); let b = -1; for (let i = 0; i < N; i++) if (Math.abs(W[i * 3]) < .28 * u && Math.abs(W[i * 3 + 2] * hs - f0) < .3 * u && (b < 0 || W[i * 3 + 1] > W[b * 3 + 1])) b = i; if (b >= 0) neck.push(b); }
    const pt = neck.map(i => new THREE.Vector3(0, W[i * 3 + 1], W[i * 3 + 2])), st = pt.length > 1 ? pt[0].distanceTo(pt[pt.length - 1]) / (pt.length - 1) : u;
    const line = pt.map((p, q) => { const t = (pt[q + 1] || p).clone().sub(pt[q - 1] || p).normalize(), nn = new THREE.Vector3(V[neck[q] * 3] * .2, V[neck[q] * 3 + 1] + .4, V[neck[q] * 3 + 2]).addScaledVector(t, 0); nn.addScaledVector(t, -nn.dot(t)).normalize(); return { o: p.clone().addScaledVector(nn, -.5 * u), p, n: nn, t, x: new THREE.Vector3().crossVectors(nn, t).normalize(), h: .5 * u, w: .55 * u, prof: new Float32Array(24).fill(.5 * u), st, f: q / (pt.length - 1), b: 0, bn: 0, bf: 0 }; });
    list.push({ ride: 1, mesh, W, N: V, F, arc, reg, dom: new Uint8Array(N), n: N, u: u * .45, rib: () => 0, key: Object.assign({}, cfg, { horns: [], eyes: [], wingRoots: [] }), inv: () => new THREE.Matrix4(), skin: () => [[0, 0, 0, 0], [1, 0, 0, 0]], bones: [], idx: new Map(), mats: [new THREE.Matrix4()], seat: [0, H.y * .2, -hs * H.z * .35], eyes: [], lines: { neck: line, back: Array.from({ length: 5 }, () => ({ skip: 1, o: aZERO, p: aZERO, n: aUP, t: aBK, x: new THREE.Vector3(1, 0, 0), h: 1, w: 1, prof: new Float32Array(24), st: 1, f: 0, b: 0, bn: 0, bf: 0 })), torso: [] } });
  }
  return r.surf = list;
};
const rideArt = key => {
  const r = rides[key]; if (!r || !r.g) return; const k = wareOf('skin', wearNow.skin), id = k.art ? k.id : ''; if (r.artId === id) return; r.artId = id;
  for (const o of r.artM || []) { r.g.remove(o); o.geometry.dispose(); } r.artM = []; const A = ARTEN[id];
  for (const m of r.skinM) setDef(m.material, A ? id === 'klotz' ? 11 : A.n : 0, A ? A.env : .35); if (!A) return;
  for (const S of rideSurf(r)) {
    const B = new Bausatz(S), f = B.free; B.free = function (i, q) { return S.W[i * 3 + 2] * r.hs > r.half.z * .02 && f.call(this, i, q); };
    /* nur Hals und Kopf: über Sattel und Flügelansätzen bliebe sonst kein freier Blick */
    const pick = B.pick; B.pick = function (d, ok, s) { return pick.call(this, d, i => ok(i) && S.reg[i] !== KT.wing && S.W[i * 3 + 2] * r.hs > r.half.z * .02, s); };
    if (id === 'klotz') continue; A.build(B, S, { back: false, ride: true }, {}); if (!B.ix.length) continue;
    const g = new THREE.BufferGeometry(), at = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); at('position', B.pos, 3); at('normal', B.nor, 3); at('color', B.col, 3); at('aFx', B.fx, 1); g.setIndex(B.ix);
    const mt = r.partMat || (r.partMat = {}), m = mt[id] || (mt[id] = (() => { const q = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true }, A.mat)); q.onBeforeCompile = sh => { sh.uniforms.flapA = rideFlap; sh.uniforms.bendA = rideBend; artPartPatch(sh, r.bendGL); sh.vertexShader = 'uniform float flapA;\nuniform float bendA;\n' + sh.vertexShader; }; q.customProgramCacheKey = () => 'ride' + key; return q; })());
    const o = new THREE.Mesh(g, m); o.userData.model = true; o.frustumCulled = false; o.receiveShadow = true; r.g.add(o); r.artM.push(o);
  }
};
