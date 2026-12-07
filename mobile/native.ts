// Ponte nativo per la pagina web: condivisione di immagini e testi (Instagram, WhatsApp…) e calendario del telefono.
import { Platform, Share } from 'react-native';
import * as FS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as Cal from 'expo-calendar/legacy';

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
export async function readEvents(ask: boolean, days = 60) {
  if (!(await perm(ask))) return { denied: true, events: [] as any[] };
  const all = await Cal.getCalendarsAsync(Cal.EntityTypes.EVENT);
  const ids = all.filter(c => c.title !== NAME && (c as any).isVisible !== false).map(c => c.id);
  const from = new Date(Date.now() - 7 * 864e5), to = new Date(Date.now() + days * 864e5);
  const mine = new Set(await ourIds()); // gli eventi scritti dall'app non sono impegni personali
  const ev = (ids.length ? await Cal.getEventsAsync(ids, from, to) : []).filter(e => !mine.has(e.id) && !mine.has((e as any).originalId || ''));
  const cals = Object.fromEntries(all.map(c => [c.id, c.title]));
  return { events: ev.filter(e => (e as any).status !== 'canceled').slice(0, 1500).map(e => ({ s: new Date(e.startDate as any).toISOString(), e: new Date(e.endDate as any).toISOString(), t: e.title || '(senza titolo)', loc: e.location || '', allDay: !!e.allDay, free: (e as any).availability === 'free', cal: cals[e.calendarId] || '' })), calendars: all.length };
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
