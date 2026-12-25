/* Drache 3D – Grafik: Qualitätsstufen, Schatten, Himmelslicht, Nachbearbeitung, 3D-Modelle */

/* ---------- Qualität ---------- */
const QUALITY = ['Niedrig', 'Mittel', 'Hoch'];
let quality = coarse ? 1 : 2;
try { const q = localStorage.getItem('drache3d-gfx'); if (q !== null) quality = clamp(+q, 0, 2); } catch (e) {}

/* ---------- Schatten der Sonne, folgen dem Spieler ---------- */
renderer.shadowMap.type = R.PCFSoftShadowMap;
sunL.castShadow = true;
{
  const c = sunL.shadow.camera; c.left = -170; c.right = 170; c.top = 170; c.bottom = -170; c.near = 10; c.far = 1400;
  c.layers.enable(1); sunL.shadow.bias = -.0004; sunL.shadow.normalBias = .5;
}
const L1T = new R.Layers(); L1T.set(1);
for (const o of [water, sky, stars, lanterns.o, dragonShadow]) { o.castShadow = false; o.receiveShadow = false; }
dragon.g.traverse(c => { c.castShadow = true; });
fpHands.traverse(c => { c.castShadow = false; });
for (const t of targets) t.g.traverse(c => { c.castShadow = c.receiveShadow = true; });
for (const c of scene.children) if (c.isGroup && !c.layers.test(L1T)) c.traverse(q => { if (q.isMesh) q.castShadow = q.receiveShadow = true; });
const shadowFocus = new R.Vector3();
const updateShadow = focus => {
  if (!renderer.shadowMap.enabled) return;
  const t = 340 / (quality === 2 ? 2048 : 1024);
  // Tagsüber Sonne, nachts Mond (gespiegelt über den Himmel); in der Dämmerung flach über dem Horizont
  const d = sunDir.y > .02 ? sunDir : sunDir.y < -.12 ? tmpSun.set(-sunDir.x, Math.max(.35, -sunDir.y), sunDir.z).normalize() : tmpSun.set(sunDir.x, .02, sunDir.z).normalize();
  /* Schattenmitte im Lichtraum auf ganze Schatten-Pixel einrasten: Schattenkanten zittern nicht beim Fliegen */
  shU.copy(d).cross(shUp).normalize(); shV.copy(shU).cross(d).normalize();
  const a = Math.round(focus.dot(shU) / t) * t, b = Math.round(focus.dot(shV) / t) * t, c = focus.dot(d);
  shadowFocus.copy(shU).multiplyScalar(a).addScaledVector(shV, b).addScaledVector(d, c);
  sunL.target.position.copy(shadowFocus);
  sunL.position.copy(shadowFocus).addScaledVector(d, 600);
  sunL.castShadow = sunDir.y > -.02 || sunDir.y < -.12;
};
const tmpSun = new R.Vector3(), shU = new R.Vector3(), shV = new R.Vector3(), shUp = new R.Vector3(0, 1, 0);

/* ---------- Himmelslicht: der Himmel spiegelt sich auf allen Oberflächen ---------- */
const pmrem = new R.PMREMGenerator(renderer);
const envScene = new R.Scene(), envSun = new R.Vector3(9, 9, 9);
let envRT = null;
const updateEnv = force => {
  if (!force && envSun.distanceTo(sunDir) < .015) return;
  envSun.copy(sunDir);
  scene.remove(sky); envScene.add(sky); sky.material.uniforms.haze.value = 0;
  const rt = pmrem.fromScene(envScene, 0, 1, 20000);
  envScene.remove(sky); scene.add(sky); sky.material.uniforms.haze.value = 1;
  if (envRT) envRT.dispose();
  envRT = rt; scene.environment = rt.texture;
};

/* ---------- Nachbearbeitung: Leuchten, Farbstimmung, Vignette ---------- */
const composer = new R.EffectComposer(renderer);
/* mit stencilBuffer legt three 24-Bit-Tiefe an (ohne nur 16 Bit): sonst flimmern Flächen, die in der Ferne dicht übereinander liegen */
composer.renderTarget1.stencilBuffer = composer.renderTarget2.stencilBuffer = true;
/* Szene mit 4-facher Kantenglättung und feinen Farbstufen zeichnen (ruhige Kanten, keine Streifen im Himmel).
   Vorher wird geprüft, ob das Gerät das kann; sonst bleibt es beim einfachen Bildspeicher. */
const canMSAA = (() => {
  const gl = renderer.getContext(); if (!renderer.capabilities.isWebGL2) return false;
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return false;
  let ok = false;
  try {
    while (gl.getError()) { /* alte Fehler verwerfen */ }
    const rb = gl.createRenderbuffer(), fb = gl.createFramebuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA16F, 8, 8);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
    ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE && !gl.getError();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindRenderbuffer(gl.RENDERBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteRenderbuffer(rb);
  } catch (e) {}
  renderer.state.reset && renderer.state.reset();
  return ok;
})();
const plainRT = composer.renderTarget2, fineRT = canMSAA ? new R.WebGLMultisampleRenderTarget(8, 8, { minFilter: R.LinearFilter, magFilter: R.LinearFilter, format: R.RGBAFormat, type: R.HalfFloatType, stencilBuffer: true }) : null;
/* Die Szene landet immer in renderTarget2 (gerade Zahl von Tauschvorgängen je Bild) */
const useFine = on => { composer.renderTarget2 = composer.readBuffer = on && fineRT ? fineRT : plainRT; };
composer.addPass(new R.RenderPass(scene, camera));
const bloom = new R.UnrealBloomPass(new R.Vector2(innerWidth / 2, innerHeight / 2), .45, .5, .93);
composer.addPass(bloom);
const grade = new R.ShaderPass({
  uniforms: { tDiffuse: { value: null }, vig: { value: .24 }, sat: { value: 1.1 }, con: { value: 1.06 }, night: { value: 0 }, gold: { value: 1 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float vig,sat,con,night,gold;varying vec2 vUv;
    vec3 srgb(vec3 c){return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
    void main(){
      vec3 c=texture2D(tDiffuse,vUv).rgb;
      float l=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(l),c,sat);
      c*=mix(vec3(1.),mix(vec3(1.03,1.,.965),vec3(.86,.94,1.15),night),gold);
      /* überstrahlte Stellen (Feuer, Sonne) laufen weich nach Weiß aus statt in grelles Gelb zu kippen */
      float m=max(c.r,max(c.g,c.b));if(m>1.)c=mix(c/m,vec3(1.,.97,.88),clamp((m-1.)*.22,0.,.9));
      c=srgb(max(c,0.));
      c=(c-.5)*con+.5;
      float d=distance(vUv,vec2(.5));
      c*=1.-vig*smoothstep(.3,.9,d);
      gl_FragColor=vec4(c,1.);
    }`
});
composer.addPass(grade);
/* Kantenglättung zum Schluss: ruhige Hauskanten, Dächer und Fenster ohne Treppen-Flimmern */
const fxaa = new R.ShaderPass(R.FXAAShader);
composer.addPass(fxaa);
const fxaaSize = () => { const pr = renderer.getPixelRatio(); fxaa.uniforms.resolution.value.set(1 / (innerWidth * pr), 1 / (innerHeight * pr)); };
fxaaSize();

/* Auflösung passt sich an: ruckelt es, wird das Bild etwas gröber gerechnet, bei Luft nach oben wieder feiner.
   Bringt gröber nichts (z. B. Stromsparmodus mit 30 Bildern), bleibt die Schärfe erhalten. */
const dyn = {
  pr: 1, lo: 1, hi: 1, t: 0, n: 0, sum: 0, wait: 3, before: 0, fails: 0, good: 0,
  set(v) { this.pr = Math.min(devicePixelRatio, v); renderer.setPixelRatio(this.pr); composer._pixelRatio = this.pr; composer.setSize(innerWidth, innerHeight); fxaaSize(); },
  reset(q) { const [s, lo, hi] = (coarse ? [[1.1, 1.1, 1.1], [1.7, 1.15, 2.1], [2.1, 1.4, 2.6]] : [[1, 1, 1], [1.5, 1, 1.5], [2, 1, 2]])[q]; this.lo = lo; this.hi = hi; this.fails = this.before = this.good = this.n = this.sum = this.t = 0; this.wait = 3; this.start = s; this.set(s); },
  frame(ms) {
    if (ms > 200 || this.lo === this.hi || this.fails > 1) return;
    this.t += ms / 1000; if (this.wait > 0) { this.wait -= ms / 1000; this.t = 0; return; }
    this.n++; this.sum += ms; if (this.t < 1.5) return;
    const a = this.sum / this.n; this.n = this.sum = this.t = 0;
    if (this.before && a > this.before * .94) { this.fails++; if (this.fails > 1) { this.set(this.start); return; } }
    this.before = 0;
    if (a > 21 && this.pr > this.lo + .01) { this.before = a; this.good = 0; this.wait = .6; this.set(Math.max(this.lo, this.pr * (a > 32 ? .8 : .88))); }
    else if (a < 17.4 && this.pr < Math.min(this.hi, devicePixelRatio) - .01) { if (++this.good > 5) { this.good = -20; this.wait = .6; this.set(Math.min(this.hi, this.pr * 1.1)); } }
  }
};
const applyQuality = q => {
  quality = q;
  try { localStorage.setItem('drache3d-gfx', q); } catch (e) {}
  useFine(q >= 1); dyn.reset(q);
  const on = q >= 1;
  if (renderer.shadowMap.enabled !== on) { renderer.shadowMap.enabled = on; scene.traverse(c => { if (c.material) [].concat(c.material).forEach(m => { m.needsUpdate = true; }); }); }
  const ms = q === 2 ? 2048 : 1024;
  if (sunL.shadow.mapSize.x !== ms) { sunL.shadow.mapSize.set(ms, ms); if (sunL.shadow.map) { sunL.shadow.map.dispose(); sunL.shadow.map = null; } }
  bloom.enabled = on; bloom.strength = q === 2 ? .5 : .4;
};
addEventListener('resize', () => { composer.setSize(innerWidth, innerHeight); fxaaSize(); });

const renderFrame = (focus, night) => {
  updateShadow(focus);
  updateEnv(false);
  grade.uniforms.night.value = night;
  grade.uniforms.gold.value = 1 + clamp(1 - sunDir.y * 4, 0, 1) * (1 - night) * .9;
  composer.render();
};

/* ---------- Eigene 3D-Modelle (assets/*.glb) ----------
   Liegt eine Datei unter der Adresse, ersetzt sie die Bauklotz-Figur. Ohne Datei bleibt alles wie bisher.
   len: Länge im Spiel (Drachenkörper-Einheiten), rotY: Drehung, falls das Modell nicht nach vorn (-Z) schaut,
   mouth/eye: Lage von Maul und Reiter-Kamera, clips: Namen der Animationen (Teile des Namens genügen). */
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
const MODELS = {
  /* Baby-Drache (Stufe 1–3): schaut nach -X, linker Flügel auf +Z, Nicken um Z */
  dragon: {
    url: 'assets/dragon', len: 15, rotY: -Math.PI / 2, ground: 1.55, eye: [0, 8.5, 5.5], seat: [0, 4.9, -0.6], walk: /walk/i,
    mouth: 'bone_10', pitch: Z,
    // [Knochen, Achse, Winkel beim Fliegen, Anteil Flügelschlag]
    wings: [['bone_44', X, -1.2, -1], ['bone_56', X, 1.2, 1], ['bone_44', Y, .25, 0], ['bone_56', Y, -.25, 0]],
    neck: 'bone_1', head: 'tripoHead_2',
    torso: [[0, 2.3, -2.2], [1.8, 2.7, 2.5]], lea: [1.72, 2.05], sat: [1.15, .75, 1.25],
    neckRoot: 'bone_1', headRoot: 'tripoHead_2', tailRoot: 'tripoTail_0', wingRoots: ['bone_44', 'bone_56', 'bone_93'], horns: [[-1.0, 7.8, -5.45], [1.0, 7.85, -5.5]], eyes: [[-.67, 6.72, -6.48, .3], [.66, 6.73, -6.49, .3]], nose: [0, 6.25, -7.4],
    crest: { back: { line: ['tripoSpine_2', 'tripoSpine_3', 'tripoSpine_4', 'tripoTail_0', 'tripoTail_1', 'tripoTail_2', 'tripoTail_3', 'tripoTail_4', 'tripoTail_5', 'tripoTail_6', 'tripoTail_7'], n: 15, from: .35 }, neck: { line: ['tripoHead_2', 'tripoHead_1', 'tripoHead_0', 'bone_1'], n: 7, ref: [0, .45, 1], max: 1.6 }, torso: { line: ['bone_1', 'tripoSpine_0', 'tripoSpine_1', 'tripoSpine_2', 'tripoSpine_3', 'tripoSpine_4'], n: 9, max: 2.4 } },
    spine: { line: ['tripoSpine_2', 'tripoSpine_3', 'tripoSpine_4', 'tripoTail_0', 'tripoTail_1', 'tripoTail_2', 'tripoTail_3', 'tripoTail_4', 'tripoTail_5'], n: 9, from: .35 },
    legs: ['tripo0_Left_Limb_0', 'tripo0_Right_Limb_0', 'tripo1_Left_Limb_0', 'tripo1_Right_Limb_0'],
    tail: ['tripoTail_0', 'tripoTail_2', 'tripoTail_4', 'tripoTail_6']
  },
  /* Erwachsener Drache (ab Stufe 4): schaut nach +Z, Nicken um X */
  dragonAdult: {
    url: 'assets/dragon_adult', len: 22, rotY: Math.PI, ground: 1.55, eye: [0, 10.5, 1.8], seat: [0, 7.6, -1.7], walk: /walk/i,
    mouth: 'tripoHead_6', pitch: X,
    wings: [['bone_38', Z, .3, 1], ['bone_49', Z, -.3, -1], ['bone_39', Z, -1.0, 0], ['bone_50', Z, 1.0, 0]],
    neck: 'tripoHead_0', head: 'tripoHead_4',
    torso: [[0, 4.2, -3.6], [2.7, 4.2, 4.2]], lea: [1.42, 1.7],
    neckRoot: 'tripoHead_0', headRoot: 'tripoHead_4', tailRoot: 'bone_78', wingRoots: ['bone_38', 'bone_49'], horns: [[-1.3, 11.55, -8.55], [1.05, 11.55, -8.5]], eyes: [[-.74, 9.97, -9.74, .27], [.48, 10.01, -9.73, .27]], nose: [-.13, 9.2, -10.9],
    crest: { back: { line: ['tripoSpine_0', 'bone_76', 'bone_77', 'bone_78', 'tripoTail_0', 'bone_80', 'bone_81', 'bone_82', 'bone_83', 'bone_84', 'bone_85', 'bone_86', 'bone_87'], n: 17, from: .5 }, neck: { line: ['tripoHead_4', 'tripoHead_3', 'tripoHead_2', 'tripoHead_1', 'tripoHead_0', 'tripoSpine_2'], n: 9, ref: [0, .35, 1], max: 1.6 }, torso: { line: ['tripoSpine_2', 'tripoSpine_1', 'tripoSpine_0', 'tripoRoot', 'bone_76'], n: 9, max: 2.6 } },
    spine: { line: ['tripoSpine_0', 'bone_76', 'bone_77', 'bone_78', 'tripoTail_0', 'bone_80', 'bone_81', 'bone_82', 'bone_83', 'bone_84'], n: 11, from: .5 },
    legs: ['tripo0_Left_Limb_0', 'bone_25', 'tripo1_Left_Limb_0', 'tripo1_Right_Limb_0'],
    tail: ['bone_76', 'bone_78', 'tripoTail_0', 'bone_82', 'bone_85']
  }
};
const ADULT_LEVEL = 4;
const gltfLoader = new R.GLTFLoader();
if (window.MeshoptDecoder) gltfLoader.setMeshoptDecoder(MeshoptDecoder);
/* Lädt ein Modell: zuerst die Original-.glb (klein, z. B. auf GitHub Pages), sonst die .json-Fassung
   (glTF mit eingebetteten Daten, für Hosts ohne .glb). Fortschritt pro Datei in modelProgress. */
const modelProgress = {}, modelCache = {};
const loadModelFile = base => modelCache[base] || (modelCache[base] = new Promise((res, rej) => {
  const prog = modelProgress[base] = { l: 0, t: 0, done: false };
  const onProg = e => { if (e && e.total) { prog.l = e.loaded; prog.t = e.total; } };
  const ok = g => { prog.done = true; res(g); };
  gltfLoader.load(base + '.glb', ok, onProg, () => {
    prog.l = prog.t = 0;
    gltfLoader.load(base + '.json', ok, onProg, e => { prog.done = true; console.warn('Modell konnte nicht geladen werden:', base, e); rej(e); });
  });
}));
/* 0…1 für eine Liste von Modellen (Dateien ohne Größenangabe zählen erst, wenn sie fertig sind) */
const modelsReady = bases => {
  let sum = 0;
  for (const b of bases) { const p = modelProgress[b]; sum += !p ? 0 : p.done ? 1 : p.t ? Math.min(.99, p.l / p.t) : 0; }
  return bases.length ? sum / bases.length : 1;
};
const loadModel = (key, done) => loadModelFile(MODELS[key].url).then(g => done(g, MODELS[key]));
const fitModel = (o, m) => {
  o.rotation.y = m.rotY;
  o.updateMatrixWorld(true);
  const box = new R.Box3().setFromObject(o), size = box.getSize(new R.Vector3());
  o.scale.multiplyScalar(m.len / Math.max(size.x, size.z, 1e-3));
  o.updateMatrixWorld(true);
  const b2 = new R.Box3().setFromObject(o), c = b2.getCenter(new R.Vector3());
  o.position.set(-c.x, -b2.min.y - m.ground, -c.z);
  o.traverse(c2 => {
    if (!c2.isMesh) return;
    c2.castShadow = c2.receiveShadow = true; c2.frustumCulled = false;
    if (c2.material) {
      c2.material.envMapIntensity = .6; if (c2.material.map) c2.material.map.anisotropy = 4;
      /* Sattel-Ansicht: vom ganzen Drachen bleiben nur die Flügel sichtbar (alles nahe der Körpermitte wird ausgeblendet) */
      c2.material.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, wingU);
        sh.vertexShader = 'varying vec3 vWingP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vWingP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = 'uniform float wingOnly;\nuniform vec3 wingC;\nuniform vec3 wingR;\nuniform float wingW;\nvarying vec3 vWingP;\n' +
          sh.fragmentShader.replace('void main() {', 'void main() {\n  if (wingOnly > 0.5 && abs(dot(vWingP - wingC, wingR)) < wingW) discard;');
        skinPatch(sh, c2.geometry, m.lea, { eyes: m.eyeSk }); stylize(sh, 2.0);
        c2.material.roughness = Math.max(c2.material.roughness, .85); c2.material.envMapIntensity = c2.material.userData.env || .35;
      };
    }
  });
};
/* Drache an die gemalte Low-Poly-Welt anpassen: feine Fotodetails weicher, Farben kräftiger, sanfte Lichtstufen, warmer Randschein */
const stylize = (sh, bias) => {
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <map_fragment>', '#include <map_fragment>\n#ifdef USE_MAP\n  { vec3 ts = mapTexelToLinear(texture2D(map, vUv)).rgb, tb = mapTexelToLinear(texture2D(map, vUv, ' + bias.toFixed(1) + ')).rgb; diffuseColor.rgb *= clamp(mix(vec3(1.0), tb / max(ts, vec3(.02)), .75), 0.0, 3.0); }\n#endif\n' +
      '  { float g = dot(diffuseColor.rgb, vec3(.3, .59, .11)); diffuseColor.rgb = max(mix(vec3(g), diffuseColor.rgb, 1.35) * vec3(1.06, 1.0, .9), 0.0); }')
    .replace('#include <tonemapping_fragment>', '  { float l = dot(gl_FragColor.rgb, vec3(.3, .59, .11)); float q = l * 3.0; float lq = (floor(q) + smoothstep(.3, .7, fract(q))) / 3.0; gl_FragColor.rgb *= mix(1.0, lq / max(l, .001), .45);\n' +
      '    float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normalize(normal))), 3.0); gl_FragColor.rgb += vec3(1.0, .72, .42) * rim * .22; }\n#include <tonemapping_fragment>');
};
const wingU = { wingOnly: { value: 0 }, wingC: { value: new R.Vector3() }, wingR: { value: new R.Vector3(1, 0, 0) }, wingW: { value: 3 } };
/* Knochen-Posen: Drehungen um Achsen im Modellraum */
const rigs = {};
let rig = null, rigWant = 'dragon';
const qA = new R.Quaternion(), qP = new R.Quaternion(), qM = new R.Quaternion(), vA = new R.Vector3();
const turn = (name, ax, a) => {
  const b = rig.bones[name]; if (!b || !a) return;
  b.parent.updateMatrixWorld(); b.parent.getWorldQuaternion(qP);
  vA.set(ax[0], ax[1], ax[2]).applyQuaternion(qM).applyQuaternion(qP.invert()).normalize();
  b.quaternion.premultiply(qA.setFromAxisAngle(vA, a));
  b.updateMatrixWorld(true);
};
const useRig = (key, announce) => {
  const r = rigs[key]; if (!r || !r.model || rig === r) return;
  const old = rig; rig = r;
  for (const k in rigs) if (rigs[k].model) rigs[k].model.visible = rigs[k] === r;
  dragon.body.traverse(c => { if (c.isMesh && !c.isSkinnedMesh && !c.userData.model) c.visible = false; });
  dragon.model = r.model; dragon.mouthAnchor = r.mouthAnchor; dragon.seat = new R.Vector3(...r.cfg.seat);
  const eye = new R.Vector3(...r.cfg.eye);
  if (announce && old && old.model && !(typeof Shop !== 'undefined' && Shop.on)) {
    /* Verwandlung: das Baby wächst leuchtend an, dann wächst der Erwachsene aus seiner Größe heraus; Blick wandert mit */
    grow = { t0: performance.now(), old, neu: r, eye0: (dragon.eye || eye).clone(), eye1: eye };
    dragon.eye = grow.eye0.clone();
    if (typeof grownUp === 'function') grownUp();
  } else dragon.eye = eye;
};
let grow = null;
const GOLD = new R.Color(1, .75, .3);
const glowObj = (o, a) => { if (o) o.traverse(c => { if (!c.isMesh) return; for (const m of Array.isArray(c.material) ? c.material : [c.material]) if (m && m.emissive) { if (!m.userData.e0) m.userData.e0 = m.emissive.clone(); m.emissive.copy(m.userData.e0).lerp(GOLD, a); } }); };
const scaleObj = (o, k) => { if (!o) return; if (!o.userData.s0) o.userData.s0 = o.scale.x; o.scale.setScalar(o.userData.s0 * k); };
const GT1 = 1.6, GT2 = 3.6;
const updateGrow = fpOn => {
  if (!grow) return;
  const t = (performance.now() - grow.t0) / 1000, { old, neu } = grow, sm = x => x * x * (3 - 2 * x);
  const ro = rides[old === rigs.dragonAdult ? 'dragonAdult' : 'dragon'], rn = rides[neu === rigs.dragonAdult ? 'dragonAdult' : 'dragon'];
  const ratio = old.cfg.len / neu.cfg.len, puff = 1 + .3 * Math.sin(t * 9) * .1;
  if (t < GT1) {
    const k = sm(t / GT1);
    old.model.visible = true; neu.model.visible = false;
    scaleObj(old.model, (1 + .32 * k) * puff); glowObj(old.model, k * .9); glowObj(ro && ro.g, k * .6);
    if (fpOn && ro && ro.g && rn && rn.g && rn.g.visible) { rn.g.visible = false; ro.g.visible = true; }
  } else if (t < GT2) {
    const k = sm((t - GT1) / (GT2 - GT1));
    old.model.visible = false; scaleObj(old.model, 1); glowObj(old.model, 0); glowObj(ro && ro.g, 0);
    neu.model.visible = true; scaleObj(neu.model, ratio * 1.32 + (1 - ratio * 1.32) * k); glowObj(neu.model, (1 - k) * .9); glowObj(rn && rn.g, (1 - k) * .6);
    dragon.eye.lerpVectors(grow.eye0, grow.eye1, k);
  } else {
    scaleObj(neu.model, 1); glowObj(neu.model, 0); glowObj(rn && rn.g, 0); dragon.eye.copy(grow.eye1); grow = null;
  }
};
const loadRig = key => {
  if (rigs[key]) return rigs[key].p;
  const r = rigs[key] = { bones: {}, rest: new Map(), model: null, cfg: MODELS[key] };
  return r.p = loadModel(key, (g, m) => {
    const o = g.scene; fitModel(o, m); o.visible = false;
    o.traverse(c => { c.userData.model = true; });
    dragon.body.add(o); r.model = o;
    o.traverse(c => { if (c.isBone) { r.bones[c.name] = c; r.rest.set(c, c.quaternion.clone()); } });
    markLeather(r); dressBack(r); dressArt(r);
    const mb = r.bones[m.mouth];
    if (mb) { r.mouthAnchor = new R.Object3D(); mb.add(r.mouthAnchor); }
    const wc = m.walk && g.animations.find(c => m.walk.test(c.name));
    if (wc) {
      const clip = new R.AnimationClip('walk', wc.duration, wc.tracks.filter(t => t.name.endsWith('.quaternion')));
      r.mixer = new R.AnimationMixer(o); r.walk = r.mixer.clipAction(clip); r.walk.play();
    }
    if (rigWant === key) useRig(key, !!rig && growsNow(key));
    else if (!rig && key === 'dragon') useRig(key, false);
  }).catch(() => {});
};
/* Wachstum: ab ADULT_LEVEL wird aus dem Baby der erwachsene Drache */
/* Verwandlung nur zeigen, wenn der Drache im laufenden Abenteuer wirklich gerade erwachsen wird */
const growsNow = key => key === 'dragonAdult' && typeof mode !== 'undefined' && mode !== 'menu' && !S.grown;
const setDragonStage = L => {
  const want = L >= ADULT_LEVEL ? 'dragonAdult' : 'dragon';
  if (want === rigWant && (rig === rigs[want] || rigs[want])) return;
  rigWant = want; loadRig(want); useRig(want, growsNow(want));
  if (typeof loadRide === 'function') loadRide(want);
};
/* Sattel-Ansicht: eigenes Nahmodell (Hals, Sattel, Flügelansätze) nur in der Reiter-Perspektive.
   Kopf zeigt im Modell nach -X, Flügel auf ±Z. pos: Mitte des Modells relativ zum Drachenkörper, tilt: Neigung nach vorn. */
const RIDES = {
  dragon: { url: 'assets/ride_baby', len: 9, pos: [0, 5.4, -0.6], tilt: -.3, wing: .17, neck0: .05, neckY: .1, bend: 1.3, cam: [0, -3.3, -3.4], camTilt: .1 },
  dragonAdult: { url: 'assets/ride_adult', len: 10, pos: [0, 7.4, -4.4], tilt: -.3, wing: .17, neck0: .05, neckY: .1, bend: 1.3, cam: [0, -3.3, -3.4], camTilt: .1 }
};
const rides = {}, rideFlap = { value: 0 }, rideBend = { value: .9 }; let rideDip = 0, rideDipT = 0;
const loadRide = key => {
  if (rides[key]) return rides[key].p;
  const r = rides[key] = { g: null }, m = RIDES[key];
  return r.p = loadModelFile(m.url).then(gl => {
      const o = gl.scene, g = new R.Group();
      o.rotation.y = -Math.PI / 2; o.updateMatrixWorld(true);
      const box = new R.Box3().setFromObject(o), size = box.getSize(new R.Vector3());
      o.scale.multiplyScalar(m.len / Math.max(size.x, size.y, size.z));
      o.updateMatrixWorld(true);
      const c = new R.Box3().setFromObject(o).getCenter(new R.Vector3());
      o.position.sub(c);
      g.add(o); g.updateMatrixWorld(true);
      /* Geometrie in den Raum der Gruppe übernehmen: x = seitlich, y = oben, z = längs */
      const meshes = []; o.traverse(n => { if (n.isMesh) meshes.push(n); });
      g.remove(o);
      for (const n of meshes) {
        const geo2 = n.geometry.clone();
        // komprimierte (quantisierte) Attribute in Float umwandeln, sonst geht die Umrechnung schief
        for (const name in geo2.attributes) {
          const at = geo2.attributes[name], src = at.isInterleavedBufferAttribute ? null : at.array;
          if (!at.isInterleavedBufferAttribute && src instanceof Float32Array) continue;
          const isz = at.itemSize, out = new Float32Array(at.count * isz);
          const div = !at.normalized ? 1 : src instanceof Int8Array ? 127 : src instanceof Uint8Array ? 255 : src instanceof Int16Array ? 32767 : src instanceof Uint16Array ? 65535 : 1;
          const get = ['getX', 'getY', 'getZ', 'getW'];
          for (let k = 0; k < at.count; k++) for (let c = 0; c < isz; c++) out[k * isz + c] = at[get[c]](k) / (at.isInterleavedBufferAttribute && at.normalized ? (at.data.array instanceof Int16Array ? 32767 : at.data.array instanceof Int8Array ? 127 : 1) : div);
          geo2.setAttribute(name, new R.BufferAttribute(out, isz));
        }
        geo2.applyMatrix4(n.matrixWorld);
        if (n.matrixWorld.determinant() < 0 && geo2.index) { const ix = geo2.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } }
        geo2.setAttribute('aLea', new R.BufferAttribute(new Float32Array(geo2.attributes.position.count).fill(1), 1));
        const mm = new R.Mesh(geo2, n.material);
        mm.userData.model = true; mm.castShadow = false; mm.receiveShadow = true; mm.frustumCulled = false; g.add(mm);
      }
      const bb = new R.Box3().setFromObject(g), half = bb.getSize(new R.Vector3()).multiplyScalar(.5);
      // Kopf = höchster Punkt; seine Seite bestimmt die Vorwärtsrichtung
      let top = -1e9, hz = 0;
      for (const mm of g.children) { const pa = mm.geometry.attributes.position; for (let k = 0; k < pa.count; k++) if (pa.getY(k) > top) { top = pa.getY(k); hz = pa.getZ(k); } }
      const hs = hz < 0 ? -1 : 1, W = (half.x * .42).toFixed(3), LEN = half.z.toFixed(3), F0 = (half.z * m.neck0).toFixed(3), Y0 = (half.y * m.neckY).toFixed(3);
      r.hs = hs; r.key = key; r.half = half; r.skinM = [...g.children];
      r.bendGL = '\n  transformed.y += max(abs(transformed.x) - ' + W + ', 0.0) * flapA;' +
        '\n  { float f = transformed.z * ' + hs.toFixed(1) + ' - ' + F0 + '; if (f > 0.0) { float a = bendA * f / ' + LEN + '; float dy = transformed.y - ' + Y0 + ';' +
        ' float nf = f * cos(a) + dy * sin(a); float ny = -f * sin(a) + dy * cos(a);' +
        ' transformed.z = (nf + ' + F0 + ') * ' + hs.toFixed(1) + '; transformed.y = ny + ' + Y0 + '; } }';
      g.position.set(...m.pos); g.rotation.x = m.tilt; g.visible = false;
      for (const mm of g.children) {
        const mat = mm.material;
        if (mat.map) mat.map.anisotropy = 4;
        // Flügelansätze schlagen mit; Hals und Kopf biegen sich nach vorn unten (je weiter vorn, desto stärker)
        mat.onBeforeCompile = sh => {
          sh.uniforms.flapA = rideFlap; sh.uniforms.bendA = rideBend;
          sh.vertexShader = 'uniform float flapA;\nuniform float bendA;\n' + sh.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>' + r.bendGL);
          skinPatch(sh, mm.geometry, MODELS[key].lea.map(v => v + (key === 'dragonAdult' ? .2 : 0)), { k: m.len / MODELS[key].len }); stylize(sh, 1.5);
        };
        mat.roughness = Math.max(mat.roughness, .85); mat.envMapIntensity = mat.userData.env || .35;
      }
      /* Volle Flügel: das Nahmodell hat nur Flügelansätze – Flughäute mit Fingerknochen setzen an deren Spitzen an */
      {
        let tip = null;
        for (const mm of g.children) { const pa = mm.geometry.attributes.position; for (let k = 0; k < pa.count; k++) if (!tip || pa.getX(k) > tip.x) tip = new R.Vector3(pa.getX(k), pa.getY(k), pa.getZ(k)); }
        const S = half.x * 1.7, fw = hs, pos = [], bone = [];
        for (const sd of [1, -1]) {
          const tx = tip.x, Q = (xo, y, f) => new R.Vector3(sd * xo, y, hs * f);
          const A = Q(tx * .55, -.2, .5), B = Q(tx * .55 + .55 * S, .1 * S, .9 + .15 * S), C1 = Q(tx * .55 + 1.1 * S, .02 * S, .5 + .05 * S);
          const C2 = Q(tx * .55 + .95 * S, -.1 * S, .5 - .3 * S), C3 = Q(tx * .55 + .6 * S, -.16 * S, .5 - .5 * S), D = Q(tx * .75, tip.y * .4, tip.z * hs * .6);
          const sc = (p, q) => p.clone().add(q).multiplyScalar(.5).lerp(B, .14);
          const M1 = sc(C1, C2), M2 = sc(C2, C3), M3 = sc(C3, D);
          for (const [a, b, c] of [[B, C1, M1], [B, M1, C2], [B, C2, M2], [B, M2, C3], [B, C3, M3], [B, M3, D], [B, D, A]]) pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
          bone.push([A, B], [B, C1], [B, C2], [B, C3]);
        }
        const mg = new R.BufferGeometry(); mg.setAttribute('position', new R.Float32BufferAttribute(pos, 3)); mg.computeVertexNormals();
        { const col = []; for (let k = 0; k < pos.length / 3; k++) { const v = k % 3 === 0 ? 1.15 : k % 3 === 1 ? .8 : .7; col.push(v, v * .92, v * .85); } mg.setAttribute('color', new R.Float32BufferAttribute(col, 3)); }
        const flapPatch = sh => { sh.uniforms.flapA = rideFlap; sh.vertexShader = 'uniform float flapA;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed.y += max(abs(transformed.x) - ' + W + ', 0.0) * flapA;'); };
        const memM = new R.MeshStandardMaterial({ color: 0x4a2a1a, roughness: 1, metalness: 0, envMapIntensity: .2, side: R.DoubleSide, emissive: 0x0a0402, vertexColors: true });
        memM.onBeforeCompile = flapPatch;
        const mem = new R.Mesh(mg, memM); mem.visible = false; mem.userData.model = true; mem.frustumCulled = false; g.add(mem);
        const boneM = new R.MeshStandardMaterial({ color: 0x3a2214, roughness: .8, envMapIntensity: .2 }); boneM.onBeforeCompile = flapPatch;
        const bg = [];
        for (const [a, b] of bone) { const c = new R.CylinderGeometry(S * .018, S * .03, a.distanceTo(b), 6); c.translate(0, a.distanceTo(b) / 2, 0); c.applyMatrix4(new R.Matrix4().makeRotationFromQuaternion(new R.Quaternion().setFromUnitVectors(new R.Vector3(0, 1, 0), b.clone().sub(a).normalize()))); c.translate(a.x, a.y, a.z); bg.push(c); }
        for (const c of bg) { const bm = new R.Mesh(c, boneM); bm.visible = false; bm.userData.model = true; bm.frustumCulled = false; g.add(bm); }
      }
      dragon.body.add(g); r.g = g; rideArt(key);
  }).catch(() => {});
};
/* true, wenn die Sattel-Ansicht gezeigt wird (dann ist der ganze Drache ausgeblendet) */
const rideView = on => {
  const key = rig === rigs.dragonAdult ? 'dragonAdult' : 'dragon';
  if (on) loadRide(key);
  const r = on && rides[key] && rides[key].g ? rides[key] : null;
  for (const k in rides) if (rides[k].g) rides[k].g.visible = rides[k] === r;
  /* beim Feuern taucht der Kopf weg, damit der Strahl vom Sattel aus zu sehen ist */
  { const dt = clamp(T - rideDipT, 0, .1); rideDipT = T; rideDip += ((dragon.fireOn && mode === 'fly' ? 1 : 0) - rideDip) * Math.min(1, dt * 5); }
  /* Sattel-Ansicht sitzt fest vor der Kamera: Sattel füllt den unteren Bildrand, Hals und Kopf ragen nach vorn, Flügel bis zu den Seiten */
  if (r) {
    const m = RIDES[key], g = r.g, por = camera.aspect < 1;
    if (g.parent !== camera) camera.add(g);
    const k = por ? 1 : .78;
    g.position.set(m.cam[0], m.cam[1] * k, m.cam[2] * (por ? 1 : .9)); g.rotation.set(m.tilt + m.camTilt - rideDip * .3, 0, 0);
  }
  if (rig && rig.model) rig.model.visible = true;
  if (rig && rig.backM) for (const q of rig.backM) q.visible = !r;
  /* echte Flügel des ganzen Modells zur Sattel-Ansicht dazu */
  wingU.wingOnly.value = r ? 1 : 0;
  if (r) {
    dragon.body.updateMatrixWorld(); dragon.body.getWorldPosition(wingU.wingC.value);
    wingU.wingR.value.set(1, 0, 0).transformDirection(dragon.body.matrixWorld);
    /* kleiner Drache: Flügel reichen bis an den Hals, sonst sieht man den Schnitt als Riss */
    wingU.wingW.value = (rig ? rig.cfg.len : 15) * (key === 'dragonAdult' ? .19 : camera.aspect < 1 ? .15 : .115) * (dragon.size || 1);
  }
  updateGrow(!!r);
  if (r) rideBend.value = RIDES[key].bend + (dragon.aim || 0) * .35 + rideDip * .3;
  /* Flügel leicht angehoben, damit sie auch im Querformat seitlich im Bild bleiben */
  if (r) rideFlap.value = (camera.aspect < 1 ? .1 : .2) * (1 - dragon.fold) - Math.sin(dragon.flap) * (1 - dragon.fold) * (dragon.pitch < -.25 ? .08 : .3);
  return !!r;
};
const poseModel = (dt, fly, glide, firing, walk = 0, aim = 0) => {
  const d = dragon;
  if (!rig || !rig.model) return false;
  const m = rig.cfg, P = m.pitch;
  for (const [b, q] of rig.rest) b.quaternion.copy(q);
  if (rig.walk && walk > .05 && fly < .5) { rig.walk.setEffectiveWeight(Math.min(1, walk)); rig.mixer.update(dt * clamp(walk, .6, 1.6)); }
  rig.model.updateMatrixWorld(true);
  rig.model.getWorldQuaternion(qM);
  // Sattel-Ansicht: ruhigerer Flügelschlag, damit die Flügel im Bild bleiben
  const flap = Math.sin(d.flap) * (glide ? .08 : .55) * fly * (wingU.wingOnly.value ? .4 : 1) + (wingU.wingOnly.value ? -.12 * fly : 0);
  for (const [b, ax, kf, kp] of m.wings) turn(b, ax, kf * fly + kp * flap);
  const breathe = Math.sin(T * 1.3) * .04;
  const ds = m.aimSign || 1;
  turn(m.neck, P, fly * .55 + (1 - fly) * breathe + (firing ? .12 : 0) + ds * aim * .75);
  turn(m.head, P, -fly * .45 - (firing ? .2 : 0) + (1 - fly) * Math.sin(T * .6) * .08 + ds * aim * .45);
  const ay = (d.aimY || 0) * fly * (mode === 'fly' ? 1 : 0);
  turn(m.neck, Y, ay * .55); turn(m.head, Y, (1 - fly) * Math.sin(T * .35) * .3 + ay * .4);
  for (const l of m.legs) turn(l, P, fly * 1.0);
  m.tail.forEach((t, i) => { turn(t, Y, Math.sin(T * 2 - i * .7) * (fly ? .07 : .12)); turn(t, P, fly * -.06); });
  return true;
};
/* Spielfigur zu Fuß: Heldin (f) oder Held (m), eigene Modelle mit Animationen (idle, walk, look_around, cheer, angry_03) */
const HEROES = { f: 'assets/rider', m: 'assets/rider_m' };
const RIDER = { height: 1.8, rotY: Math.PI };
const heroes = {};
let riderRig = { model: null };
const showHero = key => {
  const h = heroes[key]; if (!h || !h.model) return;
  for (const k in heroes) if (heroes[k].model) heroes[k].model.visible = heroes[k] === h;
  // Bauklotz-Figur ausblenden; die Händler-Verkleidung (Fes) bleibt und sitzt auf dem Kopf des Modells
  rider.g.children.forEach(ch => { if (ch !== rider.fez && !ch.userData.hero) ch.visible = false; });
  rider.hood = new R.Object3D();
  riderRig = h;
};
let heroWant = 'f';
const setHero = key => {
  heroWant = key = HEROES[key] ? key : 'f';
  if (heroes[key]) { showHero(key); return heroes[key].p; }
  return loadHero(key).then(() => { if (heroWant === key) showHero(key); });
};
const loadHero = key => {
  if (heroes[key]) return heroes[key].p;
  const h = heroes[key] = { model: null, mixer: null, acts: {}, cur: null, head: null };
  return h.p = loadModelFile(HEROES[key]).then(g => {
      const o = g.scene;
      o.rotation.y = RIDER.rotY; o.updateMatrixWorld(true);
      const box = new R.Box3().setFromObject(o);
      o.scale.multiplyScalar(RIDER.height / Math.max(box.max.y - box.min.y, 1e-3));
      o.updateMatrixWorld(true);
      const b2 = new R.Box3().setFromObject(o), c = b2.getCenter(new R.Vector3());
      o.position.set(-c.x, -b2.min.y, -c.z);
      o.userData.hero = true; o.visible = false;
      o.traverse(n => {
        if (n.isBone && n.name === 'Head') h.head = n;
        if (!n.isMesh) return;
        n.castShadow = true; n.receiveShadow = true; n.frustumCulled = false;
        n.material.envMapIntensity = .6; n.material.defines.CLK = (n.matrixWorld.getMaxScaleOnAxis()).toFixed(5); n.material.onBeforeCompile = clothPatch;
      });
      rider.g.add(o); h.model = o; h.home = o.position.clone();
      h.bones = {}; h.rest = new Map();
      o.traverse(n => { if (n.isBone) { h.bones[n.name] = n; h.rest.set(n, n.quaternion.clone()); } });
      h.mixer = new R.AnimationMixer(o);
      for (const clip of g.animations) { stripRootMotion(clip); h.acts[clip.name] = h.mixer.clipAction(clip); }
      h.idle = h.acts.idle ? 'idle' : h.acts.look_around ? 'look_around' : Object.keys(h.acts)[0];
      if (h.idle) { h.cur = h.acts[h.idle]; h.cur.play(); }
      heroKit(h);
  }).catch(() => {});
};
/* Root Motion entfernen: Die Animationen schieben die Hüfte über die Schleife nach vorn und springen am Ende zurück
   (Ruckeln beim Gehen). Die gleichmäßige Drift wird abgezogen, das natürliche Wippen bleibt. Fortbewegung macht das Spiel. */
const stripRootMotion = clip => {
  for (const t of clip.tracks) {
    if (!/^(Hip|BoneRoot)\.position$/.test(t.name)) continue;
    const v = t.values, n = t.times.length; if (n < 2) continue;
    const t0 = t.times[0], span = t.times[n - 1] - t0 || 1;
    const d = [v[(n - 1) * 3] - v[0], v[(n - 1) * 3 + 1] - v[1], v[(n - 1) * 3 + 2] - v[2]];
    for (let i = 0; i < n; i++) { const f = (t.times[i] - t0) / span; for (let k = 0; k < 3; k++) v[i * 3 + k] -= d[k] * f; }
  }
};
const riderPlay = (name, fade = .25) => {
  const a = riderRig.acts[name]; if (!a || a === riderRig.cur) return;
  a.reset().play(); if (riderRig.cur) a.crossFadeFrom(riderRig.cur, fade, false);
  riderRig.cur = a;
};
/* Reitpose: dieselbe Figur sitzt im Sattel (Außenperspektive). Modellraum der Figur: schaut nach +Z, links = +X */
const SIT = [
  ['L_Thigh', X, -1.45], ['R_Thigh', X, -1.45], ['L_Thigh', Z, .45], ['R_Thigh', Z, -.45],
  ['L_Calf', X, 1.5], ['R_Calf', X, 1.5],
  ['Spine01', X, .12],
  ['L_Upperarm', Z, -1.25], ['R_Upperarm', Z, 1.25], ['L_Upperarm', X, -.7], ['R_Upperarm', X, -.7],
  ['L_Forearm', X, -.9], ['R_Forearm', X, -.9]
];
const heroTurn = (h, name, ax, a) => {
  const b = h.bones[name]; if (!b) return;
  b.parent.updateMatrixWorld(); b.parent.getWorldQuaternion(qP);
  vA.set(ax[0], ax[1], ax[2]).applyQuaternion(qM).applyQuaternion(qP.invert()).normalize();
  b.quaternion.premultiply(qA.setFromAxisAngle(vA, a)); b.updateMatrixWorld(true);
};
const heroRest = h => { for (const [b, q] of h.rest) b.quaternion.copy(q); };
let heroSeated = null;
const SEAT_SCALE = 1.5;
const heroSeat = on => {
  const h = riderRig;
  if (!h.model) return false;
  if (on && heroSeated !== h) {
    if (heroSeated) heroSeat(false);
    seated.children.forEach(c => { if (c !== h.model) c.visible = false; });
    seated.add(h.model); h.model.visible = true;
    // Im Sattel etwas größer dargestellt, damit die Figur auf dem großen Drachen sichtbar bleibt
    h.home.s = h.home.s || h.model.scale.x; h.model.scale.setScalar(h.home.s * SEAT_SCALE);
    h.model.position.copy(h.home).multiplyScalar(SEAT_SCALE); h.model.position.y += -1.0 * SEAT_SCALE;
    h.mixer.stopAllAction(); heroRest(h);
    h.model.updateMatrixWorld(true);
    // Achsen im Modellraum (ohne die 180°-Drehung der Figur)
    qM.copy(h.model.getWorldQuaternion(qA));
    for (const [n, ax, a] of SIT) heroTurn(h, n, ax, a);
    heroSeated = h;
  } else if (!on && heroSeated) {
    const s0 = heroSeated; heroSeated = null;
    heroRest(s0); rider.g.add(s0.model); s0.model.position.copy(s0.home); s0.model.scale.setScalar(s0.home.s);
    s0.model.visible = s0 === riderRig;
    s0.cur = s0.acts[s0.idle]; if (s0.cur) s0.cur.reset().play();
  }
  return !!heroSeated;
};
/* Jubeln (einmal abspielen, danach wieder Stehen/Gehen) */
const heroCheer = () => {
  const h = riderRig, a = h.acts && h.acts.cheer;
  if (!a || heroSeated) return;
  a.reset(); a.setLoop(R.LoopOnce, 1); a.clampWhenFinished = false; a.play();
  if (h.cur && h.cur !== a) a.crossFadeFrom(h.cur, .25, false);
  h.cur = a; h.cheerT = a.getClip().duration - .3;
};
/* Gibt false zurück, solange kein Modell geladen ist (dann animiert game.js die Bauklotz-Figur) */
const riderPose = (dt, speed) => {
  if (!riderRig.model) return false;
  if (riderRig.cheerT > 0 && speed < .1) riderRig.cheerT -= dt;
  else if (speed > .1) { riderRig.cheerT = 0; riderPlay('walk'); riderRig.acts.walk.timeScale = speed / 4.8; }
  else riderPlay(riderRig.idle, .4);
  riderRig.mixer.update(dt);
  if (rider.fez.visible && riderRig.head) {
    riderRig.head.getWorldPosition(vA); rider.g.worldToLocal(vA);
    rider.fez.position.set(vA.x, vA.y + .2, vA.z);
  }
  return true;
};
/* Keine Bauklotz-Platzhalter: Drache, Figur, Sattel-Reiter und Hände bleiben unsichtbar, bis die 3D-Modelle da sind */
dragon.body.traverse(c => { if (c.isMesh && !c.userData.model) c.visible = false; });
rider.g.children.forEach(c => { if (c !== rider.fez) c.visible = false; });
seated.children.forEach(c => { c.visible = false; });
fpHands.visible = false;
/* Wasserspiegelung ist teuer: am Handy nur jedes zweite Bild neu, die Wellen verdecken das */
if (coarse) { const f = water.onBeforeRender; let n = 0; water.onBeforeRender = function (r, s, c) { if (n++ % 2 === 0) f.call(this, r, s, c); }; }
applyQuality(quality);
updateEnv(true);
