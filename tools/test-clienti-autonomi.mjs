// Test mirati: modalità clienti con coach / autonomo (round 2026-12-10).
// Verifica: listino clienti, macchina a stati del piano effettivo (specchio della logica SQL),
// invarianti SQL (storico collegamenti, grazia, pagamenti, gating AI, MRR clienti) e sintassi JS.
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
let ok = 0, fail = 0;
const t = (name, cond) => { if (cond) { ok++; console.log('ok -', name); } else { fail++; console.log('FAIL -', name); } };

const sql = readFileSync(new URL('../supabase/clienti-autonomi.sql', import.meta.url), 'utf8');
const biz = readFileSync(new URL('../web/business.js', import.meta.url), 'utf8');
const train = readFileSync(new URL('../web/train.js', import.meta.url), 'utf8');

// --- listino clienti dal seed SQL ---
const seed = sql.match(/'client_plans', '(\{[\s\S]*?\})'::jsonb/);
t('seed client_plans presente', !!seed);
const CP = JSON.parse(seed[1].replace(/\s+/g, ' '));
const price = (plan, period) => { const p = CP.plans.find(x => x.id === plan); return p ? (period === 'anno' ? p.year : p.month) : 0; };
t('prova gratuita 14 giorni', CP.trial_days === 14);
t('Base 4,99/mese 49/anno senza AI', price('base', 'mese') === 4.99 && price('base', 'anno') === 49 && CP.plans[0].ai === false);
t('Plus 9,99/mese 99/anno con AI', price('plus', 'mese') === 9.99 && price('plus', 'anno') === 99 && CP.plans[1].ai === true);
t('annuale conviene (meno di 12 mensilità)', price('base', 'anno') < price('base', 'mese') * 12 && price('plus', 'anno') < price('plus', 'mese') * 12);
const monthlyEq = (plan, period) => period === 'anno' ? price(plan, 'anno') / 12 : price(plan, 'mese');
t('equivalente mensile annuale Plus', Math.abs(monthlyEq('plus', 'anno') - 8.25) < 1e-9);
// pagamento attivazione owner: 30 giorni = mensile, 365 = annuale
const actAmt = (plan, days) => days >= 360 ? price(plan, 'anno') : Math.round(price(plan, 'mese') * days / 30 * 100) / 100;
t('attivazione 30gg Base = 4,99', actAmt('base', 30) === 4.99);
t('attivazione 365gg Plus = 99', actAmt('plus', 365) === 99);

// --- piano effettivo (specchio di client_effective) ---
function effective({ proId, activeLink, sub, now = Date.now() }) {
  if (proId && activeLink) return { mode: 'coach', plan: 'coach' };
  if (sub && ['trial', 'active'].includes(sub.status) && (!sub.current_end || sub.current_end > now)) return { mode: 'solo', plan: sub.plan, ai: sub.plan === 'plus' };
  if (sub && sub.grace_until && sub.grace_until > now) return { mode: 'solo', plan: 'grace', ai: false };
  return { mode: 'solo', plan: 'none', ai: false };
}
const D = 864e5, now = Date.now();
t('con coach attivo -> coach', effective({ proId: 'p1', activeLink: true }).plan === 'coach');
t('collegamento chiuso -> non coach', effective({ proId: 'p1', activeLink: false }).mode === 'solo');
t('solo Plus in prova -> AI sì', effective({ sub: { plan: 'plus', status: 'trial', current_end: now + 5 * D } }).ai === true);
t('solo Base attivo -> AI no', effective({ sub: { plan: 'base', status: 'active', current_end: now + 5 * D } }).ai === false);
t('prova scaduta -> grace se in grazia', effective({ sub: { plan: 'plus', status: 'trial', current_end: now - D, grace_until: now + 10 * D } }).plan === 'grace');
t('grazia finita -> none (dati leggibili, niente creazioni)', effective({ sub: { plan: 'base', status: 'expired', current_end: now - D, grace_until: now - D } }).plan === 'none');
t('cambio coach: nuovo collegamento attivo vince', effective({ proId: 'p2', activeLink: true, sub: { plan: 'plus', status: 'active', current_end: now + D } }).plan === 'coach');

// --- invarianti SQL ---
t('storico: un solo collegamento attivo per cliente', /create unique index if not exists coach_links_active_uq[\s\S]*?where status = 'active'/.test(sql));
t('link_coach chiude il precedente (coach precedente perde accesso)', /update public\.coach_links set status = 'ended'[\s\S]*?ended_by = 'client'/.test(sql));
t('unlink: grazia 30 giorni', /unlink_coach[\s\S]*?interval '30 days'/.test(sql));
t('unlink non cancella dati (nessun delete su tabelle dati)', !/delete from public\.(workouts|meal_plans|food_diary|workout_logs|messages)/.test(sql));
t('set_client_plan: prova solo la prima volta', /not s\.trial_used/.test(sql) && /status = case when status in \('trial', 'active'\)/.test(sql));
t('admin_set_client registra pagamento client_sub', /'client_sub'/.test(sql) && /client_id/.test(sql));
t('ai_plan_ok: autonomo Plus incluso', /me\.role = 'client' and me\.pro_id is null[\s\S]*?client_effective/.test(sql));
t('owner_billing: MRR include clienti', /mrr_clients/.test(sql) && /'mrr', pmrr \+ cmrr/.test(sql));
t('owner_users: modalità e piano cliente', /'mode', \(public\.client_effective\(p\.id\)->>'mode'\)/.test(sql));
t('rigenerazione codice coach', /create or replace function public\.regen_my_code/.test(sql));
t('schede autonome: policy pro_id = se stesso', /"schede: autonomo"[\s\S]*?client_id = auth\.uid\(\) and pro_id = auth\.uid\(\)/.test(sql));
t('RLS: coach vede solo collegamenti propri', /"collegamenti: coach legge i suoi"[\s\S]*?pro_id = auth\.uid\(\)/.test(sql));

// --- frontend ---
t('PLAN.ai cliente da cai', /if \(!isPro\(\)\) return !!\(P && P\.cai\)/.test(biz));
t('conferma esplicita prima del collegamento', /Collegarti a \$\{r\.data\.name/.test(biz));
t('scollegamento spiega perdita accesso coach e dati intatti', /non potrà più vedere i tuoi dati[\s\S]*?non perdi nulla/.test(biz));
t('sezione piani clienti con prova gratuita', /Prova gratis/.test(biz) && /Piani per chi usa l'app da solo/.test(biz));
t('codice coach con rigenerazione', /data-cd="regen"/.test(biz));
t('owner: filtro modalità clienti', /data-owf="mode"/.test(biz) && /Con coach \(/.test(biz));
t('train: cliente autonomo crea schede', /soloEditor/.test(train) && /data-solo-create/.test(train));
t('train: log autonomo pro_id = se stesso', /pro_id: prof\.pro_id \|\| me\.id/.test(train));

for (const f of ['web/business.js', 'web/train.js', 'web/chat.js', 'web/coachapp.js', 'web/privacy.js']) {
  let good = true; try { execSync(`node --check ${new URL('../' + f, import.meta.url).pathname}`); } catch (e) { good = false; }
  t('sintassi ' + f, good);
}
console.log(`\n${ok} ok, ${fail} fail`);
process.exit(fail ? 1 : 0);
