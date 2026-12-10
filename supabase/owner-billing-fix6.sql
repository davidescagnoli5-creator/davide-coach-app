-- Fix Area Owner, terzo passaggio (2026-12-10): prezzi clienti raddoppiati e metriche MRR.
-- 1) Prezzi clienti: la riga price_list 'client_plans' contiene valori raddoppiati
--    (Base 9,99/99, Plus 19,99/199). Se i valori sono esattamente quelli errati noti,
--    vengono sostituiti con Base 4,99 €/mese e 49 €/anno, Plus 9,99 €/mese e 99 €/anno.
--    Personalizzazioni owner diverse dai valori errati NON vengono toccate.
-- 2) MRR clienti: conta SOLO gli abbonamenti autonomi paganti reali. I clienti con coach
--    attivo hanno l'accesso incluso nel percorso (piano effettivo 'coach') e non devono
--    risultare paganti autonomi anche se esiste una riga client_app_subs attiva.
-- 3) Pacchetti coach→clienti: conteggio ed equivalente mensile con stato/periodo normalizzati
--    (maiuscole/spazi) e dettaglio separato per gli 'una tantum' (non ricorrenti).
-- Definizioni metriche:
--    MRR clienti autonomi = somma mensile degli abbonamenti client_app_subs attivi e non
--      scaduti di clienti SENZA coach attivo (periodo anno diviso 12).
--    Pacchetti coach attivi = righe client_subs con stato 'active'.
--    Equivalente mensile pacchetti = prezzo × fattore periodo (mese 1, trimestre 1/3,
--      semestre 1/6, anno 1/12); 'una tantum' escluso dal ricorrente e riportato a parte.
-- Idempotente.

-- 1) correzione prezzi solo se esattamente i valori errati noti
update public.price_list pl
   set v = jsonb_set(pl.v, '{plans}', (
         select jsonb_agg(
           case
             when x->>'id' = 'base' and (x->>'month')::numeric = 9.99 and (x->>'year')::numeric = 99
               then jsonb_set(jsonb_set(x, '{month}', '4.99'::jsonb), '{year}', '49'::jsonb)
             when x->>'id' = 'plus' and (x->>'month')::numeric = 19.99 and (x->>'year')::numeric = 199
               then jsonb_set(jsonb_set(x, '{month}', '9.99'::jsonb), '{year}', '99'::jsonb)
             else x end order by ord)
           from jsonb_array_elements(pl.v->'plans') with ordinality as t(x, ord))),
       updated_at = now()
 where pl.k = 'client_plans'
   and exists (select 1 from jsonb_array_elements(pl.v->'plans') x
                where (x->>'id' = 'base' and (x->>'month')::numeric = 9.99 and (x->>'year')::numeric = 99)
                   or (x->>'id' = 'plus' and (x->>'month')::numeric = 19.99 and (x->>'year')::numeric = 199));

-- 2) owner_billing: MRR clienti solo autonomi paganti, pacchetti normalizzati con dettaglio
create or replace function public.owner_billing(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare d int := greatest(1, least(coalesce(p_days, 30), 400)); t0 timestamptz := now() - make_interval(days => d); t1 timestamptz := now() - make_interval(days => 2 * d);
  pmrr numeric; cmrr numeric; emrr numeric; smrr numeric;
begin
  if not public.is_owner() then raise exception 'solo owner'; end if;
  select coalesce(sum(public.pro_monthly_price(s.pro_id)), 0) into pmrr from public.pro_subs s where s.status = 'active' and (s.current_end is null or s.current_end > now());
  select coalesce(sum(public.pro_monthly_price(s.pro_id)), 0) into emrr
    from public.pro_subs s join public.profiles pp on pp.id = s.pro_id
    where s.status = 'active' and (s.current_end is null or s.current_end > now()) and coalesce(pp.account_type, 'singolo') = 'enterprise';
  smrr := pmrr - emrr;
  -- MRR clienti: solo autonomi paganti (esclusi i clienti con coach attivo: accesso incluso)
  select coalesce(sum(case when cs.period = 'anno' then public.client_price(cs.plan, 'anno') / 12.0 else public.client_price(cs.plan, 'mese') end), 0) into cmrr
    from public.client_app_subs cs
    join public.profiles cp on cp.id = cs.client_id
    where cs.status = 'active' and (cs.current_end is null or cs.current_end > now())
      and not (cp.pro_id is not null and exists (select 1 from public.coach_links l where l.client_id = cs.client_id and l.status = 'active'));
  return jsonb_build_object(
    'days', d, 'at', now(),
    'mrr', pmrr + cmrr, 'mrr_pros', pmrr, 'mrr_clients', cmrr,
    'mrr_singoli', smrr, 'mrr_enterprise', emrr,
    'enterprise', jsonb_build_object(
      'accounts', (select count(*) from public.profiles where role = 'pro' and coalesce(account_type, 'singolo') = 'enterprise'),
      'active', (select count(*) from public.pro_subs s join public.profiles pp on pp.id = s.pro_id
                 where s.status = 'active' and (s.current_end is null or s.current_end > now()) and coalesce(pp.account_type, 'singolo') = 'enterprise'),
      'collaborators', (select count(*) from public.team_members t join public.profiles pp on pp.id = t.owner_id
                        where t.status = 'active' and coalesce(pp.account_type, 'singolo') = 'enterprise'),
      'mrr', emrr),
    'active_subs', (select count(*) from public.pro_subs s where s.status = 'active' and (s.current_end is null or s.current_end > now()) and not coalesce((select is_owner from public.profiles where id = s.pro_id), false)),
    'trial_subs', (select count(*) from public.pro_subs where status = 'trial'),
    'by_tier', (select coalesce(jsonb_agg(x order by x->>'n' desc), '[]') from (
      select jsonb_build_object('tier', s.tier, 'n', count(*), 'mrr', coalesce(sum(public.pro_monthly_price(s.pro_id)), 0)) x
      from public.pro_subs s where s.status = 'active' and (s.current_end is null or s.current_end > now()) group by s.tier) q),
    'clients', jsonb_build_object(
      'with_coach', (select count(*) from public.profiles where role = 'client' and pro_id is not null),
      'solo', (select count(*) from public.profiles where role = 'client' and pro_id is null),
      'coach_included', (select count(*) from public.client_app_subs cs join public.profiles cp on cp.id = cs.client_id
        where cs.status = 'active' and (cs.current_end is null or cs.current_end > now())
          and cp.pro_id is not null and exists (select 1 from public.coach_links l where l.client_id = cs.client_id and l.status = 'active')),
      'by_plan', (select coalesce(jsonb_agg(x order by x->>'plan'), '[]') from (
        select jsonb_build_object('plan', cs.plan, 'n', count(*), 'trial', count(*) filter (where cs.status = 'trial'),
          'mrr', coalesce(sum(case when cs.status = 'active' then (case when cs.period = 'anno' then public.client_price(cs.plan, 'anno') / 12.0 else public.client_price(cs.plan, 'mese') end) else 0 end), 0)) x
        from public.client_app_subs cs
        join public.profiles cp on cp.id = cs.client_id
        where cs.status in ('trial', 'active') and (cs.current_end is null or cs.current_end > now())
          and not (cp.pro_id is not null and exists (select 1 from public.coach_links l where l.client_id = cs.client_id and l.status = 'active'))
        group by cs.plan) q3),
      'pending', (select count(*) from public.client_app_subs where status = 'pending'),
      'grace', (select count(*) from public.client_app_subs where grace_until > now() and status not in ('trial', 'active'))),
    'revenue', (select coalesce(sum(amount_cents), 0) / 100.0 from public.payments where status = 'paid' and paid_at >= t0),
    'revenue_prev', (select coalesce(sum(amount_cents), 0) / 100.0 from public.payments where status = 'paid' and paid_at >= t1 and paid_at < t0),
    'new_pros', (select count(*) from public.profiles where role = 'pro' and created_at >= t0),
    'new_clients', (select count(*) from public.profiles where role = 'client' and created_at >= t0),
    'churn', (select count(*) from public.pro_subs where status in ('expired', 'canceled') and updated_at >= t0),
    'expiring_7d', (select count(*) from public.pro_subs where status in ('trial', 'active') and coalesce(current_end, trial_end) between now() and now() + interval '7 days'),
    'payments', (select coalesce(jsonb_agg(x order by x->>'paid_at' desc), '[]') from (
      select jsonb_build_object('id', pay.id, 'kind', pay.kind, 'pro_name', (select name from public.profiles where id = coalesce(pay.client_id, pay.pro_id)), 'amount', pay.amount_cents / 100.0,
        'currency', pay.currency, 'status', pay.status, 'source', pay.source, 'paid_at', pay.paid_at, 'note', pay.note) x
      from public.payments pay order by pay.paid_at desc limit 20) q2),
    'client_packages', jsonb_build_object(
      'active', (select count(*) from public.client_subs where lower(btrim(status)) = 'active'),
      'monthly_equiv', (select coalesce(sum(price * case lower(btrim(period)) when 'mese' then 1 when 'trimestre' then 1.0/3 when 'semestre' then 1.0/6 when 'anno' then 1.0/12 else 0 end), 0)
                        from public.client_subs where lower(btrim(status)) = 'active' and price is not null),
      'one_time_n', (select count(*) from public.client_subs where lower(btrim(status)) = 'active' and lower(btrim(period)) = 'una tantum'),
      'one_time_total', (select coalesce(sum(price), 0) from public.client_subs where lower(btrim(status)) = 'active' and lower(btrim(period)) = 'una tantum' and price is not null),
      'pending', (select count(*) from public.client_subs where lower(btrim(status)) = 'pending'),
      'paused', (select count(*) from public.client_subs where lower(btrim(status)) = 'paused')));
end $$;
revoke execute on function public.owner_billing(int) from public, anon;
grant execute on function public.owner_billing(int) to authenticated;

notify pgrst, 'reload schema';

-- 3) verifica: prezzi, scomposizione MRR clienti e pacchetti coach
select public.client_price('base', 'mese') as base_mese,
       public.client_price('base', 'anno') as base_anno,
       public.client_price('plus', 'mese') as plus_mese,
       public.client_price('plus', 'anno') as plus_anno,
       (select count(*) from public.client_app_subs where status = 'active') as app_subs_attivi_totali,
       (select count(*) from public.client_app_subs cs join public.profiles cp on cp.id = cs.client_id
         where cs.status = 'active' and (cs.current_end is null or cs.current_end > now())
           and cp.pro_id is not null and exists (select 1 from public.coach_links l where l.client_id = cs.client_id and l.status = 'active')) as attivi_con_coach_esclusi,
       (select coalesce(jsonb_agg(x order by x->>'plan'), '[]') from (
          select jsonb_build_object('plan', cs.plan, 'period', cs.period, 'n', count(*),
            'mrr', coalesce(sum(case when cs.period = 'anno' then public.client_price(cs.plan, 'anno') / 12.0 else public.client_price(cs.plan, 'mese') end), 0)) x
            from public.client_app_subs cs join public.profiles cp on cp.id = cs.client_id
           where cs.status = 'active' and (cs.current_end is null or cs.current_end > now())
             and not (cp.pro_id is not null and exists (select 1 from public.coach_links l where l.client_id = cs.client_id and l.status = 'active'))
           group by cs.plan, cs.period) q) as autonomi_paganti_per_piano,
       (select coalesce(jsonb_agg(x order by x->>'status', x->>'period'), '[]') from (
          select jsonb_build_object('status', status, 'period', period, 'n', count(*), 'somma_prezzi', coalesce(sum(price), 0),
            'equiv_mensile', coalesce(sum(price * case lower(btrim(period)) when 'mese' then 1 when 'trimestre' then 1.0/3 when 'semestre' then 1.0/6 when 'anno' then 1.0/12 else 0 end), 0)) x
            from public.client_subs group by status, period) q2) as pacchetti_per_stato_periodo,
       (select public.owner_billing(30)->'client_packages') as pacchetti_da_rpc,
       (select public.owner_billing(30)->>'mrr_clients') as mrr_clienti_da_rpc;
