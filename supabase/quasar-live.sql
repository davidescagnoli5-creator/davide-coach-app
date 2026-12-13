-- Quasar dal vivo per tutti i professionisti (13/12/2026).
-- Ogni professionista ha le sue correzioni (quasar_rules); quelle del titolare restano in ai_evals (feedback) e valgono come base del metodo per tutti.
create table if not exists public.quasar_rules (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  regola text not null check (length(regola) between 2 and 600),
  detto text,
  scenario text,
  fonte text default 'voce',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists quasar_rules_owner on public.quasar_rules(owner_id, created_at desc);
alter table public.quasar_rules enable row level security;
drop policy if exists "quasar rules: mie" on public.quasar_rules;
create policy "quasar rules: mie" on public.quasar_rules for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- chi può usare Quasar dal vivo: titolare e professionisti
create or replace function public.quasar_can_use() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and (is_owner or role = 'pro'));
$$;

-- regole attive per chi chiama: base del metodo (titolare) + le proprie
create or replace function public.quasar_my_rules() returns table (regola text, origine text)
language sql stable security definer set search_path = public as $$
  (select trim(expected->>'correzione'), 'metodo' from ai_evals
    where category = 'feedback' and active and coalesce(trim(expected->>'correzione'), '') <> '' and public.quasar_can_use()
    order by created_at desc limit 12)
  union all
  (select regola, 'mie' from quasar_rules where owner_id = auth.uid() and active and not exists (select 1 from profiles where id = auth.uid() and is_owner)
    order by created_at desc limit 12);
$$;
revoke all on function public.quasar_my_rules() from public, anon;
grant execute on function public.quasar_my_rules() to authenticated;
revoke all on function public.quasar_can_use() from public, anon;
grant execute on function public.quasar_can_use() to authenticated;
