// Pesate in automatico, anche ad app chiusa (Android): ogni ~15 minuti il telefono legge da Health Connect
// le misure del corpo degli ultimi 6 giorni e, se sono cambiate, le manda a Meridian (rpc hc_push con la chiave
// di questo telefono). Così il cliente si pesa con Starfit (o un'altra bilancia che scrive in Health Connect) e basta.
import { Platform } from 'react-native';
import * as FS from 'expo-file-system/legacy';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import { readBody } from './health';

export const TASK = 'meridian-bilancia';
const CFG = (FS.documentDirectory || '') + 'bgsync.json';
type Cfg = { key: string; sb: string; anon: string; sig?: string; lastW?: string; at?: string; err?: string; n?: number; hb?: string; hbErr?: string; bg?: boolean; sent?: string; w?: { v: number; at: string; src: string; day: string } };
// Sei giorni: chi resta col telefono spento qualche giorno non perde le pesate. Con il segno di vita fanno 7 righe, il massimo accettato da hc_push.
const DAYS = 6, HB_MS = 55 * 60e3;

async function load(): Promise<Cfg | null> { try { return JSON.parse(await FS.readAsStringAsync(CFG)); } catch { return null; } }
async function store(c: Cfg) { await FS.writeAsStringAsync(CFG, JSON.stringify(c)); }

// Una passata: legge, confronta con l'ultimo invio, manda solo se c'è qualcosa di nuovo.
// Anche senza pesate nuove, circa ogni ora manda un segno di vita (riga hb, con l'eventuale problema): così Meridian sa
// distinguere «non si è pesato» da «il telefono ha smesso di controllare» e la scheda lo scrive.
let running: Promise<Out> | null = null;
type Out = { sent: number; days: number; bg: boolean; err?: string; fail?: boolean };
export function runOnce(why: string): Promise<Out> {
  // al massimo 90 s: una lettura o una rete appese non devono bloccare le passate dopo né il lavoro di Android
  const cut = new Promise<Out>(r => setTimeout(() => r({ sent: 0, days: 0, bg: false, err: 'tempo scaduto', fail: true }), 90e3));
  if (!running) running = Promise.race([pass(why), cut]).finally(() => { running = null; });
  return running;
}
async function pass(why: string): Promise<Out> {
  const c = await load();
  if (!c?.key) return { sent: 0, days: 0, bg: false, err: 'non attivo' };
  const now = new Date().toISOString();
  try {
    const r = await readBody(DAYS);
    const days = r.days.filter(d => d.weight || d.fat || d.lean || d.water || d.bone || d.bmr);
    const prob = !r.granted ? 'manca il permesso di leggere il peso in Health Connect'
      : !r.bg ? 'manca «accesso in background» in Health Connect: ad app chiusa le pesate non arrivano'
      : r.err ? 'Health Connect non fa leggere il peso (' + r.err + ')' : '';
    const sig = JSON.stringify(days), fresh = days.length > 0 && sig !== c.sig;
    const last = days.filter(d => d.weight).pop();
    const w = last ? { v: last.weight!, at: last.weightAt || '', src: last.weightSrc || '', day: last.day } : c.w;
    const beat = !c.hb || Date.now() - new Date(c.hb).getTime() > HB_MS || (c.hbErr || '') !== prob;
    if (!fresh && !beat) { await store({ ...c, at: now, err: prob, bg: r.bg, w }); return { sent: 0, days: days.length, bg: r.bg, err: prob || undefined }; }
    const res = await fetch(`${c.sb}/rest/v1/rpc/hc_push`, {
      method: 'POST', headers: { apikey: c.anon, authorization: 'Bearer ' + c.anon, 'content-type': 'application/json' },
      body: JSON.stringify({ p_key: c.key, p_days: [{ hb: 1, err: prob }, ...(fresh ? days : [])] }),
    });
    if (!res.ok) { const t = await res.text(); await store({ ...c, at: now, bg: r.bg, w, err: `${res.status} ${t.slice(0, 120)}` }); return { sent: 0, days: days.length, bg: r.bg, err: t.slice(0, 120), fail: true }; }
    const n = Number(await res.json()) || 0;
    // avviso solo per una pesata nuova arrivata ad app chiusa
    const lw = last ? `${last.day}:${last.weight}` : '';
    if (why === 'bg' && fresh && lw && lw !== c.lastW && c.sig) {
      Notifications.scheduleNotificationAsync({ content: { title: 'Pesata ricevuta', body: `${String(last!.weight).replace('.', ',')} kg${last!.fat ? ` · grasso ${String(last!.fat).replace('.', ',')}%` : ''}: è già in Meridian.` }, trigger: null }).catch(() => null);
    }
    await store({ ...c, sig: fresh ? sig : c.sig, lastW: lw || c.lastW, at: now, hb: now, hbErr: prob, err: prob, bg: r.bg, w, sent: fresh ? now : c.sent, n: (c.n || 0) + n });
    return { sent: n, days: days.length, bg: r.bg, err: prob || undefined };
  } catch (e: any) {
    await store({ ...c, at: now, err: String(e?.message || e).slice(0, 160) }).catch(() => null);
    return { sent: 0, days: 0, bg: false, err: String(e?.message || e), fail: true };
  }
}

// Va definito appena parte il JS (index.ts), anche quando Android avvia l'app solo per il lavoro in background.
if (Platform.OS === 'android') {
  TaskManager.defineTask(TASK, async () => {
    const r = await runOnce('bg');
    console.log('[starfit] passata ad app chiusa', JSON.stringify(r));
    return r.fail ? BackgroundTask.BackgroundTaskResult.Failed : BackgroundTask.BackgroundTaskResult.Success;
  });
}

export async function enable(key: string, sb: string, anon: string) {
  if (Platform.OS !== 'android') return { ok: false, error: 'solo Android' };
  if (running) await running.catch(() => null); // una passata in corso riscriverebbe la chiave vecchia
  const old = await load();
  await store({ ...(old && old.key === key ? old : {}), key, sb, anon });
  const st = await BackgroundTask.getStatusAsync();
  if (st !== BackgroundTask.BackgroundTaskStatus.Available) return { ok: false, error: 'background non disponibile su questo telefono' };
  if (!(await TaskManager.isTaskRegisteredAsync(TASK))) await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 });
  const r = await runOnce('fg');
  return { ok: true, ...r };
}
export async function disable() {
  if (running) await running.catch(() => null);
  try { await FS.deleteAsync(CFG, { idempotent: true }); } catch {}
  try { if (await TaskManager.isTaskRegisteredAsync(TASK)) await BackgroundTask.unregisterTaskAsync(TASK); } catch {}
  return { ok: true };
}
export async function status() {
  const c = await load();
  const reg = Platform.OS === 'android' ? await TaskManager.isTaskRegisteredAsync(TASK).catch(() => false) : false;
  return { ok: true, on: !!c?.key && reg, at: c?.at || '', err: c?.err || '', n: c?.n || 0, bg: c?.bg, w: c?.w || null, sent: c?.sent || '' };
}
