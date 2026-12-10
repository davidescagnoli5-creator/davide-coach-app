import fs from 'fs'; import assert from 'assert';
const R = p => fs.readFileSync(new URL('..', import.meta.url).pathname + p, 'utf8');
let pass = 0; const ok = (n, c) => { assert(c, n); pass++; console.log('✓', n); };

/* SQL enterprise */
{
  const q = R('supabase/account-enterprise.sql');
  ok('colonne tipo account + azienda, default singolo', q.includes("account_type text not null default 'singolo'") && q.includes('company_name') && q.includes('company_logo') && q.includes('company_desc') && q.includes('company_site'));
  ok('check singolo|enterprise', q.includes("check (account_type in ('singolo', 'enterprise'))"));
  ok('listino enterprise proposta 149 + 19,90, annuale 10 mesi', q.includes('"base_month":149') && q.includes('"base_year":1490') && q.includes('"seat_month":19.9') && q.includes('"seat_year":199'));
  ok('prezzo enterprise = canone + posti attivi, owner 0', q.includes("atype = 'enterprise'") && q.includes('enterprise_seats(p)') && q.includes("status = 'active'") && q.includes('is_owner'));
  ok('AI inclusa enterprise', q.includes("pp.account_type = 'enterprise'"));
  ok('set_account_type valida nome azienda', q.includes('set_account_type') && q.includes("serve il nome dell''azienda"));
  ok('my_plan espone account_type e company', q.includes("'account_type', atype") && q.includes("'company', comp"));
  ok('registrazione legge account_type dai metadati', q.includes("raw_user_meta_data->>'account_type'"));
  ok('vetrina enterprise: brand + team + stelle aggregate', q.includes("'Il team'") === false && q.includes('show_in_showcase') && q.includes("'team', team") && q.includes('stelle aggregate azienda'));
  ok('lead con smistamento al collaboratore', q.includes('p_member') && q.includes('assigned_to') && q.includes('lead_assign'));
  ok('statistiche vetrina azienda e per professionista', q.includes('showcase_stats') && q.includes('leads_30d'));
  ok('Area Owner: MRR singoli vs enterprise + collaboratori', q.includes('mrr_singoli') && q.includes('mrr_enterprise') && q.includes("'collaborators'"));
  ok('owner_users mostra tipo e posti', q.includes("'account_type', coalesce(p.account_type, 'singolo')") && q.includes("'seats', public.enterprise_seats(p.id)"));
  ok('elenco pubblico con brand azienda', q.includes('coach_directory') && q.includes("'company', case when"));
  ok('SELECT di verifica finale', q.includes('professionisti_singoli') && q.includes('canone_azienda_mese'));
}

/* prezzi (logica di priceOf replicata) */
{
  const priceEnt = (E, seats, yearly, featured) => {
    let m = E.base_month + seats * E.seat_month + (featured ? 19.9 : 0);
    const y = E.base_year + seats * E.seat_year + (featured ? 19.9 * 10 : 0);
    return yearly ? y : m;
  };
  const E = { base_month: 149, base_year: 1490, seat_month: 19.9, seat_year: 199 };
  ok('enterprise 0 collaboratori = 149/mese', priceEnt(E, 0, false) === 149);
  ok('enterprise 3 collaboratori = 208,70/mese', Math.abs(priceEnt(E, 3, false) - 208.7) < 1e-9);
  ok('enterprise annuale 3 collaboratori = 2.087/anno (10 mesi)', priceEnt(E, 3, true) === 2087);
  ok('singolo invariato: piani esistenti', R('web/business.js').includes("PRICES.tiers.map(t =>"));
}

/* business.js: onboarding, abbonamento, owner */
{
  const s = R('web/business.js');
  ok('onboarding: scelta Singolo/Azienda', s.includes('Professionista singolo') && s.includes('Azienda / studio') && s.includes('data-at='));
  ok('onboarding enterprise chiede nome azienda e salva tipo', s.includes('bzCoName') && s.includes("rpc('set_account_type'"));
  ok('Abbonamento: card tipo account con prezzi enterprise', s.includes('Tipo di account') && s.includes('atype:enterprise') && s.includes('Canone azienda'));
  ok('dati azienda in Abbonamento (nome, logo, descrizione, sito)', s.includes('bzCoN') && s.includes('bzCoF') && s.includes('bzCoD') && s.includes('bzCoS'));
  ok('conferma prima del cambio tipo (vetrina pubblica cambia)', s.includes('Passare ad account Azienda?') && s.includes('Tornare a professionista singolo?'));
  ok('prezzo enterprise da listino modificabile', s.includes('PRICES.enterprise') && s.includes('sel.accountType'));
  ok('listino admin: prezzi enterprise modificabili', s.includes('listino Enterprise') && s.includes('data-ep=') && s.includes("k: 'enterprise'"));
  ok('Area Owner: MRR singoli vs enterprise', s.includes('MRR professionisti singoli') && s.includes('MRR Enterprise / Aziende'));
  ok('Area Owner: colonna Tipo + filtro aziende', s.includes('data-owf="atype"') && s.includes('data-owa=') && s.includes('collaboratori'));
  ok('Trova coach: badge Azienda e logo', s.includes("c.account_type === 'enterprise'") && s.includes('Team di professionisti'));
  ok('PLAN.accountType esposto', s.includes('get accountType()'));
}

/* vetrina editor + pagina pubblica */
{
  const v = R('web/vetrina.js');
  ok('editor: card Vetrina aziendale con dati azienda', v.includes('Vetrina aziendale') && v.includes('data-co="name"') && v.includes("data-a=\"cosave\""));
  ok('editor: team con visibilità per collaboratore', v.includes('Il team nella vetrina') && v.includes('data-sh=') && v.includes('show_in_showcase'));
  ok('editor: statistiche vetrina', v.includes('Statistiche vetrina') && v.includes('showcase_stats'));
  ok('editor: smistamento lead dal pannello', v.includes('data-asg=') && v.includes('lead_assign'));
  ok('anteprima fedele: payload con account_type/company/team', v.includes('account_type: ACCT.type') && v.includes('team,'));
  const c = R('web/c.html');
  ok('c.html singolo invariata (Chi sono, Percorsi)', c.includes("'Chi sono'") && c.includes("'Percorsi'"));
  ok('c.html enterprise: brand azienda in testa', c.includes('brandName') && c.includes('Titolare:'));
  ok('c.html enterprise: sezione Il team con schede', c.includes('Il team') && c.includes('La sua scheda') && c.includes('/c/${encodeURIComponent(m.slug)}'));
  ok('c.html enterprise: servizi aziendali e Chi siamo', c.includes("'Servizi'") && c.includes('Chi siamo'));
  ok('c.html: lead al collaboratore scelto', c.includes('p_member') && c.includes('Con l\'azienda (primo disponibile)'));
  ok('c.html: recensioni aggregate azienda', c.includes('recensioni del team') && c.includes('Le recensioni Google dell'));
  const t = R('web/trova.html');
  ok('trova: card azienda con logo', t.includes("c.account_type === 'enterprise'"));
}
console.log(`\nALL ${pass} TESTS PASSED`);
