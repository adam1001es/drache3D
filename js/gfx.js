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
for (const o of [water, sky, stars, lanterns.o, dragonShadow]) { o.castShadow = false; o.receiveShadow = false; }
dragon.g.traverse(c => { c.castShadow = true; });
fpHands.traverse(c => { c.castShadow = false; });
for (const t of targets) t.g.traverse(c => { c.castShadow = c.receiveShadow = true; });
scene.traverse(c => { if (c.isMesh && c.parent === scene && c.material && c.material.map === TEX.stone) c.castShadow = c.receiveShadow = true; });
const shadowFocus = new R.Vector3();
const updateShadow = focus => {
  if (!renderer.shadowMap.enabled) return;
  const t = 340 / (quality === 2 ? 2048 : 1024);
  shadowFocus.set(Math.round(focus.x / t) * t, Math.round(focus.y / t) * t, Math.round(focus.z / t) * t);
  sunL.target.position.copy(shadowFocus);
  const d = sunDir.y > .02 ? sunDir : tmpSun.set(sunDir.x, .02, sunDir.z).normalize();
  sunL.position.copy(shadowFocus).addScaledVector(d, 600);
  sunL.castShadow = sunDir.y > -.02;
};
const tmpSun = new R.Vector3();

/* ---------- Himmelslicht: der Himmel spiegelt sich auf allen Oberflächen ---------- */
const pmrem = new R.PMREMGenerator(renderer);
const envScene = new R.Scene(), envSun = new R.Vector3(9, 9, 9);
let envRT = null;
const updateEnv = force => {
  if (!force && envSun.distanceTo(sunDir) < .04) return;
  envSun.copy(sunDir);
  scene.remove(sky); envScene.add(sky);
  const rt = pmrem.fromScene(envScene, 0, 1, 20000);
  envScene.remove(sky); scene.add(sky);
  if (envRT) envRT.dispose();
  envRT = rt; scene.environment = rt.texture;
};

/* ---------- Nachbearbeitung: Leuchten, Farbstimmung, Vignette ---------- */
const composer = new R.EffectComposer(renderer);
composer.addPass(new R.RenderPass(scene, camera));
const bloom = new R.UnrealBloomPass(new R.Vector2(innerWidth / 2, innerHeight / 2), .45, .5, .93);
composer.addPass(bloom);
const grade = new R.ShaderPass({
  uniforms: { tDiffuse: { value: null }, vig: { value: .38 }, sat: { value: 1.12 }, con: { value: 1.05 }, night: { value: 0 }, gold: { value: 1 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float vig,sat,con,night,gold;varying vec2 vUv;
    vec3 srgb(vec3 c){return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
    void main(){
      vec3 c=texture2D(tDiffuse,vUv).rgb;
      float l=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(l),c,sat);
      c*=mix(vec3(1.),mix(vec3(1.08,.99,.93),vec3(.86,.94,1.15),night),gold);
      c=srgb(max(c,0.));
      c=(c-.5)*con+.5;
      float d=distance(vUv,vec2(.5));
      c*=1.-vig*smoothstep(.3,.9,d);
      gl_FragColor=vec4(c,1.);
    }`
});
composer.addPass(grade);

const applyQuality = q => {
  quality = q;
  try { localStorage.setItem('drache3d-gfx', q); } catch (e) {}
  const pr = [1, coarse ? 1.25 : 1.5, coarse ? 1.6 : 2][q];
  renderer.setPixelRatio(Math.min(devicePixelRatio, pr));
  composer.setPixelRatio && composer.setPixelRatio(Math.min(devicePixelRatio, pr));
  composer.setSize(innerWidth, innerHeight);
  const on = q >= 1;
  if (renderer.shadowMap.enabled !== on) { renderer.shadowMap.enabled = on; scene.traverse(c => { if (c.material) [].concat(c.material).forEach(m => { m.needsUpdate = true; }); }); }
  const ms = q === 2 ? 2048 : 1024;
  if (sunL.shadow.mapSize.x !== ms) { sunL.shadow.mapSize.set(ms, ms); if (sunL.shadow.map) { sunL.shadow.map.dispose(); sunL.shadow.map = null; } }
  bloom.enabled = on; bloom.strength = q === 2 ? .5 : .4;
  for (const el of document.querySelectorAll('.gfx')) el.textContent = `Grafik: ${QUALITY[q]}`;
};
const cycleQuality = () => applyQuality((quality + 1) % 3);
for (const el of document.querySelectorAll('.gfx')) el.onclick = cycleQuality;
addEventListener('resize', () => { composer.setSize(innerWidth, innerHeight); });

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
const MODELS = {
  dragon: {
    url: 'assets/dragon.json', len: 15, rotY: -Math.PI / 2, ground: 1.55, eye: [0, 8.5, 5.5], useClips: false,
    bones: { wingL: 'bone_44', wingR: 'bone_56', neck: 'bone_1', head: 'tripoHead_2', mouth: 'bone_10',
      legs: ['tripo0_Left_Limb_0', 'tripo0_Right_Limb_0', 'tripo1_Left_Limb_0', 'tripo1_Right_Limb_0'],
      tail: ['tripoTail_0', 'tripoTail_2', 'tripoTail_4', 'tripoTail_6'] },
    walk: /walk/i,
    clips: { fly: /fly|flap|flight/i, glide: /glide|soar|hover/i, idle: /idle|stand|rest|breath/i, fire: /fire|attack|roar/i }
  }
};
const gltfLoader = new R.GLTFLoader();
const loadModel = (key, done) => {
  const m = MODELS[key];
  fetch(m.url, { method: 'HEAD' }).then(r => {
    if (!r.ok) return;
    gltfLoader.load(m.url, g => done(g, m), undefined, e => console.warn('Modell konnte nicht geladen werden:', m.url, e));
  }).catch(() => {});
};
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
    if (c2.material) { c2.material.envMapIntensity = .6; if (c2.material.map) c2.material.map.anisotropy = 4; }
  });
};
/* Knochen-Posen: Drehungen um Achsen im Modellraum (Modell schaut nach -X, linker Flügel auf +Z) */
const rig = { bones: {}, rest: new Map(), model: null };
const qA = new R.Quaternion(), qP = new R.Quaternion(), qM = new R.Quaternion(), vA = new R.Vector3();
const turn = (name, x, y, z, a) => {
  const b = rig.bones[name]; if (!b || !a) return;
  b.parent.updateMatrixWorld(); b.parent.getWorldQuaternion(qP);
  vA.set(x, y, z).applyQuaternion(qM).applyQuaternion(qP.invert()).normalize();
  b.quaternion.premultiply(qA.setFromAxisAngle(vA, a));
  b.updateMatrixWorld(true);
};
loadModel('dragon', (g, m) => {
  const o = g.scene; fitModel(o, m);
  dragon.body.traverse(c => { if (c.isMesh) c.visible = false; });
  dragon.body.add(o); dragon.model = rig.model = o;
  o.traverse(c => { if (c.isBone) { rig.bones[c.name] = c; rig.rest.set(c, c.quaternion.clone()); } });
  const mb = rig.bones[m.bones.mouth];
  if (mb) { dragon.mouthAnchor = new R.Object3D(); mb.add(dragon.mouthAnchor); }
  if (m.eye) dragon.eye = new R.Vector3(...m.eye);
  const wc = m.walk && g.animations.find(c => m.walk.test(c.name));
  if (wc) {
    const clip = new R.AnimationClip('walk', wc.duration, wc.tracks.filter(t => t.name.endsWith('.quaternion')));
    rig.mixer = new R.AnimationMixer(o); rig.walk = rig.mixer.clipAction(clip); rig.walk.play();
  }
  if (m.useClips && g.animations.length) {
    dragon.mixer = new R.AnimationMixer(o); dragon.actions = {};
    for (const [k, re] of Object.entries(m.clips)) { const clip = g.animations.find(a => re.test(a.name)); if (clip) dragon.actions[k] = dragon.mixer.clipAction(clip); }
    if (!dragon.actions.fly) dragon.actions.fly = dragon.mixer.clipAction(g.animations[0]);
  }
  if (typeof log === 'function' && mode !== 'menu') log('Dein eigener Drache ist da.');
});
const poseModel = (dt, fly, glide, firing, walk = 0) => {
  const d = dragon, B = MODELS.dragon.bones;
  if (!rig.model) return false;
  if (d.mixer) { d.mixer.update(dt); return true; }
  for (const [b, q] of rig.rest) b.quaternion.copy(q);
  if (rig.walk && walk > .05 && fly < .5) { rig.walk.setEffectiveWeight(Math.min(1, walk)); rig.mixer.update(dt * clamp(walk, .6, 1.6)); }
  rig.model.updateMatrixWorld(true);
  rig.model.getWorldQuaternion(qM);
  const flap = Math.sin(d.flap) * (glide ? .08 : .55) * fly;
  const spread = fly * 1.2 + flap;
  turn(B.wingL, 1, 0, 0, -spread); turn(B.wingR, 1, 0, 0, spread);
  turn(B.wingL, 0, 1, 0, fly * .25); turn(B.wingR, 0, 1, 0, -fly * .25);
  const breathe = Math.sin(T * 1.3) * .04;
  turn(B.neck, 0, 0, 1, fly * .55 + (1 - fly) * breathe + (firing ? .12 : 0));
  turn(B.head, 0, 0, 1, -fly * .45 - (firing ? .2 : 0) + (1 - fly) * Math.sin(T * .6) * .08);
  turn(B.head, 0, 1, 0, (1 - fly) * Math.sin(T * .35) * .3);
  for (const l of B.legs) turn(l, 0, 0, 1, fly * 1.0);
  B.tail.forEach((t, i) => { turn(t, 0, 1, 0, Math.sin(T * 2 - i * .7) * (fly ? .07 : .12)); turn(t, 0, 0, 1, fly * -.06); });
  return true;
};
applyQuality(quality);
updateEnv(true);
