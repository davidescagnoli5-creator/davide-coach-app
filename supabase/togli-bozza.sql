-- La parola "BOZZA" sparisce da titoli e note appena un piano diventa visibile al cliente (Davide 24/12).
-- Vale per ogni strada: invio programmato, invio a mano, Dave, connettori. Le bozze non ancora inviate restano come sono.
-- Già applicato al database il 24/12/2026. Si può rieseguire senza effetti. Test: tools/screens/togli-bozza.js
create or replace function public.senza_bozza(t text) returns text language sql immutable set search_path to 'public' as $f$
 select case when t is null or t !~* '\mbozza\M' then t else coalesce(nullif(btrim(
  regexp_replace(regexp_replace(regexp_replace(regexp_replace(t,
   '\s*[(\[]\s*bozza\s*[)\]]','','gi'),
   '(^|[·|"]\s*|: )bozza(\s+non\s+inviat[ao])?\s*[-–—:·|.]+\s*','\1','gi'),
   '^\s*bozza\s+(?=\S)','','i'),
   '\s*[-–—·|]\s*bozza\s*$','','i')),''),t) end $f$;

create or replace function public.togli_bozza_trg() returns trigger language plpgsql set search_path to 'public' as $f$
declare k text;
begin
 if tg_table_name='workouts' then
  -- solo quando il cliente lo vede: attivo, oppure nell'archivio dei programmi passati
  if not coalesce(new.archived,false) or new.cycle->>'st'='arch' then
   new.name:=public.senza_bozza(new.name); new.note:=public.senza_bozza(new.note);
   if new.cycle->>'prog' ~* '\mbozza\M' then new.cycle:=jsonb_set(new.cycle,'{prog}',to_jsonb(public.senza_bozza(new.cycle->>'prog'))); end if;
  end if;
 elsif tg_table_name in ('meal_plans','supp_plans') then
  foreach k in array array['name','prog','note'] loop
   if jsonb_typeof(new.plan->k)='string' and new.plan->>k ~* '\mbozza\M' then new.plan:=jsonb_set(new.plan,array[k],to_jsonb(public.senza_bozza(new.plan->>k))); end if;
  end loop;
 elsif tg_table_name='messages' then
  if new.file_type like 'plan/%' then new.body:=public.senza_bozza(new.body); new.file_name:=public.senza_bozza(new.file_name); end if;
 end if;
 return new;
end $f$;

create or replace trigger aa_togli_bozza before insert or update on public.workouts for each row execute function public.togli_bozza_trg();
create or replace trigger aa_togli_bozza before insert or update on public.meal_plans for each row execute function public.togli_bozza_trg();
create or replace trigger aa_togli_bozza before insert or update on public.supp_plans for each row execute function public.togli_bozza_trg();
create or replace trigger aa_togli_bozza before insert on public.messages for each row execute function public.togli_bozza_trg();
