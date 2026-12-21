// Authoring helper: builds data/quests.json (>= 150 structured quests) and data/achievements.json (>= 60).
import { readFileSync, writeFileSync } from 'node:fs';
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const write = (p, o) => writeFileSync(p, JSON.stringify(o, null, 2) + '\n');

const npcsDoc = read('data/npcs.json');
const npcs = npcsDoc.npcs;
const itemsDoc = read('data/items.json');
const items = itemsDoc.items;
const itemById = new Map(items.map((i) => [i.id, i]));
const recipesDoc = read('data/recipes.json');
const recipes = recipesDoc.recipes;
const recipeIds = recipes.map((r) => r.id);
const maps = {};
for (const id of ['stadt', 'hochsicherheit', 'insel', 'wueste', 'schnee']) maps[id] = read(`data/maps/${id}.json`);
const npcById = new Map(npcs.map((n) => [n.id, n]));
const factions = Object.keys(npcsDoc.factions);

const MAP_INFO = {
  stadt: { name: 'Stadtgefängnis Graustein', short: 'Stadt', items: ['cigs', 'coffee', 'choco', 'paper', 'battery', 'cloth', 'soap', 'bread', 'cheese', 'water'], illegal: ['cigs', 'lockpick', 'shiv', 'rope', 'key_imprint', 'pruno', 'idcard'], rooms: ['zelle', 'kantine', 'wasch', 'werk', 'hof', 'kranken'], flavor: 'Zwischen Kantine, Waschraum und Hof laufen die Gerüchte schneller als die Wachen.' },
  hochsicherheit: { name: 'Zitadelle Eisenklamm', short: 'Eisenklamm', items: ['coffee', 'paper', 'battery', 'choco', 'wire', 'tape', 'soap', 'bread', 'cigs', 'water'], illegal: ['lockpick', 'keycard', 'jammer', 'shiv', 'key_imprint', 'uniform', 'camera_blocker'], rooms: ['zelle', 'kantine', 'kranken', 'sicherheit', 'direktion', 'werkstatt', 'hof'], flavor: 'In Eisenklamm zählt jede Sekunde, und jede Kamera hat einen blinden Fleck.' },
  insel: { name: 'Insel Totenklippe', short: 'Totenklippe', items: ['water', 'bread', 'choco', 'rope', 'cloth', 'soap', 'coffee', 'paper', 'battery', 'cheese'], illegal: ['rope', 'lockpick', 'shiv', 'pruno', 'escape_rope', 'cable_key', 'idcard'], rooms: ['baracke', 'kantine', 'kranken', 'wasch', 'werft', 'hof', 'steg', 'klippe'], flavor: 'Salz, Wind und die Brandung übertönen fast jedes Gespräch auf Totenklippe.' },
  wueste: { name: 'Festung Sandsturm', short: 'Sandsturm', items: ['water', 'sand', 'bread', 'choco', 'cloth', 'soap', 'coffee', 'paper', 'battery', 'cheese'], illegal: ['rope', 'lockpick', 'shiv', 'pruno', 'fuel', 'key_imprint', 'idcard'], rooms: ['zelle', 'kranken', 'kantine', 'garage', 'stollen', 'oase'], flavor: 'Im Sandsturm verschwinden Spuren, Werkzeuge und manchmal ganze Wachen.' },
  schnee: { name: 'Bergfestung Weißes Schweigen', short: 'Weißes Schweigen', items: ['coffee', 'bread', 'choco', 'cloth', 'soap', 'paper', 'battery', 'water', 'cheese', 'coal'], illegal: ['rope', 'lockpick', 'shiv', 'pruno', 'flare', 'cable_key', 'key_imprint'], rooms: ['baracke', 'kantine', 'kranken', 'seilbahn', 'werkstatt', 'hof'], flavor: 'Im Weißen Schweigen tragen Stimmen weit – und Schnee noch weiter.' },
};

const quests = [];
const q = (o) => { quests.push(o); return o; };
const rep = (faction, value) => ({ faction, value });
const reward = (money, itemsArr, reps, extra = {}) => ({ money, items: itemsArr.map(([id, count]) => ({ id, count })), rep: reps, ...extra });
const fail = (text, reps, heat, consequence) => ({ text, rep: reps, heat, consequence });
const step = (id, type, target, count, text) => ({ id, text, type, target, count });

// ------------------------------------------------------------ 1) 40 main escape quests
for (const mapId of Object.keys(maps)) {
  const m = maps[mapId];
  const mapNpcs = npcs.filter((n) => n.map === mapId);
  m.routes.forEach((route, ri) => {
    const giver = mapNpcs[(ri * 3 + 1) % mapNpcs.length];
    const faction = giver.gang || giver.faction;
    q({
      id: `main_${mapId}_${route.id}`,
      title: `Fluchtweg: ${route.title}`,
      type: 'hauptquest',
      giver: giver.id,
      map: mapId,
      desc: `${route.desc} ${MAP_INFO[mapId].flavor}`,
      goal: `Schließe den Fluchtweg „${route.title}“ in ${MAP_INFO[mapId].name} ab und entkomme.`,
      steps: [
        step('escape', 'escape', route.id, 1, `Fliehe über: ${route.title}`),
        step('report', 'talk', giver.id, 1, `Melde dich nach der Flucht bei ${giver.name.split(' ')[0]}`),
      ],
      timeLimit: null,
      reward: reward(120 + ri * 15, [['choco', 2]], [rep(faction, 5)], { shortcut: ri % 2 === 0 ? route.id : undefined }),
      fail: fail('Der Fluchtversuch wurde vereitelt.', [rep(faction, -2)], 10, 'Die Wachen erhöhen die Kontrollen und du verlierst Zeit.'),
      tips: ['Aktiviere die Route im Ausbruchsplan (M) und folge den Schritten im HUD.', route.desc],
    });
  });
}

// ------------------------------------------------------------ 2) hand-authored special quests
const specials = [
  {
    id: 'special_zigaretten_kurt', title: 'Drei Kippen für Küchen-Kurt', type: 'nebenquest', giver: 'kuechen_kurt', map: 'stadt',
    desc: 'Küchen-Kurt braucht drei Zigaretten für seine Vorratslieferung. Als Gegenleistung öffnet er dir die Hintertür zur Kantine und gibt Zutaten für die nächste Mahlzeit.',
    goal: 'Besorge 3 Zigaretten und bringe sie Küchen-Kurt in der Kantine.',
    steps: [step('cigs', 'have', 'cigs', 3, 'Besorge 3 Zigaretten'), step('talk', 'talk', 'kuechen_kurt', 1, 'Gib die Zigaretten Küchen-Kurt')],
    timeLimit: null, reward: reward(60, [['cheese', 2], ['bread', 2]], [rep('kuechenbrigade', 8), rep('haeftlinge', 3)], { shortcut: 'kantine_zugang' }),
    fail: fail('Kurt wartet nicht ewig auf seine Kippen.', [rep('kuechenbrigade', -4)], 4, 'Die Kantine bleibt für dich vorerst geschlossen.'),
    tips: ['Zigaretten findest du in Spinden, bei Händlern oder in fremden Taschen.', 'Küchen-Kurt steht in der Kantine.'],
  },
  {
    id: 'special_spitzel_ede', title: 'Spitzel Ede zum Schweigen bringen', type: 'bandenauftrag', giver: 'bruno', map: 'stadt',
    desc: 'Ede verrät jeden Plan an die Wachen. Bruno will, dass du ihn im Hof zur Rede stellst – ohne Zeugen und ohne dass eine Wache etwas mitbekommt.',
    goal: 'Besiege Spitzel Ede, ohne dass eine Wache in Sichtweite ist, und melde dich bei Bruno.',
    steps: [step('ko', 'action', 'ko_ede_unseen', 1, 'Besiege Spitzel Ede ohne Zeugen'), step('talk', 'talk', 'bruno', 1, 'Melde dich bei Bruno im Hof')],
    timeLimit: null, reward: reward(90, [['soap_sock', 1]], [rep('hofwoelfe', 12), rep('banden', 6)]),
    fail: fail('Ede hat Wind bekommen und petzt bei den Wachen.', [rep('hofwoelfe', -10)], 15, 'Die Wachen beobachten dich genauer.'),
    tips: ['Locke Ede in eine Ecke ohne Wachen und schlage mit der Leertaste zu.', 'Warten lohnt sich: Wachen drehen regelmäßig ihre Runden.'],
  },
  {
    id: 'special_paket_nadel', title: 'Das Paket aus dem Besuchsraum', type: 'nebenquest', giver: 'nadel', map: 'stadt',
    desc: 'Nadel erwartet ein Paket, das im Besuchsraum für ihn abgegeben wurde. Hol es bei der Besuchswache ab und schmuggle es unbemerkt in seinen Zellenblock.',
    goal: 'Hol das Paket bei Besuchswache Bert ab und bringe es zu Nadel.',
    steps: [step('pickup', 'talk', 'besuch_bert', 1, 'Hol das Paket bei Besuchswache Bert ab'), step('have', 'have', 'visitor_package', 1, 'Behalte das Paket bei dir'), step('talk', 'talk', 'nadel', 1, 'Bringe das Paket zu Nadel')],
    timeLimit: 1440, reward: reward(80, [['lockpick', 1]], [rep('schatten', 8)]),
    fail: fail('Das Paket ist verschwunden oder die Zeit abgelaufen.', [rep('schatten', -6)], 12, 'Nadel traut dir nicht mehr über den Weg.'),
    tips: ['Verstecke das Paket vor Kontrollen unter der Matratze oder im Lüftungsschacht.', 'Besuchswache Bert steht am Besuchsraum.'],
    gives: [{ id: 'visitor_package', count: 1 }],
  },
  {
    id: 'special_radio_moe', title: 'Radio für Wächter Schulz', type: 'nebenquest', giver: 'moe', map: 'stadt',
    desc: 'Moe braucht eine Ablenkung, um in Ruhe die Lüftung zu öffnen. Lenke Wächter Schulz mit einem Kofferradio ab, damit Moe arbeiten kann.',
    goal: 'Besorge ein Kofferradio, lenke Wächter Schulz ab und melde dich bei Moe.',
    steps: [step('radio', 'have', 'desk_radio', 1, 'Besorge ein Kofferradio'), step('distract', 'action', 'radio_distraction', 1, 'Lenke Wächter Schulz mit dem Radio ab'), step('talk', 'talk', 'moe', 1, 'Melde dich bei Moe')],
    timeLimit: null, reward: reward(70, [['wire', 2]], [rep('haeftlinge', 6)], { shortcut: 'lueftung_tipp' }),
    fail: fail('Ohne Ablenkung bleibt die Lüftung verschlossen.', [rep('haeftlinge', -3)], 8, 'Moe muss seinen Plan verschieben.'),
    tips: ['Ein Kofferradio kannst du im Kiosk kaufen oder selbst bauen.', 'Benutze das Radio im Inventar, um Schulz abzulenken.'],
  },
  {
    id: 'special_otto_schluessel', title: 'Ottos verlorener Schlüssel', type: 'nebenquest', giver: 'otto', map: 'stadt',
    desc: 'Hausmeister Otto hat seinen Messingschlüssel verloren. Finde ihn in einem der Schreibtische oder Spinde und bringe ihn zurück.',
    goal: 'Finde Ottos verlorenen Schlüssel und gib ihn Hausmeister Otto zurück.',
    steps: [step('key', 'have', 'otto_key', 1, 'Finde Ottos verlorenen Schlüssel'), step('talk', 'talk', 'otto', 1, 'Bringe den Schlüssel zu Otto')],
    timeLimit: null, reward: reward(55, [['cheese', 1]], [rep('personal', 8)], { recipe: 'r42' }),
    fail: fail('Otto hat den Schlüssel inzwischen abschreiben müssen.', [rep('personal', -4)], 3, 'Otto ist enttäuscht und weniger hilfsbereit.'),
    tips: ['Durchsuche Schreibtische und Spinde – jeden Tag neu.', 'Otto arbeitet in der Kantine.'],
  },
  {
    id: 'special_sven_muetze', title: 'Die Dienstmütze des Wachenchefs', type: 'nebenquest', giver: 'sven', map: 'schnee',
    desc: 'Schmuggler-Sven sammelt Dienstmützen. Besorge ihm die Mütze des Wachenchefs – am besten unbemerkt.',
    goal: 'Beschaffe die Wärtermütze und bringe sie zu Sven.',
    steps: [step('cap', 'have', 'guard_cap', 1, 'Beschaffe die Wärtermütze'), step('talk', 'talk', 'sven', 1, 'Bringe die Mütze zu Sven')],
    timeLimit: null, reward: reward(120, [['winter_coat', 1]], [rep('schatten', 8)], { shortcut: 'seilbahn_tipp' }),
    fail: fail('Sven hat die Geduld verloren.', [rep('schatten', -6)], 10, 'Die Schatten halten dich für unzuverlässig.'),
    tips: ['Die Mütze kannst du bei einer Wache stehlen oder selbst nähen.', 'Sven steht in der Nähe der Seilbahnstation.'],
  },
  {
    id: 'special_aufstand', title: 'Aufstand in drei Phasen', type: 'kette', giver: 'bruno', map: 'stadt',
    desc: 'Bruno plant einen Aufstand: erst Unruhe stiften, dann Verbündete sammeln, dann das Tor öffnen. Deine Entscheidung bestimmt, wie es endet.',
    goal: 'Organisiere den Aufstand in drei Phasen und entscheide über seinen Verlauf.',
    steps: [step('unruhe', 'talk', 'emil', 1, 'Phase 1: Stifte mit Emil Unruhe im Zellenblock'), step('sammeln', 'talk', 'frieda', 1, 'Phase 2: Sammle mit Frieda Verbündete'), step('tor', 'visit', 'hof', 1, 'Phase 3: Gehe zum Hoftor'), step('report', 'talk', 'bruno', 1, 'Berichte Bruno am Hof')],
    timeLimit: null, reward: reward(150, [['crowbar', 1]], [rep('hofwoelfe', 15), rep('haeftlinge', 5)], { shortcut: 'tor_ablenkung' }),
    fail: fail('Der Aufstand versandet, bevor das Tor erreicht ist.', [rep('hofwoelfe', -15)], 25, 'Die Wachen schlagen den Aufstand nieder und du verlierst Ansehen.'),
    tips: ['Sprich zuerst mit Emil im Zellenblock und Frieda in der Kantine.', 'Der Hof ist der Treffpunkt für Phase 3.'],
    choices: [
      { id: 'friedlich', label: 'Friedlich bleiben und die Wachen nur ablenken', outcome: 'Die Häftlinge sammeln sich schweigend. Die Wachen bleiben ratlos zurück, und niemand wird schwer verletzt.', rep: [rep('haeftlinge', 8), rep('wachen', 3)], ending: 'friedlicher_aufstand' },
      { id: 'hart', label: 'Mit Gewalt das Tor stürmen', outcome: 'Der Aufstand bricht sich Bahn. Das Tor öffnet sich für einen Moment, doch die Wachen schlagen hart zurück.', rep: [rep('hofwoelfe', 10), rep('wachen', -10)], ending: 'harter_aufstand' },
    ],
  },
  {
    id: 'special_korruption', title: 'Der Korruptionsskandal des Direktors', type: 'kette', giver: 'professor', map: 'hochsicherheit',
    desc: 'Prof. Knobel hat Beweise gefunden: Die Direktorin hat Gelder veruntreut. Sammle die Akte und entscheide, ob die Öffentlichkeit oder dein Vorteil gewinnt.',
    goal: 'Beschaffe die Akte des Direktors, sammle Papier und entscheide über die Veröffentlichung.',
    steps: [step('file', 'have', 'director_file', 1, 'Beschaffe die Akte des Direktors'), step('paper', 'have', 'paper', 1, 'Besorge Papier für die Abschrift'), step('talk', 'talk', 'professor', 1, 'Bringe die Beweise zum Professor')],
    timeLimit: null, reward: reward(200, [['tape', 2]], [rep('haeftlinge', 10)], { recipe: 'r26', shortcut: 'presse_tipp' }),
    fail: fail('Die Beweise sind verschwunden oder die Zeit ist um.', [rep('haeftlinge', -8)], 20, 'Die Direktorin lässt die Spuren verwischen.'),
    tips: ['Die Akte liegt in der Direktion – riskiere einen Blick hinein.', 'Papier findest du in Schreibtischen und im Kiosk.'],
    choices: [
      { id: 'veroeffentlichen', label: 'Die Geschichte an die Zeitung geben', outcome: 'Die Schlagzeile erschüttert die Anstalt. Die Direktorin stürzt, und die Häftlinge feiern dich als Helden.', rep: [rep('haeftlinge', 12), rep('wachen', -8)], ending: 'direktorin_gestuerzt' },
      { id: 'erpressen', label: 'Die Direktorin damit erpressen', outcome: 'Die Direktorin zahlt schweigend. Du hast Geld und Einfluss – aber die Wachen trauen dir nicht mehr.', rep: [rep('wachen', -4), rep('schatten', 10)], ending: 'direktorin_erpresst' },
    ],
  },
  {
    id: 'special_insel_gezeiten', title: 'Die Gezeiten von Totenklippe', type: 'kette', giver: 'kapitän', map: 'insel',
    desc: 'Käpt’n Rost will die Flut für einen Ausbruch nutzen. Sprich mit Fischer Fiete, prüfe den Bootssteg und entscheide, ob du über das Wasser oder die Klippen fliehst.',
    goal: 'Prüfe den Bootssteg, besorge ein Seil und entscheide mit dem Kapitän über den Fluchtweg.',
    steps: [step('fiete', 'talk', 'insel_fischer_fiete', 1, 'Sprich mit Fischer Fiete über die Strömung'), step('steg', 'visit', 'steg', 1, 'Prüfe den Bootssteg'), step('rope', 'have', 'rope', 1, 'Besorge ein Seil aus Laken'), step('talk', 'talk', 'kapitän', 1, 'Berichte Käpt’n Rost')],
    timeLimit: null, reward: reward(140, [['oars', 1]], [rep('schatten', 10)], { shortcut: 'steg_abkuerzung' }),
    fail: fail('Die Flut ist vorbei, bevor der Plan steht.', [rep('schatten', -10)], 18, 'Der Kapitän sucht sich einen anderen Verbündeten.'),
    tips: ['Fiete steht am Bootssteg.', 'Ein Seil aus Laken lässt sich aus Stofffetzen herstellen.'],
    choices: [
      { id: 'boot', label: 'Mit dem Boot in die Dunkelheit rudern', outcome: 'Das Boot gleitet lautlos hinaus. Die Brandung verschluckt die Ruderschläge, und die Insel verschwindet im Nebel.', rep: [rep('schatten', 6), rep('haeftlinge', 4)], ending: 'insel_boot' },
      { id: 'klippe', label: 'Über den Klippenpfad steigen', outcome: 'Der Pfad ist steil und gefährlich, aber die Wachen rechnen nicht mit einem Weg nach oben.', rep: [rep('hofwoelfe', 6), rep('wachen', -4)], ending: 'insel_klippe' },
    ],
  },
  {
    id: 'special_wueste_karawane', title: 'Die Karawane im Sandsturm', type: 'kette', giver: 'scheich', map: 'wueste',
    desc: 'Eine Karawane steckt im Sandsturm fest. Scheich Salim will die Vorräte sichern. Entscheide, ob du teilst oder verkaufst.',
    goal: 'Sprich mit dem Kameltreiber, prüfe den Stollen, besorge Wasser und berichte dem Scheich.',
    steps: [step('kasi', 'talk', 'kameltreiber_kasimir', 1, 'Sprich mit Kameltreiber Kasimir'), step('stollen', 'visit', 'stollen', 1, 'Prüfe den Stollen'), step('water', 'have', 'water', 2, 'Besorge 2 Wasserflaschen'), step('talk', 'talk', 'scheich', 1, 'Berichte Scheich Salim')],
    timeLimit: null, reward: reward(130, [['desert_cloak', 1]], [rep('kuechenbrigade', 10)], { shortcut: 'stollen_abkuerzung' }),
    fail: fail('Der Sandsturm hat die Karawane verschluckt.', [rep('kuechenbrigade', -10)], 16, 'Der Scheich gibt dir die Schuld am Verlust.'),
    tips: ['Kasimir wartet bei der Oase.', 'Wasser findest du in Fässern, im Kiosk oder bei Händlern.'],
    choices: [
      { id: 'teilen', label: 'Die Vorräte mit den Häftlingen teilen', outcome: 'Die Karawane teilt das Wenige. Die Häftlinge preisen deinen Namen, und der Scheich verliert etwas Ansehen.', rep: [rep('haeftlinge', 10), rep('kuechenbrigade', -3)], ending: 'wueste_teilen' },
      { id: 'verkaufen', label: 'Die Vorräte an den Meistbietenden verkaufen', outcome: 'Das Geschäft füllt die Kassen. Der Scheich nickt anerkennend, doch die anderen hungern.', rep: [rep('kuechenbrigade', 10), rep('haeftlinge', -6)], ending: 'wueste_verkaufen' },
    ],
  },
  {
    id: 'special_schnee_lawine', title: 'Sturmglocke über dem Gletscher', type: 'kette', giver: 'general', map: 'schnee',
    desc: 'General Frost will die Sturmglocke läuten lassen, um die Wachen abzulenken. Entscheide, ob du die anderen Häftlinge warnst oder die Lawine für dich nutzt.',
    goal: 'Sprich mit Bergführer Bertl, prüfe die Seilbahnstation, besorge eine Leuchtfackel und berichte General Frost.',
    steps: [step('bertl', 'talk', 'bergfuehrer_bertl', 1, 'Sprich mit Bergführer Bertl'), step('seilbahn', 'visit', 'seilbahn', 1, 'Prüfe die Seilbahnstation'), step('flare', 'have', 'flare', 1, 'Besorge eine Leuchtfackel'), step('talk', 'talk', 'general', 1, 'Berichte General Frost')],
    timeLimit: null, reward: reward(160, [['snowshoes', 1]], [rep('hofwoelfe', 12)], { shortcut: 'seilbahn_abkuerzung' }),
    fail: fail('Der Sturm hat deinen Plan begraben.', [rep('hofwoelfe', -12)], 20, 'General Frost entzieht dir sein Vertrauen.'),
    tips: ['Bertl kennt die Gletscherpfade rund um die Festung.', 'Leuchtfackeln findest du in der Werkstatt oder im Kiosk.'],
    choices: [
      { id: 'warnen', label: 'Die Häftlinge vor der Lawine warnen', outcome: 'Die Glocke läutet, alle bringen sich in Sicherheit. Die Wachen stehen ratlos im Schnee, und niemand kommt zu Schaden.', rep: [rep('haeftlinge', 10), rep('hofwoelfe', 4)], ending: 'schnee_warnen' },
      { id: 'ausnutzen', label: 'Die Lawine als Deckung nutzen', outcome: 'Die Lawine donnert über den Hof. In der weißen Wolke verschwindet ein Schatten – dein Schatten.', rep: [rep('hofwoelfe', 10), rep('wachen', -8)], ending: 'schnee_ausnutzen' },
    ],
  },
  {
    id: 'special_hoch_briefe', title: 'Die Briefe des Seelsorgers', type: 'versteckt', giver: 'geistlicher_gideon', map: 'hochsicherheit',
    desc: 'Gideon versteckt Briefe von Häftlingen in der Direktion. Hole sie unbemerkt heraus und bringe Papier für die Antworten mit.',
    goal: 'Besuche die Direktion, besorge 2 Papier und bringe beides zu Gideon.',
    steps: [step('dir', 'visit', 'direktion', 1, 'Besuche die Direktion'), step('paper', 'have', 'paper', 2, 'Besorge 2 Papier'), step('talk', 'talk', 'geistlicher_gideon', 1, 'Bringe die Briefe zu Gideon')],
    timeLimit: 1440, reward: reward(90, [['pen', 1]], [rep('haeftlinge', 5)], { recipe: 'r16' }),
    fail: fail('Die Briefe wurden entdeckt.', [rep('haeftlinge', -4)], 12, 'Die Direktion verschärft die Kontrollen.'),
    tips: ['Die Direktion ist rund um die Uhr gesperrt – bleib außerhalb des Sichtkegels.', 'Papier findest du in Schreibtischen.'],
  },
  {
    id: 'special_insel_leuchtturm', title: 'Das Licht im Nebel', type: 'versteckt', giver: 'leuchtturmwaechter_lars', map: 'insel',
    desc: 'Der Leuchtturm braucht eine neue Batterie. Bring sie über den Klippenpfad, bevor der Nebel dich verschluckt.',
    goal: 'Gehe zum Klippenpfad, besorge eine Batterie und bringe sie zu Lars.',
    steps: [step('klippe', 'visit', 'klippe', 1, 'Gehe zum Klippenpfad'), step('battery', 'have', 'battery', 1, 'Besorge eine Batterie'), step('talk', 'talk', 'leuchtturmwaechter_lars', 1, 'Bringe die Batterie zu Lars')],
    timeLimit: 1440, reward: reward(85, [['flare', 1]], [rep('personal', 6)]),
    fail: fail('Der Nebel hat den Weg verschluckt.', [rep('personal', -3)], 8, 'Der Leuchtturm bleibt dunkel.'),
    tips: ['Batterien findest du in Spinden und im Kiosk.', 'Der Klippenpfad liegt im Westen der Insel.'],
  },
  {
    id: 'special_wueste_zeitung', title: 'Die verschwundene Schlagzeile', type: 'versteckt', giver: 'verschwoerung_vera', map: 'wueste',
    desc: 'Vera sucht eine Zeitungsseite, die in der Fahrzeughalle verschwunden ist. Finde sie und bringe sie zurück.',
    goal: 'Durchsuche die Fahrzeughalle, besorge Papier und bringe es zu Vera.',
    steps: [step('garage', 'visit', 'garage', 1, 'Durchsuche die Fahrzeughalle'), step('paper', 'have', 'paper', 1, 'Besorge Papier'), step('talk', 'talk', 'verschwoerung_vera', 1, 'Bringe die Seite zu Vera')],
    timeLimit: 1440, reward: reward(75, [['choco', 2]], [rep('haeftlinge', 5)], { recipe: 'r26' }),
    fail: fail('Die Spur ist im Sand verlaufen.', [rep('haeftlinge', -3)], 10, 'Vera traut niemandem mehr.'),
    tips: ['Die Fahrzeughalle ist nachts gesperrt.', 'Papier findest du in Schreibtischen und im Kiosk.'],
  },
  {
    id: 'special_schnee_eis', title: 'Figuren aus Eis', type: 'versteckt', giver: 'kuenstler_klara', map: 'schnee',
    desc: 'Klara braucht eine Glasscherbe für ihre Eisskulpturen. Bring sie vom Hof in die Baracke.',
    goal: 'Gehe auf den Hof, besorge eine Glasscherbe und bringe sie zu Klara.',
    steps: [step('hof', 'visit', 'hof', 1, 'Gehe auf den Hof'), step('glass', 'have', 'glass', 1, 'Besorge eine Glasscherbe'), step('talk', 'talk', 'kuenstler_klara', 1, 'Bringe die Scherbe zu Klara')],
    timeLimit: 1440, reward: reward(80, [['ice_axe', 1]], [rep('haeftlinge', 5)]),
    fail: fail('Die Kälte hat deine Spuren gelöscht.', [rep('haeftlinge', -3)], 8, 'Klara muss ohne dich weitermachen.'),
    tips: ['Glasscherben findest du in Mülleimern und auf dem Hof.', 'Klara arbeitet in der Baracke.'],
  },
  {
    id: 'special_stadt_suppentopf', title: 'Schmuggel im Suppentopf', type: 'wachenauftrag', giver: 'wache_schulz', map: 'stadt',
    desc: 'Wächter Schulz vermutet Schmuggelware in der Kantine. Finde heraus, was Küchen-Kurt versteckt, und beschaffe einen Beweis.',
    goal: 'Sprich mit Küchen-Kurt, besorge eine Küchenschürze und berichte Wächter Schulz.',
    steps: [step('kurt', 'talk', 'kuechen_kurt', 1, 'Sprich mit Küchen-Kurt'), step('apron', 'have', 'kitchen_apron', 1, 'Beschaffe eine Küchenschürze'), step('talk', 'talk', 'wache_schulz', 1, 'Berichte Wächter Schulz')],
    timeLimit: 1440, reward: reward(100, [['keycard', 1]], [rep('wachen', 10)]),
    fail: fail('Schulz glaubt dir kein Wort.', [rep('wachen', -8)], 10, 'Die Wachen beäugen dich misstrauisch.'),
    tips: ['Küchen-Kurt steht in der Kantine.', 'Eine Küchenschürze kannst du selbst herstellen.'],
  },
  {
    id: 'special_hoch_kamera', title: 'Lücke im Kameraplan', type: 'wachenauftrag', giver: 'sniper_sina', map: 'hochsicherheit',
    desc: 'Sina will wissen, ob der Kameraplan eine Lücke hat. Prüfe die Sicherheitszentrale und beschaffe einen Kamera-Blocker als Test.',
    goal: 'Besuche die Sicherheitszentrale, besorge einen Kamera-Blocker und berichte Sina.',
    steps: [step('sicherheit', 'visit', 'sicherheit', 1, 'Besuche die Sicherheitszentrale'), step('blocker', 'have', 'camera_blocker', 1, 'Beschaffe einen Kamera-Blocker'), step('talk', 'talk', 'sniper_sina', 1, 'Berichte Sniper Sina')],
    timeLimit: 1440, reward: reward(110, [['battery', 2]], [rep('wachen', 10)], { recipe: 'r95' }),
    fail: fail('Sina hat keine Zeit mehr für deinen Test.', [rep('wachen', -8)], 12, 'Der Sicherheitsdienst bleibt wachsam.'),
    tips: ['Die Sicherheitszentrale ist gesperrt.', 'Kamera-Blocker lassen sich in der Werkstatt bauen.'],
  },
  {
    id: 'special_insel_fracht', title: 'Fracht für den Bootssteg', type: 'bandenauftrag', giver: 'kapitän', map: 'insel',
    desc: 'Käpt’n Rost braucht ein Seil und einen zuverlässigen Mann am Steg. Sprich mit Bootsmann Ben und sichere die Fracht.',
    goal: 'Besorge ein Seil, sprich mit Bootsmann Ben und melde dich beim Kapitän.',
    steps: [step('rope', 'have', 'rope', 1, 'Besorge ein Seil aus Laken'), step('ben', 'talk', 'bootsmann_ben', 1, 'Sprich mit Bootsmann Ben am Steg'), step('talk', 'talk', 'kapitän', 1, 'Melde dich bei Käpt’n Rost')],
    timeLimit: 2880, reward: reward(95, [['oars', 1]], [rep('schatten', 8)]),
    fail: fail('Die Fracht ist über Bord gegangen.', [rep('schatten', -8)], 12, 'Der Kapitän sucht sich neue Leute.'),
    tips: ['Ein Seil aus Laken lässt sich aus Stofffetzen herstellen.', 'Bootsmann Ben ist am Bootssteg.'],
  },
  {
    id: 'special_wueste_wasser', title: 'Wasser für die Oase', type: 'nebenquest', giver: 'oasenwirt_omar', map: 'wueste',
    desc: 'Omar braucht frisches Wasser für seine Gäste. Bring ihm drei Flaschen aus der Kantine oder den Fässern.',
    goal: 'Besorge 3 Wasserflaschen und bringe sie zu Oasenwirt Omar.',
    steps: [step('water', 'have', 'water', 3, 'Besorge 3 Wasserflaschen'), step('talk', 'talk', 'oasenwirt_omar', 1, 'Bringe das Wasser zu Omar')],
    timeLimit: null, reward: reward(60, [['water_filter', 1]], [rep('personal', 6)]),
    fail: fail('Omar musste seine Gäste ohne dich bewirten.', [rep('personal', -4)], 3, 'Die Oase bleibt für dich weniger gastfreundlich.'),
    tips: ['Wasser findest du in Fässern, im Kiosk und bei Händlern.', 'Omar steht bei der Oase.'],
  },
  {
    id: 'special_schnee_eintopf', title: 'Eintopf für die Nachtwache', type: 'nebenquest', giver: 'koch_gulasch', map: 'schnee',
    desc: 'Koch Gulasch will die Nachtwache mit warmem Brot versorgen. Bring ihm zwei Brotrationen, damit der Eintopf nicht umsonst kocht.',
    goal: 'Besorge 2 Brotrationen und bringe sie zu Koch Gulasch.',
    steps: [step('bread', 'have', 'bread', 2, 'Besorge 2 Brotrationen'), step('talk', 'talk', 'koch_gulasch', 1, 'Bringe das Brot zu Koch Gulasch')],
    timeLimit: null, reward: reward(65, [['coffee', 1]], [rep('personal', 6)]),
    fail: fail('Der Eintopf ist ohne Brot serviert worden.', [rep('personal', -4)], 3, 'Die Küche merkt sich deine Unzuverlässigkeit.'),
    tips: ['Brot findest du in der Kantine, in Kisten oder im Kiosk.', 'Koch Gulasch steht in der Kantine.'],
  },
];
for (const s of specials) {
  const base = { timeLimit: null, ...s };
  if (base.reward.shortcut === undefined) delete base.reward.shortcut;
  if (base.reward.recipe === undefined) delete base.reward.recipe;
  q(base);
}

// ------------------------------------------------------------ 3) generated quests per map (19 each = 95)
const ACTION_POOL = ['work', 'train', 'craft', 'meal', 'shower', 'appell', 'search', 'barter'];
const ACTION_LABEL = { work: 'Arbeite eine Schicht', train: 'Trainiere einmal', craft: 'Stelle einen Gegenstand her', meal: 'Iss eine Mahlzeit', shower: 'Dusche dich', appell: 'Melde dich beim Appell', search: 'Durchsuche ein Möbelstück', barter: 'Tausche mit einem NPC' };
const DAILY_TASKS = [
  { key: 'bread', title: 'Kantinenvorrat', text: 'Besorge 2 Brotrationen für die Ausgabe', type: 'have', target: 'bread', count: 2 },
  { key: 'water', title: 'Wasserrunde', text: 'Besorge 2 Wasserflaschen für den Hof', type: 'have', target: 'water', count: 2 },
  { key: 'coffee', title: 'Wachmacher', text: 'Besorge 1 Kaffee für die Frühschicht', type: 'have', target: 'coffee', count: 1 },
  { key: 'paper', title: 'Papierkram', text: 'Besorge 2 Papier für die Aushänge', type: 'have', target: 'paper', count: 2 },
  { key: 'soap', title: 'Saubere Sache', text: 'Besorge 1 Seife für den Waschraum', type: 'have', target: 'soap', count: 1 },
  { key: 'work', title: 'Schichtdienst', text: 'Arbeite eine Schicht in der Werkstatt', type: 'action', target: 'work', count: 1 },
  { key: 'shower', title: 'Frisch geduscht', text: 'Dusche dich im Waschraum', type: 'action', target: 'shower', count: 1 },
  { key: 'visit', title: 'Hofrunde', text: 'Zeige dich auf dem Hof', type: 'visit', target: null, count: 1 },
  { key: 'train', title: 'Trainingseinheit', text: 'Trainiere einmal an Gerät oder Büchern', type: 'action', target: 'train', count: 1 },
  { key: 'craft', title: 'Werkstattauftrag', text: 'Stelle einen Gegenstand her', type: 'action', target: 'craft', count: 1 },
];
const SIDE_TASKS = [
  { title: 'Der Vorratsschmuggel', text: 'Besorge 2 Schokoriegel und bringe sie zum Treffpunkt', type: 'have', target: 'choco', count: 2 },
  { title: 'Die verlorene Kanne', text: 'Besorge 1 Blechdose und bringe sie zurück', type: 'have', target: 'tin', count: 1 },
  { title: 'Flicken für die Uniform', text: 'Besorge 2 Stofffetzen für die Wäscherei', type: 'have', target: 'cloth', count: 2 },
  { title: 'Kabel für den Funk', text: 'Besorge 2 Draht für die Reparatur', type: 'have', target: 'wire', count: 2 },
  { title: 'Energie für die Lampe', text: 'Besorge 1 Batterie für die Zellenlampe', type: 'have', target: 'battery', count: 1 },
  { title: 'Klebstoff für die Werkstatt', text: 'Besorge 1 Kleber für eine kleine Reparatur', type: 'have', target: 'glue', count: 1 },
  { title: 'Tape für alles', text: 'Besorge 1 Klebeband für den Hof', type: 'have', target: 'tape', count: 1 },
  { title: 'Süße Versuchung', text: 'Besorge 2 Kekse für die Kantine', type: 'have', target: 'cookie', count: 2 },
  { title: 'Frische Seife', text: 'Besorge 1 Seife für die Wäsche', type: 'have', target: 'soap', count: 1 },
  { title: 'Ein offenes Ohr', text: 'Sprich mit einem Mitgefangenen und bringe Neuigkeiten', type: 'talk', target: null, count: 1 },
  { title: 'Der weite Weg', text: 'Sieh dich in einem anderen Raum um', type: 'visit', target: null, count: 1 },
  { title: 'Schicht für die Anstalt', text: 'Arbeite eine Schicht und melde dich zurück', type: 'action', target: 'work', count: 1 },
  { title: 'Stärke zeigen', text: 'Trainiere einmal und melde dich zurück', type: 'action', target: 'train', count: 1 },
  { title: 'Handwerk üben', text: 'Stelle einen Gegenstand her und melde dich zurück', type: 'action', target: 'craft', count: 1 },
  { title: 'Frisch und sauber', text: 'Dusche dich und melde dich zurück', type: 'action', target: 'shower', count: 1 },
  { title: 'Pünktlich zum Appell', text: 'Nimm am Appell teil und melde dich zurück', type: 'action', target: 'appell', count: 1 },
  { title: 'Ein Tausch unter Freunden', text: 'Tausche einmal mit einem NPC', type: 'action', target: 'barter', count: 1 },
  { title: 'Neugier lohnt sich', text: 'Durchsuche ein Möbelstück', type: 'action', target: 'search', count: 1 },
];
const GANG_TASKS = [
  { title: 'Illegale Fracht', text: 'Besorge ein illegales Werkzeug und bringe es zur Bande', target: 'lockpick', count: 1 },
  { title: 'Scharfe Klinge', text: 'Besorge einen selbstgebauten Spieß', target: 'shiv', count: 1 },
  { title: 'Falsche Papiere', text: 'Besorge einen gefälschten Ausweis', target: 'idcard', count: 1 },
  { title: 'Schlüssel zur Freiheit', text: 'Besorge eine gefälschte Schlüsselkarte', target: 'keycard', count: 1 },
  { title: 'Süßer Stoff', text: 'Besorge 2 Zigaretten für den Schwarzmarkt', target: 'cigs', count: 2 },
  { title: 'Selbstgebranntes', text: 'Besorge Selbstgebranntes für die Bande', target: 'pruno', count: 1 },
  { title: 'Seil für dunkle Wege', text: 'Besorge ein Seil aus Laken', target: 'rope', count: 1 },
  { title: 'Störung erwünscht', text: 'Besorge einen Störsender für die Bande', target: 'jammer', count: 1 },
  { title: 'Ein Abdruck genügt', text: 'Besorge einen Schlüsselabdruck', target: 'key_imprint', count: 1 },
  { title: 'Werkzeug der Flucht', text: 'Besorge einen Drahtschneider', target: 'cutters', count: 1 },
];
const GUARD_TASKS = [
  { title: 'Kaffee für die Wache', text: 'Besorge 1 Kaffee für die Wache', type: 'have', target: 'coffee', count: 1 },
  { title: 'Papier für den Bericht', text: 'Besorge 2 Papier für den Wachbericht', type: 'have', target: 'paper', count: 2 },
  { title: 'Saubere Zellen', text: 'Besorge 1 Seife für die Kontrolle', type: 'have', target: 'soap', count: 1 },
  { title: 'Ein wacher Blick', text: 'Sieh dich in einem gesperrten Raum um', type: 'visit', target: 'visit', count: 1 },
  { title: 'Ein Wort unter vier Augen', text: 'Sprich mit einem Informanten und berichte', type: 'talk', target: 'talk', count: 1 },
  { title: 'Werkzeugkontrolle', text: 'Besorge 1 Schraubendreher für die Werkstatt', type: 'have', target: 'screwdriver', count: 1 },
  { title: 'Licht für den Flur', text: 'Besorge 1 Batterie für die Taschenlampe', type: 'have', target: 'battery', count: 1 },
  { title: 'Süße Bestechung', text: 'Besorge 2 Kekse für die Pause', type: 'have', target: 'cookie', count: 2 },
];
const HIDDEN_TASKS = [
  { title: 'Das Versteck im Schatten', text: 'Besuche einen abgelegenen Raum und bringe ein Andenken mit', target: 'choco', count: 1 },
  { title: 'Die Nachricht im Buch', text: 'Besuche die Bibliothek und bringe Papier mit', target: 'paper', count: 1 },
  { title: 'Spuren im Sand', text: 'Besuche den Hof und bringe einen Stofffetzen mit', target: 'cloth', count: 1 },
  { title: 'Der alte Brief', text: 'Besuche die Krankenstation und bringe Papier mit', target: 'paper', count: 1 },
  { title: 'Das Lied der Rohre', text: 'Besuche den Waschraum und bringe Seife mit', target: 'soap', count: 1 },
  { title: 'Der Blick von oben', text: 'Besuche den Hof und bringe eine Batterie mit', target: 'battery', count: 1 },
  { title: 'Zwischen den Zeilen', text: 'Besuche die Kantine und bringe Papier mit', target: 'paper', count: 1 },
  { title: 'Die kalte Spur', text: 'Besuche die Werkstatt und bringe Klebeband mit', target: 'tape', count: 1 },
  { title: 'Ein Zeichen der Schatten', text: 'Besuche den Zellenblock und bringe Schokolade mit', target: 'choco', count: 1 },
  { title: 'Die verborgene Karte', text: 'Besuche den Hof und bringe Papier mit', target: 'paper', count: 1 },
];
const CHAIN_TASKS = [
  { title: 'Der Pakt der Hofwölfe', desc: 'Die Hofwölfe wollen ihre Stellung festigen. Hilf ihnen, Verbündete zu sammeln, und entscheide, wie sie mit den Wachen umgehen.', steps: ['talk', 'visit', 'have'], item: 'choco', room: 'hof' },
  { title: 'Die Küchenbrigade schlägt zurück', desc: 'Die Küchenbrigade plant eine Aktion gegen die Verwaltung. Unterstütze sie und wähle deinen Weg.', steps: ['talk', 'have', 'talk'], item: 'bread', room: 'kantine' },
  { title: 'Die Schatten schmieden einen Plan', desc: 'Die Schatten brauchen einen Kurier und einen Ort für ihre Fracht. Entscheide, ob du hilfst oder die Sache an die Wachen verrätst.', steps: ['talk', 'visit', 'have'], item: 'rope', room: 'zelle' },
  { title: 'Der Handel mit dem Direktor', desc: 'Ein geheimer Handel soll deine Haft erleichtern. Doch jede Abmachung hat einen Preis.', steps: ['talk', 'have', 'visit'], item: 'paper', room: 'hof' },
  { title: 'Die Nacht der Entscheidung', desc: 'Ein Gerücht über einen Ausbruch macht die Runde. Finde heraus, wer dahintersteckt, und wähle eine Seite.', steps: ['talk', 'talk', 'visit'], item: 'battery', room: 'hof' },
];

let qCounter = 0;
for (const mapId of Object.keys(maps)) {
  const m = maps[mapId];
  const info = MAP_INFO[mapId];
  const mapNpcs = npcs.filter((n) => n.map === mapId);
  const prisoners = mapNpcs.filter((n) => n.faction === 'haeftlinge' || n.faction === 'banden');
  const guards = mapNpcs.filter((n) => n.faction === 'wachen');
  const staff = mapNpcs.filter((n) => n.faction === 'personal');
  const gangMembers = mapNpcs.filter((n) => n.gang);
  const roomIds = m.rooms.map((r) => r.id);
  const yardRoom = roomIds.find((id) => /hof|oase/.test(id)) || roomIds[0];
  const pick = (arr, i) => arr[((i % arr.length) + arr.length) % arr.length];
  const otherNpc = (giver, i) => pick(mapNpcs.filter((n) => n.id !== giver.id), i + 2);

  // 4 daily quests
  for (let i = 0; i < 4; i++) {
    const giver = pick([...staff, ...prisoners, ...guards], i * 2 + 1);
    const task = DAILY_TASKS[(i * 3 + mapId.length) % DAILY_TASKS.length];
    const target = task.type === 'visit' ? yardRoom : task.target;
    const steps = [step('task', task.type, target, task.count, task.text), step('report', 'talk', giver.id, 1, `Melde dich bei ${giver.name.split(' ')[0]}`)];
    q({
      id: `q_${mapId}_daily_${i + 1}`, title: `Tagesauftrag: ${task.title} (${info.short})`, type: 'tagesauftrag', giver: giver.id, map: mapId,
      desc: `${giver.name} braucht heute Unterstützung: ${task.text}. Der Auftrag läuft nur bis zum Ende des Tages.`,
      goal: `${task.text} und melde dich bei ${giver.name}.`,
      steps, timeLimit: 720,
      reward: reward(25 + i * 8, [[pick(['choco', 'cookie', 'bread', 'water'], i), 1]], [rep(giver.gang || giver.faction, 3)]),
      fail: fail('Der Tagesauftrag ist abgelaufen.', [rep(giver.gang || giver.faction, -2)], 4, 'Der Auftraggeber ist enttäuscht und der Auftrag verfällt.'),
      tips: ['Tagesaufträge verfallen am Ende des Tages.', `Auftraggeber: ${giver.name} (${giver.role}).`],
    });
  }
  // 6 side quests
  for (let i = 0; i < 6; i++) {
    const giver = pick([...prisoners, ...staff], i * 3 + 2);
    const task = SIDE_TASKS[(i * 4 + mapId.length * 2) % SIDE_TASKS.length];
    let target = task.target;
    if (task.type === 'talk') target = otherNpc(giver, i).id;
    if (task.type === 'visit') target = pick(roomIds.filter((r) => r !== 'zelle'), i + 1);
    const steps = [step('task', task.type, target, task.count, task.text), step('report', 'talk', giver.id, 1, `Melde dich bei ${giver.name.split(' ')[0]}`)];
    const extra = {};
    if (i === 0) extra.recipe = pick(recipeIds, qCounter);
    if (i === 2) extra.shortcut = pick(m.routes, i).id;
    q({
      id: `q_${mapId}_side_${i + 1}`, title: `${task.title} – ${giver.name.split(' ')[0]}`, type: 'nebenquest', giver: giver.id, map: mapId,
      desc: `${giver.name} bittet dich um einen Gefallen: ${task.text}. ${info.flavor}`,
      goal: `${task.text} und melde dich bei ${giver.name}.`,
      steps, timeLimit: i % 2 === 0 ? null : 2880,
      reward: reward(45 + i * 12, [[pick(info.items, i + 1), 1]], [rep(giver.gang || giver.faction, 4 + i % 3)], extra),
      fail: fail('Der Auftrag wurde nicht rechtzeitig erfüllt.', [rep(giver.gang || giver.faction, -3)], 5, 'Die Gelegenheit ist vorbei und der Ruf leidet.'),
      tips: [`${giver.name} hält sich im ${pick(m.rooms, i).name} auf.`, 'Gegenstände findest du beim Durchsuchen, im Kiosk oder bei Händlern.'],
    });
  }
  // 3 gang quests
  for (let i = 0; i < 3; i++) {
    const giver = pick(gangMembers.length ? gangMembers : prisoners, i * 2 + 1);
    const task = GANG_TASKS[(i * 3 + mapId.length) % GANG_TASKS.length];
    const gang = giver.gang || 'banden';
    const steps = [step('task', 'have', task.target, task.count, task.text), step('report', 'talk', giver.id, 1, `Bringe die Ware zu ${giver.name.split(' ')[0]}`)];
    q({
      id: `q_${mapId}_gang_${i + 1}`, title: `Bandenauftrag: ${task.title} (${info.short})`, type: 'bandenauftrag', giver: giver.id, map: mapId,
      desc: `${giver.name} von der ${npcsDoc.gangs.find((g) => g.id === gang)?.name || 'Bande'} braucht ${task.text}. Illegale Ware bringt mehr Geld – aber auch mehr Ärger.`,
      goal: `${task.text} und liefere sie bei ${giver.name} ab.`,
      steps, timeLimit: 2880,
      reward: reward(70 + i * 20, [[pick(['cigs', 'choco', 'coffee'], i), 1]], [rep(gang, 8 + i), rep('banden', 4)], i === 1 ? { shortcut: pick(m.routes, i + 2).id } : {}),
      fail: fail('Die Bande wartet nicht auf dich.', [rep(gang, -8)], 12, 'Die Bande entzieht dir ihr Vertrauen.'),
      tips: ['Illegale Gegenstände versteckst du am besten unter der Matratze oder im Lüftungsschacht.', 'Händler und Banden zahlen für illegale Ware höhere Preise.'],
    });
  }
  // 2 guard quests
  for (let i = 0; i < 2; i++) {
    const giver = pick(guards, i * 2 + 1);
    const task = GUARD_TASKS[(i * 3 + mapId.length) % GUARD_TASKS.length];
    let target = task.target;
    if (task.type === 'visit') target = pick(roomIds.filter((r) => r !== 'zelle'), i + 2);
    if (task.type === 'talk') target = otherNpc(giver, i).id;
    const steps = [step('task', task.type, target, task.count, task.text), step('report', 'talk', giver.id, 1, `Berichte ${giver.name.split(' ')[0]}`)];
    q({
      id: `q_${mapId}_guard_${i + 1}`, title: `Wachenauftrag: ${task.title} (${info.short})`, type: 'wachenauftrag', giver: giver.id, map: mapId,
      desc: `${giver.name} (${giver.role}) braucht Unterstützung: ${task.text}. Gute Arbeit verbessert deinen Ruf bei den Wachen.`,
      goal: `${task.text} und berichte ${giver.name}.`,
      steps, timeLimit: 1440,
      reward: reward(55 + i * 25, [[pick(['coffee', 'bandage', 'battery'], i), 1]], [rep('wachen', 6 + i * 2)]),
      fail: fail('Die Wache ist mit deiner Arbeit unzufrieden.', [rep('wachen', -5)], 8, 'Die Wachen beobachten dich kritischer.'),
      tips: [`${giver.name} ist ${giver.role}.`, 'Ein guter Ruf bei den Wachen senkt den Heat.'],
    });
  }
  // 2 hidden quests
  for (let i = 0; i < 2; i++) {
    const giver = pick([...prisoners, ...staff], i * 5 + 3);
    const task = HIDDEN_TASKS[(i * 4 + mapId.length) % HIDDEN_TASKS.length];
    const room = pick(roomIds.filter((r) => r !== 'zelle'), i * 2 + 1);
    const steps = [step('visit', 'visit', room, 1, `Besuche ${m.rooms.find((r) => r.id === room)?.name || room}`), step('item', 'have', task.target, task.count, task.text), step('report', 'talk', giver.id, 1, `Triff ${giver.name.split(' ')[0]} heimlich`),];
    q({
      id: `q_${mapId}_hidden_${i + 1}`, title: `Versteckt: ${task.title} (${info.short})`, type: 'versteckt', giver: giver.id, map: mapId,
      desc: `Eine geheime Bitte von ${giver.name}: ${task.text}. Niemand sonst darf davon erfahren.`,
      goal: `${task.text}, besuche ${m.rooms.find((r) => r.id === room)?.name || room} und triff ${giver.name}.`,
      steps, timeLimit: 1440,
      reward: reward(65 + i * 20, [[pick(['choco', 'cookie', 'coffee'], i + 1), 1]], [rep(giver.gang || giver.faction, 5)], { recipe: pick(recipeIds, qCounter + 7) }),
      fail: fail('Das Geheimnis ist verloren gegangen.', [rep(giver.gang || giver.faction, -4)], 10, 'Die geheime Absprache ist geplatzt.'),
      tips: ['Versteckte Aufträge erscheinen nur im Quest-Log, wenn du den Auftraggeber ansprichst.', 'Halte dich von Wachen fern, während du die Nachricht überbringst.'],
    });
  }
  // 2 chain quests
  for (let i = 0; i < 2; i++) {
    const giver = pick(gangMembers.length ? gangMembers : prisoners, i * 4 + 2);
    const chain = CHAIN_TASKS[(i * 2 + mapId.length) % CHAIN_TASKS.length];
    const gang = giver.gang || 'banden';
    const targetNpc = otherNpc(giver, i + 1);
    const room = pick(roomIds.filter((r) => r !== 'zelle'), i + 2);
    const steps = [
      step('talk1', 'talk', targetNpc.id, 1, `Sprich mit ${targetNpc.name.split(' ')[0]} über den Plan`),
      step('visit', 'visit', room, 1, `Prüfe ${m.rooms.find((r) => r.id === room)?.name || room}`),
      step('item', 'have', chain.item, 1, `Besorge ${itemById.get(chain.item)?.name || chain.item}`),
      step('report', 'talk', giver.id, 1, `Berichte ${giver.name.split(' ')[0]}`),
    ];
    q({
      id: `q_${mapId}_chain_${i + 1}`, title: `Kette: ${chain.title} (${info.short})`, type: 'kette', giver: giver.id, map: mapId,
      desc: `${chain.desc} ${info.flavor}`,
      goal: `Führe den Plan mit ${giver.name} zu Ende und triff eine Entscheidung.`,
      steps, timeLimit: null,
      reward: reward(110 + i * 35, [[pick(['choco', 'coffee', 'bandage'], i), 2]], [rep(gang, 10)], { shortcut: pick(m.routes, i + 3).id }),
      fail: fail('Der Plan ist gescheitert, bevor er begann.', [rep(gang, -10)], 18, 'Die Bande gibt dir die Schuld und zieht sich zurück.'),
      tips: [`${giver.name} vertraut dir nur, wenn du die Schritte einhältst.`, 'Deine Entscheidung am Ende verändert Ruf und Ausgang der Geschichte.'],
      choices: [
        { id: 'loyal', label: 'Der Bande treu bleiben', outcome: 'Du hältst Wort. Die Bande feiert dich, und dein Name wird im Gefängnis weitergetragen.', rep: [rep(gang, 8), rep('haeftlinge', 3)], ending: `${mapId}_loyal` },
        { id: 'eigenweg', label: 'Deinen eigenen Vorteil suchen', outcome: 'Du sicherst dir einen Vorteil, doch nicht alle sind begeistert von deinem Eigenweg.', rep: [rep(gang, -3), rep('schatten', 5)], ending: `${mapId}_eigenweg` },
      ],
    });
  }
  qCounter += 19;
}

// clean undefined optional fields
for (const quest of quests) {
  if (quest.reward) for (const k of ['recipe', 'shortcut']) if (quest.reward[k] === undefined) delete quest.reward[k];
  if (quest.chain === undefined) delete quest.chain;
  if (quest.choices === undefined) delete quest.choices;
  if (quest.gives === undefined) delete quest.gives;
}
const questsDoc = {
  version: 1,
  note: 'Strukturierte Aufträge: Hauptquests (Fluchtwege), Nebenquests, Bandenaufträge, Wachenaufträge, Tagesaufträge, versteckte Aufträge und Ketten mit Entscheidungen.',
  types: ['hauptquest', 'nebenquest', 'bandenauftrag', 'wachenauftrag', 'tagesauftrag', 'versteckt', 'kette'],
  quests,
};
write('data/quests.json', questsDoc);

// ------------------------------------------------------------ achievements (66)
const A = [];
const ach = (id, title, desc, icon, category, rarity, metric, goal, secret = false) => A.push({ id, title, desc, icon, category, rarity, metric, goal, ...(secret ? { secret: true } : {}) });
// Flucht (8)
ach('escape_first', 'Erste Flucht', 'Entkomme zum ersten Mal aus einem Gefängnis.', 'ach_escape', 'Flucht', 'common', 'totalEscapes', 1);
ach('escape_no_violence', 'Flucht ohne Gewalt', 'Entkomme, ohne in dieser Flucht jemanden anzugreifen.', 'ach_peace', 'Flucht', 'rare', 'counters.escapesNoViolence', 1);
ach('escape_under_5_days', 'Flucht in unter 5 Tagen', 'Entkomme spätestens an Tag 4.', 'ach_fast', 'Flucht', 'rare', 'counters.escapesFast', 1);
ach('escape_all_maps', 'Fünf Gefängnisse, fünf Fluchten', 'Entkomme aus allen fünf Gefängnissen mindestens einmal.', 'ach_maps', 'Flucht', 'legendary', 'mapsEscaped', 5);
ach('escape_all_routes_map', 'Acht Wege hinaus', 'Schließe alle 8 Fluchtwege einer Karte ab.', 'ach_routes', 'Flucht', 'epic', 'maxEscapedInMap', 8);
ach('escape_guard_uniform', 'Als Wache verkleidet', 'Entkomme in Wachenuniform.', 'ach_uniform', 'Flucht', 'rare', 'counters.escapesGuardUniform', 1);
ach('escape_laundry_cart', 'Flucht im Wäschewagen', 'Entkomme über den Wäschewagen.', 'ach_laundry', 'Flucht', 'uncommon', 'counters.escapesLaundry', 1);
ach('escape_no_heat', 'Kalte Füße, kühler Kopf', 'Entkomme mit weniger als 20 Heat.', 'ach_cool', 'Flucht', 'uncommon', 'counters.escapesLowHeat', 1);
// Gefängnisalltag (12)
ach('prison_clean_7_days', '7 Tage ohne Heat', 'Überstehe 7 Tage in Folge mit weniger als 5 Heat.', 'ach_clean', 'Gefängnisalltag', 'rare', 'counters.cleanDays', 7);
ach('prison_rollcalls', 'Immer pünktlich', 'Nimm an 10 Appellen teil.', 'ach_rollcall', 'Gefängnisalltag', 'uncommon', 'counters.rollcalls', 10);
ach('prison_meals_100', 'Hundert Mahlzeiten', 'Iss 100 Mahlzeiten in der Kantine.', 'ach_meal', 'Gefängnisalltag', 'epic', 'counters.meals', 100);
ach('prison_training_50', 'Fünfzig Trainingseinheiten', 'Trainiere 50 Mal an Geräten oder Büchern.', 'ach_train', 'Gefängnisalltag', 'epic', 'counters.trainings', 50);
ach('prison_cell_decorated', 'Zelle komplett eingerichtet', 'Richte alle fünf Deko-Plätze deiner Zelle ein.', 'ach_decor', 'Gefängnisalltag', 'uncommon', 'decorCount', 5);
ach('prison_work_10', 'Fleißige Hände', 'Arbeite 10 Schichten.', 'ach_work', 'Gefängnisalltag', 'uncommon', 'counters.workShifts', 10);
ach('prison_shower_10', 'Sauberer Ruf', 'Dusche dich 10 Mal.', 'ach_shower', 'Gefängnisalltag', 'common', 'counters.showers', 10);
ach('prison_survive_30', 'Alter Hase', 'Überstehe 30 Tage im Gefängnis.', 'ach_calendar', 'Gefängnisalltag', 'rare', 'maxDay', 30);
ach('prison_search_25', 'Gründlicher Sucher', 'Durchsuche 25 Möbelstücke.', 'ach_search', 'Gefängnisalltag', 'common', 'counters.searches', 25);
ach('prison_work_first', 'Erste Schicht', 'Arbeite deine erste Schicht.', 'ach_hammer', 'Gefängnisalltag', 'common', 'counters.workShifts', 1);
ach('prison_rollcall_first', 'Antreten!', 'Nimm an deinem ersten Appell teil.', 'ach_flag', 'Gefängnisalltag', 'common', 'counters.rollcalls', 1);
ach('prison_sleep_10', 'Ausgeschlafen', 'Schlafe 10 Nächte in deiner Zelle.', 'ach_sleep', 'Gefängnisalltag', 'common', 'counters.sleeps', 10);
// Crafting (10)
ach('craft_recipes_10', 'Erste Rezepte', 'Stelle 10 verschiedene Rezepte her.', 'ach_craft', 'Crafting', 'common', 'uniqueRecipes', 10);
ach('craft_recipes_30', 'Werkstattprofi', 'Stelle 30 verschiedene Rezepte her.', 'ach_craft2', 'Crafting', 'rare', 'uniqueRecipes', 30);
ach('craft_recipes_60', 'Meister der Werkstatt', 'Stelle 60 verschiedene Rezepte her.', 'ach_craft3', 'Crafting', 'epic', 'uniqueRecipes', 60);
ach('craft_items_100', 'Hundert gebaut', 'Stelle insgesamt 100 Gegenstände her.', 'ach_anvil', 'Crafting', 'epic', 'counters.craftedTotal', 100);
ach('craft_smuggler_master', 'Meisterschmuggler', 'Verstecke 50 illegale Gegenstände unentdeckt.', 'ach_smuggler', 'Crafting', 'legendary', 'counters.illegalSmuggled', 50);
ach('craft_tools_10', 'Werkzeugkiste', 'Stelle 10 Werkzeuge her.', 'ach_tools', 'Crafting', 'uncommon', 'counters.craftedTools', 10);
ach('craft_weapons_5', 'Bewaffnet', 'Stelle 5 Waffen her.', 'ach_weapon', 'Crafting', 'uncommon', 'counters.craftedWeapons', 5);
ach('craft_electronics_5', 'Elektronikbastler', 'Stelle 5 Elektronik-Gegenstände her.', 'ach_chip', 'Crafting', 'uncommon', 'counters.craftedElectronics', 5);
ach('craft_food_20', 'Kantinenkonkurrenz', 'Stelle 10 Essens- oder Medizinrezepte her.', 'ach_cook', 'Crafting', 'uncommon', 'counters.craftedFood', 10);
ach('craft_decor_5', 'Zellenarchitekt', 'Stelle 5 Dekorationsgegenstände her.', 'ach_paint', 'Crafting', 'common', 'counters.craftedDecor', 5);
// Soziales (10)
ach('social_all_npcs', 'Mit allen gesprochen', 'Sprich mit allen 100 benannten NPCs.', 'ach_people', 'Soziales', 'legendary', 'metNpcs', 100);
ach('social_quests_20', 'Zwanzig Aufträge', 'Erfülle 20 Aufträge.', 'ach_quest', 'Soziales', 'rare', 'counters.questsCompleted', 20);
ach('social_gang_friend', 'Freund der Banden', 'Erreiche bei einer Bande mindestens 50 Ruf.', 'ach_gang', 'Soziales', 'rare', 'maxGangRep', 50);
ach('social_guard_darling', 'Liebling der Wachen', 'Erreiche bei den Wachen mindestens 50 Ruf.', 'ach_guard', 'Soziales', 'rare', 'repWachen', 50);
ach('social_spy_exposed', 'Spitzel enttarnt', 'Enttarne Spitzel Ede mit einem ungesehenen Angriff.', 'ach_spy', 'Soziales', 'uncommon', 'counters.spyExposed', 1);
ach('social_barter_10', 'Handelspartner', 'Tausche 10 Mal mit NPCs.', 'ach_trade', 'Soziales', 'common', 'counters.barters', 10);
ach('social_bribe_3', 'Offene Hände', 'Bestich 3 Wachen.', 'ach_bribe', 'Soziales', 'uncommon', 'counters.bribes', 3);
ach('social_steal_5', 'Leichte Finger', 'Bestehle 5 NPCs erfolgreich.', 'ach_steal', 'Soziales', 'uncommon', 'counters.steals', 5);
ach('social_talk_50', 'Gesprächig', 'Führe 50 Dialoge mit NPCs.', 'ach_chat', 'Soziales', 'common', 'counters.dialogues', 50);
ach('social_rumors_10', 'Gerüchteküche', 'Höre dir 10 Gerüchte an.', 'ach_rumor', 'Soziales', 'common', 'counters.rumorsHeard', 10);
// Humor / Geheim (10)
ach('humor_caught_naked', 'Nackt erwischt', 'Werde beim Duschen von einer Wache überrascht.', 'ach_naked', 'Humor & Geheim', 'rare', 'counters.caughtNaked', 1, true);
ach('humor_solitary_10', 'Stammgast in Einzelhaft', 'Lande 10 Mal in Einzelhaft.', 'ach_solitary', 'Humor & Geheim', 'epic', 'counters.solitary', 10, true);
ach('humor_meal_refused', 'Kantinenessen verweigert', 'Lehne eine Mahlzeit in der Kantine ab.', 'ach_refuse', 'Humor & Geheim', 'common', 'counters.mealsRefused', 1, true);
ach('humor_soap_sock', 'Seifensocken-Sieger', 'Besiege eine Wache mit der Socke mit Seife.', 'ach_sock', 'Humor & Geheim', 'rare', 'counters.soapSockWins', 1, true);
ach('humor_guard_cap', 'Mützendieb', 'Stiehl die Dienstmütze einer Wache.', 'ach_cap', 'Humor & Geheim', 'uncommon', 'counters.capsStolen', 1, true);
ach('humor_radio_song', 'Radio-DJ', 'Höre 10 Radio-Durchsagen.', 'ach_radio', 'Humor & Geheim', 'common', 'counters.radioHeard', 10);
ach('humor_newspaper', 'Zeitungsleser', 'Lies 5 Zeitungen.', 'ach_news', 'Humor & Geheim', 'common', 'counters.newspapersRead', 5);
ach('humor_notes', 'Zettelsammler', 'Lies 10 Wandzettel.', 'ach_note', 'Humor & Geheim', 'uncommon', 'counters.notesRead', 10);
ach('humor_dance', 'Hofparty', 'Lass dreimal das Gefängnisradio laufen – die Party kommt von allein.', 'ach_party', 'Humor & Geheim', 'common', 'counters.hofParties', 3, true);
ach('humor_snitch', 'Petzen verboten', 'Melde drei Geheimnisse an die Wachen.', 'ach_snitch', 'Humor & Geheim', 'uncommon', 'counters.snitched', 3, true);
// Erkundung (8)
ach('explore_all_maps', 'Fünf Anstalten gesehen', 'Besuche alle fünf Gefängnisse.', 'ach_compass', 'Erkundung', 'rare', 'visitedMaps', 5);
ach('explore_rooms_20', 'Kartograf', 'Entdecke 20 Räume.', 'ach_map', 'Erkundung', 'uncommon', 'roomsDiscovered', 20);
ach('explore_rooms_50', 'Ortskenner', 'Entdecke 30 Räume.', 'ach_map2', 'Erkundung', 'epic', 'roomsDiscovered', 30);
ach('explore_notes_5', 'Spurensucher', 'Lies 5 Wandzettel.', 'ach_note2', 'Erkundung', 'common', 'counters.notesRead', 5);
ach('explore_weather', 'Wetterfest', 'Erlebe Regen, Schnee, Sandsturm und Nebel.', 'ach_weather', 'Erkundung', 'uncommon', 'weatherTypes', 4);
ach('explore_water', 'Am Wasser gebaut', 'Besuche die Insel Totenklippe.', 'ach_water', 'Erkundung', 'common', 'counters.visitedInsel', 1);
ach('explore_snow', 'Frostbeule', 'Besuche die Bergfestung im Schnee.', 'ach_snow', 'Erkundung', 'common', 'counters.visitedSchnee', 1);
ach('explore_desert', 'Wüstenläufer', 'Besuche die Festung Sandsturm.', 'ach_desert', 'Erkundung', 'common', 'counters.visitedWueste', 1);
// Kampf & Risiko (8)
ach('combat_first_ko', 'Erste Runde', 'Schlage einen NPC bewusstlos.', 'ach_fist', 'Kampf & Risiko', 'common', 'counters.knockouts', 1);
ach('combat_guard_ko', 'Wache außer Gefecht', 'Besiege eine Wache im Nahkampf.', 'ach_guard_ko', 'Kampf & Risiko', 'rare', 'counters.guardKnockouts', 1);
ach('combat_10_ko', 'Harter Hund', 'Besiege 10 Gegner.', 'ach_fight10', 'Kampf & Risiko', 'uncommon', 'counters.knockouts', 10);
ach('combat_escape_chase', 'Entwischt', 'Entkomme einer Verfolgung durch eine Wache.', 'ach_run', 'Kampf & Risiko', 'uncommon', 'counters.escapedChases', 1);
ach('combat_heat_100', 'Am Limit', 'Erreiche 100 Heat und überlebe.', 'ach_heat', 'Kampf & Risiko', 'rare', 'counters.maxHeatReached', 1);
ach('combat_solitary_first', 'Erste Einzelhaft', 'Lande zum ersten Mal in Einzelhaft.', 'ach_jail', 'Kampf & Risiko', 'common', 'counters.solitary', 1);
ach('combat_contraband', 'Beschlagnahmt', 'Lass dir bei einer Kontrolle Schmuggelware abnehmen.', 'ach_confiscate', 'Kampf & Risiko', 'common', 'counters.confiscations', 1);
ach('combat_transfer', 'Verlegt', 'Werde als Strafe auf eine Hochsicherheits-Map verlegt.', 'ach_transfer', 'Kampf & Risiko', 'rare', 'counters.transfers', 1);
// Sammeln (8)
ach('collect_money_1000', 'Tausend Dollar', 'Verdiene insgesamt 1000 $.', 'ach_money', 'Sammeln', 'rare', 'counters.moneyEarned', 1000);
ach('collect_items_50', 'Sammler', 'Besitze 50 verschiedene Gegenstände.', 'ach_box', 'Sammeln', 'uncommon', 'uniqueItemsSeen', 50);
ach('collect_illegal_10', 'Schmuggelware', 'Besitze 10 verschiedene illegale Gegenstände.', 'ach_illegal', 'Sammeln', 'uncommon', 'uniqueIllegalSeen', 10);
ach('collect_legal_30', 'Braver Bürger', 'Besitze 30 verschiedene legale Gegenstände.', 'ach_legal', 'Sammeln', 'common', 'uniqueLegalSeen', 30);
ach('collect_recipes_100', 'Rezeptbuch', 'Entdecke 100 Rezepte.', 'ach_book', 'Sammeln', 'epic', 'uniqueRecipes', 100);
ach('collect_decor_10', 'Innenarchitekt', 'Besitze 10 verschiedene Deko-Gegenstände.', 'ach_lamp', 'Sammeln', 'uncommon', 'uniqueDecorSeen', 10);
ach('collect_weapons_5', 'Waffensammlung', 'Besitze 5 verschiedene Waffen.', 'ach_arsenal', 'Sammeln', 'uncommon', 'uniqueWeaponsSeen', 5);
ach('collect_escape_10', 'Fluchtgepäck', 'Besitze 10 verschiedene Fluchtmittel.', 'ach_bag', 'Sammeln', 'rare', 'uniqueEscapeSeen', 10);

const achDoc = {
  version: 1,
  note: '66 Achievements mit Icon, Beschreibung, Seltenheit, Fortschritt und Kontospeicherung.',
  rarities: ['common', 'uncommon', 'rare', 'epic', 'legendary'],
  achievements: A,
};
write('data/achievements.json', achDoc);

const typeCounts = {};
for (const quest of quests) typeCounts[quest.type] = (typeCounts[quest.type] || 0) + 1;
console.log('quests:', quests.length, typeCounts, 'achievements:', A.length);
