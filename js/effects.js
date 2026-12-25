/* Drache 3D – Partikel, Laternen, Möwen, Tageszeit */

/* ---------- Partikel ---------- */
const PVS = 'attribute float size;attribute vec4 col;varying vec4 vC;uniform float scale;void main(){vC=col;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*scale/-mv.z;gl_Position=projectionMatrix*mv;}';
const PFS = 'varying vec4 vC;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.05,d);gl_FragColor=vec4(pow(vC.rgb,vec3(2.2)),vC.a*a);}';
/* Flammen und Rauch: jedes Teilchen ist eine Zunge, die mit dem Alter vom Rand her zerfressen wird (statt runder Lichtpunkte) */
const FVS = 'attribute float size;attribute vec4 col;attribute vec2 ag;varying vec4 vC;varying vec2 vA;varying vec2 vR;uniform float scale;void main(){vC=col;vA=ag;float a=ag.y*6.283+ag.x*(ag.y-.5)*3.;vR=vec2(cos(a),sin(a));vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=min(size*scale/-mv.z,900.);gl_Position=projectionMatrix*mv;}';
const FFS = `uniform sampler2D uNz;varying vec4 vC;varying vec2 vA;varying vec2 vR;
void main(){
  vec2 p=gl_PointCoord-.5;float d=length(p)*2.;if(d>1.)discard;
  vec2 q=vec2(p.x*vR.x-p.y*vR.y,p.x*vR.y+p.y*vR.x);
  vec3 n=texture2D(uNz,q*.42+vA.y*vec2(7.3,3.1)+vec2(0.,vA.x*.12)).rgb;
  float nn=n.r*.55+n.g*.45,t=vA.x;
#ifdef FIRE
  float body=(1.-d*d)*1.25+(nn-.5)*1.9;
  float a=smoothstep(t*.95+.05,t*.95+.42,body);
  float hot=smoothstep(.55,1.5,body-t*.7);
  vec3 c=pow(vC.rgb,vec3(2.2));float w=smoothstep(-.05,.22,vC.r-vC.b);c=mix(c*mix(vec3(.82),vec3(1.,.72,.5),w),c*1.25+mix(c*.55+vec3(.08),vec3(.5,.26,.05),w)*(1.-t),hot);
  gl_FragColor=vec4(c*1.6,vC.a*a*.46);
#else
  float body=(1.-d*d)*1.1+(nn-.5)*1.5;
  float a=smoothstep(t*.45,t*.45+.7,body);
  float lit=.72+.55*smoothstep(.5,-.5,p.y+(nn-.5)*.7);
  gl_FragColor=vec4(pow(vC.rgb,vec3(2.2))*lit,vC.a*a);
#endif
}`;
class PS {
  constructor(max, add) {
    this.max = max; this.i = 0; this.a = [];
    for (let k = 0; k < max; k++) this.a.push({ l: 0 });
    const g = this.g = new R.BufferGeometry();
    this.P = new Float32Array(max * 3); this.C = new Float32Array(max * 4); this.S = new Float32Array(max); this.A = new Float32Array(max * 2);
    for (let k = 0; k < max; k++) this.A[k * 2 + 1] = Math.random();
    g.setAttribute('position', new R.BufferAttribute(this.P, 3)); g.setAttribute('col', new R.BufferAttribute(this.C, 4)); g.setAttribute('size', new R.BufferAttribute(this.S, 1)); g.setAttribute('ag', new R.BufferAttribute(this.A, 2));
    this.m = new R.ShaderMaterial({ defines: add ? { FIRE: 1 } : {}, uniforms: { scale: { value: 400 }, uNz: WU.uNz }, vertexShader: FVS, fragmentShader: FFS, transparent: true, depthWrite: false, blending: add ? R.AdditiveBlending : R.NormalBlending });
    const o = new R.Points(g, this.m); o.frustumCulled = false; o.renderOrder = add ? 3 : 2; o.layers.set(1); scene.add(o);
  }
  emit(x, y, z, vx, vy, vz, life, s0, s1, c0, c1, a0, o) {
    const p = this.a[this.i]; this.i = (this.i + 1) % this.max;
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.l = p.L = life; p.s0 = s0; p.s1 = s1; p.c0 = c0; p.c1 = c1; p.a0 = a0;
    p.drag = o && o.drag || 0; p.rise = o && o.rise || 0; p.dmg = o && o.dmg || 0; p.fin = o && o.fin || 0;
    return p;
  }
  update(dt) {
    const { P, C: Cc, S } = this;
    for (let k = 0; k < this.max; k++) {
      const p = this.a[k];
      if (p.l <= 0) { S[k] = 0; continue; }
      p.l -= dt; if (p.l <= 0) { S[k] = 0; continue; }
      const t = 1 - p.l / p.L, dr = Math.exp(-p.drag * dt);
      p.vx *= dr; p.vy = p.vy * dr + p.rise * dt; p.vz *= dr;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      P[k * 3] = p.x; P[k * 3 + 1] = p.y; P[k * 3 + 2] = p.z;
      const a = p.c0, b = p.c1;
      Cc[k * 4] = a[0] + (b[0] - a[0]) * t; Cc[k * 4 + 1] = a[1] + (b[1] - a[1]) * t; Cc[k * 4 + 2] = a[2] + (b[2] - a[2]) * t;
      Cc[k * 4 + 3] = p.a0 * (1 - t) * (p.fin ? Math.min(1, t / p.fin) : 1);
      S[k] = p.s0 + (p.s1 - p.s0) * t; this.A[k * 2] = t;
    }
    const at = this.g.attributes; at.ag.needsUpdate = at.position.needsUpdate = at.col.needsUpdate = at.size.needsUpdate = true;
  }
}
const fire = new PS(coarse ? 1600 : 2200, true), smoke = new PS(coarse ? 600 : 900, false);
const F0 = [1, .95, .65], F1 = [.9, .14, .02], SM0 = [.2, .18, .17], SM1 = [.5, .48, .46], F0b = [1, .62, .18];
const BR0 = [...F0], BR1 = [...F1];   // Farbe brennender Häuser (richtet sich nach der gekauften Flamme)
const burst = (x, y, z, n, spd, big) => {
  for (let i = 0; i < n; i++) {
    const v = new R.Vector3(rnd(-1, 1), rnd(-.3, 1), rnd(-1, 1)).normalize().multiplyScalar(spd * rnd(.3, 1));
    fire.emit(x, y, z, v.x, v.y, v.z, rnd(.5, 1.1), big ? 4 : 2, big ? 14 : 6, F0, F1, 1, { drag: 2, rise: 6 });
    if (i % 2) smoke.emit(x, y, z, v.x * .5, v.y * .5 + 3, v.z * .5, rnd(1.5, 3), 5, big ? 26 : 12, SM0, SM1, .55, { drag: 1.2, rise: 4, fin: .15 });
  }
};
/* Laternen (leuchten nachts) */
const lanterns = (() => {
  for (const k of CITY.lanternAt) for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28, r = 30; const x = LM[k][0] + Math.cos(a) * r, z = LM[k][1] + Math.sin(a) * r; if (H(x, z) > 1) lanternPos.push(x, G(x, z) + 4, z); }
  const n = lanternPos.length / 3, g = new R.BufferGeometry();
  const cs = new Float32Array(n * 4), sz = new Float32Array(n).fill(5);
  for (let i = 0; i < n; i++) cs.set([1, .72, .35, 0], i * 4);
  g.setAttribute('position', new R.Float32BufferAttribute(lanternPos, 3)); g.setAttribute('col', new R.BufferAttribute(cs, 4)); g.setAttribute('size', new R.BufferAttribute(sz, 1));
  const m = new R.ShaderMaterial({ uniforms: { scale: { value: 400 } }, vertexShader: PVS, fragmentShader: PFS, transparent: true, depthWrite: false, blending: R.AdditiveBlending });
  const o = new R.Points(g, m); o.frustumCulled = false; o.layers.set(1); scene.add(o);
  return { o, g, cs, n, m, set(a) { for (let i = 0; i < n; i++) cs[i * 4 + 3] = a; g.attributes.col.needsUpdate = true; } };
})();

/* ---------- Möwen ---------- */
const gulls = [];
{
  const gg = new R.BufferGeometry();
  gg.setAttribute('position', new R.Float32BufferAttribute([0, 0, 0, -1.2, .3, .3, 0, 0, .4, 0, 0, 0, 1.2, .3, .3, 0, 0, .4], 3)); gg.computeVertexNormals();
  const gm = new R.MeshBasicMaterial({ color: 0x2a2a2a, side: R.DoubleSide });
  for (let i = 0; i < 26; i++) { const m = new R.Mesh(gg, gm); m.layers.set(1); scene.add(m); gulls.push({ m, cx: rnd(CITY.gulls[0], CITY.gulls[1]), cz: rnd(CITY.gulls[2], CITY.gulls[3]), r: rnd(20, 70), y: rnd(15, 45), a: rnd(0, 6), s: rnd(.4, .8) * (Math.random() < .5 ? 1 : -1) }); }
}

/* ---------- Tageszeit ---------- */
/* Farbstimmung über den Tag: Stützpunkte über der Sonnenhöhe y, dazwischen weich gemischt.
   zen/hor Himmel, fog Dunst (Bildfarbe), sun Licht, si Stärke, hs/hg/hi Himmelslicht oben/unten/Stärke, cl/cd Wolken hell/dunkel */
const MOOD = [
  { y: -.3, zen: [.006, .012, .034], hor: [.022, .038, .075], fog: [.02, .034, .066], sun: [.62, .74, .98], si: .62, hs: [.42, .56, .92], hg: [.1, .1, .13], hi: .62, cl: [.05, .065, .1], cd: [.018, .024, .042] },
  { y: -.06, zen: [.03, .05, .14], hor: [.42, .2, .2], fog: [.2, .13, .16], sun: [.9, .6, .6], si: .3, hs: [.55, .55, .9], hg: [.2, .15, .15], hi: .75, cl: [.6, .3, .28], cd: [.09, .07, .12] },
  { y: .07, zen: [.09, .16, .36], hor: [1.05, .56, .26], fog: [.56, .34, .2], sun: [1, .55, .27], si: 2.0, hs: [.66, .66, .92], hg: [.32, .22, .15], hi: .7, cl: [1.5, .86, .48], cd: [.3, .22, .28] },
  { y: .3, zen: [.075, .2, .56], hor: [.62, .66, .66], fog: [.44, .46, .47], sun: [1, .83, .58], si: 2.5, hs: [.68, .79, 1], hg: [.36, .28, .18], hi: .85, cl: [1.55, 1.36, 1.12], cd: [.42, .46, .56] },
  { y: .75, zen: [.05, .17, .55], hor: [.4, .6, .84], fog: [.36, .47, .58], sun: [1, .92, .78], si: 2.55, hs: [.68, .82, 1], hg: [.36, .3, .2], hi: .95, cl: [1.6, 1.55, 1.46], cd: [.5, .57, .7] }
];
const mood = {}, V3 = (u, a) => u.setRGB(a[0], a[1], a[2]);
const setSky = dayT => {
  const a = dayT * Math.PI * 2;
  sunDir.set(Math.cos(a), Math.sin(a) * .8, .42).normalize();
  const y = sunDir.y, day = clamp(y * 4 + .35, 0, 1), night = clamp(-y * 5, 0, 1);
  let i = 0; while (i < MOOD.length - 2 && y > MOOD[i + 1].y) i++;
  const A = MOOD[i], B = MOOD[i + 1], t = sstep(clamp((y - A.y) / (B.y - A.y), 0, 1));
  for (const k in A) mood[k] = Array.isArray(A[k]) ? A[k].map((v, q) => lerp(v, B[k][q], t)) : lerp(A[k], B[k], t);
  const u = sky.material.uniforms; u.sun.value.copy(sunDir); if (night > .5) u.sun.value.set(-sunDir.x, Math.max(.35, -sunDir.y), sunDir.z).normalize();
  V3(u.zen.value, mood.zen); V3(u.hor.value, mood.hor); V3(u.clL.value, mood.cl); V3(u.clD.value, mood.cd); V3(u.fogC.value, mood.fog); V3(scene.fog.color, mood.fog);
  V3(u.sunC.value, mood.sun).multiplyScalar(night > .5 ? .12 : clamp(y * 6 + .4, 0, 1)); u.cov.value = CITY.cloud || .5;
  V3(sunL.color, mood.sun); sunL.intensity = mood.si; V3(hemi.color, mood.hs); V3(hemi.groundColor, mood.hg); hemi.intensity = mood.hi;
  WU.uNight.value = clamp(-y * 6 + .35, 0, 1); WU.uCl.value = clamp(y * 5, 0, 1);
  renderer.toneMappingExposure = lerp(.78, 1.25, night);
  stars.material.opacity = night;
  lanterns.set(clamp(-y * 6 + .3, 0, 1));
  const wu = water.material.uniforms; wu.sunDirection.value.copy(u.sun.value); V3(wu.sunColor.value, mood.sun).multiplyScalar(1 - night * .8); wu.waterColor.value.setRGB(.02, .085, .11).multiplyScalar(.25 + day * .9);
  return { day, night };
};
