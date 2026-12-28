// 27/12: l'avviso di un nuovo post arriva solo a chi può aprire quello spazio. Esegue la funzione push vera con database e invii finti.
// node tools/screens/avvisi-membri.js
const { load } = require('./edgemock');
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK  ' : 'ERR ') + m + (x !== undefined && !c ? ' → ' + JSON.stringify(x).slice(0, 600) : '')); if (!c) fail++; };
const cli = (id, community = true) => ({ id, role: 'client', pro_id: 'pro', name: 'Cliente ' + id, prefs: { community } });
const base = () => ({ push_cfg: [], profiles: [{ id: 'pro', role: 'pro', name: 'Coach', prefs: {} }, cli('membro'), cli('membro2'), cli('fuori'), cli('spento', false)],
  push_subs: ['pro', 'membro', 'membro2', 'fuori', 'spento'].map((u, i) => ({ id: i + 1, user_id: u, kind: 'web', endpoint: u })),
  com_spaces: [{ id: 18, audience: 'groups', visible: true, parent_id: null }, { id: 11, audience: 'all', visible: true, parent_id: null }, { id: 19, audience: 'all', visible: true, parent_id: 18 }] });
// come com_audience: chi può aprire lo spazio, con on_ = Community attiva
const aud = a => ({ error: null, data: (a.p_space === 18 ? ['membro', 'membro2', 'spento'] : ['membro', 'membro2', 'fuori', 'spento']).map(c => ({ client_id: c, on_: c !== 'spento' })) });
const run = async (row, rpc) => { const DB = base(), E = load('supabase/functions/push/index.ts', DB, { rpc }); DB.com_posts = [Object.assign({ id: 1, pro_id: 'pro', author: 'pro', author_name: 'Coach', body: 'ciao', space_id: 18, group_id: null }, row)];
  const r = await E.call({ t: 'com_posts', op: 'INSERT', id: 1 }); return { r, N: (DB.notifications || []).map(x => x.user_id + ':' + x.type).sort().join(' '), S: E.sent.map(x => x.to).sort().join(' ') }; };
(async () => {
  let x = await run({}, { com_audience: aud }); ok(x.N === 'membro2:com_post membro:com_post' && x.S === 'membro membro2', 'spazio riservato: avvisa i membri, non chi è fuori', x);
  x = await run({ author: 'membro' }, { com_audience: aud }); ok(x.N === 'membro2:com_post pro:com_post', 'post di un membro: agli altri membri e al coach, non a chi scrive', x);
  x = await run({ space_id: 11 }, { com_audience: aud }); ok(x.N === 'fuori:com_post membro2:com_post membro:com_post', 'spazio aperto: come prima, a tutti quelli con la Community attiva', x);
  x = await run({ mentions: [{ id: 'membro', n: 'Cliente membro' }, { id: 'fuori', n: 'Cliente fuori' }] }, { com_audience: aud }); ok(x.N === 'membro2:com_post membro:com_mention', 'menzione: un avviso solo al membro, nulla a chi è fuori anche se taggato', x);
  let n = 0; x = await run({}, { com_audience: a => n++ ? aud(a) : { data: null, error: { message: 'timeout' } } }); ok(x.N === 'membro2:com_post membro:com_post', 'un errore passeggero: riprova e avvisa i membri', x);
  x = await run({ author: 'membro' }, {}); ok(x.N === 'pro:com_post', 'regole non leggibili, spazio riservato: solo il coach', x);
  x = await run({ author: 'membro', space_id: 19 }, {}); ok(x.N === 'pro:com_post', 'regole non leggibili, dentro uno spazio riservato: solo il coach', x);
  x = await run({ space_id: 11 }, {}); ok(x.N === 'fuori:com_post membro2:com_post membro:com_post', 'regole non leggibili, spazio aperto: gli avvisi partono lo stesso', x);
  console.log(fail ? fail + ' controlli falliti' : 'Tutto ok'); process.exit(fail ? 1 : 0);
})();
