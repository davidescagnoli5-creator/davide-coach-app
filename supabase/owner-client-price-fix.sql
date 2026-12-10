-- Fix Area Owner (2026-12-10): errore su client_price nel calcolo fatturazione.
-- client_price diventa a prova di errore: se la riga price_list 'client_plans' manca,
-- se il piano non è nel listino o se un prezzo non è leggibile, usa i prezzi di riserva
-- (Base 4,99 €/mese, 49 €/anno; Plus 9,99 €/mese, 99 €/anno) invece di far fallire
-- owner_billing. Idempotente: nessuna cifra esistente viene cambiata se il listino è sano.

-- 1) listino clienti: crea la riga se manca; se i piani sono vuoti, ripristina i due piani di base
insert into public.price_list (k, v) values
 ('client_plans', '{"trial_days":14,"plans":[
   {"id":"base","name":"Autonomo Base","month":4.99,"year":49,"ai":false,"features":["Diario alimentare e progressi","Schede tue da modelli e libreria esercizi","Ricette e libreria alimenti","Storico completo dei tuoi dati"]},
   {"id":"plus","name":"Autonomo Plus","month":9.99,"year":99,"ai":true,"features":["Tutto Autonomo Base","Assistente AI (Coach AI)","Piani e ricette generati/adattati con AI","Adattamenti automatici delle schede"]}
 ]}'::jsonb)
on conflict (k) do nothing;

update public.price_list
   set v = jsonb_set(coalesce(v, '{}'::jsonb), '{plans}',
     '[{"id":"base","name":"Autonomo Base","month":4.99,"year":49,"ai":false},{"id":"plus","name":"Autonomo Plus","month":9.99,"year":99,"ai":true}]'::jsonb),
       updated_at = now()
 where k = 'client_plans'
   and (v->'plans' is null or jsonb_typeof(v->'plans') <> 'array' or jsonb_array_length(v->'plans') = 0);

-- 2) client_price robusta: mai un errore, prezzi di riserva per piano
create or replace function public.client_price(p_plan text, p_period text) returns numeric
language plpgsql stable security definer set search_path = public as $$
declare val numeric; raw text;
begin
  begin
    select case when p_period = 'anno' then x->>'year' else x->>'month' end into raw
      from public.price_list pl, jsonb_array_elements(pl.v->'plans') x
     where pl.k = 'client_plans' and x->>'id' = p_plan
     limit 1;
    val := nullif(btrim(coalesce(raw, '')), '')::numeric;
  exception when others then
    val := null;
  end;
  if val is not null then return val; end if;
  return case p_plan
           when 'base' then case when p_period = 'anno' then 49 else 4.99 end
           when 'plus' then case when p_period = 'anno' then 99 else 9.99 end
           else 0 end;
end $$;
revoke execute on function public.client_price(text, text) from public, anon;
grant execute on function public.client_price(text, text) to authenticated;

notify pgrst, 'reload schema';

-- 3) verifica: prezzi letti e fatturazione owner calcolabile
select public.client_price('base', 'mese') as base_mese,
       public.client_price('base', 'anno') as base_anno,
       public.client_price('plus', 'mese') as plus_mese,
       public.client_price('plus', 'anno') as plus_anno,
       (select count(*) from public.client_app_subs where status = 'active') as abbonamenti_clienti_attivi;
