/* Drache 3D – Geschichte zum Anschauen: der gefangene Drache in Ketten, Bannketten und Schutzkuppeln,
   kurze Kamerafahrten, Befreiung. Alles Wichtige ist zu sehen statt zu lesen:
   Violett = Bann des Ordens, Gold = hierhin. Jeder Stützpunkt hält eine Kette; fällt er, reißt sie. */

const VIO = { deep: C(0x6a2ce0), hot: C(0xb98cff) };
const FOGK = 'float fogK(float d){return exp(-d*.00052);}\n';

/* ---------- Skelett-Modell verdoppeln (Geometrie und Bilder bleiben gemeinsam) ---------- */
const cloneSkin = src => {
  const map = new Map(), o = src.clone();
  const walk = (a, b) => { map.set(a, b); a.children.forEach((c, i) => walk(c, b.children[i])); }; walk(src, o);
  src.traverse(a => { if (!a.isSkinnedMesh) return; const b = map.get(a), sk = new R.Skeleton(a.skeleton.bones.map(q => map.get(q)), a.skeleton.boneInverses.map(m => m.clone())); b.bind(sk, a.bindMatrix.clone()); });
  o.visible = true; return { o, map };
};
const sQ = new R.Quaternion(), sP = new R.Quaternion(), sA = new R.Vector3(), sB = new R.Vector3(), sM = new R.Matrix4(), sE = new R.Euler();
/* Ein weiterer erwachsener Drache mit eigener Schuppenfarbe */
class Wyrm {
  constructor(tint, scale) {
    this.g = new R.Group(); this.g.visible = false; scene.add(this.g); this.scale = scale; this.ready = false; this.flap = Math.random() * 6; this.fly = 0; this.bow = 0; this.look = 0; this.struggle = 0; this.gape = 0;
    this.tint = { value: C(tint) };
  }
  load() {
    const scale = this.scale;
    return this.p = this.p || loadRig('dragonAdult').then(() => {
      const r = rigs.dragonAdult; if (!r.model) return;
      const { o, map } = cloneSkin(r.model); this.o = o; this.cfg = r.cfg; this.bones = {}; this.rest = [];
      for (const [b, q] of r.rest) { const n = map.get(b); this.bones[b.name] = n; this.rest.push([n, q.clone()]); }
      this.mouth = r.mouthAnchor && map.get(r.mouthAnchor);
      { const bk = []; o.traverse(c => { if (c.userData.back) bk.push(c); }); for (const c of bk) c.parent.remove(c); }   // Rückenschmuck gehört nur dem eigenen Drachen
      if (r.model.userData.s0) o.scale.setScalar(r.model.userData.s0);
      const tu = this.tint;
      o.traverse(c => {
        if (!c.isMesh) return; c.layers.set(1); c.castShadow = c.receiveShadow = true;
        const m = c.material = c.material.clone(); m.emissive && m.emissive.setHex(0); m.roughness = .8; m.envMapIntensity = .4;
        m.onBeforeCompile = sh => {
          sh.uniforms.tint = tu; stylize(sh, 1.2);
          sh.fragmentShader = 'uniform vec3 tint;\n' + sh.fragmentShader.replace('#include <alphatest_fragment>', '{ float g = dot(diffuseColor.rgb, vec3(.3, .59, .11)); float bel = smoothstep(.16, .42, g); diffuseColor.rgb = mix(tint * (.25 + g * 2.6), vec3(1.0, .82, .6) * g * 1.5, bel * .55); }\n#include <alphatest_fragment>');
        };
      });
      this.g.add(o); this.g.scale.setScalar(scale); this.ready = true;
    });
  }
  turn(name, ax, a) {
    const b = this.bones[name]; if (!b || !a) return;
    b.parent.updateMatrixWorld(); b.parent.getWorldQuaternion(sP);
    sA.set(ax[0], ax[1], ax[2]).applyQuaternion(this.qM).applyQuaternion(sP.invert()).normalize();
    b.quaternion.premultiply(sQ.setFromAxisAngle(sA, a)); b.updateMatrixWorld(true);
  }
  /* fly 0…1 Flugpose, bow 0…1 Kopf am Boden, struggle 0…1 zerrt an den Ketten, look: Kopf zur Seite */
  pose(dt) {
    if (!this.ready || !this.g.visible) return;
    const m = this.cfg, P = m.pitch, t = WU.uTime.value, s = this.struggle, fly = this.fly;
    for (const [b, q] of this.rest) b.quaternion.copy(q);
    this.g.updateMatrixWorld(true); this.qM = this.o.getWorldQuaternion(this.qM || new R.Quaternion());
    this.flap += dt * (4.2 + s * 5);
    const f = Math.sin(this.flap), beat = f * .55 * fly + s * (.22 + .2 * f) * (1 - fly), open = Math.max(fly, s * .55);
    for (const [b, ax, kf, kp] of m.wings) this.turn(b, ax, kf * open + kp * beat);
    const br = Math.sin(t * .9) * .03, sh = Math.sin(t * 7.1) * .09 * s;
    this.turn(m.neck, P, fly * .55 + (1 - fly) * (br + this.bow * .95 - s * .25) + this.gape * -.35);
    this.turn(m.head, P, -fly * .45 + (1 - fly) * (this.bow * .25 - s * .2) - this.gape * .3);
    this.turn(m.neck, Y, this.look * .6 + sh); this.turn(m.head, Y, this.look * .5 + sh * 1.6 + Math.sin(t * .37) * .12 * (1 - s));
    for (const l of m.legs) this.turn(l, P, fly);
    m.tail.forEach((b, i) => { this.turn(b, Y, Math.sin(t * (1.1 + s * 3) - i * .7) * (.1 + s * .12)); this.turn(b, P, fly * -.06); });
  }
  at(name, out) { const b = this.bones && this.bones[name]; return b ? b.getWorldPosition(out) : out.copy(this.g.position); }
}

/* ---------- Kettenplatz ---------- */
const prison = { x: CITY.prison[0], z: CITY.prison[1], y: G(CITY.prison[0], CITY.prison[1]), r: 38 };
const NC = targets.length;
/* Reihenfolge der Ringstücke nach Himmelsrichtung, damit jede Kette zu ihrem Stützpunkt zeigt */
const ringOrder = targets.map((t, i) => [Math.atan2(t.z - prison.z, t.x - prison.x), i]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
const linkOf = targets.map((t, i) => { const k = ringOrder.indexOf(i), a = Math.atan2(t.z - prison.z, t.x - prison.x), e = k / NC * Math.PI * 2 - Math.PI + Math.PI / NC; return { t, a: e + Math.atan2(Math.sin(a - e), Math.cos(a - e)) * .35, alive: 1, glow: 1, k }; });
const ringU = { mask: { value: new Float32Array(8) }, n: { value: NC } };
{
  const g = new R.CircleGeometry(prison.r, 72).rotateX(-Math.PI / 2);
  const m = patch(new R.MeshStandardMaterial({ color: C(0x8d8478), roughness: .92, envMapIntensity: .3 }), 'plaza', sh => {
    sh.uniforms.rMask = ringU.mask; sh.uniforms.rN = ringU.n; sh.uniforms.uTm = WU.uTime;
    sh.vertexShader = 'varying vec2 vPz;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPz = position.xz;');
    sh.fragmentShader = 'uniform float rMask[8]; uniform float rN; uniform float uTm; varying vec2 vPz; vec3 rGlow;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    { float rr = length(vPz), an = atan(vPz.y, vPz.x), w = fwidth(rr) + 1e-3, nk = 1. - smoothstep(.1, .7, w);
      vec3 na = texture2D(uNz, vPz * .05).rgb, nb = texture2D(uNz, vPz * .45).rgb;
      /* Steinplatten in Ringen */
      float row = floor(rr / 2.4), cnt = floor(6.283 * (row + .5) / 1.5), seg = fract((an / 6.2832 + .5) * cnt + row * .37), idn = floor((an / 6.2832 + .5) * cnt + row * .37);
      float jo = min(fract(rr / 2.4), 1. - fract(rr / 2.4)) * 2.4, js = min(seg, 1. - seg) * 6.2832 * rr / cnt, joint = smoothstep(.03, .03 + w * 1.5 + .05, min(jo, js));
      diffuseColor.rgb *= .72 + .3 * na.g + .22 * (nb.b - .5); diffuseColor.rgb *= mix(1., .84 + .32 * h21(vec2(row, idn)), nk); diffuseColor.rgb *= mix(1., .45 + .55 * joint, nk);
      /* Brandspuren in der Mitte */
      diffuseColor.rgb *= mix(.45, 1., smoothstep(8., 24., rr + (na.r - .5) * 16.));
      /* Bannkreis: ein Bogenstück je Stützpunkt */
      float sg = (an / 6.2832 + .5) * rN, si = floor(sg), sf = fract(sg), lit = 0.; for (int i = 0; i < 8; i++) if (float(i) == si) lit = rMask[i];
      float gap = smoothstep(0., .02, min(sf, 1. - sf) - .02), band = smoothstep(.75 + w, .55, abs(rr - 30.)) + .7 * smoothstep(.22 + w, .1, abs(rr - 32.2)) + .7 * smoothstep(.22 + w, .1, abs(rr - 27.8));
      float rune = smoothstep(.5, .62, texture2D(uNz, vec2(sg * .9, rr * .06)).g) * smoothstep(1.9, 1.5, abs(rr - 30.));
      rGlow = vec3(.36, .13, 1.) * gap * lit * (band + rune * .5) * (1.5 + .35 * sin(uTm * 1.3 + si)); diffuseColor.rgb *= 1. - .6 * gap * min(1., band); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += rGlow;');
  });
  const o = new R.Mesh(g, m); o.position.set(prison.x, prison.y + .32, prison.z); o.receiveShadow = true; scene.add(o);
  const kb = new R.Mesh(new R.CylinderGeometry(prison.r + .5, prison.r + 1.1, 2.4, 72, 1, true), M.stone2); kb.position.set(prison.x, prison.y - .87, prison.z); kb.receiveShadow = true; scene.add(kb);
  aoSpot(prison.x, prison.z, 17);
}
/* Pfosten am Rand, an denen die Ketten hängen */
const postTip = linkOf.map(l => new R.Vector3(prison.x + Math.cos(l.a) * 34, prison.y + 6.4, prison.z + Math.sin(l.a) * 34));
const runeMat = linkOf.map(() => new R.MeshBasicMaterial({ color: VIO.hot.clone() }));
{
  const l = []; for (const p of postTip) { const x = p.x - prison.x, z = p.z - prison.z; l.push(piece(geo.boxB, 0x3b3640, x, -.4, z, 3.4, 1.6, 3.4, 0, -Math.atan2(z, x)), piece(geo.cyl8, 0x47414c, x, 1, z, 1.15, 4.8, 1.15), piece(geo.cone8, 0x2d2932, x, 6.6, z, 1.5, 1.8, 1.5), piece(geo.cyl8, 0x2d2932, x, 5.8, z, 1.45, .8, 1.45)); }
  const o = new R.Mesh(weld(mergeGeo(l)), propMat('posts', { roughness: .8 })); o.position.set(prison.x, prison.y + .3, prison.z); o.castShadow = o.receiveShadow = true; scene.add(o);
  postTip.forEach((p, i) => { const m = new R.Mesh(new R.TorusGeometry(1.2, .16, 5, 14).rotateX(Math.PI / 2), runeMat[i]); m.position.set(p.x, p.y - 2.6, p.z); scene.add(m); addBox(p.x, p.z, 1.6, 1.6, 8); });
}

/* ---------- Der Gefangene ---------- */
const captive = Object.assign(new Wyrm(CITY.tint, 2.35), { lift: 0, liftT: 0, plume: 6, gone: false, yaw: 0, jerk: 0 });
captive.yaw = Math.atan2(-(CITY.look[0] - prison.x), -(CITY.look[1] - prison.z)) + .5;
captive.g.position.set(prison.x, prison.y + .3 + 1.55 * 2.35, prison.z); captive.g.rotation.y = captive.yaw;
const cageBox = addBox(prison.x, prison.z, 13, 13, 17); cageBox.holy = true;

/* Eisenketten vom Pfosten zum Körper: folgen seinen Bewegungen, gerissene liegen am Boden */
const LINKS = 15, linkGeo = (() => { const g = new R.TorusGeometry(1, .24, 5, 10); g.scale(.62, 1, 1); return g; })();
const irons = new R.InstancedMesh(linkGeo, new R.MeshStandardMaterial({ color: C(0x3a3a44), metalness: .55, roughness: .45, envMapIntensity: .7 }), NC * LINKS);
irons.frustumCulled = false; irons.castShadow = true; irons.layers.set(1); scene.add(irons);
const HOLD = ['tripoHead_0', 'tripo0_Left_Limb_0', 'bone_25', 'tripoHead_0', 'tripo1_Left_Limb_0', 'tripo1_Right_Limb_0', 'bone_78', 'tripoHead_4'];
const upY = new R.Vector3(0, 1, 0), sD = new R.Vector3(), sC = new R.Vector3(), sS = new R.Vector3();
const layLinks = () => {
  /* nächstliegender Haltepunkt am Körper für jeden Pfosten */
  if (captive.ready && !captive.hold) {
    const used = {}; captive.hold = linkOf.map((l, i) => { let b = null, bd = 1e9; for (const n of HOLD) { captive.at(n, sA); const d = sA.distanceTo(postTip[i]) + (used[n] || 0) * 14; if (d < bd) { bd = d; b = n; } } used[b] = (used[b] || 0) + 1; return b; });
  }
  linkOf.forEach((l, i) => {
    const a = postTip[i];
    if (captive.hold && l.alive && !captive.gone) captive.at(captive.hold[i], sB); else sB.set(prison.x + Math.cos(l.a) * 14, prison.y + .8, prison.z + Math.sin(l.a) * 14);
    const slack = l.alive ? .8 : 0, vis = l.show === 0 ? 0 : 1;
    for (let k = 0; k < LINKS; k++) {
      const u = (k + .5) / LINKS;
      if (l.alive) sC.lerpVectors(a, sB, u), sC.y -= Math.sin(u * Math.PI) * slack * (2.2 - captive.struggle * 1.6);
      else { sC.lerpVectors(a, sB, u); const w = Math.sin(u * 9 + i) * 2.2 * u; sC.x += -Math.sin(l.a) * w; sC.z += Math.cos(l.a) * w; sC.y = Math.max(prison.y + .62, a.y - 1 - u * 26); }
      sD.subVectors(sB, a).normalize(); if (!l.alive && u > .2) sD.y = 0, sD.normalize();
      sQ.setFromUnitVectors(upY, sD); sE.set(0, k % 2 ? Math.PI / 2 : 0, 0); sP.setFromEuler(sE); sQ.multiply(sP);
      const len = l.alive ? a.distanceTo(sB) / LINKS * .64 : .95; sS.set(.95 * vis, len * vis, .95 * vis); sM.compose(sC, sQ, sS); irons.setMatrixAt(i * LINKS + k, sM);
    }
  });
  irons.instanceMatrix.needsUpdate = true;
};

/* ---------- Bannketten: vom Stützpunkt durch die Luft zum Gefangenen ---------- */
const skyGeoL = (() => { const g = new R.TorusGeometry(1, .2, 4, 10); g.scale(.55, 1, 1); return g; })();
const bannMat = u => { const m = new R.MeshStandardMaterial({ color: C(0x2c2440), metalness: .3, roughness: .5, emissive: C(0x7a3cf0), emissiveIntensity: 1 });
  m.customProgramCacheKey = () => 'bannkette';
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u);
    sh.vertexShader = 'attribute float ls; uniform float cutT; uniform float grow; varying float vLs;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vLs = ls; { vec3 wp = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz; float dd = distance(wp, cameraPosition);
      float ft = max(0., cutT - ls * 1.5); float k = (1. - smoothstep(240., 420., dd)) * step(ls, grow) * (1. - smoothstep(1.2, 2.2, ft));
      float an = ft * (4. + 3. * sin(ls * 91.)); mat2 rt = mat2(cos(an), -sin(an), sin(an), cos(an)); transformed.xy = rt * transformed.xy; transformed *= k; }`)
      .replace('#include <project_vertex>', `vec4 mvPosition = instanceMatrix * vec4(transformed, 1.); { float ft = max(0., cutT - ls * 1.5); mvPosition.y -= ft * ft * 16.; mvPosition.xz += ft * 5. * vec2(sin(ls * 57.), cos(ls * 73.)); }
      mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = 'uniform float foc; uniform float uTm; varying float vLs;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= .55 + foc * .9 + 1.6 * foc * pow(.5 + .5 * sin(vLs * 60. - uTm * 5.), 8.);');
  }; return m; };
const GLOWV = `varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vD; uniform float wide;
void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.); vec3 n = normalize(mat3(modelMatrix) * normal); vD = distance(wp.xyz, cameraPosition);
 wp.xyz += n * max(0., vD * wide); vN = n; vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`;
const glowMat = (u, body, o = {}) => new R.ShaderMaterial(Object.assign({ uniforms: Object.assign({ uTm: WU.uTime, wide: { value: 0 }, col: { value: VIO.hot }, on: { value: 1 } }, u), vertexShader: GLOWV,
  fragmentShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vD; uniform float uTm; uniform vec3 col; uniform float on; uniform float cut; uniform float grow; uniform float foc;\n' + FOGK + 'void main(){ float e = abs(dot(normalize(vN), normalize(vV))); float a; vec3 c = col; ' + body + ' gl_FragColor = vec4(c, a * on * fogK(vD)); }',
  transparent: true, depthWrite: false, blending: R.AdditiveBlending }, o));
/* Bannring über dem Rücken: hier laufen alle Ketten zusammen */
const ringC = new R.Vector3(prison.x + Math.sin(captive.yaw) * 8, prison.y + 29, prison.z + Math.cos(captive.yaw) * 8);
const crownU = { on: { value: 1 }, cut: { value: 0 }, grow: { value: 1 }, foc: { value: 0 } };
const crown = new R.Mesh(new R.TorusGeometry(6, .55, 8, 40).rotateX(Math.PI / 2), new R.MeshStandardMaterial({ color: C(0x2c2440), metalness: .4, roughness: .45, emissive: C(0x7a3cf0), emissiveIntensity: .8 }));
const crownG = new R.Mesh(new R.TorusGeometry(6, 1.5, 8, 40).rotateX(Math.PI / 2), glowMat(Object.assign({ col: { value: C(0x8a4cff) } }, crownU), 'a = pow(e, 1.7) * (.45 + .1 * sin(uTm * 2.));'));
for (const o of [crown, crownG]) { o.position.copy(ringC); o.layers.set(1); scene.add(o); } crownG.renderOrder = 4;
linkOf.forEach((l, i) => {
  const t = l.t, A = new R.Vector3(t.x, t.base + t.d.h + 12, t.z), B = ringC.clone().add(sA.set(t.x - ringC.x, 0, t.z - ringC.z).normalize().multiplyScalar(6)), L = A.distanceTo(B), M0 = A.clone().lerp(B, .5); M0.y += 14 + L * .07;
  const cv = l.curve = new R.QuadraticBezierCurve3(A, M0, B); cv.arcLengthDivisions = 60;
  const n = Math.min(260, Math.floor(L / 5.2)), g = new R.InstancedBufferGeometry().copy(skyGeoL), ls = new Float32Array(n);
  l.u = { cutT: { value: 0 }, grow: { value: 1 }, foc: { value: 0 }, uTm: WU.uTime, cut: { value: 0 } };
  const o = new R.InstancedMesh(g, bannMat(l.u), n), p = new R.Vector3(), d = new R.Vector3(), q = new R.Quaternion(), tw = new R.Quaternion(), s = new R.Vector3(1.5, L / n * .66, 1.5), m = new R.Matrix4();
  for (let k = 0; k < n; k++) { const u = (k + .5) / n; ls[k] = u; cv.getPointAt(u, p); cv.getTangentAt(u, d); q.setFromUnitVectors(upY, d); tw.setFromAxisAngle(upY, k % 2 ? Math.PI / 2 : 0); q.multiply(tw); o.setMatrixAt(k, m.compose(p, q, s)); }
  g.setAttribute('ls', new R.InstancedBufferAttribute(ls, 1)); o.frustumCulled = false; o.layers.set(1); scene.add(o); l.links = o; l.pts = cv.getPoints(8); l.reach = 425 + L / 16;
  /* weicher Lichtfaden: aus der Ferne bleibt die Kette eine ruhige Linie statt flimmernder Glieder */
  const tb = new R.Mesh(new R.TubeGeometry(cv, 56, 1.5, 7, false), glowMat(Object.assign({ wide: { value: .0016 } }, l.u, { col: { value: C(0x8a4cff) } }),
    'if (vUv.x > grow || vUv.x < cut) discard; float pl = pow(.5 + .5 * sin(vUv.x * 60. - uTm * 5.), 6.); a = pow(e, 1.6) * (.2 + foc * .5 + pl * foc * .7) * (.22 + .78 * smoothstep(70., 300., vD)); c *= 1. + foc * .8;'));
  tb.frustumCulled = false; tb.renderOrder = 4; tb.layers.set(1); scene.add(tb); l.tube = tb;
});

/* ---------- Schutzkuppeln mit Band zur Anlage ---------- */
const domeGeo = new R.SphereGeometry(1, 44, 18, 0, Math.PI * 2, 0, Math.PI / 2);
const beamGeo = new R.CylinderGeometry(1, 1, 1, 18, 1, true).translate(0, .5, 0);
const shields = [];
for (const w of wards) {
  const t = w.t, a = t.d.r + (t.d.r < 12 ? 8 : 7), h = t.d.h + 11, y = t.base - 2, sh = { w, t, a, h, x: t.x, y, z: t.z, pow: 1, powT: 1, brk: 0, hits: [0, 1, 2].map(() => new R.Vector4(0, 1, 0, 9)), hi: 0 };
  t.shield = sh; shields.push(sh);
  sh.u = { uTm: WU.uTime, uNz: WU.uNz, hit: { value: sh.hits }, pw: { value: 1 }, brk: { value: 0 }, foc: { value: 0 }, asp: { value: h / a } };
  sh.m = new R.Mesh(domeGeo, new R.ShaderMaterial({ uniforms: sh.u, transparent: true, depthWrite: false, side: R.DoubleSide,
    vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vD; uniform float brk; void main(){ vP = position; vec4 wp = modelMatrix * vec4(position * (1. + brk * .1), 1.); vN = normalize(position / vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz))); vD = distance(wp.xyz, cameraPosition); vV = (cameraPosition - wp.xyz) / vD; gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vD; uniform float uTm; uniform sampler2D uNz; uniform vec4 hit[3]; uniform float pw; uniform float brk; uniform float foc; uniform float asp;\n' + FOGK + `
    void main(){
      float fr = pow(1. - abs(dot(normalize(vN), vV)), 2.4), an = atan(vP.z, vP.x);
      vec2 q = vec2(an * 1.273, vP.y * asp * 1.1);
      float n = texture2D(uNz, q * .35 + vec2(uTm * .008, -uTm * .012)).r;
      /* feines Wabennetz, weich gezeichnet */
      vec2 hq = q * vec2(3., 2.6); float wd = max(fwidth(hq.y), 1e-3), nk = 1. - smoothstep(.12, .5, wd);
      vec2 r = vec2(1., 1.7320508), hh = r * .5, ga = mod(hq, r) - hh, gb = mod(hq - hh, r) - hh, gv = dot(ga, ga) < dot(gb, gb) ? ga : gb; gv = abs(gv);
      float hx = .5 - max(dot(gv, normalize(r)), gv.x), cell = 1. - smoothstep(.02, .06 + wd, hx);
      float rim = smoothstep(.1, 0., vP.y), wv = 0.;
      for (int i = 0; i < 3; i++) { float d = distance(vP, hit[i].xyz) - hit[i].w * .9; wv += (exp(-d * d * 60.) + .5 * exp(-(d + hit[i].w * .9) * (d + hit[i].w * .9) * 14.)) * exp(-hit[i].w * 2.1); }
      float a = .05 + fr * .55 + cell * nk * (.07 + .3 * wv + .1 * foc) + rim * .4 + n * .06 + wv * .75;
      vec3 c = mix(vec3(.17, .05, .72), vec3(.62, .4, 1.5), clamp(fr * .8 + wv + rim * .4 + cell * nk * .4, 0., 1.)) + vec3(.8, .6, .9) * wv * .8;
      if (brk > 0.) { float e = texture2D(uNz, q * .9).g; if (e < brk * 1.05) discard; c += vec3(1.2, .9, 1.6) * smoothstep(.16, 0., e - brk * 1.05); a = max(a, .8 * smoothstep(.16, 0., e - brk * 1.05)); }
      gl_FragColor = vec4(c, clamp(a, 0., .92) * pw * fogK(vD)); }` }));
  sh.m.position.set(t.x, y, t.z); sh.m.scale.set(a, h, a); sh.m.renderOrder = 3; sh.m.frustumCulled = false; sh.m.layers.set(1); scene.add(sh.m);
  /* Kristallsäule neben der Anlage: die Quelle des Schilds, hier wird er ausgeschaltet */
  w.px = w.x; w.pz = w.z;
  { let best = -1e9; for (let k = 0; k < 12; k++) { const q = k / 12 * Math.PI * 2, x = w.x + Math.cos(q) * 5.2, z = w.z + Math.sin(q) * 5.2; if (boxAt(x, z) || waterDist(x, z) > -4) continue; const v = Math.hypot(x - t.x, z - t.z) - Math.abs(H(x, z) - H(w.x, w.z)) * 3; if (v > best) { best = v; w.px = x; w.pz = z; } } }
  { const l = [piece(geo.cyl8, 0x3b3640, 0, -1, 0, 1.7, 1.7, 1.7), piece(geo.cyl8, 0x47414c, 0, .7, 0, 1.15, .7, 1.15)]; for (let k = 0; k < 4; k++) { const q = k / 4 * Math.PI * 2 + .8; l.push(piece(geo.boxB, 0x2d2932, Math.cos(q) * 1.15, .6, Math.sin(q) * 1.15, .36, 2.6, .36)); }
    const o = new R.Mesh(weld(mergeGeo(l)), propMat('posts', { roughness: .8 })); o.position.set(w.px, G(w.px, w.pz), w.pz); L1(o); scene.add(o); if (w.px !== w.x) addBox(w.px, w.pz, 1.1, 1.1, 3);
    sh.cry = new R.Mesh(new R.OctahedronGeometry(1, 0), new R.MeshStandardMaterial({ color: C(0x7a4cff), roughness: .15, metalness: .1, flatShading: true, emissive: C(0x7a3cf0), emissiveIntensity: 1.1, envMapIntensity: 1 })); sh.cry.scale.set(.95, 1.9, .95); L1(sh.cry); scene.add(sh.cry); }
  /* Band: Energie fließt sichtbar vom Kristall zur Kuppel */
  const gy = G(w.px, w.pz), dx = t.x - w.px, dz = t.z - w.pz, dl = Math.hypot(dx, dz) || 1, k = 1 - (a * .8) / dl, top = new R.Vector3(w.px, gy + 4.2, w.pz), end = new R.Vector3(w.px + dx * k, y + h * .6, w.pz + dz * k), mid = top.clone().lerp(end, .35); mid.y = Math.max(top.y, end.y) + 7;
  sh.top = top; sh.cv = new R.QuadraticBezierCurve3(top, mid, end); sh.ru = { foc: { value: 0 }, cut: { value: 0 }, grow: { value: 1 }, on: { value: 1 } };
  sh.rib = new R.Mesh(new R.TubeGeometry(sh.cv, 30, .85, 8, false), glowMat(Object.assign({ wide: { value: .0012 }, col: { value: C(0x9a5cff) } }, sh.ru), 'float pl = pow(.5 + .5 * sin(vUv.x * 26. - uTm * 7.), 4.); a = pow(e, 1.3) * (.5 + pl * 1.1); c *= 1.1 + pl;'));
  sh.orb = new R.Mesh(new R.SphereGeometry(2.7, 16, 12), glowMat(Object.assign({ col: { value: VIO.hot } }, sh.ru), 'a = pow(e, 2.4) * (.5 + foc * .3 + .12 * sin(uTm * 3.));')); sh.orb.position.copy(top);
  sh.beam = new R.Mesh(beamGeo, glowMat(Object.assign({ wide: { value: .0016 }, col: { value: C(0x8a4cff) } }, sh.ru), 'a = pow(e, 1.8) * pow(1. - vUv.y, 1.6) * (.22 + foc * .55);')); sh.beam.position.copy(top); sh.beam.scale.set(1.5, 70, 1.5);
  for (const o of [sh.rib, sh.orb, sh.beam]) { o.renderOrder = 4; o.layers.set(1); o.frustumCulled = false; scene.add(o); }
}
/* Goldener Landekreis: hier hinunter */
const landU = { on: { value: 0 }, cut: { value: 0 }, grow: { value: 1 }, foc: { value: 1 } };
const landRing = new R.Mesh(new R.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, .5, 0), glowMat(Object.assign({ col: { value: C(0xffb52e) } }, landU), 'a = pow(1. - vUv.y, 2.2) * (.75 + .25 * sin(uTm * 3.)) * 1.1; c *= 1.5;', { side: R.DoubleSide }));
landRing.renderOrder = 4; landRing.layers.set(1); landRing.visible = false; scene.add(landRing);
/* In der Kuppel? Liefert den Schild, solange er steht */
const inShield = (t, x, y, z) => { const s = t.shield; if (!s || t.ward.dead || t.dead) return null; const dx = (x - s.x) / s.a, dy = (y - s.y) / s.h, dz = (z - s.z) / s.a; return y > s.y - 3 && dx * dx + dy * dy + dz * dz < 1 ? s : null; };
const V0 = [.8, .62, 1], V1 = [.4, .1, 1];
const shieldHit = (s, x, y, z) => {
  if (T - (s.last || -9) < .16) return; s.last = T;
  const v = s.hits[s.hi = (s.hi + 1) % 3]; sA.set((x - s.x) / s.a, Math.max(0, (y - s.y) / s.h), (z - s.z) / s.a).normalize(); v.set(sA.x, sA.y, sA.z, 0);
};

/* ---------- Klang ---------- */
const clank = (v = 1) => { sfx.tone(1700 + Math.random() * 500, 700, .1, 'square', .035 * v); sfx.tone(480, 260, .28, 'triangle', .09 * v); };
const wyrmRoar = (v = 1) => { sfx.tone(96, 46, 1.9, 'sawtooth', .2 * v); sfx.tone(143, 70, 1.6, 'square', .06 * v); sfx.boom(.45 * v, 520, 1.5); };
const glass = () => { for (let i = 0; i < 9; i++) setTimeout(() => sfx.tone(rnd(1900, 3800), rnd(900, 1600), rnd(.12, .35), 'triangle', .05), i * 45 + rnd(0, 40)); sfx.boom(.6, 1800, .7); };

/* ---------- Kamerafahrten ----------
   shot: { d Dauer, cam(u, t, c) setzt c.p, c.l, c.fov; ini, upd(dt, t, u); fi/fo Auf- und Abblende; hold: bleibt stehen, bis end() }
   Tippen oder eine Taste überspringt. */
const sat = v => clamp(v, 0, 1), eio = u => { u = sat(u); return u * u * (3 - 2 * u); };
const Cine = (() => {
  const el = $('cine'), fd = $('fade'), c = { p: new R.Vector3(), l: new R.Vector3(), fov: 52 };
  let seq = null, i = 0, t = 0, T0 = 0, done = null, op = 0, opS = -1;
  const cp = $('cap'), say = x => { if (cp._t !== x) { cp._t = x; cp.textContent = x; cp.classList.remove('in'); void cp.offsetWidth; if (x) cp.classList.add('in'); } };
  const enter = k => { i = k; t = 0; const s = seq[i]; say(s.say || ''); el.classList.toggle('hold', !!s.hold); if (s.ini) s.ini(); };
  const api = {
    ride: false, back: 'foot', get on() { return !!seq; }, focus: c.l,
    play(shots, fin) {
      if (!ui.bigmap.hidden) toggleMap();
      say(''); if (!seq) this.back = mode === 'fly' ? 'fly' : 'foot';
      closeDialog(); freeMouse(); seq = shots; done = fin; T0 = 0; mode = 'cine'; ROOT.classList.add('cine'); el.hidden = false; enter(0);
    },
    end() { if (!seq) return; const f = done; seq = done = null; mode = this.back; ROOT.classList.remove('cine'); el.hidden = true; look.idle = 9; goal.t = 0; if (f) f(); },
    skip() { if (!seq || T0 < .45 || seq[i].hold) return; const h = seq.findIndex((s, k) => k > i && s.hold); op = 1; if (h > 0) enter(h); else this.end(); },
    update(dt) {
      if (seq) {
        t += dt; T0 += dt; let s = seq[i];
        if (s.upd) s.upd(dt, t, sat(t / s.d));
        if (!seq) return;
        if (t >= s.d && !s.hold) { if (i + 1 < seq.length) { enter(i + 1); s = seq[i]; } else { this.end(); s = null; } }
        if (s) op = Math.max(op - dt * 3.2, s.fi ? 1 - t / s.fi : 0, s.fo && !s.hold ? 1 - (s.d - t) / s.fo : 0);
      } else if (op > 0) op -= dt * 2.6;
      const o = Math.round(sat(op) * 50) / 50; if (o !== opS) { opS = o; fd.style.opacity = o; }
    },
    camera(dt) {
      const s = seq[i]; c.fov = 52; s.cam(sat(t / s.d), t, c);
      /* nie unter dem Boden */
      const g = G(c.p.x, c.p.z) + 1.4; if (c.p.y < g) c.p.y = g;
      camera.position.copy(c.p); camera.lookAt(c.l);
      const f = camera.aspect < 1.5 ? Math.min(96, 2 * Math.atan(Math.tan(c.fov * Math.PI / 360) * Math.min(1.5 / camera.aspect, s.wide || 1.9)) * 180 / Math.PI) : c.fov;
      if (Math.abs(camera.fov - f) > .01) { camera.fov = f; camera.updateProjectionMatrix(); }
    }
  };
  el.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); api.skip(); });
  return api;
})();

/* ---------- Ablauf ---------- */
const FIRST = targets.find(t => t.id === CITY.first) || targets[0];
/* Lehrstück: am Anfang ist nur der erste Stützpunkt wach, erst danach öffnet sich die Stadt */
const lessonOn = () => !S.les && !FIRST.dead;
const awake = t => Lv.run ? Lv.awake(t) : t === FIRST || !lessonOn();
const vA1 = new R.Vector3(), vA2 = new R.Vector3();
const FIRE_V = [.75, .5, 1], FIRE_V1 = [.3, .06, 1];
/* Aussichtshügel: Reiter und Drache blicken auf den ersten Stützpunkt */
const placeAtHill = () => {
  const [x, z] = CITY.look, a = Math.atan2(-(FIRST.x - x), -(FIRST.z - z)), fx = -Math.sin(a), fz = -Math.cos(a), rx = Math.cos(a), rz = -Math.sin(a);
  rider.pos.set(x - rx * 1.5, 0, z - rz * 1.5); rider.yaw = a; dragon.pos.set(x + rx * 8.5 + fx, 0, z + rz * 8.5 + fz); dragon.yaw = a + .12; return a;
};
const friend = { w: null, t: 0 };
const Story = (() => {
  const link = t => linkOf.find(l => l.t === t);
  let nextJerk = 6, near = false, scripted = false;
  const ringSync = () => { for (const l of linkOf) ringU.mask.value[l.k] = l.glow; };
  /* Stand ohne Bewegung herstellen (Spielstart, Laden, Überspringen) */
  const sync = () => {
    scripted = false;
    for (const l of linkOf) { const a = !l.t.dead && !Lv.run; l.alive = a ? 1 : 0; l.glow = a ? 1 : 0; l.show = 1; l.u.grow.value = 1; l.u.cutT.value = a ? 0 : 99; l.u.cut.value = a ? 0 : 1; l.links.visible = l.tube.visible = a; l.off = !a; l.brk = 0; }
    for (const s of shields) { const a = !s.w.dead && !s.t.dead; s.pow = s.powT = a ? 1 : 0; s.brk = 0; s.u.brk.value = 0; s.ru.cut.value = 0; }
    captive.gone = !!S.won; captive.fly = 0; captive.struggle = 0; captive.gape = 0; captive.bow = .15 + .8 * linkOf.filter(l => l.alive).length / NC;
    captive.g.position.set(prison.x, prison.y + .3 + 1.55 * captive.scale, prison.z); captive.g.rotation.set(0, captive.yaw, 0); captive.g.scale.setScalar(captive.scale);
    crown.visible = crownG.visible = !S.won; cageBox.h = S.won ? -5 : 17; ringSync();
  };
  const snap = t => {
    const l = link(t); if (!l || !l.alive) return;
    l.alive = 0; l.brk = 1; l.u.cutT.value = .001; captive.struggle = 1; near = true;
    if (t.shield) { t.shield.powT = 0; }
  };
  const shatter = w => {
    const s = w.t.shield; if (!s) return; s.brk = .001; s.pow = 1; glass(); shake = Math.max(shake, .35);
    for (let i = 0; i < 90; i++) { const a = rnd(0, 6.28), h = Math.random(), r = Math.sqrt(1 - h * h); fire.emit(s.x + Math.cos(a) * r * s.a, s.y + h * s.h, s.z + Math.sin(a) * r * s.a, Math.cos(a) * r * 14, rnd(-2, 10), Math.sin(a) * r * 14, rnd(.8, 2), rnd(1, 2.4), .4, FIRE_V, FIRE_V1, .9, { drag: .8, rise: -9 }); }
  };
  /* Feuer trifft die Kuppel: es zerstäubt violett, das Band zeigt, woher der Schutz kommt */
  const bounce = (s, p) => {
    shieldHit(s, p.x, p.y, p.z); s.flash = 1; if (s.t.ward) s.t.wardMsg = T;
    if (Math.random() < .3) { vA1.set(p.x - s.x, Math.max(1, p.y - s.y), p.z - s.z).normalize(); fire.emit(p.x, p.y, p.z, vA1.x * 26 + rnd(-9, 9), vA1.y * 20 + rnd(-6, 12), vA1.z * 26 + rnd(-9, 9), rnd(.25, .6), 3, 9, FIRE_V, FIRE_V1, .7, { drag: 1.6 }); }
  };
  /* Drache gegen Kuppel: federt ab */
  const repel = d => {
    for (const s of shields) {
      if (s.pow < .5 || s.brk || Math.abs(d.pos.x - s.x) > s.a + 12) continue;
      const m = 2.2 * D.size, nx = (d.pos.x - s.x) / (s.a + m), ny = (d.pos.y - s.y) / (s.h + m), nz = (d.pos.z - s.z) / (s.a + m), l = Math.hypot(nx, ny, nz);
      if (l >= 1 || l < .01 || d.pos.y < s.y - 3) continue;
      const k = 1 / l, ox = d.pos.x, oy = d.pos.y, oz = d.pos.z;
      vA1.set(nx / (s.a + m), Math.max(0, ny) / (s.h + m), nz / (s.a + m)).normalize();
      const push = Math.min(1, .35); d.pos.x += (s.x + nx * k * (s.a + m) - ox) * push; d.pos.y += (s.y + ny * k * (s.h + m) - oy) * push; d.pos.z += (s.z + nz * k * (s.a + m) - oz) * push;
      const vn = d.vel.dot(vA1); if (vn < 0) d.vel.addScaledVector(vA1, -vn * 1.35);
      if (vn < -6) { shieldHit(s, ox, oy, oz); buzz(20); sfx.tone(300, 900, .25, 'sine', .08); } s.flash = 1;
    }
  };
  const plume = () => { if (!captive.mouth) return; captive.mouth.getWorldPosition(vA1); captive.at(captive.cfg.head, vA2); vA2.subVectors(vA1, vA2).normalize(); vA2.y += .5; vA2.normalize(); for (let i = 0; i < 7; i++) fire.emit(vA1.x, vA1.y, vA1.z, vA2.x * 62 + rnd(-6, 6), vA2.y * 62 + rnd(-6, 6), vA2.z * 62 + rnd(-6, 6), rnd(.6, 1), 4, 24, F0, F1, 1, { drag: .6, rise: 8 }); };

  const update = dt => {
    const me = mode === 'fly' ? dragon.pos : mode === 'cine' ? camera.position : rider.pos, les = lessonOn() && mode !== 'menu', aliveN = linkOf.reduce((a, l) => a + l.alive, 0);
    const tk = Math.min(1, dt * 2.2), gt = goal.tg;
    /* Ketten */
    for (const l of linkOf) {
      const f = l.alive && (mode === 'cine' ? l.fx || 0 : l.t === gt ? 1 : 0); l.u.foc.value += ((f || 0) - l.u.foc.value) * tk;
      l.glow += ((l.alive && l.show !== 0 ? 1 : 0) - l.glow) * Math.min(1, dt * 2.5);
      if (l.brk) { l.u.cutT.value += dt; l.u.cut.value = sat(l.u.cutT.value / 1.5); if (l.u.cutT.value > 4.2) { l.brk = 0; l.links.visible = l.tube.visible = false; l.off = 1; } }
      if (!l.off) l.links.visible = l.pts.some(q => q.distanceTo(camera.position) < l.reach);
      const m = runeMat[linkOf.indexOf(l)]; m.color.copy(VIO.hot).multiplyScalar(.12 + l.glow * 1.1);
    }
    ringSync(); crownU.on.value += ((aliveN ? 1 : 0) - crownU.on.value) * tk; if (!aliveN && crownU.on.value < .05) crown.visible = crownG.visible = false;
    crown.rotation.y += dt * .15;
    /* Kuppeln */
    for (const s of shields) {
      if (!scripted) s.powT = s.w.dead && !s.brk || s.t.dead ? 0 : les && s.t !== FIRST ? .28 : 1;
      s.pow += (s.powT - s.pow) * tk; for (const h of s.hits) h.w += dt * 1.6;
      s.flash = Math.max(0, (s.flash || 0) - dt * .5);
      if (s.brk) { s.brk += dt / 1.1; s.u.brk.value = Math.min(1, s.brk); s.ru.cut.value = Math.min(1, s.brk * 1.6); if (s.brk >= 1) { s.brk = 0; s.pow = s.powT = 0; s.u.brk.value = 0; } }
      const tr = s.t === gt || s.fx ? 1 : 0, far = !tr && Math.hypot(camera.position.x - s.x, camera.position.z - s.z) > 750; s.u.foc.value += (tr * .6 + s.flash - s.u.foc.value) * tk; s.ru.foc.value += (tr * .7 + s.flash * .6 - s.ru.foc.value) * tk;
      s.u.pw.value = s.pow; s.ru.on.value = sat((s.pow - .3) * 1.5) * (s.brk ? sat(1.6 - s.brk * 1.6) : 1);
      s.m.visible = s.pow > .01; s.rib.visible = s.orb.visible = s.beam.visible = s.ru.on.value > .01 && !far; s.orb.scale.setScalar(1 + s.flash * .3 + Math.sin(T * 3) * .06);
      { const y = s.top.y + Math.sin(T * 1.6 + s.a) * .18, on1 = !s.w.dead && !s.t.dead; s.cry.position.set(s.w.px, on1 ? y : s.top.y - 3.1, s.w.pz); s.cry.rotation.y = T * .8; s.cry.visible = on1; }
    }
    /* Landekreis an der Anlage */
    const lr = mode === 'fly' && goal.step === 1 && goal.tg && goal.tg.ward ? 1 : 0; landU.on.value += (lr - landU.on.value) * Math.min(1, dt * 3); landRing.visible = landU.on.value > .02;
    if (lr) { const w = goal.tg.ward; landRing.position.set(w.px, G(w.px, w.pz) - 1, w.pz); landRing.scale.set(9, 9, 9); }
    if (les && !S.shown && playing() && !dlgOpen && !sab && goal.tg === FIRST && goal.step === 1 && Math.hypot(me.x - FIRST.x, me.z - FIRST.z) < 175) showWard(FIRST);
    /* Der Gefangene: sinkt unter der Last der Ketten, mit jeder gerissenen hebt er den Kopf höher */
    const cd = camera.position.distanceTo(captive.g.position); captive.g.visible = captive.ready && !captive.gone && cd < 1300; irons.visible = cd < 420;
    if (captive.g.visible && !scripted) {
      nextJerk -= dt; if (nextJerk < 0) { nextJerk = rnd(6, 13); captive.struggle = Math.max(captive.struggle, .85); if (cd < 260) { clank(sat(1.2 - cd / 260)); setTimeout(() => clank(.6), 350); } }
      captive.struggle = Math.max(0, captive.struggle - dt * .5);
      captive.bow += ((aliveN ? .15 + .8 * aliveN / NC : 0) - captive.bow) * Math.min(1, dt * .8);
      const w = wrapA(Math.atan2(-(me.x - prison.x), -(me.z - prison.z)) - captive.yaw), dm = Math.hypot(me.x - prison.x, me.z - prison.z); captive.look += ((dm < 220 && Math.abs(w) < 1.9 ? clamp(w, -.9, .9) : 0) - captive.look) * Math.min(1, dt * 1.4);
    }
    captive.pose(dt); if (irons.visible) layLinks();
    /* Der zuletzt befreite Drache kreist als Freund über dem Hügel */
    if (friend.w && friend.w.ready && Lv.run) friend.w.g.visible = false;
    else if (friend.w && friend.w.ready) { const g = friend.w.g, a = (friend.t += dt) * .17, R0 = 150, x = CITY.look[0] + Math.cos(a) * R0, z = CITY.look[1] + Math.sin(a) * R0; g.position.set(x, CITY.look[2] + G(CITY.look[0], CITY.look[1]) + 62 + Math.sin(a * 3) * 8, z); g.rotation.set(0, Math.atan2(Math.sin(a), -Math.cos(a)), -.3, 'YXZ'); friend.w.fly = 1; g.visible = camera.position.distanceTo(g.position) < 620; friend.w.pose(dt); }
  };

  /* ---------- Vorspann: der Orden legt den Drachen in Ketten ---------- */
  const at = (c, a, r, y) => c.p.set(prison.x + Math.cos(a) * r, prison.y + y, prison.z + Math.sin(a) * r);
  const facing = () => Math.atan2(-Math.cos(captive.yaw), -Math.sin(captive.yaw));   // Winkel, in den er blickt
  const intro = fin => {
    scripted = true; const n = NC, step1 = 2.1 / n, F = FIRST, fl = link(F), yaw = placeAtHill();
    for (const o of [rider, dragon]) o.pos.y = G(o.pos.x, o.pos.z);
    rider.g.position.copy(rider.pos); rider.g.rotation.y = rider.yaw; rider.g.visible = true;
    for (const l of linkOf) { l.show = 0; l.u.grow.value = 0; l.glow = 0; l.hitAt = 0; }
    for (const s of shields) s.pow = s.powT = 0;
    captive.bow = 0; captive.fly = 0; captive.struggle = 1; captive.look = 0;
    const T1 = 4.3;
    Cine.play([
      { d: T1, fi: .5, fo: .25, wide: 1.75, say: 'Der Orden hält ihn in Ketten.',
        ini() { wyrmRoar(.8); },
        upd(dt, t, u) {
          linkOf.forEach((l, i) => { const s = .5 + ringOrder.indexOf(i) * step1, g = sat((t - s) / .55); l.u.grow.value = g; l.fx = 1; if (g >= 1 && !l.show) { l.show = 1; clank(); shake = .3; captive.struggle = 1; const p = postTip[i]; for (let k = 0; k < 10; k++) fire.emit(p.x, p.y, p.z, rnd(-9, 9), rnd(2, 14), rnd(-9, 9), rnd(.4, .9), 1.4, .3, FIRE_V, FIRE_V1, 1, { drag: 1, rise: -14 }); } });
          captive.struggle = t < 2.9 ? .75 + .25 * Math.sin(t * 9) : Math.max(0, captive.struggle - dt * 1.4); captive.bow = eio((t - 2.7) / 1.1); captive.gape = t < 1.4 ? sat(t * 3) : Math.max(0, captive.gape - dt * 2); if (t > .15 && t < 1.2) plume();
        },
        cam(u, t, c) { const a = facing() + .5 - u * .35; at(c, a, 64 - 6 * eio(u), 30 + 5 * u); c.l.set(prison.x, prison.y + 15 - 3 * eio(u), prison.z); c.fov = 50; } },
      { d: 3.4, fo: .25, say: 'Jeder Stützpunkt hält eine Kette.',
        ini() { F.shield && (F.shield.fx = 1); },
        upd(dt, t, u) { for (const l of linkOf) l.fx = l === fl ? 1 : 0; if (F.shield && t > 1.7 && !F.shield.powT) { F.shield.powT = 1; F.shield.flash = 1; sfx.tone(140, 420, 1.1, 'sine', .14); } captive.bow = 1; captive.struggle = 0; },
        cam(u, t, c) {
          const e = eio(u), dx = F.x - prison.x, dz = F.z - prison.z, L = Math.hypot(dx, dz), fx = dx / L, fz = dz / L, h = F.d.h;
          c.p.set(prison.x - fx * 60 - fz * 55 + (fx * (L - 115 - h * .5) + fz * 21) * e, prison.y + 58 + (F.base + Math.max(66, h * .7 + 26) - prison.y - 58) * e, prison.z - fz * 60 + fx * 55 + (fz * (L - 115 - h * .5) - fx * 21) * e);
          const q = sat(u * 1.5); c.l.set(prison.x + dx * (.25 + .75 * q), prison.y + 40 + (F.base + h * .5 - prison.y - 40) * q, prison.z + dz * (.25 + .75 * q)); c.fov = 54; } },
      { d: 3.9, say: 'Fang hier an.',
        ini() { F.shield && (F.shield.fx = 0, F.shield.pow = 1); for (const s of shields) if (s !== F.shield) s.powT = S.les ? 1 : .28; camYaw = yaw; camPitch = .16; },
        upd(dt, t) { for (const l of linkOf) l.fx = l === fl ? 1 : 0; if (t > 1.1 && !this.r) { this.r = 1; sfx.tone(210, 130, .7, 'sawtooth', .09); } },
        cam(u, t, c) {
          const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw), y = rider.pos.y, e = eio((t - .3) / 3.3), po = camera.aspect < 1;
          const bk = po ? 17 : 15; c.p.set(rider.pos.x - fx * bk + rx * (po ? 3 : 4), y + 6.6, rider.pos.z - fz * bk + rz * (po ? 3 : 4)); c.l.set(rider.pos.x + fx * 60 + rx * 3, y + 7, rider.pos.z + fz * 60 + rz * 3);
          /* weich in die Spielkamera hinein */
          const cp = Math.cos(camPitch); vA1.set(rider.pos.x + rx * .45, y + 1.72, rider.pos.z + rz * .45); vA2.set(fx * cp, -Math.sin(camPitch), fz * cp);
          camR = camDist; c.p.lerp(sA.copy(vA1).addScaledVector(vA2, -camDist), e); c.l.lerp(sB.copy(vA1).addScaledVector(vA2, 60), e); c.fov = 52 + 8 * e; } }
    ], () => { sync(); for (const l of linkOf) l.fx = 0; fin && fin(); });
    Cine.back = 'foot';
  };

  /* ---------- Woher kommt der Schild? Einmal zeigen: Kuppel, Band, Kristall ---------- */
  const showWard = t => {
    const s = t.shield, w = t.ward; if (!s || !w || w.dead) return; S.shown = true;
    /* freie Sicht auf den Kristall suchen */
    const gy = G(w.px, w.pz); let ang = 0, bs = -1e9;
    for (let k = 0; k < 24; k++) { const q = k / 24 * Math.PI * 2; let c = 0; for (let r = 3; r <= 19; r += 2) { const x = w.px + Math.cos(q) * r, z = w.pz + Math.sin(q) * r; if (surfaceH(x, z) < gy + 2.5 + r * .4) c++; else break; } const v = c * 3 + Math.cos(q - Math.atan2(w.pz - t.z, w.px - t.x)); if (v > bs) { bs = v; ang = q; } }
    const me = (mode === 'fly' ? dragon.pos : rider.pos).clone(), a0 = Math.atan2(me.z - t.z, me.x - t.x), h = t.base + t.d.h * .5, r0 = s.a + 62, lk0 = [camYaw, camPitch, aimPitch];
    const P0 = new R.Vector3(t.x + Math.cos(a0) * r0, h + 30, t.z + Math.sin(a0) * r0), P1 = new R.Vector3(w.px + Math.cos(ang) * 14, gy + 8.5, w.pz + Math.sin(ang) * 14), L0 = new R.Vector3(t.x, h, t.z), L1p = new R.Vector3(w.px, gy + 3.4, w.pz);
    Cine.play([
      { d: 2.5, fi: .25, say: 'Der Schild hält dein Feuer ab.', ini() { s.fx = 1; s.flash = 1; sfx.tone(180, 420, .9, 'sine', .12); }, upd(dt, q) { if (q > .5 && !this.r) { this.r = 1; vA1.copy(P0).sub(L0).normalize(); shieldHit(s, s.x + vA1.x * s.a, h, s.z + vA1.z * s.a); } }, cam(u, q, c) { c.p.copy(P0); c.l.copy(L0); c.fov = 52; } },
      { d: 4, fo: .25, say: 'Er kommt aus diesem Kristall. Lande dort und schalte ihn aus.', upd(dt, q) { s.flash = Math.max(s.flash, .5 + .5 * Math.sin(q * 5)); }, cam(u, q, c) { const e = eio(q / 1.9); c.p.lerpVectors(P0, P1, e); c.p.y += Math.sin(e * Math.PI) * 16; c.l.lerpVectors(L0, L1p, eio(q / 1.4)); c.fov = 52; } }
    ], () => { s.fx = 0; [camYaw, camPitch, aimPitch] = lk0; breather(3); });
  };

  /* ---------- Eine Kette reißt ---------- */
  const chainCut = (t, opens) => {
    const l = link(t); if (!l || !l.alive) return;
    const go = () => {
      if (mode !== 'foot' && mode !== 'fly') { snap(t); return; }
      const a = Math.atan2(t.z - prison.z, t.x - prison.x), side = Math.cos(a - facing()) > .2 ? .75 : 1.25;
      const left = linkOf.reduce((q, w) => q + w.alive, 0) - 1;
      const shots = [{ d: 3.1, fi: .25, fo: .25, wide: 1.75, say: `Eine Kette gerissen! Noch ${left}.`,
        ini() { captive.g.visible = captive.ready; captive.struggle = .3; captive.bow = .15 + .8 * (linkOf.reduce((q, w) => q + w.alive, 0)) / NC; },
        upd(dt, s) { if (s > .45 && l.alive) { snap(t); clank(1.4); sfx.boom(.5, 1500, .5); shake = .4; const p = postTip[linkOf.indexOf(l)]; for (let k = 0; k < 26; k++) fire.emit(p.x, p.y, p.z, rnd(-12, 12), rnd(2, 20), rnd(-12, 12), rnd(.5, 1.2), 1.8, .3, FIRE_V, FIRE_V1, 1, { drag: 1, rise: -16 }); } if (s > .7 && !this.r) { this.r = 1; wyrmRoar(.55); } if (s > .6 && s < 1.9) { captive.struggle = 1; captive.gape = Math.min(1, captive.gape + dt * 4); } else captive.gape = Math.max(0, captive.gape - dt * 2); },
        cam(u, s, c) { at(c, a - side + u * .22, 62, 30 + u * 3); c.l.set(prison.x + Math.cos(a) * 9, prison.y + 14, prison.z + Math.sin(a) * 9); c.fov = 52; } }];
      /* nach dem Lehrstück: die Stadt öffnet sich, alle Kuppeln flammen auf */
      if (opens) shots.push({ d: 4, fi: .25, fo: .25, say: 'Jetzt die anderen.',
        ini() { sfx.tone(90, 260, 1.6, 'sine', .14); },
        upd(dt, s) { linkOf.forEach(q => { q.fx = q.alive ? 1 : 0; }); shields.forEach((h, k) => { if (!h.w.dead && s > .5 + k * .22 && !h.lit) { h.lit = 1; h.fx = 1; h.flash = 1; sfx.tone(300 + k * 60, 600 + k * 80, .4, 'sine', .05); } }); },
        cam(u, s, c) { const [x, z] = CITY.center, b = facing() + u * .5; c.p.set(x - Math.cos(b) * 440, prison.y + 160, z - Math.sin(b) * 440); c.l.set(x, prison.y + 10, z); c.fov = 58; } });
      const lk0 = [camYaw, camPitch, aimPitch];
      Cine.play(shots, () => { captive.gape = 0; for (const q of linkOf) q.fx = 0; for (const h of shields) h.fx = 0; [camYaw, camPitch, aimPitch] = lk0; if (l.alive) snap(t); breather(opens ? 7 : 4); });
    };
    setTimeout(go, 1300);
  };

  /* ---------- Finale: frei! Beide Drachen fliegen zusammen davon ---------- */
  const finale = () => {
    const l = linkOf.find(q => q.alive), keep = { p: dragon.pos.clone(), y: dragon.yaw, st: dragon.state, rv: rider.g.visible };
    const [cx, cz] = CITY.center, R0 = 330, base = Math.max(G(cx, cz), prison.y) + 128; let asked = false;
    const stay = () => { Cine.ride = false; dragon.pos.copy(keep.p); dragon.yaw = keep.y; dragon.state = keep.st; dragon.roll = dragon.pitch = 0; dragon.vel.set(0, 0, 0); dragon.speed = 0; rider.g.visible = keep.rv; sync(); captive.gone = true; };
    scripted = true;
    Cine.play([
      { d: 3.6, fi: .3, wide: 1.75,
        upd(dt, s) { if (s > .5 && l && l.alive) { snap(l.t); clank(1.5); sfx.boom(.8, 1500, .8); shake = .6; for (let k = 0; k < 70; k++) fire.emit(ringC.x, ringC.y, ringC.z, rnd(-22, 22), rnd(-6, 22), rnd(-22, 22), rnd(.7, 1.7), 2.2, .3, FIRE_V, FIRE_V1, 1, { drag: 1, rise: -12 }); }
          captive.bow = Math.max(0, captive.bow - dt * .5); captive.struggle = s > .6 ? Math.min(1, captive.struggle + dt * 2) : .2; if (s > 1.4) { if (!this.r) { this.r = 1; wyrmRoar(1); } captive.gape = 1; if (s < 3.2) plume(); } },
        cam(u, s, c) { at(c, facing() + .55 - u * .3, 62, 16 + 16 * u); c.l.set(prison.x, prison.y + 17, prison.z); c.fov = 52; } },
      { d: 3, fo: .3, wide: 1.75,
        ini() { sfx.boom(.7, 300, 1.2); shake = .3; },
        upd(dt, s, u) { captive.gape = Math.max(0, captive.gape - dt * 2); captive.struggle = 0; captive.fly = eio(s / .8); const e = u * u, f = captive.yaw; captive.g.position.set(prison.x - Math.sin(f) * e * 70, prison.y + 4 + eio(s / 1.4) * 14 + e * 95, prison.z - Math.cos(f) * e * 70); captive.g.rotation.x = .32 * eio(s); if (s < 1) for (let k = 0; k < 3; k++) { const a = rnd(0, 6.28); smoke.emit(prison.x + Math.cos(a) * 14, prison.y + 1, prison.z + Math.sin(a) * 14, Math.cos(a) * 16, 2, Math.sin(a) * 16, 1.6, 4, 16, [.6, .55, .5], [.75, .7, .65], .5, { drag: 1.4 }); } },
        cam(u, s, c) { at(c, facing() + .75 + u * .25, 84 + 26 * u, 34 + 10 * u); c.l.copy(captive.g.position); c.l.y += 7 - 2 * u; c.fov = 58; } },
      { d: 6, fi: .3, hold: true,
        ini() { Cine.ride = true; crown.visible = crownG.visible = false; captive.gape = 0; captive.struggle = 0; captive.bow = 0; dragon.state = 'ridden'; dragon.hover = 0; dragon.landing = false; rider.g.visible = false; captive.g.scale.setScalar(1.35); this.a = facing() - 1; if (l && l.alive) snap(l.t); },
        upd(dt, s) {
          const a = this.a += dt * .11, tx = -Math.sin(a), tz = Math.cos(a), yaw = Math.atan2(-tx, -tz), bob = Math.sin(s * .9) * 3;
          dragon.pos.set(cx + Math.cos(a) * R0, base + bob, cz + Math.sin(a) * R0); dragon.yaw = yaw; dragon.roll = -.16; dragon.pitch = Math.cos(s * .9) * .06; dragon.speed = 36; dragon.fwd.set(tx, 0, tz); dragon.vel.copy(dragon.fwd).multiplyScalar(36);
          const b = a - .035, r = R0 + 27; captive.fly = 1; captive.g.position.set(cx + Math.cos(b) * r, base + 5 - bob, cz + Math.sin(b) * r); captive.g.rotation.set(Math.sin(s * .8) * .05, Math.atan2(Math.sin(b), -Math.cos(b)), -.12, 'YXZ'); captive.g.visible = true; captive.look = -.3 * Math.sin(s * .5);
          if (s > 3.4 && !asked) { asked = true; winDialog(); } else if (asked && !dlgOpen && !leaving) { stay(); Cine.end(); }
        },
        cam(u, s, c) { const po = camera.aspect < 1, b = this.a + (po ? .15 : .11) - .03 * Math.sin(s * .15), r = R0 - 14 - 12 * Math.cos(s * .12); c.p.set(cx + Math.cos(b) * r, base + 7, cz + Math.sin(b) * r); c.l.set(cx + Math.cos(this.a - .01) * (R0 + 12), base + (po ? -4 : 2), cz + Math.sin(this.a - .01) * (R0 + 12)); c.fov = 56; } }
    ], () => { Cine.ride = false; });
  };
  return { sync, update, intro, chainCut, finale, shatter, bounce, repel, snap, showWard };
})();
