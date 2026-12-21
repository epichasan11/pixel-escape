// Authoring helper: expands data/items.json, data/npcs.json and map placements.
// Run once with `node scripts/gen-data.mjs`; safe to run again.
import { readFileSync, writeFileSync } from 'node:fs';

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const write = (p, o) => writeFileSync(p, JSON.stringify(o, null, 2) + '\n');

// ------------------------------------------------------------ items / status
const itemsDoc = read('data/items.json');
const ILLEGAL = new Set([
  'bar', 'fuel', 'chemicals', 'shovel', 'pickaxe', 'cutters', 'saw', 'file', 'lockpick', 'shiv', 'slingshot',
  'idcard', 'keycard', 'uniform', 'fake_gun', 'escape_rope', 'grappling_hook', 'smoke_bomb', 'stink_bomb',
  'firecracker', 'flare', 'accelerant', 'plan', 'hotwire_kit', 'laser_chip', 'ice_axe', 'avalanche_charge',
  'ladder', 'cable_key', 'pruno', 'crowbar', 'dummy_puppet', 'key_imprint', 'soap_sock', 'toothbrush_shiv',
  'baton', 'rolling_pin', 'broom_lance', 'belt_whip', 'padlock_flail', 'pan_basher', 'wig', 'fake_beard',
  'guard_cap', 'staff_vest', 'kitchen_apron', 'nurse_scrubs', 'visitor_badge', 'director_tie', 'jammer',
  'camera_blocker', 'walkie_talkie', 'radio_scanner', 'keypad_cracker', 'rope',
]);
const TOLERATED = new Set(['cigs', 'coffee', 'barbell', 'chess_set', 'lighter', 'matches', 'screwdriver', 'hammer', 'wrench', 'glass', 'laundry_pass']);
const BULKY = new Set(['bar', 'pickaxe', 'shovel', 'ladder', 'barbell', 'engine_part', 'boat_kit', 'oars', 'snowshoes']);
const TOP_SEVERITY = new Set(['uniform', 'keycard', 'idcard', 'jammer', 'escape_rope', 'grappling_hook', 'bar', 'laser_chip', 'hotwire_kit', 'camera_blocker', 'avalanche_charge', 'cable_key', 'keypad_cracker', 'fake_gun', 'director_file']);
const SOLITARY = new Set([
  'shiv', 'slingshot', 'soap_sock', 'toothbrush_shiv', 'baton', 'rolling_pin', 'broom_lance', 'belt_whip',
  'padlock_flail', 'pan_basher', 'cutters', 'shovel', 'pickaxe', 'crowbar', 'file', 'lockpick', 'fuel',
  'chemicals', 'pruno', 'smoke_bomb', 'stink_bomb', 'firecracker', 'accelerant', 'plan', 'walkie_talkie',
  'radio_scanner', 'rope', 'visit_package',
]);
const NEW_ITEMS = [
  {
    id: 'otto_key', name: 'Ottos verlorener Schlüssel', desc: 'Ein alter Messingschlüssel mit angeknabbertem Anhänger. Hausmeister Otto sucht ihn schon seit Tagen.',
    category: 'key', icon: 'otto_key', price: 0, sell: 0, status: 'legal', strafe: 'keine', versteckbar: true,
  },
  {
    id: 'visitor_package', name: 'Paket aus dem Besuchsraum', desc: 'Schweres, in Zeitungspapier gewickeltes Paket. Riecht nach Kaffee, Tabak und Ärger.',
    category: 'gift', icon: 'visitor_package', price: 0, sell: 25, status: 'illegal', strafe: 'Einzug + Geldstrafe', versteckbar: true,
  },
  {
    id: 'director_file', name: 'Akte des Direktors', desc: 'Beweise über verschwundene Gelder, gefälschte Lieferungen und dunkle Deals der Anstaltsleitung.',
    category: 'material', icon: 'director_file', price: 0, sell: 0, status: 'illegal', strafe: 'Einzelhaft + Verlegung', versteckbar: true,
  },
];
for (const ni of NEW_ITEMS) if (!itemsDoc.items.some((i) => i.id === ni.id)) itemsDoc.items.push(ni);
for (const it of itemsDoc.items) {
  if (['otto_key', 'visitor_package', 'director_file'].includes(it.id)) continue;
  it.status = ILLEGAL.has(it.id) ? 'illegal' : TOLERATED.has(it.id) ? 'geduldet' : 'legal';
  it.versteckbar = !BULKY.has(it.id);
  if (it.status === 'legal') it.strafe = 'keine';
  else if (it.status === 'geduldet') it.strafe = 'Verwarnung';
  else if (TOP_SEVERITY.has(it.id)) it.strafe = 'Einzelhaft + Verlegung';
  else if (SOLITARY.has(it.id)) it.strafe = 'Einzelhaft';
  else it.strafe = 'Einzug + Geldstrafe';
  it.contraband = it.status === 'illegal';
}
itemsDoc.note = '142 Gegenstände mit Legal-Status (legal / geduldet / illegal), Strafe, Versteckbarkeit und Icon.';
write('data/items.json', itemsDoc);

// Loot: add Ottos Schlüssel to desk finds so it is findable in the world.
const loot = read('data/loot.json');
if (!loot.tables.desk.includes('otto_key')) loot.tables.desk.push('otto_key');
write('data/loot.json', loot);

// ------------------------------------------------------------ NPCs
const npcsDoc = read('data/npcs.json');
npcsDoc.factions = {
  ...npcsDoc.factions,
  hofwoelfe: 'Die Hofwölfe',
  kuechenbrigade: 'Die Küchenbrigade',
  schatten: 'Die Schatten',
};
npcsDoc.gangs = [
  { id: 'hofwoelfe', name: 'Die Hofwölfe', color: '#C2A25B', territory: 'Stadt: Hof & Zellenblock · Insel: Steg · Schnee: Eisfläche', leader: 'bruno', desc: 'Muskel, Loyalität und ein Rudel, das jeden Hof kontrolliert.' },
  { id: 'kuechenbrigade', name: 'Die Küchenbrigade', color: '#C96B4B', territory: 'Stadt: Kantine · Wüste: Küche & Oase · alle Essensausgaben', leader: 'kuechen_kurt', desc: 'Wer die Küche hat, kontrolliert den Teller und damit den Alltag.' },
  { id: 'schatten', name: 'Die Schatten', color: '#5B4B8A', territory: 'Hochsicherheit: Zellenblock · Insel: Klippen · Wüste: Stollen', leader: 'baronin', desc: 'Schmuggler, Fälscher und Diebe, die im Verborgenen handeln.' },
];
npcsDoc.note = '100 benannte NPCs in 5 Gefängnissen (20 pro Map) mit Tagesplan, Beziehungen, Gerüchten, eigener Mini-Geschichte und je 20 Dialogzeilen.';

const OLD_META = {
  bruno: { gang: 'hofwoelfe', mood: 'neutral', story: 'Bruno baute sich als Boxer eine Existenz auf, bis ein verlorener Kampf ihn hinter Gitter brachte. Jetzt führt er die Hofwölfe mit Geduld und eiserner Hand.' },
  frieda: { mood: 'sly', story: 'Frieda schmuggelt seit Jahren alles, was sich in einer Zelle verstecken lässt, und kennt den Preis jedes Geheimnisses.' },
  otto: { mood: 'happy', story: 'Otto kochte früher in einem Grandhotel, bis ein Skandal mit dem Küchenchef ihn in die Anstalt brachte. Sein verlorener Schlüssel öffnet mehr als nur die Vorratskammer.' },
  dr_kralle: { mood: 'neutral', story: 'Dr. Kralle behandelt Häftlinge mit kühler Präzision und führt heimlich Buch über jeden ungewöhnlichen Befund.' },
  wache_groll: { mood: 'angry', rank: 'Oberwärter', story: 'Groll arbeitet seit zwanzig Jahren im Dienst, schätzt Ordnung über alles und verachtet unnötige Worte.' },
  wache_zwick: { mood: 'neutral', rank: 'Rekrut', story: 'Zwick ist jung, ehrgeizig und noch unsicher, welche Regeln er im Zweifel durchsetzen soll.' },
  emil: { mood: 'happy', story: 'Emil rennt lieber schnell, als lange nachzudenken, und arbeitet als Botenjunge für jeden, der genug Kekse zahlt.' },
  baronin: { gang: 'schatten', mood: 'sly', story: 'Die Baronin baute in Eisenklamm ein Netz aus Dieben und Schmugglern auf, das bis in die Küche und den Hof reicht.' },
  professor: { mood: 'neutral', story: 'Prof. Knobel wurde wegen illegaler Forschung verhaftet und nutzt seine Zelle als Labor für unmögliche Fluchtpläne.' },
  direktor: { rank: 'Direktor', mood: 'angry', story: 'Direktorin Helga Hammer regiert Eisenklamm mit eiserner Hand – und mit einer Akte voller Geheimnisse, die niemand sehen darf.' },
  koch_ferdl: { mood: 'happy', story: 'Ferdl kochte einst für eine Bergmannskantine und weiß, wie man mit wenig Essen viele Menschen ruhig hält.' },
  schwester_adele: { mood: 'happy', story: 'Schwester Adele versorgt die Krankenstation mit Engelsgeduld und einem wachsamen Blick für Schmuggelware.' },
  wache_brocken: { mood: 'angry', rank: 'Hauptwächter', story: 'Brocken ist der härteste Wachtmeister in Eisenklamm und trägt die Schlüssel zu fast jeder Tür der Zitadelle.' },
  wache_fink: { mood: 'neutral', rank: 'Wärter', story: 'Fink ist still, aufmerksam und träumt davon, eines Tages in die Sicherheitszentrale versetzt zu werden.' },
  kapitän: { gang: 'schatten', mood: 'sly', story: "Käpt'n Rost war Fischer, Schmuggler und Kapitän, bevor ein Zollbeamter zu neugierig wurde. Jetzt beherrscht er die Klippen." },
  möwe: { mood: 'sly', story: 'Mia Möwe handelt mit allem, was die Brandung anschwemmt, und singt beim Feilschen laute Seemannslieder.' },
  bruder_tobias: { mood: 'neutral', story: 'Bruder Tobias kam als Freiwilliger auf die Insel und blieb, weil er glaubt, dass jeder Seele eine zweite Chance verdient.' },
  koch_ananas: { mood: 'happy', story: 'Ananas-Anna bringt tropische Früchte in die Gefängnisküche und versteckt zwischendurch Botschaften in Ananasringen.' },
  doktor_qualle: { mood: 'neutral', story: 'Doktor Quallenstein ist Meeresbiologe, Arzt und Gelegenheitsdichter, der jede Wunde mit einer Strophe kommentiert.' },
  wache_sturm: { mood: 'angry', rank: 'Wärter', story: 'Sturm kämpfte früher auf See und mag keine Leute, die am Strand herumlungern.' },
  wache_anker: { mood: 'neutral', rank: 'Rekrut', story: 'Anker ist schwerfällig, gutmütig und kennt jeden Winkel des Bootsstegs.' },
  scheich: { gang: 'kuechenbrigade', mood: 'sly', story: 'Scheich Salim Sand kontrolliert die Versorgung der Wüstenfestung und lässt seine Leute jeden Krümel Essen zählen.' },
  doris: { mood: 'sly', story: 'Doris Düne tauscht Sonnenschutz gegen Informationen und kennt die geheimen Wasserstellen der Oase.' },
  carlos: { mood: 'happy', story: 'Carlos Kaktus ist Gärtner, Geschichtenerzähler und der beste Dieb im Schatten der Oase.' },
  koch_scharf: { mood: 'angry', story: 'Koch Scharfi kocht so scharf, dass selbst die Wachen freiwillig Wasser holen – und er weiß, wer heimlich Gewürze klaut.' },
  doktor_sand: { mood: 'neutral', story: 'Doktor Sandmann verschrieb früher Schlafmittel an Wüstenreisende und behandelt nun die Insassen mit kühlem Kopf.' },
  wache_duerr: { mood: 'neutral', rank: 'Wärter', story: 'Dürr hat eine spitze Zunge, lange Beine und einen fast unheimlichen Spürsinn für frische Spuren im Sand.' },
  wache_ochs: { mood: 'angry', rank: 'Oberwärter', story: 'Ochs ist breit wie ein Wüstenochse und bewacht die Fahrzeughalle mit eiserner Geduld.' },
  general: { gang: 'hofwoelfe', mood: 'angry', story: 'General Frost kommandiert die Hofwölfe im Schnee wie eine kleine Armee und duldet keinen Ungehorsam.' },
  yuki: { mood: 'sly', story: 'Yuki Eiszapfen ist schnell, leise und handelt mit warmer Kleidung, die angeblich niemand vermisst.' },
  sven: { mood: 'sly', story: 'Sven Schneemann ist Schmuggler aus Leidenschaft und sammelt Dienstmützen, die er angeblich für ein Museum aufbewahrt.' },
  koch_gulasch: { mood: 'happy', story: 'Koch Gulasch wärmt die Baracke mit Eintopf und hat immer eine Kelle für jemanden übrig, der traurig aussieht.' },
  schwester_flocke: { mood: 'happy', story: 'Schwester Flocke kümmert sich um Erfrierungen, Erkältungen und gebrochene Herzen in der Bergfestung.' },
  wache_frost: { mood: 'angry', rank: 'Wärter', story: 'Frostbeule patrouilliert ohne Handschuhe, als wollte er dem Winter beweisen, wer härter ist.' },
  wache_lawine: { mood: 'neutral', rank: 'Oberwärter', story: 'Lawine kennt die Bergpfade wie seine Westentasche und hört jedes dumpfe Rollen im Schnee.' },
};
const TATTOOS = ['Anker am Unterarm', 'Drei Sterne am Hals', 'Schlangenhaut am Handgelenk', 'Ziffern im Nacken', 'Flügel auf dem Rücken', 'Kompass am Arm', 'Schloss auf der Schulter', 'Wellen am Handgelenk', 'Kleeblatt an der Hand', 'Dornenranke am Arm', 'Krone am Finger', 'Vogel im Nacken'];
const SCARS = ['Schnitt an der Augenbraue', 'Brandnarbe am Handrücken', 'Alte Platzwunde am Kinn', 'Narbe über der Lippe', 'Drei Kratzer am Hals', 'Narbe am Unterarm', 'Stichwunde an der Schulter', 'Narbe an der Schläfe', 'Riss am Ohr', 'Schramme an der Wange'];
const moods = ['neutral', 'happy', 'angry', 'sly', 'sad', 'afraid'];
const relationsPoolOld = ['bruno', 'frieda', 'otto', 'wache_groll', 'emil', 'baronin', 'professor', 'wache_brocken', 'kapitän', 'möwe', 'scheich', 'doris', 'general', 'yuki', 'wache_frost'];
const bondCycle = ['freund', 'feind', 'liebe', 'schuld'];

for (const n of npcsDoc.npcs) {
  if (OLD_META[n.id]) {
    n.story = OLD_META[n.id].story;
    if (OLD_META[n.id].gang) n.gang = OLD_META[n.id].gang;
    if (OLD_META[n.id].rank) n.rank = OLD_META[n.id].rank;
    n.mood = OLD_META[n.id].mood;
  }
  if (!n.story) n.story = n.char;
  n.look = n.look || {};
  if (!Array.isArray(n.look.tattoos)) n.look.tattoos = [TATTOOS[npcsDoc.npcs.indexOf(n) % TATTOOS.length]];
  if (!Array.isArray(n.look.scars)) n.look.scars = [SCARS[(npcsDoc.npcs.indexOf(n) * 3) % SCARS.length]];
  n.relations = (n.relations || []).map((r, i) => ({ ...r, kind: r.kind || bondCycle[i % 4] }));
  if (n.type === 'Wache' && !n.rank) n.rank = 'Wärter';
}

const NEW_SPECS = {
  stadt: [
    { id: 'kuechen_kurt', name: 'Küchen-Kurt Weber', role: 'Küchenbrigade-Chef & Kantinenkönig', type: 'Koch', faction: 'banden', gang: 'kuechenbrigade', trader: true, hook: 'Drei Kippen sind die Eintrittskarte in meine Küche.', story: 'Hinter dem Herd der Kantine führt Kurt die Küchenbrigade und kontrolliert jeden Löffel, der das Essen verlässt.' },
    { id: 'ede', name: 'Spitzel Ede', role: 'Informant der Wachen', type: 'Spitzel', faction: 'haeftlinge', hook: 'Ich sage nichts. Außer es zahlt sich aus.', story: 'Ede verkauft kleine Geheimnisse an beide Seiten und hat gelernt, immer im Schatten der Kameras zu stehen.' },
    { id: 'nadel', name: 'Nadel Norbert', role: 'Zellenkönig & Taschendieb', type: 'Taschendieb', faction: 'banden', gang: 'schatten', trader: true, hook: 'Wer zu schnell greift, verliert die Hand. Wer wartet, bekommt alles.', story: 'Nadel steuert die Schatten im Zellenblock und schmuggelt Pakete in einem hohlen Schuh durch die Kontrollen.' },
    { id: 'moe', name: 'Moe Lüftung', role: 'Lüftungstüftler & Hacker', type: 'Hacker', faction: 'haeftlinge', hook: 'Jeder Gang hat einen Luftzug. Man muss nur wissen, wohin er führt.', story: 'Moe kennt jeden Luftschacht der Anstalt, seit er als Elektrikerlehrling durch die Decke gefallen ist.' },
    { id: 'boxer_bert', name: 'Bert „Betonfaust“ Krüger', role: 'Hofboxer', type: 'Boxer', faction: 'haeftlinge', gang: 'hofwoelfe', hook: 'Ich schlage nicht zu. Ich beende Diskussionen.', story: 'Bert boxt jeden Samstag im Hof und schuldet Bruno noch einen Gefallen aus einer längst vergessenen Nacht.' },
    { id: 'buecher_bodo', name: 'Bodo Seitenwind', role: 'Bibliothekar im Zellenblock', type: 'Bücherwurm', faction: 'haeftlinge', hook: 'Bücher sind die einzigen Fluchttunnel, die niemand zumauern kann.', story: 'Bodo liest jede Zeitung rückwärts und sammelt in Büchern Geheimnisse über das Personal.' },
    { id: 'frisch_fritz', name: 'Frischfleisch Fritz', role: 'Neuling', type: 'Neuling', faction: 'haeftlinge', hook: 'Ich bin erst seit gestern hier und habe schon dreimal die Orientierung verloren.', story: 'Fritz kam mit einem gestohlenen Kaugummi herein und versucht, nicht als Erster an der Reihe zu sein.' },
    { id: 'wache_schulz', name: 'Wächter Schulz', role: 'Kantinenwache', type: 'Kantinenwache', faction: 'wachen', guard: true, rank: 'Wärter', hook: 'Beim Essen wird nicht geredet, nicht getauscht und nicht geklaut.', story: 'Schulz bewacht die Essensausgabe und träumt von einer Versetzung auf die Insel.' },
    { id: 'einstieg_emmerich', name: 'Einstiegswache Emmerich', role: 'Wächter am Haupttor', type: 'Einstiegswache', faction: 'wachen', guard: true, rank: 'Rekrut', hook: 'Jeder Pass, jeder Blick, jeder Schritt. Besonders der letzte.', story: 'Emmerich hat den Posten am Tor von seinem Onkel übernommen und nimmt jede Vorschrift wörtlich.' },
    { id: 'kamera_klara', name: 'Kamera-Klara', role: 'Kameraüberwacherin', type: 'Kameraüberwacher', faction: 'wachen', guard: true, rank: 'Oberwärter', hook: 'Ich sehe mehr, wenn ich nicht blinzle.', story: 'Klara beobachtet die Monitore im Pausenraum und erkennt jeden, der zu lange in einer Ecke steht.' },
    { id: 'besuch_bert', name: 'Besuchswache Bert', role: 'Aufsicht Besuchsraum', type: 'Besucheraufsicht', faction: 'wachen', guard: true, rank: 'Wärter', bribeCost: 70, pocketExtra: ['visitor_package'], hook: 'Besuch ist ein Vorrecht. Und Vorrechte werden kontrolliert.', story: 'Bert steht am Besuchsraum, wo Pakete wandern, die offiziell gar nicht existieren.' },
    { id: 'zeitungsjunge_tim', name: 'Zeitungsjunge Tim', role: 'Zeitungsausträger', type: 'Zeitungsjunge', faction: 'personal', hook: 'Frische Zeitungen! Und manchmal ein Hinweis, der mehr wert ist als die Schlagzeile.', story: 'Tim verteilt die Anstaltszeitung und weiß, welche Meldung der Direktor am liebsten zurückhalten würde.' },
    { id: 'bibliothekarin_bella', name: 'Bibliothekarin Bella', role: 'Leiterin der Anstaltsbibliothek', type: 'Bibliothekarin', faction: 'personal', hook: 'Lesen bildet. Besonders zwischen den Zeilen.', story: 'Bella verwaltet die Bücher und versteckt zwischen zwei Bänden die Briefe, die niemand finden soll.' },
  ],
  hochsicherheit: [
    { id: 'falscher_felix', name: 'Fälscher Felix', role: 'Dokumentenfälscher', type: 'Fälscher', faction: 'banden', gang: 'schatten', trader: true, hook: 'Ein Stempel ist nur Papier, das glaubt, es sei Gesetz.', story: 'Felix sitzt wegen gefälschter Pässe und fertigt im Hof heimlich Dienstausweise auf Bestellung.' },
    { id: 'ex_soldat_jaeger', name: 'Jäger Jonas', role: 'Ex-Soldat', type: 'Ex-Soldat', faction: 'haeftlinge', hook: 'Ich habe Wälder durchquert. Ein Gefängnishof ist nur ein kleinerer Wald.', story: 'Jonas diente an einer Grenze, die offiziell nicht existierte, und beobachtet jede Patrouille mit geschultem Auge.' },
    { id: 'ex_polizist_lotz', name: 'Lotz der Verlorene', role: 'Ex-Polizist', type: 'Ex-Polizist', faction: 'haeftlinge', hook: 'Ich kenne die Tricks der Gegenseite. Ich habe sie selbst benutzt.', story: 'Lotz wurde wegen Korruption verhaftet und weiß genau, welche Wache wann ihre Runde schwänzt.' },
    { id: 'ex_arzt_doktor_brum', name: 'Doktor Brummel', role: 'Ex-Arzt', type: 'Ex-Arzt', faction: 'haeftlinge', hook: 'Ein Puls verrät mehr als jedes Verhör.', story: 'Brummel verlor seine Zulassung, nachdem er einem Bandenchef eine Kugel entfernte, und hilft nun heimlich den Häftlingen.' },
    { id: 'schach_siegfried', name: 'Schach-Siegfried', role: 'Schachmeister', type: 'Schachmeister', faction: 'haeftlinge', hook: 'Jeder Zug lässt sich vorausberechnen. Auch der der Wärter.', story: 'Siegfried besiegt jeden Insassen im Schach und merkt sich dabei, wer welche Schwäche hat.' },
    { id: 'musiker_mika', name: 'Mika Moll', role: 'Gefängnismusiker', type: 'Musiker', faction: 'haeftlinge', hook: 'Ein Lied öffnet Türen, die ein Schloss nicht einmal kennt.', story: 'Mika spielt auf einer selbstgebauten Gitarre und gibt über Lieder Nachrichten zwischen den Zellen weiter.' },
    { id: 'alter_hase_hans', name: 'Alter Hase Hans', role: 'Lebenslänglicher & Mentor', type: 'Alter Hase', faction: 'haeftlinge', hook: 'Ich habe vier Direktoren überlebt. Dich überlebe ich auch.', story: 'Hans ist seit dreißig Jahren in Eisenklamm und kennt mehr Fluchtversuche als jeder Wärter.' },
    { id: 'hof_horst', name: 'Hofwache Horst', role: 'Hofwache', type: 'Hofwache', faction: 'wachen', guard: true, rank: 'Oberwärter', hook: 'Der Hof ist mein Wohnzimmer. Und ich mag keine Gäste.', story: 'Horst dreht seine Runden auf dem Hof und zählt die Gefangenen, noch bevor sie den Raum betreten.' },
    { id: 'nacht_nessa', name: 'Nachtwache Nessa', role: 'Nachtwache', type: 'Nachtwache', faction: 'wachen', guard: true, rank: 'Wärter', hook: 'Nachts sind alle Schatten gleich. Fast alle.', story: 'Nessa arbeitet seit Jahren nur in der Nachtschicht und hört Geräusche, die andere überhören.' },
    { id: 'hundefuehrer_heiko', name: 'Hundeführer Heiko', role: 'Hundeführer mit Rex', type: 'Hundeführer', faction: 'wachen', guard: true, rank: 'Wärter', hook: 'Rex entscheidet schneller als ich. Ich verhafte nur.', story: 'Heiko patrouilliert mit seinem Schäferhund Rex, der jede frische Witterung im Zellenblock erschnüffelt.' },
    { id: 'sniper_sina', name: 'Sniper Sina', role: 'Turm-Schützin', type: 'Sniper', faction: 'wachen', guard: true, rank: 'Hauptwächter', pocketExtra: ['keycard'], hook: 'Auf dem Turm zählt jeder Atemzug. Auch deiner.', story: 'Sina beobachtet vom Wachturm aus den gesamten Hof und hat noch jeden Fluchtversuch zuerst gesehen.' },
    { id: 'techniker_timo', name: 'Techniker Timo', role: 'Sicherheitstechniker', type: 'Sicherheitstechniker', faction: 'personal', bribeCost: 60, hook: 'Kameras lügen nie. Aber sie verstecken sich gern.', story: 'Timo wartet die Kameras und vergisst manchmal absichtlich ein Kabel, wenn der Preis stimmt.' },
    { id: 'geistlicher_gideon', name: 'Gefängnisgeistlicher Gideon', role: 'Seelsorger', type: 'Gefängnisgeistlicher', faction: 'personal', hook: 'Jeder sucht Vergebung. Manche suchen nur den Hinterausgang.', story: 'Gideon hört Beichten, die niemand sonst hören darf, und bewahrt sie besser als jeder Tresor.' },
  ],
  insel: [
    { id: 'insel_fischer_fiete', name: 'Fischer Fiete', role: 'Insel-Fischer & Bootskenner', type: 'Insel-Fischer', faction: 'haeftlinge', gang: 'hofwoelfe', trader: true, hook: 'Die See verrät jeden, der nicht schwimmen kann.', story: 'Fiete kennt die Strömung vor Totenklippe und repariert heimlich die alten Boote am Steg.' },
    { id: 'prediger_paulus', name: 'Prediger Paulus', role: 'Laienprediger', type: 'Prediger', faction: 'haeftlinge', hook: 'Wer den Himmel nicht erreicht, sollte wenigstens den Horizont im Blick behalten.', story: 'Paulus predigt am Strand und sammelt Spenden, die angeblich für die Seelsorge bestimmt sind.' },
    { id: 'kuenstler_kira', name: 'Graffiti-Kira', role: 'Künstlerin', type: 'Künstler', faction: 'haeftlinge', hook: 'Eine Wand ist nur eine Leinwand, die sich wehrt.', story: 'Kira sprüht heimlich Zeichen an die Mauern, die den Eingeweihten sichere Wege zeigen.' },
    { id: 'komiker_konny', name: 'Komiker Konny', role: 'Hofkomiker', type: 'Komiker', faction: 'haeftlinge', gang: 'kuechenbrigade', hook: 'Lachen ist erlaubt. Fliehen ist nur eine andere Art von Witz.', story: 'Konny bringt den Hof zum Lachen und nutzt die Ablenkung, um kleine Waren weiterzugeben.' },
    { id: 'wolfsmitglied_wim', name: 'Hofwolf Wim', role: 'Bandenmitglied der Hofwölfe', type: 'Bandenmitglied', faction: 'banden', gang: 'hofwoelfe', hook: 'Im Rudel überlebt man länger. Allein nur bis zur nächsten Runde.', story: 'Wim hält am Strand die Stellung für die Hofwölfe und bewacht den Schmuggelpfad zwischen Steg und Baracke.' },
    { id: 'einzelgaenger_ines', name: 'Einzelgängerin Ines', role: 'Fischerin & Einzelgängerin', type: 'Einzelgänger', faction: 'haeftlinge', hook: 'Ich brauche keine Bande. Ich habe eine Angel.', story: 'Ines sitzt allein am Klippenpfad und tauscht nur dann, wenn man ihr nicht zu nahe kommt.' },
    { id: 'bootsmann_ben', name: 'Bootsmann Ben', role: 'Insel-Fischer', type: 'Insel-Fischer', faction: 'haeftlinge', hook: 'Ein Ruder in der Hand macht aus jedem Fluchtplan ein Versprechen.', story: 'Ben rudert früh morgens hinaus und kennt jede Lücke in der Hafenkette.' },
    { id: 'bestechlich_beppo', name: 'Beppo der Bestechliche', role: 'Wache am Bootssteg', type: 'Bestechliche Wache', faction: 'wachen', guard: true, rank: 'Wärter', bribeCost: 80, hook: 'Regeln sind gut. Ausnahmen sind besser.', story: 'Beppo lässt gegen eine großzügige Spende beide Augen schließen, solange niemand zusieht.' },
    { id: 'streng_stefan', name: 'Strenge Wache Stefan', role: 'Strandwache', type: 'Strenge Wache', faction: 'wachen', guard: true, rank: 'Oberwärter', hook: 'Ordnung ist das einzige, was hier nicht wegschwimmt.', story: 'Stefan führt Buch über jede Abweichung und hat seit fünf Jahren keinen Tag gefehlt.' },
    { id: 'neu_nils', name: 'Neue Wache Nils', role: 'Wache in Ausbildung', type: 'Neue Wache', faction: 'wachen', guard: true, rank: 'Rekrut', hook: 'Ich bin neu. Bitte mach nichts Verbotenes, ich muss noch lernen.', story: 'Nils ist unsicher, verwechselt manchmal die Dienstpläne und wäre froh über jede freundliche Antwort.' },
    { id: 'liebeskummer_lutz', name: 'Liebeskummer-Lutz', role: 'Wache mit gebrochenem Herzen', type: 'Wache mit Liebeskummer', faction: 'wachen', guard: true, rank: 'Wärter', hook: 'Sie hat nicht auf meine Nachricht geantwortet. Seit drei Wochen.', story: 'Lutz starrt ständig auf sein Funkgerät, weil er auf eine Nachricht seiner Verflossenen wartet.' },
    { id: 'leuchtturmwaechter_lars', name: 'Leuchtturmwärter Lars', role: 'Leuchtturmwärter', type: 'Leuchtturmwärter', faction: 'personal', hook: 'Das Licht dreht sich immer. Man muss nur im Dunkeln warten.', story: 'Lars versorgt den alten Leuchtturm und kennt das geheime Signal, das Schiffe vor der Klippe warnt.' },
    { id: 'strandwirtin_tina', name: 'Strandbuden-Tina', role: 'Strandwirtin', type: 'Strandwirtin', faction: 'personal', hook: 'Kokosnüsse gegen Informationen. Sonderpreis für Fluchtpläne.', story: 'Tina betreibt die kleine Bude am Strand und hört beim Verkaufen mehr, als den Wachen lieb ist.' },
  ],
  wueste: [
    { id: 'wuesten_schmuggler_wadi', name: 'Wüstenschmuggler Wadi', role: 'Schmuggler durch die Dünen', type: 'Wüstenschmuggler', faction: 'banden', gang: 'schatten', trader: true, hook: 'Die Wüste fragt nicht, was in deinem Bündel steckt.', story: 'Wadi schmuggelt Waren durch alte Karawanenwege und kennt ein Versteck zwischen den Dünen.' },
    { id: 'verschwoerung_vera', name: 'Verschwörungs-Vera', role: 'Theoretikerin', type: 'Verschwörungstheoretiker', faction: 'haeftlinge', hook: 'Der Sand verbirgt mehr als nur Tunnel. Frag nicht, woher ich das weiß.', story: 'Vera sammelt Zeitungsausschnitte und ist überzeugt, dass unter der Festung eine geheime Stadt liegt.' },
    { id: 'bandenmitglied_bashir', name: 'Skorpion Bashir', role: 'Bandenmitglied der Schatten', type: 'Bandenmitglied', faction: 'banden', gang: 'schatten', hook: 'Ein Skorpion wartet. Ein Falke schlägt zu. Ich bin beides.', story: 'Bashir bewacht den Stollen und meldet jeden Fremden sofort an Scheich Salim.' },
    { id: 'boxer_bilal', name: 'Wüstenboxer Bilal', role: 'Boxer im Oasenring', type: 'Boxer', faction: 'haeftlinge', hook: 'Im Ring zählt die Sonne nicht. Nur der nächste Schlag.', story: 'Bilal boxt im Schatten der Oase und träumt von einem Kampf gegen Bert aus der Stadt.' },
    { id: 'koch_khalil', name: 'Koch Khalil', role: 'Gewürzkoch der Kantine', type: 'Koch', faction: 'haeftlinge', gang: 'kuechenbrigade', hook: 'Zu viel Chili verzeiht niemand. Zu wenig auch nicht.', story: 'Khalil würzt das Kantinenessen und verkauft heimlich Gewürze, die auf keiner Liste stehen.' },
    { id: 'hacker_hakim', name: 'Hacker Hakim', role: 'Funktechniker & Hacker', type: 'Hacker', faction: 'haeftlinge', hook: 'Jedes Signal hat eine Lücke. Ich höre nur genau hin.', story: 'Hakim knackt die alten Funkgeräte der Wache und schneidet deren Nachrichten mit.' },
    { id: 'tagedieb_tarek', name: 'Taschendieb Tarek', role: 'Taschendieb', type: 'Taschendieb', faction: 'haeftlinge', hook: 'Man muss nicht schnell sein. Man muss nur unsichtbar sein.', story: 'Tarek klaut Kleinigkeiten aus Hosentaschen und verkauft sie im Stollen weiter.' },
    { id: 'sonder_samir', name: 'Sondereinsatz-Wache Samir', role: 'Sondereinsatz', type: 'Sondereinsatz-Wache', faction: 'wachen', guard: true, rank: 'Hauptwächter', pocketExtra: ['keycard'], hook: 'Wir kommen, wenn andere schon längst zu spät sind.', story: 'Samir trainiert den Zugriff auf Flüchtige und hat ein Auge auf die Fahrzeughalle.' },
    { id: 'funker_fred', name: 'Funker Fred', role: 'Funkzentrale', type: 'Funkzentrale', faction: 'wachen', guard: true, rank: 'Oberwärter', hook: 'Kanal drei ist mein Reich. Störungen mag ich nicht.', story: 'Fred sitzt an der Funkzentrale und koordiniert die Patrouillen in der Wüste.' },
    { id: 'fahrer_farid', name: 'Fahrer Farid', role: 'Fahrer der Festung', type: 'Fahrer', faction: 'wachen', guard: true, rank: 'Wärter', hook: 'Der Motor läuft. Wohin es geht, entscheidet der Dienstplan.', story: 'Farid fährt die Transporte zwischen Festung und Grenzposten und kennt jede Abkürzung im Sand.' },
    { id: 'sanitaeter_salma', name: 'Sanitäter Salma', role: 'Sanitäterin', type: 'Sanitäter', faction: 'wachen', guard: true, rank: 'Rekrut', hook: 'Ich verarzte alles. Auch Wunden, die niemand erklären will.', story: 'Salma ist die erste Hilfe in der Wüstenfestung und weiß, wer nachts heimlich durch die Gänge schleicht.' },
    { id: 'kameltreiber_kasimir', name: 'Kameltreiber Kasimir', role: 'Kameltreiber & Karawanenführer', type: 'Kameltreiber', faction: 'personal', hook: 'Mein Kamel kennt den Weg. Ich kenne die Leute, die ihn versperren.', story: 'Kasimir versorgt die Lasttiere der Festung und handelt mit Reisenden vor dem Tor.' },
    { id: 'oasenwirt_omar', name: 'Oasenwirt Omar', role: 'Wirt der Oase', type: 'Oasenwirt', faction: 'personal', hook: 'Tee beruhigt. Schweigen noch mehr.', story: 'Omar schenkt kühlen Minztee aus und weiß, unter welchem Stein die Schmuggler ihre Botschaften lassen.' },
  ],
  schnee: [
    { id: 'bergfuehrer_bertl', name: 'Bergführer Bertl', role: 'Bergführer & Lawinenkenner', type: 'Bergführer', faction: 'haeftlinge', hook: 'Der Berg tötet nicht. Die Kälte schon.', story: 'Bertl ist als Bergführer verurteilt und kennt jeden Gletscherpfad rund um die Festung.' },
    { id: 'schach_selma', name: 'Schach-Selma', role: 'Schachspielerin', type: 'Schachmeister', faction: 'haeftlinge', gang: 'kuechenbrigade', hook: 'Geduld ist ein Zug, den die meisten unterschätzen.', story: 'Selma spielt Schach gegen die Wände und hat in den letzten Jahren fast jedes Spiel der Anstalt gewonnen.' },
    { id: 'komiker_kalle', name: 'Gletscher-Kalle', role: 'Komiker & Imitator', type: 'Komiker', faction: 'haeftlinge', hook: 'Ich imitiere jede Wache. Nur die Pausen nicht, die kenne ich nicht.', story: 'Kalle imitiert das Personal und bringt selbst die härtesten Häftlinge im Schnee zum Lachen.' },
    { id: 'kuenstler_klara', name: 'Eis-Klara', role: 'Eisbildhauerin', type: 'Künstler', faction: 'haeftlinge', hook: 'Aus Schnee wird eine Skulptur. Aus einer Mauer ein Fluchtweg.', story: 'Klara formt aus Eis Figuren, in denen sie heimlich Werkzeuge versteckt.' },
    { id: 'einzelgaenger_egon', name: 'Einzelgänger Egon', role: 'Pelztierjäger', type: 'Einzelgänger', faction: 'haeftlinge', hook: 'Ich rede mit niemandem. Das macht die Sache einfacher.', story: 'Egon streift allein um die Eisfläche und beobachtet die Wächter vom Rand des Hofs.' },
    { id: 'bandenmitglied_birte', name: 'Hofwölfin Birte', role: 'Bandenmitglied der Hofwölfe', type: 'Bandenmitglied', faction: 'banden', gang: 'hofwoelfe', hook: 'Der Frost macht uns nur zäher.', story: 'Birte führt die Hofwölfe im Schnee an und hält den Kontakt zu General Frost.' },
    { id: 'alter_hase_anton', name: 'Schnee-Hase Anton', role: 'Alter Hase', type: 'Alter Hase', faction: 'haeftlinge', hook: 'Ich habe Schneestürme gesehen, die ganze Wachen verschluckt haben.', story: 'Anton hat drei Winter in der Bergfestung überlebt und kennt die geheime Sturmglocke.' },
    { id: 'hubschrauberpilot_hektor', name: 'Hubschrauberpilot Hektor', role: 'Pilot der Bergwacht', type: 'Hubschrauberpilot', faction: 'wachen', guard: true, rank: 'Oberwärter', hook: 'Aus der Luft ist jeder Fluchtwagen nur ein dunkler Punkt im Schnee.', story: 'Hektor startet den Helikopter bei Sturmwarnungen und beobachtet die Seilbahn von oben.' },
    { id: 'faul_fritz', name: 'Faule Wache Fritz', role: 'Wache auf dem Sofa', type: 'Faule Wache', faction: 'wachen', guard: true, rank: 'Rekrut', hook: 'Ich bin nicht faul. Ich bin im Energiesparmodus.', story: 'Fritz verbringt seine Wache am liebsten im warmen Kesselraum und kontrolliert nur ungern.' },
    { id: 'nacht_nando', name: 'Nachtwache Nando', role: 'Nachtwache', type: 'Nachtwache', faction: 'wachen', guard: true, rank: 'Wärter', hook: 'Bei Dunkelheit zählen die Ohren mehr als die Augen.', story: 'Nando hört nachts jedes Knarren der Baracke und hat einen leichten Schlaf.' },
    { id: 'hof_hilda', name: 'Hofwache Hella', role: 'Hofwache auf der Eisfläche', type: 'Hofwache', faction: 'wachen', guard: true, rank: 'Oberwärter', hook: 'Auf dem Eis rutscht keiner an mir vorbei.', story: 'Hella patrouilliert über die Eisfläche und hat schon manchen Fluchtversuch im Schnee gestoppt.' },
    { id: 'bergwaechter_baldur', name: 'Bergwächter Baldur', role: 'Bergwächter', type: 'Bergwächter', faction: 'wachen', guard: true, rank: 'Oberwärter', pocketExtra: ['keycard'], hook: 'Die Berge schlafen nie. Ich auch nicht.', story: 'Baldur bewacht den oberen Seilbahnsteig und kennt jeden Pfad durch die Felsen.' },
    { id: 'seilbahn_steffi', name: 'Seilbahn-Steffi', role: 'Seilbahnwärterin', type: 'Seilbahnwärterin', faction: 'personal', hook: 'Die Kabine fährt nur mit gültiger Marke. Und mit gültigem Lächeln.', story: 'Steffi wartet die Seilbahn und verkauft heimlich vergessene Marken an Reisende.' },
  ],
};

const MAP_DATA = {};
for (const mapId of ['stadt', 'hochsicherheit', 'insel', 'wueste', 'schnee']) MAP_DATA[mapId] = read(`data/maps/${mapId}.json`);

// Pools for generated dialogue
const PRISON_LINES = [
  'Im {place} sieht man mehr, als die Wachen glauben.',
  'Die {gang} vergisst nichts – weder Freunde noch Schulden.',
  'Wer hier Neu ist, lernt zuerst, wem er nicht in die Augen schaut.',
  'Der Hof ist ein Marktplatz. Jeder handelt mit irgendetwas.',
  'Wenn die Glocke läutet, verschwinden die ehrlichen Leute zuerst.',
  'Meine Zelle ist klein, aber meine Ohren reichen bis in die Kantine.',
  'Die Küche weiß immer, wer heute Ärger machen will.',
  'Ein guter Fluchtplan beginnt mit einer langweiligen Schicht.',
  'Die Wachen wechseln, aber ihre Gewohnheiten bleiben.',
  'Zwischen zwei Atemzügen liegt oft die beste Gelegenheit.',
  'Man muss nicht der Stärkste sein. Man muss der Geduldigste sein.',
  'Im Waschraum hört man jedes Geheimnis durch die Rohre.',
  'Die Nacht ist lang, aber die Müdigkeit macht jeden unvorsichtig.',
  'Jeder hier hat eine Geschichte, die er lieber nicht erzählt.',
  'Die Mauern haben Ohren. Die Insassen haben mehr.',
  'Wer teilt, bekommt mehr zurück – meistens.',
  'Ein gefundener Schlüssel ist weniger wert als ein vergessener.',
  'Die Aufseher zählen Türen, aber selten die Menschen.',
  'Ich habe gelernt, im richtigen Moment zu schweigen.',
  'Der Sand beziehungsweise Schnee beziehungsweise Regen verwischt alle Spuren.',
  'Fragen sind billig. Antworten kosten Kekse.',
  'Die Bibliothek ist der ruhigste Ort für gefährliche Gedanken.',
  'Ein Gefallen ist eine Währung, die niemand wechseln kann.',
  'Ich kenne einen Gang, den auf keiner Karte steht.',
  'Hab Geduld. Die Wache mit den meisten Regeln hat die wenigsten Freunde.',
  'Heute ist ein guter Tag, um etwas Verbotenes zu finden.',
];
const GUARD_LINES = [
  'Meine Runde beginnt am {place} und endet erst, wenn alles stimmt.',
  'Ich sehe nicht viel, aber ich sehe alles, was du tust.',
  'Die Kameras übernehmen die erste Schicht, ich die zweite.',
  'Rang {rank} bedeutet Verantwortung. Und mehr Schlüssel.',
  'Wenn du etwas Verbotenes trägst, bleib wenigstens aus meiner Sicht.',
  'Der Funkkanal ist offen. Jede Meldung zählt.',
  'In der Kantine gelten andere Regeln als auf dem Hof.',
  'Ich kenne die Dienstpläne aller Kollegen auswendig.',
  'Ein Verdacht beginnt mit einem falschen Schritt.',
  'Wer rennt, hat meistens etwas zu verbergen.',
  'Die Kontrollen sind kein Spiel. Für mich schon ein bisschen.',
  'Heute passe ich besonders auf den Waschraum auf.',
  'Ein „?“ ist eine Warnung. Ein „!“ ist zu spät.',
  'Die Anstaltsleitung liest jeden Bericht, den ich schreibe.',
  'Manche Kollegen lassen sich bestechen. Ich nicht.',
  'Im Winter werden die Wege kürzer, die Nächte länger.',
  'Wenn der Alarm geht, zählt jede Sekunde.',
  'Ein guter Wächter kennt die Namen seiner Häftlinge.',
  'Der Hof ist groß, aber nicht groß genug für Geheimnisse.',
  'Ich mag es, wenn alles an seinem Platz bleibt.',
  'Du kannst mir ruhig begegnen. Solange du sauber bleibst.',
  'Die Wache am Tor sieht jeden, der zu lange wartet.',
  'Meine Augen sind besser als mein Ruf.',
  'Ein Verweis ist einfacher als eine Verlegung.',
  'Ich schreibe alles auf. Auch das, was du nicht sagst.',
  'Der Dienstplan bringt dich näher an die Freiheit als jede Karte.',
];
const STAFF_LINES = [
  'Im {place} arbeiten ist ruhiger, als du denkst – meistens.',
  'Die Leitung sieht nur die Berichte, ich sehe die Menschen.',
  'Ich habe hier schon viele Geheimnisse gesehen und keines behalten.',
  'Ein freundliches Wort öffnet manche Tür schneller als ein Schlüssel.',
  'Die Kantine ist das Herz der Anstalt. Und ihr größtes Loch.',
  'Medikamente zählen, Betten zählen, aber niemand zählt die Fragen.',
  'Zwischen meinen Aufgaben bleibt immer Zeit für ein Gespräch.',
  'Die Wachen sind nicht alle gleich. Man muss nur genau hinschauen.',
  'Ein sauberer Raum beruhigt die Nerven und die Aufseher.',
  'Ich weiß, wer hier heimlich Briefe schreibt.',
  'Manchmal ist ein Hinweis wertvoller als ein Werkzeug.',
  'Die Zeitungen kommen jeden Morgen – manches steht zwischen den Zeilen.',
  'Ich habe gelernt, wegzuschauen, wenn es nötig ist.',
  'Jeder Häftling hat eine Lieblingsbeschäftigung. Rate mal, welche.',
  'Die Vorratskammer ist nicht so sicher wie ihr Ruf.',
  'Wenn du etwas suchst, fang bei den alltäglichen Dingen an.',
  'Die Uhr in der Kantine geht absichtlich falsch.',
  'Ich helfe gern. Aber nicht umsonst.',
  'Die Anstaltsleitung hat Ohren an jedem Flur.',
  'Ein Geheimnis bleibt nur so lange geheim, wie niemand es aufschreibt.',
  'Heute ist viel zu tun. Frag schnell oder hilf mit.',
  'Das Licht im Flur flackert immer vor der Zellenkontrolle.',
  'Wer den Schlüsselbund kennt, kennt den halben Dienstplan.',
  'Hinter manchen Türen liegt kein Vorrat, sondern Papierkram.',
  'Wenn du etwas verloren hast, frage zuerst die Leute, die aufräumen.',
  'Ein guter Tipp ist oft nur eine Beobachtung, die man teilt.',
];
const SPECIAL_LINES = {
  'Zeitungsjunge': ['Die Schlagzeile von morgen schreibe ich heute schon.', 'Der Direktor mag keine Fragen zu seinen Lieferungen.', 'Ich werfe die Zeitung über den Zaun, nicht in den Dreck.'],
  'Bibliothekarin': ['Bücher mit Eselsohren verraten ihre Leser.', 'Im Regal mit den Reiseführern fehlt ein Band.', 'Man kann viel in Fußnoten verstecken.'],
  'Leuchtturmwärter': ['Das Licht dreht sich seit hundert Jahren.', 'Bei Sturm schaue ich nie direkt in den Strahl.', 'Der Nebel bringt manchmal Dinge zurück, die niemand erwartet.'],
  'Strandwirtin': ['Frische Kokosnüsse, kalte Getränke, heiße Gerüchte.', 'Die Brandung übertönt jedes Gespräch.', 'Die Wache trinkt hier lieber als am Steg.'],
  'Kameltreiber': ['Mein Kamel spuckt nur, wenn jemand lügt.', 'Die Dünen wandern schneller als jede Patrouille.', 'Wasser ist hier teurer als Gold.'],
  'Oasenwirt': ['Der Tee ist heiß, das Wasser kalt, die Gäste durstig.', 'Unter dem dritten Stein liegt immer eine Nachricht.', 'Die Oase gehört niemandem. Auch nicht dem Scheich.'],
  'Bergwächter': ['Jeder Schritt auf dem Grat hallt bis zum Turm.', 'Der Schnee bewahrt Spuren länger als der Sand.', 'Auf der Seilbahn zählt jede Sekunde.'],
  'Seilbahnwärterin': ['Die Kabine quietscht an der dritten Stütze. Immer.', 'Eine gültige Marke ist besser als ein gutes Wort.', 'Bei Sturm fährt die Bahn nur, wenn ich es sage.'],
};
const PRISON_NAMES_MAP = {
  stadt: ['Stadtgefängnis Graustein', 'grauen Zellenblock', 'Hofmauer'],
  hochsicherheit: ['Zitadelle Eisenklamm', 'Zellenblock A', 'Sicherheitszentrale'],
  insel: ['Insel Totenklippe', 'Baracke', 'Klippenpfad'],
  wueste: ['Festung Sandsturm', 'Stollen', 'Oasenmauer'],
  schnee: ['Bergfestung Weißes Schweigen', 'Baracke', 'Eisfläche'],
};
const RECIPES_FOR = ['r01', 'r02', 'r08', 'r12', 'r16', 'r20', 'r23', 'r26', 'r42', 'r52', 'r69', 'r70', 'r71', 'r74', 'r81'];
const MAP_ROOM_PLACES = {
  stadt: ['Zellenblock', 'Krankenzimmer', 'Kantine', 'Waschraum', 'Werkstatt', 'Hof'],
  hochsicherheit: ['Zellenblock A', 'Kantine', 'Krankenstation', 'Sicherheitszentrale', 'Direktion', 'Werkstatt', 'Hof'],
  insel: ['Baracke', 'Strandkantine', 'Sanitätshütte', 'Waschraum', 'Bootswerft', 'Hof & Strand', 'Bootssteg', 'Klippenpfad'],
  wueste: ['Zellenblock', 'Krankenstation', 'Kantine', 'Fahrzeughalle', 'Stollen', 'Oase & Hof'],
  schnee: ['Baracke', 'Kantine', 'Sanitätsstube', 'Seilbahnstation', 'Werkstatt', 'Hof & Eisfläche'],
};
const BARTERS = {
  kuechen_kurt: [
    { give: 'choco', count: 2, get: 'cheese', text: 'Schokoriegel gegen Käse – ein fairer Handel unter Freunden der Küche.' },
    { give: 'cigs', count: 2, get: 'coffee', text: 'Zigaretten gegen echten Mokka. Die Küche braucht Vorrat.' },
    { give: 'paper', count: 2, get: 'kitchen_apron', text: 'Papier gegen eine Schürze. Frag nicht, wofür ich das Papier brauche.' },
  ],
  nadel: [
    { give: 'choco', count: 2, get: 'lockpick', text: 'Süßes gegen Stahl. Der Preis für illegale Ware ist hoch, Freund.' },
    { give: 'coffee', count: 1, get: 'shiv', text: 'Ein Schluck Wachheit für einen scharfen Begleiter.' },
    { give: 'cigs', count: 2, get: 'idcard', text: 'Ein Ausweis kostet mehr als Kippen – aber du bist Stammkunde.' },
  ],
  falscher_felix: [
    { give: 'battery', count: 1, get: 'keycard', text: 'Eine Batterie für einen Schlüssel, der Türen öffnet. Gute Wahl.' },
    { give: 'cigs', count: 2, get: 'uniform', text: 'Zwei Schachteln für eine Uniform. Der Stoff ist fast echt.' },
    { give: 'choco', count: 3, get: 'key_imprint', text: 'Drei Riegel für einen Abdruck. Diskretion inklusive.' },
  ],
  insel_fischer_fiete: [
    { give: 'water', count: 2, get: 'fishing_rod', text: 'Wasser gegen Angel. Die See gibt nichts umsonst.' },
    { give: 'choco', count: 2, get: 'rope', text: 'Ein Seil aus Laken rettet mehr als jede Angel.' },
    { give: 'bread', count: 2, get: 'ship_ticket' /* replaced below */, text: 'Platzhalter' },
  ],
  wuesten_schmuggler_wadi: [
    { give: 'battery', count: 1, get: 'jammer', text: 'Ein Störsender gegen eine Batterie. Ein teurer Spaß, aber der Preis stimmt.' },
    { give: 'cigs', count: 2, get: 'lockpick', text: 'Kippen gegen Dietrich. Die Wüste liefert schnell.' },
    { give: 'choco', count: 2, get: 'chemically_safe' /* replaced */, text: 'Platzhalter' },
  ],
  seilbahn_steffi: [
    { give: 'choco', count: 1, get: 'cable_token', text: 'Ein Riegel für eine Seilbahn-Marke. Gültig für einen Weg.' },
    { give: 'coffee', count: 2, get: 'cable_key', text: 'Zwei Kaffees für einen nachgemachten Schlüssel. Nicht weitersagen.' },
  ],
};
// clean placeholder barters to valid items
BARTERS.insel_fischer_fiete[2] = { give: 'bread', count: 2, get: 'fishing_rod', text: 'Brot gegen eine Angel – die Fische haben Hunger.' };
BARTERS.wuesten_schmuggler_wadi[2] = { give: 'choco', count: 2, get: 'pruno', text: 'Schokolade gegen Selbstgebranntes. Vorsicht, das Zeug brennt.' };

const HAIR_COLORS = ['#2b2017', '#5a3a20', '#8a5a2b', '#3b3b45', '#b08a5a', '#1f1a24', '#6b2f2f', '#9a9a9a'];
const TOP_COLORS = ['#5a3b2e', '#3c4f66', '#4f5b45', '#6b4c3b', '#43526e', '#5c4a63'];

function buildSchedule(mapId, type, faction) {
  const map = MAP_DATA[mapId];
  const rooms = map.rooms.map((r) => r.name);
  const placeFor = (kind) => {
    if (type === 'Insel-Fischer' || type === 'Leuchtturmwärter' || type === 'Strandwirtin' || type === 'Bootsmann') return rooms.find((n) => /Strand|Steg|Klippe|Kantine/.test(n)) || rooms[0];
    if (type === 'Bergführer' || type === 'Bergwächter' || type === 'Seilbahnwärterin' || type === 'Hubschrauberpilot') return rooms.find((n) => /Seilbahn|Eisfläche|Hof/.test(n)) || rooms[0];
    if (type === 'Kameltreiber' || type === 'Oasenwirt' || type === 'Wüstenschmuggler') return rooms.find((n) => /Oase|Stollen/.test(n)) || rooms[0];
    if (kind === 'meal') return rooms.find((n) => /Kantine/.test(n)) || rooms[0];
    if (kind === 'work') return faction === 'personal' ? (rooms.find((n) => /Kranken|Werkstatt|Bibliothek|Kantine/.test(n)) || rooms[0]) : (rooms.find((n) => /Werkstatt|Wasch|Stollen|Bootswerft/.test(n)) || rooms[0]);
    if (kind === 'yard') return rooms.find((n) => /Hof|Oase|Strand|Eisfläche/.test(n)) || rooms[0];
    if (kind === 'shower') return rooms.find((n) => /Wasch|Sanität|Dusche/.test(n)) || rooms[0];
    if (kind === 'rollcall') return rooms.find((n) => /Hof|Oase|Strand|Eisfläche/.test(n)) || rooms[0];
    return rooms[0];
  };
  const typeMap = { wake: 'wake', meal: 'meal', rollcall: 'rollcall', work: 'work', yard: 'yard', free: 'free', shower: 'shower', search: 'search', night: 'night' };
  const activities = { wake: 'Wecken & Waschen', meal: 'Mahlzeit', rollcall: 'Appell', work: 'Arbeit', yard: 'Hofgang', free: 'Freizeit', shower: 'Duschen', search: 'Zellenkontrolle', night: 'Nachtruhe' };
  const out = [];
  for (const w of map.schedule) {
    const kind = typeMap[w.type] || w.type;
    if (out.some((o) => o.from === fmt(w.start) && o.to === fmt(w.end) && o.activity === (activities[kind] || w.label))) continue;
    const act = activities[kind] ? `${activities[kind]} · ${type === 'Wache' || faction === 'wachen' ? 'Wachdienst' : type}` : w.label;
    out.push({ from: fmt(w.start), to: fmt(w.end), activity: act, place: placeFor(w.type) });
  }
  while (out.length < 8) {
    const w = map.schedule[out.length % map.schedule.length];
    out.push({ from: fmt(w.start), to: fmt(w.end), activity: w.label, place: placeFor(w.type) });
  }
  return out;
}
function fmt(mins) { const m = ((mins % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }

function fillLines(templates, vars, count) {
  const out = [];
  let i = 0;
  while (out.length < count) {
    const tpl = templates[i % templates.length].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? `die ${vars.place || 'Anstalt'}`);
    const line = i >= templates.length ? `${tpl} (${vars.first} sagt es mit Nachdruck.)` : tpl;
    if (!out.includes(line)) out.push(line);
    i++;
    if (i > 200) break;
  }
  return out;
}

const newIds = new Set(Object.values(NEW_SPECS).flat().map((s) => s.id));
npcsDoc.npcs = npcsDoc.npcs.filter((n) => !newIds.has(n.id));
const allNewSpecs = [];
for (const mapId of ['stadt', 'hochsicherheit', 'insel', 'wueste', 'schnee']) {
  for (const sp of NEW_SPECS[mapId]) allNewSpecs.push({ ...sp, map: mapId });
}
// helper: list all map ids available after building new npcs for relations
for (let idx = 0; idx < allNewSpecs.length; idx++) {
  const sp = allNewSpecs[idx];
  const mapNpcsOld = npcsDoc.npcs.filter((n) => n.map === sp.map);
  const mapNpcIds = [...mapNpcsOld.map((n) => n.id), ...allNewSpecs.filter((x) => x.map === sp.map).map((x) => x.id)].filter((id) => id !== sp.id);
  const first = sp.name.split(' ')[0];
  const isGuard = sp.faction === 'wachen';
  const isPrisoner = sp.faction === 'haeftlinge' || sp.faction === 'banden';
  const mapInfo = PRISON_NAMES_MAP[sp.map];
  const places = MAP_ROOM_PLACES[sp.map];
  const gangName = sp.gang ? (npcsDoc.gangs.find((g) => g.id === sp.gang)?.name || 'die Bande') : (isPrisoner ? 'die Häftlinge' : 'die Anstaltsleitung');
  const templates = sp.type in SPECIAL_LINES ? SPECIAL_LINES[sp.type] : isGuard ? GUARD_LINES : isPrisoner ? PRISON_LINES : STAFF_LINES;
  const vars = { first, role: sp.role, place: places[(idx + 2) % places.length], gang: gangName, rank: sp.rank || 'Wärter', map: mapInfo[0], type: sp.type };
  const lines = [sp.hook, ...fillLines(templates, vars, 19)];
  const uniqueLines = [...new Set(lines)].slice(0, 20);
  while (uniqueLines.length < 20) {
    const extra = `${places[uniqueLines.length % places.length]}: ${sp.story.split('.')[0]} (${uniqueLines.length + 1})`;
    if (!uniqueLines.includes(extra)) uniqueLines.push(extra);
  }
  const smalltalk = [
    `${first} nippt an etwas Wärmendem und mustert dich. „${sp.hook}“`,
    `„Im ${vars.place} ist heute mehr los als sonst“, sagt ${first}.`,
    `„Die ${gangName} hat immer einen Plan“, brummt ${first}.`,
    `„Frag lieber zweimal, bevor du hier etwas anfasst“, rät ${first}.`,
  ];
  const scheduleTalk = [
    `${first} hält sich meist im ${vars.place} auf.`,
    `Laut ${first} ist der Hofgang die beste Zeit für Absprachen.`,
    `„Beim Appell musst du pünktlich sein – ${first} kontrolliert selbst.“`,
  ];
  const relTalk = [`${first} verlässt sich auf ${mapNpcsOld[0]?.name || 'die alten Hasen'}.`, `„Mit ${mapNpcsOld[1]?.name || 'den Wachen'} ist nicht immer gut Kirschen essen“, meint ${first}.`, `„${mapNpcsOld[2]?.name || 'Der Direktor'} hat hier ein waches Auge“, sagt ${first}.`];
  const rumorTalk = [`Man munkelt, im ${places[(idx + 3) % places.length]} sei etwas versteckt.`, `„Angeblich plant jemand einen Ausbruch über den Waschraum“, flüstert ${first}.`, `„Der Direktor soll Dreck am Stecken haben“, behauptet ${first}.`];
  const needItems = ['choco', 'paper', 'cigs', 'water', 'bread', 'coffee', 'battery', 'cloth', 'sand', 'soap'];
  const rewardItems = ['bandage', 'choco', 'cookie', 'coffee', 'paper', 'tape', 'battery', 'cigs', 'cheese'];
  const questNeed = needItems[(idx * 3 + 1) % needItems.length];
  const questRewardItem = rewardItems[(idx * 5 + 2) % rewardItems.length];
  const pocketItems = ['choco', 'paper', 'cigs', 'water', 'battery', 'cloth'].slice(idx % 3, (idx % 3) + 3);
  if (sp.pocketExtra) pocketItems.push(...sp.pocketExtra);
  const traderBarters = BARTERS[sp.id];
  const npc = {
    id: sp.id, name: sp.name, role: sp.role, type: sp.type, faction: sp.faction, map: sp.map,
    gang: sp.gang || undefined,
    rank: sp.rank || undefined,
    mood: isGuard ? (['Strenge Wache', 'Sondereinsatz-Wache', 'Hofwache', 'Fasche Wache'].includes(sp.type) ? 'angry' : idx % 3 === 0 ? 'neutral' : 'happy') : ['Spitzel', 'Taschendieb', 'Fälscher', 'Wüstenschmuggler'].includes(sp.type) ? 'sly' : idx % 4 === 0 ? 'sad' : 'neutral',
    story: sp.story,
    char: `${sp.role}. ${sp.story}`,
    look: {
      skin: idx % 5,
      hair: HAIR_COLORS[idx % HAIR_COLORS.length],
      top: TOP_COLORS[idx % TOP_COLORS.length],
      topLight: '#7a8fa8', topDark: '#2a3444', bottom: '#2f2b33',
      hat: isGuard ? 'guard' : undefined,
      tattoos: [TATTOOS[(idx + 2) % TATTOOS.length], ...(idx % 3 === 0 ? [TATTOOS[(idx + 5) % TATTOOS.length]] : [])],
      scars: [SCARS[(idx * 2 + 1) % SCARS.length]],
    },
    greeting: `${sp.hook}`,
    schedule: buildSchedule(sp.map, sp.type, sp.faction),
    relations: [
      { npc: mapNpcIds[idx % mapNpcIds.length], text: `„${first} verlässt sich auf ${mapNpcIds[idx % mapNpcIds.length]}“, heißt es.`, kind: 'freund' },
      { npc: mapNpcIds[(idx + 3) % mapNpcIds.length], text: `Zwischen ${first} und ${mapNpcIds[(idx + 3) % mapNpcIds.length]} knirscht es gewaltig.`, kind: 'feind' },
      { npc: mapNpcIds[(idx + 5) % mapNpcIds.length], text: `${first} schuldet ${mapNpcIds[(idx + 5) % mapNpcIds.length]} noch einen Gefallen.`, kind: 'schuld' },
    ],
    lines: uniqueLines,
    barks: [
      sp.hook,
      `„${places[idx % places.length]} ist heute kein sicherer Ort.“`,
      `„${first} hat Augen überall.“`,
      `„Frag ${mapNpcIds[0]} nach dem Weg.“`,
      `„${gangName} schläft nie.“`,
      `„Halt dich aus dem ${places[(idx + 4) % places.length]} fern.“`,
    ],
    topics: { smalltalk, schedule: scheduleTalk, relations: relTalk, rumor: rumorTalk },
    bribeCost: sp.bribeCost,
    trader: !!sp.trader,
    barters: traderBarters,
    pocket: { money: [8 + (idx % 5) * 7, 24 + (idx % 6) * 9], items: [...new Set(pocketItems)] },
    quest: {
      id: `legacy_${sp.id}`,
      title: `${sp.type}: ${first}s kleine Bitte`,
      desc: `${first} braucht ${questNeed === 'cigs' ? 'frische Kippen' : `etwas ${questNeed === 'choco' ? 'Schokolade' : questNeed === 'paper' ? 'Papier' : questNeed === 'water' ? 'Wasser' : questNeed === 'bread' ? 'Brot' : questNeed === 'coffee' ? 'Kaffee' : questNeed === 'battery' ? 'eine Batterie' : questNeed === 'cloth' ? 'Stoff' : questNeed === 'sand' ? 'Sand' : 'Seife'}`}.`,
      offer: `„Bring mir ${questNeed === 'cigs' ? '3 Kippen' : `etwas, das ich brauche`}, dann zeige ich mich erkenntlich.“`,
      progress: `„Hast du es besorgt? Ich warte schon.“`,
      done: `„Perfekt. Hier ist deine Belohnung.“`,
      need: { item: questNeed, count: 2 + (idx % 3) },
      reward: { money: 35 + (idx % 5) * 15, rep: { faction: sp.gang || sp.faction, value: 4 + (idx % 3) }, item: questRewardItem },
    },
  };
  if (sp.guard) { npc.guard = true; npc.faction = 'wachen'; }
  if (npc.trader && !npc.barters) npc.barters = [];
  // remove undefined keys
  for (const k of Object.keys(npc)) if (npc[k] === undefined) delete npc[k];
  npcsDoc.npcs.push(npc);
}

// Place new NPCs on each map and convert floor types in wet rooms to Fliesen (F).
const SOLID_TILES = new Set(['.', 'b', 'x', 'f', 'B', 'k', 'C', 'W']);
const SOLID_PROPS = new Set(['bed', 'desk', 'locker', 'work', 'shop', 'table', 'weights', 'treadmill', 'bookshelf', 'medbay', 'sink', 'shower', 'crate', 'barrel']);
for (const mapId of ['stadt', 'hochsicherheit', 'insel', 'wueste', 'schnee']) {
  const m = MAP_DATA[mapId];
  m.tileLegend = { ...m.tileLegend, F: 'fliesen' };
  for (const room of m.rooms) {
    if (['kranken', 'wasch', 'kantine'].includes(room.id)) {
      for (let y = room.y; y < room.y + room.h; y++) {
        const row = m.tiles[y].split('');
        for (let x = room.x; x < room.x + room.w; x++) {
          if (row[x] === 'c') row[x] = 'F';
        }
        m.tiles[y] = row.join('');
      }
    }
  }
  const W = m.w, H = m.h;
  const blocked = (x, y) => {
    const ch = x < 0 || y < 0 || x >= W || y >= H ? '.' : m.tiles[y][x];
    if (SOLID_TILES.has(ch)) return true;
    const p = m.props.find((q) => q.x === x && q.y === y);
    return !!p && SOLID_PROPS.has(p.kind);
  };
  const reach = new Set(); const q = [[m.spawn.x, m.spawn.y]]; reach.add(`${m.spawn.x},${m.spawn.y}`);
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || reach.has(k) || blocked(nx, ny)) continue;
      reach.add(k); q.push([nx, ny]);
    }
  }
  const taken = new Set();
  for (const p of m.props) taken.add(`${p.x},${p.y}`);
  for (const o of m.routeObjs) taken.add(`${o.x},${o.y}`);
  for (const e of m.npcs) taken.add(`${e.x},${e.y}`);
  for (const g of m.guards) for (const w of g.route) taken.add(`${w.x},${w.y}`);
  taken.add(`${m.appell.x},${m.appell.y}`);
  taken.add(`${m.spawn.x},${m.spawn.y}`);
  // prefer rooms for natural placement
  const roomTiles = [];
  for (const room of m.rooms) for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) if (reach.has(`${x},${y}`) && !taken.has(`${x},${y}`) && !blocked(x, y)) roomTiles.push({ x, y });
  // dedupe and sort for spread
  const seen = new Set();
  const candidates = roomTiles.filter((p) => { const k = `${p.x},${p.y}`; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => a.y - b.y || a.x - b.x);
  const specs = NEW_SPECS[mapId];
  for (let i = 0; i < specs.length; i++) {
    const stride = Math.max(1, Math.floor(candidates.length / (specs.length + 1)));
    let idx = Math.min(candidates.length - 1, (i + 1) * stride + i * 3);
    while (idx < candidates.length && taken.has(`${candidates[idx].x},${candidates[idx].y}`)) idx++;
    if (idx >= candidates.length) idx = candidates.findIndex((p) => !taken.has(`${p.x},${p.y}`));
    const pos = candidates[idx];
    if (!pos) throw new Error(`No placement tile for ${specs[i].id} on ${mapId}`);
    taken.add(`${pos.x},${pos.y}`);
    const entry = { npc: specs[i].id, x: pos.x, y: pos.y };
    if (specs[i].guard) entry.guard = true;
    m.npcs.push(entry);
  }
  write(`data/maps/${mapId}.json`, m);
}
write('data/npcs.json', npcsDoc);
console.log(`items: ${itemsDoc.items.length}, npcs: ${npcsDoc.npcs.length}, maps updated.`);
