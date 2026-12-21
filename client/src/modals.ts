// All DOM modals: inventory, crafting, map/plan, shop, dialogue, cell, lore, pause, help, leaderboard, jail, escape.
import { audio } from './audio';
import { api, ApiError } from './api';
import { makeItemIcon, makeNamedIcon } from './icons';
import { drawCharacter } from './sprites';
import { fmtClock, fmtDuration, STATUS_LABEL } from './game';
import type { EscapeInfo, JailInfo, MapViewState } from './game';
import type { AchievementDef, ItemDef, ItemStatus, LoreEntry, NpcDef, QuestDef, RouteDef } from './types';
import { DEFAULT_KEYBINDS, DEFAULT_SETTINGS, KEYBIND_LABELS, getSettings, keyLabel, saveSettings } from './settings';
import type { App, ModalCtx } from './ui';
import { FULLMAP_W, FULLMAP_H, fullMapCanvasToTile } from './render';

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, html?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (html !== undefined) e.innerHTML = html;
  return e;
}
function esc(s: string): string { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string)); }
export function rarityLabel(r: string): string {
  return ({ common: 'gewöhnlich', uncommon: 'ungewöhnlich', rare: 'selten', epic: 'episch', legendary: 'legendär' } as Record<string, string>)[r] || r;
}
function button(label: string, cls: string, fn: () => void, title?: string): HTMLButtonElement {
  const b = h('button', cls, label);
  b.type = 'button';
  if (title) b.title = title;
  b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); audio.sfx('click'); fn(); });
  return b;
}
function iconEl(def: ItemDef | undefined, size = 32): HTMLCanvasElement {
  const fallback: ItemDef = def || { id: 'unknown', name: '?', desc: '', category: 'material', price: 0, status: 'legal', strafe: '', versteckbar: true };
  return makeItemIcon(fallback, size);
}
function statusPill(status: ItemStatus, short = false): string {
  const cls = status === 'illegal' ? 'bad' : status === 'geduldet' ? 'warn' : 'ok';
  const icon = status === 'illegal' ? '⛔' : status === 'geduldet' ? '⚠' : '✓';
  return `<span class="pill ${cls} status-pill">${icon} ${short ? STATUS_LABEL[status] : STATUS_LABEL[status]}</span>`;
}
function statusBadge(status: ItemStatus): HTMLElement {
  const b = h('span', 'badge status-' + status, status === 'illegal' ? '!' : status === 'geduldet' ? '~' : '');
  b.title = STATUS_LABEL[status];
  return b;
}
function namedIcon(name: string, size = 24): HTMLCanvasElement { return makeNamedIcon(name, size); }
function closeFoot(ctx: ModalCtx, extra?: HTMLElement[]): void {
  const f = h('div', 'row between');
  f.style.width = '100%';
  const left = h('div', 'row');
  if (extra) extra.forEach((e) => left.append(e));
  f.append(left, button('Schließen', 'btn', () => ctx.close()));
  ctx.setFooter(f);
}
const CAT_NAMES: Record<string, string> = { material: 'Material', food: 'Nahrung', gift: 'Geschenk', tool: 'Werkzeug', weapon: 'Waffe', key: 'Schlüssel / Tarnung', med: 'Medizin', decor: 'Zellendeko' };
const ROUTE_TAGS: Record<string, string> = {
  werkzeug: 'Werkzeuge', fluchtmittel: 'Fluchtmittel', waffen: 'Waffen', verkleidung: 'Verkleidung',
  medizin_essen: 'Medizin & Essen', deko: 'Dekoration', elektronik: 'Elektronik',
};
const CRAFT_CATEGORY_ORDER = ['werkzeug', 'fluchtmittel', 'waffen', 'verkleidung', 'medizin_essen', 'deko', 'elektronik'];

// ================================================================== INVENTORY
export function openInventoryModal(app: App, startTab: 'inv' | 'stats' | 'quests' | 'achievements' = 'inv'): void {
  let tab = startTab;
  let selected: number | null = null;
  app.openModal({
    title: 'Charakter & Inventar', subtitle: '12 Slots · I zum Schließen', size: 'wide', kind: 'inventory',
    build: (ctx) => {
      const redraw = () => {
        const g = app.game; if (!g) return;
        const wrap = h('div');
        const tabs = h('div', 'modal-tabs');
        ([['inv', 'ui_bag', 'Inventar'], ['stats', 'ui_badge', 'Charakter'], ['quests', 'ui_quest', 'Quest-Log'], ['achievements', 'ui_trophy', 'Achievements']] as const).forEach(([id, icon, label]) => {
          const b = button(label, 'tab-btn' + (tab === id ? ' active' : ''), () => { tab = id; redraw(); });
          b.prepend(namedIcon(icon, 16));
          tabs.append(b);
        });
        wrap.append(tabs);

        if (tab === 'inv') {
          const layout = h('div', 'inv-layout');
          const left = h('div');
          const grid = h('div', 'inv-grid');
          for (let i = 0; i < g.save.inventory.length; i++) {
            const s = g.save.inventory[i];
            const b = h('button', 'slot' + (selected === i ? ' selected' : '') + (!s ? ' empty' : ''));
            b.type = 'button';
            if (s) {
              const def = g.itemDef(s.id);
              b.append(iconEl(def, 38));
              const tip = h('span', 'name-tip', esc(def?.name || s.id));
              b.append(tip);
              if (s.count > 1) { const c = h('span', 'cnt', `×${s.count}`); b.append(c); }
              if (def?.uses !== undefined) { const u = h('span', 'uses', `⚙ ${s.uses ?? def.uses}`); b.append(u); }
              if (def) { const st = g.statusOf(def); if (st !== 'legal') b.append(statusBadge(st)); }
              b.title = def ? `${def.name} · ${g.statusLabel(def)}\n${def.desc}\nStrafe: ${def.strafe || '—'} · ${def.versteckbar ? 'Versteckbar' : 'Nicht versteckbar'}` : s.id;
              b.addEventListener('click', () => { selected = selected === i ? null : i; redraw(); });
            } else {
              b.addEventListener('click', () => { selected = null; redraw(); });
            }
            grid.append(b);
          }
          left.append(grid);
          // quick summary under grid
          const quick = h('div', 'small-text muted');
          quick.style.marginTop = '10px';
          quick.innerHTML = `Geld: <b style="color:#ffe08a">${g.save.money} $</b> · Heat: <b style="color:#ffb18a">${Math.round(g.save.map.heat)}</b> · Beste Waffe: <b>${g.bestWeaponDamage() ? `${g.bestWeaponDamage()} Schaden` : 'Faustschlag'}</b>`;
          left.append(quick);
          const right = h('div');
          const det = h('div', 'item-detail');
          const s = selected !== null ? g.save.inventory[selected] : null;
          const def = s ? g.itemDef(s.id) : null;
          if (s && def) {
            const st = g.statusOf(def);
            det.innerHTML = `<b>${esc(def.name)}</b> <span class="pill">${CAT_NAMES[def.category] || def.category}</span> ${statusPill(st)}
              <div class="desc">${esc(def.desc)}</div>
              <div class="small-text muted" style="margin-top:6px">${def.uses !== undefined ? `Haltbarkeit: ${s.uses ?? def.uses} / ${def.uses} Einsätze` : ''}${def.damage ? ` · Waffenschaden: +${def.damage}` : ''}${def.price ? ` · Kioskpreis: ${g.buyPrice(def)} $${g.buyPrice(def) > def.price ? ' (Schwarzmarkt)' : ''}` : ''}${def.sell ? ` · Verkauf: ${def.sell} $` : ''}${def.use ? ` · Wirkung: ${def.use.stamina ? `${def.use.stamina > 0 ? '+' : ''}${def.use.stamina} Ausdauer` : ''}${def.use.health ? ` ${def.use.health > 0 ? '+' : ''}${def.use.health} HP` : ''}` : ''}</div>
              <div class="small-text" style="margin-top:6px"><b>Status:</b> ${statusPill(st)} · <b>Strafe:</b> ${esc(def.strafe || 'keine')} · <b>Versteckbar:</b> ${def.versteckbar ? 'Ja' : 'Nein'}</div>`;
            const acts = h('div', 'row');
            acts.style.marginTop = '9px';
            if (def.use) {
              const label = def.category === 'med' ? '💊 Einnehmen' : '🍴 Verzehren';
              acts.append(button(label, 'btn primary small', () => { g.useSlot(selected!); selected = g.save.inventory[selected!] ? selected : null; app.refreshHud(); redraw(); }));
            }
            if (def.decorSlot) {
              const hint = h('span', 'small-text muted', '→ In deiner Zelle am Schreibtisch anbringen („Zelle & Versteck“).');
              acts.append(hint);
            }
            if (def.versteckbar) {
              acts.append(button('🙈 Verstecken', 'btn small', () => { const idx = selected!; ctx.close(); openHideModal(app, idx); }));
            }
            acts.append(button('🗑 Wegwerfen', 'btn ghost small', () => { g.consumeSlotOne(selected!); app.toast(`Weggeworfen: ${def.name}`, 'info'); if (!g.save.inventory[selected!]) selected = null; app.refreshHud(); redraw(); }));
            det.append(acts);
          } else {
            det.innerHTML = '<span class="muted">Wähle links einen Gegenstand, um Details zu sehen.</span><div class="small-text muted" style="margin-top:6px">Jedes Item hat einen Status: <span class="pill ok">✓ Legal</span> <span class="pill warn">⚠ Geduldet</span> <span class="pill bad">⛔ Illegal</span>. Illegale Items werden bei Kontrollen beschlagnahmt – verstecke sie über „Verstecken“ oder am Schreibtisch.</div>';
          }
          right.append(det);
          const contraband = g.visibleIllegal().length;
          const info = h('div', 'quest-box');
          info.style.marginTop = '10px';
          info.innerHTML = `📦 Belegte Slots: <b>${g.save.inventory.filter(Boolean).length}/12</b> · Illegale Items sichtbar: <b>${contraband}</b><br><span class="small-text muted">Tipp: Im Schreibtisch (E an deinem Tisch) öffnest du Verstecke und Zellendeko. Sichtbare illegale Items lösen Alarm aus, sobald eine Wache dich sieht.</span>`;
          right.append(info);
          layout.append(left, right);
          wrap.append(layout);
        } else if (tab === 'stats') {
          const statsBox = h('div', 'grid-2');
          const left = h('div');
          const statRows: [string, keyof typeof g.save.stats, string, string][] = [
            ['strength', 'strength', 'Stärke', 'Nahkampf & Schleppen'],
            ['speed', 'speed', 'Tempo', 'Laufgeschwindigkeit'],
            ['smarts', 'smarts', 'Intelligenz', 'Stehlen, Lernen, Handwerk'],
            ['health', 'health', 'Gesundheit', 'Maximale HP'],
            ['stamina', 'stamina', 'Ausdauer', 'Maximale Ausdauer'],
          ];
          const sl = h('div', 'stat-list');
          for (const [, key, label, hint] of statRows) {
            const v = g.save.stats[key];
            const line = h('div', 'stat-line');
            line.innerHTML = `<span title="${hint}">${label}</span><div class="track"><i style="width:${Math.max(2, Math.min(100, v))}%"></i></div><b>${v.toFixed(1)}</b>`;
            sl.append(line);
          }
          left.append(h('h3', '', 'Trainierbare Werte'), sl);
          const extraInfo = h('div', 'item-detail');
          extraInfo.style.marginTop = '10px';
          extraInfo.innerHTML = `Maximale HP: <b>${g.maxHp}</b> (aktuell ${Math.round(g.save.map.hp)}) · Maximale Ausdauer: <b>${g.maxStamina}</b> (aktuell ${Math.round(g.save.map.stamina)})<br>
            Training: Hantelbank (Stärke) · Laufband (Tempo) · Bücher (Intelligenz) · Krankenstation (Gesundheit) · Ausdauer steigt beim Training mit.<br>
            Arbeit, Kämpfe und Stehlen trainieren nebenbei ebenfalls einzelne Werte.`;
          left.append(extraInfo);
          const right = h('div');
          const reps = h('div', 'rep-list');
          for (const [fid, fname] of Object.entries(g.data.factions)) {
            const val = g.save.rep[fid] || 0;
            const chip = h('span', 'rep-chip', `${esc(fname)}: <b style="color:${val >= 0 ? '#9bea86' : '#ff9b96'}">${val > 0 ? '+' : ''}${val}</b>`);
            reps.append(chip);
          }
          for (const gang of g.data.gangs) {
            const val = g.save.rep[gang.id] || 0;
            const chip = h('span', 'rep-chip gang-chip', `<i style="background:${gang.color}"></i>${esc(gang.name)}: <b style="color:${val >= 0 ? '#9bea86' : '#ff9b96'}">${val > 0 ? '+' : ''}${val}</b>`);
            chip.title = `${gang.territory} · Anführer: ${gang.leader} · ${gang.desc}`;
            reps.append(chip);
          }
          right.append(h('h3', '', 'Ruf bei Gruppen & Banden'), reps);
          const gangInfo = h('div', 'small-text muted');
          gangInfo.style.marginTop = '6px';
          gangInfo.innerHTML = g.data.gangs.map((x) => `<span style="color:${x.color}">■</span> <b>${esc(x.name)}</b> – ${esc(x.territory)} (Chef: ${esc(x.leader)})`).join('<br>');
          right.append(gangInfo);
          const progressBox = h('div', 'item-detail');
          progressBox.style.marginTop = '10px';
          const escByMap = Object.entries(g.save.escapedByMap).map(([mid, arr]) => `${esc(g.data.maps.get(mid)?.short || mid)}: ${arr.length}/8`).join('<br>') || 'Noch keine Flucht geschafft.';
          const shortcuts = g.save.shortcuts.length ? g.save.shortcuts.map((s) => esc(s)).join(', ') : 'keine';
          const endings = Object.entries(g.save.storyChoices).map(([qid, ending]) => `${esc(g.data.questById.get(qid)?.title || qid)}: ${esc(ending)}`).join('<br>') || 'Noch keine Entscheidung getroffen.';
          progressBox.innerHTML = `<b style="color:var(--accent)">Fortschritt</b><br>${escByMap}<br><br>Fluchten gesamt: <b>${g.save.totalEscapes}</b> · Spielzeit: <b>${fmtDuration(g.save.playSeconds)}</b> · Tag ${g.save.day}, ${fmtClock(g.save.minutes)}<br>Gelesene Zettel: ${g.save.notesRead.length}/${g.data.lore.notes.length} · Entdeckte Räume: ${g.save.map.discovered.length}/${g.map.rooms.length}<br>Abkürzungen: ${shortcuts}<br><br><b style="color:var(--accent)">Geschichte & Entscheidungen</b><br>${endings}`;
          right.append(progressBox);
          statsBox.append(left, right);
          wrap.append(statsBox);
        } else if (tab === 'quests') {
          const all = g.questsForMap();
          const active = all.filter((q) => g.questState(q.id) === 'active');
          const available = all.filter((q) => g.questAvailable(q));
          const finished = all.filter((q) => g.questState(q.id) === 'done' || g.questState(q.id) === 'failed');
          const sum = h('div', 'quest-box');
          sum.innerHTML = `<b>Quest-Log</b> · Aktiv: <b>${active.length}</b> · Verfügbar: <b>${available.length}</b> · Abgeschlossen: <b>${all.filter((q) => g.questState(q.id) === 'done').length}</b> · Gescheitert: <b>${all.filter((q) => g.questState(q.id) === 'failed').length}</b><br><span class="small-text muted">Insgesamt ${g.data.quests.length} Aufträge in 7 Typen: Hauptquests, Nebenquests, Bandenaufträge, Wachenaufträge, Tagesaufträge, versteckte Aufträge und Ketten mit Entscheidungen.</span>`;
          wrap.append(sum);
          const list = h('div', 'quest-list');
          const rewardText = (q: QuestDef) => [
            q.reward.money ? `${q.reward.money} $` : '',
            ...(q.reward.items || []).map((it) => `${it.count}× ${g.itemName(it.id)}`),
            ...(q.reward.rep || []).map((r) => `${r.value >= 0 ? '+' : ''}${r.value} Ruf (${g.data.factions[r.faction] || r.faction})`),
            q.reward.recipe ? 'Rezept' : '', q.reward.shortcut ? 'Abkürzung' : '',
          ].filter(Boolean).join(', ');
          if (active.length) {
            list.append(h('h3', '', '▶ Aktive Aufträge'));
            for (const q of active) {
              const p = g.questProgress(q);
              const giver = g.data.npcById.get(q.giver);
              const card = h('div', 'quest-item active-quest');
              const deadline = p.meta.deadline ? ` · Zeitlimit: noch ${fmtDuration(Math.max(0, p.meta.deadline - g.absMinutes) / 4)}` : '';
              const stepsHtml = p.steps.map((s) => `<div class="quest-step ${s.done ? 'done' : ''}">${s.done ? '✓' : '○'} ${esc(s.step.text)} <span class="muted">(${s.current}/${s.need})</span></div>`).join('');
              card.innerHTML = `<div class="row between"><b>${esc(q.title)}</b><span class="pill warn">${esc(q.type)}</span></div>
                <div class="small-text muted">Auftraggeber: ${esc(giver?.name || q.giver)} (${esc(giver?.role || '')})${deadline}</div>
                <div class="desc">${esc(q.desc)}</div>
                <div class="quest-steps">${stepsHtml}</div>
                <div class="small-text"><b>Ziel:</b> ${esc(q.goal)}</div>
                <div class="small-text"><b>Belohnung:</b> ${esc(rewardText(q) || 'Ruhm und Ehre')}</div>
                <div class="small-text muted"><b>Bei Scheitern:</b> ${esc(q.fail.text)} ${esc(q.fail.consequence)}</div>
                <div class="small-text muted"><b>Tipps:</b> ${q.tips.map(esc).join(' · ')}</div>`;
              if (p.awaitingChoice && q.choices?.length) {
                const chBox = h('div', 'quest-choices');
                chBox.append(h('div', 'small-text', '<b>Entscheidung treffen:</b>'));
                for (const ch of q.choices) {
                  chBox.append(button(`⚖ ${ch.label}`, 'btn small primary', () => {
                    g.chooseQuest(q.id, ch.id); app.refreshHud(); redraw();
                  }, ch.outcome));
                }
                card.append(chBox);
              }
              list.append(card);
            }
          }
          if (available.length) {
            list.append(h('h3', '', '📜 Verfügbare Aufträge auf dieser Karte'));
            for (const q of available.slice(0, 40)) {
              const giver = g.data.npcById.get(q.giver);
              const card = h('div', 'quest-item');
              card.innerHTML = `<div class="row between"><b>${esc(q.title)}</b><span class="pill">${esc(q.type)}</span></div>
                <div class="small-text muted">Auftraggeber: ${esc(giver?.name || q.giver)} (${esc(giver?.role || '')})${q.timeLimit ? ` · Zeitlimit ${Math.round(q.timeLimit / 60)} h` : ''}</div>
                <div class="small-text">${esc(q.goal)} · Belohnung: ${esc(rewardText(q) || '—')}</div>`;
              const row = h('div', 'row');
              row.style.marginTop = '6px';
              row.append(button('Annehmen', 'btn small primary', () => { g.acceptQuestById(q.id); app.refreshHud(); redraw(); }));
              card.append(row);
              list.append(card);
            }
          }
          if (finished.length) {
            list.append(h('h3', '', '✓ Abgeschlossen / gescheitert'));
            for (const q of finished) {
              const st = g.questState(q.id);
              const card = h('div', 'quest-item' + (st === 'done' ? ' done' : ' failed'));
              card.innerHTML = `<b>${esc(q.title)}</b> <span class="pill ${st === 'done' ? 'ok' : 'bad'}">${st === 'done' ? 'Erledigt ✓' : 'Gescheitert ✗'}</span><br><span class="small-text muted">${esc(st === 'done' ? `Belohnung: ${rewardText(q) || 'Ruhm und Ehre'}` : `${q.fail.text} ${q.fail.consequence}`)}</span>`;
              list.append(card);
            }
          }
          wrap.append(list);
          const legacy = h('details', 'legacy-quests');
          legacy.innerHTML = `<summary class="small-text muted">Alte NPC-Aufträge (${g.map.npcs.length} NPCs)</summary>`;
          const llist = h('div', 'quest-list');
          for (const e of g.map.npcs) {
            const def = g.data.npcById.get(e.npc);
            if (!def) continue;
            const q = def.quest;
            const state = g.legacyQuestState(def.id);
            const card = h('div', 'quest-item' + (state === 'done' ? ' done' : ''));
            const have = g.countItem(q.need.item);
            const reward = [q.reward.money ? `${q.reward.money} $` : '', q.reward.item ? g.itemName(q.reward.item) : '', q.reward.rep ? `+${q.reward.rep.value} Ruf (${g.data.factions[q.reward.rep.faction] || q.reward.rep.faction})` : ''].filter(Boolean).join(', ');
            if (state === 'none') card.innerHTML = `<b>${esc(q.title)}</b> <span class="pill">Nicht angenommen</span><br><span class="small-text muted">Sprich mit ${esc(def.name)} (${esc(def.role)}).</span>`;
            else if (state === 'active') card.innerHTML = `<b>${esc(q.title)}</b> <span class="pill warn">Läuft</span><br>${esc(q.desc)}<br><span class="small-text">Fortschritt: ${have}/${q.need.count} × ${esc(g.itemName(q.need.item))} · Belohnung: ${esc(reward)}</span>`;
            else card.innerHTML = `<b>${esc(q.title)}</b> <span class="pill ok">Erledigt ✓</span><br><span class="small-text muted">${esc(q.done)} · Belohnung erhalten: ${esc(reward)}</span>`;
            llist.append(card);
          }
          legacy.append(llist);
          wrap.append(legacy);
        } else {
          const pct = g.achievementPercent();
          const unlockedCount = Object.keys(g.save.achievements).length;
          const head = h('div', 'quest-box');
          head.innerHTML = `<div class="row between"><b>🏆 Achievements</b><span class="pill ok">${unlockedCount}/${g.data.achievements.length} · ${pct} %</span></div><div class="track ach-track"><i style="width:${pct}%"></i></div><span class="small-text muted">Fortschritt wird im Konto gespeichert. Seltenheiten: gewöhnlich, ungewöhnlich, selten, episch, legendär.</span>`;
          wrap.append(head);
          const cats = Array.from(new Set(g.data.achievements.map((a) => a.category)));
          const list = h('div', 'ach-list');
          for (const cat of cats) {
            list.append(h('h3', '', `${cat} (${g.data.achievements.filter((a) => a.category === cat && g.save.achievements[a.id]).length}/${g.data.achievements.filter((a) => a.category === cat).length})`));
            const grid = h('div', 'ach-grid');
            for (const a of g.data.achievements.filter((x) => x.category === cat)) {
              const pr = g.achievementProgress(a);
              const card = h('div', 'ach-card' + (pr.unlocked ? ' unlocked' : '') + (a.secret && !pr.unlocked ? ' secret' : ''));
              card.append(namedIcon(a.icon, 32));
              const body = h('div', 'ach-body');
              const title = a.secret && !pr.unlocked ? '???' : a.title;
              const desc = a.secret && !pr.unlocked ? 'Geheimes Achievement – weiter erkunden!' : a.desc;
              body.innerHTML = `<div class="row between"><b>${esc(title)}</b><span class="pill rarity-${esc(a.rarity)}">${esc(rarityLabel(a.rarity))}</span></div><div class="small-text muted">${esc(desc)}</div><div class="track ach-track"><i style="width:${pr.pct}%"></i></div><div class="small-text">${pr.unlocked ? '✓ Freigeschaltet' : `${pr.value} / ${pr.goal}`}</div>`;
              card.append(body);
              grid.append(card);
            }
            list.append(grid);
          }
          wrap.append(list);
        }
        ctx.setBody(wrap);
        closeFoot(ctx, [h('span', 'small-text muted', `Geld: ${g.save.money} $ · Heat: ${Math.round(g.save.map.heat)}`)]);
      };
      redraw();
    },
  });
}

// ================================================================== CRAFTING
export function openCraftModal(app: App): void {
  let selected: string | null = null;
  let query = '';
  let onlyCraftable = false;
  let category = 'alle';
  app.openModal({
    title: 'Werkstatt & Crafting', subtitle: `${app.data.recipes.length} Rezepte · C zum Schließen`, size: 'wide', kind: 'craft',
    build: (ctx) => {
      const g = app.game; if (!g) return;
      const wrap = h('div');
      const tabs = h('div', 'modal-tabs');
      const craftableCount = g.data.recipes.filter((r) => g.canCraft(r.id)).length;
      tabs.innerHTML = `<span class="pill ok">Jetzt herstellbar: ${craftableCount}</span> <span class="pill warn">Rezepte: ${g.data.recipes.length}</span>`;
      wrap.append(tabs);
      const layout = h('div', 'craft-layout');
      const left = h('div');
      const controls = h('div', 'row');
      controls.style.marginBottom = '8px';
      const search = h('input', 'input');
      search.placeholder = 'Rezept oder Ergebnis suchen …';
      search.style.flex = '1';
      search.style.minWidth = '140px';
      const cat = h('select', 'input');
      cat.style.width = 'auto';
      const cats = Array.from(new Set(g.data.recipes.map((r) => r.category)))
        .sort((a, b) => CRAFT_CATEGORY_ORDER.indexOf(a) - CRAFT_CATEGORY_ORDER.indexOf(b));
      cat.innerHTML = `<option value="alle">Alle Kategorien</option>` + cats.map((c) => `<option value="${c}">${ROUTE_TAGS[c] || c}</option>`).join('');
      const toggle = button('✓ Nur herstellbare', 'tab-btn' + (onlyCraftable ? ' active' : ''), () => { onlyCraftable = !onlyCraftable; toggle.classList.toggle('active', onlyCraftable); renderList(); });
      controls.append(search, cat, toggle);
      const listEl = h('div', 'recipe-list');
      left.append(controls, listEl);
      const detailEl = h('div', 'craft-detail');
      layout.append(left, detailEl);
      wrap.append(layout);
      ctx.setBody(wrap);
      closeFoot(ctx, [h('span', 'small-text muted', `Geld: ${g.save.money} $`)]);
      const filtered = () => g.data.recipes.filter((r) => {
        if (category !== 'alle' && r.category !== category) return false;
        if (onlyCraftable && !g.canCraft(r.id)) return false;
        if (query) {
          const out = g.itemDef(r.out);
          const hay = `${out?.name || r.out} ${r.hint || ''} ${ROUTE_TAGS[r.category] || r.category} ${r.needs.map((n) => g.itemName(n)).join(' ')}`.toLowerCase();
          if (!hay.includes(query.toLowerCase())) return false;
        }
        return true;
      });
      const renderDetail = () => {
        const r = g.data.recipes.find((x) => x.id === selected);
        if (!r) { detailEl.innerHTML = '<span class="muted">Wähle links ein Rezept.</span>'; return; }
        const def = g.itemDef(r.out);
        const can = g.canCraft(r.id);
        detailEl.innerHTML = '';
        const head = h('div', 'row');
        head.append(iconEl(def, 40));
        const ht = h('div');
        ht.innerHTML = `<h3>${esc(def?.name || r.out)}</h3><span class="pill">${ROUTE_TAGS[r.category] || r.category}</span>`;
        head.append(ht);
        detailEl.append(head);
        const hint = h('div', 'hint', esc(r.hint || ''));
        detailEl.append(hint);
        if (def) detailEl.append(h('div', 'small-text muted', esc(def.desc)));
        const needs = h('div', 'need-list');
        const counts = new Map<string, number>();
        for (const n of r.needs) counts.set(n, (counts.get(n) || 0) + 1);
        for (const [id, need] of counts) {
          const have = g.countItem(id);
          const nDef = g.itemDef(id);
          const row = h('div', 'need-row ' + (have >= need ? 'have' : 'missing'));
          row.innerHTML = `<span>${have >= need ? '✓' : '✗'} ${esc(nDef?.name || id)}</span><b>${have} / ${need}</b>`;
          needs.append(row);
        }
        detailEl.append(needs);
        const tips = h('div', 'small-text muted');
        tips.style.marginBottom = '10px';
        const missing = g.missingForRecipe(r.id);
        if (missing.length) {
          tips.innerHTML = 'Fehlende Zutaten findest du in Betten, Schreibtischen, Spinden, Kisten, Fässern (täglich neu durchsuchbar), im Kiosk, bei Tauschpartnern oder als Questbelohnung.';
        } else tips.innerHTML = 'Alle Zutaten vorhanden – ab in die Werkstatt!';
        detailEl.append(tips);
        const craftBtn = button(can ? '🔧 Herstellen' : 'Zutaten fehlen', 'btn primary wide', () => {
          if (g.craft(r.id)) { app.refreshHud(); renderList(); renderDetail(); }
        });
        craftBtn.disabled = !can;
        detailEl.append(craftBtn);
      };
      const renderList = () => {
        const items = filtered();
        listEl.innerHTML = '';
        if (selected && !items.some((r) => r.id === selected)) selected = items[0]?.id || null;
        if (!selected && items.length) selected = items[0].id;
        if (!items.length) { listEl.append(h('div', 'small-text muted', 'Keine Rezepte passen zu deiner Suche.')); }
        for (const r of items) {
          const def = g.itemDef(r.out);
          const can = g.canCraft(r.id);
          const card = h('button', 'recipe-card' + (selected === r.id ? ' active' : '') + (can ? ' craftable' : ''));
          card.type = 'button';
          card.innerHTML = `<div class="r-top"><span>${esc(def?.name || r.out)}</span><span class="r-count">${can ? '✓ herstellbar' : 'fehlt'}</span></div><div class="r-sub">${ROUTE_TAGS[r.category] || r.category} · ${esc(r.hint || '')}</div>`;
          card.addEventListener('click', () => { selected = r.id; renderList(); renderDetail(); });
          listEl.append(card);
        }
        renderDetail();
      };
      search.addEventListener('input', () => { query = search.value; renderList(); });
      cat.addEventListener('change', () => { category = cat.value; renderList(); });
      renderList();
      void drawCharacter;
    },
  });
}

// ================================================================== MAP + ESCAPE PLAN
export function openMapModal(app: App, startTab: 'map' | 'plan' = 'map'): void {
  let tab: 'map' | 'plan' = startTab;
  app.openModal({
    title: 'Karte & Ausbruchsplan', subtitle: 'M zum Schließen · Räume erscheinen, sobald du sie betrittst', size: 'wide', kind: 'map',
    build: (ctx) => {
      const redraw = () => {
        const g = app.game; if (!g) return;
        const wrap = h('div');
        const tabs = h('div', 'modal-tabs');
        tabs.append(
          button('🗺 Karte', 'tab-btn' + (tab === 'map' ? ' active' : ''), () => { tab = 'map'; redraw(); }),
          button(`📋 Ausbruchsplan (${g.map.routes.length} Routen · ${g.save.map.escapedRoutes.length} geschafft)`, 'tab-btn' + (tab === 'plan' ? ' active' : ''), () => { tab = 'plan'; redraw(); }),
        );
        wrap.append(tabs);
        if (tab === 'map') buildMapTab(app, ctx, wrap, g, redraw);
        else buildPlanTab(app, ctx, wrap, g, redraw);
        ctx.setBody(wrap);
        closeFoot(ctx, [h('span', 'small-text muted', `Aktive Route: ${g.getActiveRoute()?.title || 'keine'}`)]);
      };
      redraw();
    },
  });
}
export function openPlanModal(app: App): void { openMapModal(app, 'plan'); }

function buildMapTab(app: App, ctx: ModalCtx, wrap: HTMLElement, g: NonNullable<App['game']>, redrawAll: () => void): void {
  const view: MapViewState = g.view;
  const m = g.map;
  const layout = h('div', 'map-layout');
  const toolbar = h('div', 'map-toolbar');
  const canvas = h('canvas'); canvas.id = 'fullmap-canvas';
  const info = h('div', 'map-tool-label');
  const legend = h('div', 'map-legend');
  legend.innerHTML = `<span><i style="background:#8dff7a"></i>Spieler</span><span><i style="background:#ff5a5a"></i>Wachen</span><span><i style="background:#ffd257"></i>NPCs</span><span><i style="background:#4da3ff"></i>Fluchtziele</span><span><i style="background:#7ed957"></i>erledigte Schritte</span>`;

  const clampPan = () => {
    const cs = 16 * view.zoom;
    const limX = Math.max(0, (m.w * cs - FULLMAP_W) / 2);
    const limY = Math.max(0, (m.h * cs - FULLMAP_H) / 2);
    view.panX = Math.max(-limX, Math.min(limX, view.panX));
    view.panY = Math.max(-limY, Math.min(limY, view.panY));
  };
  const render = () => {
    clampPan();
    app.renderer.drawFullMap(canvas, g);
    zoomLabel.textContent = `${Math.round(view.zoom * 100)}%`;
    toolButtons.forEach(([key, b]) => b.classList.toggle('active', view.tool === key));
    markerRow.classList.toggle('hidden', view.tool !== 'marker');
    info.textContent = view.tool === 'pan' ? 'Verschieben: Karte mit der Maus ziehen (bei Zoom > 100 %).'
      : view.tool === 'marker' ? 'Marker: Klicke auf die Karte, um dein Symbol zu setzen.'
      : view.tool === 'pen' ? 'Stift: Zeichne deine Fluchtroute mit gedrückter Maustaste.'
      : 'Radierer: Klicke oder ziehe über Marker und Zeichnungen, um sie zu löschen.';
  };
  const zoomLabel = h('span', 'map-tool-label');
  toolbar.append(
    button('−', 'btn tiny', () => { view.zoom = Math.max(0.6, Math.round((view.zoom - 0.2) * 10) / 10); render(); }, 'Verkleinern'),
    zoomLabel,
    button('+', 'btn tiny', () => { view.zoom = Math.min(2.6, Math.round((view.zoom + 0.2) * 10) / 10); render(); }, 'Vergrößern'),
    h('span', 'sep'),
  );
  const tools: [MapViewState['tool'], string][] = [['pan', '✋ Verschieben'], ['marker', '📍 Marker'], ['pen', '✏️ Route zeichnen'], ['erase', '🧽 Radierer']];
  const toolButtons: [MapViewState['tool'], HTMLButtonElement][] = [];
  for (const [key, label] of tools) {
    const b = button(label, 'tab-btn' + (view.tool === key ? ' active' : ''), () => { view.tool = key; render(); });
    toolButtons.push([key, b]);
    toolbar.append(b);
  }
  const markerRow = h('div', 'row');
  markerRow.style.marginTop = '2px';
  const kinds = ['X', '!', '?', '★', '⚑', '●'];
  const kindBtns: [string, HTMLButtonElement][] = [];
  const setKind = (k: string) => { view.markerKind = k; kindBtns.forEach(([kk, b]) => b.classList.toggle('active', kk === k)); };
  for (const k of kinds) {
    const b = button(k, 'tab-btn' + (view.markerKind === k ? ' active' : ''), () => setKind(k));
    kindBtns.push([k, b]); markerRow.append(b);
  }
  const colors = ['#f0a638', '#ef5350', '#4fd1c5', '#7ed957', '#c792ea', '#ffffff'];
  const colorBtns: [string, HTMLButtonElement][] = [];
  const setColor = (c: string) => { view.color = c; colorBtns.forEach(([cc, b]) => { b.style.borderColor = cc === c ? '#fff' : cc; b.style.boxShadow = cc === c ? '0 0 0 2px rgba(255,255,255,0.35)' : 'none'; }); };
  for (const c of colors) {
    const b = h('button', 'tab-btn', '');
    b.type = 'button'; b.title = `Farbe ${c}`;
    b.style.cssText = `background:${c};width:24px;height:24px;padding:0;border-radius:6px;border:2px solid ${c};`;
    b.addEventListener('click', () => { audio.sfx('click'); setColor(c); });
    colorBtns.push([c, b]); markerRow.append(b);
  }
  setKind(view.markerKind); setColor(view.color);
  markerRow.append(
    button('Marker löschen', 'btn tiny ghost', () => { g.save.markers = []; render(); }, 'Alle eigenen Marker entfernen'),
    button('Zeichnungen löschen', 'btn tiny ghost', () => { g.save.drawings = []; render(); }, 'Alle eigenen Linien entfernen'),
  );
  toolbar.append(markerRow);
  info.style.marginTop = '4px';
  layout.append(toolbar, canvas, info, legend);

  // pointer interaction
  let drag: { mode: 'pan' | 'pen' | 'erase'; sx: number; sy: number; panX: number; panY: number } | null = null;
  const tileFromEvent = (e: PointerEvent): { x: number; y: number } => {
    const r = canvas.getBoundingClientRect();
    const cx = (e.clientX - r.left) * (FULLMAP_W / r.width);
    const cy = (e.clientY - r.top) * (FULLMAP_H / r.height);
    return fullMapCanvasToTile(g, cx, cy);
  };
  const eraseAt = (x: number, y: number) => {
    g.save.markers = g.save.markers.filter((mk) => Math.hypot(mk.x + 0.5 - x, mk.y + 0.5 - y) > 0.9);
    g.save.drawings = g.save.drawings.filter((d) => !d.pts.some((p) => Math.hypot(p[0] - x, p[1] - y) <= 0.9));
  };
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    const p = tileFromEvent(e);
    if (view.tool === 'pan') drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, panX: view.panX, panY: view.panY };
    else if (view.tool === 'marker') {
      if (p.x >= 0 && p.y >= 0 && p.x < m.w && p.y < m.h) {
        g.save.markers.push({ x: Math.floor(p.x), y: Math.floor(p.y), kind: view.markerKind, color: view.color });
        audio.sfx('click'); render();
      }
    } else if (view.tool === 'pen') { view.penStrokes.push({ color: view.color, pts: [[p.x, p.y]] }); drag = { mode: 'pen', sx: 0, sy: 0, panX: 0, panY: 0 }; render(); }
    else if (view.tool === 'erase') { eraseAt(p.x, p.y); drag = { mode: 'erase', sx: 0, sy: 0, panX: 0, panY: 0 }; render(); }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (drag.mode === 'pan') {
      const r = canvas.getBoundingClientRect();
      const kx = FULLMAP_W / r.width, ky = FULLMAP_H / r.height;
      view.panX = drag.panX + (e.clientX - drag.sx) * kx;
      view.panY = drag.panY + (e.clientY - drag.sy) * ky;
      render();
    } else if (drag.mode === 'pen') {
      const p = tileFromEvent(e);
      const stroke = view.penStrokes[view.penStrokes.length - 1];
      if (stroke) {
        const last = stroke.pts[stroke.pts.length - 1];
        if (Math.hypot(p.x - last[0], p.y - last[1]) > 0.12) { stroke.pts.push([p.x, p.y]); render(); }
      }
    } else if (drag.mode === 'erase') {
      const p = tileFromEvent(e); eraseAt(p.x, p.y); render();
    }
  });
  const endDrag = () => {
    if (!drag) return;
    if (drag.mode === 'pen') {
      for (const s of view.penStrokes) if (s.pts.length >= 2) g.save.drawings.push(s);
      view.penStrokes = [];
    }
    if (drag.mode !== 'pan' || true) g.hooks.autosave();
    drag = null;
    render();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    view.zoom = Math.max(0.6, Math.min(2.6, view.zoom + (e.deltaY < 0 ? 0.2 : -0.2)));
    render();
  }, { passive: false });

  wrap.append(layout);
  requestAnimationFrame(() => render());
}

function buildPlanTab(app: App, ctx: ModalCtx, wrap: HTMLElement, g: NonNullable<App['game']>, redrawAll: () => void): void {
  const info = h('div', 'quest-box');
  const active = g.getActiveRoute();
  info.innerHTML = `Wähle eine von ${g.map.routes.length} Fluchtrouten. Mehrschritt-Quests: Besorge Gegenstände (werden beim Ausführen verbraucht), schließe Türen auf, löse Ablenkungen aus und verschwinde. <b>Du kannst jederzeit wechseln.</b>${active ? ` Aktuell aktiv: <b>${esc(active.title)}</b>.` : ' Aktuell ist keine Route aktiv.'}`;
  wrap.append(info);
  const grid = h('div', 'route-list');
  for (const r of g.map.routes) {
    const statuses = g.evaluateRoute(r);
    const isActive = g.save.map.activeRoute === r.id;
    const escaped = g.routeEscaped(r.id);
    const nextObjId = g.nextObjId();
    const card = h('div', 'route-card' + (isActive ? ' active' : '') + (escaped ? ' escaped' : ''));
    const nextObj = r.steps.find((s) => s.type === 'use' || s.type === 'exit') && g.map.routeObjs.find((o) => o.id === nextObjId);
    void nextObj;
    const head = h('div', 'row between');
    head.innerHTML = `<span class="r-tag">${esc(r.tag)}</span><span class="pill ${escaped ? 'ok' : isActive ? 'warn' : ''}">${escaped ? 'Geschafft ✓' : isActive ? 'Aktiv' : 'Verfügbar'}</span>`;
    card.append(head);
    const h4 = h('h4', '', esc(r.title)); card.append(h4);
    const desc = h('div', 'r-desc', esc(r.desc)); card.append(desc);
    const ol = h('ol');
    statuses.forEach(({ step, state }) => {
      const li = h('li', state === 'done' ? 'done' : state === 'next' ? 'next' : '');
      let extra = '';
      if (step.type === 'have') extra = ` — ${esc(g.itemName(step.item!))}${g.hasRouteItem(step.item!) ? ' ✓' : ' (fehlt)'}`;
      else if (step.type === 'money') extra = ` — ${step.amount} $${g.save.money >= (step.amount || 0) ? ' ✓' : ` (du hast ${g.save.money} $)`}`;
      else if (step.type === 'exit') extra = state === 'done' ? ' — geschafft!' : ' — letzter Schritt';
      if (step.type === 'use' && step.setFlag) extra = step.flag && !g.flagActive(step.flag) && state === 'next' ? ' — Ablenkung nicht mehr aktiv!' : '';
      li.textContent = step.text + extra;
      ol.append(li);
    });
    card.append(ol);
    const row = h('div', 'row');
    if (!isActive) {
      row.append(button(escaped ? 'Nochmal versuchen' : 'Route aktivieren', 'btn small' + (escaped ? '' : ' primary'), () => {
        if (escaped) g.resetRoute(r.id);
        g.activateRoute(r.id);
        app.refreshHud();
        redrawAll();
      }));
    }
    if (isActive) {
      row.append(button('✓ Aktiv', 'btn small', () => { ctx.close(); }, 'Plan schließen und Route spielen'));
    }
    if (!escaped && (g.progressOf(r.id).length > 0 || isActive)) {
      row.append(button('Fortschritt zurücksetzen', 'btn ghost tiny', () => { g.resetRoute(r.id); app.refreshHud(); redrawAll(); }));
    }
    if (escaped) row.append(h('span', 'small-text', 'Auf dieser Karte abgeschlossen – für den Endlos-Modus jederzeit wiederholbar.'));
    card.append(row);
    grid.append(card);
  }
  wrap.append(grid);
  void ctx;
}

// ================================================================== SHOP
export function openShopModal(app: App): void {
  let tab: 'buy' | 'sell' = 'buy';
  app.openModal({
    title: 'Kiosk', subtitle: 'Kaufen, verkaufen, weiterbasteln', size: 'wide',
    build: (ctx) => {
      const redraw = () => {
        const g = app.game; if (!g) return;
        const wrap = h('div');
        const tabs = h('div', 'modal-tabs');
        tabs.append(
          button('🛒 Kaufen', 'tab-btn' + (tab === 'buy' ? ' active' : ''), () => { tab = 'buy'; redraw(); }),
          button('💰 Verkaufen', 'tab-btn' + (tab === 'sell' ? ' active' : ''), () => { tab = 'sell'; redraw(); }),
          h('span', 'pill warn', `Geld: ${g.save.money} $`),
        );
        wrap.append(tabs);
        const list = h('div', 'shop-list');
        if (tab === 'buy') {
          const shopItems = g.data.items.filter((i) => i.price > 0).sort((a, b) => a.category.localeCompare(b.category) || a.price - b.price);
          for (const def of shopItems) {
            const row = h('div', 'shop-row');
            row.append(iconEl(def, 34));
            const mid = h('div');
            const st = g.statusOf(def);
            const priceVal = g.buyPrice(def);
            mid.innerHTML = `<div class="s-name">${esc(def.name)} ${statusPill(st)}${def.uses !== undefined ? ` <span class="pill">${def.uses} Einsätze</span>` : ''}</div><div class="s-desc">${esc(def.desc)}${priceVal > def.price ? ` <b>Schwarzmarkt: +${Math.round((priceVal / def.price - 1) * 100)} %</b>` : ''}</div>`;
            const price = h('span', 's-price', `${priceVal} $`);
            const canBuy = g.save.money >= priceVal && g.canAdd(def.id, 1);
            const buy = button('Kaufen', 'btn small primary', () => { if (g.buyItem(def.id)) { app.refreshHud(); redraw(); } });
            buy.disabled = !canBuy;
            row.append(mid, price, buy);
            list.append(row);
          }
          const note = h('p', 'small-text muted', 'Der Kiosk führt Werkzeuge, Materialien, Snacks und Geschenke. Illegale Ware kostet hier 75 % Aufschlag, geduldete 25 % – Händler und Banden verlangen für Schwarzmarktware mehr. Bei Kontrollen wird sie beschlagnahmt; verstecke sie rechtzeitig.');
          wrap.append(list, note);
        } else {
          let any = false;
          for (let i = 0; i < g.save.inventory.length; i++) {
            const s = g.save.inventory[i];
            if (!s) continue;
            const def = g.itemDef(s.id);
            if (!def) continue;
            const price = g.sellPrice(def);
            if (price <= 0) continue;
            any = true;
            const row = h('div', 'shop-row');
            row.append(iconEl(def, 34));
            const mid = h('div');
            mid.innerHTML = `<div class="s-name">${esc(def.name)} ${s.count > 1 ? `×${s.count}` : ''}</div><div class="s-desc">${esc(def.desc)}</div>`;
            const pr = h('span', 's-price', `+${price} $ / Stück`);
            const btns = h('div', 'row');
            const idx = i;
            btns.append(
              button('1×', 'btn small', () => { if (g.sellSlot(idx)) { app.refreshHud(); redraw(); } }),
              button('Alle', 'btn small ghost', () => { const sid = s.id; let guard = 0; while (guard++ < 50) { const cur = g.save.inventory[idx]; if (!cur || cur.id !== sid) break; if (!g.sellSlot(idx)) break; } app.refreshHud(); redraw(); }),
            );
            row.append(mid, pr, btns);
            list.append(row);
          }
          if (!any) list.append(h('div', 'small-text muted', 'Nichts Verkaufbares im Inventar. Im Kiosk gekaufte und viele gecraftete Gegenstände lassen sich hier zu Geld machen.'));
          wrap.append(list);
        }
        ctx.setBody(wrap);
        closeFoot(ctx, [h('span', 'small-text muted', `Geld: ${g.save.money} $ · Inventar ${g.save.inventory.filter(Boolean).length}/12`)]);
      };
      redraw();
    },
  });
}

// ================================================================== DIALOGUE
export function openDialogModal(app: App, npcId: string): void {
  const g0 = app.game; if (!g0) return;
  const npc = g0.findNpc(npcId);
  const def: NpcDef | undefined = npc?.def || g0.data.npcById.get(npcId);
  if (!npc || !def) return;
  if (npc.state === 'chase') { app.toast('Nicht jetzt – die Wache ist hinter dir her!', 'bad'); return; }
  g0.notifyTalk(npcId);
  let view: 'main' | 'quest' | 'barter' = 'main';
  let text = `${def.name}: „${g0.npcGreeting(npc)}“`;
  let typed = 0;
  let typeTimer: number | null = null;

  app.openModal({
    title: def.name, subtitle: `${def.role} · ${g0.data.factions[def.faction] || def.faction}`,
    onClose: () => {
      if (typeTimer) { window.clearInterval(typeTimer); typeTimer = null; }
      const g = app.game;
      const n = g?.findNpc(npcId);
      if (n && n.state !== 'down' && n.state !== 'chase' && !n.bubble) n.bubble = { text: def.barks[Math.floor(Math.random() * def.barks.length)], timer: 3 };
    },
    build: (ctx) => {
      const g = app.game; if (!g) return;
      const say = (s: string) => { text = s; typed = 0; redraw(); };
      const redraw = () => {
        const n = g.findNpc(npcId); if (!n) { ctx.close(); return; }
        const wrap = h('div');
        const top = h('div', 'dialog-top');
        const portrait = h('div', 'dialog-portrait');
        const pc = h('canvas');
        pc.width = 96; pc.height = 96;
        portrait.append(pc);
        top.append(portrait);
        const meta = h('div', 'dialog-meta');
        const gang = g.npcGang(n);
        const mood = g.npcMood(n);
        const moodNames: Record<string, string> = { happy: 'fröhlich', neutral: 'gelassen', angry: 'wütend', sad: 'bedrückt', afraid: 'ängstlich', sly: 'verschmitzt' };
        const metaText = h('div');
        metaText.innerHTML = `<div class="dialog-name">${esc(def.name)}</div>
          <div class="dialog-role">${esc(def.role)} · ${esc(g.data.factions[def.faction] || def.faction)}${def.rank ? ` · Rang: <b>${esc(def.rank)}</b>` : ''}${def.trader ? ' · Händler' : ''}</div>
          ${gang ? `<div class="dialog-gang" style="color:${gang.color}">■ ${esc(gang.name)} · Revier: ${esc(gang.territory)}</div>` : ''}
          <div class="dialog-char">${esc(def.char)}</div>
          ${(def.look?.tattoos?.length || def.look?.scars?.length) ? `<div class="dialog-look small-text muted">${def.look.tattoos?.length ? `Tattoos: ${esc(def.look.tattoos.join(', '))}` : ''}${def.look.tattoos?.length && def.look.scars?.length ? ' · ' : ''}${def.look.scars?.length ? `Narben: ${esc(def.look.scars.join(', '))}` : ''}</div>` : ''}
          ${def.story ? `<div class="dialog-story small-text muted">${esc(def.story)}</div>` : ''}`;
        const moodWrap = h('div', 'dialog-mood');
        moodWrap.title = `Stimmung: ${moodNames[mood] || mood}`;
        moodWrap.append(namedIcon(`mood_${mood}`, 30));
        const moodLabel = h('span', 'small-text muted', moodNames[mood] || mood);
        moodWrap.append(moodLabel);
        meta.append(metaText, moodWrap);
        top.append(meta);
        wrap.append(top);
        const box = h('div', 'dialog-text');
        box.textContent = text.slice(0, typed);
        box.title = 'Klicken, um den Text sofort anzuzeigen';
        box.addEventListener('click', () => { typed = text.length; box.textContent = text; });
        wrap.append(box);
        if (typeTimer) { window.clearInterval(typeTimer); typeTimer = null; }
        if (typed < text.length) {
          typeTimer = window.setInterval(() => {
            typed = Math.min(text.length, typed + 2);
            box.textContent = text.slice(0, typed);
            if (typed >= text.length && typeTimer) { window.clearInterval(typeTimer); typeTimer = null; }
          }, 22);
        }

        // big portrait drawn at 2x from logical character
        const pctx = pc.getContext('2d');
        if (pctx) {
          pctx.imageSmoothingEnabled = false; pctx.clearRect(0, 0, 96, 96);
          const grd = pctx.createLinearGradient(0, 0, 0, 96); grd.addColorStop(0, '#243761'); grd.addColorStop(1, '#0f1830');
          pctx.fillStyle = grd; pctx.fillRect(0, 0, 96, 96);
          pctx.fillStyle = 'rgba(255,255,255,0.05)'; pctx.fillRect(0, 78, 96, 18);
          drawCharacter(pctx, 48, 88, g.npcLook(n), { dir: 'down', frame: 0, state: 'idle', t: g.visualTime, guard: n.guard, scale: 3.7 }, g.theme.palette);
          if (n.state === 'down') { pctx.fillStyle = 'rgba(0,0,0,0.5)'; pctx.fillRect(0, 0, 96, 96); }
        }

        const opts = h('div', 'dialog-options');
        const cyc = (key: string, arr: string[]): string => {
          const k = `dlg_${npcId}_${key}`;
          const idx = (g.save.map.cycles[k] || 0) % Math.max(1, arr.length);
          g.save.map.cycles[k] = idx + 1;
          return arr[idx] || '…';
        };
        if (view === 'main') {
          const topicBtns: [string, string][] = [['smalltalk', '💬 Smalltalk'], ['schedule', '🕒 Tagesablauf'], ['relations', '🤝 Beziehungen'], ['rumor', '👂 Gerüchte']];
          for (const [key, label] of topicBtns) {
            opts.append(button(label, 'btn', () => {
              if (key === 'rumor') g.recordRumor();
              if (key === 'schedule' && def.schedule?.length) {
                const plan = def.schedule.map((s) => `${s.from}–${s.to} ${s.activity} (${s.place})`).join(' · ');
                say(`${def.name.split(' ')[0]}: „Mein Tag: ${plan}“`);
                return;
              }
              if (key === 'relations' && def.relations?.length) {
                const kindNames: Record<string, string> = { freund: 'Freund', feind: 'Feind', liebe: 'Liebe', schuld: 'Schuld' };
                const rels = def.relations.map((r) => `${g.data.npcById.get(r.npc)?.name || r.npc} (${kindNames[r.kind || ''] || r.kind || 'Bekanntschaft'}): ${r.text}`).join(' · ');
                say(`${def.name.split(' ')[0]}: „${rels}“`);
                return;
              }
              say(`${def.name.split(' ')[0]}: „${cyc(key, (def.topics as Record<string, string[]>)[key] || [])}“`);
            }));
          }
          const lineIdx = g.save.map.cycles[`dlg_${npcId}_line`] || 0;
          opts.append(button(`🗨 Noch was? (Zeile ${(lineIdx % def.lines.length) + 1}/${def.lines.length})`, 'btn', () => {
            say(`${def.name.split(' ')[0]}: „${cyc('line', def.lines)}“`);
          }));
          const newQuests = g.questsByGiver(npcId);
          const activeNew = newQuests.filter((q) => g.questState(q.id) === 'active').length;
          const availNew = newQuests.filter((q) => g.questAvailable(q)).length;
          if (newQuests.length) {
            opts.append(button(`📜 Aufträge (${availNew} neu${activeNew ? `, ${activeNew} aktiv` : ''})`, 'btn', () => {
              view = 'quest';
              say(`${def.name.split(' ')[0]}: „${availNew ? 'Ich hätte da etwas für dich.' : activeNew ? 'Wie läuft unser Auftrag?' : 'Danke für deine Hilfe.'}“`);
            }));
          }
          const qs = g.legacyQuestState(npcId);
          opts.append(button(`📋 Klassischer Auftrag: ${def.quest.title}${qs === 'done' ? ' ✓' : qs === 'active' ? ' (läuft)' : ''}`, 'btn' + (qs === 'done' ? ' done' : ''), () => {
            view = 'quest'; const st = g.legacyQuestState(npcId);
            say(st === 'none' ? `${def.name.split(' ')[0]}: „${def.quest.offer}“` : st === 'active' ? `${def.name.split(' ')[0]}: „${def.quest.progress}“` : `${def.name.split(' ')[0]}: „${def.quest.done}“`);
          }));
          if (def.trader || (def.barters && def.barters.length)) {
            opts.append(button(`🔄 Handeln${def.trader ? ' (Händler)' : ''}`, 'btn', () => { view = 'barter'; say(`${def.name.split(' ')[0]}: „Schauen wir mal, was du zu tauschen hast. Für Schwarzmarktware verlange ich mehr.“`); }));
          }
          if (def.bribeCost) {
            opts.append(button(`💵 Bestechen (${def.bribeCost} $)`, 'btn', () => {
              const res = g.bribeNpc(npcId); app.refreshHud(); say(`${def.name.split(' ')[0]}: „${res.message}“`);
            }));
          }
          if (n.guard) {
            opts.append(button('🗣 Hinweis geben (petzen)', 'btn', () => {
              g.snitchToGuard(npcId); app.refreshHud(); say(`${def.name.split(' ')[0]}: „Notiert. Dafür lasse ich dich heute etwas in Ruhe.“`);
            }));
          }
          opts.append(button('🖐 Bestehlen', 'btn', () => {
            const res = g.stealFromNpc(npcId);
            app.refreshHud();
            if (n.state === 'chase') { app.toast(`${def.name}: „Dieb!“ – Verfolgung!`, 'heat'); ctx.close(); return; }
            say(`${def.name.split(' ')[0]}: „${res.message}“`);
          }));
          opts.append(button('👋 Tschüss', 'btn ghost', () => ctx.close()));
        } else if (view === 'quest') {
          const newQuests = g.questsByGiver(npcId);
          if (newQuests.length) {
            const list = h('div', 'quest-list');
            list.style.gridColumn = '1 / -1';
            for (const q of newQuests) {
              const st = g.questState(q.id);
              const p = g.questProgress(q);
              const card = h('div', 'quest-item' + (st === 'done' ? ' done' : st === 'failed' ? ' failed' : ''));
              const giver = g.data.npcById.get(q.giver);
              const reward = [
                q.reward.money ? `${q.reward.money} $` : '',
                ...(q.reward.items || []).map((it) => `${it.count}× ${g.itemName(it.id)}`),
                ...(q.reward.rep || []).map((r) => `${r.value >= 0 ? '+' : ''}${r.value} Ruf (${g.data.factions[r.faction] || r.faction})`),
                q.reward.recipe ? 'Rezept' : '', q.reward.shortcut ? 'Abkürzung' : '',
              ].filter(Boolean).join(', ');
              const stepsHtml = p.steps.map((s) => `<div class="quest-step ${s.done ? 'done' : ''}">${s.done ? '✓' : '○'} ${esc(s.step.text)} <span class="muted">(${s.current}/${s.need})</span></div>`).join('');
              card.innerHTML = `<div class="row between"><b>${esc(q.title)}</b><span class="pill ${st === 'done' ? 'ok' : st === 'failed' ? 'bad' : st === 'active' ? 'warn' : ''}">${esc(q.type)}${st === 'done' ? ' ✓' : st === 'failed' ? ' ✗' : ''}</span></div>
                <div class="small-text muted">${esc(q.desc)}</div>
                <div class="small-text"><b>Ziel:</b> ${esc(q.goal)}</div>
                ${st === 'active' ? `<div class="quest-steps">${stepsHtml}</div>` : ''}
                <div class="small-text"><b>Belohnung:</b> ${esc(reward || 'Ruhm und Ehre')}</div>
                <div class="small-text muted"><b>Bei Scheitern:</b> ${esc(q.fail.text)} ${esc(q.fail.consequence)}</div>
                <div class="small-text muted"><b>Tipps:</b> ${q.tips.map(esc).join(' · ')}</div>`;
              const row = h('div', 'row');
              row.style.marginTop = '6px';
              if (st === 'none' && g.questAvailable(q)) {
                row.append(button('✅ Auftrag annehmen', 'btn primary small', () => { g.acceptQuestById(q.id); app.refreshHud(); say(`${def.name.split(' ')[0]}: „${q.goal}“`); }));
              } else if (st === 'none') {
                row.append(h('span', 'small-text muted', 'Noch nicht verfügbar – schließe zuerst den Vorgängerauftrag ab.'));
              } else if (st === 'active' && p.awaitingChoice && q.choices?.length) {
                for (const ch of q.choices) {
                  row.append(button(`⚖ ${ch.label}`, 'btn small primary', () => { g.chooseQuest(q.id, ch.id); app.refreshHud(); say(`${def.name.split(' ')[0]}: „${ch.outcome}“`); }, ch.outcome));
                }
              } else if (st === 'active' && p.done) {
                row.append(button('🎁 Abschließen', 'btn primary small', () => { g.completeQuestById(q.id); app.refreshHud(); say(`${def.name.split(' ')[0]}: „Danke, das hat funktioniert.“`); }));
              } else if (st === 'active') {
                row.append(h('span', 'small-text muted', 'Erfülle die Schritte und komm wieder.'));
              }
              if (row.childElementCount) card.append(row);
              list.append(card);
            }
            wrap.insertBefore(list, opts);
          }
          // legacy quest
          const qs = g.legacyQuestState(npcId);
          const q = def.quest;
          const legacyBox = h('div', 'quest-box');
          legacyBox.style.gridColumn = '1 / -1';
          if (qs === 'none') legacyBox.innerHTML = `<b>Auftrag: ${esc(q.title)}</b><br>${esc(q.offer)}<br><span class="small-text muted">Benötigt: ${q.need.count}× ${esc(g.itemName(q.need.item))} · Belohnung: ${esc(questRewardText(g, def))}</span>`;
          else if (qs === 'active') legacyBox.innerHTML = `<b>Auftrag: ${esc(q.title)}</b><br>${esc(q.progress)}<br><span class="small-text">Benötigt: ${q.need.count}× ${esc(g.itemName(q.need.item))} – du hast ${g.countItem(q.need.item)}. Belohnung: ${esc(questRewardText(g, def))}</span>`;
          else legacyBox.innerHTML = `<b>Auftrag erledigt: ${esc(q.title)}</b><br>${esc(q.done)}`;
          wrap.insertBefore(legacyBox, opts);
          if (qs === 'none') {
            opts.append(button('✅ Klassischen Auftrag annehmen', 'btn primary', () => { g.acceptQuest(npcId); app.refreshHud(); say(`${def.name.split(' ')[0]}: „${q.progress}“`); }));
          } else if (qs === 'active') {
            const can = g.countItem(q.need.item) >= q.need.count;
            const b = button(can ? '🎁 Abgeben & Belohnung kassieren' : `Noch nicht genug (${g.countItem(q.need.item)}/${q.need.count})`, 'btn primary', () => {
              if (g.completeQuest(npcId)) { app.refreshHud(); say(`${def.name.split(' ')[0]}: „${q.done}“`); }
            });
            b.disabled = !can; opts.append(b);
          }
          opts.append(button('⬅ Zurück', 'btn ghost', () => { view = 'main'; say(`${def.name}: „${g.npcGreeting(n)}“`); }));
        } else {
          const barters = def.barters || [];
          if (!barters.length) say(`${def.name.split(' ')[0]}: „Ich habe gerade nichts zum Tauschen.“`);
          const list = h('div', 'need-list');
          list.style.gridColumn = '1 / -1';
          barters.forEach((b, i) => {
            const giveDef = g.itemDef(b.give), getDef = g.itemDef(b.get);
            const premium = getDef && g.statusOf(getDef) === 'illegal' ? 1 : 0;
            const cost = b.count + premium;
            const have = g.countItem(b.give) >= cost;
            const row = h('div', 'shop-row');
            row.style.gridTemplateColumns = '38px 1fr auto auto';
            row.append(iconEl(getDef, 32));
            const info = h('div');
            info.innerHTML = `<div class="s-name">${cost}× ${esc(giveDef?.name || b.give)} → 1× ${esc(getDef?.name || b.get)} ${getDef ? statusPill(g.statusOf(getDef), true) : ''}</div><div class="s-desc">„${esc(b.text)}“ · du hast ${g.countItem(b.give)}× ${esc(giveDef?.name || b.give)}${premium ? ' · <b>+1 Schwarzmarkt-Aufschlag</b>' : ''}</div>`;
            const pr = h('span', 'pill' + (have ? ' ok' : ''), have ? 'machbar' : 'fehlt');
            const tb = button('Tauschen', 'btn small primary', () => {
              const res = g.barter(npcId, i); app.refreshHud(); say(`${def.name.split(' ')[0]}: „${res.message}“`);
            });
            tb.disabled = !have || !g.canAdd(b.get, 1);
            row.append(info, pr, tb);
            list.append(row);
          });
          wrap.insertBefore(list, opts);
          opts.append(button('⬅ Zurück', 'btn ghost', () => { view = 'main'; say(`${def.name}: „${g.npcGreeting(n)}“`); }));
        }
        wrap.append(opts);
        ctx.setBody(wrap);
        ctx.setFooter(null);
      };
      redraw();
    },
  });
}

function questRewardText(g: NonNullable<App['game']>, def: NpcDef): string {
  const rw = def.quest.reward;
  return [rw.money ? `${rw.money} $` : '', rw.item ? g.itemName(rw.item) : '', rw.rep ? `+${rw.rep.value} Ruf (${g.data.factions[rw.rep.faction] || rw.rep.faction})` : ''].filter(Boolean).join(', ');
}

// ================================================================== CELL (stash + decor)
export function openCellModal(app: App): void {
  app.openModal({
    title: 'Deine Zelle', subtitle: 'Versteck & Einrichtung · Schmuggelware im Versteck ist bei Kontrollen sicher', size: 'wide',
    build: (ctx) => {
      const redraw = () => {
        const g = app.game; if (!g) return;
        const wrap = h('div');
        // ---- decoration
        const decoHead = h('h3', '', '🖼 Zellendeko');
        decoHead.style.margin = '0 0 6px';
        const decoRow = h('div', 'cell-decor-grid');
        const preview = h('canvas', 'cell-preview'); preview.width = 96; preview.height = 96;
        drawCellPreview(preview, g);
        const slots = h('div', 'decor-slot-list');
        const slotDefs: [string, string][] = [['poster', 'Poster (Wand)'], ['flag', 'Fahne (Wand)'], ['rug', 'Teppich (Boden)'], ['plant', 'Pflanze (Ecke)'], ['desk', 'Schreibtisch-Deko']];
        for (const [key, label] of slotDefs) {
          const row = h('div', 'decor-slot-row');
          const curId = g.save.map.decor[key];
          const curDef = curId ? g.itemDef(curId) : undefined;
          const left = h('span', '', `<b>${label}:</b> ${curDef ? esc(curDef.name) : '<span class="muted">leer</span>'}`);
          const btns = h('div', 'row');
          if (curDef) btns.append(button('Abnehmen', 'btn tiny ghost', () => { g.removeDecor(key); app.refreshHud(); redraw(); }));
          // available decor items in inventory for this slot
          const avail: { i: number; d: ItemDef }[] = [];
          g.save.inventory.forEach((s, i) => {
            if (!s) return;
            const d = g.itemDef(s.id);
            if (d && d.decorSlot === key) avail.push({ i, d });
          });
          for (const { i, d } of avail) {
            btns.append(button(`Anbringen: ${d.name.split(' ').slice(-1)[0]}`, 'btn tiny', () => { g.applyDecor(key, i); app.refreshHud(); redraw(); }));
          }
          if (!curDef && !avail.length) btns.append(h('span', 'small-text muted', 'Kein Deko-Gegenstand im Inventar'));
          row.append(left, btns);
          slots.append(row);
        }
        decoRow.append(preview, slots);
        wrap.append(decoHead, decoRow, h('hr', 'hr'));

        const stashHead = h('h3', '', '📦 Versteck im Schreibtisch');
        stashHead.style.margin = '0 0 4px';
        const hint = h('p', 'small-text muted', 'Klicke einen Gegenstand im Inventar an, um ihn im Schreibtisch zu verstauen. Klicke im Versteck auf einen Gegenstand, um ihn wieder einzustecken. Illegale Ware ist hier zu auffällig – nutze dafür die Verstecke mit Entdeckungsrisiko unten.');
        wrap.append(stashHead, hint);
        const layout = h('div', 'inv-layout');
        const left = h('div');
        left.append(h('div', 'small-text', '<b>Inventar</b> (Klick = einlagern)'));
        const invGrid = h('div', 'inv-grid');
        for (let i = 0; i < g.save.inventory.length; i++) {
          const s = g.save.inventory[i];
          const b = h('button', 'slot' + (!s ? ' empty' : '')); b.type = 'button';
          if (s) {
            const def = g.itemDef(s.id); b.append(iconEl(def, 38)); b.title = `${def?.name || s.id} einlagern`;
            if (s.count > 1) b.append(h('span', 'cnt', `×${s.count}`));
            if (def?.uses !== undefined) b.append(h('span', 'uses', `⚙ ${s.uses ?? def.uses}`));
            if (def?.contraband) b.append(h('span', 'badge', '!'));
            b.addEventListener('click', () => { g.stashPut(i); redraw(); });
          }
          invGrid.append(b);
        }
        left.append(invGrid);
        const right = h('div');
        right.append(h('div', 'small-text', '<b>Versteck</b> (Klick = herausnehmen)'));
        const stGrid = h('div', 'inv-grid stash');
        for (let i = 0; i < g.save.stash.length; i++) {
          const s = g.save.stash[i];
          const b = h('button', 'slot' + (!s ? ' empty' : '')); b.type = 'button';
          if (s) {
            const def = g.itemDef(s.id); b.append(iconEl(def, 38)); b.title = `${def?.name || s.id} herausnehmen`;
            if (s.count > 1) b.append(h('span', 'cnt', `×${s.count}`));
            if (def?.uses !== undefined) b.append(h('span', 'uses', `⚙ ${s.uses ?? def.uses}`));
            if (def?.contraband) b.append(h('span', 'badge', '!'));
            b.addEventListener('click', () => { g.stashTake(i); redraw(); });
          }
          stGrid.append(b);
        }
        right.append(stGrid);
        layout.append(left, right);
        wrap.append(layout);
        wrap.append(h('hr', 'hr'));
        const hideHead = h('h3', '', '🙈 Verstecke mit Entdeckungsrisiko');
        hideHead.style.margin = '0 0 4px';
        const hideHint = h('p', 'small-text muted', 'Jedes Versteck hat ein eigenes Risiko. Bei Zellenkontrollen, Tageswechseln und Verdacht können illegale Items in Verstecken entdeckt und beschlagnahmt werden. Nicht versteckbare Items bleiben sichtbar.');
        const hideList = h('div', 'hide-list');
        for (const hd of g.hideDefs()) {
          const slots = g.hideSlots(hd.id);
          const count = slots.filter(Boolean).length;
          const row = h('div', 'hide-row');
          row.innerHTML = `<div><b>${esc(hd.name)}</b> <span class="pill ${g.hideRisk(hd.id) > 0.2 ? 'bad' : g.hideRisk(hd.id) > 0.12 ? 'warn' : 'ok'}">Risiko ${Math.round(g.hideRisk(hd.id) * 100)} %</span><div class="small-text muted">${esc(hd.desc)} · ${count}/${hd.slots} belegt</div></div>`;
          row.append(button('Verwalten', 'btn tiny', () => { ctx.close(); openHideModal(app); }));
          hideList.append(row);
        }
        wrap.append(hideHead, hideHint, hideList);
        ctx.setBody(wrap);
        closeFoot(ctx, [h('span', 'small-text muted', `Geld: ${g.save.money} $ · Heat: ${Math.round(g.save.map.heat)}`)]);
      };
      redraw();
    },
  });
}

function drawCellPreview(canvas: HTMLCanvasElement, g: NonNullable<App['game']>): void {
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#6e717b'; ctx.fillRect(0, 0, 96, 96);
  ctx.fillStyle = '#8a4a3c'; ctx.fillRect(0, 0, 96, 30);
  ctx.fillStyle = '#4c2c26'; ctx.fillRect(0, 28, 96, 4);
  ctx.fillStyle = '#7c7f89'; ctx.fillRect(0, 34, 96, 62);
  // bed top-left
  ctx.fillStyle = '#6d4322'; ctx.fillRect(10, 40, 34, 27); ctx.fillStyle = '#e8eef8'; ctx.fillRect(13, 43, 28, 20); ctx.fillStyle = '#fbfaf2'; ctx.fillRect(15, 45, 10, 8); ctx.fillStyle = g.theme.playerColors.top; ctx.fillRect(13, 56, 28, 7);
  // desk
  ctx.fillStyle = '#6d4322'; ctx.fillRect(54, 58, 32, 16); ctx.fillStyle = '#a56a3a'; ctx.fillRect(56, 60, 28, 8);
  // poster on wall
  if (g.save.map.decor.poster) { ctx.fillStyle = '#f1efe2'; ctx.fillRect(50, 6, 22, 18); ctx.fillStyle = g.theme.playerColors.top; ctx.fillRect(52, 8, 18, 10); ctx.fillStyle = '#ffd257'; ctx.fillRect(54, 10, 10, 3); }
  if (g.save.map.decor.flag) { ctx.fillStyle = '#6a7489'; ctx.fillRect(80, 4, 3, 22); ctx.fillStyle = g.theme.playerColors.top; ctx.fillRect(83, 5, 12, 9); }
  if (g.save.map.decor.rug) { ctx.fillStyle = '#a33636'; ctx.fillRect(44, 76, 38, 14); ctx.fillStyle = '#ffd257'; ctx.fillRect(46, 78, 34, 2); ctx.fillRect(46, 86, 34, 2); ctx.fillStyle = '#e07b3c'; ctx.fillRect(52, 81, 22, 4); }
  if (g.save.map.decor.plant) { ctx.fillStyle = '#a35a2a'; ctx.fillRect(80, 76, 12, 10); ctx.fillStyle = '#d45050'; ctx.fillRect(78, 74, 16, 3); ctx.fillStyle = '#35703e'; ctx.fillRect(85, 60, 3, 14); ctx.fillStyle = '#4fa85e'; ctx.fillRect(79, 64, 6, 8); ctx.fillRect(89, 62, 6, 9); ctx.fillRect(83, 56, 6, 6); }
  if (g.save.map.decor.desk) {
    const id = g.save.map.decor.desk;
    if (id === 'desk_radio') { ctx.fillStyle = '#6b4a36'; ctx.fillRect(62, 46, 14, 10); ctx.fillStyle = '#b8c1d1'; ctx.fillRect(72, 38, 2, 8); }
    else if (id === 'desk_lamp') { ctx.fillStyle = '#f2cf4a'; ctx.fillRect(64, 42, 8, 6); ctx.fillStyle = '#6a7489'; ctx.fillRect(67, 48, 3, 10); ctx.fillStyle = '#6a7489'; ctx.fillRect(62, 57, 12, 2); }
    else { ctx.fillStyle = '#6d4322'; ctx.fillRect(63, 44, 12, 12); ctx.fillStyle = '#62d2e6'; ctx.fillRect(65, 46, 8, 6); }
  }
}

// ================================================================== HIDES
export function openHideModal(app: App, preselect: number | null = null): void {
  let selected: number | null = preselect;
  app.openModal({
    title: 'Verstecke', subtitle: 'Illegale Items verstecken · jedes Versteck hat ein Entdeckungsrisiko', size: 'wide', kind: 'hide',
    build: (ctx) => {
      const redraw = () => {
        const g = app.game; if (!g) return;
        const wrap = h('div');
        const info = h('div', 'quest-box');
        info.innerHTML = `Wähle links ein Item (nur <b>versteckbare</b> Items) und klicke rechts auf ein Versteck. Ein Klick auf ein verstecktes Item holt es zurück. <b>Risiko:</b> steigt mit deinem Heat. Bei Entdeckung drohen Verwarnung, Beschlagnahmung, Geldstrafe, Einzelhaft oder Verlegung.`;
        wrap.append(info);
        const layout = h('div', 'inv-layout');
        const left = h('div');
        left.append(h('div', 'small-text', '<b>Inventar</b> (Klick = auswählen)'));
        const invGrid = h('div', 'inv-grid');
        for (let i = 0; i < g.save.inventory.length; i++) {
          const s = g.save.inventory[i];
          const b = h('button', 'slot' + (selected === i ? ' selected' : '') + (!s ? ' empty' : '')); b.type = 'button';
          if (s) {
            const def = g.itemDef(s.id);
            b.append(iconEl(def, 38));
            if (s.count > 1) b.append(h('span', 'cnt', `×${s.count}`));
            if (def) { const st = g.statusOf(def); if (st !== 'legal') b.append(statusBadge(st)); }
            b.title = def ? `${def.name} · ${g.statusLabel(def)} · ${def.versteckbar ? 'versteckbar' : 'nicht versteckbar'}` : s.id;
            b.addEventListener('click', () => { selected = selected === i ? null : i; redraw(); });
          }
          invGrid.append(b);
        }
        left.append(invGrid);
        const selSlot = selected !== null ? g.save.inventory[selected] : null;
        const selDef = selSlot ? g.itemDef(selSlot.id) : null;
        const selInfo = h('div', 'small-text muted');
        selInfo.style.marginTop = '8px';
        selInfo.innerHTML = selDef ? `Ausgewählt: <b>${esc(selDef.name)}</b> ${statusPill(g.statusOf(selDef))} · ${selDef.versteckbar ? 'Klicke rechts auf ein Versteck.' : '<b>Nicht versteckbar!</b>'}` : 'Kein Item ausgewählt.';
        left.append(selInfo);
        const right = h('div');
        right.append(h('div', 'small-text', '<b>Verstecke</b> (Klick auf leeren Platz = einlagern, Klick auf Item = herausnehmen)'));
        const hideList = h('div', 'hide-list');
        for (const hd of g.hideDefs()) {
          const slots = g.hideSlots(hd.id);
          const risk = g.hideRisk(hd.id);
          const card = h('div', 'hide-card');
          const head = h('div', 'row between');
          head.innerHTML = `<b>${esc(hd.name)}</b><span class="pill ${risk > 0.2 ? 'bad' : risk > 0.12 ? 'warn' : 'ok'}">Risiko ${Math.round(risk * 100)} %</span>`;
          card.append(head, h('div', 'small-text muted', hd.desc));
          const grid = h('div', 'inv-grid hide-grid');
          for (let i = 0; i < hd.slots; i++) {
            const s = slots[i];
            const b = h('button', 'slot' + (!s ? ' empty' : '')); b.type = 'button';
            if (s) {
              const def = g.itemDef(s.id);
              b.append(iconEl(def, 34));
              if (s.count > 1) b.append(h('span', 'cnt', `×${s.count}`));
              if (def) { const st = g.statusOf(def); if (st !== 'legal') b.append(statusBadge(st)); }
              b.title = `${def?.name || s.id} herausnehmen`;
              b.addEventListener('click', () => { g.hideTake(hd.id, i); app.refreshHud(); redraw(); });
            } else {
              b.title = 'Hier verstecken';
              b.addEventListener('click', () => {
                if (selected === null) { app.toast('Wähle zuerst links ein Item aus.', 'info'); return; }
                if (g.hidePut(hd.id, selected)) { selected = null; app.refreshHud(); redraw(); }
              });
            }
            grid.append(b);
          }
          card.append(grid);
          hideList.append(card);
        }
        right.append(hideList);
        layout.append(left, right);
        wrap.append(layout);
        ctx.setBody(wrap);
        closeFoot(ctx, [h('span', 'small-text muted', `Illegale Items sichtbar: ${g.visibleIllegal().length} · Heat: ${Math.round(g.save.map.heat)}`)]);
      };
      redraw();
    },
  });
}

// ================================================================== SETTINGS
export function openSettingsModal(app: App): void {
  app.openModal({
    title: 'Einstellungen', subtitle: 'UI-Skalierung, Schriftgröße, Farbenblind-Modus & Tastenbelegung', size: 'wide', kind: 'settings',
    build: (ctx) => {
      const redraw = () => {
        const s = getSettings();
        const wrap = h('div');
        const grid = h('div', 'settings-grid');
        const left = h('div');
        left.append(h('h3', '', '🖥 Darstellung'));
        const scaleRow = h('div', 'setting-row');
        const scaleVal = h('b', '', `${Math.round(s.uiScale * 100)} %`);
        const scale = h('input'); scale.type = 'range'; scale.min = '80'; scale.max = '135'; scale.step = '5'; scale.value = String(Math.round(s.uiScale * 100));
        scale.addEventListener('input', () => { saveSettings({ uiScale: Number(scale.value) / 100 }); scaleVal.textContent = `${scale.value} %`; });
        scaleRow.append(h('span', '', 'UI-Skalierung'), scale, scaleVal);
        const fontRow = h('div', 'setting-row');
        const fontVal = h('b', '', `${s.fontSize} px`);
        const font = h('input'); font.type = 'range'; font.min = '12'; font.max = '22'; font.step = '1'; font.value = String(s.fontSize);
        font.addEventListener('input', () => { saveSettings({ fontSize: Number(font.value) }); fontVal.textContent = `${font.value} px`; });
        fontRow.append(h('span', '', 'Schriftgröße'), font, fontVal);
        const cbRow = h('div', 'setting-row');
        const cb = h('select', 'input');
        cb.innerHTML = `<option value="none">Aus</option><option value="deuteranopia">Deuteranopie (Rot-Grün)</option><option value="protanopia">Protanopie (Rot-Grün)</option><option value="tritanopia">Tritanopie (Blau-Gelb)</option>`;
        cb.value = s.colorblind;
        cb.addEventListener('change', () => { saveSettings({ colorblind: cb.value }); app.toast('Farbenblind-Modus angepasst.', 'info'); });
        cbRow.append(h('span', '', 'Farbenblind-Modus'), cb);
        left.append(scaleRow, fontRow, cbRow);
        const preview = h('div', 'settings-preview');
        preview.innerHTML = `<div class="preview-panel"><b>Vorschau</b><div class="row"><span class="pill ok">✓ Legal</span><span class="pill warn">⚠ Geduldet</span><span class="pill bad">⛔ Illegal</span></div><div class="track"><i style="width:64%"></i></div><div class="small-text">So sieht dein HUD mit den aktuellen Einstellungen aus.</div></div>`;
        left.append(h('h3', '', '👁 Vorschau'), preview);
        const right = h('div');
        right.append(h('h3', '', '⌨ Tastenbelegung'));
        const kbList = h('div', 'keybind-list');
        for (const action of Object.keys(DEFAULT_KEYBINDS)) {
          const row = h('div', 'keybind-row');
          row.append(h('span', '', KEYBIND_LABELS[action] || action));
          const b = button(keyLabel(s.keybinds[action] || DEFAULT_KEYBINDS[action]), 'btn small keybind-btn', () => {
            b.textContent = 'Drücke Taste …';
            const handler = (e: KeyboardEvent) => {
              e.preventDefault(); e.stopPropagation();
              if (e.code !== 'Escape') saveSettings({ keybinds: { [action]: e.code } });
              redraw();
            };
            window.addEventListener('keydown', handler, { once: true, capture: true });
          });
          row.append(b);
          kbList.append(row);
        }
        right.append(kbList);
        right.append(button('↺ Standard wiederherstellen', 'btn ghost small', () => {
          saveSettings({ uiScale: DEFAULT_SETTINGS.uiScale, fontSize: DEFAULT_SETTINGS.fontSize, colorblind: DEFAULT_SETTINGS.colorblind, keybinds: { ...DEFAULT_KEYBINDS } });
          app.toast('Einstellungen zurückgesetzt.', 'info'); redraw();
        }));
        right.append(h('p', 'small-text muted', 'Bewegung: WASD / Pfeiltasten (fest). Alle anderen Aktionen kannst du frei belegen. Auf iPhone & iPad steuerst du mit dem linken Stick und den Buttons rechts. Einstellungen werden lokal gespeichert.'));
        grid.append(left, right);
        wrap.append(grid);
        ctx.setBody(wrap);
        closeFoot(ctx);
      };
      redraw();
    },
  });
}
export function openQuestsModal(app: App): void { openInventoryModal(app, 'quests'); }
export function openAchievementsModal(app: App): void { openInventoryModal(app, 'achievements'); }

// ================================================================== LORE
export function openLoreModal(app: App, kind: 'radio' | 'newspaper' | 'note', entry: LoreEntry): void {
  app.openModal({
    title: kind === 'radio' ? '📻 Radio-Durchsage' : kind === 'newspaper' ? '📰 Zeitung' : '📝 Wandzettel',
    subtitle: kind === 'note' ? 'Lore & Hinweise' : kind === 'radio' ? 'Aus dem Gefängnisradio' : 'Aus der Anstaltsbibliothek',
    size: 'narrow',
    build: (ctx) => {
      const wrap = h('div');
      if (kind === 'newspaper') {
        wrap.innerHTML = `<div class="lore-headline">${esc(entry.headline || entry.title || 'Extrablatt')}</div><div class="lore-byline">${esc(entry.title || '')} · ${esc(entry.issue || '')}</div><div class="lore-text">${esc(entry.text)}</div>`;
      } else if (kind === 'radio') {
        wrap.innerHTML = `<div class="lore-byline">📡 ${esc(entry.station || 'Radio')}</div><div class="lore-text">„${esc(entry.text)}“</div>`;
      } else {
        wrap.innerHTML = `<div class="lore-headline">${esc(entry.title || 'Zettel')}</div><div class="lore-byline">Gefunden im Gefängnis · gelesen ${app.game?.save.notesRead.length || 0}/${app.data.lore.notes.length}</div><div class="lore-text">${esc(entry.text)}</div>`;
      }
      ctx.setBody(wrap);
      closeFoot(ctx);
    },
  });
}

// ================================================================== PAUSE
export function openPauseModal(app: App): void {
  app.openModal({
    title: 'Pause', subtitle: app.game ? `${app.game.map.name} · Tag ${app.game.save.day}, ${fmtClock(app.game.save.minutes)} Uhr` : '',
    build: (ctx) => {
      const redraw = () => {
        const g = app.game; if (!g) return;
        const wrap = h('div');
        const grid = h('div', 'pause-grid');
        const items: [string, string, () => void][] = [
          ['▶ Weiterspielen', 'btn primary', () => ctx.close()],
          ['🎒 Inventar & Werte (I)', 'btn', () => { ctx.close(); openInventoryModal(app); }],
          ['🔧 Craften (C)', 'btn', () => { ctx.close(); openCraftModal(app); }],
          ['🗺 Karte (M)', 'btn', () => { ctx.close(); openMapModal(app, 'map'); }],
          ['📋 Ausbruchsplan', 'btn', () => { ctx.close(); openPlanModal(app); }],
          [`📜 Quest-Log (${keyLabel(getSettings().keybinds.quests)})`, 'btn', () => { ctx.close(); openQuestsModal(app); }],
          [`🏆 Achievements (${keyLabel(getSettings().keybinds.achievements)})`, 'btn', () => { ctx.close(); openAchievementsModal(app); }],
          [`🙈 Verstecke (${keyLabel(getSettings().keybinds.hide)})`, 'btn', () => { ctx.close(); openHideModal(app); }],
          [`⚙ Einstellungen (${keyLabel(getSettings().keybinds.settings)})`, 'btn', () => { ctx.close(); openSettingsModal(app); }],
          ['❓ Hilfe & Steuerung', 'btn', () => { openHelpModal(app); }],
          [audio.muted ? '🔇 Sound: Aus' : '🔊 Sound: An', 'btn', () => { app.toggleSound(); redraw(); }],
          ['💾 Jetzt speichern', 'btn', () => { void app.saveNow(true); redraw(); }],
          ['🏆 Bestenliste', 'btn', () => { openLeaderboardModal(app, g.map.id); }],
          ['🚪 Gefängnis wechseln', 'btn', () => { ctx.close(); void app.leaveToMenu(); }],
          ['⏻ Abmelden', 'btn danger', () => { ctx.close(); void app.logout(); }],
          ['🏠 Hauptmenü', 'btn ghost', () => { ctx.close(); void app.leaveToMenu(); }],
        ];
        for (const [label, cls, fn] of items) grid.append(button(label, cls, fn));
        wrap.append(grid);
        const info = h('p', 'small-text muted');
        info.style.marginTop = '12px';
        info.innerHTML = `Angemeldet als <b>${esc(app.user?.username || '?')}</b> · Autosave alle 8 Sekunden und bei wichtigen Aktionen. Dein Fortschritt bleibt mit dem Konto verbunden – du kannst jederzeit zurückkehren und nach einer Flucht endlos weiterspielen.`;
        wrap.append(info);
        ctx.setBody(wrap);
        ctx.setFooter(null);
      };
      redraw();
    },
  });
}

// ================================================================== HELP
export function openHelpModal(app: App): void {
  app.openModal({
    title: 'Hilfe & Steuerung', subtitle: 'Alles, was du über das Ausbrechen wissen musst', size: 'wide',
    build: (ctx) => {
      const wrap = h('div');
      const tips = app.data.lore.tips;
      wrap.innerHTML = `
        <div class="help-grid">
          <div>
            <h3 style="margin-top:0">🎮 Steuerung</h3>
            <table class="key-table">
              <tr><td><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> / Pfeiltasten</td><td>Bewegen</td></tr>
              <tr><td><kbd>${esc(keyLabel(getSettings().keybinds.run))}</kbd> halten</td><td>Rennen (verbraucht Ausdauer, Wachen hören Schritte)</td></tr>
              <tr><td><kbd>${esc(keyLabel(getSettings().keybinds.interact))}</kbd></td><td>Benutzen, reden, durchsuchen, Route ausführen</td></tr>
              <tr><td><kbd>${esc(keyLabel(getSettings().keybinds.attack))}</kbd></td><td>Angreifen (Nahkampf; Waffen im Inventar zählen automatisch)</td></tr>
              <tr><td><kbd>${esc(keyLabel(getSettings().keybinds.inventory))}</kbd></td><td>Charakter, Inventar, Quest-Log &amp; Achievements</td></tr>
              <tr><td><kbd>${esc(keyLabel(getSettings().keybinds.craft))}</kbd></td><td>Werkstatt &amp; Crafting (${app.data.recipes.length} Rezepte)</td></tr>
              <tr><td><kbd>${esc(keyLabel(getSettings().keybinds.map))}</kbd></td><td>Vollbildkarte &amp; Ausbruchsplan (Zoom, Marker, Route zeichnen)</td></tr>
              <tr><td><kbd>${esc(keyLabel(getSettings().keybinds.quests))}</kbd></td><td>Quest-Log (${app.data.quests.length} Aufträge)</td></tr>
              <tr><td><kbd>${esc(keyLabel(getSettings().keybinds.achievements))}</kbd></td><td>Achievements (${app.data.achievements.length} Erfolge)</td></tr>
              <tr><td><kbd>${esc(keyLabel(getSettings().keybinds.hide))}</kbd></td><td>Verstecke verwalten</td></tr>
              <tr><td><kbd>${esc(keyLabel(getSettings().keybinds.settings))}</kbd></td><td>Einstellungen (UI-Skalierung, Schrift, Farbenblind, Tasten)</td></tr>
              <tr><td><kbd>ESC</kbd></td><td>Pause / Modal schließen</td></tr>
            </table>
            <p class="small-text touch-help-note"><b>iPhone &amp; iPad:</b> Linken Stick zum Bewegen ziehen. Rechts tippst du <b>E</b> (Benutzen/Reden), <b>Angriff</b> und <b>Rennen</b> (an/aus). Die Buttons oben öffnen Inventar, Crafting, Karte, Quests, Erfolge und Pause; die Hotbar-Slots sind antippbar.</p>
            <h3>🗓 Tagesplan</h3>
            <p class="small-text">Jede Map hat einen eigenen Tagesplan: Wecken, Frühstück, Appell, Arbeitszeit, Mittagessen, Hofgang, Freizeit, Duschen, Zellenkontrolle, Abendessen, Nachtruhe. Die Uhr läuft oben links mit (1 reale Sekunde = 4 Spielminuten).
            <b>Arbeiten</b> bringt Geld (3 Schichten pro Tag), <b>Essen</b> gibt es nur zu den Mahlzeiten, beim <b>Appell</b> stehst du am Appellplatz, und bei der <b>Zellenkontrolle</b> wird Schmuggelware im Inventar beschlagnahmt – im Versteck deines Schreibtisches bleibt sie sicher.</p>
            <h3>💡 Tipps</h3>
            <ul class="onboard-list">${tips.slice(0, 10).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
          </div>
          <div>
            <h3 style="margin-top:0">🚨 Heat, Wachen &amp; Einzelhaft</h3>
            <p class="small-text">Wachen haben Sichtkegel, Hörradius, Misstrauensanzeige (<b>?</b> und <b>!</b>), Suchverhalten und Funkmeldungen. Höhere Ränge (Rekrut, Wärter, Oberwärter, Hauptwächter, Direktor) sehen weiter. Gesperrte Bereiche, Nachtruhe außerhalb der Zelle, Schlägereien, Diebstahl und Schmuggeln erregen Verdacht. Ist die Aufmerksamkeit voll, beginnt die <b>Verfolgung</b>: Lauf los oder wehr dich. Erwischt sie dich, gibt es <b>Einzelhaft</b>, Zeitstrafe, Geldstrafe und deine Schmuggelware ist weg. Heat sinkt mit der Zeit, beim Duschen, beim Appell und durch Bestechung von Wachen (im Dialog).</p>
            <h3>⛔ Legal, geduldet, illegal</h3>
            <p class="small-text">Jedes Item hat einen Status: <b>Legal</b> (frei tragbar), <b>Geduldet</b> (nur in der Zelle oder zu bestimmten Zeiten) oder <b>Illegal</b> (Beschlagnahmung, Heat, Einzelhaft). Kontrollen gibt es bei der <b>Zellenkontrolle</b>, beim <b>Duschen</b> (Metalldetektor), am <b>Eingang zu Besuchsraum und Kantine</b> sowie bei <b>Verdacht</b> (hoher Heat). Sichtbar getragene illegale Items lösen Alarm aus, sobald eine Wache dich sieht. Verstecke: Matratze, Lüftungsschacht, Poster, Toilette, Hof und bei Kumpeln – jedes mit Entdeckungsrisiko. Händler und Banden verlangen für illegale Ware Aufschlag.</p>
            <h3>📜 Aufträge, 🏆 Achievements &amp; 🧑‍🤝‍🧑 NPCs</h3>
            <p class="small-text">Über ${app.data.quests.length} Aufträge in 7 Typen (Hauptquests, Nebenquests, Banden-, Wachen- und Tagesaufträge, versteckte Aufträge, Ketten mit Entscheidungen) mit Auftraggeber, Schritten, optionalem Zeitlimit, Belohnung und Scheitern-Folgen. Entscheidungen verändern Ruf und Geschichte. ${app.data.achievements.length} Achievements mit Pop-up, Fortschritt und Prozentanzeige werden im Konto gespeichert. ${app.data.npcs.length} benannte NPCs in 5 Anstalten mit Tagesplan, Aussehen, Mini-Geschichte, Beziehungen, Gerüchten, Banden und Zufallsereignissen.</p>
            <h3>🛠 Werkzeuge &amp; Fluchtwege</h3>
            <p class="small-text">Jede Map hat <b>8 Fluchtwege</b>. Öffne mit <kbd>M</kbd> den <b>Ausbruchsplan</b>, wähle eine Route und folge den Schritten im HUD. Voraussetzungen (Gegenstände, Geld) werden beim Abschluss der nächsten Aktion verbraucht. Manche Schritte brauchen Werkzeuge (Löffel-Schaufel, Säge, Schraubendreher, Drahtschneider …) oder Ablenkungen mit Zeitfenster (Feueralarm, Lawine, Sandsturm, Sturmglocke). Ist die Ablenkung abgelaufen, muss sie neu ausgelöst werden.</p>
            <h3>🎒 Inventar, Crafting &amp; Zelle</h3>
            <p class="small-text">12 Slots. Kisten, Spinde, Kisten, Fässer und fremde Betten/Schränke kannst du einmal pro Tag durchsuchen. Rezepte kombinieren Materialien zu Werkzeugen, Fluchtmitteln, Waffen, Verkleidung, Medizin &amp; Essen, Dekoration und Elektronik. Am Schreibtisch deiner Zelle richtest du Poster, Fahne, Teppich, Pflanze und Tischdeko ein und lagerst Schmuggelware im Versteck. Trainiere an Hantelbank, Laufband, Büchern und in der Krankenstation.</p>
            <h3>♾ Endlos spielen</h3>
            <p class="small-text">Nach jeder Flucht kannst du <b>endlos weiterspielen</b>: Du wachst am nächsten Morgen wieder in deiner Zelle auf und probierst den nächsten der 8 Wege – oder lässt dich in ein anderes Gefängnis verlegen. Jede Flucht landet in der Bestenliste. Dein Spielstand wird automatisch gespeichert – online im Konto, in der iOS-App lokal auf dem Gerät.</p>
          </div>
        </div>`;
      ctx.setBody(wrap);
      closeFoot(ctx);
    },
  });
}

// ================================================================== LEADERBOARD
export function openLeaderboardModal(app: App, startMap: string = 'alle'): void {
  let scope: string = startMap || 'alle';
  app.openModal({
    title: '🏆 Bestenliste', subtitle: 'Die schnellsten Fluchten der Anstalten', size: 'wide',
    build: (ctx) => {
      let entries: { name: string; mapId: string; routeId: string; seconds: number; createdAt: number }[] = [];
      let loading = true; let error = '';
      const wrap = h('div');
      const tabs = h('div', 'modal-tabs');
      wrap.append(tabs);
      const content = h('div');
      wrap.append(content);
      ctx.setBody(wrap); closeFoot(ctx);
      const load = async () => {
        loading = true; error = ''; renderContent();
        try {
          const res = await api.getEscapes(scope === 'alle' ? undefined : scope);
          entries = res.entries;
        } catch (e) { error = e instanceof ApiError ? e.message : 'Bestenliste konnte nicht geladen werden.'; }
        loading = false; renderContent();
      };
      const renderContent = () => {
        tabs.innerHTML = '';
        const tabDefs: [string, string][] = [['alle', 'Neueste Fluchten'], ...app.data.mapsIndex.order.map((id) => [id, app.data.maps.get(id)?.short.split('·')[0].trim() || id] as [string, string])];
        for (const [id, label] of tabDefs) {
          tabs.append(button(label, 'tab-btn' + (scope === id ? ' active' : ''), () => { scope = id; void load(); }));
        }
        if (loading) { content.innerHTML = '<p class="small-text muted">Lade Bestenliste …</p>'; return; }
        if (error) { content.innerHTML = `<p class="form-error">${esc(error)}</p>`; return; }
        const rows = entries;
        if (!rows.length) { content.innerHTML = '<p class="small-text muted">Noch keine Fluchten eingetragen. Sei der Erste, der ausbricht – die Bestenliste wartet!</p>'; return; }
        const table = h('table', 'board-table');
        const head = h('thead');
        head.innerHTML = `<tr><th>#</th><th>Häftling</th><th>Gefängnis</th><th>Route</th><th>Zeit</th><th>Datum</th></tr>`;
        table.append(head);
        const body = h('tbody');
        rows.forEach((e, i) => {
          const map = app.data.maps.get(e.mapId);
          const route = map?.routes.find((r) => r.id === e.routeId);
          const tr = h('tr', app.user && e.name === app.user.username ? 'me' : '');
          const dt = new Date(e.createdAt).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
          tr.innerHTML = `<td>${i + 1}</td><td>${esc(e.name)}</td><td>${esc(map?.short.split('·')[0].trim() || e.mapId)}</td><td>${esc(route?.title || e.routeId)}</td><td><b>${fmtDuration(e.seconds)}</b></td><td>${dt}</td>`;
          body.append(tr);
        });
        table.append(body);
        content.innerHTML = ''; content.append(table);
      };
      void load();
    },
  });
}

// ================================================================== JAIL
export function openJailModal(app: App, info: JailInfo): void {
  let remaining = info.seconds;
  let timer = 0;
  let handle: { close(): void } | null = null;
  app.openModal({
    title: info.solitary ? '⛓️ Einzelhaft' : '🚨 Einzelhaft', subtitle: info.solitary ? (info.reason || 'Strafe') : 'Erwischt!', size: 'narrow', closable: false,
    onClose: () => { window.clearInterval(timer); },
    build: (ctx) => {
      const wrap = h('div', 'jail-panel');
      const lost = info.lostItems.length ? info.lostItems.join(', ') : 'keine Schmuggelware gefunden';
      wrap.innerHTML = `<div class="jail-icon">⛓️</div><h2>${info.solitary ? 'Einzelhaft' : 'Erwischt!'}</h2>
        <p><b>${esc(info.guardName)}</b> ${info.solitary ? `hat dich erwischt: ${esc(info.reason || 'Verstoß gegen die Anstaltsregeln')}. Du verbringst 3 Stunden in Einzelhaft.` : 'hat dich geschnappt. Du verbringst die nächsten Stunden in Einzelhaft – die Uhr läuft weiter (2 Stunden).'}</p>
        <p class="small-text">Beschlagnahmt: <b>${esc(lost)}</b><br>Geldstrafe: <b>${info.moneyLost} $</b> · Heat zurückgesetzt auf ${info.solitary ? 20 : 15} · Du wachst in deiner Zelle auf.</p>
        <div class="jail-count" id="jail-count">${remaining}</div>
        <div class="small-text muted">Sekunden, bis du zurück in der Zelle bist …</div>`;
      ctx.setBody(wrap); ctx.setFooter(null);
      timer = window.setInterval(() => {
        remaining -= 1;
        const el = document.getElementById('jail-count');
        if (el) el.textContent = String(Math.max(0, remaining));
        if (remaining <= 0) {
          window.clearInterval(timer);
          ctx.close();
          app.toast('Einzelhaft beendet. Benimm dich diesmal besser … oder sei schlauer.', 'info');
          app.refreshHud();
        }
      }, 1000);
      void handle;
    },
  });
  void handle;
}

// ================================================================== ESCAPE
export function openEscapeModal(app: App, info: EscapeInfo): void {
  const g = app.game;
  if (!g) return;
  void api.postEscape(info.mapId, info.route.id, info.seconds).catch(() => { /* leaderboard entry is optional */ });
  app.openModal({
    title: '🎉 Ausbruch geschafft!', subtitle: `${info.mapName} · ${info.route.title}`, closable: false,
    build: (ctx) => {
      const wrap = h('div', 'big-result');
      const total = g.save.escapedByMap[info.mapId]?.length || 0;
      wrap.innerHTML = `<div class="br-title">FREIHEIT!</div>
        <div class="br-sub">${esc(info.route.title)} ${info.firstTime ? '· zum ersten Mal geschafft!' : '· erneut geschafft!'}</div>
        <div class="br-text">${esc(info.route.ending)}</div>
        <div class="result-stats">
          <div class="result-stat">Fluchtzeit<b>${fmtDuration(info.seconds)}</b></div>
          <div class="result-stat">Tag<b>${info.day}</b></div>
          <div class="result-stat">Gefängnis<b>${total}/${g.map.routes.length} Wege</b></div>
          <div class="result-stat">Fluchten gesamt<b>${g.save.totalEscapes}</b></div>
        </div>
        <p class="small-text muted">Endlos-Modus: Du kannst direkt weiter nach dem nächsten Weg suchen. Die Anstalt sammelt dich am nächsten Morgen wieder ein – mit vollem Inventar, vollen Werten und jeder Menge neuer Ideen. Andere Routen warten schon.</p>
        <p class="small-text muted">Route „${esc(info.route.title)}“ ist als geschafft markiert. Im Ausbruchsplan (M) kannst du sie zurücksetzen und erneut versuchen.</p>`;
      const foot = h('div', 'row');
      foot.style.width = '100%';
      foot.style.justifyContent = 'center';
      foot.append(
        button('♾ Endlos weiterspielen', 'btn primary', () => { ctx.close(); g.continueAfterEscape(); app.runAfterEscape(); }),
        button('🗺 Andere Karte wählen', 'btn', () => { ctx.close(); g.continueAfterEscape(); void app.leaveToMenu(); }),
        button('🏆 Bestenliste', 'btn ghost', () => { openLeaderboardModal(app, info.mapId); }),
      );
      ctx.setBody(wrap); ctx.setFooter(foot);
    },
  });
}

// ================================================================== CONFIRM / INTRO
export function openConfirmModal(app: App, opts: { title: string; text: string; confirmLabel: string; danger?: boolean; onConfirm: () => void }): void {
  app.openModal({
    title: opts.title, size: 'narrow',
    build: (ctx) => {
      const wrap = h('p', 'small-text');
      wrap.style.fontSize = '13.5px'; wrap.style.lineHeight = '1.6';
      wrap.textContent = opts.text;
      const foot = h('div', 'row');
      foot.style.width = '100%'; foot.style.justifyContent = 'flex-end';
      foot.append(button('Abbrechen', 'btn ghost', () => ctx.close()), button(opts.confirmLabel, 'btn ' + (opts.danger ? 'danger' : 'primary'), () => { ctx.close(); opts.onConfirm(); }));
      ctx.setBody(wrap); ctx.setFooter(foot);
    },
  });
}

export function openIntroModal(app: App): void {
  const g = app.game; if (!g) return;
  app.openModal({
    title: app.data.lore.intro.title, subtitle: 'Willkommen im Gefängnisalltag',
    build: (ctx) => {
      const wrap = h('div');
      wrap.innerHTML = `<div class="lore-text">${esc(app.data.lore.intro.text)}</div>
        <ul class="onboard-list">
          <li><b>Bewegen:</b> <kbd>WASD</kbd> / Pfeiltasten, <kbd>Shift</kbd> rennen. <b>Benutzen/Rede:</b> <kbd>E</kbd>. <b>Angreifen:</b> <kbd>Leertaste</kbd>.</li>
          <li><b>Alltag:</b> Arbeite in der Werkstatt/Wäscherei (Geld), iss zu den Mahlzeiten, sei beim Appell am Platz und schlafe nachts in deiner Zelle.</li>
          <li><b>Fluchtplan:</b> Drücke <kbd>M</kbd>, öffne den <b>Ausbruchsplan</b> und wähle einen von 8 Wegen. Das HUD zeigt die nächsten Schritte.</li>
          <li><b>Basteln:</b> <kbd>C</kbd> öffnet ${app.data.recipes.length} Rezepte in 7 Kategorien. Kisten, Spinde, Fässer und fremde Betten findest du in allen Räumen.</li>
          <li><b>Vorsicht:</b> Gesperrte Bereiche, Nachtruhe außerhalb der Zelle und Schmuggelware bei Zellenkontrollen bringen dich in Einzelhaft.</li>
        </ul>`;
      ctx.setBody(wrap);
      const foot = h('div', 'row');
      foot.style.width = '100%'; foot.style.justifyContent = 'flex-end';
      foot.append(button("Los geht's! ▶", 'btn primary', () => {
        ctx.close();
        g.save.introSeen = true;
        app.toast('Tipp: Drücke M für Karte & Ausbruchsplan. Viel Erfolg!', 'info');
        g.hooks.autosave();
      }));
      ctx.setFooter(foot);
    },
  });
}

export function routeTitleOf(app: App, routeId: string): string {
  for (const m of app.data.maps.values()) { const r: RouteDef | undefined = m.routes.find((x) => x.id === routeId); if (r) return r.title; }
  return routeId;
}
