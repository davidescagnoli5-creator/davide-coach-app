-- AS · RLS InitPlan (2026-12-11) — Performance Advisor: 276 avvisi "Auth RLS Initialization Plan".
-- Problema: nelle policy, auth.uid()/auth.role()/auth.jwt() vengono rivalutati PER OGNI RIGA.
-- Correzione a semantica identica: (select auth.uid()) viene valutato una sola volta per query.
-- Metodo: generico (blocco DO che legge pg_policies), perché le policy in produzione sono state
-- create da molti SQL successivi e l'elenco nei file del repo potrebbe non coincidere con il DB.
-- Sicurezza: backup completo prima; sostituzione policy per policy dentro un'unica transazione
-- (il blocco DO è atomico: se una ricreazione fallisce, non cambia nulla). Nessun dato toccato.

-- 1) Backup di tutte le policy correnti
create table if not exists public._bak_policies_20261211as as
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check, now() as backed_at
from pg_policies;

-- 2) Conteggio prima (da confrontare con il passo 4)
select count(*) as policy_prima from pg_policies;

-- 3) Ricreazione con auth.* wrappati in (select ...)
do $$
declare
  r record;
  q text;
  w text;
  roles_sql text;
  n int := 0;
begin
  for r in
    select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
    from pg_policies
    where coalesce(qual,'') ~ 'auth\.(uid|role|jwt)\(\)'
       or coalesce(with_check,'') ~ 'auth\.(uid|role|jwt)\(\)'
  loop
    -- normalizza eventuali wrap già presenti, poi wrappa tutto una sola volta
    q := coalesce(r.qual,'');
    w := coalesce(r.with_check,'');
    q := replace(replace(replace(q,'(select auth.uid())','auth.uid()'),'(select auth.role())','auth.role()'),'(select auth.jwt())','auth.jwt()');
    w := replace(replace(replace(w,'(select auth.uid())','auth.uid()'),'(select auth.role())','auth.role()'),'(select auth.jwt())','auth.jwt()');
    q := replace(replace(replace(q,'auth.uid()','(select auth.uid())'),'auth.role()','(select auth.role())'),'auth.jwt()','(select auth.jwt())');
    w := replace(replace(replace(w,'auth.uid()','(select auth.uid())'),'auth.role()','(select auth.role())'),'auth.jwt()','(select auth.jwt())');
    select string_agg(quote_ident(x), ', ') into roles_sql from unnest(r.roles) as x;
    execute format('drop policy if exists %I on %I.%I', r.policyname, r.schemaname, r.tablename);
    execute format('create policy %I on %I.%I as %s for %s to %s%s%s',
      r.policyname, r.schemaname, r.tablename,
      lower(r.permissive), lower(r.cmd), roles_sql,
      case when q <> '' then ' using (' || q || ')' else '' end,
      case when w <> '' then ' with check (' || w || ')' else '' end);
    n := n + 1;
  end loop;
  raise notice 'Policy ricreate con InitPlan: %', n;
end $$;

-- 4) Verifica: conteggio uguale a prima e 0 occorrenze non wrappate
select count(*) as policy_dopo from pg_policies;
select count(*) as residue_non_wrappate
from pg_policies
where (coalesce(qual,'') ~ 'auth\.(uid|role|jwt)\(\)' and coalesce(qual,'') !~ '\(select auth\.(uid|role|jwt)\(\)\)')
   or (coalesce(with_check,'') ~ 'auth\.(uid|role|jwt)\(\)' and coalesce(with_check,'') !~ '\(select auth\.(uid|role|jwt)\(\)\)');
-- Atteso: policy_dopo = policy_prima; residue_non_wrappate = 0.
-- Ripristino (se mai servisse): ricreare le policy da _bak_policies_20261211as con lo stesso schema del passo 3.
