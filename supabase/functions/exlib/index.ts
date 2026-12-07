// Libreria esercizi: anteprima dei link (og:image/titolo) e import da una cartella Google Drive condivisa con link.
// POST { action: 'preview', url }                → { url, title, image, site }
// POST { action: 'import', folder, job?, reset? } → avanza l'import a blocchi (~50 s per chiamata) e risponde con lo stato
// Auth import: token del coach (role pro). POST { action: 'tick' } fa avanzare il lavoro di import più vecchio ancora aperto
// (i lavori li crea solo il coach per sé stesso o chi amministra il database), senza poterne creare di nuovi.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const SRV = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const db = createClient(URL_SB, SRV, { auth: { persistSession: false } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'content-type': 'application/json' } });
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

/* ---------------- anteprima link ---------------- */
const dec = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).trim();
function meta(html: string, keys: string[]) {
  for (const k of keys) {
    const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']+)["']`, 'i');
    const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${k}["']`, 'i');
    const m = html.match(re1) || html.match(re2); if (m) return dec(m[1]);
  }
  return '';
}
async function getHtml(url: string, ua: string) {
  const r = await fetch(url, { redirect: 'follow', headers: { 'user-agent': ua, 'accept-language': 'it-IT,it;q=0.9,en;q=0.8', accept: 'text/html,application/xhtml+xml' }, signal: AbortSignal.timeout(12000) });
  const t = await r.text();
  return { url: r.url || url, html: t.slice(0, 1_500_000), ok: r.ok };
}
async function preview(raw: string) {
  let url = String(raw || '').trim(); if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  const host = (() => { try { return new URL(url).hostname; } catch (_) { return ''; } })();
  if (!host || /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[)/i.test(host) || !host.includes('.')) throw new Error('link non valido');
  const out: Record<string, string> = { url, title: '', image: '', site: '' };
  for (const ua of [UA, 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)', 'Twitterbot/1.0']) {
    let g; try { g = await getHtml(url, ua); } catch (_) { continue; }
    const h = g.html, fin = g.url;
    out.final = fin;
    try { out.site = new URL(fin).hostname.replace(/^www\./, ''); } catch (_) { /* */ }
    let img = meta(h, ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src']);
    if (!img) { const m = h.match(/<link[^>]+rel=["']image_src["'][^>]*href=["']([^"']+)/i); if (m) img = dec(m[1]); }
    if (!img) { const m = h.match(/data-old-hires=["']([^"']+)["']/) || h.match(/"hiRes":"(https:[^"]+)"/) || h.match(/"large":"(https:[^"]+)"/) || h.match(/id=["']landingImage["'][^>]*src=["']([^"']+)/); if (m) img = dec(m[1]); }
    if (!img) { const m = h.match(/data-a-dynamic-image=["']\{&quot;(https:[^&]+)&quot;/); if (m) img = dec(m[1]); }
    let title = meta(h, ['og:title', 'twitter:title']);
    if (!title) { const m = h.match(/id=["']productTitle["'][^>]*>([\s\S]*?)</) || h.match(/<title[^>]*>([\s\S]*?)<\/title>/i); if (m) title = dec(m[1].replace(/\s+/g, ' ')); }
    if (img && !/^https?:/i.test(img)) { try { img = new URL(img, fin).href; } catch (_) { /* */ } }
    if (title && !/robot|captcha|sorry/i.test(title)) out.title = title.slice(0, 200);
    if (img) out.image = img;
    if (out.image && out.title) break;
  }
  if (!out.title) out.title = out.site || url;
  return out;
}

/* ---------------- Drive pubblico ---------------- */
type Entry = { id: string; name: string; type: 'folder' | 'doc' | 'video' | 'file' };
async function listFolder(id: string): Promise<Entry[]> {
  const r = await fetch(`https://drive.google.com/embeddedfolderview?id=${id}#list`, { headers: { 'user-agent': UA, 'accept-language': 'it-IT' }, signal: AbortSignal.timeout(20000) });
  const h = await r.text();
  if (!r.ok || !h.includes('flip-entry')) { if (/ServiceLogin|accounts.google.com/i.test(h) || r.status === 404 || r.status === 403) throw new Error('cartella non condivisa con link (' + r.status + ')'); if (!h.includes('flip-entries')) throw new Error('lettura cartella fallita (' + r.status + ')'); return []; }
  const out: Entry[] = [];
  const re = /<div class="flip-entry" id="entry-([\w-]+)"[\s\S]*?<a href="([^"]+)"[\s\S]*?<div class="flip-entry-title">([\s\S]*?)<\/div>/g;
  let m; while ((m = re.exec(h))) {
    const href = dec(m[2]), name = dec(m[3]);
    const type = /\/folders\//.test(href) ? 'folder' : /document\/d\//.test(href) ? 'doc' : /\.(mp4|mov|m4v|webm|avi|mkv)$/i.test(name) ? 'video' : 'file';
    out.push({ id: m[1], name, type });
  }
  return out;
}
async function docText(id: string) {
  const r = await fetch(`https://docs.google.com/document/d/${id}/export?format=txt`, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) return '';
  const t = await r.text(); return t.startsWith('<') ? '' : t.replace(/^﻿/, '');
}
function cleanNotes(t: string, name: string) {
  const L = t.replace(/\r/g, '').split('\n').map(s => s.trim());
  const out: string[] = [];
  for (const l of L) {
    if (!l) { if (out.length && out[out.length - 1] !== '') out.push(''); continue; }
    if (l.replace(/[*#]/g, '').trim() === name.trim()) continue;
    if (/›|»/.test(l) && l.length < 160 && !out.length) continue;             // percorso categorie
    if (/^tecnica esecutiva$/i.test(l.replace(/[*#]/g, '').trim())) continue;
    if (/^video nella cartella/i.test(l)) continue;
    if (/^fonte:/i.test(l)) continue;
    if (/^da completare|^nessun video su coachplus/i.test(l)) continue;
    out.push(l.replace(/\*\*/g, ''));
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
const LEVEL = (n: string) => /avanzat/i.test(n) ? 'Avanzato' : /intermedi/i.test(n) ? 'Intermedio' : /\b(base|principiant|facilitat|assistit)/i.test(n) ? 'Base' : '';
const EQUIP: [RegExp, string][] = [[/bilanciere ez|\bez\b/i, 'Bilanciere EZ'], [/trap bar|esagonal/i, 'Trap bar'], [/smith/i, 'Multipower'], [/bilancier/i, 'Bilanciere'], [/manubri/i, 'Manubri'], [/kettlebell/i, 'Kettlebell'], [/\bcav[oi]\b|corda|pulley|lat machine|pull-?down|croci ai/i, 'Cavi'], [/macchin|leg press|chest press|pressa|pacco pesi|leg curl|leg extension|hack/i, 'Macchina'], [/elastic|band/i, 'Elastico'], [/trx|anelli|sospension/i, 'Suspension'], [/fitball|swiss ball/i, 'Fitball'], [/slider/i, 'Sliders'], [/landmine|t-?bar/i, 'Landmine / T-bar'], [/panca/i, 'Panca'], [/sbarra|trazion|parallele|dip/i, 'Sbarra / parallele'], [/disco|piastra/i, 'Disco'], [/palla medica|medicine ball|slam ball/i, 'Palla medica'], [/foam|rullo/i, 'Foam roller'], [/step|box/i, 'Box / step'], [/bike|cyclette|tapis|vogatore|rower|ellittic|airbike|ski ?erg/i, 'Cardio machine'], [/corpo libero|a terra|plank|piegament|push-?up|burpee|crunch/i, 'Corpo libero']];
const equipOf = (n: string) => { const a = [...new Set(EQUIP.filter(([r]) => r.test(n)).map(x => x[1]))]; return a.filter(x => !(x === 'Bilanciere' && a.includes('Bilanciere EZ'))).slice(0, 3).join(', '); };
const urls = (t: string) => [...new Set((t.match(/https?:\/\/[^\s<>"')\]]+/g) || []).map(u => u.replace(/[.,;]+$/, '')))];
const driveVid = (id: string) => `https://drive.google.com/file/d/${id}/preview`;

async function pool<T>(items: T[], n: number, f: (x: T) => Promise<void>) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const x = items[i++]; await f(x); } })); }

async function runImport(pro: string, root: string, jobId?: number, reset = false) {
  let job: any = null;
  if (jobId) { const { data } = await db.from('exlib_jobs').select('*').eq('id', jobId).eq('pro_id', pro).maybeSingle(); job = data; }
  if (!job && !reset) { const { data } = await db.from('exlib_jobs').select('*').eq('pro_id', pro).eq('root', root).eq('status', 'run').order('id', { ascending: false }).limit(1).maybeSingle(); job = data; }
  if (!job) {
    const top = await listFolder(root); // verifica subito che la cartella sia leggibile
    const { data, error } = await db.from('exlib_jobs').insert({ pro_id: pro, root, queue: top.filter(e => e.type === 'folder').map(e => ({ id: e.id, name: e.name, parent: null, path: [e.name] })), folders: {}, cats: {} }).select().single();
    if (error) throw error; job = data;
  }
  if (job.status !== 'run') return job;
  if (!job.seen && !(job.queue || []).length) { // lavoro creato da database: primo livello
    const top = await listFolder(root);
    job.queue = top.filter(e => e.type === 'folder').map(e => ({ id: e.id, name: e.name, parent: null, path: [e.name] }));
  }
  const t0 = Date.now(); const cats: Record<string, number> = job.cats || {}; let queue: any[] = job.queue || []; let done = job.done, seen = job.seen; const log: string[] = [];
  const catOf = async (f: any): Promise<number | null> => {
    if (!f) return null; if (cats[f.id]) return cats[f.id];
    const parent = f.parentObj ? await catOf(f.parentObj) : null;
    const { data: ex } = await db.from('exercise_cats').select('id').eq('pro_id', pro).eq('src', f.id).maybeSingle();
    if (ex) return (cats[f.id] = ex.id);
    const { data, error } = await db.from('exercise_cats').insert({ pro_id: pro, parent_id: parent, name: f.name, src: f.id, pos: f.pos || 0 }).select('id').single();
    if (error) { const { data: again } = await db.from('exercise_cats').select('id').eq('pro_id', pro).eq('src', f.id).maybeSingle(); if (again) return (cats[f.id] = again.id); throw error; }
    return (cats[f.id] = data.id);
  };
  // ricostruisce la catena dei genitori dal percorso salvato
  const objOf = (f: any): any => f ? { id: f.id, name: f.name, pos: f.pos, parentObj: f.parent ? objOf(f.parent) : null } : null;
  while (queue.length && Date.now() - t0 < 45000) {
    const batch = queue.splice(0, 6);
    await pool(batch, 6, async (f: any) => {
      try {
        const items = await listFolder(f.id); seen++;
        const subs = items.filter(e => e.type === 'folder'), docs = items.filter(e => e.type === 'doc'), vids = items.filter(e => e.type === 'video');
        const pf = { id: f.id, name: f.name, pos: f.pos, parent: f.parent };
        subs.forEach((s, i) => queue.push({ id: s.id, name: s.name, pos: i, parent: pf, path: [...(f.path || []), s.name] }));
        if (!docs.length && !vids.length) return;
        // esercizio: la sua categoria è la cartella madre (se la cartella ha anche sottocartelle diventa anche categoria)
        const fo = objOf(pf);
        const catId = await catOf(fo.parentObj);
        if (subs.length) await catOf(fo);
        const tech = docs.find(d => /tecnica|esecuz/i.test(d.name)) || docs.find(d => !/link/i.test(d.name));
        const linkDocs = docs.filter(d => /link/i.test(d.name));
        const txt = tech ? await docText(tech.id) : '';
        const notes = cleanNotes(txt, f.name);
        let L: string[] = []; for (const d of linkDocs) L = L.concat(urls(await docText(d.id)));
        L = L.filter(u => !/drive\.google|docs\.google/.test(u));
        const links = []; for (const u of L.slice(0, 6)) { try { links.push(await preview(u)); } catch (_) { links.push({ url: u, title: u, image: '', site: '' }); } }
        const path: string[] = f.path || [];
        const name = f.name.replace(/\s+/g, ' ').trim();
        const row: any = { pro_id: pro, src: f.id, name, cat_id: catId, kind: path[0] || '', muscle: path[1] && path.length > 2 ? path[1] : '', pattern: path.length > 3 ? path[2] : '', level: LEVEL(name), equipment: equipOf(name + ' ' + path.slice(1).join(' ')), notes, links, video_url: vids[0] ? driveVid(vids[0].id) : '', videos: vids.slice(1).map(v => driveVid(v.id)) };
        if (!row.muscle && path.length === 2) row.muscle = '';
        const { error } = await db.from('exercises').upsert(row, { onConflict: 'pro_id,src', ignoreDuplicates: false });
        if (error) { // indice parziale: upsert non sempre risolve, ripiego update/insert
          const { data: ex } = await db.from('exercises').select('id').eq('pro_id', pro).eq('src', f.id).maybeSingle();
          const r2 = ex ? await db.from('exercises').update(row).eq('id', ex.id) : await db.from('exercises').insert(row);
          if (r2.error) throw r2.error;
        }
        done++;
      } catch (e) { log.push(f.name + ': ' + ((e as Error).message || e)); if (/non condivisa/.test(String(e))) throw e; }
    });
    await db.from('exlib_jobs').update({ queue, cats, done, seen, updated_at: new Date().toISOString(), log: (job.log + log.map(x => x + '\n').join('')).slice(-20000) }).eq('id', job.id);
    log.length = 0; job.log = (await db.from('exlib_jobs').select('log').eq('id', job.id).single()).data?.log || '';
  }
  const status = queue.length ? 'run' : 'done';
  const { data } = await db.from('exlib_jobs').update({ queue, cats, done, seen, status, updated_at: new Date().toISOString() }).eq('id', job.id).select('id,status,done,seen,log,root').single();
  return { ...data, left: queue.length };
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  let b: any = {}; try { b = await req.json(); } catch (_) { /* */ }
  try {
    if (b.action === 'preview') return json(await preview(b.url));
    if (b.action === 'import') {
      let pro = '';
      {
        const tok = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
        const u = createClient(URL_SB, ANON, { global: { headers: { Authorization: 'Bearer ' + tok } } });
        const { data } = await u.auth.getUser(tok); if (!data?.user) return json({ error: 'accesso richiesto' }, 401);
        const { data: p } = await db.from('profiles').select('role').eq('id', data.user.id).single();
        if (!p || p.role !== 'pro') return json({ error: 'solo per i coach' }, 403);
        pro = data.user.id;
      }
      const m = String(b.folder || '').match(/folders\/([\w-]{10,})/) || String(b.folder || '').match(/[?&]id=([\w-]{10,})/) || String(b.folder || '').match(/^([\w-]{20,})$/);
      if (!m) return json({ error: 'link della cartella non valido' }, 400);
      return json(await runImport(pro, m[1], b.job, !!b.reset));
    }
    if (b.action === 'tick') { // continua il lavoro aperto più vecchio
      const { data: j } = await db.from('exlib_jobs').select('id,pro_id,root').eq('status', 'run').order('updated_at').limit(1).maybeSingle();
      if (!j) return json({ idle: true });
      return json(await runImport(j.pro_id, j.root, j.id));
    }
    return json({ error: 'azione sconosciuta' }, 400);
  } catch (e) { return json({ error: (e as Error).message || String(e) }, 500); }
});
