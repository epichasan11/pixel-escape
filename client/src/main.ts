// Entry point: load all content from /data, then start the app.
import { loadData } from './data';
import { App } from './ui';

const boot = document.getElementById('app');

async function main(): Promise<void> {
  if (!boot) return;
  try {
    const data = await loadData();
    const app = new App(data);
    // expose a tiny debug handle for automated smoke tests (harmless in production)
    (window as any).__pixelEscape = app;
    await app.init();
  } catch (err) {
    console.error('[boot]', err);
    const msg = err instanceof Error ? err.message : String(err);
    const auth = document.getElementById('screen-auth');
    if (auth) {
      auth.classList.remove('hidden');
      auth.innerHTML = `<div class="auth-wrap"><div class="auth-card" style="max-width:520px"><h2>PIXEL ESCAPE konnte nicht gestartet werden</h2><p class="small-text">${msg}</p><p class="small-text muted">Bitte lade die Seite neu. Wenn der Fehler bleibt, prüfe, ob der Server läuft und alle Dateien unter <code>/data</code> erreichbar sind.</p></div></div>`;
    }
  }
}
void main();
