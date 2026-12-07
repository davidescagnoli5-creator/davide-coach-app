// Ponte nativo per la pagina web: condivisione di immagini e testi (Instagram, WhatsApp…) e calendario del telefono.
import { Platform, Share } from 'react-native';
import * as FS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as Cal from 'expo-calendar/legacy';
import Calx from './modules/calx';
// colori dei calendari: expo non espone il colore del singolo evento, si usa quello del calendario (come Google)

/* ---------- condivisione ---------- */
export async function shareFile(data: string, name: string, mime: string, text?: string) {
  const safe = (name || 'immagine.jpg').replace(/[^\w.\-]/g, '_');
  const uri = (FS.cacheDirectory || '') + safe;
  await FS.writeAsStringAsync(uri, data.replace(/^data:[^,]+,/, ''), { encoding: FS.EncodingType.Base64 });
  if (!(await Sharing.isAvailableAsync())) throw new Error('condivisione non disponibile');
  await Sharing.shareAsync(uri, { mimeType: mime || 'image/jpeg', dialogTitle: text || 'Condividi', UTI: mime === 'image/png' ? 'public.png' : 'public.jpeg' });
}
export async function shareText(text: string, url?: string) { await Share.share(Platform.OS === 'ios' && url ? { message: text, url } : { message: url ? `${text}\n${url}` : text }); }

/* ---------- calendario ---------- */
const NAME = 'App salute';
const MAP = (FS.documentDirectory || '') + 'cal-ids.json';
async function perm(ask: boolean) { const p = ask ? await Cal.requestCalendarPermissionsAsync() : await Cal.getCalendarPermissionsAsync(); return p.granted; }
// Android: il calendario Google principale (così gli eventi compaiono in Google Calendar ovunque), altrimenti un calendario locale "App salute".
// iPhone: calendario "App salute" nell'account predefinito (iCloud).
async function ourCalendar(): Promise<string> {
  const all = await Cal.getCalendarsAsync(Cal.EntityTypes.EVENT);
  if (Platform.OS === 'android') {
    const g = all.filter(c => c.allowsModifications && (c.source as any)?.type === 'com.google');
    const best = g.find(c => (c as any).isPrimary) || g.find(c => c.title === (c.source as any)?.name) || g[0];
    if (best) return best.id;
  }
  const f = all.find(c => c.title === NAME && c.allowsModifications); if (f) return f.id;
  const def = Platform.OS === 'ios' ? await Cal.getDefaultCalendarAsync() : null;
  return Cal.createCalendarAsync({ title: NAME, name: NAME, color: '#1572e8', entityType: Cal.EntityTypes.EVENT, accessLevel: Cal.CalendarAccessLevel.OWNER, ownerAccount: 'App salute',
    source: Platform.OS === 'ios' ? (def as any).source : { isLocalAccount: true, name: NAME, type: Cal.SourceType.LOCAL } as any, sourceId: Platform.OS === 'ios' ? (def as any).source.id : undefined, isVisible: true, isSynced: true } as any);
}
async function ourIds(): Promise<string[]> { try { return JSON.parse(await FS.readAsStringAsync(MAP)); } catch { return []; } }
// impegni personali: tutti i calendari del telefono tranne quello dell'app
// calendari scrivibili ordinati: prima il calendario principale di Google (quello col nome dell'account), poi gli altri Google, poi il resto
const rank = (c: any) => (c.accType === 'com.google' ? (c.owner && c.owner === c.acc ? 0 : 1) : 2);
async function calxCals() {
  const all = (await Calx!.calendars()).filter(c => c.title !== NAME && c.visible);
  return all.map(c => ({ id: c.id, title: c.title, color: c.color, w: c.level >= 500, acc: c.acc, accType: c.accType, owner: c.owner, google: c.accType === 'com.google', main: c.accType === 'com.google' && c.owner === c.acc, primary: c.accType === 'com.google' && c.owner === c.acc }))
    .sort((a, b) => rank(a) - rank(b));
}
export async function readEvents(ask: boolean, days = 60, back = 7) {
  if (!(await perm(ask))) return { denied: true, events: [] as any[] };
  if (Platform.OS === 'android' && Calx) { // colore vero di ogni evento, come in Google Calendar
    const cals = await calxCals(); const vis = new Set(cals.map(c => c.id)); const mine = new Set(await ourIds());
    const L = await Calx.instances(Date.now() - back * 864e5, Date.now() + days * 864e5);
    return {
      events: L.filter(e => !e.canceled && vis.has(e.calId) && !mine.has(e.id)).slice(0, 3000).map(e => ({ id: e.id, calId: e.calId, s: new Date(e.s).toISOString(), e: new Date(e.e).toISOString(), t: e.t || '(senza titolo)', loc: e.loc, notes: e.notes, allDay: e.allDay, free: e.free, cal: e.cal, color: e.color, rec: e.rec, colorKey: e.colorKey })),
      calendars: cals, colors: true,
    };
  }
  const all = await Cal.getCalendarsAsync(Cal.EntityTypes.EVENT);
  const ids = all.filter(c => c.title !== NAME && (c as any).isVisible !== false).map(c => c.id);
  const from = new Date(Date.now() - back * 864e5), to = new Date(Date.now() + days * 864e5);
  const mine = new Set(await ourIds()); // gli eventi scritti dall'app non sono impegni personali
  const ev = (ids.length ? await Cal.getEventsAsync(ids, from, to) : []).filter(e => !mine.has(e.id) && !mine.has((e as any).originalId || ''));
  const byId = Object.fromEntries(all.map(c => [c.id, c]));
  return {
    events: ev.filter(e => (e as any).status !== 'canceled').slice(0, 2500).map(e => ({ id: e.id, calId: e.calendarId, s: new Date(e.startDate as any).toISOString(), e: new Date(e.endDate as any).toISOString(), t: e.title || '(senza titolo)', loc: e.location || '', notes: e.notes || '', allDay: !!e.allDay, free: (e as any).availability === 'free', cal: byId[e.calendarId]?.title || '', color: byId[e.calendarId]?.color || '', rec: !!e.recurrenceRule })),
    calendars: all.filter(c => c.title !== NAME && (c as any).isVisible !== false).map(c => ({ id: c.id, title: c.title, color: c.color, w: !!c.allowsModifications, acc: (c.source as any)?.name || '', primary: !!(c as any).isPrimary })),
  };
}
// evento personale creato o modificato dall'app: va nel calendario scelto, Google lo sincronizza da solo
type Save = { id?: string; calId?: string; title: string; s: string; e: string; allDay?: boolean; loc?: string; notes?: string; inst?: string; alarm?: number; colorKey?: string; color?: string };
export async function syncNow() { try { return { n: Calx ? await Calx.sync() : 0 }; } catch { return { n: 0 }; } }
async function applyColor(id: string, x: Save) {
  if (!Calx || x.colorKey == null) return;
  try { await Calx.setColor(id, x.colorKey, x.colorKey ? (parseInt(String(x.color || '#000000').slice(1), 16) | 0xff000000) : 0); } catch {}
}
// palette dei colori evento dell'account (Google: 11 colori, uguali al sito di Google Calendar)
export async function eventColors(calId: string) {
  if (!Calx) return { colors: [] };
  const c = (await Calx.calendars()).find(k => k.id === calId); if (!c) return { colors: [] };
  return { colors: await Calx.colors(c.acc, c.accType) };
}
export async function saveEvent(x: Save) {
  if (!(await perm(true))) return { denied: true };
  const d: any = { title: x.title || 'Evento', startDate: new Date(x.s), endDate: new Date(x.e), allDay: !!x.allDay, location: x.loc || '', notes: x.notes || '', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Rome' };
  if (x.alarm != null) d.alarms = [{ relativeOffset: -x.alarm }];
  if (x.id) {
    if (x.calId && !x.inst) { // spostamento in un altro calendario (es. da "My calendar" a Google): Android non lo permette, si ricrea e si cancella il vecchio
      const old = await Cal.getEventAsync(x.id).catch(() => null);
      if (old && String(old.calendarId) !== String(x.calId)) {
        const nid = await Cal.createEventAsync(x.calId, { ...d, recurrenceRule: old.recurrenceRule || null, alarms: x.alarm != null ? d.alarms : old.alarms });
        await applyColor(nid, x); await Cal.deleteEventAsync(x.id); syncNow(); return { evId: nid, moved: true };
      }
    }
    await Cal.updateEventAsync(x.id, d, x.inst ? { instanceStartDate: new Date(x.inst), futureEvents: false } as any : undefined); if (!x.inst) await applyColor(x.id, x); syncNow(); return { evId: x.id };
  }
  let cid = x.calId;
  if (!cid && Platform.OS === 'android' && Calx) cid = (await calxCals()).find(c => c.w)?.id;
  if (!cid) { const all = await Cal.getCalendarsAsync(Cal.EntityTypes.EVENT); const w = all.filter(c => c.allowsModifications && c.title !== NAME); cid = (w.find(c => (c.source as any)?.type === 'com.google') || w.find(c => (c as any).isPrimary) || w[0])?.id; }
  if (!cid) cid = await ourCalendar();
  const id = await Cal.createEventAsync(cid, d); await applyColor(id, x); syncNow();
  return { evId: id };
}
export async function deleteEvent(id: string, inst?: string) {
  if (!(await perm(true))) return { denied: true };
  await Cal.deleteEventAsync(id, inst ? { instanceStartDate: new Date(inst), futureEvents: false } as any : undefined); syncNow(); return { ok: true };
}
type Ev = { title: string; start: string; end: string; notes?: string; loc?: string; alarm?: number; weekly?: number[]; daily?: boolean; allDay?: boolean };
const FREQ_DAYS = [Cal.DayOfTheWeek.Sunday, Cal.DayOfTheWeek.Monday, Cal.DayOfTheWeek.Tuesday, Cal.DayOfTheWeek.Wednesday, Cal.DayOfTheWeek.Thursday, Cal.DayOfTheWeek.Friday, Cal.DayOfTheWeek.Saturday];
// eventi dell'app nel calendario "App salute": cancella quelli creati l'ultima volta e li ricrea
export async function pushEvents(list: Ev[]) {
  if (!(await perm(true))) return { denied: true, n: 0 };
  const cid = await ourCalendar();
  const old = await ourIds();
  for (const id of old) { try { await Cal.deleteEventAsync(id, { futureEvents: true } as any); } catch {} }
  const ids: string[] = [];
  for (const e of list.slice(0, 300)) {
    try {
      const rr: any = e.weekly && e.weekly.length ? { frequency: Cal.Frequency.WEEKLY, daysOfTheWeek: e.weekly.map(d => ({ dayOfTheWeek: FREQ_DAYS[d] })) } : e.daily ? { frequency: Cal.Frequency.DAILY } : null;
      ids.push(await Cal.createEventAsync(cid, { title: e.title, startDate: new Date(e.start), endDate: new Date(e.end), notes: (e.notes ? e.notes + '\n\n' : '') + 'Creato dall\'app Davide Coach', location: e.loc || '', allDay: !!e.allDay,
        timeZone: 'Europe/Rome', alarms: e.alarm != null ? [{ relativeOffset: -e.alarm }] : [], recurrenceRule: rr }));
    } catch {}
  }
  await FS.writeAsStringAsync(MAP, JSON.stringify(ids));
  return { n: ids.length };
}
