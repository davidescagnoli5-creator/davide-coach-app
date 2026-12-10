import fs from 'fs'; import assert from 'assert';
const R = p => fs.readFileSync(new URL('..', import.meta.url).pathname + p, 'utf8');
let pass = 0; const ok = (n, c) => { assert(c, n); pass++; console.log('✓', n); };

/* Blindatura Area Owner (2026-12-10): solo Davide, account professionista personale.
   Interfaccia, rotta e server devono chiudere per clienti e professionisti non-owner. */

const bz = R('web/business.js');

/* --- logica isOwner replicata: owner solo se flag proprio E ruolo professionista --- */
{
  const isOwner = (P, role) => !!(P && P.owner) && role === 'pro';
  ok('owner professionista: accesso sì', isOwner({ owner: true }, 'pro') === true);
  ok('cliente con flag owner ereditato (regressione): accesso no', isOwner({ owner: true }, 'client') === false);
  ok('professionista non-owner: accesso no', isOwner({ owner: false }, 'pro') === false);
  ok('cliente autonomo: accesso no', isOwner({ owner: false }, 'client') === false);
  ok('nessun piano caricato: accesso no', isOwner(null, 'pro') === false);
  ok('PLAN.owner usa isOwner (doppia serratura)', bz.includes('get owner() { return isOwner(); }'));
  ok('isOwner richiede ruolo pro', bz.includes('const isOwner = () => !!(P && P.owner) && isPro();'));
}

/* --- interfaccia: menu, sezione, card --- */
{
  ok('voce menu owner non creata per non-owner noto', bz.includes("if (k === 'owner' && P && !isOwner()) return;"));
  ok('voce menu owner rimossa dal DOM per non-owner', bz.includes('a[data-k="owner"]') && bz.includes('a.remove()'));
  ok('sezione v-owner rimossa per non-owner', bz.includes("const s = $('v-owner'); if (s) s.remove();"));
  ok('card Account proprietario solo nel ramo isOwner', bz.includes('if (isOwner()) { // l\'owner vede e può cambiare il tipo di account'));
  ok('salvataggio tipo account owner solo isOwner', bz.includes('if (isOwner()) { // owner: cambia solo il tipo di account'));
  ok('listino admin: gate isOwner prima della RPC is_admin', bz.includes('await load(); if (!isOwner()) { box.remove(); return; }') && bz.includes("sb.rpc('is_admin')"));
  ok('nessun P.owner grezzo fuori da isOwner', (bz.match(/P && P\.owner/g) || []).length === 1 && !bz.includes('if (P.owner)') && !bz.includes('!P.owner'));
}

/* --- rotta #owner --- */
{
  ok('guard: #owner non-owner rimandato a casa', bz.includes("if (k === 'owner' && !isOwner()) { location.replace(isPro() ? '#dashboard' : '#oggi'); return; }"));
  ok('show: #owner non-owner non attiva la vista', bz.includes("if (k === 'owner' && P && !isOwner()) { location.replace(isPro() ? '#dashboard' : '#oggi'); return; }"));
  ok('drawOwner: non-owner rimandato senza testi owner', bz.includes("if (!isOwner()) { box.innerHTML = ''; location.replace(isPro() ? '#dashboard' : '#oggi'); return; }"));
  ok('nessun messaggio "area riservata" che riveli l\'area', !bz.includes('Questa area è riservata'));
  ok('drawOwner chiama le RPC solo dopo il gate', bz.indexOf('if (!isOwner())') < bz.indexOf("sb.rpc('owner_users')"));
}

/* --- server: owner-guard.sql --- */
{
  const q = R('supabase/owner-guard.sql');
  ok('proprietari: entrambi gli account Davide', q.includes("'dsmultiverse26@gmail.com', 'davidescagnoli5@gmail.com'"));
  ok('my_plan: owner solo se stesso, niente ereditarietà dal coach', q.includes('isown := coalesce(me.is_owner, false); -- SOLO il proprietario in persona') && !q.includes('or coalesce((select is_owner from public.profiles where id = pid), false)'));
  ok('is_owner/is_admin revocati ad anon', q.includes('revoke execute on function public.is_owner() from public, anon;') && q.includes('revoke execute on function public.is_admin() from public, anon;'));
  ok('is_owner non modificabile dagli utenti (revoke colonna + trigger)', q.includes('revoke update (is_owner) on public.profiles from anon, authenticated;') && q.includes('profiles_protect_is_owner') && q.includes("raise exception 'is_owner non modificabile'"));
  for (const f of ['owner_users', 'owner_billing', 'admin_pros', 'admin_set_pro', 'admin_set_client'])
    ok(f + ': rifiuto lato database per non-owner', q.includes('function public.' + f) && q.includes("if not public.is_owner() then raise exception 'solo owner'; end if;"));
  ok('listino: scrittura solo proprietario', q.includes('create policy "listino: admin modifica"') && q.includes('using (public.is_owner()) with check (public.is_owner())'));
  ok('pagamenti: policy owner riasserita', q.includes('create policy "pagamenti: owner tutto"'));
  ok('SELECT di verifica finale', q.includes('my_plan_solo_se_stesso') && q.includes('funzioni_owner_blindate') && q.includes('trigger_protezione_is_owner') && q.includes('proprietari'));
  ok('idempotente: nessun drop di tabelle/dati', !/drop table/i.test(q));
}

/* --- coerenza repo: la fuga isown è corretta anche nei file sorgente --- */
for (const f of ['supabase/account-enterprise.sql', 'supabase/clienti-autonomi.sql', 'supabase/owner.sql']) {
  const q = R(f);
  ok(f + ': my_plan senza ereditarietà owner', !q.includes('or coalesce((select is_owner from public.profiles where id = pid), false)'));
}

/* --- anteprima "Vedi come cliente": nessun elemento owner --- */
{
  const ca = R('web/coachapp.js');
  const seg = ca.slice(ca.indexOf('async function asClient'), ca.indexOf('function info(c)'));
  ok('anteprima cliente senza riferimenti owner/admin', seg.length > 100 && !/owner|Area Owner|admin|listino/i.test(seg));
}

console.log('\nOWNER-GUARD OK — ' + pass + ' controlli superati');
