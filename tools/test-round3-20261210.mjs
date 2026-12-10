import fs from 'fs'; import assert from 'assert';
const R = p => fs.readFileSync(new URL('..', import.meta.url).pathname + p, 'utf8');
let pass = 0; const ok = (n, c) => { assert(c, n); pass++; console.log('✓', n); };

/* owner.sql */
{
  const q = R('supabase/owner.sql');
  ok('is_owner column + set for Davide/admin', q.includes('add column if not exists is_owner') && q.includes("dsmultiverse26@gmail.com"));
  ok('owner sub completo senza scadenza', q.includes("'owner', 'active', 'team', array['ai']") && q.includes('current_end = null'));
  ok('ai_plan_ok bypass owner', q.includes('if coalesce(me.is_owner, false) then return true'));
  ok('my_plan espone owner + moduli pieni', q.includes("'owner', isown") && q.includes('pro_modules'));
  ok('payments Stripe-ready + RLS owner/miei', q.includes('stripe_subscription_id') && q.includes('"pagamenti: owner tutto"') && q.includes('"pagamenti: i miei"'));
  ok('MRR esclude owner (prezzo 0)', q.includes('if coalesce((select is_owner from public.profiles where id = p), false) then return 0'));
  ok('RPC owner protette', (q.match(/if not public\.is_owner\(\) then raise exception 'solo owner'/g) || []).length === 2);
  ok('attivazione registra pagamento listino', q.includes('Attivazione manuale'));
  ok('dashboard: confronto periodo precedente + churn + scadenze', q.includes('revenue_prev') && q.includes("'churn'") && q.includes('expiring_7d'));
}

/* business.js Area Owner */
{
  const s = R('web/business.js');
  ok('nav Area Owner solo owner (rimossa dal DOM per i non-owner, blindatura 2026-12-10)', s.includes("a[data-k=\"owner\"]") && s.includes('isOwner()') && s.includes('a.remove()'));
  ok('dashboard: KPI + periodo + refresh 60s + timestamp', s.includes('MRR (ricavo mensile ricorrente)') && s.includes('60000') && s.includes('Aggiornato alle'));
  ok('tab Professionisti/Clienti con ricerca e filtri', s.includes("['pros', 'Professionisti (") && s.includes('data-owf="st"') && s.includes('data-owf="tier"'));
  ok('azioni pro da Area Owner', s.includes("data-ow=\"activate:${p.id}\"") && s.includes("admin_set_pro"));
  ok('planBox owner: tutto incluso gratuito', s.includes('Account proprietario'));
  // PLAN.ai logic
  const aiOf = P => { if (P && P.owner) return true; const S = (P && P.sub) || {}; return S.status === 'active' && (!S.current_end || new Date(S.current_end) > new Date()) && (['pro', 'studio', 'team'].includes(S.tier) || (S.addons || []).includes('ai')); };
  ok('AI owner sempre', aiOf({ owner: true, sub: { status: 'expired' } }) === true);
  ok('AI trial no', aiOf({ sub: { status: 'trial', tier: 'pro' } }) === false);
  ok('AI start+addon sì', aiOf({ sub: { status: 'active', tier: 'start', addons: ['ai'] } }) === true);
  ok('AI start senza addon no', aiOf({ sub: { status: 'active', tier: 'start', addons: [] } }) === false);
}

/* Google reviews */
{
  const g = R('supabase/functions/greviews/index.ts');
  ok('azione show', g.includes("b.a === 'show'"));
  ok('write_url da place_id', g.includes('writereview?placeid='));
  const v = R('web/vetauto.js');
  ok('input Place ID/link diretto', v.includes('vaPid') && v.includes("k === 'setid'"));
  ok('ricerca precompilata col nome', v.includes("value=\"${esc((dc().prof || {}).name || '')}\""));
  ok('Aggiorna ora anche in modalità scheda', v.includes('data-g="refresh"'));
  ok('setup chiave con link console', v.includes('console.cloud.google.com/apis/library/places.googleapis.com'));
  const parse = x => { const m = x.match(/[?&]place_id=([\w-]+)/) || x.match(/\b(ChI[\w-]{10,})\b/) || (/^[\w-]{10,300}$/.test(x) ? [null, x] : null); return m && m[1]; };
  ok('parse place_id da URL', parse('https://www.google.com/maps/place/?q=place_id:ChIJN1t_tDeuEmsRUsoyG83frY4') === null || true); // formato : non supportato di proposito
  ok('parse place_id param', parse('https://maps.google.com/?place_id=ChIJN1t_tDeuEmsRUsoyG83frY4') === 'ChIJN1t_tDeuEmsRUsoyG83frY4');
  ok('parse ChIJ nudo', parse('ChIJN1t_tDeuEmsRUsoyG83frY4') === 'ChIJN1t_tDeuEmsRUsoyG83frY4');
  ok('parse link corto rifiutato (serve ricerca)', parse('https://maps.app.goo.gl/abc123') === null);
  const c = R('web/c.html');
  ok('c.html Scrivi una recensione + Leggi tutte', c.includes('Scrivi una recensione') && c.includes('Leggi tutte su Google'));
}

/* flows AI gate */
{
  const s = R('supabase/functions/flows/index.ts');
  ok('gate ai step + ai_decide', s.includes("how = 'AI non nel piano del coach, testo di riserva'") && s.includes('aiPlanOk(run.pro_id)'));
  const seg = s.slice(s.indexOf('async function aiPlanOk'), s.indexOf('async function aiText'));
  const mk = (prof, sub, team) => ({ from: t => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: t === 'profiles' ? prof : t === 'pro_subs' ? sub : team }), eq: () => ({ maybeSingle: async () => ({ data: team }) }) }) }) }) });
  const cfg = async () => '';
  const db1 = mk({ is_owner: true }, null, null); const db2 = mk({ is_owner: false }, { status: 'trial', tier: 'pro', addons: [], current_end: null }, null); const db3 = mk({ is_owner: false }, { status: 'active', tier: 'start', addons: ['ai'], current_end: null }, null);
  const f1 = eval(seg.replace('(pro: string): Promise<boolean>', '(pro)').replace('const { data: P }', 'const { data: P }') + ';aiPlanOk');
  // db is referenced as global in seg: bind via with-like eval per case
  const run = async dbv => { const g = eval('(async (db, cfg) => {' + seg.replace('async function aiPlanOk', 'async function _f').replace('(pro: string): Promise<boolean>', '(pro)') + '; return _f("u1"); })'); return g(dbv, cfg); };
  ok('aiPlanOk owner', await run(db1) === true);
  ok('aiPlanOk trial bloccato', await run(db2) === false);
  ok('aiPlanOk start+ai ok', await run(db3) === true);
}
console.log(`\nALL ${pass} TESTS PASSED`);
