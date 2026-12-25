/* Drache 3D – Flammen mit eigener Form (Laden: Flamme).
   Getroffen wird immer mit denselben unsichtbaren Teilchen wie beim normalen Feuer, alle Flammen sind also gleich stark.
   Sichtbar sind stattdessen echte Teile (Schwarm: viele kleine 3D-Körper in einem Zeichenaufruf), Bänder (Blitz, Spirale) und Lichtpunkte.
   Nichts blitzt oder springt: alle Bewegungen laufen weich ineinander. */

/* ---------- Lichtpunkte: 0 weicher Schein, 1 Funkeln, 2 Ring, 3 Schneeflocke ---------- */
let magPS = null;
const mag = (kind, ...a) => {
  if (!magPS) {
    magPS = new PS(coarse ? 420 : 700, true); const m = magPS.m; m.uniforms.scale = smoke.m.uniforms.scale; m.defines = {};
    m.vertexShader = 'attribute float size;attribute vec4 col;attribute vec2 ag;varying vec4 vC;varying float vK;varying vec2 vR;uniform float scale;void main(){vC=col;vK=floor(ag.y);float f=fract(ag.y),a=f*6.283+ag.x*(f-.5)*2.;vR=vec2(cos(a),sin(a));vec4 mv=modelViewMatrix*vec4(position,1.);float s=size*scale/-mv.z;vC.a*=clamp(s/2.5,0.,1.);gl_PointSize=clamp(s,2.5,420.);gl_Position=projectionMatrix*mv;}';
    m.fragmentShader = `varying vec4 vC;varying float vK;varying vec2 vR;
void main(){ vec2 p=gl_PointCoord-.5; float d=length(p)*2.; if(d>1.||vC.a<.003) discard; vec2 q=vec2(p.x*vR.x-p.y*vR.y,p.x*vR.y+p.y*vR.x)*2.; float a;
  if(vK<.5) a=exp(-d*d*3.5)*(1.-d);
  else if(vK<1.5){ vec2 b=abs(q); a=(exp(-b.x*16.)*exp(-b.y*3.2)+exp(-b.y*16.)*exp(-b.x*3.2)+exp(-d*7.)*.9)*(1.-d); }
  else if(vK<2.5) a=smoothstep(.6,.86,d)*smoothstep(1.,.9,d);
  else { float w=atan(q.y,q.x), k=mod(w+.5236,1.0472)-.5236; vec2 r=d*vec2(cos(k),abs(sin(k))); float arm=smoothstep(.07,.02,r.y), tw=smoothstep(.06,.02,abs(r.y-(r.x-.42)*.7))*step(.42,r.x)*step(r.x,.72); a=max(arm,tw)*smoothstep(1.,.86,d); }
  gl_FragColor=vec4(pow(vC.rgb,vec3(2.2))*1.7,vC.a*a); }`;
  }
  const i = magPS.i; magPS.emit(...a); magPS.A[i * 2 + 1] = kind + Math.random() * .99;
};

/* ---------- Schwarm: viele gleiche Körper ----------
   o: g Schwerkraft, drag Bremse, dir 1 = Längsachse in Flugrichtung, land 'steckt' | 'huepft' | 'klatsch' | 'liegt', on(e, h) beim Aufkommen */
const fLin = h => new THREE.Color(h).convertSRGBToLinear();
const fQ = new THREE.Quaternion(), fV = new THREE.Vector3(), fV2 = new THREE.Vector3(), fS = new THREE.Vector3(), fM = new THREE.Matrix4(), fY = new THREE.Vector3(0, 1, 0);
class Schwarm {
  constructor(geo, mat, max, o = {}) {
    this.max = coarse ? Math.ceil(max * .75) : max; this.i = 0; this.o = o; this.n = 0; this.f = 0;
    this.a = Array.from({ length: this.max }, () => ({ l: 0, L: 1, age: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), ax: new THREE.Vector3(), w: 0, s: new THREE.Vector3(), st: 0, c: [1, 1, 1], u: null, k: 0 }));
    const m = this.m = new THREE.InstancedMesh(geo, mat, this.max); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 3).fill(1), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.count = 0; m.frustumCulled = false; m.layers.set(1); if (mat.transparent) m.renderOrder = 3; scene.add(m);
  }
  emit(p, v, life, sx, sy, sz, c, st = 0) {
    const e = this.a[this.i]; this.i = (this.i + 1) % this.max; e.p.copy(p); e.v.copy(v); e.l = e.L = life; e.age = 0; e.s.set(sx, sy, sz); e.c = c; e.st = st; e.u = null;
    e.ax.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); e.w = rnd(3, 8); e.q.setFromAxisAngle(e.ax, rnd(0, 6.283)); e.k = rnd(0, 6.283); return e;
  }
  update(dt) {
    const { o, m } = this, C = m.instanceColor.array; let n = 0; this.f++;
    for (let i = 0; i < this.max; i++) {
      const e = this.a[i]; if (e.l <= 0) continue; e.l -= dt; e.age += dt; if (e.l <= 0) { if (o.end) o.end(e); continue; }
      if (e.st === 0) {
        const dr = Math.exp(-(o.drag || 0) * dt); e.v.multiplyScalar(dr); e.v.y -= (o.g || 0) * dt; e.p.addScaledVector(e.v, dt);
        if (o.dir) { fV.copy(e.v).normalize(); e.q.setFromUnitVectors(fY, fV).multiply(fQ.setFromAxisAngle(fY, e.k + e.age * e.w)); } else if (e.w) e.q.premultiply(fQ.setFromAxisAngle(e.ax, e.w * dt));
        if (o.land && (i + this.f) % 2 === 0) { const h = surfaceH(e.p.x, e.p.z); if (e.p.y < Math.max(h, .1)) this.ground(e, h); if (e.l <= 0) continue; }
      }
      const t = e.age / .09, g = (t < 1 ? t * (2 - t) : 1) * Math.min(1, e.l / (o.out || .22)); let x = e.p.x, y = e.p.y, z = e.p.z;
      if (o.each) o.each(e, dt);
      if (e.u) { const r = e.R * Math.min(1, e.age * 2.6), a = e.k + 6 * (1 - Math.exp(-1.5 * e.age)); x += (e.u.x * Math.cos(a) + e.U.x * Math.sin(a)) * r; y += (e.u.y * Math.cos(a) + e.U.y * Math.sin(a)) * r; z += (e.u.z * Math.cos(a) + e.U.z * Math.sin(a)) * r; }
      const f = o.puff ? 1 + e.age * o.puff : 1; fM.compose(fV.set(x, y, z), e.q, fS.set(e.s.x * g * f, e.s.y * (o.flat ? Math.min(1, e.l * 2) : g * f), e.s.z * g * f)); fM.toArray(m.instanceMatrix.array, n * 16);
      C[n * 3] = e.c[0]; C[n * 3 + 1] = e.c[1]; C[n * 3 + 2] = e.c[2]; if (o.cool) { const q = Math.pow(e.l / e.L, 1.6); for (let k = 0; k < 3; k++) C[n * 3 + k] *= q; }
      n++;
    }
    m.count = n; if (n || this.n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } this.n = n;
  }
  ground(e, h) {
    const o = this.o, sea = h < .1; if (sea) { e.l = 0; if (Math.random() < .3) smoke.emit(e.p.x, .5, e.p.z, 0, 4, 0, .8, 1.5, 5, [.9, .95, 1], [.8, .9, 1], .4, { drag: 1 }); return; }
    if (e.u) { e.p.x += (e.u.x * Math.cos(e.k + 6)) * e.R * .5; e.u = null; }
    if (o.land === 'huepft') { if (h - e.p.y < 3) e.p.y = h + .05; e.v.y = Math.abs(e.v.y) * .5 + 2; e.v.x *= .6; e.v.z *= .6; if (h - e.p.y > 3) e.l = Math.min(e.l, .2); }
    else if (o.land === 'klatsch') { if (h - e.p.y < 3) { e.p.y = h; o.on(e); } e.l = 0; }
    else { e.st = 1; if (h - e.p.y < 3) e.p.y = h + (o.land === 'liegt' ? .08 : 0); e.l = e.L = Math.min(e.l + 1, o.stay || 1.6); if (o.land === 'liegt') e.q.setFromAxisAngle(fY, e.k); }
  }
}
/* Teile zu einem Körper mit Farben je Ecke zusammensetzen (Naht aus kleider.js) */
const fKoerper = fn => { const N = new Naht(); fn((geo, p, o) => N.add('x', 'x', geo, p, o)); const L = [...N.m.values()][0], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(L.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(L.col, 3)); g.setIndex(L.ix); return g; };
/* Material mit Eigenleuchten in der Farbe des Teils; rim: heller Rand, code: eigener Zusatz (vFp = Ort am Teil) */
const fStoff = (o, glow = .3, rim = 0, code = '') => { const m = new THREE.MeshStandardMaterial(Object.assign({ envMapIntensity: 1, roughness: .4, metalness: 0 }, o)); m.onBeforeCompile = sh => {
  sh.vertexShader = 'varying vec3 vFp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFp = position;');
  sh.fragmentShader = 'varying vec3 vFp;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ float rm = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0); vec3 vc = vColor.rgb; totalEmissiveRadiance += vc * (${glow.toFixed(3)} + rm * ${rim.toFixed(3)}); ${code} }`); }; m.customProgramCacheKey = () => 'flamme|' + glow + '|' + rim + '|' + code; return m; };

/* ---------- Bänder: Blitz (0) und Spirale (1) von A nach B, ganz auf der Grafikkarte ---------- */
const bandU = () => ({ A: { value: new THREE.Vector3() }, B: { value: new THREE.Vector3() }, U: { value: new THREE.Vector3() }, W: { value: new THREE.Vector3() }, uT: { value: 0 }, amp: { value: 1 }, wid: { value: 1 }, on: { value: 0 }, c0: { value: new THREE.Color(1, 1, 1) }, c1: { value: new THREE.Color(.2, .4, 1) } });
const band = (mode, strands, seg) => {
  const pos = [], br = [], ix = []; for (const [id, par, t0, len, n] of strands.map((s, i) => [i, s[0], s[1], s[2], s[3] || seg])) { const b = pos.length / 3; for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { pos.push(i / n, s, id); br.push(par, t0, len); } for (let i = 0; i < n; i++) { const a = b + i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('br', new THREE.Float32BufferAttribute(br, 3)); g.setIndex(ix);
  const u = bandU(), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ defines: { MODE: mode }, uniforms: u, transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 br; uniform vec3 A, B, U, W; uniform float uT, amp, wid, on; varying float vS; varying float vT; varying float vI;
float hs(float n){ return fract(sin(n) * 43758.5453); }
float jn(float x, float s){ float c = floor(x), f = fract(x), ti = uT * 5.0 + s * .37, a = floor(ti), b = smoothstep(0.0, 1.0, fract(ti)); a = mod(a, 97.0);
  float p = mix(hs(c * 12.7 + s * 78.2 + a * 3.17), hs(c * 12.7 + s * 78.2 + mod(a + 1.0, 97.0) * 3.17), b), q = mix(hs(c * 12.7 + 12.7 + s * 78.2 + a * 3.17), hs(c * 12.7 + 12.7 + s * 78.2 + mod(a + 1.0, 97.0) * 3.17), b); return mix(p, q, f) * 2.0 - 1.0; }
#if MODE == 0
vec3 mainP(float t, float s){ float L = length(B - A), e = smoothstep(0.0, .12, t) * (1.0 - .55 * smoothstep(.75, 1.0, t)), k = L / 9.0; vec3 E = B + (U * jn(.5, s + 31.0) + W * jn(.5, s + 47.0)) * amp * 1.3;
  return mix(A, E, t) + (U * (jn(t * k, s) + jn(t * k * 2.7, s + 3.0) * .42 + jn(t * k * 6.0, s + 5.0) * .14) + W * (jn(t * k, s + 9.0) + jn(t * k * 2.7, s + 13.0) * .42 + jn(t * k * 6.0, s + 15.0) * .14)) * e * amp; }
vec3 pt(float t){ if (br.x < 0.0) return mainP(t, position.z * 7.0); vec3 o = mainP(br.y, br.x * 7.0), ax = normalize(B - A); float s = position.z * 7.0, a = 6.283 * jn(.5, s + 71.0), l = br.z * length(B - A); vec3 d = normalize(ax + (U * cos(a) + W * sin(a)) * .9);
  return o + d * l * t + (U * jn(t * 4.0, s) + W * jn(t * 4.0, s + 9.0) + (U * jn(t * 10.0, s + 2.0) + W * jn(t * 10.0, s + 4.0)) * .4) * amp * .42 * t; }
float wd(float t){ return br.x < 0.0 ? 1.0 - .45 * t : .55 * (1.0 - t); }
#else
vec3 pt(float t){ float L = length(B - A), a = position.z * 6.283 / 3.0 + t * L * .22 - uT * 7.0, r = amp * (.35 + 1.0 * t) * smoothstep(0.0, .1, t); return mix(A, B, t) + (U * cos(a) + W * sin(a)) * r; }
float wd(float t){ return .5 + .5 * t; }
#endif
void main(){ float t = position.x; vec4 p = viewMatrix * vec4(pt(t), 1.0), q = viewMatrix * vec4(pt(min(1.0, t + .012)), 1.0), r = viewMatrix * vec4(pt(max(0.0, t - .012)), 1.0); vec2 d = q.xy / -q.z - r.xy / -r.z; d = length(d) > 1e-6 ? normalize(d) : vec2(1.0, 0.0);
  float w = max(wid * wd(t), -p.z * .006) * on; p.xy += vec2(-d.y, d.x) * w * position.y; vS = position.y; vT = t; vI = br.x < 0.0 ? 1.0 : .7 * (1.0 - t * .6); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform vec3 c0, c1; uniform float on; varying float vS; varying float vT; varying float vI; void main(){ float x = abs(vS), g = pow(1.0 - x, 2.4), k = smoothstep(.26, .08, x); gl_FragColor = vec4(c1 * g * 1.1 + c0 * k * 1.7, 1.0) * on * vI * smoothstep(1.0, .93, vT * float(MODE)); }` }));
  m.frustumCulled = false; m.renderOrder = 4; m.layers.set(1); m.visible = false; scene.add(m); return { m, u };
};
/* runder Schein an Maul und Ziel */
let fTex = null;
const schein = c => { if (!fTex) { const q = document.createElement('canvas'); q.width = q.height = 64; const x = q.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(.6, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); fTex = new THREE.CanvasTexture(q); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fTex, color: new THREE.Color(...c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.layers.set(1); s.visible = false; s.renderOrder = 4; scene.add(s); return s; };

/* ---------- Die Formen ----------
   strahl(E): E.o Maul, E.d Richtung, E.k Drachengröße, E.sp Tempo, E.al eigener Schwung, E.b Ende des Strahls, E.dt Zeit */
const fA = new THREE.Vector3(), fB = new THREE.Vector3(), fU = new THREE.Vector3(), fW = new THREE.Vector3();
const oft = (E, rate, fn) => { let n = E.dt * rate * (coarse ? .8 : 1); while (n > 0) { if (Math.random() < n) fn(); n--; } };
const flug = (E, jit, k = 1) => { const s = (E.sp + rnd(0, 18)) * k + E.al; return fV2.set(E.d.x * s + rnd(-jit, jit), E.d.y * s + rnd(-jit, jit), E.d.z * s + rnd(-jit, jit)); };
const quer = (d, u, w) => { u.set(d.z, 0, -d.x); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize(); w.crossVectors(d, u).normalize(); };
const streu = (s, up = .2) => fV2.set(rnd(-1, 1), rnd(-.4, 1) + up, rnd(-1, 1)).normalize().multiplyScalar(s * rnd(.4, 1));
const nahe = (p, r) => fA.set(p.x + rnd(-r, r), p.y + rnd(-r, r), p.z + rnd(-r, r));
const FORMEN = {
  /* Kirschblüten wirbeln in einer Spirale und bleiben liegen */
  bluete: { init() {
      const pet = (() => { const p = [], ix = [], c = [], W = [.06, .30, .42, .34, .10]; W.forEach((w, j) => { const z = j / 4; for (const s of [-1, 0, 1]) { p.push(s * w, .16 * s * s + .26 * z * z - .05, z - .5); const k = .55 + .45 * z; c.push(1, k * (s ? 1 : .82), k * (s ? 1 : .9)); } }); for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { const a = j * 3 + i; ix.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; })();
      const blo = fKoerper(add => { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832; add(pet, [Math.sin(a) * .42, 0, Math.cos(a) * .42], { r: [0, a, 0], s: [.9, .9, .8], c: [1, .62, .78] }); } add(KF.ball, [0, .04, 0], { s: [.12, .09, .12], c: [1, .75, .15] }); });
      const m = fStoff({ vertexColors: true, side: 2, roughness: .75 }, .28); this.p = new Schwarm(pet, m, 330, { g: 3.2, drag: 1.15, land: 'liegt', stay: 1.8, out: .4 }); this.b = new Schwarm(blo, m, 46, { g: 3, drag: 1.0, land: 'liegt', stay: 2.2, out: .4 }); return [this.p, this.b]; },
    C: [[1, .78, .88], [1, .55, .74], [1, .92, .95], [.98, .40, .62]],
    wirbel(e, E, r) { quer(E.d, fU, fW); e.u = (e.u0 || (e.u0 = new THREE.Vector3())).copy(fU); e.U = (e.U0 || (e.U0 = new THREE.Vector3())).copy(fW); e.R = r; },
    strahl(E) { const k = E.k; oft(E, 150, () => { const s = rnd(.9, 1.6) * k; this.wirbel(this.p.emit(E.o, flug(E, 5, 1.15), rnd(1.6, 2.5), s, s, s, this.C[Math.random() * 4 | 0]), E, rnd(.8, 3.4) * k); });
      oft(E, 15, () => { const s = rnd(1.0, 1.7) * k; this.wirbel(this.b.emit(E.o, flug(E, 4, 1.15), rnd(1.6, 2.4), s, s, s, this.C[Math.random() * 3 | 0]), E, rnd(.6, 2.6) * k); });
      oft(E, 46, () => { flug(E, 6); mag(0, E.o.x, E.o.y, E.o.z, fV2.x, fV2.y, fV2.z, rnd(.5, .8), 2 * k, 10 * k, [1, .6, .8], [1, .2, .5], .26, { drag: .5 }); }); },
    hit(p, k) { for (let i = 0; i < 9; i++) { const s = rnd(.7, 1.2) * k; this.p.emit(nahe(p, 1), streu(15), rnd(1, 1.9), s, s, s, this.C[i % 4]); } mag(0, p.x, p.y, p.z, 0, 2, 0, .5, 5 * k, 11 * k, [1, .6, .8], [1, .2, .5], .5); },
    ball() { const g = new THREE.Group(), q = this.b.m; for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(q.geometry, this.kb || (this.kb = fStoff({ vertexColors: true, side: 2, roughness: .75, color: new THREE.Color(1, .42, .62) }, .12))), a = i * 2.4, y = 1 - (i + .5) / 9 * 2, r = Math.sqrt(1 - y * y); m.position.set(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(1.3); m.quaternion.setFromUnitVectors(fY, m.position.clone().normalize()); m.scale.setScalar(2); g.add(m); } return g; } },
  /* Kristallsplitter, die stecken bleiben, und Frostnebel */
  eis: { init() { const g = new THREE.CylinderGeometry(.16, .20, .62, 6, 1).toNonIndexed(), sp = new THREE.ConeGeometry(.16, .42, 6, 1).toNonIndexed(), fu = new THREE.ConeGeometry(.20, .16, 6, 1).toNonIndexed(); sp.translate(0, .52, 0); fu.rotateX(Math.PI); fu.translate(0, -.39, 0); const pos = [g, sp, fu].map(q => [...q.attributes.position.array]).flat(), q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.computeVertexNormals(); q.translate(0, .3, 0);
      this.gm = fStoff({ color: 0xffffff, roughness: .05, metalness: .15, envMapIntensity: 2.0, flatShading: true }, .20, 1.1); this.s = new Schwarm(q, this.gm, 230, { g: 7, drag: .35, dir: 1, land: 'steckt', stay: 1.9, out: .35 }); return [this.s]; },
    C: [[.42, .78, 1], [.66, .92, 1], [.25, .60, .98], [.86, .97, 1]],
    strahl(E) { const k = E.k; oft(E, 78, () => { const l = rnd(1.3, 3.1) * k, w = l * rnd(.55, .95); this.s.emit(nahe(E.o, .3), flug(E, 8), rnd(.7, 1.05), w, l, w, this.C[Math.random() * 4 | 0]); });
      oft(E, 42, () => { flug(E, 7, .9); smoke.emit(E.o.x, E.o.y, E.o.z, fV2.x, fV2.y, fV2.z, rnd(.5, .85), 1.4 * k, rnd(7, 11) * k, [.92, .98, 1], [1, 1, 1], .34, { drag: .7, fin: .12 }); });
      oft(E, 60, () => { flug(E, 10); mag(3, E.o.x, E.o.y, E.o.z, fV2.x, fV2.y, fV2.z, rnd(.6, 1), .7 * k, 1.5 * k, [.85, .96, 1], [.4, .75, 1], .9, { drag: .6 }); }); },
    hit(p, k) { for (let i = 0; i < 5; i++) { const l = rnd(2.4, 5.2) * k, e = this.s.emit(nahe(p, 1.2), fV2.set(0, 0, 0), rnd(1.5, 2.3), l * .8, l, l * .8, this.C[i % 4], 1); e.q.setFromUnitVectors(fY, fV.set(rnd(-1, 1), rnd(.2, 1.1), rnd(-1, 1)).normalize()); } for (let i = 0; i < 6; i++) { streu(12); mag(3, p.x, p.y, p.z, fV2.x, fV2.y, fV2.z, rnd(.5, 1), 1 * k, 1.6 * k, [.9, .97, 1], [.4, .75, 1], 1, { drag: 1, rise: -6 }); } smoke.emit(p.x, p.y, p.z, 0, 2, 0, .9, 4 * k, 12 * k, [.85, .95, 1], [.95, .98, 1], .4, { fin: .1 }); },
    ball() { const g = new THREE.Group(), m = fStoff({ color: fLin(0x5ab8f8), roughness: .05, metalness: .15, envMapIntensity: 2, flatShading: true, vertexColors: false }, 0, 0); m.onBeforeCompile = () => {}; m.emissive.setRGB(.01, .08, .2); for (let i = 0; i < 16; i++) { const q = new THREE.Mesh(this.s.m.geometry, m), a = i * 2.4, y = 1 - (i + .5) / 16 * 2, r = Math.sqrt(1 - y * y); q.quaternion.setFromUnitVectors(fY, fV.set(Math.cos(a) * r, y, Math.sin(a) * r)); q.scale.set(2.2, 2.2 + 1.8 * hsh(i), 2.2); g.add(q); } return g; } },
  /* dicke Schwaden, Blasen und Schleim */
  gift: { init() { this.b = new Schwarm(new THREE.SphereGeometry(.5, 16, 12), fStoff({ transparent: true, depthWrite: false, roughness: .04, envMapIntensity: 1.6 }, .12, .9, 'diffuseColor.a = mix(.16, .95, rm);'), 60, { g: -5, drag: .9, out: .05, end: e => { mag(2, e.p.x, e.p.y, e.p.z, 0, 0, 0, .28, e.s.x * 1.0, e.s.x * 1.9, [.8, 1, .4], [.3, .9, .2], .9); } });
      this.p = lache({ roughness: .06, envMapIntensity: 1.6 }, .12, 60, 2.6); this.t = new Schwarm(KF.ball, fStoff({ roughness: .06, envMapIntensity: 1.6 }, .16, .4), 90, { g: 22, drag: .25, dir: 1, land: 'klatsch', on: e => { const s = e.s.x * rnd(4, 7); this.p.emit(e.p, fV2.set(0, 0, 0), rnd(1.6, 2.6), s, s * .5, s, e.c, 1).q.setFromAxisAngle(fY, e.k); } }); return [this.b, this.p, this.t]; },
    C: [[.34, .80, .06], [.50, .92, .10], [.22, .62, .10], [.55, .18, .75]],
    strahl(E) { const k = E.k; oft(E, 80, () => { flug(E, 8, .92); const v = Math.random() < .2; smoke.emit(E.o.x, E.o.y, E.o.z, fV2.x, fV2.y, fV2.z, rnd(.7, 1.1), 1.8 * k, rnd(9, 15) * k, v ? [.62, .30, .78] : [.66, .92, .16], v ? [.34, .14, .46] : [.16, .42, .08], .56, { drag: .55, rise: 3, fin: .08 }); });
      oft(E, 24, () => { const s = rnd(.9, 2.6) * k; this.b.emit(E.o, flug(E, 11, .8), rnd(.6, 1.3), s, s, s, this.C[Math.random() * 2 | 0]).w = 0; });
      oft(E, 48, () => { const s = rnd(.16, .38) * k; this.t.emit(E.o, flug(E, 9, .95), 1.4, s, s * rnd(1.4, 2.4), s, this.C[Math.random() < .15 ? 3 : Math.random() * 3 | 0]); }); },
    hit(p, k) { for (let i = 0; i < 5; i++) { const s = rnd(.2, .4) * k; this.t.emit(nahe(p, 1), streu(16, .5), 1.4, s, s * 1.6, s, this.C[i % 3]); } const s = rnd(1.2, 2.4) * k; this.b.emit(nahe(p, 2), fV2.set(0, 3, 0), rnd(.6, 1.2), s, s, s, this.C[0]).w = 0; smoke.emit(p.x, p.y, p.z, 0, 3, 0, 1.2, 5 * k, 15 * k, [.6, .88, .2], [.16, .4, .08], .55, { fin: .1 }); },
    ball() { const g = new THREE.Group(), a = new THREE.MeshStandardMaterial({ color: fLin(0x58c010), roughness: .05, envMapIntensity: 1.4, emissive: fLin(0x2a7a04) }), n = [[0, 0, 0, 1.9], [1.3, .6, .3, .9], [-1.1, -.9, .6, 1.0], [.3, 1.4, -.8, .8], [-.5, .4, 1.5, .7], [.6, -1.4, -.6, .8], [-1.2, .8, -.8, .7]]; for (const [x, y, z, r] of n) { const m = new THREE.Mesh(KF.ball, a); m.position.set(x, y, z); m.scale.setScalar(r); g.add(m); } return g; } },
  /* glühende Brocken, zähe Tropfen, Lachen, die abkühlen */
  lava: { init() { const crack = 'vec3 q = vFp * 7.0; q += .7 * sin(q.yzx * 1.7 + 1.3); float c = min(min(abs(sin(q.x)), abs(sin(q.y + 1.1))), abs(sin(q.z + 2.3))); float g = smoothstep(.42, .02, c); totalEmissiveRadiance = mix(vec3(.07, .006, .0), vec3(2.4, .55, .05), g); diffuseColor.rgb *= 1.0 - g;';
      this.r = new Schwarm(aFORM.rocks[1], fStoff({ color: 0x1c1210, roughness: .9, flatShading: true }, 0, 0, crack), 90, { g: 13, drag: .15, land: 'klatsch', on: e => this.platsch(e.p, e.s.x) }); this.p = lache({ color: 0x140c0a, roughness: .7 }, 1.0, 80, 2.6, { cool: 1 }); this.t = new Schwarm(KF.ball, fStoff({ color: 0x301206, roughness: .5 }, .85), 110, { g: 24, drag: .2, dir: 1, land: 'klatsch', on: e => { const s = e.s.x * rnd(3, 5); this.p.emit(e.p, fV2.set(0, 0, 0), rnd(1.4, 2.4), s, s * .4, s, [1.5, .34, .03], 1).q.setFromAxisAngle(fY, e.k); } }); return [this.r, this.p, this.t]; },
    platsch(p, s) { this.p.emit(p, fV2.set(0, 0, 0), rnd(2, 3), s * 1.7, s * .8, s * 1.7, [1.5, .36, .03], 1).q.setFromAxisAngle(fY, rnd(0, 6)); for (let i = 0; i < 3; i++) { const q = rnd(.14, .3) * s; this.t.emit(p, streu(11, .8), 1.3, q, q * 1.5, q, [1.4, .42, .05]); } if (Math.random() < .5) smoke.emit(p.x, p.y + 1, p.z, 0, 5, 0, 1.4, 2 * s, 7 * s, [.2, .16, .15], [.42, .4, .38], .4, { rise: 2, fin: .15 }); },
    strahl(E) { const k = E.k; oft(E, 38, () => { const s = rnd(.9, 2.3) * k, v = flug(E, 6, .96); v.y += 4.5; this.r.emit(E.o, v, 1.7, s, s, s, [1, 1, 1]); });
      oft(E, 62, () => { const s = rnd(.14, .36) * k, v = flug(E, 9, .95); v.y += 4; this.t.emit(E.o, v, 1.4, s, s * rnd(1.5, 3), s, [1.5, rnd(.3, .6), .05]); });
      oft(E, 85, () => { flug(E, 6); fire.emit(E.o.x, E.o.y, E.o.z, fV2.x, fV2.y, fV2.z, rnd(.4, .6), 1.5 * k, rnd(5, 8) * k, [1, .6, .18], [.75, .07, .01], .5, { drag: .5, rise: 5 }); });
      oft(E, 12, () => { flug(E, 6, .8); smoke.emit(E.o.x, E.o.y, E.o.z, fV2.x, fV2.y, fV2.z, 1.1, 2 * k, 9 * k, [.22, .17, .15], [.4, .37, .35], .35, { drag: .8, rise: 6, fin: .3 }); }); },
    hit(p, k) { this.platsch(p, rnd(1.4, 2.4) * k); for (let i = 0; i < 6; i++) { streu(16, .6); fire.emit(p.x, p.y, p.z, fV2.x, fV2.y, fV2.z, rnd(.5, 1), .8, .2, [1, .8, .35], [1, .2, .02], 1, { drag: .6, rise: -9 }); } },
    ball() { const m = new THREE.Mesh(aFORM.rocks[1], fStoff({ color: 0x1c1210, roughness: .9, flatShading: true, vertexColors: true }, 0, 0, 'vec3 q = vFp * 8.0; q += .7 * sin(q.yzx * 1.7 + 1.3); float c = min(min(abs(sin(q.x)), abs(sin(q.y + 1.1))), abs(sin(q.z + 2.3))); float g = smoothstep(.42, .02, c); totalEmissiveRadiance = mix(vec3(.16, .012, .0), vec3(2.6, .72, .07), g); diffuseColor.rgb = vec3(.01) * (1.0 - g);')); if (!m.geometry.attributes.color) m.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(m.geometry.attributes.position.count * 3).fill(1), 3)); m.scale.setScalar(4.6); const g = new THREE.Group(); g.add(m); return g; } },
  /* verästelte Blitze, die sich winden */
  blitz: { init() { const S = [[-1, 0, 1], [-1, 0, 1], [-1, 0, 1]]; if (!coarse) S.push([-1, 0, 1]); for (let i = 0; i < 8; i++) S.push([i % 3, .16 + .1 * i, .16 + .1 * hsh(i * 3), 10]); this.b = band(0, S, 34); this.b.u.c0.value.setRGB(.85, .95, 1); this.b.u.c1.value.setRGB(.16, .34, 1); this.a = schein([.35, .55, 1]); this.z = schein([.4, .6, 1]); return []; },
    strahl(E) { const k = E.k; oft(E, 55, () => { const t = Math.random(); fA.lerpVectors(E.o, E.b, t); streu(9); mag(1, fA.x + rnd(-2, 2) * k, fA.y + rnd(-2, 2) * k, fA.z + rnd(-2, 2) * k, fV2.x, fV2.y, fV2.z, rnd(.3, .7), 1.5 * k, .4 * k, [.9, .96, 1], [.3, .5, 1], .9, { drag: 1 }); });
      oft(E, 45, () => { streu(20, .4); mag(1, E.b.x, E.b.y, E.b.z, fV2.x, fV2.y, fV2.z, rnd(.4, .9), 1.9 * k, .4 * k, [1, 1, 1], [.4, .6, 1], 1, { drag: .8, rise: -14 }); }); },
    lage(a, A, B, k) { const u = this.b.u; this.b.m.visible = a > .01; u.on.value = a; u.A.value.copy(A); u.B.value.copy(B); fV.subVectors(B, A).normalize(); quer(fV, u.U.value, u.W.value); u.uT.value = T; u.amp.value = 2.3 * k; u.wid.value = .85 * k; punkt(this.a, a, A, 5 * k); punkt(this.z, a * .9, B, 11 * k); },
    hit(p, k) { for (let i = 0; i < 9; i++) { streu(18, .4); mag(1, p.x, p.y, p.z, fV2.x, fV2.y, fV2.z, rnd(.4, .9), 1.8 * k, .4, [1, 1, 1], [.4, .6, 1], 1, { drag: .8, rise: -14 }); } smoke.emit(p.x, p.y, p.z, 0, 4, 0, 1.2, 2 * k, 9 * k, [.35, .36, .42], [.55, .55, .6], .35, { rise: 2, fin: .15 }); },
    ball() { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(.55, .85, 1.7) })); g.add(m); const l = new THREE.MeshBasicMaterial({ color: new THREE.Color(.12, .3, 1.5) }); for (let i = 0; i < 9; i++) { const a = i * 2.4, p = [[0, 1.2, 0], [.5, 2.0, .2], [-.1, 2.5, .3], [.4, 3.3, -.1]], q = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(v => new THREE.Vector3(...v)), false, 'catmullrom', 0), 9, .11, 4), l); q.rotation.set(a, i * 1.3, a * .7); g.add(q); } return g; } },
  /* Sterne, die taumeln und hüpfen */
  stern: { init() { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832 + Math.PI / 2, r = i % 2 ? .21 : .48; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } const g = new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: true, bevelThickness: .06, bevelSize: .05, bevelSegments: 1, curveSegments: 1 }); g.translate(0, 0, -.035); g.deleteAttribute('uv'); this.g = g;
      this.s = new Schwarm(g, fStoff({ roughness: .22, metalness: .55, envMapIntensity: 1.5 }, .75, .5), 120, { g: 15, drag: .3, land: 'huepft', out: .3, each: (e, dt) => { if (Math.random() < dt * 9) mag(1, e.p.x, e.p.y, e.p.z, rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), rnd(.4, .7), e.s.x * .9, .2, [1, .97, .8], [1, .7, .25], .8); } }); return [this.s]; },
    C: [[1, .62, .06], [1, .72, .14], [1, .88, .55], [.98, .32, .48], [.36, .62, 1]],
    strahl(E) { const k = E.k; oft(E, 44, () => { const s = rnd(1.0, 2.4) * k, v = flug(E, 8); v.y += 4; this.s.emit(E.o, v, rnd(1.1, 1.8), s, s, s, this.C[Math.random() * 5 | 0]); });
      oft(E, 70, () => { flug(E, 6); mag(1, E.o.x, E.o.y, E.o.z, fV2.x, fV2.y, fV2.z, rnd(.5, .85), 1.5 * k, 2.8 * k, [1, .96, .75], [1, .62, .2], .85, { drag: .5 }); });
      oft(E, 60, () => { flug(E, 4); mag(0, E.o.x, E.o.y, E.o.z, fV2.x, fV2.y, fV2.z, rnd(.45, .7), 2 * k, 9 * k, [1, .82, .4], [1, .45, .12], .34, { drag: .5 }); }); },
    hit(p, k) { for (let i = 0; i < 4; i++) { const s = rnd(.8, 1.5) * k; this.s.emit(nahe(p, 1), streu(17, .8), rnd(.9, 1.5), s, s, s, this.C[Math.random() * 5 | 0]); } for (let i = 0; i < 6; i++) { streu(14); mag(1, p.x, p.y, p.z, fV2.x, fV2.y, fV2.z, rnd(.4, .9), 2 * k, .4, [1, .97, .8], [1, .6, .2], 1, { drag: 1 }); } },
    ball() { const m = new THREE.Mesh(this.g, new THREE.MeshStandardMaterial({ color: fLin(0xffa812), metalness: .55, roughness: .22, envMapIntensity: 1.3, emissive: fLin(0xc86a04) })); m.scale.setScalar(5.6); const g = new THREE.Group(); g.add(m); return g; } },
  /* kleine Geister mit Totenkopf und Schweif */
  geist: { init() { const W = [.62, 1, .92], K = [.0, .012, .015], E = [1, 1, .7];
      const g = fKoerper(add => { add(KF.ball, [0, .14, -.04], { s: [.42, .40, .46], c: W }); add(KF.ball, [0, -.10, .10], { s: [.31, .24, .33], c: W }); add(KF.ball, [0, -.37, .10], { s: [.23, .11, .27], c: W }); add(KF.ball, [0, -.27, .16], { s: [.20, .06, .24], c: K }); for (const d of [1, -1]) { add(KF.ball, [d * .165, .05, .335], { s: [.125, .14, .10], c: K }); add(KF.ball, [d * .165, .04, .41], { s: [.045, .05, .04], c: E }); add(KF.ball, [d * .30, -.06, .20], { s: [.10, .08, .14], c: W }); } add(KF.gem, [0, -.09, .425], { s: [.045, .07, .04], c: K }); for (let i = -2; i <= 2; i++) add(KF.box, [i * .068, -.245, .385 - Math.abs(i) * .018], { s: [.05, .075, .04], c: W }), add(KF.box, [i * .062, -.325, .345 - Math.abs(i) * .016], { s: [.046, .06, .04], c: W }); });
      this.s = new Schwarm(g, fStoff({ vertexColors: true, roughness: .45 }, .55, .8), 44, { drag: .3, out: .3, each: (e, dt) => { const k = e.s.x; e.p.x += Math.sin(e.age * 7 + e.k) * dt * 5 * k; e.p.y += Math.cos(e.age * 6 + e.k) * dt * 5 * k; if (Math.random() < dt * 20) fire.emit(e.p.x, e.p.y, e.p.z, e.v.x * .45, e.v.y * .45 + 1, e.v.z * .45, rnd(.35, .6), 1.7 * k, .5 * k, [.35, .95, .8], [.02, .42, .36], .55, { drag: 1 }); fQ.setFromUnitVectors(aBK, fV.subVectors(camera.position, e.p).normalize()); e.q.slerp(fQ, Math.min(1, dt * 3)); } }); this.g = g; return [this.s]; },
    C: [[.42, 1, .86], [.55, 1, .75], [.40, .86, 1]],
    strahl(E) { const k = E.k; oft(E, 17, () => { const s = rnd(1.7, 3.0) * k, e = this.s.emit(E.o, flug(E, 10, .8), rnd(1, 1.4), s, s, s, this.C[Math.random() * 3 | 0]); e.w = 0; e.q.setFromUnitVectors(aBK, fV.subVectors(camera.position, e.p).normalize()); });
      oft(E, 95, () => { flug(E, 7); fire.emit(E.o.x, E.o.y, E.o.z, fV2.x, fV2.y, fV2.z, rnd(.45, .75), 1.5 * k, rnd(6, 10) * k, [.30, .85, .70], [.0, .36, .36], .42, { drag: .5, rise: 4 }); }); },
    hit(p, k) { const s = rnd(1.6, 2.6) * k, e = this.s.emit(p, fV2.set(rnd(-3, 3), 9, rnd(-3, 3)), 1.2, s, s, s, this.C[0]); e.w = 0; for (let i = 0; i < 5; i++) fire.emit(p.x + rnd(-2, 2), p.y, p.z + rnd(-2, 2), rnd(-3, 3), rnd(6, 13), rnd(-3, 3), rnd(.6, 1.1), 2.4 * k, .6, [.6, 1, .9], [0, .45, .4], .9, { drag: .8 }); },
    ball() { const m = new THREE.Mesh(this.g, new THREE.MeshStandardMaterial({ vertexColors: true, color: fLin(0x7af0d4), roughness: .45, emissive: fLin(0x0a5a4a) })); m.scale.setScalar(4.2); m.userData.schau = 1; const g = new THREE.Group(); g.add(m); return g; } },
  /* gebündelter Strahl mit Spirale und laufenden Ringen */
  sonne: { init() { this.h = band(1, [[-1, 0, 1], [-1, 0, 1], [-1, 0, 1]], 90); this.h.u.c0.value.setRGB(1, .93, .6); this.h.u.c1.value.setRGB(1, .42, .04);
      const cg = new THREE.CylinderGeometry(1, .42, 1, 28, 10, true); cg.translate(0, .5, 0); this.u = { uT: { value: 0 }, on: { value: 0 }, uNz: WU.uNz, len: { value: 10 } };
      const mk = f => { const m = new THREE.Mesh(cg, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: 0, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 vN; varying vec3 vP; varying vec2 vU2; void main(){ vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); vP = -p.xyz; vU2 = uv; gl_Position = projectionMatrix * p; }', fragmentShader: `uniform float uT, on, len; uniform sampler2D uNz; varying vec3 vN; varying vec3 vP; varying vec2 vU2; void main(){ float f = abs(dot(normalize(vN), normalize(vP))), y = vU2.y, e = smoothstep(0.0, .05, y) * smoothstep(1.0, .86, y); float n = texture2D(uNz, vec2(vU2.x * 2.0, y * len * .02 - uT * .9)).r; ${f} }` })); m.frustumCulled = false; m.renderOrder = 4; m.layers.set(1); m.visible = false; scene.add(m); return m; };
      this.k = mk('float a = smoothstep(.1, .85, f); gl_FragColor = vec4(mix(vec3(1.0, .62, .12), vec3(1.0, .96, .78), a) * (1.1 + n * .5), 1.0) * a * e * on;'); this.m = mk('float a = pow(f, 2.2) * (.35 + n * .75); gl_FragColor = vec4(vec3(1.0, .40, .05) * 1.1, 1.0) * a * e * on;');
      this.r = new Schwarm(new THREE.TorusGeometry(.5, .035, 8, 40).rotateX(Math.PI / 2), fStoff({ color: 0x301000, roughness: .4 }, 2.2), 26, { drag: 0, out: .25, dir: 1, puff: 2.4 }); this.a = schein([1, .72, .28]); this.z = schein([1, .66, .22]); return [this.r]; },
    strahl(E) { const k = E.k, L = E.o.distanceTo(E.b); oft(E, 8, () => { const s = 1.7 * k; this.r.emit(E.o, fV2.copy(E.d).multiplyScalar(E.sp * .8 + E.al), Math.min(1.1, L / (E.sp * .8 + E.al) + .12), s, s, s, [1, .55, .10]).w = 0; });
      oft(E, 60, () => { streu(17, .4); mag(1, E.b.x, E.b.y, E.b.z, fV2.x, fV2.y, fV2.z, rnd(.4, .9), 1.7 * k, .4, [1, .97, .8], [1, .55, .12], 1, { drag: .8, rise: -10 }); });
      oft(E, 26, () => { streu(8, .6); mag(0, E.b.x, E.b.y, E.b.z, fV2.x, fV2.y, fV2.z, rnd(.4, .7), 3 * k, 10 * k, [1, .8, .4], [1, .35, .05], .5, { drag: 1 }); }); },
    lage(a, A, B, k) { const u = this.h.u, L = A.distanceTo(B); this.h.m.visible = this.k.visible = this.m.visible = a > .01; this.u.on.value = u.on.value = a; this.u.uT.value = u.uT.value = T; this.u.len.value = L; u.A.value.copy(A); u.B.value.copy(B); fV.subVectors(B, A).normalize(); quer(fV, u.U.value, u.W.value); u.amp.value = 1.7 * k; u.wid.value = .34 * k; fQ.setFromUnitVectors(fY, fV); for (const [m, r] of [[this.k, .62], [this.m, 1.9]]) { m.position.copy(A); m.quaternion.copy(fQ); m.scale.set(r * k * a, L, r * k * a); } punkt(this.a, a, A, 7 * k); punkt(this.z, a, B, 11 * k); },
    hit(p, k) { mag(2, p.x, p.y, p.z, 0, 0, 0, .5, 3 * k, 12 * k, [1, .85, .5], [1, .4, .05], .8); for (let i = 0; i < 5; i++) { streu(18, .5); mag(1, p.x, p.y, p.z, fV2.x, fV2.y, fV2.z, rnd(.5, .9), 1.8 * k, .4, [1, .97, .8], [1, .5, .1], 1, { drag: .8, rise: -10 }); } },
    ball() { const g = new THREE.Group(), l = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, .42, .04) }); g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.05, .28) }))); for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(this.r.m.geometry, l); m.scale.setScalar(5 + i * .9); m.rotation.set(i * 1.05, 0, i * 1.9); g.add(m); } return g; } }
};
/* Lache am Boden: unregelmäßige, gewölbte Scheibe */
let fLache = null;
const lache = (o, glow, max, stay, x = {}) => { if (!fLache) { const g = KF.lathe([[0, .16], [.35, .15], [.7, .10], [.92, .04], [1, -.02]].reverse(), 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + .16 * Math.sin(a * 3 + 1) + .10 * Math.sin(a * 5 + 2.2); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } g.computeVertexNormals(); fLache = g; } return new Schwarm(fLache, fStoff(Object.assign({ side: 2 }, o), glow), max, Object.assign({ out: .7, stay, flat: 1 }, x)); };
const punkt = (s, a, p, r) => { s.visible = a > .01; s.position.copy(p); s.scale.setScalar(r * (.6 + .4 * a)); s.material.opacity = a; };

/* ---------- Steuerung ---------- */
const Flamme = {
  id: '', f: null, amt: 0, live: 0, A: new THREE.Vector3(), B: new THREE.Vector3(), k: 1, trag: [], cd: 0,
  E: { o: new THREE.Vector3(), d: new THREE.Vector3(), b: new THREE.Vector3() },
  wear(id) { const f = FORMEN[id] || null; if (this.f && this.f !== f && this.f.lage) this.f.lage(0, this.A, this.B, 1); if (this.f !== f) this.amt = 0; this.f = f; this.id = f ? id : ''; if (f && !f.sw) { f.sw = f.init(); if (f.C) f.C = f.C.map(c => c.map(v => Math.pow(v, 2.2))); } },
  /* ein Bild lang speien; dmg: Teilchen, die treffen (genau so viele und so schnell wie beim normalen Feuer) */
  strahl(o, d, dt, k, sp, al, reach, dmg, fp) {
    const E = this.E, k0 = k; if (dmg) k *= fp ? 2.1 : 1.8; E.o.copy(o); E.d.copy(d); E.dt = dt; E.k = k; E.sp = sp; E.al = al; E.b.copy(o).addScaledVector(d, reach); this.live = .06; this.A.copy(o); this.B.copy(E.b); this.k = k; this.f.strahl(E); k = k0;
    if (dmg) for (let i = 0; i < 11; i++) if (Math.random() < dt * 30) { const s = sp + rnd(0, 25) + al, q = fire.emit(o.x, o.y, o.z, d.x * s + rnd(-7, 7), d.y * s + rnd(-7, 7), d.z * s + rnd(-7, 7), rnd(.6, .95) * (fp ? 1.1 : .82), 0, 0, DF0, DF1, 0, { drag: .45, rise: 6, dmg: 1 }); this.trag.push(q); }
  },
  ball() { if (!this.f) return null; const g = new THREE.Group(), q = this.f.ball(); g.add(q); g.userData.dreh = q; return g; },
  schweif(q, dt) { const E = this.E; E.o.copy(q); E.d.set(0, 1, 0); E.dt = dt * .35; E.k = Math.max(1, D.size) * .8; E.sp = 3; E.al = 0; E.b.copy(q); this.f.strahl(E); },
  knall(p) { if (!this.f) return false; const k = Math.max(1, D.size) * 1.5; for (let i = 0; i < 7; i++) this.f.hit(fB.set(p.x + rnd(-6, 6), p.y + rnd(0, 5), p.z + rnd(-6, 6)), k); mag(0, p.x, p.y + 2, p.z, 0, 3, 0, .6, 16, 46, DF0, DF1, .8); smoke.emit(p.x, p.y + 2, p.z, 0, 5, 0, 1.8, 8, 26, SM0, SM1, .35, { rise: 3, fin: .15 }); return true; },
  update(dt) {
    /* verbrauchte Trefferteilchen: dort entsteht die Wirkung */
    this.cd -= dt; for (let i = this.trag.length - 1; i >= 0; i--) { const q = this.trag[i]; if (q.dmg && q.l > 0) continue; if (!q.dmg && q.l > 0 && this.f && this.cd <= 0) { this.cd = .085; this.f.hit(fB.set(q.x, q.y, q.z), this.k); } this.trag[i] = this.trag[this.trag.length - 1]; this.trag.pop(); }
    this.live -= dt; this.amt += ((this.live > 0 ? 1 : 0) - this.amt) * Math.min(1, dt * (this.live > 0 ? 9 : 12)); if (this.amt < .01) this.amt = 0;
    if (this.f && this.f.lage) this.f.lage(this.amt, this.A, this.B, this.k);
    for (const b of balls) { const q = b.m.userData.dreh; if (q) { q.rotation.y += dt * 5; q.rotation.x += dt * 2.2; } }
    for (const k in FORMEN) if (FORMEN[k].sw) for (const s of FORMEN[k].sw) if (s.n || k === this.id) s.update(dt);
    if (magPS) magPS.update(dt);
  }
};
Flamme.wear(P.wear.flame);
