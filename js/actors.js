/* Drache 3D – Figuren: Drache, Reiter, Wachen, Bürger, Stützpunkte, Schiffe */

/* ---------- Drache ---------- */
const DM = {
  scale: mat(0x7d8a5e, { metalness: .15, roughness: .55 }), dark: mat(0x4e5840), belly: mat(0xcbb37c), horn: mat(0xe8dcc0),
  wing: mat(0x6e5c40, { side: R.DoubleSide, roughness: .9 }), saddle: mat(0x8a5a32, { roughness: .6 }), strap: mat(0x3a2414), metal: mat(0xb8b8b8, { metalness: .8, roughness: .3 }),
  eye: new R.MeshBasicMaterial({ color: 0xffc94a })
};
const dragon = {
  g: new R.Group(), body: new R.Group(), head: new R.Group(), wings: [], tail: [], legs: [],
  pos: new R.Vector3(), vel: new R.Vector3(), fwd: new R.Vector3(0, 0, -1), yaw: 0, pitch: 0, roll: 0, speed: 0, flap: 0, size: 1,
  state: 'landed', fold: 1, aim: 0, hover: 0, trick: null
};
dragon.g.rotation.order = 'YXZ';
dragon.g.add(dragon.body);
{
  const b = dragon.body, A = (g, m, x, y, z, sx, sy, sz, p = b) => part(p, g, m, x, y, z, sx, sy, sz);
  A(geo.ico, DM.scale, 0, 0, 0, 1.15, .95, 2.3);
  A(geo.ico, DM.belly, 0, -.42, -.1, .85, .6, 1.9);
  for (let i = 0; i < 4; i++) A(geo.ico0, DM.scale, 0, .3 + i * .28, -2.0 - i * .55, .6 - i * .05, .58 - i * .05, .7);
  const h = dragon.head; h.position.set(0, 1.4, -4.3); b.add(h);
  A(geo.ico, DM.scale, 0, 0, 0, .6, .45, .75, h);
  A(geo.ico, DM.scale, 0, -.12, -1.0, .42, .28, .7, h);
  A(geo.ico0, DM.dark, 0, .2, .35, .45, .3, .45, h);
  A(geo.box, DM.dark, 0, -.48, -.8, .7, .22, 1.3, h);
  A(geo.ico0, DM.eye, .45, .2, -.38, .13, .13, .13, h); A(geo.ico0, DM.eye, -.45, .2, -.38, .13, .13, .13, h);
  for (const s of [1, -1]) {
    const hr = part(h, new R.ConeGeometry(1, 1, 6), DM.horn, s * .38, .55, .55, .2, 1.4, .2); hr.rotation.set(1.15, 0, -s * .35);
    const h2 = part(h, new R.ConeGeometry(1, 1, 5), DM.horn, s * .55, .2, .55, .12, .7, .12); h2.rotation.set(1.3, 0, -s * .9);
  }
  for (let i = 0; i < 9; i++) { const z = -3.6 + i * .55; const sp = part(b, new R.ConeGeometry(1, 1, 5), DM.horn, 0, (z < -1.8 ? 1.3 + (-1.8 - z) * .05 : .95) - (i > 5 ? .1 : 0), z, .14, .5, .26); sp.rotation.x = -.5; if (i === 4 || i === 5) sp.visible = false; }
  /* Sattel mit Riemen */
  A(geo.box, DM.saddle, 0, 1.02, .2, .95, .28, 1.3);
  A(geo.box, DM.saddle, 0, 1.18, -.42, .5, .16, .14);
  A(geo.box, DM.saddle, 0, 1.18, .85, .8, .22, .18);
  for (const z of [-.1, .55]) { const r = part(b, new R.TorusGeometry(1, .04, 4, 18), DM.strap, 0, .05, z, 1.17, .98, 1); }
  for (const s of [1, -1]) A(geo.box, DM.metal, s * .5, .95, -.45, .06, .25, .12);
  /* Beine */
  for (const [x, z] of [[.75, -1.1], [-.75, -1.1], [.75, 1.1], [-.75, 1.1]]) { const l = part(b, geo.box, DM.dark, x, -1.0, z, .32, 1.1, .38); dragon.legs.push(l); }
  /* Schwanz */
  let parent = b;
  for (let i = 0; i < 9; i++) {
    const g = new R.Group(); g.position.set(0, i ? 0 : .1, i ? .9 : 2.1); parent.add(g);
    const s = .55 - i * .05; part(g, geo.ico0, i % 2 ? DM.dark : DM.scale, 0, 0, .45, s, s * .85, .72);
    dragon.tail.push(g); parent = g;
  }
  const tip = part(parent, new R.ConeGeometry(1, 1, 4), DM.dark, 0, 0, 1.1, .45, 1, .1); tip.rotation.x = Math.PI / 2;
  /* Flügel */
  for (const s of [1, -1]) {
    const sh = new R.Group(); sh.position.set(s * .85, .55, -.7); b.add(sh);
    const E = [s * 3.3, .3, .5], B1 = [s * 2.6, 0, 3.1];
    const ig = new R.BufferGeometry(); ig.setAttribute('position', new R.Float32BufferAttribute([0, 0, 0, ...E, ...B1, 0, 0, 0, ...B1, s * .3, 0, 2.3], 3)); ig.computeVertexNormals();
    sh.add(new R.Mesh(ig, DM.wing));
    part(sh, geo.box, DM.dark, s * 1.65, .15, .25, 3.4, .25, .25).rotation.y = -s * .15;
    const el = new R.Group(); el.position.set(...E); sh.add(el);
    const og = new R.BufferGeometry(); og.setAttribute('position', new R.Float32BufferAttribute([0, 0, 0, s * 4.4, -.2, 1.6, s * 2.9, 0, 3.5, 0, 0, 0, s * 2.9, 0, 3.5, B1[0] - E[0], B1[1] - E[1], B1[2] - E[2]], 3)); og.computeVertexNormals();
    el.add(new R.Mesh(og, DM.wing));
    part(el, geo.box, DM.dark, s * 2.2, -.1, .8, 4.6, .2, .2).rotation.y = -s * .36;
    dragon.wings.push({ sh, el, s });
  }
  scene.add(dragon.g);
}
/* Reiter im Sattel (Außenansicht) */
const seated = new R.Group();
{
  const cl = mat(0x2b3245), sk = mat(0xc8946a);
  part(seated, geo.box, cl, 0, .55, 0, .55, .8, .35);
  part(seated, geo.sph, sk, 0, 1.15, -.05, .2, .24, .22);
  part(seated, geo.cone, cl, 0, 1.15, .02, .26, .45, .26);
  for (const s of [1, -1]) { part(seated, geo.box, cl, s * .3, .2, -.25, .18, .18, .7); part(seated, geo.box, cl, s * .32, .55, -.35, .14, .14, .6); }
  dragon.g.add(seated);
}
/* Hände mit Handschuhen in der Ich-Perspektive */
const fpHands = new R.Group();
const handL = new R.Object3D(), handR = new R.Object3D();
{
  const glove = mat(0x3d2716, { roughness: .6 }), sleeve = mat(0x4a3424, { roughness: .8 }), buckle = DM.metal;
  for (const [s, anchor] of [[1, handR], [-1, handL]]) {
    const g = new R.Group(); g.position.set(s * .27, -.36, -.62); g.rotation.set(-.2, s * .2, s * -.25); fpHands.add(g);
    part(g, geo.box, glove, 0, 0, 0, .11, .09, .14);
    part(g, geo.box, glove, 0, -.035, -.06, .1, .06, .07);
    part(g, geo.box, sleeve, -s * .02, -.03, .26, .14, .13, .42);
    part(g, geo.box, buckle, 0, .03, .12, .145, .02, .04);
    anchor.position.set(0, -.02, -.07); g.add(anchor);
  }
  fpHands.visible = false; camera.add(fpHands);
}
const reins = [0, 1].map(() => { const m = new R.Mesh(new R.CylinderGeometry(.012, .012, 1, 4).rotateX(Math.PI / 2), DM.strap); m.visible = false; scene.add(m); return m; });
const stretch = (m, a, b) => { m.position.copy(a).add(b).multiplyScalar(.5); m.lookAt(b); m.scale.set(1, 1, a.distanceTo(b)); };
const dragonShadow = new R.Mesh(new R.CircleGeometry(4, 20), new R.MeshBasicMaterial({ color: 0, transparent: true, opacity: .3, depthWrite: false }));
dragonShadow.rotation.x = -Math.PI / 2; dragonShadow.layers.set(1); scene.add(dragonShadow);

/* ---------- Reiter zu Fuß ---------- */
const rider = { g: new R.Group(), pos: new R.Vector3(), yaw: 0, legs: [], arms: [], walk: 0 };
const riderMat = { cloak: mat(0x2b3245), cloth: mat(0x4a3a2c), skin: mat(0xc8946a), fez: mat(0x9c1f1a) };
{
  const g = rider.g;
  for (const s of [1, -1]) { const p = new R.Group(); p.position.set(s * .14, .9, 0); g.add(p); part(p, geo.box, riderMat.cloth, 0, -.45, 0, .16, .9, .18); rider.legs.push(p); }
  part(g, geo.box, riderMat.cloth, 0, 1.25, 0, .46, .7, .28);
  rider.cape = part(g, new R.ConeGeometry(.45, 1.3, 8).translate(0, -.65, 0), riderMat.cloak, 0, 1.7, .05, 1, 1, 1);
  for (const s of [1, -1]) { const p = new R.Group(); p.position.set(s * .3, 1.52, 0); g.add(p); part(p, geo.box, riderMat.cloak, 0, -.32, 0, .13, .65, .15); rider.arms.push(p); }
  part(g, geo.sph, riderMat.skin, 0, 1.78, 0, .16, .19, .17);
  rider.hood = part(g, new R.SphereGeometry(1, 10, 8, 0, 6.28, 0, 1.9), riderMat.cloak, 0, 1.82, .02, .2, .22, .21);
  rider.fez = part(g, new R.CylinderGeometry(.11, .13, .2, 10), riderMat.fez, 0, 1.98, 0, 1, 1, 1); rider.fez.visible = false;
  L1(g); scene.add(g);
}

/* ---------- Wachen & Bürger auf dem Straßennetz ---------- */
const nodes = new Map();
for (let i = -20; i <= 20; i++) for (let j = -14; j <= 12; j++) {
  const x = i * ROAD, z = j * ROAD;
  if (waterDist(x, z) < -10 && cityD(x, z) > .25 && !keepClear.some(([kx, kz, r]) => (x - kx) ** 2 + (z - kz) ** 2 < (r * .7) ** 2)) nodes.set(i + ',' + j, [i, j]);
}
const nodeList = [...nodes.values()];
const nbrs = ([i, j]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [i + a, j + b]).filter(([a, b]) => nodes.has(a + ',' + b) && waterDist((i + a / 2) * ROAD, (j + b / 2) * ROAD) < -6);
const npcMat = { guard: mat(0x8c1d18), guard2: mat(0x1f2a44), steel: mat(0x9aa0a6, { metalness: .6, roughness: .4 }), skin: riderMat.skin, white: mat(0xf2ede2), pole: mat(0x5a3c22) };
const civCols = [0x6f5b9a, 0x3f6f5a, 0xa8784a, 0x7a3b3b, 0x4a5f7a, 0xc9b28a, 0x5a4a3a].map(c => mat(c));
const npcs = [];
/* Bürger und Wachen: Rumpf, Kopf, Haar, Kleidung aus runden Formen; Arme und Beine schwingen beim Gehen */
const FIG = (() => {
  const cap = (r0, r1, h) => new R.CylinderGeometry(r1, r0, h, 9).translate(0, h / 2, 0), S = (r, sy = 1) => new R.SphereGeometry(r, 10, 8).scale(1, sy, 1), fit = l => weld(mergeGeo(l));
  const SK = 0xc99a74, W = 0xffffff, mats = propMat('fig', { roughness: .85 }), out = { mats, civ: [], guard: null };
  const lathe = pts => new R.LatheGeometry(pts.map(([x, y]) => new R.Vector2(x, y)), 11).scale(1, 1, .72);
  const head = (hair, y = 1.62) => [piece(S(.115, 1.18), SK, 0, y, 0), piece(cap(.055, .055, .14), SK, 0, y - .2, 0), piece(new R.SphereGeometry(.128, 10, 7, 0, 6.3, 0, 1.75), hair, 0, y + .025, .022, 1, 1.12, 1)];
  const leg = c => fit([piece(cap(.055, .085, .48), c, 0, -.88, 0), piece(cap(.08, .1, .44), c, 0, -.44, 0), piece(geo.box, 0x33241a, 0, -.9, -.05, .12, .1, .27)]);
  const arm = (c, h = SK) => fit([piece(cap(.045, .06, .3), c, 0, -.56, 0), piece(cap(.06, .075, .3), c, 0, -.28, 0), piece(S(.05), h, 0, -.6, 0)]);
  /* Rock/Kleid, Kittel mit Gürtel, Mantel */
  const hairs = [0x2a1d14, 0x4e3420, 0x8a6236, 0x9c9488, 0x5e2e1a];
  hairs.forEach((hc, i) => {
    const dress = i % 2 === 0, b = dress ? [piece(lathe([[.36, .06], [.3, .4], [.19, .95], [.21, 1.2], [.2, 1.36], [.07, 1.47]]), W, 0, 0, 0), piece(lathe([[.2, .93], [.2, 1.0]]), 0x4a3322, 0, 0, 0, 1.04, 1, 1.04), piece(geo.box, 0xe9e0cc, 0, .72, -.2, .24, .52, .02, .1)] : [piece(lathe([[.23, .66], [.2, .98], [.23, 1.22], [.2, 1.38], [.07, 1.47]]), W, 0, 0, 0), piece(lathe([[.215, .93], [.215, 1.01]]), 0x3b2818, 0, 0, 0, 1.03, 1, 1.03)];
    b.push(...head(hc)); if (dress) b.push(piece(S(.075), hc, 0, 1.6, .13)); if (i === 1) b.push(piece(new R.CylinderGeometry(.24, .25, .02, 12), 0xb9995e, 0, 1.71, 0), piece(cap(.13, .11, .12), 0xb9995e, 0, 1.7, 0)); if (i === 3) b.push(piece(lathe([[.32, .5], [.26, 1.1], [.21, 1.4]]), 0x6b5a48, 0, 0, .03, 1.02, 1, 1.05));
    out.civ.push(fit(b));
  });
  out.legs = [leg(0x4a3a2c), leg(0x3a4048)]; out.arm = arm(W);
  /* Wache: Kettenhemd, roter Wappenrock, Helm mit Nasenschutz, Schulterplatten, Umhang */
  const ST = 0x8d939b, RD = 0xa3211c;
  out.guard = fit([piece(lathe([[.28, .55], [.22, .98], [.25, 1.22], [.22, 1.38], [.08, 1.48]]), 0x55585f, 0, 0, 0), piece(lathe([[.3, .62], [.235, .98], [.262, 1.22], [.2, 1.4]]), RD, 0, 0, 0, .98, 1, 1.02), piece(geo.box, 0xd8b45a, 0, 1.16, -.19, .16, .2, .02), piece(lathe([[.245, .93], [.245, 1.02]]), 0x2e2018, 0, 0, 0, 1.03, 1, 1.03), piece(S(.12, .8), ST, .27, 1.38, 0), piece(S(.12, .8), ST, -.27, 1.38, 0), ...head(0x2a1d14), piece(new R.SphereGeometry(.142, 11, 8, 0, 6.3, 0, 1.7), ST, 0, 1.655, 0, 1, 1.25, 1.06), piece(geo.cone8, ST, 0, 1.8, 0, .06, .13, .06), piece(geo.box, ST, 0, 1.62, -.14, .03, .16, .03), piece(lathe([[.33, .35], [.29, .9], [.24, 1.4]]), 0x6e1714, 0, 0, .07, .95, 1, .95)]);
  out.gleg = leg(0x3a3c42); out.garm = arm(0x55585f, 0x3a2a1e);
  out.spear = fit([piece(geo.cyl8, 0x5c3f28, 0, -1.25, 0, .022, 2.7, .022), piece(geo.cone8, 0xb9bec5, 0, 1.45, 0, .05, .34, .03), piece(geo.box, RD, .12, 1.26, 0, .24, .2, .015)]);
  return out;
})();
const figMats = [0x8a6fae, 0x4f7f6c, 0xb8885a, 0x9a4e48, 0x5d7590, 0xd4c09a, 0x7a6450, 0xa87c3e, 0x7e8a58].map(c => { const m = clonePatch(FIG.mats); m.color.copy(C(c)); return m; });
const makeNPC = kind => {
  const g = new R.Group(), guard = kind === 'guard', cm = guard ? FIG.mats : pick(figMats), lg = [], ar = [];
  g.add(new R.Mesh(guard ? FIG.guard : pick(FIG.civ), cm));
  const L = guard ? FIG.gleg : pick(FIG.legs);
  for (const s of [1, -1]) {
    const l = new R.Mesh(L, FIG.mats); l.position.set(s * .1, .93, 0); g.add(l); lg.push(l);
    const a = new R.Mesh(guard ? FIG.garm : FIG.arm, cm); a.position.set(s * .27, 1.38, 0); a.rotation.z = s * .1; g.add(a); ar.push(a);
  }
  if (guard) { const sp = new R.Mesh(FIG.spear, FIG.mats); sp.position.set(-.34, 1.25, -.16); g.add(sp); ar[1].rotation.x = 0; }
  g.scale.setScalar(guard ? 1.1 : rnd(.96, 1.08));
  L1(g); scene.add(g);
  const n = pick(nodeList), o = { g, lg, ar, kind, x: n[0] * ROAD, z: n[1] * ROAD, node: n, tx: 0, tz: 0, yaw: 0, speed: guard ? 2.6 : rnd(1.4, 2.2), state: 'patrol', t: 0, walk: rnd(0, 6), wait: 0 };
  const nb = nbrs(n); const nx = nb.length ? pick(nb) : n; o.next = nx; o.tx = nx[0] * ROAD; o.tz = nx[1] * ROAD;
  npcs.push(o); return o;
};

/* ---------- Händler & Informant ---------- */
const makeVendor = (x, z, cloth, label) => {
  const g = new R.Group(), b = G(x, z);
  { const cm = clonePatch(FIG.mats); cm.color.copy(C(cloth)); const f = new R.Group(); f.add(new R.Mesh(FIG.civ[label === 'bazaar' ? 1 : 3], cm)); for (const s of [1, -1]) { const l = new R.Mesh(FIG.legs[0], FIG.mats), a = new R.Mesh(FIG.arm, cm); l.position.set(s * .1, .93, 0); a.position.set(s * .27, 1.38, 0); a.rotation.set(-.5, 0, s * .1); f.add(l, a); } f.scale.setScalar(1.08); g.add(f); }
  if (label === 'bazaar') { part(g, geo.boxB, mat(0x8a5a30), 0, 0, -1.6, 4, 1, 1.4); part(g, geo.boxB, mat(0xb83a2a, { side: R.DoubleSide }), 0, 2.6, -1.6, 4.6, .12, 2.6); for (let i = 0; i < 5; i++) part(g, geo.sph, mat(pick([0xd9a640, 0xa83a2a, 0x3a7a4a, 0xe08a30])), -1.6 + i * .8, 1.15, -1.6, .3, .2, .3); }
  else { part(g, geo.boxB, mat(0x6b4a2e), 1.2, 0, 0, 1.2, .9, 1.2); part(g, geo.cyl, mat(0x6b4a2e), -1.4, 0, .5, .35, 1.1, .35); }
  g.position.set(x, b, z); L1(g); scene.add(g);
  return { g, x, z };
};
const merchant = makeVendor(...LM.bazaar, 0x4f8296, 'bazaar');
const informant = makeVendor(...LM.tavern, 0x6a5a54, 'tavern');

/* ---------- Geschütze je Zeitalter ---------- */
const ERAS = ['Antike', 'Mittelalter', 'Dampfzeitalter', 'Moderne'];
const ERA_GUN = [
  { name: 'Speerschleudern', spd: 60, dmg: 7, cd: 2.4, range: 220, grav: 6, kind: 'bolt' },
  { name: 'Ballisten', spd: 85, dmg: 11, cd: 2.1, range: 260, grav: 4, kind: 'bolt' },
  { name: 'Kanonen', spd: 110, dmg: 18, cd: 2, range: 310, grav: 9, kind: 'ball' },
  { name: 'Flak', spd: 150, dmg: 15, cd: 1.25, range: 360, grav: 0, kind: 'flak' }
];
const gunMesh = era => {
  const g = new R.Group(), aim = new R.Group(); aim.position.y = 1.4; g.add(aim); g.userData.aim = aim;
  if (era <= 1) {
    part(g, geo.cyl8, M.wood, 0, 0, 0, 1.2, 1.4, 1.2);
    part(aim, geo.box, M.wood, 0, 0, -.6, .3, .3, 3.2);
    if (era === 1) { const bw = part(aim, geo.box, M.wood, 0, 0, -1.8, 3.2, .18, .18); bw.rotation.y = 0; part(aim, geo.box, M.iron, 0, .2, -1.2, .1, .1, 2.6); }
  } else if (era === 2) {
    part(g, geo.boxB, M.wood, 0, 0, 0, 1.8, 1.2, 2.2);
    part(aim, new R.CylinderGeometry(.35, .45, 3.4, 10).rotateX(Math.PI / 2), M.iron, 0, .2, -1, 1, 1, 1);
  } else {
    part(g, geo.cyl8, M.dark, 0, 0, 0, 1.4, 1.3, 1.4);
    for (const s of [.3, -.3]) part(aim, new R.CylinderGeometry(.12, .12, 3.6, 6).rotateX(Math.PI / 2), M.iron, s, .25, -1.6, 1, 1, 1);
    part(aim, geo.box, M.dark, 0, 0, 0, 1.4, .8, 1.4);
    const dish = part(g, new R.SphereGeometry(1, 10, 6, 0, 6.28, 0, 1), M.white, 0, 2.6, 1, .8, .4, .8); dish.rotation.x = -.8;
  }
  return g;
};

/* ---------- Stützpunkte des Drachenjäger-Ordens ---------- */
/* Grundwerte je Bauart; Name, Rolle und Ort kommen aus cities.js */
const KIND = {
  tower: { hp: 320, r: 10, h: 72, guns: [[0, 52, 0], [0, 58, 0]] },
  winch: { hp: 140, r: 7, h: 16, guns: [[0, 14, 0]] },
  bastion: { hp: 260, r: 24, h: 18, guns: [[-14, 13, -8], [14, 13, -8], [0, 13, 12]] },
  barracks: { hp: 260, r: 24, h: 14, guns: [[16, 12, 16], [-16, 12, -16]] },
  lighthouse: { hp: 160, r: 9, h: 34, guns: [[0, 22, 0], [5, 8, 5]] },
  battery: { hp: 220, r: 22, h: 12, guns: [[-12, 9, 0], [0, 9, -6], [12, 9, 0]] },
  fort: { hp: 360, r: 38, h: 34, guns: [[-24, 30, 0], [20, 32, -14], [14, 28, 22], [0, 18, 0]] },
  keep: { hp: 420, r: 30, h: 46, guns: [[0, 40, 0], [-20, 10, -20], [20, 10, 20], [20, 10, -20]] }
};
const TDEF = CITY.targets.map(t => { const k = KIND[t.kind]; return Object.assign({}, k, t, { hp: Math.round(k.hp * CITY.hpMul * 3) }); });
const targets = [];
/* Banner im Wind: Schwalbenschwanz mit hellem Drachenkreuz */
const bannerGeo = (() => { const g = new R.PlaneGeometry(6.8, 4.2, 12, 4).translate(3.4, 0, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getX(i) > 6.7) p.setX(i, 6.8 - (1 - Math.abs(p.getY(i)) / 2.1) * 1.6); return g; })();
const bannerMat = patch(new R.MeshStandardMaterial({ color: C(0xb81a18), roughness: .85, side: R.DoubleSide }), 'banner', sh => {
  sh.vertexShader = 'uniform float uTime; varying vec2 vBn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { vBn = position.xy; float k = position.x / 6.8; vec2 o = modelMatrix[3].xz; transformed.z += sin(position.x * 1.1 - uTime * 4.2 + o.x) * .55 * k; transformed.y += sin(position.x * .7 - uTime * 3. + o.y) * .25 * k - k * k * .5; }');
  sh.fragmentShader = 'varying vec2 vBn;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n { vec2 q = vBn - vec2(2.6, 0.); float r = length(q), w = fwidth(r) + .01; float m = 1. - smoothstep(.13, .13 + w, abs(r - 1.15)); m = max(m, bx(vec2(abs(q.x) - abs(q.y), 0.) * .7, vec2(.13, 1.), vec2(w)) * step(r, 1.15)); m = max(m, 1. - smoothstep(.0, w, 1.9 - abs(q.y)) ); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .58, .34), m * .9); diffuseColor.rgb *= .8 + .2 * sin(vBn.x * 1.1 - uTime * 4.2); }');
});
const ORD = new Map();
const orderMat = m => {
  if (!ORD.has(m)) { let n; if (m === M.roof || m === M.lead) n = mat(0x2f3138, { flatShading: false }); else if (m.userData.patch) n = stoneLook(mat(0x4a4248, { flatShading: false })); else { n = m.clone(); n.color.lerp(C(0x2a2226), .6); n.flatShading = false; } ORD.set(m, n); }
  return ORD.get(m);
};
const buildTarget = d => {
  const [x, z] = LM[d.id], b = G(x, z), g = new R.Group(); g.position.set(x, 0, z);
  const P = (gg, m, px, py, pz, sx, sy, sz) => part(g, gg, m, px, b + py, pz, sx, sy, sz);
  if (d.kind === 'tower') {
    P(geo.cyl, M.stone, 0, -2, 0, 8, 46, 8);
    P(geo.cyl, M.stone2, 0, 20, 0, 8.3, 1.2, 8.3);
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; P(geo.box, M.dark, Math.cos(a) * 8.1, 36, Math.sin(a) * 8.1, 1.2, 3, 1.2).rotation.y = -a; }
    P(geo.cyl, M.stone2, 0, 44, 0, 9.4, 2, 9.4);
    P(geo.cyl, M.stone, 0, 46, 0, 7.6, 7, 7.6);
    P(geo.cone, M.lead, 0, 53, 0, 8.4, 16, 8.4);
    P(geo.cyl, M.glow, 0, 49.6, 0, 7.75, 1.4, 7.75);
    addBox(x, z, 8, 8, 70);
  } else if (d.kind === 'winch') {
    P(geo.cyl8, M.stone2, 0, -2, 0, 5, 14, 5); P(geo.cone8, M.roof, 0, 12, 0, 5.8, 5, 5.8);
    P(geo.box, M.wood, 0, 3, (d.side || 1) * 6, 6, 3, 3);
    addBox(x, z, 5, 5, 17);
  } else if (d.kind === 'bastion') {
    P(geo.boxB, M.stone2, 0, -2, 0, 44, 14, 34);
    P(geo.boxB, M.stone, 0, 12, 20, 14, 6, 6); P(geo.cone8, M.lead, 0, 18, 20, 5, 10, 5);
    for (const [px, pz] of [[-22, -17], [22, -17], [-22, 17], [22, 17]]) { P(geo.cyl8, M.stone2, px, -2, pz, 4, 17, 4); P(geo.cone8, M.lead, px, 15, pz, 4.5, 5, 4.5); }
    P(geo.boxB, M.wood, 6, 12, -4, 8, 3, 6);
    addBox(x, z, 22, 17, 16);
  } else if (d.kind === 'barracks') {
    for (const [px, pz, w, dd] of [[0, -22, 50, 4], [0, 22, 50, 4], [-23, 0, 4, 40], [23, 0, 4, 40]]) { P(geo.boxB, M.stone2, px, -2, pz, w, 12, dd); addBox(x + px, z + pz, w / 2, dd / 2, 10); }
    P(geo.boxB, M.white, -8, 0, -12, 26, 8, 10); P(geo.boxB, M.roof, -8, 8, -12, 27, 1.5, 11);
    P(geo.boxB, M.wood, 10, 0, 8, 10, 5, 10);
    P(geo.box, M.wood, 0, 10, 0, .4, 20, .4); P(geo.box, M.red, 3.2, 16, 0, 6, 4, .1);
  } else if (d.kind === 'lighthouse') {
    P(geo.cyl8, M.stone2, 0, -8, 0, 14, 10, 12);
    P(geo.boxB, M.white, 0, 2, 0, 14, 8, 9);
    P(geo.cyl8, M.white, 0, 2, 0, 3.5, 22, 3.5); P(geo.cone8, M.lead, 0, 24, 0, 4.2, 7, 4.2);
    P(geo.cyl, M.glow, 0, 20.5, 0, 3.6, 1.4, 3.6);
  } else if (d.kind === 'battery') {
    P(geo.boxB, M.stone2, 0, -2, 0, 40, 10, 16);
    for (let i = 0; i < 6; i++) P(geo.boxB, M.wood, -15 + i * 6, 8, 8, 2.4, 1.6, 2.4);
    addBox(x, z, 20, 8, 8);
  } else if (d.kind === 'fort') {
    for (const [px, pz, r, h] of [[-24, 0, 10, 34], [20, -14, 11, 36], [14, 22, 8, 30]]) { P(geo.cyl8, M.stone2, px, -4, pz, r, h, r); P(geo.cone8, M.lead, px, h - 4, pz, r + 1, 9, r + 1); addBox(x + px, z + pz, r, r, h); }
    for (const [ax, az, bx2, bz] of [[-24, 0, 20, -14], [20, -14, 14, 22], [14, 22, -24, 0]]) { const w = Math.hypot(bx2 - ax, bz - az); const m = P(geo.boxB, M.stone, (ax + bx2) / 2, -4, (az + bz) / 2, w, 18, 3); m.rotation.y = -Math.atan2(bz - az, bx2 - ax); }
  } else if (d.kind === 'keep') {
    /* Japanischer Burgturm auf Steinsockel mit geschwungenen Dächern */
    P(geo.boxB, M.stone2, 0, -3, 0, 54, 12, 54);
    let y = 9, w = 30;
    for (let i = 0; i < 4; i++) { P(geo.boxB, M.white, 0, y, 0, w, 7, w * .8); P(geo.cone8, M.lead, 0, y + 7, 0, w * .82, 4, w * .7); y += 9; w *= .8; }
    P(geo.cone8, M.gold, 0, y + 2, 0, 1.5, 4, 1.5);
    addBox(x, z, 27, 27, 46);
  }
  /* Stützpunkte des Ordens: dunkler Basalt mit Mauerfugen, rote Banner; hebt sich klar von der hellen Stadt ab */
  /* gleiche Materialien zu je einem Netz verschmelzen: viel weniger Zeichenaufrufe */
  const by = new Map(); g.updateMatrixWorld(true);
  for (const n of [...g.children]) { if (!n.isMesh || n.material === M.glow) continue; const m = orderMat(n.material); if (!by.has(m)) by.set(m, []); n.updateMatrix(); by.get(m).push({ g: n.geometry, c: 0xffffff, m: n.matrix.clone() }); g.remove(n); }
  for (const [m, l] of by) g.add(new R.Mesh(weld(mergeGeo(l)), m));
  for (let k = 0; k < 2; k++) {
    const a = k * Math.PI + .6, rr = d.r * .8, px = Math.cos(a) * rr, pz = Math.sin(a) * rr, ph = d.h + 6;
    part(g, geo.cyl8, M.dark, px, b - 2, pz, .45, ph + 4, .45);
    const fl = new R.Mesh(bannerGeo, bannerMat); fl.position.set(px + .4, b + ph - 3.4, pz); g.add(fl);
  }
  scene.add(g);
  const t = { d, id: d.id, name: d.name, x, z, base: b, g, hp: d.hp, max: d.hp, revealed: false, weak: false, dead: false, sink: 0, burn: 0, guns: [] };
  targets.push(t);
  return t;
};
TDEF.forEach(buildTarget);
/* ---------- Schutzbann: jeder Stützpunkt wird von einer Anlage am Boden geschützt ----------
   Netz (fängt den Drachen), Harpunen-Ballista (schwere Treffer), Alarmglocke (Stadt rüstet schneller auf).
   Solange sie steht, prallt Drachenfeuer am Stützpunkt fast wirkungslos ab. Zu Fuß sabotieren! */
const WNAME = { netz: 'Drachennetz', harpune: 'Harpunen-Ballista', glocke: 'Alarmglocke' };
const wards = [];
{
  const VIO = mat(0x7a1614), ROPE = new R.MeshStandardMaterial({ color: 0x3a2a1a, wireframe: true });
  targets.forEach((t, i) => {
    let wx = 0, wz = 0, ok = false;
    for (let k = 0; k < 36 && !ok; k++) {
      const a = k * 2.4 + i, rr = t.d.r + 12 + (k % 4) * 7; wx = t.x + Math.cos(a) * rr; wz = t.z + Math.sin(a) * rr;
      ok = waterDist(wx, wz) < -6 && !boxAt(wx, wz) && !boxAt(wx + 3, wz) && !boxAt(wx - 3, wz) && Math.abs(G(wx + 3, wz) - G(wx - 3, wz)) < 3;
    }
    if (!ok) return;
    const kind = ['netz', 'harpune', 'glocke'][i % 3], g = new R.Group(), b = G(wx, wz);
    if (kind === 'netz') {
      part(g, geo.cyl8, M.wood, -4.5, -1, 0, .3, 11, .3); part(g, geo.cyl8, M.wood, 4.5, -1, 0, .3, 11, .3);
      const net = new R.Mesh(new R.PlaneGeometry(9, 7, 9, 7), ROPE); net.position.set(0, 6, 0); g.add(net);
      part(g, geo.cyl8, M.wood, 0, 1.2, 1.6, 1.1, 1.1, 1.1).rotation.z = Math.PI / 2;
      part(g, geo.box, VIO, 0, 10, 0, 9.4, .5, .5);
    } else if (kind === 'harpune') {
      part(g, geo.boxB, M.wood, 0, 0, 0, 4, 1.4, 5);
      const arm = part(g, geo.box, M.wood, 0, 2.6, 0, 6, .4, .6); arm.rotation.x = -.5;
      const sh = part(g, geo.cyl8, M.iron, 0, 1.8, -.5, .18, 7, .18); sh.rotation.x = -1.1;
      part(g, geo.cone8, M.iron, 0, 5.2, -3.3, .45, 1.2, .45).rotation.x = -1.1;
      part(g, geo.box, VIO, 0, 1.7, 2.6, 4.2, 1, .2);
    } else {
      for (const [px, pz] of [[-2, -2], [2, -2], [2, 2], [-2, 2]]) part(g, geo.cyl8, M.wood, px, -1, pz, .25, 8, .25);
      part(g, geo.cone8, VIO, 0, 7, 0, 3.4, 3, 3.4);
      part(g, geo.cone8, M.gold, 0, 4.6, 0, 1.1, 1.8, 1.1);
    }
    g.position.set(wx, b, wz); g.rotation.y = Math.atan2(t.x - wx, t.z - wz); L1(g); scene.add(g);
    const w = { t, kind, name: WNAME[kind], x: wx, z: wz, g, dead: false, cd: rnd(1, 3) };
    t.ward = w; wards.push(w);
    /* zwei Wachen stehen an der Anlage und schauen sich um */
    for (let k = 0; k < 2; k++) {
      const n = makeNPC('guard'), a = k * Math.PI + rnd(-.5, .5);
      n.post = { t, x: wx + Math.cos(a) * 6, z: wz + Math.sin(a) * 6, yaw: a + Math.PI / 2, ph: rnd(0, 6) };
      n.x = n.post.x; n.z = n.post.z; n.state = 'post'; n.yaw = n.post.yaw;
    }
  });
}
const wardDownLook = w => {
  if (w.down) return; w.down = true;
  w.g.rotation.z = .5; w.g.position.y -= 1.2;
  w.g.traverse(c => { if (c.isMesh) { c.userData.m0 = c.userData.m0 || c.material; c.material = M.burnt; } });
};
const wardUpLook = w => { if (!w.down) return; w.down = false; w.g.rotation.z = 0; w.g.position.y += 1.2; w.g.traverse(c => { if (c.isMesh && c.userData.m0) c.material = c.userData.m0; }); };
/* Sperrkette (nur wo die Stadt eine hat) */
const chain = (() => {
  if (!CITY.chain) return { position: { y: 0 } };
  const a = LM[CITY.chain[0]], b = LM[CITY.chain[1]], g = new R.Group();
  const n = 26;
  for (let i = 0; i <= n; i++) { const t = i / n; const l = part(g, new R.TorusGeometry(1, .25, 4, 8), M.iron, lerp(a[0], b[0], t), .4 + Math.sin(t * Math.PI) * -.2, lerp(a[1], b[1], t), 1, 1, 1); l.rotation.set(i % 2 ? Math.PI / 2 : 0, Math.PI / 2, 0); }
  for (let i = 1; i < 6; i++) part(g, geo.cyl8, M.wood, lerp(a[0], b[0], i / 6), -.5, lerp(a[1], b[1], i / 6), 1.4, 1.4, 1.4);
  scene.add(g); return g;
})();
const placeGuns = (t, era) => {
  for (const gn of t.guns) { scene.remove(gn.m); }
  t.guns = [];
  if (t.dead) return;
  const extra = era >= 2 ? [[t.d.r * .6, t.d.h * .5, -t.d.r * .6]] : [];
  for (const [ox, oy, oz] of [...t.d.guns, ...(era >= 3 ? extra : [])]) {
    const m = gunMesh(era); m.position.set(t.x + ox, t.base + oy, t.z + oz); m.traverse(c => { c.castShadow = true; }); scene.add(m);
    t.guns.push({ m, x: t.x + ox, y: t.base + oy + 1.5, z: t.z + oz, hp: 70, cd: rnd(.5, 3), dead: false, t });
  }
};
const burnTarget = t => { t.g.traverse(c => { if (c.isMesh && !c.userData.m0) c.userData.m0 = c.material; if (c.isMesh && c.material === bannerMat) c.visible = false; else if (c.isMesh && c.material !== M.glow) c.material = M.burnt; else if (c.isMesh) c.visible = false; }); };
const unburnTarget = t => { t.g.traverse(c => { if (c.isMesh && c.userData.m0) { c.material = c.userData.m0; c.visible = true; } }); };

/* ---------- Schiffe ---------- */
const ships = [];
const shipLanes = CITY.ships();
const buildShip = (sh, era) => {
  if (sh.g) scene.remove(sh.g);
  const g = new R.Group();
  part(g, geo.boxB, mat(0x4a3220), 0, -1, 0, 6, 3, 20);
  part(g, new R.ConeGeometry(3, 6, 4).rotateX(-Math.PI / 2).rotateZ(Math.PI / 4), mat(0x4a3220), 0, .5, -13, 1, 1, 1);
  if (era < 2) {
    for (const z of [-4, 4]) { part(g, geo.box, M.wood, 0, 9, z, .3, 18, .3); part(g, geo.box, M.sail, 0, 10, z, 9, 9, .1); }
    part(g, geo.box, M.red, 0, 18.5, -4, .1, 1.5, 3);
  } else {
    part(g, geo.boxB, M.white, 0, 2, 2, 5, 3, 9); part(g, geo.cyl, M.dark, 0, 5, 2, 1, 6, 1);
  }
  g.position.set(sh.x, 0, sh.z); L1(g); scene.add(g); sh.g = g;
};
for (let i = 0; i < shipLanes.length; i++) { const sh = { lane: shipLanes[i], s: rnd(-1400, 1200), x: 0, z: 0, hp: 40, dead: 0, burn: 0, spd: rnd(6, 10) }; [sh.x, sh.z] = sh.lane(sh.s); buildShip(sh, 1); ships.push(sh); }
