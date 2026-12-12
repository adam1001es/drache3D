/* Drache 3D – Städte. Jede Stadt: Geografie (Wasser, Hügel), Wahrzeichen (Gotteshäuser bleiben unversehrt),
   violette Stützpunkte des Ordens, Häuserstil, Schiffsrouten, Kartennamen.
   Welche Stadt gebaut wird, steht im Spielstand (S.city) oder in der Adresse (?stadt=athen). */
const CITY_ORDER = ['istanbul', 'athen', 'wien', 'paris', 'tokio'];
const CITY_ID = (() => {
  try {
    const q = new URLSearchParams(location.search).get('stadt');
    if (q && CITY_ORDER.includes(q)) return q;
    const s = JSON.parse(localStorage.getItem('drache3d-istanbul-v1') || 'null');
    if (s && CITY_ORDER.includes(s.city)) return s.city;
  } catch (e) {}
  return 'istanbul';
})();

/* Hilfen (zur Laufzeit; clamp, sstep usw. kommen aus world.js) */
const _river = (d, w) => w - Math.abs(d);

const CITIES = {
  /* ------------------------------------------------------------------ Istanbul */
  istanbul: {
    name: 'Istanbul', era: 1, hpMul: 1, next: 'athen',
    waterDist(x, z) {
      const bosX = z => 470 + 70 * Math.sin(z * .0028 + .6);
      const hornZ = x => -20 - (380 - x) * .13 + 25 * Math.sin(x * .006);
      const hornW = x => 38 + 42 * clamp((x + 900) / 1250, 0, 1);
      const d1 = 150 - Math.abs(x - bosX(z));
      const d2 = z - (640 + 50 * Math.sin(x * .004) + 25 * Math.sin(x * .011));
      const d3 = x < 420 && x > -1050 ? Math.min(hornW(x) - Math.abs(z - hornZ(x)), x + 1050) : -1e9;
      return Math.max(d1, d2, d3);
    },
    bumps: [[80, -230, 110, 26], [200, 200, 120, 14], [-300, 80, 140, 18], [1000, -100, 220, 70], [-1250, -1050, 260, 55], [250, -1250, 120, 30], [-600, 300, 200, 12]],
    regions: [[-1000, 380, -60, 680, 1], [-650, 380, -720, 60, .95], [600, 1150, -520, 700, .7]],
    center: [0, 100], menuC: [300, 60], menuStart: [-150, 70, 330, -1.9],
    LM: {
      galata: [80, -230], sophia: [120, 280], blue: [60, 430], sulei: [-300, 80], topkapi: [200, 170], kaserne: [-40, 330],
      bazaar: [-180, 250], tavern: [150, -165], chainN: [280, -105], chainS: [280, 92], kiz: [540, 380], uskudar: [720, 200], rumeli: [250, -1250], lair: [-1250, -1050]
    },
    clear: { galata: 30, sophia: 55, blue: 55, sulei: 50, topkapi: 50, kaserne: 40, bazaar: 22, tavern: 14, chainN: 18, chainS: 18, uskudar: 40, rumeli: 70 },
    lanternAt: ['galata', 'sophia', 'blue', 'sulei', 'topkapi', 'kaserne', 'bazaar', 'tavern'],
    landmarks: [
      { type: 'mosque', at: 'sophia', w: 58, r: 17, mins: 4, col: 'pink' },
      { type: 'mosque', at: 'blue', w: 52, r: 15, mins: 6 },
      { type: 'mosque', at: 'sulei', w: 48, r: 14, mins: 4 },
      { type: 'landwall', x: -1000 }
    ],
    targets: [
      { id: 'galata', kind: 'tower', tag: 'command', name: 'Galataturm', role: 'Kommandoposten des Ordens', weak: 'Das Signalfeuer unter dem Dach' },
      { id: 'chainN', kind: 'winch', name: 'Kettenwinde Nord', role: 'Hält die Sperrkette am Goldenen Horn', weak: 'Das Holzgetriebe der Winde', side: 1 },
      { id: 'chainS', kind: 'winch', name: 'Kettenwinde Süd', role: 'Hält die Sperrkette am Goldenen Horn', weak: 'Das Holzgetriebe der Winde', side: -1 },
      { id: 'topkapi', kind: 'bastion', name: 'Bastion am Serail', role: 'Geschützbatterie über der Palastspitze', weak: 'Das Pulverlager im Hof' },
      { id: 'kaserne', kind: 'barracks', tag: 'barracks', name: 'Kaserne der Drachenjäger', role: 'Hier werden die Wachen ausgebildet', weak: 'Die Holzställe im Innenhof' },
      { id: 'kiz', kind: 'lighthouse', name: 'Leanderturm', role: 'Wachposten mitten im Bosporus', weak: 'Der Leuchtturm-Aufsatz' },
      { id: 'uskudar', kind: 'battery', name: 'Küstenbatterie Üsküdar', role: 'Bewacht die asiatische Seite', weak: 'Die Munitionskisten am Kai' },
      { id: 'rumeli', kind: 'fort', name: 'Festung Rumeli Hisarı', role: 'Riegelt den Bosporus im Norden ab', weak: 'Die Holzdecken der Haupttürme' }
    ],
    chain: ['chainN', 'chainS'],
    ships() {
      const bosX = z => 470 + 70 * Math.sin(z * .0028 + .6), hornZ = x => -20 - (380 - x) * .13 + 25 * Math.sin(x * .006);
      return [s => [bosX(s) + 40, s], s => [bosX(-s) - 50, -s], s => [bosX(s * .8) + 10, s * .8], s => [s * 1.2, 760 + Math.sin(s * .003) * 40], s => [-s * .8, 820],
        s => [clamp(s * .35, -900, 380), hornZ(clamp(s * .35, -900, 380))], s => [bosX(-s * .9) + 70, -s * .9]];
    },
    gulls: [100, 700, -400, 600],
    house: { pal: [0xeadcc2, 0xe5c89e, 0xd8b088, 0xf2e8d8, 0xd2a888, 0xe9d2b6, 0xa8785a, 0xc98f6a, 0xf0dcc8], roofs: [0xb5532f, 0xa84a2a, 0xc0603a, 0x9a4a30], hMul: 1, roofK: 1, over: 1.1 },
    labels: [['Goldenes Horn', -400, -60], ['Bosporus', 470, -700], ['Marmarameer', -200, 950], ['Galata', 20, -330], ['Altstadt', -300, 450], ['Üsküdar', 900, 300]],
    shop: 'Händler am Großen Basar',
    intro: ['In der Taverne bei Galata wartet ein Informant, am Großen Basar ein Händler.', 'Erkunde Istanbul zu Fuß oder greif direkt an. Je länger du wartest, desto mehr rüstet die Stadt auf.'],
    won: 'Alle Stützpunkte des Drachenjäger-Ordens sind gefallen. Die Menschen der Stadt jubeln, die gefangenen Drachen sind frei. Doch der Orden sammelt sich in Athen.',
    notes: { chain: 'Die Sperrkette versinkt im Goldenen Horn.', command: 'Ohne Kommandoposten rüstet die Stadt langsamer auf.', barracks: 'Ohne Kaserne kommen weniger neue Wachen.' }
  },

  /* ------------------------------------------------------------------ Athen */
  athen: {
    name: 'Athen', era: 1, hpMul: 1.2, next: 'wien',
    waterDist(x, z) {
      const coast = z - (600 + x * .28 + 40 * Math.sin(x * .005) + 18 * Math.sin(x * .017));
      const bay = 130 - Math.hypot(x + 520, (z - 600) * 1.2);
      return Math.max(coast, bay);
    },
    bumps: [[100, 120, 80, 46], [520, -300, 100, 78], [-60, 300, 90, 26], [-40, 20, 50, 10], [1150, 50, 320, 120], [-1150, -1050, 280, 85], [-800, -700, 300, 40]],
    regions: [[-950, 900, -650, 560, 1], [-760, -300, 300, 640, .8]],
    center: [0, 0], menuC: [60, 80], menuStart: [-300, 90, 260, -2.2],
    LM: {
      akro: [100, 120], kapni: [-170, -70], mosch: [-40, -110], zeus: [380, 300], bazaar: [-130, 60], tavern: [230, -40],
      lyka: [520, -300], pir: [-380, 415], ker: [-420, -140], phil: [-70, 290], leucht: [-560, 610], stad: [430, 60], lair: [-1150, -1050]
    },
    clear: { akro: 70, kapni: 30, mosch: 26, zeus: 45, bazaar: 24, tavern: 16, lyka: 30, pir: 40, ker: 40, phil: 60, stad: 50 },
    lanternAt: ['akro', 'kapni', 'mosch', 'zeus', 'bazaar', 'tavern'],
    landmarks: [
      { type: 'temple', at: 'akro', w: 30, d: 66, h: 16, col: 'white', base: 2 },
      { type: 'temple', at: 'zeus', w: 34, d: 70, h: 18, col: 'stone', ruin: true },
      { type: 'church', at: 'kapni', len: 34, w: 22, h: 12, dome: 8, col: 'pink' },
      { type: 'mosque', at: 'mosch', w: 26, r: 8, mins: 1 }
    ],
    targets: [
      { id: 'lyka', kind: 'tower', tag: 'command', name: 'Burg am Lykabettus', role: 'Kommandoposten des Ordens auf dem Felsen', weak: 'Die Signalfeuer auf der Spitze' },
      { id: 'pir', kind: 'battery', name: 'Hafenbatterie Piräus', role: 'Bewacht den Hafen', weak: 'Die Pulverfässer am Kai' },
      { id: 'ker', kind: 'barracks', tag: 'barracks', name: 'Kaserne am Kerameikos', role: 'Hier werden die Wachen ausgebildet', weak: 'Die Strohlager im Hof' },
      { id: 'phil', kind: 'fort', name: 'Festung Philopappos', role: 'Geschützfestung über der Stadt', weak: 'Die Holzdächer der Türme' },
      { id: 'leucht', kind: 'lighthouse', name: 'Leuchtturm von Piräus', role: 'Späht über den Golf', weak: 'Das Leuchtfeuer' },
      { id: 'stad', kind: 'bastion', name: 'Bastion am Stadion', role: 'Geschützbatterie im Osten', weak: 'Das Pulverlager im Hof' }
    ],
    ships() { return [s => [s, 720 + s * .28], s => [-s * .9, 800 - s * .25], s => [s * .5 - 400, 700 + (s * .5 - 400) * .28 + 60], s => [-560 + Math.sin(s * .004) * 60, 610 + Math.cos(s * .004) * 60]]; },
    gulls: [-700, 400, 450, 900],
    house: { pal: [0xf4efe4, 0xefe5cf, 0xe9d8b4, 0xf6f1e6, 0xe2cba0, 0xd9c09a, 0xf1e2c6], roofs: [0xc25b35, 0xb4502d, 0xcd6a3f, 0xa94c2c], hMul: .85, roofK: .55, over: 1.12 },
    labels: [['Akropolis', 100, 50], ['Piräus', -450, 420], ['Plaka', 230, 60], ['Lykabettus', 520, -380], ['Saronischer Golf', -100, 900], ['Kerameikos', -430, -60]],
    shop: 'Händler auf der Agora',
    intro: ['In einer Taverne in der Plaka wartet ein Informant, auf der Agora ein Händler.', 'Der Orden hält Athen besetzt. Tempel, Kirchen und Moscheen bleiben verschont, die violetten Stützpunkte nicht.'],
    won: 'Athen ist frei! Über der Akropolis kreisen wieder Drachen. Der Orden zieht sich nach Wien zurück, hinter dicke Mauern.',
    notes: { command: 'Ohne die Burg am Lykabettus rüstet Athen langsamer auf.', barracks: 'Ohne Kaserne kommen weniger neue Wachen.' }
  },

  /* ------------------------------------------------------------------ Wien */
  wien: {
    name: 'Wien', era: 1, hpMul: 1.4, next: 'paris',
    waterDist(x, z) {
      const donau = _river(z - (-560 + x * .5 + 45 * Math.sin(x * .004)), 75);
      const kanal = x > -700 && x < 900 ? _river(z - (-300 + x * .45 + 20 * Math.sin(x * .007)), 18) : -1e9;
      return Math.max(donau, kanal);
    },
    bumps: [[-950, -950, 320, 95], [-1250, 150, 300, 70], [380, 420, 160, 12], [-600, -650, 160, 35], [1100, 600, 300, 30]],
    regions: [[-800, 800, -240, 720, 1], [-500, 900, -900, -400, .55]],
    center: [0, 200], menuC: [0, 150], menuStart: [-400, 90, 450, -2.4],
    LM: {
      stephan: [0, 80], karl: [80, 380], hofburg: [-200, 170], schoen: [-700, 520], bazaar: [-60, 470], tavern: [220, -40],
      bastei: [-430, -40], arsenal: [480, 560], donau: [300, -220], turm: [250, 220], belv: [420, 390], kahlen: [-640, -680], lair: [-1150, -870]
    },
    clear: { stephan: 40, karl: 40, hofburg: 60, schoen: 70, bazaar: 24, tavern: 16, bastei: 60, arsenal: 40, donau: 36, turm: 24, belv: 45, kahlen: 24 },
    lanternAt: ['stephan', 'karl', 'hofburg', 'bazaar', 'tavern'],
    landmarks: [
      { type: 'church', at: 'stephan', len: 70, w: 30, h: 24, spire: 92, col: 'stone', roof: 'tiles' },
      { type: 'church', at: 'karl', len: 40, w: 34, h: 18, dome: 16, columns: true, col: 'white' },
      { type: 'palace', at: 'hofburg', w: 90, d: 50, h: 22, col: 'white', roof: 'copper' },
      { type: 'palace', at: 'schoen', w: 130, d: 34, h: 20, col: 'yellow', roof: 'copper' }
    ],
    targets: [
      { id: 'bastei', kind: 'fort', name: 'Burgbastei', role: 'Festung an der alten Stadtmauer', weak: 'Die Holzdecken der Türme' },
      { id: 'arsenal', kind: 'barracks', tag: 'barracks', name: 'Arsenal', role: 'Waffenkammer und Kaserne des Ordens', weak: 'Die Pulverkammer' },
      { id: 'donau', kind: 'battery', name: 'Donaubatterie', role: 'Sperrt den Donaukanal', weak: 'Die Munitionskisten am Ufer' },
      { id: 'turm', kind: 'tower', tag: 'command', name: 'Kommandoturm', role: 'Kommandoposten des Ordens', weak: 'Das Signalfeuer unter dem Dach' },
      { id: 'belv', kind: 'bastion', name: 'Belvedere-Stellung', role: 'Geschützbatterie im Schlossgarten', weak: 'Das Pulverlager im Hof' },
      { id: 'kahlen', kind: 'tower', name: 'Wachturm Kahlenberg', role: 'Späht über das ganze Wiener Becken', weak: 'Das Signalfeuer' }
    ],
    ships() { const zD = x => -560 + x * .5 + 45 * Math.sin(x * .004); return [s => [s, zD(s) + 20], s => [-s, zD(-s) - 25], s => [s * .7, zD(s * .7)]]; },
    gulls: [-600, 900, -800, -200],
    house: { pal: [0xf3e3b5, 0xeed79c, 0xf4ecd8, 0xe8d3a8, 0xdcc49a, 0xf1dcae, 0xe6e0d0], roofs: [0x8a3a2a, 0x7a3426, 0x4f8a72, 0x9a4a32], hMul: 1.35, roofK: 1.5, over: 1.05 },
    labels: [['Donau', 600, -320], ['Innere Stadt', -60, 200], ['Kahlenberg', -640, -760], ['Prater', 520, -120], ['Wienerwald', -1150, 250], ['Schönbrunn', -700, 600]],
    shop: 'Händler am Naschmarkt',
    intro: ['In einem Heurigen wartet ein Informant, am Naschmarkt ein Händler.', 'Wien ist eine Festungsstadt. Stephansdom und Karlskirche bleiben verschont, die violetten Stützpunkte nicht.'],
    won: 'Wien ist frei! Die Glocken des Stephansdoms läuten für die Drachen. Die Spur des Ordens führt nach Paris.',
    notes: { command: 'Ohne Kommandoturm rüstet Wien langsamer auf.', barracks: 'Ohne Arsenal kommen weniger neue Wachen.' }
  },

  /* ------------------------------------------------------------------ Paris */
  paris: {
    name: 'Paris', era: 2, hpMul: 1.6, next: 'tokio',
    waterDist(x, z) {
      const zs = 40 * Math.sin(x * .004) + 110 * Math.sin(x * .0016 + 1);
      const isl = 1 - ((x - 60) / 95) ** 2 - ((z - zs) / 24) ** 2;
      if (isl > 0) return -isl * 30;
      return _river(z - zs, 46);
    },
    bumps: [[40, -660, 170, 62], [560, -320, 190, 30], [-150, 500, 160, 14], [-1150, -950, 280, 70], [-1250, 200, 260, 40], [1150, 500, 260, 30]],
    regions: [[-900, 950, -800, 750, 1]],
    center: [0, 0], menuC: [0, 0], menuStart: [-400, 100, -300, -1],
    LM: {
      notre: [60, 107], sacre: [40, -660], louvre: [-200, -70], bazaar: [-30, -170], tavern: [-110, -560],
      bastille: [380, -110], stjacques: [-40, -110], invalides: [-420, 250], seine: [-620, 58], vinc: [820, 205], montp: [-160, 470], lair: [-1150, -950]
    },
    clear: { notre: 0, sacre: 60, louvre: 70, bazaar: 24, tavern: 16, bastille: 50, stjacques: 20, invalides: 50, seine: 40, vinc: 50, montp: 26 },
    lanternAt: ['notre', 'sacre', 'louvre', 'bazaar', 'tavern'],
    landmarks: [
      { type: 'church', at: 'notre', len: 64, w: 26, h: 26, twin: 46, col: 'stone', roof: 'lead' },
      { type: 'church', at: 'sacre', len: 40, w: 40, h: 18, dome: 15, col: 'white', domes: true },
      { type: 'palace', at: 'louvre', w: 150, d: 34, h: 20, col: 'stone', roof: 'slate' }
    ],
    targets: [
      { id: 'bastille', kind: 'fort', name: 'Bastille', role: 'Festung und Kerker des Ordens', weak: 'Die Holzdecken der Türme' },
      { id: 'stjacques', kind: 'tower', tag: 'command', name: 'Turm Saint-Jacques', role: 'Kommandoposten des Ordens', weak: 'Das Signalfeuer unter dem Dach' },
      { id: 'invalides', kind: 'barracks', tag: 'barracks', name: 'Kaserne am Invalidendom', role: 'Hier werden die Wachen ausgebildet', weak: 'Die Ställe im Innenhof' },
      { id: 'seine', kind: 'battery', name: 'Seine-Batterie', role: 'Sperrt die Seine', weak: 'Die Munitionskisten am Kai' },
      { id: 'vinc', kind: 'bastion', name: 'Bastion von Vincennes', role: 'Geschützbatterie im Osten', weak: 'Das Pulverlager im Hof' },
      { id: 'montp', kind: 'tower', name: 'Wachturm Montparnasse', role: 'Späht über den Süden', weak: 'Das Signalfeuer' }
    ],
    ships() { const zs = x => 40 * Math.sin(x * .004) + 110 * Math.sin(x * .0016 + 1); return [s => [s, zs(s) + 18], s => [-s, zs(-s) - 18], s => [s * .8 + 200, zs(s * .8 + 200)]]; },
    gulls: [-800, 800, -200, 200],
    house: { pal: [0xeee3cc, 0xe8dcc0, 0xf2ead8, 0xe0d2b4, 0xd9cbb0, 0xefe6d4], roofs: [0x5a6470, 0x4e5864, 0x66707c, 0x535d6a], hMul: 1.6, roofK: 1.25, over: 1.03 },
    labels: [['Seine', -300, 120], ['Île de la Cité', 60, -60], ['Montmartre', 40, -760], ['Quartier Latin', 80, 300], ['Marais', 300, -220], ['Bois de Boulogne', -1150, -850]],
    shop: 'Händler in den Hallen',
    intro: ['In einem Café am Montmartre wartet ein Informant, in den Hallen ein Händler.', 'Paris ist schon im Dampfzeitalter: die Türme haben Kanonen. Notre-Dame und Sacré-Cœur bleiben verschont.'],
    won: 'Paris ist frei! Über der Seine jubeln die Menschen. Der Orden flieht ans andere Ende der Welt, nach Edo, dem alten Tokio.',
    notes: { command: 'Ohne Kommandoposten rüstet Paris langsamer auf.', barracks: 'Ohne Kaserne kommen weniger neue Wachen.' }
  },

  /* ------------------------------------------------------------------ Tokio (Edo) */
  tokio: {
    name: 'Tokio', era: 2, hpMul: 1.85, next: null,
    waterDist(x, z) {
      const coastZ = 380 - x * .55 + 40 * Math.sin(x * .004);
      for (const [ix, iz, r] of [[560, 260, 34], [690, 170, 30]]) { const e = r - Math.hypot(x - ix, z - iz); if (e > 0) return -e; }
      const sea = z - coastZ;
      const sumida = z < coastZ + 20 ? _river(x - (430 + 50 * Math.sin(z * .003)), 34) : -1e9;
      return Math.max(sea, sumida);
    },
    bumps: [[250, -420, 150, 20], [0, 0, 170, 12], [-1200, -950, 320, 130], [-200, 420, 160, 16], [-1150, 400, 300, 50]],
    regions: [[-950, 400, -800, 640, 1], [480, 1000, -900, -80, .8]],
    center: [0, 0], menuC: [100, 100], menuStart: [-400, 90, 300, -2],
    LM: {
      senso: [280, -300], meiji: [-620, -120], zojo: [-200, 330], bazaar: [160, 110], tavern: [300, 180],
      edo: [0, 0], odai1: [560, 260], odai2: [690, 170], kaserne: [-380, 230], ueno: [230, -460], shina: [-120, 400], lair: [-1200, -950]
    },
    clear: { senso: 50, meiji: 40, zojo: 45, bazaar: 24, tavern: 16, edo: 70, kaserne: 40, ueno: 24, shina: 40 },
    lanternAt: ['senso', 'meiji', 'zojo', 'bazaar', 'tavern', 'edo'],
    landmarks: [
      { type: 'pagoda', at: 'senso', levels: 5, size: 14, hall: true },
      { type: 'shrine', at: 'meiji', size: 26 },
      { type: 'pagoda', at: 'zojo', levels: 3, size: 12, hall: true }
    ],
    targets: [
      { id: 'edo', kind: 'keep', tag: 'command', name: 'Burg Edo', role: 'Hauptquartier des Ordens im Osten', weak: 'Die Holzgeschosse des Burgturms' },
      { id: 'odai1', kind: 'battery', name: 'Odaiba-Fort Eins', role: 'Inselfestung in der Bucht', weak: 'Die Pulverkammer' },
      { id: 'odai2', kind: 'battery', name: 'Odaiba-Fort Zwei', role: 'Inselfestung in der Bucht', weak: 'Die Pulverkammer' },
      { id: 'kaserne', kind: 'barracks', tag: 'barracks', name: 'Kaserne von Edo', role: 'Hier werden die Wachen ausgebildet', weak: 'Die Holzställe im Hof' },
      { id: 'ueno', kind: 'tower', name: 'Wachturm Ueno', role: 'Späht über den Norden', weak: 'Das Signalfeuer' },
      { id: 'shina', kind: 'bastion', name: 'Hafenbatterie Shinagawa', role: 'Bewacht die Bucht', weak: 'Das Pulverlager im Hof' }
    ],
    ships() { const cz = x => 380 - x * .55; return [s => [s * .8, cz(s * .8) + 120], s => [-s * .8, cz(-s * .8) + 220], s => [s * .6 + 300, cz(s * .6 + 300) + 300], s => [430 + 50 * Math.sin(clamp(-s * .4, -900, 100) * .003), clamp(-s * .4, -900, 100)]]; },
    gulls: [-200, 900, 200, 900],
    house: { pal: [0x8a6a4a, 0x7a5a3c, 0xc8b490, 0xd9c8a6, 0x6e5034, 0xb89c74], roofs: [0x3a3c42, 0x2e3036, 0x45474e, 0x3c3a36], hMul: .7, roofK: .7, over: 1.3 },
    labels: [['Bucht von Edo', 500, 700], ['Sumida', 430, -500], ['Asakusa', 330, -380], ['Burg Edo', 0, -80], ['Odaiba', 640, 300], ['Shinagawa', -150, 500]],
    shop: 'Händler am Fischmarkt Nihonbashi',
    intro: ['In einer Izakaya wartet ein Informant, am Fischmarkt Nihonbashi ein Händler.', 'Edo ist die letzte Festung des Ordens. Tempel, Pagoden und Schreine bleiben verschont.'],
    won: 'Edo ist frei! Der Orden der Drachenjäger ist besiegt. Überall auf der Welt steigen die Drachen wieder in den Himmel. Du hast alle Städte befreit!',
    notes: { command: 'Ohne die Burg Edo rüstet die Stadt langsamer auf.', barracks: 'Ohne Kaserne kommen weniger neue Wachen.' }
  }
};
const CITY = Object.assign({ id: CITY_ID }, CITIES[CITY_ID]);
