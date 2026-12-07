-- Step 27: progressioni integrate (alimentazione + integrazione + allenamento) nella tabella progressions.
-- Aggiunge il tipo 'combo' ai tipi ammessi. Non tocca i dati esistenti.
alter table public.progressions drop constraint if exists progressions_kind_check;
alter table public.progressions add constraint progressions_kind_check check (kind in ('exercise', 'meal', 'supp', 'combo'));
select 'ok step 27' as esito, count(*) as progressioni from public.progressions;
