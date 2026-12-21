# PIXEL ESCAPE

**Fünf Gefängnisse. Acht Wege hinaus.** Ein vollständiges 2D-Pixel-Art-Gefängnisausbruchsspiel im Browser – Top-Down, Gefängnisalltag, Crafting, Fluchtplanung und endloses Weiterspielen.

- 5 spielbare Gefängnisse mit eigener Farbpalette, eigener Chiptune-Musik, Wetter und Tagesplan
- **40 Fluchtwege** (8 pro Gefängnis), jeder mit einer Mehrschritt-Quest
- **142 Gegenstände** mit Legal-/Geduldet-/Illegal-Status, Strafen und Verstecken, **103 Crafting-Rezepte** in 7 Kategorien (je mindestens 10)
- **100 benannte NPCs** (20 pro Gefängnis, 58 Rollentypen) mit Tagesplan, Aussehen (Haare, Tattoos, Narben), Mini-Geschichte und je 20 Dialogzeilen; 3 Banden, 5 Wachenränge, Beziehungen, Gerüchte und Zufallsereignisse
- **155 Aufträge** (Hauptquests, Nebenquests, Banden-, Wachen- und Tagesaufträge, versteckte Aufträge, Ketten mit Entscheidungen) und **74 Achievements** mit Pop-ups, Fortschritt und Prozentanzeige
- **268 eigene Pixel-Icons**, 9-Slice-Panels, 3–4 Texturvarianten pro Oberfläche, Dithering, Ambient Occlusion, weiche Schatten und Lichtkegel
- Einstellungen: UI-Skalierung, Schriftgröße, Farbenblind-Modus und frei belegbare Tasten
- **iPhone- & iPad-App (IPA)**: native Swift-Hülle mit WKWebView, Offline-Konto auf dem Gerät, Touch-Steuerung (Joystick + Aktionsbuttons), Safe-Area-Layout und Bottom-Sheet-Menüs; IPA-Build über GitHub Actions
- Konto nur mit **Benutzername + Passwort** (kein E-Mail, kein Social-Login, keine Verifizierung), Spielstand automatisch am Konto gespeichert
- Endlosmodus: Nach jeder Flucht wachst du am nächsten Morgen wieder in deiner Zelle auf und probierst den nächsten Weg – oder lässt dich in ein anderes Gefängnis verlegen
- Sitzung bleibt **ein Jahr** gültig und wird bei jedem Besuch verlängert; Spielstände laufen nie ab
- Komplett auf Deutsch, alle Grafiken prozedural im Code erzeugt (keine Original-Assets)

---

## Installation & Start

Voraussetzungen: **Node.js 22.5 oder neuer** (getestet mit Node 24) und npm.

```bash
npm install
npm start
```

`npm start` baut den Client automatisch (`vite build` → `dist/`) und startet danach den Express-Server auf **http://localhost:3000**.

- Anderer Port: `PORT=8080 npm start`
- Andere SQLite-Datei: `PE_DB=/pfad/zu/datei.db npm start` (Standard: `server/pixel-escape.db`)
- Nur bauen: `npm run build`
- Inhalte prüfen: `npm run validate` (prüft Items inkl. Status/Strafe/Versteckbarkeit, Rezepte, NPCs, Quests, Achievements, Icons, Maps, Routen, Erreichbarkeit, Paletten)
- Typecheck: `npm run typecheck`
- Worker-Bundle für Cloudflare bauen: `npm run build:worker` (→ `worker-dist/worker.js`)

### Entwicklung mit Hot Reload

```bash
npm run dev:server   # API-Server auf Port 3000 (bzw. API_PORT)
npm run dev          # Vite-Dev-Server auf Port 5173, proxyt /api an den API-Server
```

---

## Steuerung

| Taste | Aktion |
| --- | --- |
| `W` `A` `S` `D` / Pfeiltasten | Bewegen |
| `Shift` halten | Rennen (verbraucht Ausdauer) |
| `E` | Benutzen, reden, durchsuchen, Route ausführen |
| `Leertaste` | Angreifen (Nahkampf; beste Waffe im Inventar zählt automatisch) |
| `I` | Menü: Inventar, Charakter, Quest-Log, Achievements |
| `C` | Werkstatt & Crafting (103 Rezepte, Suche, Filter) |
| `M` | Vollbildkarte & Ausbruchsplan (Zoom, Marker, Route zeichnen, Radierer) |
| `Q` | Quest-Log |
| `K` | Achievements |
| `H` | Verstecke in der Zelle |
| `F1` | Einstellungen (UI-Skalierung, Schriftgröße, Farbenblind-Modus, Tastenbelegung) |
| `ESC` | Pause bzw. oberstes Fenster schließen |

Die Tasten für Benutzen, Angreifen, Rennen, Inventar, Crafting, Karte, Quests, Achievements, Verstecken und Einstellungen lassen sich in den Einstellungen frei belegen; Bewegen bleibt auf WASD/Pfeiltasten.

Auf **iPhone und iPad** (und in touchfähigen Browsern) erscheint automatisch eine Touch-Steuerung: linker Joystick zum Bewegen, rechts **Rennen** (an/aus), **Angriff** und **E** (Benutzen/Reden). Die Hotbar-Slots und HUD-Buttons sind antippbar; Menüs öffnen sich auf Telefonen als Bottom-Sheets.

Die Minimap oben rechts ist anklickbar und öffnet ebenfalls die Karte. Räume erscheinen auf Minimap und Karte erst, wenn du sie betreten hast.

---

## Spielprinzip

### Tagesplan & Uhr

Jede Karte hat einen eigenen Tagesplan: **Wecken, Frühstück, Morgenappell, Arbeitszeit, Mittagessen, Hofgang, Freizeit, Duschen, Zellenkontrolle, Abendessen, Freizeit, Nachtruhe**. Die Uhr läuft oben links mit (1 reale Sekunde = 4 Spielminuten).

- **Arbeit** (Werkstatt, Wäscherei, Tischlerei, Küche …) bringt Geld – bis zu 3 Schichten pro Tag.
- **Essen** gibt es nur während der Mahlzeiten an der Essensausgabe.
- **Appell**: Steh während der Appellzeit am Appellplatz, sonst gibt es Heat.
- **Zellenkontrolle**: Schmuggelware im Inventar wird beschlagnahmt. Im **Versteck deines Schreibtisches** ist sie sicher.
- **Nachtruhe**: Nachts solltest du in deiner Zelle sein – oder den Wachen geschickt ausweichen.

### Fluchtwege (8 pro Gefängnis)

| Gefängnis | Fluchtwege |
| --- | --- |
| **Stadtgefängnis Graustein** | Tunnel unter dem Waschraum · Zaun durchschneiden · Gitter der Krankenstation durchsägen · Lüftungsschacht der Kantine · Als Wärter zum Haupttor · Bestechung & Müllwagen · Im Wäschewagen verstecken · Feueralarm als Ablenkung |
| **Zitadelle Eisenklamm** (Hochsicherheit) | 8 eigene Wege – Laser, Kameras, Sicherheitszentrale, viele Wachen |
| **Insel Totenklippe** | 8 eigene Wege – Wasser, Boote, Klippen, Leuchtturm, Schiff |
| **Festung Sandsturm** (Wüste) | 8 eigene Wege – Sandstürme, Tunnel, Fahrzeuge, Grenzposten |
| **Bergfestung Weißes Schweigen** (Schnee) | 8 eigene Wege – Kälte, Seilbahn, Lawinen, Schneemobil |

Jeder Weg ist eine kleine Quest: Öffne mit `M` den **Ausbruchsplan**, wähle eine Route und folge den Schritten im HUD links unten. Voraussetzungen (Gegenstände, Geld) werden beim Abschluss verbraucht; Werkzeuge haben begrenzte Einsätze. Manche Wege brauchen eine Ablenkung mit Zeitfenster (Feueralarm, Lawine, Sandsturm, Sturmglocke) – läuft sie ab, muss sie neu ausgelöst werden. Nach einer Flucht kannst du **endlos weiterspielen** und den nächsten Weg ausprobieren.

### Werte, Inventar, Crafting

- **Werte**: Stärke, Tempo, Intelligenz, Gesundheit, Ausdauer – trainierbar an Hantelbank, Laufband, Büchern, in der Krankenstation sowie nebenbei durch Arbeit, Kämpfe und Diebstähle.
- **Inventar**: 12 Slots; kaufen am Kiosk, tauschen und handeln mit NPCs, bestehlen (riskant!), Gegenstände benutzen oder wegwerfen.
- **Crafting**: 103 Rezepte in sieben Kategorien mit je mindestens 10 Rezepten: **Werkzeuge** (12), **Fluchtmittel** (31), **Waffen** (10), **Verkleidung** (10), **Medizin & Essen** (14), **Dekoration** (15), **Elektronik** (11). Darunter Klassiker wie Socke mit Seife, Zahnbürstenmesser, Schlagstock, Perücke, Störsender, Kamera-Blocker, Brecheisen, Dummy-Puppe, Schlüsselabdruck und Fake-Ausweis. Das Crafting-Menü zeigt die Kategorien als Filter.
- **Suchen**: Betten, Schreibtische, Spinde, Kisten und Fässer kannst du einmal pro Tag durchsuchen – mit Glück findest du Materialien, Essen oder Schmuggelware.
- **Versteck & Zelle**: Am eigenen Schreibtisch lagerst du bis zu 12 Gegenstände im Versteck und richtest Poster, Fahne, Teppich, Pflanze und Schreibtisch-Deko ein.

### Paletten & Farben

Alle Spiel- und Kartenpaletten liegen zentral in [`assets/palettes.json`](assets/palettes.json) und werden zur Laufzeit geladen: Tiles, Props, Routenobjekte, Figuren, Item-Icons (`icons`), Menü-Thumbnails und das Nacht-Overlay. Die UI-Rahmenfarben stehen in `client/styles.css`. Jedes der fünf Gefängnisse hat dort eine Palette aus 24 Farben (16–24 erlaubt) mit seinen Pflichtfarben:

| Gefängnis | Pflichtfarben |
| --- | --- |
| Stadtgefängnis | `#6B7280`, `#A3A9B5`, `#C2A25B`, `#4B6B4F` |
| Hochsicherheit | `#2B3A55`, `#5CC8FF`, `#FF3B5C` |
| Insel | `#2F7FB5`, `#8FD3F4`, `#D9C48A`, `#3F7D4E` |
| Wüste | `#D9A55B`, `#B5652F`, `#F2D08A`, `#5B3A29` |
| Schnee-Bergfestung | `#E8F1F8`, `#9CC3DB`, `#4A5C73`, `#FFB347` |

Gemeinsame Anker: Outline `#1B1B2F`, Highlights `#F2E9D8`. Nachts liegt über jeder Karte der Blauton `#1A2250` mit 60 % Overlay; die Lampen leuchten weiter warm (`#FFB347`). Figurenfarben: Gefangene (auch der Spieler) tragen Orange `#E8772E`, Wachen Dunkelblau `#2E4A7D`, die Direktion Dunkelrot `#8C2F39`; Haut- und Haarfarben des Spielers stehen unter `characters.prisoner`. Die Sprite-Palette wird aus der Kartenpalette abgeleitet, und der Validator prüft, dass jede Render-Farbe in der jeweiligen Map-Palette vorkommt (20–21 genutzte Farben pro Karte). `data/themes.json` enthält nur noch Wetter- und Musik-Metadaten.

### Heat, Wachen, Kampf & Einzelhaft

Wachen sehen im Sichtkegel vor sich (nachts, bei Regen, Nebel oder Sandsturm kürzer). Gesperrte Bereiche, Nachtruhe außerhalb der Zelle, Schlägereien, Diebstahl und Lärm erhöhen den Verdacht (Heat). Ist er hoch, nehmen Wachen die Verfolgung auf. Werden sie dich habhaft, landest du in **Einzelhaft**: 2 Stunden Zeitstrafe, 15 % deines Geldes und deine Schmuggelware sind weg. Heat sinkt mit der Zeit, beim Duschen, beim Appell und durch Bestechung von Wachen. Bestechliche Wachen findest du im Dialog.

### Legale & illegale Gegenstände

Jedes Item hat `status` (`legal`, `geduldet`, `illegal`), `strafe` und `versteckbar`. 74 Items sind legal, 11 geduldet (nur in der Zelle bzw. zu bestimmten Zeiten) und 57 illegal. Wachen kontrollieren bei der **Zellenkontrolle**, beim **Duschen** (Metalldetektor), am **Eingang zu Besuchsraum und Kantine** sowie bei **Verdacht** (hoher Heat). Sichtbar getragene illegale Items lösen Alarm aus, sobald eine Wache in Sichtweite ist. Strafen steigen mit der Schwere: Verwarnung, Items weg, Geldstrafe, Einzelhaft, Verlegung auf die Hochsicherheits-Map. Verstecke: unter der Matratze, im Lüftungsschacht, hinter dem Poster, in der Toilette, im Hof vergraben oder bei Kumpeln – jedes mit eigenem Entdeckungsrisiko. Händler und Banden verlangen für illegale Ware Aufschlag (×1,75), für geduldete ×1,25.

### NPCs, Dialoge & Aufträge

100 benannte NPCs (20 pro Gefängnis: 49 Gefangene, 31 Wachen, Personal und Bandenmitglieder) in 58 Rollentypen. Jeder hat Tagesplan, Aussehen (Haare, Tattoos, Narben), Mini-Geschichte und 20 Dialogzeilen. Die drei Banden **Die Hofwölfe**, **Die Küchenbrigade** und **Die Schatten** haben Farben, Reviere und Anführer; Wachenränge reichen von Rekrut über Wärter, Oberwärter und Hauptwächter bis zum Direktor. Wachen haben Sichtkegel, Hörradius, `?`/`!`-Misstrauensanzeige, Suchverhalten und Funkruf. Gefangene reagieren auf Ruf, Heat, Gerüchte und Tageszeit, handeln, kämpfen, bilden Gruppen, lügen und verpetzen. Dazu kommen Gesprächsblasen, Beziehungen (Freund, Feind, Liebe, Schuld), Gerüchte und Zufallsereignisse.

Der Dialog zeigt Porträt, Namensschild, Stimmungs-Icon und Typewriter-Text. 155 Aufträge verteilen sich auf Hauptquests (Fluchtwege), Nebenquests, Bandenaufträge, Wachenaufträge, Tagesaufträge, versteckte Aufträge und Ketten mit Entscheidungen. Jeder Auftrag hat Auftraggeber, Ziel, Schritte, optionales Zeitlimit, Belohnung (Geld, Items, Ruf, Rezept, Abkürzung) und Scheitern-Konsequenzen. Entscheidungen verändern den Ruf bei Wachen, Gefangenen und Banden. Der Quest-Log zeigt Hinweise, Tipps und Entscheidungen; Karte und Minimap markieren Ziele. 74 Achievements in 8 Kategorien (Flucht, Gefängnisalltag, Crafting, Soziales, Humor & Geheim …) erscheinen als animiertes Pop-up mit Fortschrittsbalken und werden im Konto gespeichert.

---

## Konto & Speichern

- Registrierung nur mit **Benutzername (3–16 Zeichen) und Passwort (6–64 Zeichen)** – keine E-Mail, keine Verifizierung, keine Social-Logins.
- Passwörter werden mit **bcrypt** (10 Runden) gehasht.
- Anmeldung per **HttpOnly-Cookie** (`pe_session`, SameSite=Lax, ein Jahr gültig, gleitend verlängert, bei HTTPS `Secure`).
- Klare Fehlermeldungen auf Deutsch: leere Felder, ungültiger Benutzername, zu kurzes Passwort, vergebener Name, unbekanntes Konto, falsches Passwort.
- Autosave alle 8 Sekunden, nach wichtigen Aktionen (Flucht, Kauf, Quest, Route), in der Pause („Jetzt speichern“) sowie beim Verlassen/Verstecken des Tabs.
- Der Spielstand ist an das Konto gebunden (Server-Tabelle `pe_saves`) und bleibt unbegrenzt erhalten.
- Bestenliste: jede Flucht wird mit Karte, Route, Zeit und Datum gespeichert.

### API (Auszug)

| Methode | Pfad | Beschreibung |
| --- | --- | --- |
| `GET` | `/api/health` | Status |
| `POST` | `/api/auth/register` | `{ username, password }` → Konto + Session-Cookie |
| `POST` | `/api/auth/login` | `{ username, password }` → Session-Cookie |
| `POST` | `/api/auth/logout` | Session beenden |
| `GET` | `/api/auth/me` | Aktueller Benutzer oder `null` |
| `GET` | `/api/save` | Spielstand (`{ save, updatedAt }`) |
| `PUT` | `/api/save` | `{ save }` speichern |
| `POST` | `/api/escapes` | `{ mapId, routeId, seconds }` Flucht eintragen |
| `GET` | `/api/escapes?map=stadt` | Bestenliste (neueste bzw. schnellste pro Karte) |

Schreibende Anfragen mit fremdem `Origin` werden abgewiesen (CSRF-Schutz); same-origin Browser-Anfragen und Anfragen ohne `Origin` (z. B. curl) sind erlaubt.

---

## Projektstruktur

```
client/                  HTML5-Client (Vite + TypeScript, Canvas 2D)
  index.html             Grundgerüst der Screens (Auth, Menü, Spiel, HUD)
  styles.css             komplettes Styling inkl. Animationen & Responsive
  src/
    main.ts              Einstieg: lädt Inhalte, startet die App
    ui.ts                App-Steuerung: Screens, HUD, Modals, Autosave, Hotkeys
    modals.ts            Inventar, Crafting, Karte/Plan, Kiosk, Dialog, Zelle, Lore, Pause, Hilfe, Bestenliste, Haft, Flucht
    game.ts              Spiel-Logik: Bewegung, Uhr, Tagesplan, Wachen-KI, Kampf, Heat, Routen, Quests, Crafting, Inventar, Zelle
    render.ts            Canvas-Renderer: Kamera, Tiles, Y-Sort, Licht, Wetter, Partikel, Minimap, Vollbildkarte
    sprites.ts           prozedurale Pixel-Art: Tiles, Props, Routenobjekte, Figuren, Daumenkino-Vorschauen
    icons.ts             prozedurale Item-Icons (Basis) + icons-extra.ts (Achievements, UI, Stimmungen)
    settings.ts          Einstellungen (UI-Skalierung, Schriftgröße, Farbenblind-Modus, Tastenbelegung)
    screens.ts           Auth-Screen (animiertes Gitter + Scheinwerfer) und Hauptmenü
    audio.ts             Chiptune-Sequencer (WebAudio) + Soundeffekte
    input.ts             Tastatur-Eingabe
    api.ts / api-error.ts / local-api.ts / data.ts / types.ts  (HTTP-Client, Offline-Konto für iOS, Datenlader, Typen)
server/                  Node.js + Express 5 + eingebautes SQLite (node:sqlite)
  index.js               API + statisches Hosting von dist/
  auth.js                Validierung, bcrypt, Sessions, Origin-Schutz
  db.js                  Datenbank & Tabellen (pe_users, pe_sessions, pe_saves, pe_escapes)
worker/                  Cloudflare-Worker-API (D1) mit identischem Vertrag für Sites-Hosting
  index.js
assets/                  palettes.json (alle Farbpaletten), icon.svg, logo.svg, app-icon-1024.png, apple-touch-icon.png, ui/panel-9slice.svg, ui/button-9slice.svg
ios/                     native iOS-Hülle (Swift + WKWebView, XcodeGen-Projekt, Assets.xcassets)
  project.yml            XcodeGen-Spezifikation (iPhone + iPad, iOS 15+)
  App/                   AppDelegate, SceneDelegate, GameViewController, LocalSchemeHandler, Info.plist, Assets.xcassets
data/                    ALLE Inhalte als JSON (nicht im Code hartkodiert)
  items.json             142 Gegenstände mit Status, Strafe, Versteckbarkeit
  recipes.json           103 Rezepte in 7 Kategorien
  npcs.json              100 NPCs, 3 Banden, Fraktionen, Dialoge, Beziehungen, Aufträge, Handelsangebote
  quests.json            155 Aufträge (7 Typen, Schritte, Belohnungen, Scheitern, Entscheidungen)
  achievements.json      74 Achievements (Icon, Beschreibung, Seltenheit, Zielwert)
  lore.json              Intro, Radio, Zeitungen, Wandzettel, Tipps
  themes.json            Wetter, Musikstile und Theme-Namen (Farben siehe assets/palettes.json)
  music.json             5 Chiptune-Titel (Lead, Bass, Drums)
  loot.json              Beutetabellen
  maps/index.json        Kartenreihenfolge
  maps/{stadt,hochsicherheit,insel,wueste,schnee}.json
scripts/
  validate.mjs           Inhalts-Validator (Items, NPCs, Quests, Achievements, Icons, Erreichbarkeit, Routen, Paletten)
  gen-data.mjs           Generator für Items/NPCs/Maps
  gen-quests.mjs         Generator für Quests/Achievements
  build-worker.mjs       bündelt worker/index.js + bcryptjs nach worker-dist/
  copy-static.mjs        kopiert data/ und assets/ in den Build
  gen-ios-icons.mjs      erzeugt App-Icons, Launch-Logo und apple-touch-icon.png als Pixel-Art-PNGs
.github/workflows/
  ios.yml                baut die unsignierte IPA auf macOS, veröffentlicht Release ios-latest und Artefakte
deploy-manifest.json     Sites-Deploy-Manifest
```

### Inhalte ändern

Alle Texte, Items, Rezepte, NPCs, Dialoge, Karten und Routen stehen in `/data/*.json`, alle Farbpaletten in `/assets/palettes.json` und werden vom Client zur Laufzeit geladen. Nach Änderungen `npm run validate` ausführen und neu bauen.

---

## Hosting (Freebuff Sites / Cloudflare Workers)

Der Client ist statisch (`dist/`); die API läuft auf Cloudflare Workers mit D1 (`env.DB`). Der Worker (`worker/index.js`) bietet denselben API-Vertrag wie der Express-Server, erzeugt seine Tabellen (`pe_*`) beim ersten Aufruf und liefert statische Dateien über das `ASSETS`-Binding aus.

```bash
npm run build          # Client nach dist/
npm run build:worker   # Worker nach worker-dist/worker.js
```

Deploy-Manifest: `deploy-manifest.json` (`assetsDirectory: "dist"`, `spa: true`, Modul `worker-dist/worker.js`, Bindung `DB` als D1).

Lokaler Worker-Test mit Wrangler:

```bash
npx wrangler dev -c worker/wrangler.jsonc --port 8787
```

---

## iPhone & iPad (IPA)

Die iOS-App ist eine schlanke native Swift-Hülle (iOS 15+, Universal-App für iPhone und iPad, Hoch- und Querformat). Sie lädt den gebauten Client gebündelt über ein eigenes `app://`-Schema – ohne Server, dafür mit **lokalem Konto und Spielstand auf dem Gerät**, Touch-Steuerung (Joystick links, Benutzen/Angriff/Rennen rechts) und Safe-Area-Layout für Notch, Dynamic Island und Home-Indicator.

### IPA über GitHub Actions bauen

Der Workflow [`.github/workflows/ios.yml`](.github/workflows/ios.yml) lässt sich im GitHub-Tab **Actions → iOS IPA → Run workflow** starten. Auf einem macOS-Runner werden Typecheck, Inhalts-Validator, Web-Build, Icon-Erzeugung und `xcodebuild` ausgeführt. Danach liegen bereit:

- GitHub Release **`ios-latest`**: `PixelEscape-unsigned.ipa` (direkter Download)
- Workflow-Artefakt `PixelEscape-unsigned-ipa`
- Xcode-Log als Artefakt `xcodebuild-log`

**Signierung:** Ohne Apple-Developer-Zertifikat ist die IPA unsigniert. Auf einem iPhone/iPad installierst du sie mit einem Sideload-Werkzeug wie **AltStore** oder **Sideloadly**, das die App mit deiner Apple-ID signiert (Free-Account: App muss alle 7 Tage neu signiert werden). Für TestFlight oder App Store brauchst du die Apple Developer Program-Mitgliedschaft und ein distributionsfähiges Zertifikat samt Provisioning Profile.

### Lokal bauen (macOS)

```bash
npm ci
npm run typecheck && npm run validate && npm run build
node scripts/gen-ios-icons.mjs
rm -rf ios/App/www && mkdir -p ios/App/www && cp -R dist/. ios/App/www/
xcodegen generate --spec ios/project.yml --project ios
xcodebuild -project ios/PixelEscape.xcodeproj -scheme PixelEscape -configuration Release -sdk iphoneos CODE_SIGNING_ALLOWED=NO build
```

Die App-Icons und das Launch-Logo werden von `scripts/gen-ios-icons.mjs` als Pixel-Art-PNGs erzeugt. Der Offline-Modus ist im Web-Build über `?local=1` testbar; im Browser bleibt der normale Server-/Konto-Modus aktiv.

---

## Bekannte Einschränkungen

- **Ein Spieler pro Konto**, kein Multiplayer/keine Online-Interaktion zwischen Spielern; die Bestenliste ist die einzige geteilte Funktion.
- Die Spielwelt läuft nur, solange der Tab offen ist. Die Uhr läuft in Echtzeit ×4; solange ein Fenster (Dialog, Inventar, Karte …) geöffnet ist, pausiert die Spiel-Logik.
- **SQLite-Server** ist für lokalen Betrieb und kleine Nutzerzahlen gedacht (ein Prozess, eine Datei). Für öffentliches Hosting ist der Worker mit D1 vorgesehen.
- **Speicherlimit**: Spielstände bis 220 KB; die aufgezeichneten Kartenkacheln wachsen mit der Erkundung, bleiben aber deutlich darunter.
- **Grafik**: alle Sprites werden prozedural gezeichnet (keine PNG/SVG-Figuren). Auf iPhone und iPad (sowie touchfähigen Browsern) erscheint eine Touch-Steuerung mit Joystick und Aktionsbuttons; das HUD wechselt in ein kompaktes Layout. Die IPA ist unsigniert und muss vor der Installation auf einem echten Gerät mit der eigenen Apple-ID signiert werden (z. B. AltStore/Sideloadly).
- **Sound**: Chiptune-Musik und Effekte starten erst nach der ersten Nutzer-Interaktion (Browser-Autoplay-Regel); ohne Audio-Gerät läuft das Spiel stumm weiter.
- **Bestenliste** speichert nur die 20 schnellsten Einträge pro Karte bzw. die 20 neuesten; Zeiten werden nicht gegen Manipulation geprüft (Client-übermittelt).
- **Kein Passwort-Reset** (bewusst: keine E-Mail-Adresse, keine Verifizierung). Konten können nicht selbst gelöscht werden.
- Beim Wechsel des Gefängnisses bleiben Werte, Geld, Inventar, Ruf und Fluchten erhalten; Zellversteck, Zelleinrichtung, entdeckte Räume und der Routenfortschritt der neuen Karte starten frisch.

Viel Erfolg beim Ausbrechen – und lass dich nicht erwischen. 🔓
