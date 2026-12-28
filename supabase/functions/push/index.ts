// Edge Function "push" (verify_jwt: false). La chiamano i trigger del database (push_event) e il job giornaliero (notifications_daily).
// Per ogni evento: crea la riga nel centro notifiche (public.notifications) e invia la push (Web Push VAPID, Expo Push, FCM Android)
// rispettando profiles.prefs.push (generale, attiva di default) e profiles.prefs.pushCats (catalogo completo:
// messaggi, idee, clienti_nuovi, questionari, allenamenti, risposte, dolore, agenda, pagamenti, wearable, ai,
// piani, promemoria, community, sistema; le vecchie chiavi checkin/messaggi restano lette come ripiego).
// Testo push: di base con il contenuto (Msg.detail: testo del messaggio, dati dell'attività…); chi spegne prefs.pushDetail riceve solo il testo generico. Un evento si invia una volta sola (push_log + notifications.ref).
// Chiavi VAPID: variabili d'ambiente VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY / VAPID_SUBJECT (Supabase secrets) oppure tabella push_cfg (k=vapid_public/vapid_private/vapid_subject).
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
const J = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', ...CORS } });
const cut = (s: string, n = 140) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const PAIN = /(dolore|fastidio|infortun|fitta|bruciore|strappo|gonfiore|formicol|intorpid|mi fa male|fa male)/i;

let CFG: Record<string, string> | null = null;
async function cfg(): Promise<Record<string, string>> {
  if (CFG) return CFG;
  const { data } = await sb.from('push_cfg').select('k,v');
  const c: Record<string, string> = Object.fromEntries((data || []).map((r: any) => [r.k, r.v]));
  // le variabili d'ambiente (Supabase secrets) hanno precedenza sulla tabella
  if (Deno.env.get('VAPID_PUBLIC_KEY')) c.vapid_public = Deno.env.get('VAPID_PUBLIC_KEY')!;
  if (Deno.env.get('VAPID_PRIVATE_KEY')) c.vapid_private = Deno.env.get('VAPID_PRIVATE_KEY')!;
  if (Deno.env.get('VAPID_SUBJECT')) c.vapid_subject = Deno.env.get('VAPID_SUBJECT')!;
  CFG = c; return c;
}
const names: Record<string, any> = {};
async function prof(id: string) { if (!id) return null; if (names[id]) return names[id]; const { data } = await sb.from('profiles').select('id,name,role,pro_id,prefs').eq('id', id).maybeSingle(); return (names[id] = data); }
const first = (n?: string) => String(n || '').trim().split(' ')[0] || '';
const full = (p: any, fb = '') => String((p && p.name) || fb || '').trim();
async function whoOf(id: string, fb = '') { return full(await prof(id), fb); }
/* Davide 2026-12-18: ogni push/in-app, su ogni dispositivo, comincia con la persona da cui deriva:
   «Nome Cognome · 1 questionario compilato», anche messaggi/allenamenti/idee. */
const titled = (m: Msg) => { const w = String(m.who || '').trim(); return w && !m.title.startsWith(w + ' ·') ? `${w} · ${m.title}` : m.title; };

type Msg = { to: string[]; cat: string; type: string; who?: string; title: string; body: string; url: string; tag: string; ref: string; force?: boolean; detail?: string; q?: Quick | null; men?: string[] };
/* Contenuto nella push (Davide 16/12): oltre al testo generico, `detail` porta i dati veri (testo del messaggio, durata/distanza/calorie
   dell'attività, serie dell'allenamento…). Arriva a chi non ha spento "Mostra il contenuto nelle notifiche" (profiles.prefs.pushDetail). */
const num = (x: any, d = 1) => { const n = Number(x); return isFinite(n) ? (Math.round(n * 10 ** d) / 10 ** d).toString().replace('.', ',') : ''; };
const dur = (m: any) => { const n = Math.round(Number(m) || 0); return n ? (n >= 60 ? Math.floor(n / 60) + ' h' + (n % 60 ? ' ' + (n % 60) + ' min' : '') : n + ' min') : ''; };
const FEEL = ['', 'pessima', 'così così', 'normale', 'bene', 'benissimo'];
const join = (a: any[]) => a.filter(x => x != null && String(x).trim() !== '').join(' · ');
// tipi di attività: [nome, MET, ritmo] = catalogo di web/activity.js (tools/screens/notifiche-lette.js controlla che restino uguali)
const ACT: Record<string, any[]> = {
  corsa: ['Corsa', 9.8, 'km'], trail: ['Trail running', 9, 'km'], camminata: ['Camminata', 3.5, 'km'], camminata_veloce: ['Camminata veloce', 5, 'km'], nordic: ['Nordic walking', 4.8, 'km'],
  escursione: ['Escursione / trekking', 6, 'km'], bici: ['Bici da strada', 7.5, 'kmh'], mtb: ['Mountain bike', 8.5, 'kmh'], ebike: ['Bici elettrica', 4, 'kmh'],
  bici_citta: ['Bici in città', 5.5, 'kmh'], pattinaggio: ['Pattini in linea', 7, 'kmh'], monopattino: ['Monopattino', 3, 'kmh'], tapis: ['Tapis roulant', 8, 'km'],
  cyclette: ['Cyclette', 7, 'kmh'], rulli: ['Bici sui rulli', 7.5, 'kmh'], spinning: ['Spinning', 8.5], ellittica: ['Ellittica', 5], vogatore: ['Vogatore', 7], scale: ['Scale / stepper', 9], corda: ['Salto della corda', 11],
  forza: ['Pesi / forza', 5], funzionale: ['Funzionale / CrossFit', 8], hiit: ['HIIT / Tabata', 8], circuito: ['Circuito', 8], calisthenics: ['Calisthenics / corpo libero', 6],
  corso: ['Corso fitness di gruppo', 6.5], ballo: ['Ballo / danza', 5], zumba: ['Zumba', 6.5], nuoto: ['Nuoto in piscina', 7, '100m'], nuoto_libero: ['Nuoto in acque libere', 8, '100m'],
  acquagym: ['Acquagym', 5], kayak: ['Canoa / kayak', 5, 'kmh'], sup: ['SUP', 6, 'kmh'], surf: ['Surf', 3], vela: ['Vela', 3], sub: ['Immersione', 7], calcio: ['Calcio', 7],
  calcetto: ['Calcetto', 8], basket: ['Basket', 6.5], pallavolo: ['Pallavolo', 4], beach_volley: ['Beach volley', 8], tennis: ['Tennis', 7.3], padel: ['Padel', 6],
  ping_pong: ['Ping pong', 4], badminton: ['Badminton', 5.5], squash: ['Squash', 7.3], rugby: ['Rugby', 8.3], golf: ['Golf', 4.8], boxe: ['Boxe', 9], kickboxing: ['Kickboxing', 10],
  arti_marziali: ['Arti marziali (judo, karate, BJJ…)', 10], arrampicata: ['Arrampicata / boulder', 8], equitazione: ['Equitazione', 5.5], scherma: ['Scherma', 6], yoga: ['Yoga', 3],
  pilates: ['Pilates', 3], stretching: ['Stretching / mobilità', 2.5], respirazione: ['Respirazione / meditazione', 1.3], tai_chi: ['Tai chi', 3], sci: ['Sci alpino', 7],
  sci_fondo: ['Sci di fondo', 9, 'kmh'], snowboard: ['Snowboard', 5.3], ciaspole: ['Ciaspole', 5.3], pattinaggio_ghiaccio: ['Pattinaggio su ghiaccio', 7],
  casa: ['Pulizie / lavori di casa', 3.3], giardino: ['Giardinaggio', 3.8], lavoro_fisico: ['Lavoro fisico', 4], giochi: ['Gioco attivo con i figli', 4], cane: ['Passeggiata col cane', 3],
  trasloco: ['Trasporto carichi / trasloco', 6]
};
/* Avviso di un'attività (Davide 24/12): nel titolo il tipo e il nome («Mountain bike: Giro del lago»), sotto i dati che contano per quel tipo
   (ritmo e distanza per la corsa, km/h e dislivello per la bici, serie per i pesi…), sempre durata e calorie; il battito in fondo. */
const isDet = (a: any) => a.type === 'altro' && !!(a.extra && a.extra.det); // rilevata dall'anello Oura: il tipo non lo comunica finché la persona non conferma
function actTitle(a: any) {
  const nm = cut(a.name || '', 50), flat = (x: any) => String(x || '').toLowerCase().replace(/[^a-zà-ú0-9]/g, '');
  if (isDet(a)) return 'Attività rilevata, tipo da confermare';
  const t = ACT[a.type];
  if (!t) return nm && !['other', 'altro', 'altraattività', 'allenamento', 'workout'].includes(flat(nm)) ? nm : 'Altra attività';
  // il nome dato dalla persona o dal Garmin si aggiunge al tipo; quelli tecnici di telefono e Oura («strengthTraining») no
  return ['garmin', 'file', 'manual'].includes(a.source) && nm && !flat(t[0]).includes(flat(nm)) ? `${t[0]}: ${nm}` : t[0];
}
function actKcal(a: any, c: any) {
  if (Number(a.kcal) > 0) return Math.round(Number(a.kcal)) + ' kcal';
  if (a.extra && Number(a.extra.kcalEst) > 0) return Math.round(Number(a.extra.kcalEst)) + ' kcal (stima)';
  const kg = Number(c.kg), m = Number(a.min); if (!(kg > 30) || !m) return ''; // senza un peso vero non invento un numero
  let met = ACT[a.type] ? ACT[a.type][1] : 0;
  if (!met) { // tipo sconosciuto: dal battito medio rispetto al massimo teorico (220 - età)
    const x = Number(a.avg_hr) / (220 - (Number(c.age) || 40)); if (!(x > 0)) return '';
    met = x < .57 ? 2 : x < .64 ? 2.8 : x < .77 ? 4.5 : 7.5;
  }
  return Math.round(met * kg * m / 60) + ' kcal (stima)';
}
function actDetail(a: any, c: any = {}) {
  const t = ACT[a.type] || [], km = Number(a.km) || 0, m = Number(a.min) || 0, ms = (s: number) => Math.floor(Math.round(s) / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');
  const ritmo = !km || !m || !t[2] ? '' : t[2] === 'kmh' ? num(km / (m / 60)) + ' km/h' : t[2] === '100m' ? ms(m * 6 / km) + '/100 m' : m / km < 60 ? ms(m * 60 / km) + '/km' : '';
  const ora = isDet(a) && a.start_at ? 'dalle ' + new Date(a.start_at).toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' }) : '';
  return join([dur(m), actKcal(a, c), km ? (t[2] === '100m' ? Math.round(km * 1000) + ' m' : num(km, 2) + ' km') : '', ritmo,
    a.elev_m ? 'dislivello ' + Math.round(a.elev_m) + ' m' : '', a.qty ? num(a.qty, 0) + ' ' + (a.qty_unit || '') : '', a.steps ? a.steps + ' passi' : '', ora,
    a.intensity ? 'intensità ' + a.intensity + '/10' : '', a.avg_hr ? 'FC media ' + Math.round(a.avg_hr) + (a.max_hr ? ' (max ' + Math.round(a.max_hr) + ')' : '') : '',
    a.feel ? 'sensazione: ' + FEEL[a.feel] : '', a.note ? 'Note: ' + cut(a.note, 160) : '']);
}
// peso ed età del cliente per la stima delle calorie: ultima pesata, altrimenti il profilo
async function bodyOf(id: string) {
  const { data: p } = await sb.from('profiles').select('info').eq('id', id).maybeSingle(); const i = (p && p.info) || {};
  const { data: h } = await sb.from('health_days').select('data').eq('client_id', id).not('data->weight', 'is', null).order('day', { ascending: false }).limit(1);
  const b = i.nascita ? Date.parse(i.nascita) : NaN;
  return { kg: Number(h && h[0] && h[0].data && h[0].data.weight) || Number(i.peso) || Number(i.cp_peso) || 0, age: isNaN(b) ? Number(i.eta) || Number(i.cp_eta) || 0 : Math.floor((Date.now() - b) / 31557600000) };
}
function logDetail(r: any) {
  const ex = Array.isArray(r.data) ? r.data : []; const sets = ex.flatMap((x: any) => Array.isArray(x && x.sets) ? x.sets : []);
  const done = sets.filter((x: any) => x && x.done).length;
  const notes = ex.filter((x: any) => x && String(x.note || '').trim()).map((x: any) => String(x.name || 'Esercizio').slice(0, 40) + ': ' + cut(x.note, 90));
  const nm = String(r.name || '').includes(' · ') ? String(r.name).split(' · ').pop() : r.name;
  return join([nm ? cut(nm, 60) : '', r.note ? cut(r.note, 80) : '', ex.length ? ex.length + ' esercizi' + (sets.length ? ', ' + done + '/' + sets.length + ' serie' : '') : '',
    r.feeling != null ? 'sensazione ' + r.feeling + '/5' : '', notes.length ? 'Note: ' + notes.slice(0, 3).join(' | ') : '']);
}
const plain = (x: any) => String(x || '').replace(/\*\*(?=\S)([^*\n]+?)\*\*/g, '$1'); // grassetto **parole** della chat
const mediaLab = (ft: any, nm: any) => /^image\//.test(String(ft || '')) ? '📷 Foto' : /^video\//.test(String(ft || '')) ? '🎬 Video' : /^audio\//.test(String(ft || '')) ? '🎤 Vocale' : '📎 ' + (nm || 'Allegato');
const reOf = (r: any) => /^re\//.test(String(r.file_type || '')) && r.file_name ? ' ↪ ' + cut(r.file_name, 80) : ''; // risposta data dalla notifica: si legge a cosa si riferisce
const mediaOf = (m: any) => { const L = [].concat(m || []).filter(Boolean) as any[]; return L.length ? mediaLab(L[0].type || L[0].t || (L[0].k ? L[0].k + '/' : ''), '') + (L.length > 1 ? ' e altri ' + (L.length - 1) : '') : ''; };

/* ---------- risposta e reazioni dalla notifica (Davide 25/12, step 75) ----------
   Per ogni avviso a cui ha senso rispondere: dove finisce la risposta (k), l'elemento (ref), la citazione (lab) e le frasi pronte,
   scritte sui dati veri di quell'attività. Nessuna AI: regole fisse, veloci e gratuite. Parte sempre e solo quello che la persona tocca. */
type Quick = { k: string; ref: string; client?: string; pro?: string; lab?: string; g: 'msg' | 'att'; fra: string[]; emo: string[] };
const EMO = ['👍', '💪', '🔥', '👏', '❤️'];
async function quickOf(t: string, r: any, m: Msg): Promise<Quick | null> {
  const att = (client: string, pro: string, lab: string, fra: string[], emo = EMO): Quick => ({ k: 'att', ref: (/[?&]n=([^&]+)/.exec(m.url) || [])[1] || m.tag, client, pro, lab: cut(lab, 90), g: 'att', fra, emo });
  if (t === 'messages') {
    const fromPro = r.sender === r.pro_id, ask = /\?\s*$/.test(String(r.body || '').trim());
    const fra = m.type === 'plan_msg' ? ['Grazie, lo guardo subito!', 'Visto, inizio oggi 💪', 'Ho una domanda, ti scrivo dopo'] : fromPro ? (ask ? ['Sì', 'No', 'Ti rispondo stasera'] : ['Ok, grazie!', 'Fatto 💪', 'Ti aggiorno stasera']) : (ask ? ['Sì, va bene', 'Meglio di no', 'Guardo e ti rispondo tra poco'] : ['Perfetto 👍', 'Guardo e ti rispondo tra poco', 'Grazie di avermelo detto']);
    return { k: 'msg', ref: 'msg-' + r.id, client: r.client_id, pro: r.pro_id, g: 'msg', fra, emo: EMO };
  }
  if (t === 'exercise_notes') {
    const pain = m.type === 'pain_signal';
    return { k: 'en', ref: 'en-' + r.id, client: r.client_id, pro: r.pro_id, g: r.sender === r.pro_id ? 'msg' : 'att', emo: EMO,
      fra: r.sender === r.pro_id ? ['Chiaro, grazie!', 'Provo e ti dico', 'Ti mando un video'] : pain ? ['Fermati su questo esercizio, ti scrivo a breve', 'Dove senti fastidio, da 1 a 10?', 'Togli peso e accorcia il movimento'] : ['Perfetto così', 'Mandami un video della prossima serie', 'Scala un po\' il carico e cura la tecnica'] };
  }
  if (t === 'workout_logs') {
    const ex = Array.isArray(r.data) ? r.data : [], sets = ex.flatMap((x: any) => Array.isArray(x && x.sets) ? x.sets : []), done = sets.filter((x: any) => x && x.done).length, f = Number(r.feeling) || 0;
    const nm = String(r.name || '').includes(' · ') ? String(r.name).split(' · ').pop() : r.name, lab = 'Allenamento' + (nm ? ' «' + cut(nm, 60) + '»' : '');
    if (m.type === 'pain_signal') return att(r.client_id, r.pro_id, lab, ['Dove senti fastidio, da 1 a 10?', 'Grazie di avermelo detto, guardo e ti scrivo', 'Domani riposo, poi ne parliamo'], ['👍', '🙏', '❤️', '💪']);
    return att(r.client_id, r.pro_id, lab, [sets.length && done >= sets.length ? `Tutte le ${done} serie fatte, grande {nome}!` : 'Ottimo lavoro, {nome}!', f >= 4 ? 'Si vede che stavi bene: avanti così' : f === 3 ? 'Bene così: recupera e mangia come da piano' : 'Come ti senti adesso?', done && done < sets.length ? 'Cosa ti ha fermato sulle serie mancanti?' : 'Ora recupera bene: cena completa e sonno']);
  }
  if (t === 'activities') {
    const c = await prof(r.client_id), k = ACT[r.type] || [], km = Number(r.km) || 0, mn = Number(r.min) || 0, D: string[] = [];
    if (km >= 1 && k[2] && k[2] !== '100m') D.push(`${num(km, 1)} km: grande {nome}!`); else if (km && k[2] === '100m') D.push(`${Math.round(km * 1000)} metri in acqua: grande {nome}!`); else if (mn >= 10) D.push(`${dur(mn)} ben fatti, {nome}!`); else D.push('Ottimo lavoro, {nome}!');
    D.push(Number(r.avg_hr) >= 150 || Number(r.intensity) >= 8 || Number(r.elev_m) >= 500 || mn >= 90 ? 'Bella tosta: oggi bevi di più e cena completa' : 'Così si costruisce la costanza', 'Come erano le gambe?');
    return att(r.client_id, c && c.pro_id, actTitle(r), ['yoga', 'pilates', 'stretching', 'respirazione', 'tai_chi', 'casa', 'giardino', 'giochi', 'cane'].includes(r.type) ? D.slice(0, 2) : D);
  }
  if (t === 'food_diary') return att(r.client_id, r.pro_id || (await prof(r.client_id))?.pro_id, 'Diario: ' + (r.meal || 'pasto'), ['Ottima scelta, {nome}', 'In linea col piano, avanti così', 'Com\'era la fame prima e dopo?'], ['👍', '👏', '🔥', '😋', '❤️']);
  if (t === 'progress_entries') return att(r.client_id, r.pro_id || (await prof(r.client_id))?.pro_id, 'Peso e misure', ['Ricevuto, {nome}: guardo l\'andamento e ti scrivo', 'Stai andando nella direzione giusta', 'Conta la media della settimana, non il singolo giorno']);
  if (t === 'progress_photos') return att(r.client_id, r.pro_id || (await prof(r.client_id))?.pro_id, 'Foto progressi', ['Si vede il lavoro, {nome}!', 'Le confronto con le ultime e ti scrivo', 'Che differenze noti tu?']);
  if (t === 'form_assign' && m.type === 'form_done') return att(r.client_id, r.pro_id, 'Questionario' + (r.title ? ' «' + cut(r.title, 60) + '»' : ''), ['Ricevuto, lo leggo e ti scrivo', 'Grazie {nome}, risposte utili', 'Ne parliamo alla prossima call'], ['👍', '🙏', '👏', '❤️']);
  if (t === 'feedback_msgs') return { k: 'fb', ref: 'fb-' + r.feedback_id, g: 'msg', fra: ['Ricevuto, grazie!', 'Ci guardo e ti dico', 'Ora funziona 👍'], emo: ['👍', '🙏', '❤️'] };
  if (t === 'com_posts' || t === 'com_comments') return { k: 'com', ref: 'com-' + (t === 'com_posts' ? r.id : r.post_id), g: 'msg', fra: [], emo: ['👏', '🔥', '❤️', '💪'] };
  return null;
}
// emoji e frasi scelte dalla persona in Notifiche (profiles.prefs.quick) prima di quelle proposte; {nome} = chi leggerà la risposta
async function quickFor(q: Quick, p: any) {
  const c: any = (p.prefs || {}).quick || {}, str = (L: any, n: number) => (Array.isArray(L) ? L : []).map((x: any) => String(x || '').trim()).filter(Boolean).slice(0, n);
  const o = await prof(p.id === q.pro ? q.client || '' : q.pro || ''), nm = first(o && o.name), mine = str(c.emo, 6);
  const fra = [...new Set([...str(c[q.g], 6), ...(c.auto === false && str(c[q.g], 6).length ? [] : q.fra)])].slice(0, 6).map(x => cut(nm ? x.replace(/\{nome\}/gi, nm) : x.replace(/,?\s*\{nome\}/gi, ''), 90));
  return { emo: mine.length ? mine : q.emo, fra };
}
/* Menzioni con @ (Davide 27/12, step 77): chi è taggato riceve «ti ha menzionato» al posto dell'avviso normale dello stesso messaggio, mai due.
   Vale solo per chi fa parte davvero di quello spazio o gruppo (com_audience) e per il coach: quello che scrive il telefono non basta. */
async function menOf(r: any, p: any): Promise<string[]> {
  const w = [...new Set((Array.isArray(r.mentions) ? r.mentions : []).map((x: any) => String((x && x.id) || '')))].filter(x => x && x !== r.author) as string[]; if (!w.length) return [];
  const { data, error } = await sb.rpc('com_audience', { p_pro: p.pro_id, p_space: p.space_id ?? null, p_group: p.group_id ?? null }); if (error) return [];
  const ok = new Set([p.pro_id, ...(data || []).filter((x: any) => x.on_).map((x: any) => x.client_id)]); return w.filter(x => ok.has(x));
}
/* A chi arriva l'avviso di un nuovo post: solo a chi può aprire quello spazio o gruppo (com_audience, le stesse regole che decidono chi lo vede)
   e partecipa alla Community. Prima gli spazi riservati, come «Percorso con Davide», avvisavano anche chi non ne fa parte (27/12). */
async function comTo(r: any): Promise<string[]> {
  for (let i = 0; i < 2; i++) {
    const { data, error } = await sb.rpc('com_audience', { p_pro: r.pro_id, p_space: r.space_id ?? null, p_group: r.group_id ?? null });
    if (!error) return (data || []).filter((x: any) => x.on_).map((x: any) => x.client_id);
  }
  // regole non leggibili: si avvisano i clienti solo se lo spazio è aperto a tutti, altrimenti resta il coach
  if (r.space_id != null) { const { data: s } = await sb.from('com_spaces').select('audience,visible,parent_id').eq('id', r.space_id).maybeSingle(); if (!s || s.audience !== 'all' || s.visible === false || s.parent_id != null) return []; }
  const { data: cl } = await sb.from('profiles').select('id,prefs').eq('pro_id', r.pro_id);
  let ids = (cl || []).filter((p: any) => p.prefs && p.prefs.community === true).map((p: any) => p.id);
  if (r.group_id != null) {
    const { data: gs } = await sb.from('client_groups').select('id').or(`id.eq.${r.group_id},parent_id.eq.${r.group_id}`);
    const { data: gm } = await sb.from('group_members').select('client_id').in('group_id', (gs || []).map((g: any) => g.id));
    const ok = new Set((gm || []).map((m: any) => m.client_id)); ids = ids.filter((i: string) => ok.has(i));
  }
  return ids;
}
async function plan(t: string, op: string, r: any): Promise<Msg | null> {
  if (t === 'messages') {
    const to = r.sender === r.client_id ? r.pro_id : r.client_id, s = await prof(r.sender);
    const pk = /^plan\/(.+)$/.exec(String(r.file_type || '')); // messaggio di accompagnamento ai piani (web/planmsg.js): il cliente apre l'app e lo vede per primo
    if (pk && r.sender === r.pro_id) {
      const L = pk[1].split(',').filter(k => ['wk', 'meal', 'supp'].includes(k)), N: any = { wk: 'il programma di allenamento', meal: 'il piano alimentare', supp: 'il protocollo di integrazione' };
      const w = L.length === 1 ? 'ti ha inviato ' + N[L[0]] : 'ti ha inviato i nuovi piani';
      let nm: any = {}; try { nm = JSON.parse(String(r.file_name || 'null')) || {}; } catch (_) { nm = {}; } // nomi generali dei piani (web/planmsg.js + pname.js)
      const tl = L.map(k => String(nm[k] || '').trim()).filter(Boolean).map(x => '«' + x.slice(0, 80) + '»').join(', ');
      return { to: [to], cat: 'piani', type: 'plan_msg', who: full(s, 'Il coach'), title: w.replace(/^ti ha inviato /, 'ha inviato '), body: (tl ? tl + '. ' : '') + 'Apri l\'app: trovi prima il suo messaggio, poi il piano.', detail: r.body ? cut(plain(r.body), 400) + (tl ? ' · ' + tl : '') : undefined, url: '/#oggi?n=msg-' + r.id, tag: 'planmsg-' + r.client_id, ref: 'msg:' + r.id };
    }
    const body = r.kind === 'audio' ? 'Hai ricevuto un messaggio vocale.' : r.kind === 'file' ? 'Hai ricevuto un allegato.' : 'Hai ricevuto un nuovo messaggio.';
    const detail = r.kind === 'audio' ? join(['🎤 Vocale' + (r.duration ? ' ' + Math.floor(r.duration / 60) + ':' + String(Math.round(r.duration % 60)).padStart(2, '0') : ''), r.transcript ? cut(r.transcript, 300) : ''])
      : r.kind === 'file' ? join([mediaLab(r.file_type, r.file_name), r.body ? cut(plain(r.body), 300) : '']) : cut(plain(r.body), 400) + reOf(r);
    return { to: [to], cat: 'messaggi', type: 'message', who: full(s, 'Mittente'), title: '1 nuovo messaggio', body, detail, url: '/#messaggi', tag: 'chat-' + r.sender, ref: 'msg:' + r.id };
  }
  if (t === 'map_notes') {
    if (op === 'INSERT') { const fromPro = r.author === r.pro_id, c = await prof(r.client_id);
      return { to: [fromPro ? r.client_id : r.pro_id], cat: 'messaggi', type: 'map_note', who: fromPro ? await whoOf(r.pro_id, 'Il coach') : full(c, 'Un cliente'), title: '1 nota sulla mappa', body: 'Apri la mappa per leggerlo.', detail: cut(r.body || '', 300) || undefined, url: '/#mappa', tag: 'map-' + r.id, ref: 'map:' + r.id }; }
    if (r.status === 'approved' || r.status === 'rejected') return { to: [r.client_id], cat: 'messaggi', type: 'map_status', who: await whoOf(r.pro_id, 'Il coach'), title: r.status === 'approved' ? 'proposta mappa approvata' : 'proposta mappa non approvata', body: 'Apri la mappa per i dettagli.', url: '/#mappa', tag: 'map-' + r.id, ref: 'mapst:' + r.id + ':' + r.status };
    if (r.reply) return { to: [r.client_id], cat: 'messaggi', type: 'map_reply', who: await whoOf(r.pro_id, 'Il coach'), title: '1 risposta sulla mappa', body: 'Apri la mappa per leggerla.', detail: cut(String(r.reply), 300), url: '/#mappa', tag: 'map-' + r.id, ref: 'maprp:' + r.id + ':' + cut(String(r.reply), 24) };
    return null;
  }
  if (t === 'com_posts') {
    const ids = await comTo(r);
    ids.push(r.pro_id);
    return { men: await menOf(r, r), to: ids.filter((i: string) => i !== r.author), cat: 'community', type: 'com_post', who: String(r.author_name || '').trim() || await whoOf(r.author, 'Community'), title: '1 nuovo post in community', body: 'Apri la community per leggerlo.', detail: ((r.author_name ? r.author_name + ': ' : '') + (cut(plain(r.body), 300) || (r.media_path ? mediaLab(r.media_type, '') : mediaOf(r.media)))).trim() || undefined, url: '/#community', tag: 'com-' + r.id, ref: 'com:' + r.id };
  }
  if (t === 'com_space_requests') { // proposte di nuovi spazi: nuova → coach, esito → cliente
    if (op === 'INSERT') { const c = await prof(r.client_id);
      return { to: [r.pro_id], cat: 'community', type: 'space_request', who: full(c, 'Un cliente'), title: '1 proposta di nuovo spazio', body: 'Apri la community per approvarlo, modificarlo o rifiutarlo.', url: '/#community', tag: 'spreq-' + r.id, ref: 'spreq:' + r.id }; }
    if (r.status === 'approved' || r.status === 'approved_edit') return { to: [r.client_id], cat: 'community', type: 'space_request_ok', who: await whoOf(r.pro_id, 'Il coach'), title: r.status === 'approved' ? 'spazio community attivo' : 'spazio community attivo, con modifiche', body: 'Il coach ha approvato la tua proposta: lo trovi nella community.', url: '/#community', tag: 'spreq-' + r.id, ref: 'spreqok:' + r.id };
    if (r.status === 'rejected') return { to: [r.client_id], cat: 'community', type: 'space_request_no', who: await whoOf(r.pro_id, 'Il coach'), title: 'proposta di spazio non approvata', body: 'Apri la community per leggere la risposta del coach.', url: '/#community', tag: 'spreq-' + r.id, ref: 'spreqno:' + r.id };
    return null;
  }
  if (t === 'com_comments') {
    const { data: p } = await sb.from('com_posts').select('author,pro_id,space_id,group_id').eq('id', r.post_id).maybeSingle(); if (!p) return null;
    // all'autore del post e al coach della community: il coach riceve ogni commento, anche sotto i post dei clienti (Davide 16/12)
    const to = [...new Set([p.author, p.pro_id])].filter((x: any) => x && x !== r.author) as string[], men = await menOf(r, p); if (!to.length && !men.length) return null;
    return { men, to, cat: 'community', type: 'com_comment', who: String(r.author_name || '').trim() || await whoOf(r.author, 'Community'), title: '1 nuovo commento in community', body: 'Apri la community per leggerlo.', detail: ((r.author_name ? r.author_name + ': ' : '') + (cut(plain(r.body), 300) || (r.media_path ? mediaLab(r.media_type, '') : mediaOf(r.media)))).trim() || undefined, url: '/#community?n=comc-' + r.id, tag: 'comc-' + r.post_id, ref: 'comc:' + r.id };
  }
  if (t === 'posts') {
    const { data: cl } = await sb.from('profiles').select('id').eq('pro_id', r.pro_id); let ids = (cl || []).map((p: any) => p.id);
    if (Array.isArray(r.groups) && r.groups.length) {
      const { data: gs } = await sb.from('client_groups').select('id,parent_id'); const all = new Set<number>(r.groups);
      (gs || []).forEach((g: any) => { if (all.has(g.parent_id)) all.add(g.id); });
      const { data: gm } = await sb.from('group_members').select('client_id').in('group_id', [...all]); const ok = new Set((gm || []).map((m: any) => m.client_id)); ids = ids.filter((i: string) => ok.has(i));
    }
    return { to: ids, cat: 'community', type: 'board', who: await whoOf(r.pro_id, 'Il coach'), title: '1 nuovo avviso in bacheca', body: 'Apri la bacheca per leggerlo.', detail: join([r.title ? cut(r.title, 80) : '', cut(r.body || '', 300)]) || undefined, url: '/#bacheca', tag: 'board-' + r.id, ref: 'board:' + r.id };
  }
  if (t === 'form_assign') {
    if (op === 'UPDATE') { // questionario completato → coach
      if (r.status !== 'done') return null; const c = await prof(r.client_id);
      return { to: [r.pro_id], cat: 'questionari', type: 'form_done', who: full(c, 'Un cliente'), title: '1 questionario compilato', body: 'Apri la scheda del cliente per leggere le risposte.', detail: r.title ? '«' + cut(r.title, 80) + '». Apri la scheda del cliente per leggere le risposte.' : undefined, url: '/#anamnesi?xf=' + r.id, tag: 'formdone-' + r.id, ref: 'formdone:' + r.id };
    }
    return { to: [r.client_id], cat: 'questionari', type: 'form_new', who: await whoOf(r.pro_id, 'Il coach'), title: r.kind === 'check' ? '1 nuovo check-in' : '1 nuovo questionario', body: 'Bastano pochi minuti: lo trovi in app.', detail: r.title ? '«' + cut(r.title, 80) + '». Bastano pochi minuti: lo trovi in app.' : undefined, url: '/#anamnesi', tag: 'form-' + r.id, ref: 'form:' + r.id };
  }
  if (t === 'workout_logs') {
    const c = await prof(r.client_id);
    const notes = [r.note || '', ...((Array.isArray(r.data) ? r.data : []).map((x: any) => x && x.note || ''))].join(' ');
    const pain = PAIN.test(notes) || (r.feeling != null && Number(r.feeling) <= 2);
    return { to: [r.pro_id], cat: pain ? 'dolore' : 'allenamenti', type: pain ? 'pain_signal' : 'workout_done', who: full(c, 'Un cliente'), title: pain ? '1 segnalazione di disagio' : '1 allenamento completato', body: pain ? 'Apri la scheda del cliente per i dettagli.' : 'Apri la scheda del cliente per vedere com’è andata.', detail: logDetail(r) || undefined, url: '/#allenamento', tag: 'wl-' + r.id, ref: 'wl:' + r.id };
  }
  if (t === 'exercise_notes') {
    if (/^\[correzione archiviata\]$/.test(String(r.body || '').trim())) return null; // segno interno, non un messaggio
    if (!r.body && r.file_path) r.body = mediaLab(r.file_type, r.file_name);
    const fromPro = r.sender === r.pro_id;
    if (fromPro) return { to: [r.client_id], cat: 'messaggi', type: 'exercise_note', who: await whoOf(r.pro_id, 'Il coach'), title: '1 risposta su un esercizio', body: 'Apri Allenamento per leggerla.', detail: cut(r.body || '', 300) || undefined, url: '/#allenamento', tag: 'en-' + r.id, ref: 'en:' + r.id };
    const c = await prof(r.client_id); const pain = PAIN.test(String(r.body || ''));
    return { to: [r.pro_id], cat: pain ? 'dolore' : 'risposte', type: pain ? 'pain_signal' : 'exercise_note', who: full(c, 'Un cliente'), title: pain ? '1 segnalazione di disagio' : '1 nota su un esercizio', body: 'Apri la scheda del cliente per i dettagli.', detail: cut(r.body || '', 300) || undefined, url: '/#allenamento', tag: 'en-' + r.id, ref: 'en:' + r.id };
  }
  if (t === 'workouts') {
    if (r.archived) return null; // bozza o scheda archiviata: il cliente non la vede, nessun avviso (Bozze e Approvati, 16/12)
    const future = r.start_date && new Date(r.start_date + 'T00:00:00') > new Date(new Date().toDateString());
    const nmw = String(r.cycle?.prog || (String(r.name || '').includes(' · ') ? String(r.name).split(' · ')[0] : '') || '').trim().slice(0, 80); // nome generale del programma
    return { to: [r.client_id], cat: 'piani', type: 'workout_new', who: await whoOf(r.pro_id, 'Il coach'), title: future ? '1 scheda programmata' : '1 nuova scheda di allenamento', body: (nmw ? '«' + nmw + '». ' : '') + (future ? 'Il tuo coach ha programmato una scheda: la trovi in Allenamento.' : 'La trovi in Allenamento.'), url: '/#allenamento', tag: 'wk-' + r.id, ref: 'wk:' + r.id + ':' + op };
  }
  if (t === 'meal_plans' || t === 'supp_plans') {
    const meal = t === 'meal_plans';
    const start = r.plan && r.plan.start ? String(r.plan.start) : '';
    const future = start && new Date(start + 'T00:00:00') > new Date(new Date().toDateString());
    return { to: [r.client_id], cat: 'piani', type: meal ? 'meal_plan' : 'supp_plan', who: await whoOf(r.pro_id, 'Il coach'),
      title: meal ? (op === 'INSERT' ? '1 nuovo piano alimentare' : 'piano alimentare aggiornato') : (op === 'INSERT' ? '1 nuovo protocollo di integrazione' : 'protocollo di integrazione aggiornato'),
      body: (r.plan && String(r.plan.name || '').trim() ? '«' + String(r.plan.name).trim().slice(0, 80) + '». ' : '') + (future ? 'Il tuo coach ha programmato il piano: lo trovi in app con la data di inizio.' : 'Lo trovi aggiornato in app.'),
      url: (meal ? '/#nutrizione?n=meal-' : '/#integrazione?n=supp-') + r.client_id, tag: (meal ? 'meal-' : 'supp-') + r.client_id, ref: (meal ? 'meal:' : 'supp:') + r.client_id + ':' + (r.updated_at || '') };
  }
  if (t === 'feedback') { // idee e segnalazioni: nuove → amministratore; risposta o stato → chi le ha inviate
    const o: any = r._old || null; // valori prima della modifica (trigger push_event_fb)
    const ST: any = { new: 'ricevuta', planned: 'in programma', doing: 'in lavorazione', verify: 'risolta: verificala tu', done: 'fatta', rejected: 'non prevista' };
    if (op === 'INSERT') { // nuova → amministratore e coach di chi l'ha scritta
      const C = await cfg(); const u = await prof(r.user_id);
      const to = [C.admin_id, u && u.role === 'client' ? u.pro_id : null].filter((x: any) => x && x !== r.user_id); if (!to.length) return null;
      return { to, cat: 'idee', type: 'feedback', who: full(u, 'Un utente'), title: r.kind === 'bug' ? '1 nuova segnalazione di errore' : '1 nuova richiesta', body: 'Apri Idee e segnalazioni per leggerla.', detail: join([r.title ? cut(r.title, 80) : '', cut(r.body || '', 240)]) || undefined, url: '/#idee', tag: 'fb-' + r.id, ref: 'fb:' + r.id }; }
    // risposta dell'autore alla verifica: l'avviso all'amministratore parte dal messaggio nella conversazione, non qui
    if ((r.status === 'done' || r.status === 'doing') && r.verified && r.verified_at && Date.now() - Date.parse(r.verified_at) < 5 * 60e3) return null;
    const u2 = await prof(r.user_id), actor = await whoOf((u2 && u2.pro_id) || (await cfg()).admin_id, 'Il coach');
    if (r.status === 'verify' && (!o || o.status !== 'verify')) return { to: [r.user_id], cat: 'idee', type: 'feedback', who: actor, title: 'segnalazione risolta: ora verificala tu', body: 'Risolta non vuol dire chiusa: prova se funziona e conferma, oppure riaprila.', url: '/#idee', tag: 'fb-' + r.id, ref: 'fbst:' + r.id + ':verify:' + (r.verify_at || '') };
    // ogni azione sulla segnalazione avvisa chi l'ha scritta (stato, risposta, unione, pubblicazione, priorità)
    const stamp = String(r.updated_at || Date.now()), fb = (title: string, body: string, k: string) => ({ to: [r.user_id], cat: 'idee', type: 'feedback', who: actor, title, body, url: '/#idee', tag: 'fb-' + r.id, ref: 'fb' + k + ':' + r.id + ':' + stamp + ':' + r.status + ':' + String(r.reply || '').length + ':' + String(r.prio ?? '') + ':' + String(r.dup_of ?? '') + ':' + (r.shared ? 1 : 0) });
    const replied = !!r.reply && (!o || o.reply !== r.reply);
    if (!o || o.status !== r.status) return fb(`segnalazione ${ST[r.status] || 'aggiornata'}`, replied ? 'C\'è anche una risposta: apri Idee e segnalazioni.' : 'Apri la sezione Idee per i dettagli.', 'st');
    if (replied) return fb(o.reply ? 'risposta aggiornata alla segnalazione' : '1 risposta alla segnalazione', 'Apri Idee e segnalazioni per leggerla.', 'r');
    if (o.dup_of == null && r.dup_of != null) return fb('segnalazione unita a una simile', 'I voti restano validi: la trovi in Idee e segnalazioni.', 'dup');
    if (!o.shared && r.shared) return fb('segnalazione ora visibile a tutti', 'Gli altri utenti possono votarla e commentarla.', 'pub');
    if (o.prio !== r.prio) return fb('priorità segnalazione aggiornata', 'Apri Idee e segnalazioni per i dettagli.', 'pr');
    return null;
  }
  if (t === 'feedback_comments') { // commento pubblico → chi ha scritto la segnalazione (e l'amministratore)
    const C = await cfg(); const { data: f } = await sb.from('feedback').select('id,user_id').eq('id', r.feedback_id).maybeSingle(); if (!f) return null;
    const to = [f.user_id, C.admin_id].filter((x: any) => x && x !== r.user_id); if (!to.length) return null;
    return { to, cat: 'idee', type: 'feedback_msg', who: r.anon ? 'Utente anonimo' : (String(r.name || '').trim() || await whoOf(r.user_id, 'Un utente')), title: '1 nuovo commento su una segnalazione', body: 'Apri Idee e segnalazioni per leggerlo.', detail: ((r.anon || !r.name ? '' : r.name + ': ') + cut(r.body || '', 300)).trim() || undefined, url: '/#idee', tag: 'fb-' + f.id, ref: 'fbc:' + r.id };
  }
  if (t === 'feedback_msgs') { // conversazione dentro una segnalazione: admin ↔ chi l'ha aperta
    const C = await cfg(); const { data: f } = await sb.from('feedback').select('id,user_id,title').eq('id', r.feedback_id).maybeSingle(); if (!f) return null;
    const fromAdmin = r.sender === C.admin_id, to = fromAdmin ? f.user_id : C.admin_id; if (!to || to === r.sender) return null;
    return { to: [to], cat: 'idee', type: 'feedback_msg', who: await whoOf(r.sender, fromAdmin ? 'Il coach' : 'Un utente'), title: fromAdmin ? '1 risposta alla segnalazione' : /^✓ Verificata/.test(String(r.body || '')) ? 'segnalazione verificata: funziona' : /^✗ Verificata/.test(String(r.body || '')) ? 'segnalazione riaperta: non funziona ancora' : '1 nuovo messaggio su una segnalazione', body: 'Apri la sezione Idee per leggerlo.', detail: join([f.title ? '«' + cut(f.title, 60) + '»' : '', cut(r.body || '', 300)]) || undefined, url: '/#idee', tag: 'fb-' + f.id, ref: 'fbm:' + r.id };
  }
  if (t === 'activities') { // attività del cliente → coach, a mano o automatica da Garmin, telefono e altri dispositivi (Davide 24/12)
    if (op !== 'INSERT' || r.hidden) return null;
    const c = await prof(r.client_id); if (!c || !c.pro_id) return null;
    if (r.source !== 'manual') {
      // primo collegamento o recupero dello storico: niente raffica di avvisi per attività di giorni fa
      if (Date.now() - Date.parse(r.start_at || r.day + 'T12:00:00Z') > 3 * 864e5) return null;
      // la stessa attività già arrivata da un'altra fonte (es. orologio e telefono, o segnata a mano): un avviso solo
      const { data: same } = await sb.from('activities').select('id,min').eq('client_id', r.client_id).eq('day', r.day).eq('type', r.type).neq('source', r.source).lt('id', r.id);
      if ((same || []).some((x: any) => Math.abs((Number(x.min) || 0) - (Number(r.min) || 0)) <= 5)) return null;
    }
    const SRC: Record<string, string> = { garmin: 'Garmin', phone: 'telefono', oura: 'Oura', whoop: 'Whoop', polar: 'Polar', withings: 'Withings', google: 'Google', fitbit: 'Fitbit', file: 'file' };
    const src = r.source === 'manual' ? '' : 'da ' + (SRC[r.source] || r.source);
    return { to: [c.pro_id], cat: 'allenamenti', type: 'activity', who: full(c, 'Un cliente'), title: actTitle(r), body: 'Apri la sua scheda per i dettagli.', detail: join([actDetail(r, Number(r.kcal) > 0 ? {} : await bodyOf(r.client_id)), src]) || undefined, url: '/#clienti', tag: 'act-' + r.id, ref: 'act:' + r.id };
  }
  if (t === 'food_diary') { // diario alimentare: ogni pasto registrato dal cliente → coach, con il totale del giorno (Davide 16/12)
    const c = await prof(r.client_id); const pro = r.pro_id || c?.pro_id; if (!pro || pro === r.client_id) return null;
    const { data: day } = await sb.from('food_diary').select('meal,name,kcal,p,c,f,grams').eq('client_id', r.client_id).eq('day', r.day);
    const rows = day || [], meal = rows.filter((x: any) => x.meal === r.meal), tot = (a: any[], k: string) => Math.round(a.reduce((n, x) => n + (Number(x[k]) || 0), 0));
    const items = meal.map((x: any) => cut(x.name || '', 40) + (x.grams ? ' ' + num(x.grams, 0) + ' g' : '')).filter(Boolean).slice(0, 5).join(', ');
    const pm = tot(rows, 'p'), cm = tot(rows, 'c'), fm = tot(rows, 'f');
    return { to: [pro], cat: 'progressi', type: 'diary', who: full(c, 'Un cliente'), title: `diario compilato: ${cut(r.meal || 'pasto', 40)}`, body: 'Apri la scheda del cliente per vedere la giornata.',
      detail: join([items, tot(meal, 'kcal') ? tot(meal, 'kcal') + ' kcal' : '', r.note ? 'Note: ' + cut(r.note, 100) : '', 'Oggi ' + rows.length + ' voci, ' + tot(rows, 'kcal') + ' kcal' + (pm || cm || fm ? ' (P ' + pm + ' · C ' + cm + ' · G ' + fm + ')' : '')]),
      url: '/#clienti', tag: 'fd-' + r.client_id + '-' + r.day, ref: 'fd:' + r.id };
  }
  if (t === 'progress_entries') { // peso e misure → coach (una notifica ogni 10 minuti di modifiche)
    const c = await prof(r.client_id); const pro = r.pro_id || c?.pro_id; if (!pro || pro === r.client_id) return null;
    const m = r.metrics || {}, L: any = { weight: ['Peso', 'kg'], fat: ['Grasso', '%'], fatKg: ['Grasso', 'kg'], muscle: ['Muscolo', 'kg'], musclePct: ['Muscolo', '%'], water: ['Acqua', '%'], visceral: ['Viscerale', ''], bmi: ['BMI', ''], waist: ['Vita', 'cm'], hips: ['Fianchi', 'cm'], chest: ['Petto', 'cm'], arm: ['Braccio', 'cm'], thigh: ['Coscia', 'cm'], neck: ['Collo', 'cm'], calf: ['Polpaccio', 'cm'] };
    const known = Object.keys(L).filter(k => m[k] != null && m[k] !== '').map(k => L[k][0] + ' ' + num(m[k], 1) + (L[k][1] ? ' ' + L[k][1] : ''));
    const CI: any = { waist: 'Vita', hips: 'Fianchi', abdominal: 'Addome', chest: 'Petto', arm: 'Braccio', thigh: 'Coscia', neck: 'Collo', calf: 'Polpaccio' }, ci = m.circ || {};
    known.push(...Object.keys(ci).filter(k => ci[k] != null && ci[k] !== '').map(k => (CI[k] || k) + ' ' + num(ci[k], 1) + ' cm'));
    const other = Object.keys(m).filter(k => !L[k] && typeof m[k] === 'number').length;
    const when = String(r.updated_at || r.created_at || '').slice(0, 15);
    return { to: [pro], cat: 'progressi', type: 'progress', who: full(c, 'Un cliente'), title: 'peso e misure aggiornati', body: 'Apri la scheda del cliente per i dettagli.',
      detail: join([...known.slice(0, 10), other ? '+' + other + ' altri valori' : '', r.note ? 'Note: ' + cut(r.note, 100) : '']) || undefined, url: '/#clienti', tag: 'pe-' + r.client_id, ref: 'pe:' + r.id + ':' + when };
  }
  if (t === 'progress_photos') { // foto progressi → coach, una notifica per caricamento (le foto dello stesso momento insieme)
    const c = await prof(r.client_id); const pro = r.pro_id || c?.pro_id; if (!pro || pro === r.client_id) return null;
    await new Promise(res => setTimeout(res, 4000)); // lascia arrivare le altre foto dello stesso caricamento
    const since = new Date(Date.parse(r.created_at) - 10 * 60e3).toISOString();
    const { data: ph } = await sb.from('progress_photos').select('id,angle,weight,note,created_at').eq('client_id', r.client_id).gte('created_at', since).order('id');
    const set = ph || [], firstId = set.length ? set[0].id : r.id; if (firstId !== r.id) return null; // ne avvisa solo la prima foto del gruppo
    const A: any = { front: 'fronte', side: 'lato', back: 'retro' }, ang = [...new Set(set.map((x: any) => A[x.angle] || x.angle).filter(Boolean))].join(', ');
    const w = set.find((x: any) => x.weight), n = set.find((x: any) => String(x.note || '').trim());
    return { to: [pro], cat: 'progressi', type: 'photos', who: full(c, 'Un cliente'), title: `${set.length > 1 ? set.length + ' foto' : '1 foto'} dei progressi`, body: 'Apri Foto progressi per vederle.',
      detail: join([ang ? 'Foto: ' + ang : '', w ? 'peso ' + num(w.weight, 1) + ' kg' : '', n ? 'Note: ' + cut(n.note, 100) : '']) || undefined, url: '/#foto?n=ph-' + r.id, tag: 'ph-' + r.client_id, ref: 'ph:' + r.id };
  }
  if (t === 'points' && r.kind === 'bonus') return { to: [r.user_id], cat: 'sistema', type: 'points', who: await whoOf(r.pro_id || (await prof(r.user_id))?.pro_id, 'Il coach'), title: `+${r.pts} punti`, body: 'Li trovi sulla tua mappa.', url: '/#mappa', tag: 'pt-' + r.id, ref: 'pt:' + r.id };
  if (t === 'appointments') {
    const when = r.starts_at ? new Date(r.starts_at).toLocaleString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' }) : '';
    if (op === 'INSERT' && r.status === 'requested') { const c = await prof(r.client_id);
      return { to: [r.pro_id], cat: 'agenda', type: 'appt_request', who: full(c, 'Un cliente'), title: '1 richiesta di appuntamento', body: when ? 'Per ' + when + ': apri Agenda per confermare.' : 'Apri Agenda per confermare.', url: '/#agenda', tag: 'ap-' + r.id, ref: 'ap:' + r.id }; }
    if (op === 'UPDATE' && (r.status === 'confirmed' || r.status === 'cancelled')) return { to: [r.client_id], cat: 'agenda', type: 'appt_status', who: await whoOf(r.pro_id, 'Il coach'), title: r.status === 'confirmed' ? 'appuntamento confermato' : 'appuntamento annullato', body: when ? 'Appuntamento di ' + when + '.' : 'Apri Agenda per i dettagli.', url: '/#agenda', tag: 'ap-' + r.id, ref: 'apst:' + r.id + ':' + r.status };
    if (op === 'INSERT' && r.status === 'confirmed') return { to: [r.client_id], cat: 'agenda', type: 'appt_status', who: await whoOf(r.pro_id, 'Il coach'), title: '1 nuovo appuntamento', body: when ? 'Appuntamento di ' + when + '.' : 'Apri Agenda per i dettagli.', url: '/#agenda', tag: 'ap-' + r.id, ref: 'ap:' + r.id };
    return null;
  }
  if (t === 'profiles') { // nuovo cliente collegato al coach
    if (r.role !== 'client' || !r.pro_id) return null;
    return { to: [r.pro_id], cat: 'clienti_nuovi', type: 'new_client', who: full(r, 'Un cliente'), title: '1 nuovo cliente collegato', body: 'Lo trovi in Clienti: prepara questionario e scheda.', url: '/#clienti', tag: 'nc-' + r.id, ref: 'nc:' + r.id };
  }
  if (t === 'client_subs') { // abbonamenti e pagamenti dei clienti
    const c = await prof(r.client_id);
    return { to: [r.pro_id], cat: 'pagamenti', type: 'payment', who: full(c, 'Un cliente'), title: 'abbonamento aggiornato', body: 'Apri Abbonamento per i dettagli.', url: '/#abbonamento', tag: 'sub-' + r.id, ref: 'sub:' + r.id + ':' + (r.updated_at || op) };
  }
  if (t === 'automation_runs') { // generazione/automazione AI eseguita (ogni riga è un'esecuzione completata)
    return { to: [r.pro_id || r.user_id].filter(Boolean), cat: 'ai', type: 'ai_done', who: await whoOf(r.pro_id || r.user_id, 'Il coach'), title: 'automazione completata', body: 'Apri Automazioni per vedere il risultato.', url: '/#automazioni', tag: 'air-' + r.id, ref: 'air:' + r.id };
  }
  if (t === 'health_days' || t === 'wearable_metrics') { // nuovi dati wearable/salute (una notifica al giorno per cliente)
    const uid = r.client_id || r.user_id; if (!uid) return null;
    const day = String(r.day || r.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const c = await prof(uid); const to = [uid]; if (c && c.pro_id) to.push(c.pro_id);
    return { to, cat: 'wearable', type: 'wearable', who: full(c, 'Cliente'), title: 'nuovi dati dal dispositivo', body: 'Sonno, recupero e attività aggiornati in app.', url: '/#progressi', tag: 'wr-' + uid, ref: 'wr:' + uid + ':' + day };
  }
  if (t === 'wearable_connections') { // dispositivo da ricollegare (solo al cliente, una volta al giorno)
    if (!r.user_id) return null;
    const dev = String(r.provider || 'dispositivo'); const name = dev.charAt(0).toUpperCase() + dev.slice(1);
    const day = new Date().toISOString().slice(0, 10);
    // 'connected': l'ha appena fatto il cliente stesso e la sincronizzazione lo riscrive più volte al giorno: nessun avviso
    if (r.status === 'error' || r.status === 'expired' || r.status === 'revoked') return { to: [r.user_id], cat: 'wearable', type: 'wearable', who: await whoOf(r.user_id, 'Cliente'), title: `ricollega ${name}`, body: 'Il collegamento si è interrotto: aprilo e tocca Collega per riprendere i dati.', url: '/#dispositivi', tag: 'wc-' + r.id, ref: 'wc:' + r.id + ':' + r.status + ':' + day };
    return null;
  }
  return null;
}

// FCM HTTP v1 (solo se in push_cfg c'è fcm_sa = JSON del service account Firebase)
let fcmTok: { t: string; exp: number } | null = null;
const b64u = (b: ArrayBuffer | string) => btoa(typeof b === 'string' ? b : String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function fcmToken(sa: any) {
  if (fcmTok && fcmTok.exp > Date.now() + 60e3) return fcmTok.t;
  const now = Math.floor(Date.now() / 1000), head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64u(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''); const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(head + '.' + claim));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${head}.${claim}.${b64u(sig)}` });
  const j = await r.json(); fcmTok = { t: j.access_token, exp: Date.now() + (j.expires_in || 3000) * 1000 }; return fcmTok.t;
}

// Telefono del professionista (Davide 16/12): push_keep lega un telefono (token FCM/Expo) al profilo pro anche quando
// sull'app è aperto un altro account o il pro è uscito. Le sue notifiche arrivano lì comunque; doppioni per lo stesso utente e token esclusi.
async function withKeep(subs: any[], users: string[]) {
  const { data: keep, error } = await sb.from('push_keep').select('user_id,endpoint,kind').in('user_id', users);
  if (error || !keep || !keep.length) return subs;
  const have = new Set(subs.map((s: any) => s.user_id + '|' + s.endpoint));
  return subs.concat(keep.filter((k: any) => !have.has(k.user_id + '|' + k.endpoint)).map((k: any) => ({ ...k, id: null, keep: true })));
}
const dropSub = (s: any) => s.keep ? sb.from('push_keep').delete().eq('user_id', s.user_id).eq('endpoint', s.endpoint) : sb.from('push_subs').delete().eq('id', s.id);

// invia la push a chi ha le notifiche attive e la categoria abilitata; badge = notifiche non lette nel centro
const NOTIFY_CAT: Record<string, string> = { message: 'messaggi', form_done: 'questionari', form_new: 'questionari', workout_done: 'allenamenti', activity: 'allenamenti', diary: 'progressi', progress: 'progressi', photos: 'progressi', pain_signal: 'dolore', exercise_note: 'risposte', map_note: 'risposte', map_status: 'risposte', map_reply: 'risposte', com_post: 'community', com_comment: 'community', com_mention: 'community', space_request: 'community', space_request_ok: 'community', space_request_no: 'community', board: 'community', feedback: 'idee', feedback_msg: 'idee', appt_request: 'agenda', appt_status: 'agenda', new_client: 'clienti_nuovi', payment: 'pagamenti', wearable: 'wearable', ai_done: 'ai', workout_new: 'piani', plan_msg: 'piani', meal_plan: 'piani', supp_plan: 'piani', points: 'sistema', test: 'sistema' };
const LEGACY_CAT: Record<string, string> = { questionari: 'checkin', allenamenti: 'checkin', dolore: 'checkin', risposte: 'messaggi' };
async function deliver(m: Msg & { force?: boolean }) {
  const C = await cfg(); const out = { web: 0, fcm: 0, expo: 0, gone: 0, err: [] as string[] };
  if (C.vapid_public && C.vapid_private) webpush.setVapidDetails(C.vapid_subject || 'mailto:noreply@example.com', C.vapid_public, C.vapid_private);
  const to = [...new Set(m.to.filter(Boolean))]; if (!to.length) return out;
  const { data: ps } = await sb.from('profiles').select('id,role,prefs').in('id', to);
  const on = (ps || []).filter((p: any) => {
    if (m.force) return true; // prova richiesta dall'utente: parte sempre se c'è un'iscrizione
    const pr = p.prefs || {}; if (pr.push === false) return false;
    const cats = pr.pushCats || {};
    if (cats[m.cat] === false) return false;
    if (cats[m.cat] === undefined && LEGACY_CAT[m.cat] && cats[LEGACY_CAT[m.cat]] === false) return false;
    // scelte del coach in Notifiche > Come e quando (prefs.notify.ch): push spenta per quel tipo di avviso
    const nc = (pr.notify || {}).ch || {}, k = NOTIFY_CAT[m.type]; return !(k && nc[k] && nc[k].push === false);
  }).map((p: any) => p.id); if (!on.length) return out;
  const plain0 = new Set((ps || []).filter((p: any) => (p.prefs || {}).pushDetail === false).map((p: any) => p.id)); // chi vuole solo il testo generico
  const bodyFor = (u: string) => m.detail && !plain0.has(u) ? m.detail : m.body;
  const { data: subs0 } = await sb.from('push_subs').select('*').in('user_id', on);
  const subs: any[] = await withKeep(subs0 || [], on); if (!subs.length) return out;
  const badge: Record<string, number> = {};
  for (const u of new Set(subs.map((s: any) => s.user_id))) {
    // Numero sull'icona = lo stesso che l'app mostra sulla campanella (web/nbadge.js). Prima erano tutte le non lette di sempre:
    // a un cliente l'icona segnava 51 e dentro ce n'erano 2 (Davide 24/12).
    const pu: any = (ps || []).find((p: any) => p.id === u) || {}; let n = 0;
    if (pu.role === 'pro') { const { data: st } = await sb.from('push_state').select('unread').eq('user_id', u).maybeSingle(); n = (st?.unread || 0) + 1; } // l'app scrive il suo totale con push_seen(n): questa si somma
    else {
      const bs = ((pu.prefs || {}).notify || {}).bellSeen; let q = sb.from('notifications').select('ref').eq('user_id', u).is('read_at', null);
      if (bs && !bs.restored && (bs.ts || bs.at)) q = q.gt('created_at', bs.ts || new Date(bs.at).toISOString()); // solo quelle arrivate dopo l'ultima apertura
      const oggi = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' }); // promemoria dei giorni passati: scaduti, non contano (web/remocc.js)
      n = ((await q.limit(1000)).data || []).filter((x: any) => { const o = /^rem:\d+:(\d{4}-\d\d-\d\d):/.exec(x.ref || ''); return !o || o[1] >= oggi; }).length;
    }
    badge[u as string] = n;
    await sb.from('push_state').upsert({ user_id: u, unread: n, updated_at: new Date().toISOString() });
  }
  const sa = C.fcm_sa ? JSON.parse(C.fcm_sa) : null;
  /* Tasti dentro la notifica dei promemoria (#13 Mirko, app Android dalla build 20): acqua 250/500/altro, «Preso» per il resto.
     Il codice tok vale solo per quel promemoria. Se manca qualcosa parte la notifica di sempre. */
  let act: { cat: string; tok: string } | null = null;
  const rm = m.type === 'reminder' && /^rem:(\d+):(\d{4}-\d\d-\d\d):(\d\d:\d\d)$/.exec(m.ref || '');
  if (rm) try {
    const [{ data: c }, { data: l }] = await Promise.all([sb.from('client_reminders').select('kind').eq('id', +rm[1]).maybeSingle(),
      sb.from('client_reminder_log').select('tok').eq('reminder_id', +rm[1]).eq('day', rm[2]).eq('slot', rm[3]).maybeSingle()]);
    if (c && l && l.tok) act = { cat: c.kind === 'water' ? 'acqua' : 'preso', tok: l.tok };
  } catch { act = null; }
  // risposta rapida: un codice per ogni persona che la riceve; senza tabella (step 75 non eseguito) parte la notifica di sempre
  const build = (s: any) => +((/^android-app\/(\d+)$/.exec(s.ua || '') || [])[1] || 0), Q: Record<string, any> = {}; let lines: { t: string; at: string }[] = [], multiT = '';
  if (m.type === 'message' && m.q) try { // più messaggi non letti della stessa persona: nella notifica si leggono tutti, non solo l'ultimo
    const { data: L } = await sb.from('messages').select('id,kind,body,file_name,file_type,duration,transcript,created_at').eq('client_id', m.q.client).eq('pro_id', m.q.pro).neq('sender', to[0]).is('read_at', null).gt('created_at', new Date(Date.now() - 2 * 864e5).toISOString()).order('created_at', { ascending: false }).limit(6);
    lines = (L || []).filter((x: any) => x.id <= +m.q!.ref.slice(4)).reverse().map((x: any) => ({ t: cut(x.kind === 'audio' ? join(['🎤 Vocale', x.transcript]) : x.kind === 'file' ? join([mediaLab(x.file_type, x.file_name), plain(x.body)]) : plain(x.body) + reOf(x), 180), at: x.created_at })).filter((x: any) => x.t);
    if (lines.length > 1) multiT = titled({ ...m, title: lines.length + ' nuovi messaggi' });
  } catch { lines = []; }
  if (m.q) await Promise.all([...new Set(subs.map((s: any) => s.user_id))].map(async (u: any) => { try {
    const p = (ps || []).find((x: any) => x.id === u); if (!p || (p.prefs?.quick || {}).off === true) return;
    const { data: a, error } = await sb.from('push_actions').insert({ user_id: u, client_id: m.q!.client || null, pro_id: m.q!.pro || null, kind: m.q!.k, ref: m.q!.ref, nref: m.ref, label: m.q!.lab || null }).select('tok').single();
    if (!error && a) Q[u] = { tok: a.tok, k: m.q!.k, ...(await quickFor(m.q!, p)) };
  } catch { /* notifica normale */ } }));
  if (m.q && Math.random() < .05) await sb.from('push_actions').delete().lt('expires_at', new Date().toISOString());
  const multi = (u: string) => lines.length > 1 && !plain0.has(u) ? lines.slice(-4).map(x => x.t).join('\n') : bodyFor(u);
  const canAct = (s: any) => act && build(s) >= 20;
  let ava = ''; // foto di chi scrive, solo se è un indirizzo pubblico
  if (m.q && m.q.client && Object.keys(Q).length && subs.some((s: any) => build(s) >= 21)) try { const w = to[0] === m.q.client ? m.q.pro : m.q.client, { data: a } = await sb.from('profiles').select('avatar_url').eq('id', w).maybeSingle(); if (/^https:\/\//.test((a && a.avatar_url) || '') && a!.avatar_url.length < 500) ava = a!.avatar_url; } catch { ava = ''; }
  const expoSubs = subs.filter((s: any) => s.kind === 'expo');
  if (expoSubs.length) { // Expo Push API: un'unica chiamata per tutti i token Expo
    try {
      const msgs = expoSubs.map((s: any) => ({ to: s.endpoint, title: multiT || titled(m), body: multi(s.user_id), sound: 'default', badge: badge[s.user_id] || 1, channelId: 'default', data: { url: m.url } }));
      const r = await fetch('https://exp.host/--/api/v2/push/send', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(msgs) });
      const j = await r.json().catch(() => ({}));
      const tickets = Array.isArray(j.data) ? j.data : [];
      for (let i = 0; i < tickets.length; i++) {
        const tk = tickets[i];
        if (tk && tk.status === 'ok') out.expo++;
        else if (tk && tk.details && tk.details.error === 'DeviceNotRegistered') { await sb.from('push_subs').delete().eq('id', expoSubs[i].id); out.gone++; }
        else if (tk) out.err.push('expo ' + (tk.details?.error || tk.message || 'errore'));
      }
      if (!r.ok && !tickets.length) out.err.push('expo http ' + r.status);
    } catch (e: any) { out.err.push('expo ' + String(e?.message || e).slice(0, 120)); }
  }
  await Promise.all(subs.filter((s: any) => s.kind !== 'expo').map(async (s: any) => {
    const q = Q[s.user_id], payload: any = { title: multiT || titled(m), body: multi(s.user_id), url: m.url, tag: m.tag, badge: badge[s.user_id] || 1 };
    const quickFcm = q && s.kind === 'fcm' && build(s) >= 21;
    if (q && s.kind === 'web') payload.q = q;
    try {
      if (s.kind === 'web') { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 86400, urgency: 'high' }); out.web++; }
      else if (s.kind === 'fcm' && sa) {
        const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, { method: 'POST', headers: { authorization: 'Bearer ' + await fcmToken(sa), 'content-type': 'application/json' },
          // con i tasti il messaggio deve essere di soli dati: lo disegna l'app (expo-notifications) con la categoria giusta
          // risposta rapida (build 21): anche qui soli dati, la disegna il modulo notifx dell'app; title/message servono di riserva a expo-notifications
          body: JSON.stringify(quickFcm ? { message: { token: s.endpoint, data: { mq: '1', title: payload.title, message: payload.body, body: JSON.stringify({ url: m.url }), url: m.url, tag: m.tag, badge: String(payload.badge), channelId: 'default', kind: q.k, tok: q.tok, who: String(m.who || ''), what: m.title,
            emo: JSON.stringify(q.emo), fra: JSON.stringify(q.fra), msgs: JSON.stringify(lines.length && !plain0.has(s.user_id) ? lines : []), ava }, android: { priority: 'high', ttl: '86400s' } } } : canAct(s) ? { message: { token: s.endpoint, data: { title: payload.title, message: payload.body, body: JSON.stringify({ url: m.url, tok: act!.tok }), url: m.url, categoryId: act!.cat, channelId: 'default', tag: m.tag, badge: String(payload.badge) }, android: { priority: 'high', ttl: '3600s' } } } : { message: { token: s.endpoint, notification: { title: payload.title, body: payload.body }, data: { url: m.url, badge: String(payload.badge) }, android: { priority: 'high', notification: { tag: m.tag, notification_count: payload.badge, channel_id: 'default' } } } }) });
        if (r.status === 404 || r.status === 400) { const j = await r.json().catch(() => ({})); if (/UNREGISTERED|INVALID_ARGUMENT/.test(JSON.stringify(j))) { await dropSub(s); out.gone++; } else out.err.push(JSON.stringify(j).slice(0, 200)); }
        else if (!r.ok) out.err.push('fcm ' + r.status); else out.fcm++;
      }
    } catch (e: any) {
      if (e && (e.statusCode === 404 || e.statusCode === 410)) { await dropSub(s); out.gone++; } else out.err.push(String(e?.message || e).slice(0, 160));
    }
  }));
  return out;
}

// crea le righe nel centro notifiche (una per destinatario, anti-doppioni su ref) e poi invia le push
// r213: ogni notifica porta dentro quello che rappresenta: l'indirizzo riceve l'elemento preciso (n=tag, es. wl-123 = allenamento 123)
const deepUrl = (url: string, tag: string) => { if (!url || !tag || /[?&]n=/.test(url) || !url.includes('#')) return url; return url + (url.split('#')[1].includes('?') ? '&' : '?') + 'n=' + encodeURIComponent(tag); };
async function notify(m0: Msg) {
  const m: Msg = { ...m0, url: deepUrl(m0.url, m0.tag) };
  const to = [...new Set(m.to.filter(Boolean))]; if (!to.length) return { web: 0, fcm: 0, expo: 0, gone: 0, err: [] as string[], saved: 0 };
  // categorie del centro notifiche ammesse dal vincolo notifications_category_check: 'progressi' (diario, foto, misure) vi entra come 'risposte'
  const rows = to.map(u => ({ user_id: u, category: m.cat === 'progressi' ? 'risposte' : m.cat, type: m.type, title: titled(m), body: m.detail || m.body, url: m.url, ref: m.ref })); // dentro l'app si legge il contenuto
  const { data: ins, error } = await sb.from('notifications').upsert(rows, { onConflict: 'user_id,ref', ignoreDuplicates: true }).select('user_id');
  const saved = (ins || []).map((x: any) => x.user_id);
  if (error) { /* centro non disponibile (SQL non ancora eseguito): la push parte comunque */ const d = await deliver(m); return { ...d, saved: 0, center: error.message.slice(0, 120) }; }
  if (!saved.length) return { web: 0, fcm: 0, expo: 0, gone: 0, err: [] as string[], saved: 0, skip: 'già presente nel centro' };
  const d = await deliver({ ...m, to: saved });
  return { ...d, saved: saved.length };
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const u = new URL(req.url);
    if (req.method === 'GET' && u.searchParams.has('gs')) { // configurazione client Firebase per la build dell'app Android (non segreta)
      const C = await cfg(); if (!C.fcm_gs) return new Response('', { status: 404, headers: CORS });
      return new Response(C.fcm_gs, { headers: { 'content-type': 'application/json', ...CORS } });
    }
    if (req.method === 'GET') { // diagnosi: configurazione presente, nessun dato personale
      const C = await cfg(); const { count } = await sb.from('push_subs').select('id', { count: 'exact', head: true });
      const { count: fc } = await sb.from('push_subs').select('id', { count: 'exact', head: true }).eq('kind', 'fcm');
      const { count: ec } = await sb.from('push_subs').select('id', { count: 'exact', head: true }).eq('kind', 'expo');
      const { count: nc } = await sb.from('notifications').select('id', { count: 'exact', head: true });
      return J({ ok: true, vapid: !!(C.vapid_public && C.vapid_private), fcm: !!C.fcm_sa, gs: !!C.fcm_gs, admin: !!C.admin_id, subs: count || 0, fcm_subs: fc || 0, expo_subs: ec || 0, center: nc != null });
    }
    const b = await req.json().catch(() => ({}));
    if (b.setup) { // collegamento Firebase dall'app: solo l'account amministratore (push_cfg.admin_id)
      const tok = (req.headers.get('authorization') || '').replace(/^Bearer /, ''); const { data } = await sb.auth.getUser(tok);
      const C = await cfg(); if (!data?.user || !C.admin_id || data.user.id !== C.admin_id) return J({ ok: false, error: 'solo l\'amministratore' }, 403);
      const rows: { k: string; v: string }[] = [];
      for (const f of [b.setup.a, b.setup.b]) {
        if (!f) continue; let j: any; try { j = typeof f === 'string' ? JSON.parse(f) : f; } catch { return J({ ok: false, error: 'file non leggibile' }, 400); }
        if (j.type === 'service_account' && j.private_key && j.client_email && j.project_id) rows.push({ k: 'fcm_sa', v: JSON.stringify(j) });
        else if (j.project_info && Array.isArray(j.client)) {
          if (!j.client.some((c: any) => c?.client_info?.android_client_info?.package_name === 'com.davidecoach.app')) return J({ ok: false, error: 'google-services.json senza il pacchetto com.davidecoach.app' }, 400);
          rows.push({ k: 'fcm_gs', v: JSON.stringify(j) });
        } else return J({ ok: false, error: 'file non riconosciuto: servono google-services.json o la chiave dell\'account di servizio' }, 400);
      }
      if (!rows.length) return J({ ok: false, error: 'nessun file' }, 400);
      const { error } = await sb.from('push_cfg').upsert(rows, { onConflict: 'k' }); if (error) return J({ ok: false, error: error.message }, 500);
      CFG = null; const N = await cfg(); return J({ ok: true, fcm: !!N.fcm_sa, gs: !!N.fcm_gs });
    }
    if (b.test && typeof b.test === 'string') { // prova: notifica a chi l'ha chiesta (centro + push), solo con token valido
      const tok = (req.headers.get('authorization') || '').replace(/^Bearer /, ''); const { data } = await sb.auth.getUser(tok);
      if (!data?.user || data.user.id !== b.test) return J({ ok: false, error: 'non autorizzato' }, 401);
      return J({ ok: true, sent: await notify({ to: [b.test], cat: 'sistema', type: 'test', who: await whoOf(b.test, 'Meridian'), title: 'notifiche attive', body: 'Da ora ricevi qui gli avvisi di Davide Coach.', url: '/#oggi', tag: 'test', ref: 'test:' + Date.now(), force: true }) });
    }
    const t = String(b.t || ''), op = String(b.op || 'INSERT'), id = b.id, cid = b.cid;
    if (!t || (id == null && !cid)) return J({ ok: false, error: 'evento vuoto' }, 400);
    const ALLOWED = ['messages','map_notes','com_posts','com_comments','com_space_requests','posts','form_assign','workout_logs','workouts','points','feedback','feedback_msgs','feedback_comments','meal_plans','supp_plans','exercise_notes','notifications','appointments','profiles','client_subs','automation_runs','health_days','wearable_metrics','wearable_connections','activities','food_diary','progress_entries','progress_photos'];
    if (!ALLOWED.includes(t)) return J({ ok: false, error: 'tabella non ammessa' }, 400);
    if (t === 'notifications') { // riga già creata dal job giornaliero: invia solo la push
      const { data: row } = await sb.from('notifications').select('*').eq('id', id).maybeSingle();
      if (!row) return J({ ok: false, error: 'riga assente' });
      const { error: dup } = await sb.from('push_log').insert({ k: 'notif:' + id }); if (dup) return J({ ok: true, skip: 'già inviata' });
      const rp = await prof(row.user_id);
      const coachTypes = ['plan_start_tomorrow','plan_start_today','plan_week','meal_start_tomorrow','meal_start_today','meal_week','supp_start_tomorrow','supp_start_today','supp_week','form_due','day_report'];
      const who = rp && rp.role !== 'pro' && rp.pro_id && coachTypes.includes(row.type) ? await whoOf(rp.pro_id, 'Il coach') : full(rp, 'Meridian');
      const m2: Msg = { to: [row.user_id], cat: row.category, type: row.type, who, title: row.title, body: row.body, url: row.url, ref: row.ref || '',
        tag: /^rem:\d+:/.test(row.ref || '') ? row.ref.split(':').slice(0, 2).join('-') : 'n-' + row.id }; // promemoria: il nuovo prende il posto del precedente sul telefono, invece di accumularsi
      if (titled(m2) !== row.title) await sb.from('notifications').update({ title: titled(m2) }).eq('id', row.id); // in-app stessa derivazione della push
      return J({ ok: true, sent: await deliver(m2) });
    }
    const byClient = t === 'meal_plans' || t === 'supp_plans'; // PK = client_id
    const byDay = t === 'health_days' || t === 'wearable_metrics'; // niente id: ultima riga del cliente
    const { data: row } = byDay
      ? { data: (await sb.from(t).select('*').eq(t === 'wearable_metrics' ? 'user_id' : 'client_id', cid || id).order('day', { ascending: false }).limit(1)).data?.[0] }
      : byClient
      ? await sb.from(t).select('*').eq('client_id', cid || id).maybeSingle()
      : await sb.from(t).select('*').eq('id', id).maybeSingle(); // la riga vera, non quella ricevuta
    if (!row) return J({ ok: false, error: 'riga assente' });
    const key = `${t}:${byClient || byDay ? (row.client_id || row.user_id) : id}:${op}:${row.status || ''}:${row.reply ? 1 : 0}:${row.updated_at || row.day || ''}${t === 'feedback' && b.old ? ':' + JSON.stringify(b.old).length + ':' + String(b.old.status || '') + ':' + String(row.prio ?? '') + ':' + String(row.dup_of ?? '') + ':' + (row.shared ? 1 : 0) + ':' + String(row.reply || '').length : ''}`;
    const { error: dup } = await sb.from('push_log').insert({ k: key }); if (dup) return J({ ok: true, skip: 'già inviata' });
    if (byClient && op === 'UPDATE') { // il coach può salvare più volte di fila: una sola notifica ogni 15 minuti
      const since = new Date(Date.now() - 15 * 60e3).toISOString();
      const { data: recent } = await sb.from('notifications').select('id').eq('user_id', row.client_id).eq('type', t === 'meal_plans' ? 'meal_plan' : 'supp_plan').gte('created_at', since).limit(1);
      if (recent && recent.length) return J({ ok: true, skip: 'aggiornamento ravvicinato' });
    }
    const m = await plan(t, op, t === 'feedback' && b.old ? { ...row, _old: b.old } : row); if (!m) return J({ ok: true, skip: 'nessun destinatario' });
    try { m.q = await quickOf(t, row, m); } catch { m.q = null; }
    const men = m.men || []; // prima chi è taggato, poi gli altri: stesso ref, quindi una sola notifica a testa
    const tagged = men.length ? await notify({ ...m, to: men, type: 'com_mention', title: t === 'com_comments' ? 'ti ha menzionato in un commento' : 'ti ha menzionato', body: 'Apri la community per leggerlo.' }) : undefined;
    return J({ ok: true, tagged, sent: await notify({ ...m, to: m.to.filter(x => !men.includes(x)) }) });
  } catch (e: any) { return J({ ok: false, error: String(e?.message || e).slice(0, 200) }, 500); }
});
