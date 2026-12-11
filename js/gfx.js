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
  dragon: { url: 'assets/dragon.glb', len: 15, rotY: 0, y: 0, mouth: null, eye: null, clips: { fly: /fly|flap|flight/i, glide: /glide|soar|hover/i, idle: /idle|stand|rest|breath/i, fire: /fire|attack|roar/i } }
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
  const s = m.len / Math.max(size.x, size.z, 1e-3);
  o.scale.multiplyScalar(s);
  o.updateMatrixWorld(true);
  const b2 = new R.Box3().setFromObject(o), c = b2.getCenter(new R.Vector3());
  o.position.set(-c.x, -c.y + m.y, -c.z);
  o.traverse(c2 => { if (c2.isMesh) { c2.castShadow = c2.receiveShadow = true; if (c2.material) c2.material.envMapIntensity = .8; } });
};
loadModel('dragon', (g, m) => {
  const o = g.scene; fitModel(o, m);
  dragon.body.traverse(c => { if (c.isMesh) c.visible = false; });
  dragon.body.add(o); dragon.model = o;
  if (m.mouth) dragon.head.position.set(...m.mouth);
  if (m.eye) dragon.eye = new R.Vector3(...m.eye);
  if (g.animations.length) {
    dragon.mixer = new R.AnimationMixer(o); dragon.actions = {};
    for (const [k, re] of Object.entries(m.clips)) { const clip = g.animations.find(a => re.test(a.name)); if (clip) dragon.actions[k] = dragon.mixer.clipAction(clip); }
    if (!dragon.actions.fly) dragon.actions.fly = dragon.mixer.clipAction(g.animations[0]);
  }
  log && log('Dein eigenes Drachenmodell ist geladen.');
});
const animateModel = (dt, flying, gliding, firing) => {
  const d = dragon;
  if (!d.mixer) return false;
  const a = d.actions, want = firing && a.fire ? 'fire' : !flying ? (a.idle ? 'idle' : 'fly') : gliding && a.glide ? 'glide' : 'fly';
  if (d.curAct !== want) {
    const next = a[want], prev = d.curAct && a[d.curAct];
    next.reset().play(); if (prev) prev.crossFadeTo(next, .4, false);
    d.curAct = want;
  }
  d.mixer.update(dt);
  return true;
};
applyQuality(quality);
updateEnv(true);
