// Pesate in automatico, anche ad app chiusa (Android): ogni ~15 minuti il telefono legge da Health Connect
// le misure del corpo degli ultimi 3 giorni e, se sono cambiate, le manda a Meridian (rpc hc_push con la chiave
// di questo telefono). Così il cliente si pesa con Starfit (o un'altra bilancia che scrive in Health Connect) e basta.
import { Platform } from 'react-native';
import * as FS from 'expo-file-system/legacy';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import { readBody } from './health';

export const TASK = 'meridian-bilancia';
const CFG = (FS.documentDirectory || '') + 'bgsync.json';
type Cfg = { key: string; sb: string; anon: string; sig?: string; lastW?: string; at?: string; err?: string; n?: number };

async function load(): Promise<Cfg | null> { try { return JSON.parse(await FS.readAsStringAsync(CFG)); } catch { return null; } }
async function store(c: Cfg) { await FS.writeAsStringAsync(CFG, JSON.stringify(c)); }

// Una passata: legge, confronta con l'ultimo invio, manda solo se c'è qualcosa di nuovo.
export async function runOnce(why: string): Promise<{ sent: number; days: number; bg: boolean; err?: string }> {
  const c = await load();
  if (!c?.key) return { sent: 0, days: 0, bg: false, err: 'non attivo' };
  try {
    const r = await readBody(3);
    const days = r.days.filter(d => d.weight || d.fat || d.lean || d.water || d.bone || d.bmr);
    const sig = JSON.stringify(days);
    if (!days.length || sig === c.sig) { await store({ ...c, at: new Date().toISOString(), err: '' }); return { sent: 0, days: days.length, bg: r.bg }; }
    const res = await fetch(`${c.sb}/rest/v1/rpc/hc_push`, {
      method: 'POST', headers: { apikey: c.anon, authorization: 'Bearer ' + c.anon, 'content-type': 'application/json' },
      body: JSON.stringify({ p_key: c.key, p_days: days }),
    });
    if (!res.ok) { const t = await res.text(); await store({ ...c, at: new Date().toISOString(), err: `${res.status} ${t.slice(0, 120)}` }); return { sent: 0, days: days.length, bg: r.bg, err: t.slice(0, 120) }; }
    const n = Number(await res.json()) || 0;
    // avviso solo per una pesata nuova arrivata ad app chiusa
    const lw = days.filter(d => d.weight).map(d => `${d.day}:${d.weight}`).pop() || '';
    if (why === 'bg' && lw && lw !== c.lastW && c.sig) {
      const w = days.filter(d => d.weight).pop()!;
      Notifications.scheduleNotificationAsync({ content: { title: 'Pesata ricevuta', body: `${String(w.weight).replace('.', ',')} kg${w.fat ? ` · grasso ${String(w.fat).replace('.', ',')}%` : ''}: è già in Meridian.` }, trigger: null }).catch(() => null);
    }
    await store({ ...c, sig, lastW: lw || c.lastW, at: new Date().toISOString(), err: '', n: (c.n || 0) + n });
    return { sent: n, days: days.length, bg: r.bg };
  } catch (e: any) {
    await store({ ...c, at: new Date().toISOString(), err: String(e?.message || e).slice(0, 160) }).catch(() => null);
    return { sent: 0, days: 0, bg: false, err: String(e?.message || e) };
  }
}

// Va definito appena parte il JS (index.ts), anche quando Android avvia l'app solo per il lavoro in background.
if (Platform.OS === 'android') {
  TaskManager.defineTask(TASK, async () => {
    const r = await runOnce('bg');
    return r.err && r.err !== 'non attivo' ? BackgroundTask.BackgroundTaskResult.Failed : BackgroundTask.BackgroundTaskResult.Success;
  });
}

export async function enable(key: string, sb: string, anon: string) {
  if (Platform.OS !== 'android') return { ok: false, error: 'solo Android' };
  const old = await load();
  await store({ ...(old && old.key === key ? old : {}), key, sb, anon });
  const st = await BackgroundTask.getStatusAsync();
  if (st !== BackgroundTask.BackgroundTaskStatus.Available) return { ok: false, error: 'background non disponibile su questo telefono' };
  if (!(await TaskManager.isTaskRegisteredAsync(TASK))) await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 });
  const r = await runOnce('fg');
  return { ok: true, ...r };
}
export async function disable() {
  try { await FS.deleteAsync(CFG, { idempotent: true }); } catch {}
  try { if (await TaskManager.isTaskRegisteredAsync(TASK)) await BackgroundTask.unregisterTaskAsync(TASK); } catch {}
  return { ok: true };
}
export async function status() {
  const c = await load();
  const reg = Platform.OS === 'android' ? await TaskManager.isTaskRegisteredAsync(TASK).catch(() => false) : false;
  return { ok: true, on: !!c?.key && reg, at: c?.at || '', err: c?.err || '', n: c?.n || 0 };
}
