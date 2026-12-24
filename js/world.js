/* Drache 3D – Welt: Gelände, Wasser, Himmel, Städte */
const R = THREE;
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const sstep = t => t * t * (3 - 2 * t);
const coarse = matchMedia('(pointer:coarse)').matches;
const C = hex => new R.Color(hex).convertSRGBToLinear();
let seed = 11;
const srand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const L1 = o => { o.traverse(c => { c.layers.set(1); c.castShadow = true; }); return o; };

/* ---------- Rauschen ---------- */
const hash = (x, z) => { let n = (Math.imul(x, 374761393) + Math.imul(z, 668265263)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return (n >>> 0) / 4294967295; };
const noise = (x, z) => {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
};
const fbm = (x, z) => { let s = 0, a = 1, f = 1, t = 0; for (let i = 0; i < 4; i++) { s += noise(x * f + i * 17.3, z * f - i * 9.1) * a; t += a; a *= .5; f *= 2.03; } return s / t; };

/* ---------- Geografie der aktuellen Stadt (x = Osten, z = Süden), siehe cities.js ---------- */
const bosX = z => 470 + 70 * Math.sin(z * .0028 + .6);
const hornZ = x => -20 - (380 - x) * .13 + 25 * Math.sin(x * .006);
const hornW = x => 38 + 42 * clamp((x + 900) / 1250, 0, 1);
const waterDist = (x, z) => CITY.waterDist(x, z);
const BUMPS = CITY.bumps.concat([[CITY.look[0], CITY.look[1], 62, CITY.look[2]]]);
const H0 = (x, z) => {
  const dw = waterDist(x, z);
  if (dw > 18) return -5 - Math.min((dw - 18) * .06, 15);
  if (dw > -8) return lerp(2.2, -5, sstep((dw + 8) / 26));
  const shore = sstep(clamp((-dw - 8) / 80, 0, 1));
  let h = 2.2 + shore * (10 + 12 * fbm(x * .003, z * .003) + 4 * noise(x * .012, z * .012));
  for (const [bx, bz, r, bh] of BUMPS) h += bh * Math.exp(-((x - bx) ** 2 + (z - bz) ** 2) / (r * r)) * shore;
  const e = Math.max(Math.abs(x), Math.abs(z)) - 1400;
  if (e > 0) h -= e * .14;
  return h;
};
/* Am Drachenhort ist der Boden eben, damit Plattform und Füße sauber aufliegen */
const LAIR_XZ = CITY.LM.lair, LAIR_H = H0(LAIR_XZ[0], LAIR_XZ[1]);
/* Ebene Plätze: Hort, Kettenplatz des gefangenen Drachen, Aussichtshügel [x, z, Höhe, Rand außen, Übergang] */
const FLATS = [[LAIR_XZ[0], LAIR_XZ[1], LAIR_H, 85, 40], [CITY.prison[0], CITY.prison[1], H0(CITY.prison[0], CITY.prison[1]), 72, 28], [CITY.look[0], CITY.look[1], H0(CITY.look[0], CITY.look[1]) - 1, 34, 22]];
const H = (x, z) => {
  let h = H0(x, z);
  for (const f of FLATS) { const dx = x - f[0], dz = z - f[1], q = dx * dx + dz * dz; if (q < f[3] * f[3]) h += (f[2] - h) * sstep(clamp((f[3] - Math.sqrt(q)) / f[4], 0, 1)); }
  return h;
};
const G = (x, z) => Math.max(H(x, z), 0);
const cityD = (x, z) => {
  if (waterDist(x, z) > -14) return 0;
  let d = 0;
  for (const [x0, x1, z0, z1, f] of CITY.regions) d = Math.max(d, clamp(Math.min(x - x0, x1 - x, z - z0, z1 - z) / 110, 0, 1) * f);
  return d * (.8 + .3 * noise(x * .01, z * .01));
};

/* Prozedurale Texturen: Putz mit Fenstern, Dachziegel, Steinquader, Bodenstruktur */
const canvasTex = (w, h, draw, srgb = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new R.CanvasTexture(c); if (srgb) t.encoding = R.sRGBEncoding; t.anisotropy = 4; return t;
};
const speckle = (x, w, h, n, a, dark) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${dark ? '60,40,20' : '255,255,255'},${Math.random() * a})`; const r = Math.random() * 6 + 1; x.fillRect(Math.random() * w, Math.random() * h, r, r); } };
const TEX = {};
/* Kachelbares Rauschen (R weich, G mittel, B fein) für Wolken, Putz, Boden, Feuer */
{
  const pn = (x, y, per) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = q => ((q % per) + per) % per;
    const a = hash(w(xi) + per * 91, w(yi)), b = hash(w(xi + 1) + per * 91, w(yi)), c = hash(w(xi) + per * 91, w(yi + 1)), d = hash(w(xi + 1) + per * 91, w(yi + 1));
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const f = (x, y, p0, n) => { let s = 0, a = 1, t = 0, p = p0; for (let i = 0; i < n; i++) { s += pn(x * p, y * p, p) * a; t += a; a *= .52; p *= 2; } return s / t; };
  TEX.noise = canvasTex(256, 256, (x, w, h) => {
    const img = x.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = (j * w + i) * 4, u = i / w, v = j / h, st = q => clamp((q - .5) * 1.7 + .5, 0, 1) * 255;
      img.data[k] = st(f(u, v, 4, 5)); img.data[k + 1] = st(f(u, v, 9, 4)); img.data[k + 2] = st(f(u, v, 30, 3)); img.data[k + 3] = 255;
    }
    x.putImageData(img, 0, 0);
  }, false);
  TEX.noise.wrapS = TEX.noise.wrapT = R.RepeatWrapping;
}
/* Gemeinsame Uniforms aller Weltflächen: Rauschen, Zeit, Nacht, Wolkenschatten */
const WU = { uNz: { value: TEX.noise }, uTime: { value: 0 }, uNight: { value: 0 }, uCl: { value: .5 }, uAO: { value: null } };
const GLSL = `
uniform sampler2D uNz; uniform float uTime, uNight, uCl;
float h11(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
/* weiche Wolkenschatten, ziehen langsam über das Land */
float cloudSh(vec2 p){ return mix(1., .66, smoothstep(.5, .72, texture2D(uNz, p * .00055 + uTime * vec2(.0011, .0004)).r) * uCl); }
/* Rechteck mit weicher Kante genau in Pixelbreite: kein Flimmern in der Ferne */
float bx(vec2 p, vec2 h, vec2 w){ vec2 c = clamp(.5 - (abs(p) - h) / w, 0., 1.); return c.x * c.y; }
`;
/* hängt eigenen Code an ein Standardmaterial; key hält verschiedene Varianten auseinander */
const patch = (m, key, fn) => {
  m.extensions = { derivatives: true };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, WU); sh.fragmentShader = GLSL + sh.fragmentShader; fn(sh); };
  m.customProgramCacheKey = () => key; m.userData.patch = [key, fn]; return m;
};
const clonePatch = m => { const c = m.clone(); if (m.userData.patch) { c.userData = {}; patch(c, ...m.userData.patch); } return c; };
/* Mauerwerk in echten Metern: Quader, Fugen, Flecken, dunkler Fuß */
const stoneLook = m => patch(m, 'stone', sh => {
  sh.vertexShader = 'varying vec3 vSP; varying vec3 vSN;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec4 wp = vec4(transformed, 1.); vec3 wn = objectNormal;
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp; wn = mat3(instanceMatrix) * (wn / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)));
  #endif
    vSP = (modelMatrix * wp).xyz; vSN = mat3(modelMatrix) * wn; }`);
  sh.fragmentShader = 'varying vec3 vSP; varying vec3 vSN;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { vec3 an = abs(normalize(vSN)); vec2 p = an.y > .75 ? vSP.xz : an.x > an.z ? vSP.zy : vSP.xy;
    vec2 w = fwidth(p) + 1e-4; float row = floor(p.y / .62); vec2 q = vec2(p.x + (mod(row, 2.) * .5 + h11(row) * .3) * 1.35, p.y); vec2 c = floor(q / vec2(1.35, .62)); vec2 f = q - (c + .5) * vec2(1.35, .62);
    float far = smoothstep(.25, .8, max(w.x, w.y)), st = bx(f, vec2(.645, .28), w), hh = h21(c);
    float tone = mix(mix(.52, .82 + .3 * hh, st), .93, far);
    vec3 nz = texture2D(uNz, p * .035).rgb, n2 = texture2D(uNz, p * .16).rgb;
    diffuseColor.rgb *= tone * (.72 + .5 * nz.r) * mix(.9 + .2 * n2.b, 1., far); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.72, .8, .6), smoothstep(.62, .85, nz.g) * .7);
    diffuseColor.rgb *= cloudSh(vSP.xz); }`);
});
/* ---------- Renderer ---------- */
const renderer = new R.WebGLRenderer({ antialias: !coarse, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.outputEncoding = R.sRGBEncoding;
renderer.toneMapping = R.ACESFilmicToneMapping;
renderer.toneMappingExposure = .8;
renderer.domElement.id = 'gl';
document.body.prepend(renderer.domElement);
const scene = new R.Scene();
scene.fog = new R.Fog(0xd99a6c, 350, 2800);
const camera = new R.PerspectiveCamera(72, innerWidth / innerHeight, .5, 5000);   // enger Tiefenbereich: kein Flimmern von Flächen in der Ferne
camera.layers.enable(1);
scene.add(camera);
const hemi = new R.HemisphereLight(0xffffff, 0x4a4030, .5);
const sunL = new R.DirectionalLight(0xffffff, 1.2);
scene.add(hemi, sunL, sunL.target);

/* Himmel: Farbverlauf, Sonne mit Hof und ziehende Wolken; am Horizont geht er nahtlos in den Dunst über */
const sky = new R.Mesh(new R.SphereGeometry(1, 32, 20), new R.ShaderMaterial({
  side: R.BackSide, depthWrite: false, fog: false,
  uniforms: { uNz: WU.uNz, uTime: WU.uTime, sun: { value: new R.Vector3(0, 1, 0) }, zen: { value: new R.Color() }, hor: { value: new R.Color() }, sunC: { value: new R.Color() }, clL: { value: new R.Color() }, clD: { value: new R.Color() }, fogC: { value: new R.Color() }, haze: { value: 1 }, cov: { value: .5 } },
  vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader: `varying vec3 vD;uniform sampler2D uNz;uniform float uTime,haze,cov;uniform vec3 sun,zen,hor,sunC,clL,clD,fogC;
  float dens(vec2 p){vec3 a=texture2D(uNz,p).rgb,b=texture2D(uNz,p*3.1+.37).rgb;return a.r*.73+b.g*.23+b.b*.04;}
  void main(){
    vec3 d=normalize(vD);float y=max(d.y,0.),mu=dot(d,sun);
    vec3 c=mix(hor,zen,1.-exp(-y*3.4));
    float near=pow(max(mu,0.),6.);c=mix(c,sunC*.75+c*.4,near*(1.-y)*.5);
    c+=sunC*(pow(max(mu,0.),220.)*.9+pow(max(mu,0.),24.)*.16);c+=sunC*smoothstep(.9994,.9998,mu)*14.;
    if(d.y>.015){
      vec2 p=d.xz/(d.y+.16)*.16+uTime*vec2(.0007,.0003);
      float n=dens(p),a=smoothstep(1.-cov,1.-cov+.22,n);
      float n2=dens(p+sun.xz/(abs(sun.y)+.4)*.018);
      float lit=clamp(.62+(n-n2)*3.4-(n-(1.-cov))*.9,0.,1.);
      vec3 cc=mix(clD,clL,lit)+sunC*pow(max(mu,0.),10.)*.35*(1.-a*.6);
      c=mix(c,cc,a*smoothstep(.015,.16,d.y)*.94);
    }
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <encodings_fragment>
    gl_FragColor.rgb=mix(gl_FragColor.rgb,fogC,haze*(1.-smoothstep(-.01,.13,d.y)));
  }`
}));
sky.scale.setScalar(4400); sky.frustumCulled = false; sky.renderOrder = -5; scene.add(sky);
const sunDir = new R.Vector3();

/* Wasser mit selbst erzeugter Normal-Map */
const waterNormals = (() => {
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const cx = cv.getContext('2d'), img = cx.createImageData(N, N), hgt = new Float32Array(N * N);
  const waves = []; for (let i = 0; i < 14; i++) waves.push([Math.round(rnd(-9, 9)), Math.round(rnd(-9, 9)), rnd(0, 6.28), 1 / (1 + i * .5)]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let h = 0; for (const [kx, ky, p, a] of waves) h += Math.sin((kx * x + ky * y) / N * 6.2832 + p) * a; hgt[y * N + x] = h; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = hgt[y * N + (x + 1) % N] - hgt[y * N + (x + N - 1) % N], dy = hgt[((y + 1) % N) * N + x] - hgt[((y + N - 1) % N) * N + x];
    const l = Math.hypot(dx, dy, 1.2), i = (y * N + x) * 4;
    img.data[i] = (-dx / l * .5 + .5) * 255; img.data[i + 1] = (-dy / l * .5 + .5) * 255; img.data[i + 2] = (1.2 / l * .5 + .5) * 255; img.data[i + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
  const t = new R.CanvasTexture(cv); t.wrapS = t.wrapT = R.RepeatWrapping; return t;
})();
const water = new R.Water(new R.PlaneGeometry(10000, 10000), {
  textureWidth: coarse ? 256 : 512, textureHeight: coarse ? 256 : 512, waterNormals,
  sunDirection: new R.Vector3(0, 1, 0), sunColor: 0xffe2b5, waterColor: 0x1d5878, distortionScale: 1.8, fog: true
});
water.rotation.x = -Math.PI / 2;
water.material.uniforms.size.value = 1.6;
scene.add(water);

/* Sterne */
const stars = (() => {
  const n = 1400, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const v = new R.Vector3(rnd(-1, 1), rnd(.02, 1), rnd(-1, 1)).normalize().multiplyScalar(4000); p.set([v.x, v.y, v.z], i * 3); }
  const g = new R.BufferGeometry(); g.setAttribute('position', new R.BufferAttribute(p, 3));
  const s = new R.Points(g, new R.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  scene.add(s); return s;
})();

/* ---------- Gelände ---------- */
const TS = 3400, TN = coarse ? 230 : 300;
/* Karte der Hausschatten am Boden, wird in town.js gemalt */
const AO_S = 2500, aoCv = document.createElement('canvas'); aoCv.width = aoCv.height = coarse ? 1024 : 2048;
const aoCx = aoCv.getContext('2d'); aoCx.fillStyle = '#fff'; aoCx.fillRect(0, 0, aoCv.width, aoCv.width);
const aoTex = new R.CanvasTexture(aoCv); aoTex.anisotropy = 4; WU.uAO.value = aoTex;
{
  const g = new R.PlaneGeometry(TS, TS, TN, TN); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, H(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const nr = g.attributes.normal, tk = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = p.getY(i), cd = h >= 2.6 ? cityD(x, z) : 0, wood = noise(x * .008, z * .008);
    tk[i * 4] = clamp(cd * 2.2, 0, 1);                                                              // Stadt
    tk[i * 4 + 1] = h > 4 && cd < .03 && nr.getY(i) > .93 && wood <= .1 && Math.hypot(x - LAIR_XZ[0], z - LAIR_XZ[1]) > 95 && Math.hypot(x - CITY.look[0], z - CITY.look[1]) > 170 ? 1 : 0;   // Felder
    tk[i * 4 + 2] = clamp(wood * 1.6 + .35, 0, 1);                                                  // Waldboden
    tk[i * 4 + 3] = clamp((.93 - nr.getY(i)) * 6, 0, 1);                                            // Fels am Hang
  }
  g.setAttribute('tk', new R.BufferAttribute(tk, 4));
  const tm = patch(new R.MeshStandardMaterial({ roughness: .96, envMapIntensity: .3 }), 'terrain' + CITY.id, sh => {
    sh.vertexShader = 'attribute vec4 tk; varying vec4 vTk; varying vec3 vTP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vTk = tk; vTP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = 'uniform sampler2D uAO; varying vec4 vTk; varying vec3 vTP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec2 p = vTP.xz, w = fwidth(p) + 1e-4; float fw = max(w.x, w.y);
    vec3 n0 = texture2D(uNz, p * .0021).rgb, n1 = texture2D(uNz, p * .013).rgb, n2 = texture2D(uNz, p * .11).rgb, n3 = texture2D(uNz, p * .7).rgb;
    float nearK = 1. - smoothstep(.02, .22, fw);
    /* Wiese, Waldboden, trockene Stellen */
    vec3 grass = mix(vec3(.115, .165, .038), vec3(.19, .215, .06), n1.r);
    grass = mix(grass, vec3(.062, .1, .028), vTk.z * .85);
    grass = mix(grass, vec3(.3, .25, .105), smoothstep(.55, .85, n0.g * .6 + n1.g * .4) * .7);
    grass *= .8 + .4 * n2.g; grass *= mix(1., .68 + .64 * n3.b, nearK);
    vec3 c = grass;
    if (vTk.y > .02) {
      vec2 sz = vec2(95., 70.), cell = floor(p / sz); float hh = h21(cell + 3.);
      if (hh < .62) {
        float co = hh > .3 ? p.x : p.y, rw = hh > .3 ? w.x : w.y, rows = mix(.5 + .5 * sin(co * 3.6), .5, smoothstep(.35, 1., rw));
        vec3 fc = hh < .2 ? vec3(.44, .33, .1) : hh < .42 ? vec3(.14, .2, .05) : vec3(.2, .13, .07);
        vec2 fe = min(fract(p / sz), 1. - fract(p / sz)) * sz; float bd = smoothstep(1.5, 4., min(fe.x, fe.y) + n2.r * 2.);
        c = mix(mix(c, vec3(.07, .11, .03), smoothstep(.2, .8, vTk.y) * .6), mix(c, fc * (.72 + .5 * rows) * (.8 + .4 * n1.g), vTk.y), bd);
      }
    }
    /* Stadt: Fahrbahn aus Kopfstein, Gehsteig aus Platten, Höfe aus festem Boden mit Gras */
    if (vTk.x > .02) {
      vec2 rd = min(mod(p, 60.), 60. - mod(p, 60.)); float r = min(rd.x, rd.y); vec2 a = rd.x < rd.y ? p.yx : p;
      float s = r < 4.1 ? .24 : .7; float row = floor(a.y / s); vec2 q = vec2(a.x + mod(row, 2.) * s * .55 + h11(row) * s * .3, a.y), ce = floor(q / vec2(s * 1.12, s)); vec2 f = q - (ce + .5) * vec2(s * 1.12, s);
      float det = 1. - smoothstep(s * .3, s * 1.1, fw), st = bx(f, vec2(s * .56, s * .5) - s * .07, w + s * .1), hh = h21(ce);
      vec3 stone = r < 4.1 ? vec3(.27, .235, .19) : vec3(.36, .315, .25);
      stone *= mix(.86, mix(.42, .76 + .42 * hh, st), det) * (.74 + .5 * n1.g) * (.86 + .28 * n2.g);
      stone *= 1. - .3 * (1. - smoothstep(.0, .3 + fw, abs(r - 4.1))) ;                       // Rinnstein
      stone = mix(stone, stone * 1.14, (1. - smoothstep(.2, 1.1, abs(r - 1.7))) * .7);         // glatt gefahrene Spuren
      vec3 yard = mix(vec3(.25, .185, .11) * (.75 + .5 * n2.r), grass * 1.05, smoothstep(.42, .62, n1.r * .5 + n2.g * .5)); yard *= mix(1., .8 + .4 * n3.b, nearK);
      float ed = smoothstep(7.1, 7.7 + fw * .5, r + (n2.r - .5) * .8);
      c = mix(c, mix(stone, yard, ed), smoothstep(.12, .5, vTk.x + (n2.r - .5) * .3));
    }
    /* Ufer und Fels */
    c = mix(vec3(.36, .29, .185) * (.8 + .4 * n2.r) * mix(1., .85 + .3 * n3.b, nearK), c, smoothstep(2.1, 3.3, vTP.y + (n1.g - .5) * 1.6));
    c = mix(c, vec3(.05, .085, .075), smoothstep(.3, -1.6, vTP.y)); c *= mix(.62, 1., smoothstep(.0, .8, vTP.y));
    c = mix(c, vec3(.225, .2, .165) * (.6 + .8 * n2.g), vTk.w * smoothstep(3., 5., vTP.y));
    float ao = texture2D(uAO, p / ${AO_S.toFixed(1)} + .5).r; c *= mix(vec3(.3, .29, .33), vec3(1.), ao);
    diffuseColor.rgb = c * cloudSh(p);
  }`);
  });
  const terr = new R.Mesh(g, tm); terr.receiveShadow = true; scene.add(terr);
}

/* ---------- Kollision (Gebäude) ---------- */
const boxes = new Map();
const CELL = 30;
const addBox = (x, z, hw, hd, h = 99, base = null) => {
  const b = { x, z, hw, hd, h, base };
  for (let i = Math.floor((x - hw) / CELL); i <= Math.floor((x + hw) / CELL); i++)
    for (let j = Math.floor((z - hd) / CELL); j <= Math.floor((z + hd) / CELL); j++) {
      const k = i + ',' + j; if (!boxes.has(k)) boxes.set(k, []); boxes.get(k).push(b);
    }
  return b;
};
/* Gebäude unter einem Punkt (für Dächer: Landen, Tiefflug, Feuer) */
const boxAt = (x, z) => {
  const l = boxes.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL));
  if (l) for (const b of l) if (Math.abs(x - b.x) < b.hw && Math.abs(z - b.z) < b.hd) return b;
  return null;
};
/* Höhe der begehbaren/landbaren Oberfläche: Boden oder Dach */
const surfaceH = (x, z) => {
  const g = G(x, z), b = boxAt(x, z);
  if (!b || b.h > 90) return g;
  return Math.max(g, (b.base != null ? b.base : g) + b.h + (b.house && !b.house.dead ? 1.2 : 0));
};
const collide = (p, r) => {
  const l = boxes.get(Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL));
  if (!l) return;
  for (const b of l) {
    const cx = clamp(p.x, b.x - b.hw, b.x + b.hw), cz = clamp(p.z, b.z - b.hd, b.z + b.hd);
    let dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d >= r) continue;
    if (d < 1e-4) {
      const ox = b.hw - Math.abs(p.x - b.x), oz = b.hd - Math.abs(p.z - b.z);
      if (ox < oz) p.x = b.x + Math.sign(p.x - b.x || 1) * (b.hw + r); else p.z = b.z + Math.sign(p.z - b.z || 1) * (b.hd + r);
    } else { p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
  }
};

/* ---------- Gemeinsame Formen & Materialien ---------- */
const geo = {
  box: new R.BoxGeometry(1, 1, 1), boxB: new R.BoxGeometry(1, 1, 1).translate(0, .5, 0),
  cyl: new R.CylinderGeometry(1, 1, 1, 12).translate(0, .5, 0), cyl8: new R.CylinderGeometry(1, 1, 1, 8).translate(0, .5, 0),
  cone: new R.ConeGeometry(1, 1, 12).translate(0, .5, 0), cone8: new R.ConeGeometry(1, 1, 8).translate(0, .5, 0),
  dome: new R.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), sph: new R.SphereGeometry(1, 12, 8),
  ico: new R.IcosahedronGeometry(1, 1), ico0: new R.IcosahedronGeometry(1, 0)
};
const mat = (hex, o = {}) => new R.MeshStandardMaterial(Object.assign({ color: C(hex), roughness: .85, flatShading: true, envMapIntensity: .45 }, o));
const M = {
  stone: stoneLook(mat(0xc9b690)), stone2: stoneLook(mat(0xa89878)), dark: mat(0x4b4f58), lead: mat(0x7d8a92, { metalness: .4, roughness: .5 }),
  pink: mat(0xd59a78), white: stoneLook(mat(0xd9d0bf)), wood: mat(0x6b4a2e), roof: mat(0x9a4426), gold: mat(0xd9a640, { metalness: .7, roughness: .35 }),
  iron: mat(0x2e2e33, { metalness: .6, roughness: .4 }), red: mat(0x9c1f1a), sail: mat(0xf1eadb, { side: R.DoubleSide }), burnt: mat(0x2a2420),
  glow: new R.MeshBasicMaterial({ color: 0xffd27a })
};
const part = (parent, g, m, x, y, z, sx, sy, sz, ry = 0) => { const o = new R.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.y = ry; parent.add(o); return o; };

/* ---------- Wahrzeichen ---------- */
const LM = CITY.LM;
const keepClear = Object.entries(CITY.clear).filter(([, r]) => r > 0).map(([k, r]) => [...LM[k], r]);

const minaret = (g, x, z, h, base) => {
  part(g, geo.cyl8, M.white, x, base, z, 1.6, h, 1.6);
  part(g, geo.cyl8, M.white, x, base + h * .72, z, 2.3, 1, 2.3);
  part(g, geo.cyl8, M.white, x, base + h * .9, z, 2.1, .8, 2.1);
  part(g, geo.cone8, M.lead, x, base + h, z, 1.7, 9, 1.7);
};
const mosque = (x, z, w, domeR, mins, col) => {
  const g = new R.Group(), b = G(x, z) - 1; g.position.set(x, 0, z);
  part(g, geo.boxB, col, 0, b, 0, w, domeR * 1.2, w);
  part(g, geo.cyl, col, 0, b + domeR * 1.2, 0, domeR * 1.05, domeR * .35, domeR * 1.05);
  part(g, geo.dome, M.lead, 0, b + domeR * 1.55, 0, domeR, domeR * .85, domeR);
  part(g, geo.cone8, M.gold, 0, b + domeR * 2.4, 0, .5, 3, .5);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) part(g, geo.dome, M.lead, dx * domeR * .9, b + domeR * 1.2, dz * domeR * .9, domeR * .6, domeR * .5, domeR * .6);
  for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) part(g, geo.dome, M.lead, dx * w * .36, b + domeR * 1.2, dz * w * .36, domeR * .32, domeR * .3, domeR * .32);
  const m = w * .5 + 5;
  const spots = [[m, m], [-m, m], [m, -m], [-m, -m], [m * 1.6, m * .2], [-m * 1.6, m * .2]];
  for (let i = 0; i < mins; i++) minaret(g, spots[i][0], spots[i][1], domeR * 3.2, b);
  scene.add(g); addBox(x, z, w / 2, w / 2, domeR * 2.4).holy = true;
  return g;
};
/* Christliche Kirche: Langhaus mit Dach, wahlweise Kuppel, Turmspitze oder Doppelturm */
const church = (x, z, o) => {
  const g = new R.Group(), b = G(x, z) - 1, col = M[o.col] || M.stone, rf = o.roof === 'tiles' ? M.roof : M.lead;
  g.position.set(x, 0, z); g.rotation.y = o.rot || 0;
  part(g, geo.boxB, col, 0, b, 0, o.len, o.h, o.w);
  const roof = part(g, new R.CylinderGeometry(0, 1, 1, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 1).translate(0, .5, 0), rf, 0, b + o.h, 0, o.len * .72, o.w * .5, o.w * .72); roof.rotation.y = 0;
  if (o.dome) {
    part(g, geo.cyl, col, 0, b + o.h, 0, o.dome * .95, o.dome * .5, o.dome * .95);
    part(g, geo.dome, M.lead, 0, b + o.h + o.dome * .5, 0, o.dome, o.dome * (o.domes ? 1.15 : .9), o.dome);
    part(g, geo.cone8, M.gold, 0, b + o.h + o.dome * 1.5, 0, .6, 4, .6);
    if (o.domes) for (const s of [1, -1]) part(g, geo.dome, M.white, s * o.len * .32, b + o.h, 0, o.dome * .45, o.dome * .55, o.dome * .45);
  }
  if (o.columns) for (const s of [1, -1]) { part(g, geo.cyl8, col, s * o.len * .55, b, o.w * .62, 3.2, o.h * 2.2, 3.2); part(g, geo.cone8, M.lead, s * o.len * .55, b + o.h * 2.2, o.w * .62, 3.6, 5, 3.6); }
  if (o.spire) {
    part(g, geo.boxB, col, -o.len * .42, b, 0, 12, o.spire * .62, 12);
    part(g, geo.cone8, rf, -o.len * .42, b + o.spire * .62, 0, 7.5, o.spire * .38, 7.5);
  }
  if (o.twin) for (const s of [1, -1]) part(g, geo.boxB, col, -o.len * .5, b, s * o.w * .32, 11, o.twin, 10);
  part(g, geo.box, M.gold, o.spire ? -o.len * .42 : 0, b + (o.spire || o.twin || o.h + (o.dome || 0) * 1.6) + 3, 0, .5, 4, .5);
  scene.add(g);
  const hb = Math.max(o.h + (o.dome || 0) * 1.4, o.twin || 0, o.spire || 0);
  addBox(x, z, o.len / 2 + 2, o.w / 2 + 2, hb).holy = true;
  return g;
};
/* Griechischer Tempel mit Säulenreihen (kein Gotteshaus mehr, kann rußen) */
const temple = (x, z, o) => {
  const g = new R.Group(), b = G(x, z) - .5 + (o.base || 0), col = M[o.col] || M.white;
  g.position.set(x, 0, z);
  part(g, geo.boxB, col, 0, b - 2, 0, o.w + 6, 3, o.d + 6);
  const nx = 6, nz = 13;
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    if (i > 0 && i < nx - 1 && k > 0 && k < nz - 1) continue;
    if (o.ruin && Math.random() < .3) continue;
    part(g, geo.cyl8, col, -o.w / 2 + i * o.w / (nx - 1), b + 1, -o.d / 2 + k * o.d / (nz - 1), 1.2, o.h * (o.ruin ? rnd(.5, 1) : 1), 1.2);
  }
  if (!o.ruin) {
    part(g, geo.boxB, col, 0, b + 1 + o.h, 0, o.w + 2, 2.4, o.d + 2);
    part(g, new R.CylinderGeometry(0, 1, 1, 4, 1).rotateY(Math.PI / 4).translate(0, .5, 0), col, 0, b + 3.4 + o.h, 0, (o.w + 2) * .72, 4, (o.d + 2) * .72);
    part(g, geo.boxB, M.stone2, 0, b + 1, 0, o.w * .6, o.h * .9, o.d * .7);
  }
  scene.add(g); addBox(x, z, o.w / 2 + 3, o.d / 2 + 3, o.h + 6, b - 2);
  return g;
};
/* Palast: langer Bau mit Mittelrisalit und Dach */
const palace = (x, z, o) => {
  const g = new R.Group(), b = G(x, z) - 1;
  const col = o.col === 'yellow' ? stoneLook(mat(0xe0c068)) : M[o.col] || M.stone;
  const rf = o.roof === 'copper' ? mat(0x5f9c84) : o.roof === 'slate' ? mat(0x56606c) : M.roof;
  g.position.set(x, 0, z);
  part(g, geo.boxB, col, 0, b, 0, o.w, o.h, o.d);
  part(g, new R.CylinderGeometry(0, 1, 1, 4, 1).rotateY(Math.PI / 4).translate(0, .5, 0), rf, 0, b + o.h, 0, o.w * .72, 7, o.d * .72);
  part(g, geo.boxB, col, 0, b, o.d * .5, o.w * .22, o.h * 1.25, 8);
  part(g, geo.dome, rf, 0, b + o.h * 1.25, o.d * .5, 7, 6, 5);
  for (const s of [1, -1]) part(g, geo.boxB, col, s * o.w * .5, b, 0, 12, o.h * 1.1, o.d + 6);
  scene.add(g); addBox(x, z, o.w / 2 + 6, o.d / 2 + 4, o.h + 7);
  return g;
};
/* Pagode mit Tempelhalle (Gotteshaus) */
const pagoda = (x, z, o) => {
  const g = new R.Group(), b = G(x, z) - .5, red = mat(0xa8322a), rf = mat(0x3a3c42);
  g.position.set(x, 0, z);
  let y = b, s = o.size;
  for (let i = 0; i < o.levels; i++) {
    part(g, geo.boxB, red, 0, y, 0, s * .6, 6, s * .6);
    part(g, new R.CylinderGeometry(s * .25, s * .78, 2.4, 4, 1).rotateY(Math.PI / 4).translate(0, 1.2, 0), rf, 0, y + 6, 0, 1, 1, 1);
    y += 8.4; s *= .86;
  }
  part(g, geo.cyl8, M.gold, 0, y, 0, .4, 12, .4);
  if (o.hall) {
    part(g, geo.boxB, red, 34, b, 0, 34, 10, 22);
    part(g, new R.CylinderGeometry(6, 26, 9, 4, 1).rotateY(Math.PI / 4).translate(0, 4.5, 0), rf, 34, b + 10, 0, 1, 1, .72);
  }
  scene.add(g);
  addBox(x, z, o.size * .45, o.size * .45, y - b + 10).holy = true;
  if (o.hall) addBox(x + 34, z, 19, 13, 20).holy = true;
  return g;
};
/* Schrein mit großem Torii (Gotteshaus) */
const shrine = (x, z, o) => {
  const g = new R.Group(), b = G(x, z) - .5, red = mat(0xc2362a), wood = mat(0x7a5a3a), rf = mat(0x4a5a4a);
  g.position.set(x, 0, z);
  part(g, geo.boxB, wood, 0, b, 0, o.size, 9, o.size * .7);
  part(g, new R.CylinderGeometry(4, o.size * .75, 8, 4, 1).rotateY(Math.PI / 4).translate(0, 4, 0), rf, 0, b + 9, 0, 1, 1, .75);
  for (const s of [1, -1]) part(g, geo.cyl8, red, s * 7, b, o.size * .9, .9, 16, .9);
  part(g, geo.box, red, 0, b + 15, o.size * .9, 20, 1.2, 1.4); part(g, geo.box, red, 0, b + 12.5, o.size * .9, 16, .8, .9);
  scene.add(g); addBox(x, z, o.size / 2 + 1, o.size * .35 + 1, 20).holy = true;
  return g;
};
const LMB = {
  mosque: l => mosque(...LM[l.at], l.w, l.r, l.mins, M[l.col] || M.white),
  church: l => church(...LM[l.at], l), temple: l => temple(...LM[l.at], l), palace: l => palace(...LM[l.at], l),
  pagoda: l => pagoda(...LM[l.at], l), shrine: l => shrine(...LM[l.at], l), landwall: () => {}
};
for (const l of CITY.landmarks) LMB[l.type](l);

/* Theodosianische Landmauern */
if (CITY.landmarks.some(l => l.type === 'landwall')) {
  const x0 = -1000, z0 = hornZ(x0) + hornW(x0) + 6, z1 = 630;
  for (let z = z0; z < z1; z += 24) {
    const h = G(x0, z);
    part(scene, geo.boxB, M.stone2, x0, h - 2, z + 12, 5, 14, 24);
    part(scene, geo.boxB, M.stone2, x0, h - 2, z, 10, 20, 10);
    addBox(x0, z + 12, 3, 12, 18);
  }
}
