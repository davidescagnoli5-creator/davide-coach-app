// Orbita: lettura pubblica di un canale YouTube (pagina canale + feed RSS), con analisi.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const H = { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9', 'Cookie': 'CONSENT=YES+cb; SOCS=CAI' };

function initialData(html) {
  const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/s) || html.match(/ytInitialData"\]\s*=\s*(\{.*?\});/s);
  if (!m) return null;
  try { return JSON.parse(m[1]); } catch { return null; }
}
function walk(o, fn) {
  if (!o || typeof o !== 'object') return;
  fn(o);
  for (const k in o) walk(o[k], fn);
}
const txt = t => t ? (t.simpleText || (t.runs || []).map(r => r.text).join('') || t.content || '') : '';
function num(s) {
  s = String(s || '').replace(/,/g, '').trim();
  const m = s.match(/([\d.]+)\s*([KMB])?/i); if (!m) return 0;
  const n = parseFloat(m[1]), u = (m[2] || '').toUpperCase();
  return Math.round(n * (u === 'K' ? 1e3 : u === 'M' ? 1e6 : u === 'B' ? 1e9 : 1));
}
function agoDays(s) {
  const m = String(s || '').match(/(\d+)\s*(second|minute|hour|day|week|month|year)/i); if (!m) return null;
  const n = +m[1], u = m[2].toLowerCase();
  return n * ({ second: 0, minute: 0, hour: 0, day: 1, week: 7, month: 30, year: 365 }[u]);
}
function secs(s) { if (!s) return null; const p = String(s).split(':').map(Number); return p.reduce((a, b) => a * 60 + b, 0); }
const fmtIt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

async function get(url) { const r = await fetch(url, { headers: H }); if (!r.ok) throw new Error(url + ' ' + r.status); return r.text(); }

function median(a) { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }

function analyze(vids) {
  const out = {};
  const byType = t => vids.filter(v => v.type === t && v.views != null);
  for (const t of ['long', 'short']) {
    const a = byType(t); if (!a.length) continue;
    const med = median(a.map(v => v.views));
    const recent = a.filter(v => v.days != null && v.days <= 30), older = a.filter(v => v.days != null && v.days > 30 && v.days <= 120);
    const sorted = [...a].sort((x, y) => y.views - x.views);
    const lens = a.filter(v => v.len);
    const bucket = s => s < 60 ? 'meno di 1 min' : s < 300 ? '1-5 min' : s < 900 ? '5-15 min' : 'oltre 15 min';
    const bl = {}; lens.forEach(v => { const b = bucket(v.len); (bl[b] = bl[b] || []).push(v.views); });
    out[t] = {
      count: a.length, median: Math.round(med),
      recent_median: recent.length ? Math.round(median(recent.map(v => v.views))) : null, recent_count: recent.length,
      older_median: older.length ? Math.round(median(older.map(v => v.views))) : null, older_count: older.length,
      top: sorted.slice(0, 5).map(v => ({ id: v.id, title: v.title, views: v.views, days: v.days })),
      bottom: sorted.slice(-5).reverse().map(v => ({ id: v.id, title: v.title, views: v.views, days: v.days })),
      by_length: Object.fromEntries(Object.entries(bl).map(([k, v]) => [k, { n: v.length, median: Math.round(median(v)) }])),
      per_month: recent.length,
      trend: (() => { const o = a.filter(v => v.ord != null).sort((x, y) => x.ord - y.ord); if (o.length < 9) return null; const t = Math.floor(o.length / 3); return { newest: Math.round(median(o.slice(0, t).map(v => v.views))), middle: Math.round(median(o.slice(t, 2 * t).map(v => v.views))), oldest: Math.round(median(o.slice(2 * t).map(v => v.views))), n: t }; })(),
    };
  }
  // cadenza e giorno della settimana (solo dove c'è la data esatta)
  const dated = vids.filter(v => v.published);
  const wd = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'], byWd = {};
  dated.forEach(v => { const d = wd[new Date(v.published).getUTCDay()]; (byWd[d] = byWd[d] || []).push(v.views); });
  out.weekday = Object.fromEntries(Object.entries(byWd).map(([k, v]) => [k, { n: v.length, median: Math.round(median(v)) }]));
  // parole nei titoli: migliori vs peggiori
  const words = list => { const c = {}; list.forEach(v => String(v.title).toLowerCase().replace(/[^\p{L}\d ]/gu, ' ').split(/\s+/).filter(w => w.length > 4).forEach(w => c[w] = (c[w] || 0) + 1)); return c; };
  const all = vids.filter(v => v.views != null).sort((x, y) => y.views - x.views);
  const q = Math.max(3, Math.floor(all.length / 4));
  const wt = words(all.slice(0, q)), wb = words(all.slice(-q));
  out.title_words_top = Object.entries(wt).filter(([w, n]) => n >= 2 && !wb[w]).sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[0]);
  out.title_words_bottom = Object.entries(wb).filter(([w, n]) => n >= 2 && !wt[w]).sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[0]);
  const qmark = a => a.length ? Math.round(median(a.map(v => v.views))) : null;
  out.questions = { with_q: qmark(all.filter(v => /\?/.test(v.title))), without_q: qmark(all.filter(v => !/\?/.test(v.title))) };
  return out;
}

export default async function handler(req, res) {
  try {
    const h = String(req.query.h || '').replace(/^@/, '').replace(/[^\w.\-]/g, '');
    if (!h) return res.status(400).json({ error: 'manca il canale (?h=)' });
    const base = `https://www.youtube.com/@${h}`;
    const [pv, ps, pa] = await Promise.all([get(base + '/videos').catch(() => ''), get(base + '/shorts').catch(() => ''), get(base + '/about').catch(() => '')]);
    const dv = initialData(pv), ds = initialData(ps), da = initialData(pa);
    const cid = (pv.match(/"externalId":"(UC[\w-]{22})"/) || pv.match(/"channelId":"(UC[\w-]{22})"/) || [])[1] || null;
    const vids = new Map(); let ordL = 0, ordS = 0;
    const viewsIn = o => { const m = JSON.stringify(o).match(/([\d.,]+)\s*(K|M|thousand|million)?\s*views/i); if (!m) return null; const u = (m[2] || '').toLowerCase(); return num(m[1] + (u.startsWith('t') ? 'K' : u.startsWith('m') ? 'M' : (m[2] || ''))); };
    const agoIn = o => { const m = JSON.stringify(o).match(/(\d+\s*(?:second|minute|hour|day|week|month|year)s?\s*ago)/i); return m ? agoDays(m[1]) : null; };
    walk(dv, o => {
      if (o.videoRenderer && o.videoRenderer.videoId) { const v = o.videoRenderer; vids.set(v.videoId, { id: v.videoId, type: 'long', title: txt(v.title), views: num(txt(v.viewCountText)), days: agoDays(txt(v.publishedTimeText)), len: secs(txt(v.lengthText)) }); }
      if (o.lockupViewModel && o.lockupViewModel.contentId) { const v = o.lockupViewModel; const meta = v.metadata?.lockupMetadataViewModel; const lenM = JSON.stringify(v.contentImage || {}).match(/"text":"(\d+:\d{2}(?::\d{2})?)"/); vids.set(v.contentId, { ord: ordL++, id: v.contentId, type: 'long', title: meta?.title?.content || '', views: viewsIn(meta), days: agoIn(meta), len: lenM ? secs(lenM[1]) : null }); }
    });
    walk(ds, o => {
      if (o.reelItemRenderer && o.reelItemRenderer.videoId) { const v = o.reelItemRenderer; vids.set(v.videoId, { id: v.videoId, type: 'short', title: txt(v.headline), views: num(txt(v.viewCountText)), days: null, len: null }); }
      if (o.shortsLockupViewModel) { const v = o.shortsLockupViewModel; const id = v.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId || (v.entityId || '').replace('shorts-shelf-item-', ''); if (id) vids.set(id, { ord: ordS++, id, type: 'short', title: v.overlayMetadata?.primaryText?.content || '', views: viewsIn(v), days: null, len: null }); }
    });
    let channel = { handle: '@' + h, id: cid };
    // Iscritti/video totali/view totali: header canale (accessibilityLabel) + pagina about pubblica.
    // YouTube non espone piu' c4TabbedHeaderRenderer ne' "N subscribers" nella pagina /videos:
    // senza questi campi la UI mostrava " iscritti" vuoto.
    const setSubs = raw => {
      if (!raw || channel.subs) return;
      const m = String(raw).match(/([\d.,]+)\s*(thousand|million|billion|K|M|B)?/i); if (!m) return;
      const u = (m[2] || '').toLowerCase();
      const n = num(m[1] + (u.startsWith('t') ? 'K' : u === 'million' ? 'M' : u === 'billion' ? 'B' : (m[2] || '')));
      if (n > 0) { channel.subs_n = n; channel.subs = fmtIt(n); }
    };
    walk([dv, da], o => {
      if (o.pageHeaderViewModel) {
        const ph = o.pageHeaderViewModel;
        if (!channel.title) channel.title = ph.title?.dynamicTextViewModel?.text?.content || '';
        const rows = ph.metadata?.contentMetadataViewModel?.metadataRows || [];
        for (const row of rows) for (const part of (row.metadataParts || [])) {
          const label = part.accessibilityLabel || '';
          const sm = label.match(/([\d.,]+\s*(?:thousand|million|billion|K|M|B)?)\s*subscribers/i); if (sm) setSubs(sm[1]);
          const vm = label.match(/([\d.,]+)\s*videos/i); if (vm && !channel.videos_total) channel.videos_total = num(vm[1]);
        }
      }
      if (o.aboutChannelViewModel) {
        const ab = o.aboutChannelViewModel;
        setSubs(ab.subscriberCountText);
        const vt = num(ab.videoCountText); if (vt > 0 && !channel.videos_total) channel.videos_total = vt;
        const vw = num(ab.viewCountText); if (vw > 0 && !channel.views_total) channel.views_total = vw;
        if (!channel.id && ab.channelId) channel.id = ab.channelId;
      }
      if (o.c4TabbedHeaderRenderer) {
        if (!channel.title) channel.title = o.c4TabbedHeaderRenderer.title;
        setSubs(txt(o.c4TabbedHeaderRenderer.subscriberCountText));
      }
    });
    if (!channel.subs) { const subsM = (pv + pa).match(/"([\d.,]+[KM]?) subscribers"/); if (subsM) setSubs(subsM[1]); }
    // RSS: date esatte e visualizzazioni degli ultimi 15
    if (cid) {
      const rss = await get(`https://www.youtube.com/feeds/videos.xml?channel_id=${cid}`).catch(() => '');
      for (const e of rss.split('<entry>').slice(1)) {
        const id = (e.match(/<yt:videoId>([^<]+)/) || [])[1]; if (!id) continue;
        const pub = (e.match(/<published>([^<]+)/) || [])[1], views = +((e.match(/views="(\d+)"/) || [])[1] || 0), likes = +((e.match(/starRating count="(\d+)"/) || [])[1] || 0);
        const title = (e.match(/<title>([^<]*)/) || [])[1] || '';
        const v = vids.get(id) || { id, type: /#shorts/i.test(title) ? 'short' : 'long', title, len: null };
        Object.assign(v, { published: pub, views, likes, days: Math.round((Date.now() - Date.parse(pub)) / 864e5) });
        vids.set(id, v);
      }
    }
    const list = [...vids.values()];
    res.setHeader('Cache-Control', 's-maxage=3600');
    res.status(200).json({ ok: true, channel, fetched_at: new Date().toISOString(), count: list.length, analysis: analyze(list), videos: list });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e.message || e) });
  }
}
