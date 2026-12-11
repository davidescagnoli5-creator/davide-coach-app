-- AS · Fix 42883 "function row_to_jsonb(record) does not exist" (2026-12-11).
-- row_to_jsonb non esiste in Postgres (esistono row_to_json e to_jsonb).
-- Origine trovata nel repo: public.pro_client_links() in supabase/link-clienti-esistenti.sql:172
-- (jsonb_agg(row_to_jsonb(x) ...)): è la funzione dell'elenco clienti con stato link (r29),
-- e l'errore 42883 scatta a ogni apertura della sezione Clienti.
-- Correzione generica e reversibile: individua le funzioni il cui corpo contiene row_to_jsonb(,
-- salva la definizione originale, le ricrea con to_jsonb( (equivalente per record/rowtype).

-- 1) Backup delle definizioni interessate
create table if not exists public._bak_functions_20261211as as
select p.oid::regprocedure as funzione, pg_get_functiondef(p.oid) as definizione, now() as backed_at
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosrc like '%row_to_jsonb(%';

select funzione from public._bak_functions_20261211as;

-- 2) Ricreazione con to_jsonb(
do $$
declare r record; n int := 0;
begin
  for r in select funzione, definizione from public._bak_functions_20261211as loop
    execute replace(r.definizione, 'row_to_jsonb(', 'to_jsonb(');
    n := n + 1;
  end loop;
  raise notice 'Funzioni ricreate: %', n;
end $$;

-- 3) Verifica: nessuna funzione public contiene più row_to_jsonb
select count(*) as residue
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosrc like '%row_to_jsonb(%';
-- Atteso: 0. Ripristino: eseguire la colonna "definizione" del backup.
