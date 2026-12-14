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
const BUMPS = CITY.bumps;
const H0 = (x, z) => {
  const dw = waterDist(x, z);
  if (dw > 0) return -5 - Math.min(dw * .06, 15);
  const shore = sstep(clamp(-dw / 80, 0, 1));
  let h = 2.2 + shore * (10 + 12 * fbm(x * .003, z * .003) + 4 * noise(x * .012, z * .012));
  for (const [bx, bz, r, bh] of BUMPS) h += bh * Math.exp(-((x - bx) ** 2 + (z - bz) ** 2) / (r * r)) * shore;
  const e = Math.max(Math.abs(x), Math.abs(z)) - 1400;
  if (e > 0) h -= e * .14;
  return h;
};
/* Am Drachenhort ist der Boden eben, damit Plattform und Füße sauber aufliegen */
const LAIR_XZ = CITY.LM.lair, LAIR_H = H0(LAIR_XZ[0], LAIR_XZ[1]);
const H = (x, z) => {
  const h = H0(x, z), d = Math.hypot(x - LAIR_XZ[0], z - LAIR_XZ[1]);
  return d > 85 ? h : h + (LAIR_H - h) * sstep(clamp((85 - d) / 40, 0, 1));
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
{
  const wins = [];
  TEX.wall = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#f3ede2'; x.fillRect(0, 0, w, h); speckle(x, w, h, 900, .07, true); speckle(x, w, h, 500, .08);
    x.fillStyle = '#b9a88e'; x.fillRect(0, h - 26, w, 26);
    x.fillStyle = '#8a6a4a'; x.fillRect(0, h * .48, w, 6); x.fillRect(0, 10, w, 5);
    /* Abnutzung: Schmutz zum Sockel hin, Eckquader aus Stein */
    { const g = x.createLinearGradient(0, h * .55, 0, h); g.addColorStop(0, 'rgba(70,50,30,0)'); g.addColorStop(1, 'rgba(70,50,30,.28)'); x.fillStyle = g; x.fillRect(0, h * .55, w, h * .45); }
    for (let y = 16, k = 0; y < h - 26; y += 20, k++) for (const left of [1, 0]) {
      const qw = k % 2 ? 14 : 22, qx = left ? 0 : w - qw;
      x.fillStyle = `hsl(36,${16 + Math.random() * 8}%,${72 + Math.random() * 8}%)`; x.fillRect(qx, y, qw, 18);
      x.strokeStyle = 'rgba(80,60,40,.45)'; x.lineWidth = 1.5; x.strokeRect(qx + .5, y + .5, qw - 1, 17);
    }
    for (const row of [.14, .56]) for (const col of [.17, .5, .83]) {
      if (row > .5 && col === .5) continue;
      const cx = col * w, cy = row * h, ww = 34, hh = 52; wins.push([cx, cy, ww, hh]);
      x.fillStyle = '#6b4a2e'; x.fillRect(cx - ww / 2 - 5, cy - 4, ww + 10, hh + 10);
      x.fillStyle = '#2a2622'; x.beginPath(); x.moveTo(cx - ww / 2, cy + hh); x.lineTo(cx - ww / 2, cy + 12); x.quadraticCurveTo(cx, cy - 8, cx + ww / 2, cy + 12); x.lineTo(cx + ww / 2, cy + hh); x.fill();
      x.strokeStyle = '#5a3c22'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx, cy + 2); x.lineTo(cx, cy + hh); x.moveTo(cx - ww / 2, cy + hh * .55); x.lineTo(cx + ww / 2, cy + hh * .55); x.stroke();
      x.fillStyle = '#d9cdb5'; x.fillRect(cx - ww / 2 - 7, cy + hh + 4, ww + 14, 5);
      { const g = x.createLinearGradient(0, cy + hh + 9, 0, cy + hh + 40); g.addColorStop(0, 'rgba(60,45,30,.22)'); g.addColorStop(1, 'rgba(60,45,30,0)'); x.fillStyle = g; x.fillRect(cx - ww / 2, cy + hh + 9, ww, 31); }
    }
    x.fillStyle = '#5a3a22'; x.fillRect(w * .5 - 16, h - 70, 32, 64); x.fillStyle = '#3a2614'; x.fillRect(w * .5 - 12, h - 64, 24, 58);
  });
  TEX.wallGlow = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    for (const [cx, cy, ww, hh] of wins) if (Math.random() < .55) { const g = x.createLinearGradient(0, cy, 0, cy + hh); g.addColorStop(0, '#ffb45a'); g.addColorStop(1, '#ff8a2a'); x.fillStyle = g; x.fillRect(cx - ww / 2 + 2, cy + 8, ww - 4, hh - 8); }
  });
  TEX.roof = canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#e8e0da'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '70,80,40' : '60,40,30'},${.08 + Math.random() * .12})`; x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, 4 + Math.random() * 10, 3 + Math.random() * 6, 0, 0, 7); x.fill(); }
    for (let r = 0; r < 12; r++) { const y = r * h / 12; x.fillStyle = 'rgba(40,10,0,.35)'; x.fillRect(0, y, w, 2); for (let i = 0; i < 10; i++) { const xx = i * w / 10 + (r % 2) * 6; x.fillStyle = `rgba(255,255,255,${Math.random() * .25})`; x.beginPath(); x.ellipse(xx + 6, y + 6, 5, 5, 0, 0, Math.PI); x.fill(); x.fillStyle = 'rgba(50,15,0,.25)'; x.fillRect(xx, y, 1.5, h / 12); } }
  });
  TEX.roof.wrapS = TEX.roof.wrapT = R.RepeatWrapping; TEX.roof.repeat.set(3, 2);
  TEX.stone = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#e9e2d4'; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 10; r++) for (let i = 0; i < 6; i++) { const bx = i * w / 6 + (r % 2) * w / 12, by = r * h / 10; x.fillStyle = `hsl(38,${18 + Math.random() * 10}%,${78 + Math.random() * 12}%)`; x.fillRect(bx + 1.5, by + 1.5, w / 6 - 3, h / 10 - 3); }
    speckle(x, w, h, 700, .08, true);
  });
  TEX.stone.wrapS = TEX.stone.wrapT = R.RepeatWrapping; TEX.stone.repeat.set(2, 3);
  TEX.ground = canvasTex(256, 256, (x, w, h) => {
    const img = x.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const n = (noise(i / 16, j / 16) * .5 + noise(i / 5, j / 5) * .3 + Math.random() * .2) * 40 + 215, k = (j * w + i) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = n; img.data[k + 3] = 255; }
    x.putImageData(img, 0, 0);
  }, false);
  TEX.ground.wrapS = TEX.ground.wrapT = R.RepeatWrapping; TEX.ground.repeat.set(220, 220);
}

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

const sky = new R.Sky(); sky.scale.setScalar(4500); scene.add(sky);
{ const u = sky.material.uniforms; u.turbidity.value = 10; u.rayleigh.value = 3; u.mieCoefficient.value = .008; u.mieDirectionalG.value = .86; }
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
const TS = 3400, TN = coarse ? 220 : 280;
{
  const g = new R.PlaneGeometry(TS, TS, TN, TN); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, H(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const nr = g.attributes.normal, cols = new Float32Array(p.count * 3), tk = new Float32Array(p.count * 2), c = new R.Color(), t = new R.Color();
  const sea = C(0x3b5a52), quay = C(0xa8977a), grass = C(0x7d8448), forest = C(0x4e6232), ground = C(0xb89c74), rock = C(0x8a7d6c);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = p.getY(i), v = noise(x * .05, z * .05);
    if (h < 0) c.copy(sea);
    else if (h < 3.2) c.copy(quay);
    else {
      c.copy(noise(x * .008, z * .008) > .1 ? forest : grass).lerp(ground, clamp(cityD(x, z) * 1.3, 0, 1));
      if (nr.getY(i) < .8) c.lerp(rock, .7);
      c.multiplyScalar(.92 + v * .1);
    }
    cols.set([c.r, c.g, c.b], i * 3);
    // Pflaster in der Stadt, Felder auf ebenem Grasland außerhalb
    const cd = h >= 3.2 ? cityD(x, z) : 0;
    tk[i * 2] = clamp(cd * 1.8, 0, 1);
    tk[i * 2 + 1] = h > 4 && cd < .03 && nr.getY(i) > .93 && noise(x * .008, z * .008) <= .1 ? 1 : 0;
  }
  g.setAttribute('color', new R.BufferAttribute(cols, 3));
  g.setAttribute('tk', new R.BufferAttribute(tk, 2));
  const tm = new R.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .95, map: TEX.ground, envMapIntensity: .35 });
  tm.extensions = { derivatives: true };
  tm.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute vec2 tk;\nvarying vec2 vTk;\nvarying vec3 vTP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vTk = tk; vTP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec2 vTk;\nvarying vec3 vTP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec2 p = vTP.xz;
    if (vTk.x > .02) {
      vec2 q = p * vec2(.5, .7); q.x += floor(q.y) * .5;
      vec2 f = fract(q); float hh = fract(sin(dot(floor(q), vec2(12.9898, 78.233))) * 43758.5453);
      float e = smoothstep(.0, .14, min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)));
      float fw = length(fwidth(q)); float det = 1. - smoothstep(.25, .7, fw);
      vec3 avg = vec3(.2, .16, .115);
      vec3 cob = mix(vec3(.1, .085, .065), vec3(.25, .2, .145) * (.8 + .35 * hh), e);
      vec2 rd = mod(p + 7., 60.); float road = 1. - smoothstep(9., 12., min(min(rd.x, 60. - rd.x), min(rd.y, 60. - rd.y)) + 2.);
      cob *= 1. + road * .12;
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(avg, cob, det), clamp(vTk.x * 1.3, 0., 1.) * .9);
    }
    if (vTk.y > .02) {
      vec2 sz = vec2(95., 70.), cell = floor(p / sz); float hh = fract(sin(dot(cell, vec2(41.3, 289.1))) * 15731.7);
      if (hh < .6) {
        float coord = hh > .3 ? p.x : p.y, fw = fwidth(coord) * 1.3;
        float rows = .5 + .5 * sin(coord * 1.3) * (1. - smoothstep(.6, 2., fw));
        vec3 fc = hh < .2 ? vec3(.55, .42, .14) : hh < .4 ? vec3(.24, .32, .1) : vec3(.3, .2, .1);
        fc *= .85 + .25 * rows;
        vec2 fe = fract(p / sz); float border = smoothstep(.0, .025, min(min(fe.x, 1. - fe.x), min(fe.y, 1. - fe.y)));
        diffuseColor.rgb = mix(diffuseColor.rgb, fc, vTk.y * border * .8);
      }
    }
  }`);
  };
  const terr = new R.Mesh(g, tm); terr.receiveShadow = terr.castShadow = true; scene.add(terr);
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
  stone: mat(0xd8c8a6, { map: TEX.stone }), stone2: mat(0xbfae8c, { map: TEX.stone }), dark: mat(0x4b4f58), lead: mat(0x7d8a92, { metalness: .4, roughness: .5 }),
  pink: mat(0xd59a78), white: mat(0xeee8dc), wood: mat(0x6b4a2e), roof: mat(0xb5532f), gold: mat(0xd9a640, { metalness: .7, roughness: .35 }),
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
  const col = o.col === 'yellow' ? mat(0xe8c868, { map: TEX.stone }) : M[o.col] || M.stone;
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
/* Drachenhort */
{
  const [x, z] = LM.lair, h = G(x, z);
  for (let i = 0; i < 8; i++) { const a = .5 + i / 8 * 5.2; const r = part(scene, geo.ico0, mat(0x8a8070), x + Math.cos(a) * 32, G(x + Math.cos(a) * 32, z + Math.sin(a) * 32) + 1, z + Math.sin(a) * 32, rnd(4, 7), rnd(5, 11), rnd(4, 7)); r.rotation.set(rnd(0, 3), rnd(0, 3), 0); }
  part(scene, geo.cyl, mat(0x5a4632), x, h - 1.15, z, 9, 1.2, 9);
  for (let i = 0; i < 3; i++) part(scene, geo.ico, mat(0xd9cfb0), x + rnd(-3, 3), h + 1.3, z + rnd(-3, 3), 1.2, 1.6, 1.2);
}

/* ---------- Häusermeer (Instanzen) ---------- */
const cityMat = { wall: mat(0xffffff, { flatShading: false, map: TEX.wall, emissive: 0xffffff, emissiveMap: TEX.wallGlow, emissiveIntensity: 0, roughness: .95 }), roof: mat(0xffffff, { map: TEX.roof, roughness: .8 }) };
const ROAD = 60;
const onRoad = v => { const m = ((v % ROAD) + ROAD) % ROAD; return m < 7 || m > ROAD - 7; };
const lanternPos = [];
const houses = [], gardens = [];
let cityWalls = null, cityRoofs = null;
{
  const list = [];
  for (let x = -1100; x < 1200; x += 14) for (let z = -800; z < 720; z += 14) {
    const jx = x + srand() * 4 - 2, jz = z + srand() * 4 - 2, d = cityD(jx, jz);
    if (srand() > d * .92) { if (d > .25 && srand() < .3 && !onRoad(jx) && !onRoad(jz)) gardens.push(jx, jz); continue; }
    if (onRoad(jx) || onRoad(jz)) { if (srand() < .04) lanternPos.push(jx, G(jx, jz) + 4, jz); continue; }
    if (keepClear.some(([kx, kz, r]) => (jx - kx) ** 2 + (jz - kz) ** 2 < r * r)) continue;
    const w = 7 + srand() * 5, dd = 7 + srand() * 5, h0 = G(jx, jz);
    if (Math.abs(G(jx + 6, jz) - G(jx - 6, jz)) + Math.abs(G(jx, jz + 6) - G(jx, jz - 6)) > 7) continue;
    const ht = (5 + srand() * 6 + d * 5 + (srand() < .08 ? 6 : 0)) * CITY.house.hMul;
    list.push([jx, jz, w, dd, ht, h0]);
    const hb = addBox(jx, jz, w / 2, dd / 2, ht, h0);
    hb.house = { i: list.length - 1, x: jx, z: jz, w, d: dd, h: ht, b: h0, heat: 0, burn: 0, dead: false, box: hb };
    houses.push(hb.house);
  }
  const N = list.length;
  const walls = new R.InstancedMesh(geo.boxB, cityMat.wall, N);
  const roofs = new R.InstancedMesh(new R.ConeGeometry(.78, 1, 4).rotateY(Math.PI / 4).translate(0, .5, 0), cityMat.roof, N);
  const HS = CITY.house, pal = HS.pal.map(C), rp = HS.roofs.map(C);
  const o = new R.Object3D();
  list.forEach(([x, z, w, d, h, b], i) => {
    o.position.set(x, b - 1.5, z); o.scale.set(w, h + 1.5, d); o.rotation.set(0, 0, 0); o.updateMatrix(); walls.setMatrixAt(i, o.matrix);
    walls.setColorAt(i, pick(pal));
    o.position.y = b + h; o.scale.set(w * HS.over, (2.5 + w * .2) * HS.roofK, d * HS.over); o.updateMatrix(); roofs.setMatrixAt(i, o.matrix);
    roofs.setColorAt(i, pick(rp));
  });
  walls.castShadow = walls.receiveShadow = roofs.castShadow = roofs.receiveShadow = true;
  scene.add(walls, roofs);
  cityWalls = walls; cityRoofs = roofs;
}
/* Gärten zwischen den Häusern: runde Laubbäume */
{
  const n = gardens.length / 2, crown = new R.InstancedMesh(new R.IcosahedronGeometry(2.6, 0).translate(0, 5.5, 0), mat(0x4f7a34), n), trunk = new R.InstancedMesh(new R.CylinderGeometry(.35, .45, 4, 5).translate(0, 2, 0), mat(0x5a3c22), n);
  const o = new R.Object3D(); let k = 0;
  for (let i = 0; i < n; i++) {
    const x = gardens[i * 2], z = gardens[i * 2 + 1];
    if (keepClear.some(([kx, kz, r]) => (x - kx) ** 2 + (z - kz) ** 2 < r * r) || boxAt(x, z)) continue;
    o.position.set(x, G(x, z) - .3, z); const sc = .8 + srand() * .6; o.scale.set(sc, sc * (.9 + srand() * .4), sc); o.rotation.y = srand() * 6; o.updateMatrix();
    crown.setMatrixAt(k, o.matrix); trunk.setMatrixAt(k, o.matrix); crown.setColorAt(k, C(pick([0x4f7a34, 0x5d8a3a, 0x6b8a3a, 0x48702e]))); k++;
  }
  crown.count = trunk.count = k; crown.castShadow = trunk.castShadow = crown.receiveShadow = true; scene.add(crown, trunk);
}
/* Stadtmauer am Rand der Stadtgebiete, mit Türmen und Toren an den Straßen */
{
  const segs = [], towers = [];
  const inOther = (x, z, self) => CITY.regions.some((r, i) => i !== self && x > r[0] - 25 && x < r[1] + 25 && z > r[2] - 25 && z < r[3] + 25);
  const free = (x, z) => waterDist(x, z) < -14 && !keepClear.some(([kx, kz, r]) => (x - kx) ** 2 + (z - kz) ** 2 < (r + 12) ** 2) && Math.hypot(x - LM.lair[0], z - LM.lair[1]) > 120;
  CITY.regions.forEach(([x0, x1, z0, z1, f], ri) => {
    if (f < .8) return;
    const edges = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]];
    for (const [ax, az, bx, bz] of edges) {
      const L = Math.hypot(bx - ax, bz - az), n = Math.floor(L / 16), horiz = az === bz;
      for (let i = 0; i < n; i++) {
        const t = (i + .5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        if (!free(x, z) || inOther(x, z, ri)) continue;
        if (onRoad(horiz ? x : z)) continue;   // Tor, wo eine Straße durch die Mauer geht
        segs.push([x, z, horiz]);
        if (i % 7 === 3) towers.push([x, z]);
      }
    }
  });
  const W = new R.InstancedMesh(geo.boxB, M.stone2, segs.length), T = new R.InstancedMesh(geo.cyl, M.stone2, towers.length), TR = new R.InstancedMesh(geo.cone8 || new R.ConeGeometry(1, 1, 8).translate(0, .5, 0), mat(0x8a4a32), towers.length);
  const o = new R.Object3D();
  segs.forEach(([x, z, horiz], i) => { const b = G(x, z); o.position.set(x, b - 2, z); o.scale.set(horiz ? 16.5 : 4, 13, horiz ? 4 : 16.5); o.updateMatrix(); W.setMatrixAt(i, o.matrix); addBox(x, z, horiz ? 8.2 : 2, horiz ? 2 : 8.2, 11, b); });
  towers.forEach(([x, z], i) => { const b = G(x, z); o.position.set(x, b - 2, z); o.scale.set(6, 19, 6); o.updateMatrix(); T.setMatrixAt(i, o.matrix); o.position.y = b + 17; o.scale.set(7, 7, 7); o.updateMatrix(); TR.setMatrixAt(i, o.matrix); addBox(x, z, 6, 6, 24, b); });
  for (const m of [W, T, TR]) { m.castShadow = m.receiveShadow = true; scene.add(m); }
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
/* Felsen auf den Hügeln */
{
  const N = coarse ? 160 : 260, rk = new R.InstancedMesh(new R.IcosahedronGeometry(1, 0), mat(0x9a8f7c, { flatShading: true }), N);
  const o = new R.Object3D(); let k = 0, t = 0;
  while (k < N && t++ < 20000) {
    const x = srand() * 3000 - 1500, z = srand() * 3000 - 1500, h = H(x, z);
    if (h < 12 || cityD(x, z) > .05 || Math.hypot(x - LM.lair[0], z - LM.lair[1]) < 60) continue;
    o.position.set(x, h - .6, z); o.scale.set(2 + srand() * 4, 1.2 + srand() * 2.5, 2 + srand() * 4); o.rotation.set(srand() * 3, srand() * 3, 0); o.updateMatrix(); rk.setMatrixAt(k++, o.matrix);
  }
  rk.count = k; rk.castShadow = rk.receiveShadow = true; scene.add(rk);
}
/* Bäume außerhalb der Stadt */
{
  const N = coarse ? 900 : 1600;
  const fol = new R.InstancedMesh(new R.ConeGeometry(3, 9, 6).translate(0, 7, 0), mat(0x3d5a2c), N);
  const cyp = new R.InstancedMesh(new R.CylinderGeometry(.5, .6, 3, 5).translate(0, 1.5, 0), mat(0x5a3c22), N);
  const o = new R.Object3D(); let k = 0, t = 0;
  while (k < N && t++ < 60000) {
    const x = srand() * 3000 - 1500, z = srand() * 3000 - 1500, h = H(x, z);
    if (h < 4 || cityD(x, z) > .15 || noise(x * .01, z * .01) < -.2) continue;
    o.position.set(x, h - .5, z); o.scale.set(.8 + srand() * .5, .7 + srand() * .9, .8 + srand() * .5); o.rotation.y = srand() * 6; o.updateMatrix();
    fol.setMatrixAt(k, o.matrix); cyp.setMatrixAt(k, o.matrix); k++;
  }
  fol.count = cyp.count = k; fol.castShadow = cyp.castShadow = fol.receiveShadow = true; scene.add(fol, cyp);
}

/* ---------- Partikel ---------- */
const PVS = 'attribute float size;attribute vec4 col;varying vec4 vC;uniform float scale;void main(){vC=col;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*scale/-mv.z;gl_Position=projectionMatrix*mv;}';
const PFS = 'varying vec4 vC;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.05,d);gl_FragColor=vec4(pow(vC.rgb,vec3(2.2)),vC.a*a);}';
class PS {
  constructor(max, add) {
    this.max = max; this.i = 0; this.a = [];
    for (let k = 0; k < max; k++) this.a.push({ l: 0 });
    const g = this.g = new R.BufferGeometry();
    this.P = new Float32Array(max * 3); this.C = new Float32Array(max * 4); this.S = new Float32Array(max);
    g.setAttribute('position', new R.BufferAttribute(this.P, 3)); g.setAttribute('col', new R.BufferAttribute(this.C, 4)); g.setAttribute('size', new R.BufferAttribute(this.S, 1));
    this.m = new R.ShaderMaterial({ uniforms: { scale: { value: 400 } }, vertexShader: PVS, fragmentShader: PFS, transparent: true, depthWrite: false, blending: add ? R.AdditiveBlending : R.NormalBlending });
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
      S[k] = p.s0 + (p.s1 - p.s0) * t;
    }
    const at = this.g.attributes; at.position.needsUpdate = at.col.needsUpdate = at.size.needsUpdate = true;
  }
}
const fire = new PS(coarse ? 1600 : 2200, true), smoke = new PS(coarse ? 600 : 900, false);
const F0 = [1, .95, .65], F1 = [.9, .14, .02], SM0 = [.2, .18, .17], SM1 = [.5, .48, .46], F0b = [1, .62, .18];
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
const FOG_DAY = C(0xa9bfd4), FOG_SET = C(0xe0a070), FOG_NIGHT = C(0x1d2b42);
const setSky = dayT => {
  const a = dayT * Math.PI * 2;
  sunDir.set(Math.cos(a), Math.sin(a) * .95, .3).normalize();
  sky.material.uniforms.sunPosition.value.copy(sunDir);
  water.material.uniforms.sunDirection.value.copy(sunDir);
  const y = sunDir.y, day = clamp(y * 4 + .35, 0, 1), night = clamp(-y * 5, 0, 1);
  const fc = scene.fog.color;
  if (y >= 0) fc.copy(FOG_SET).lerp(FOG_DAY, clamp(y * 3, 0, 1)); else fc.copy(FOG_SET).lerp(FOG_NIGHT, night);
  // Nachts übernimmt das Sonnenlicht die Rolle des Mondes: kühles, helles Licht, damit man genug sieht
  sunL.intensity = day * 1.9 + night * .75 + .08;
  sunL.color.setRGB(lerp(1, .62, night), lerp(lerp(.62, .96, clamp(y * 3, 0, 1)), .74, night), lerp(lerp(.38, .9, clamp(y * 3, 0, 1)), 1, night));
  hemi.intensity = .2 + day * .16 + night * .3;
  cityMat.wall.emissiveIntensity = clamp(-y * 8 + .4, 0, 1.3);
  hemi.color.setRGB(lerp(.45, 1, day), lerp(.55, 1, day), lerp(.85, 1, day));
  renderer.toneMappingExposure = lerp(.74, 1.3, night);
  stars.material.opacity = night;
  lanterns.set(clamp(-y * 6 + .3, 0, 1));
  water.material.uniforms.sunColor.value.setRGB(1, lerp(.7, .95, day), lerp(.5, .85, day)).multiplyScalar(1 - night * .9);
  return { day, night };
};
