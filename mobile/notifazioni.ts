// Azioni dentro la notifica dei promemoria (build 20, Mirko #13): «250 ml», «500 ml», «Altro…» per l'acqua, «Preso» per il resto.
// Funzionano anche ad app chiusa e con il telefono bloccato: Android avvia solo questo pezzo, che manda la risposta a Meridian
// (rpc reminder_quick) con il codice di quel promemoria. Il tocco normale sulla notifica apre l'app come prima.
import { Platform } from 'react-native';
import * as TaskManager from 'expo-task-manager';
import * as Notifications from 'expo-notifications';

const TASK = 'meridian-notifica';
const SB = 'https://cprxonxsgbtfdvszyais.supabase.co';
const KEY = 'sb_publishable_0pdp00xo26apVJZH92b2pQ_-T1AlWdQ'; // chiave pubblica, la stessa della pagina web

export const isAction = (r: any) => !!r?.actionIdentifier && r.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER;

// I dati della notifica: a seconda di come Android la consegna sono un oggetto o un testo JSON.
export function dataOf(r: any): any {
  const c = r?.notification?.request?.content || {}; const d = c.data || {};
  for (const s of [c.dataString, d.dataString, d.body]) { if (typeof s === 'string') { try { return { ...d, ...JSON.parse(s) }; } catch {} } }
  return d;
}

// Segna la risposta. true = salvata (o già segnata).
export async function answer(r: any): Promise<boolean> {
  const id = String(r?.notification?.request?.identifier || ''), d = dataOf(r), a = String(r?.actionIdentifier || '');
  if (!d.tok || !/^(ml-|preso$)/.test(a)) return false;
  const txt = String(r?.userText || '').replace(',', '.');
  // «Altro…»: accetta "330", "330 ml", "0,5 l"
  const num = parseFloat(txt.replace(/[^\d.]/g, ''));
  const ml = a === 'ml-altro' ? Math.round(/\d\s*(l|litri|litro)\b/i.test(txt) || num < 5 ? num * 1000 : num) : a === 'preso' ? null : Number(a.slice(3));
  let err = '';
  if (a !== 'preso' && !(ml! >= 1 && ml! <= 3000)) err = 'Non ho capito la quantità.';
  for (let i = 0; !err && i < 2; i++) {
    try {
      const res = await fetch(`${SB}/rest/v1/rpc/reminder_quick`, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ p_tok: d.tok, p_ml: ml }) });
      const j: any = await res.json().catch(() => ({}));
      if (res.ok && j?.ok) { if (id) await Notifications.dismissNotificationAsync(id).catch(() => null); return true; }
      err = 'Non sono riuscito a salvarlo.';
    } catch { if (i) err = 'Manca la connessione.'; else await new Promise(k => setTimeout(k, 1500)); }
  }
  if (id) await Notifications.dismissNotificationAsync(id).catch(() => null);
  await Notifications.scheduleNotificationAsync({ content: { title: 'Promemoria non segnato', body: `${err} Tocca per segnarlo in Meridian.`, data: { url: d.url || '/#oggi' } }, trigger: null }).catch(() => null);
  return false;
}

// Va definito appena parte il JS (index.ts), anche quando Android avvia l'app solo per la risposta.
if (Platform.OS === 'android') {
  TaskManager.defineTask(TASK, async ({ data }: any) => { if (isAction(data)) await answer(data); });
  Notifications.registerTaskAsync(TASK).catch(() => null);
  const o = { opensAppToForeground: false };
  Notifications.setNotificationCategoryAsync('acqua', [
    { identifier: 'ml-250', buttonTitle: '250 ml', options: o }, { identifier: 'ml-500', buttonTitle: '500 ml', options: o },
    { identifier: 'ml-altro', buttonTitle: 'Altro…', textInput: { submitButtonTitle: 'Segna', placeholder: 'Quanti ml?' }, options: o },
  ]).catch(() => null);
  Notifications.setNotificationCategoryAsync('preso', [{ identifier: 'preso', buttonTitle: 'Preso', options: o }]).catch(() => null);
}
