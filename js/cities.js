/* Drache 3D – Städte. Jede Stadt: Geografie (Wasser, Hügel), Wahrzeichen (Gotteshäuser bleiben unversehrt),
   violette Stützpunkte des Ordens, Häuserstil, Schiffsrouten, Kartennamen.
   Welche Stadt gebaut wird, steht im Spielstand (S.city) oder in der Adresse (?stadt=athen). */
const CITY_ORDER = ['istanbul', 'athen', 'wien', 'paris', 'tokio'];
const CITY_ID = (() => {
  try {
    const lv = (sessionStorage.getItem('drache3d-level') || '').split('-')[0];   // Level in einer anderen Stadt
    if (CITY_ORDER.includes(lv)) return lv;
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
    name: 'Serapolis', era: 1, hpMul: 1, next: 'athen',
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
    clear: { galata: 30, topkapi: 50, kaserne: 40, bazaar: 22, tavern: 14, chainN: 18, chainS: 18, uskudar: 40, rumeli: 70 },
    lanternAt: ['galata', 'topkapi', 'kaserne', 'bazaar', 'tavern'],
    landmarks: [
      { type: 'landwall', x: -1000 }
    ],
    targets: [
      { id: 'galata', kind: 'tower', tag: 'command', name: 'Krähenturm', role: 'Kommandoposten des Ordens', weak: 'Das Signalfeuer unter dem Dach' },
      { id: 'chainN', kind: 'winch', name: 'Kettenwinde Nord', role: 'Hält die Sperrkette an der Goldbucht', weak: 'Das Holzgetriebe der Winde', side: 1 },
      { id: 'chainS', kind: 'winch', name: 'Kettenwinde Süd', role: 'Hält die Sperrkette an der Goldbucht', weak: 'Das Holzgetriebe der Winde', side: -1 },
      { id: 'topkapi', kind: 'bastion', name: 'Bastion am Fürstenhof', role: 'Geschützbatterie über der Landspitze', weak: 'Das Pulverlager im Hof' },
      { id: 'kaserne', kind: 'barracks', tag: 'barracks', name: 'Kaserne der Drachenjäger', role: 'Hier werden die Wachen ausgebildet', weak: 'Die Holzställe im Innenhof' },
      { id: 'kiz', kind: 'lighthouse', name: 'Möwenturm', role: 'Wachposten mitten in der Drachenenge', weak: 'Der Leuchtturm-Aufsatz' },
      { id: 'uskudar', kind: 'battery', name: 'Küstenbatterie am Ostufer', role: 'Bewacht die asiatische Seite', weak: 'Die Munitionskisten am Kai' },
      { id: 'rumeli', kind: 'fort', name: 'Festung Nordriegel', role: 'Riegelt die Drachenenge im Norden ab', weak: 'Die Holzdecken der Haupttürme' }
    ],
    chain: ['chainN', 'chainS'],
    ships() {
      const bosX = z => 470 + 70 * Math.sin(z * .0028 + .6), hornZ = x => -20 - (380 - x) * .13 + 25 * Math.sin(x * .006);
      return [s => [bosX(s) + 40, s], s => [bosX(-s) - 50, -s], s => [bosX(s * .8) + 10, s * .8], s => [s * 1.2, 760 + Math.sin(s * .003) * 40], s => [-s * .8, 820],
        s => [clamp(s * .35, -900, 380), hornZ(clamp(s * .35, -900, 380))], s => [bosX(-s * .9) + 70, -s * .9]];
    },
    gulls: [100, 700, -400, 600],
    house: { pal: [0xeadcc2, 0xe5c89e, 0xd8b088, 0xf2e8d8, 0xd2a888, 0xe9d2b6, 0xa8785a, 0xc98f6a, 0xf0dcc8], roofs: [0xb5532f, 0xa84a2a, 0xc0603a, 0x9a4a30], hMul: 1, roofK: 1, over: 1.1 },
    labels: [['Goldbucht', -400, -60], ['Drachenenge', 470, -700], ['Silbermeer', -200, 950], ['Turmviertel', 20, -330], ['Altstadt', -300, 450], ['Ostufer', 900, 300]],
    shop: 'Händler am Gewürzbasar',
    intro: ['In der Taverne im Turmviertel wartet ein Informant, am Gewürzbasar ein Händler.', 'Erkunde Serapolis zu Fuß oder greif direkt an. Je länger du wartest, desto mehr rüstet die Stadt auf.'],
    won: 'Alle Stützpunkte des Drachenjäger-Ordens sind gefallen. Die Menschen der Stadt jubeln, die gefangenen Drachen sind frei. Doch der Orden sammelt sich in Myrthea.',
    notes: { chain: 'Die Sperrkette versinkt in der Goldbucht.', command: 'Ohne Kommandoposten rüstet die Stadt langsamer auf.', barracks: 'Ohne Kaserne kommen weniger neue Wachen.' }
  },

  /* ------------------------------------------------------------------ Athen */
  athen: {
    name: 'Myrthea', era: 1, hpMul: 1.2, next: 'wien',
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
    clear: { akro: 70, zeus: 45, bazaar: 24, tavern: 16, lyka: 30, pir: 40, ker: 40, phil: 60, stad: 50 },
    lanternAt: ['akro', 'zeus', 'bazaar', 'tavern'],
    landmarks: [
      { type: 'temple', at: 'akro', w: 30, d: 66, h: 16, col: 'white', base: 2 },
      { type: 'temple', at: 'zeus', w: 34, d: 70, h: 18, col: 'stone', ruin: true }
    ],
    targets: [
      { id: 'lyka', kind: 'tower', tag: 'command', name: 'Burg am Adlerfels', role: 'Kommandoposten des Ordens auf dem Felsen', weak: 'Die Signalfeuer auf der Spitze' },
      { id: 'pir', kind: 'battery', name: 'Hafenbatterie Kalos', role: 'Bewacht den Hafen', weak: 'Die Pulverfässer am Kai' },
      { id: 'ker', kind: 'barracks', tag: 'barracks', name: 'Kaserne im Töpferviertel', role: 'Hier werden die Wachen ausgebildet', weak: 'Die Strohlager im Hof' },
      { id: 'phil', kind: 'fort', name: 'Festung am Musenhügel', role: 'Geschützfestung über der Stadt', weak: 'Die Holzdächer der Türme' },
      { id: 'leucht', kind: 'lighthouse', name: 'Leuchtturm von Kalos', role: 'Späht über den Golf', weak: 'Das Leuchtfeuer' },
      { id: 'stad', kind: 'bastion', name: 'Bastion am Stadion', role: 'Geschützbatterie im Osten', weak: 'Das Pulverlager im Hof' }
    ],
    ships() { return [s => [s, 720 + s * .28], s => [-s * .9, 800 - s * .25], s => [s * .5 - 400, 700 + (s * .5 - 400) * .28 + 60], s => [-560 + Math.sin(s * .004) * 60, 610 + Math.cos(s * .004) * 60]]; },
    gulls: [-700, 400, 450, 900],
    house: { pal: [0xf4efe4, 0xefe5cf, 0xe9d8b4, 0xf6f1e6, 0xe2cba0, 0xd9c09a, 0xf1e2c6], roofs: [0xc25b35, 0xb4502d, 0xcd6a3f, 0xa94c2c], hMul: .85, roofK: .55, over: 1.12 },
    labels: [['Tempelberg', 100, 50], ['Hafen Kalos', -450, 420], ['Unterstadt', 230, 60], ['Adlerfels', 520, -380], ['Blaue Bucht', -100, 900], ['Töpferviertel', -430, -60]],
    shop: 'Händler am Marktplatz',
    intro: ['In einer Taverne in der Unterstadt wartet ein Informant, am Marktplatz ein Händler.', 'Der Orden hält Myrthea besetzt. Brenne die violetten Stützpunkte nieder.'],
    won: 'Myrthea ist frei! Über dem Tempelberg kreisen wieder Drachen. Der Orden zieht sich nach Falkenburg zurück, hinter dicke Mauern.',
    notes: { command: 'Ohne die Burg am Adlerfels rüstet Myrthea langsamer auf.', barracks: 'Ohne Kaserne kommen weniger neue Wachen.' }
  },

  /* ------------------------------------------------------------------ Wien */
  wien: {
    name: 'Falkenburg', era: 1, hpMul: 1.4, next: 'paris',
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
    clear: { hofburg: 60, schoen: 70, bazaar: 24, tavern: 16, bastei: 60, arsenal: 40, donau: 36, turm: 24, belv: 45, kahlen: 24 },
    lanternAt: ['hofburg', 'bazaar', 'tavern'],
    landmarks: [
      { type: 'palace', at: 'hofburg', w: 90, d: 50, h: 22, col: 'white', roof: 'copper' },
      { type: 'palace', at: 'schoen', w: 130, d: 34, h: 20, col: 'yellow', roof: 'copper' }
    ],
    targets: [
      { id: 'bastei', kind: 'fort', name: 'Burgbastei', role: 'Festung an der alten Stadtmauer', weak: 'Die Holzdecken der Türme' },
      { id: 'arsenal', kind: 'barracks', tag: 'barracks', name: 'Arsenal', role: 'Waffenkammer und Kaserne des Ordens', weak: 'Die Pulverkammer' },
      { id: 'donau', kind: 'battery', name: 'Strombatterie', role: 'Sperrt den Kanal', weak: 'Die Munitionskisten am Ufer' },
      { id: 'turm', kind: 'tower', tag: 'command', name: 'Kommandoturm', role: 'Kommandoposten des Ordens', weak: 'Das Signalfeuer unter dem Dach' },
      { id: 'belv', kind: 'bastion', name: 'Gartenstellung', role: 'Geschützbatterie im Schlossgarten', weak: 'Das Pulverlager im Hof' },
      { id: 'kahlen', kind: 'tower', name: 'Wachturm Kahlhöhe', role: 'Späht über das ganze Becken', weak: 'Das Signalfeuer' }
    ],
    ships() { const zD = x => -560 + x * .5 + 45 * Math.sin(x * .004); return [s => [s, zD(s) + 20], s => [-s, zD(-s) - 25], s => [s * .7, zD(s * .7)]]; },
    gulls: [-600, 900, -800, -200],
    house: { pal: [0xf3e3b5, 0xeed79c, 0xf4ecd8, 0xe8d3a8, 0xdcc49a, 0xf1dcae, 0xe6e0d0], roofs: [0x8a4030, 0x7a3a2a, 0x94503a, 0x86402c, 0x9a5638, 0x7e4232, 0x5c7a6a], hMul: 1.35, roofK: 1.5, over: 1.05 },
    labels: [['Grauer Strom', 600, -320], ['Innere Stadt', -60, 200], ['Kahlhöhe', -640, -760], ['Auenpark', 520, -120], ['Tannenwald', -1150, 250], ['Sommerschloss', -700, 600]],
    shop: 'Händler am Krautmarkt',
    intro: ['In einer Weinstube wartet ein Informant, am Krautmarkt ein Händler.', 'Falkenburg ist eine Festungsstadt mit dicken Mauern und prächtigen Schlössern.'],
    won: 'Falkenburg ist frei! Von den Schlossdächern jubeln die Menschen den Drachen zu. Die Spur des Ordens führt nach Lumeria.',
    notes: { command: 'Ohne Kommandoturm rüstet Falkenburg langsamer auf.', barracks: 'Ohne Arsenal kommen weniger neue Wachen.' }
  },

  /* ------------------------------------------------------------------ Paris */
  paris: {
    name: 'Lumeria', era: 2, hpMul: 1.6, next: 'tokio',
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
    clear: { louvre: 70, bazaar: 24, tavern: 16, bastille: 50, stjacques: 20, invalides: 50, seine: 40, vinc: 50, montp: 26 },
    lanternAt: ['louvre', 'bazaar', 'tavern'],
    landmarks: [
      { type: 'palace', at: 'louvre', w: 150, d: 34, h: 20, col: 'stone', roof: 'slate' }
    ],
    targets: [
      { id: 'bastille', kind: 'fort', name: 'Schwarze Feste', role: 'Festung und Kerker des Ordens', weak: 'Die Holzdecken der Türme' },
      { id: 'stjacques', kind: 'tower', tag: 'command', name: 'Glockenturm', role: 'Kommandoposten des Ordens', weak: 'Das Signalfeuer unter dem Dach' },
      { id: 'invalides', kind: 'barracks', tag: 'barracks', name: 'Kaserne am Paradeplatz', role: 'Hier werden die Wachen ausgebildet', weak: 'Die Ställe im Innenhof' },
      { id: 'seine', kind: 'battery', name: 'Flussbatterie', role: 'Sperrt den Silberfluss', weak: 'Die Munitionskisten am Kai' },
      { id: 'vinc', kind: 'bastion', name: 'Bastion am Osttor', role: 'Geschützbatterie im Osten', weak: 'Das Pulverlager im Hof' },
      { id: 'montp', kind: 'tower', name: 'Wachturm am Südtor', role: 'Späht über den Süden', weak: 'Das Signalfeuer' }
    ],
    ships() { const zs = x => 40 * Math.sin(x * .004) + 110 * Math.sin(x * .0016 + 1); return [s => [s, zs(s) + 18], s => [-s, zs(-s) - 18], s => [s * .8 + 200, zs(s * .8 + 200)]]; },
    gulls: [-800, 800, -200, 200],
    house: { pal: [0xeee3cc, 0xe8dcc0, 0xf2ead8, 0xe0d2b4, 0xd9cbb0, 0xefe6d4], roofs: [0x5a6470, 0x4e5864, 0x66707c, 0x535d6a], hMul: 1.6, roofK: 1.25, over: 1.03 },
    labels: [['Silberfluss', -300, 120], ['Inselstadt', 60, -60], ['Mühlenhügel', 40, -760], ['Gelehrtenviertel', 80, 300], ['Sumpfviertel', 300, -220], ['Königsforst', -1150, -850]],
    shop: 'Händler in der Markthalle',
    intro: ['In einem Café am Mühlenhügel wartet ein Informant, in der Markthalle ein Händler.', 'Lumeria ist schon im Dampfzeitalter: die Türme haben Kanonen.'],
    won: 'Lumeria ist frei! Am Silberfluss jubeln die Menschen. Der Orden flieht ans andere Ende der Welt, nach Kazehama.',
    notes: { command: 'Ohne Kommandoposten rüstet Lumeria langsamer auf.', barracks: 'Ohne Kaserne kommen weniger neue Wachen.' }
  },

  /* ------------------------------------------------------------------ Tokio (Edo) */
  tokio: {
    name: 'Kazehama', era: 2, hpMul: 1.85, next: null,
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
    clear: { bazaar: 24, tavern: 16, edo: 70, kaserne: 40, ueno: 24, shina: 40 },
    lanternAt: ['bazaar', 'tavern', 'edo'],
    landmarks: [
    ],
    targets: [
      { id: 'edo', kind: 'keep', tag: 'command', name: 'Burg Kazehama', role: 'Hauptquartier des Ordens im Osten', weak: 'Die Holzgeschosse des Burgturms' },
      { id: 'odai1', kind: 'battery', name: 'Inselfort Eins', role: 'Inselfestung in der Bucht', weak: 'Die Pulverkammer' },
      { id: 'odai2', kind: 'battery', name: 'Inselfort Zwei', role: 'Inselfestung in der Bucht', weak: 'Die Pulverkammer' },
      { id: 'kaserne', kind: 'barracks', tag: 'barracks', name: 'Kaserne von Kazehama', role: 'Hier werden die Wachen ausgebildet', weak: 'Die Holzställe im Hof' },
      { id: 'ueno', kind: 'tower', name: 'Wachturm am Kirschhügel', role: 'Späht über den Norden', weak: 'Das Signalfeuer' },
      { id: 'shina', kind: 'bastion', name: 'Hafenbatterie Süd', role: 'Bewacht die Bucht', weak: 'Das Pulverlager im Hof' }
    ],
    ships() { const cz = x => 380 - x * .55; return [s => [s * .8, cz(s * .8) + 120], s => [-s * .8, cz(-s * .8) + 220], s => [s * .6 + 300, cz(s * .6 + 300) + 300], s => [430 + 50 * Math.sin(clamp(-s * .4, -900, 100) * .003), clamp(-s * .4, -900, 100)]]; },
    gulls: [-200, 900, 200, 900],
    house: { pal: [0x8a6a4a, 0x7a5a3c, 0xc8b490, 0xd9c8a6, 0x6e5034, 0xb89c74], roofs: [0x3a3c42, 0x2e3036, 0x45474e, 0x3c3a36], hMul: .7, roofK: .7, over: 1.3 },
    labels: [['Windbucht', 500, 700], ['Nebelfluss', 430, -500], ['Laternenviertel', 330, -380], ['Burg Kazehama', 0, -80], ['Inselforts', 640, 300], ['Südhafen', -150, 500]],
    shop: 'Händler am Fischmarkt',
    intro: ['In einer Teestube wartet ein Informant, am Fischmarkt ein Händler.', 'Kazehama ist die letzte Festung des Ordens.'],
    won: 'Kazehama ist frei! Der Orden der Drachenjäger ist besiegt. Überall auf der Welt steigen die Drachen wieder in den Himmel. Du hast alle Städte befreit!',
    notes: { command: 'Ohne die Burg Kazehama rüstet die Stadt langsamer auf.', barracks: 'Ohne Kaserne kommen weniger neue Wachen.' }
  }
};
/* Der gefangene Drache liegt mitten in der Stadt; look: Hügel vor der Stadt, auf dem das Abenteuer beginnt (x, z, Höhe);
   tint: Schuppenfarbe des Gefangenen; first: Lehrstück, nur dieser Stützpunkt ist am Anfang wach */
const STORY = {
  istanbul: { prison: [-60, 120], look: [133, -747, 24], tint: 0xb8322a, first: 'galata' },
  athen: { prison: [60, -60], look: [904, -411, 19], tint: 0x2f7fb8, first: 'lyka' },
  wien: { prison: [0, 240], look: [433, 750, 28], tint: 0x5a5f6e, first: 'belv' },
  paris: { prison: [60, -60], look: [-943, -143, 9], tint: 0xd8d4cc, first: 'seine' },
  tokio: { prison: [60, 120], look: [292, -815, 10], tint: 0x2f9a6a, first: 'ueno' }
};
const CITY = Object.assign({ id: CITY_ID }, CITIES[CITY_ID], STORY[CITY_ID]);
CITY.LM.prison = CITY.prison; CITY.clear.prison = 42; CITY.LM.look = CITY.look; CITY.clear.look = 26;
