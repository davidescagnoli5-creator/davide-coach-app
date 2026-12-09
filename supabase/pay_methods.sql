-- Step 35: metodi di pagamento scelti da ogni professionista. Nessun DROP, si può rilanciare.
-- Ognuno aggiunge i suoi: link di qualsiasi provider (Stripe, Whop, PayPal, Satispay, SumUp…), bonifico (intestatario, IBAN,
-- banca, causale) o istruzioni libere (contanti, POS in studio…). Il cliente li vede quando deve pagare
-- (spazi riservati della community, e in futuro pacchetti) e segnala con quale metodo ha pagato; il professionista conferma.

create table if not exists public.pay_methods (
  id bigint generated always as identity primary key,
  pro_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null default 'link' check (kind in ('link', 'bank', 'other')),
  label text not null check (char_length(label) between 1 and 80),
  url text not null default '' check (char_length(url) <= 500 and (url = '' or url ~* '^https://')),
  holder text not null default '' check (char_length(holder) <= 120),
  iban text not null default '' check (char_length(iban) <= 40),
  bank text not null default '' check (char_length(bank) <= 120),
  notes text not null default '' check (char_length(notes) <= 600),
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists pay_methods_pro_idx on public.pay_methods (pro_id, sort);
alter table public.pay_methods enable row level security;
grant select, insert, update, delete on public.pay_methods to authenticated;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'pay_methods' and policyname = 'pagamenti: il professionista') then
    create policy "pagamenti: il professionista" on public.pay_methods for all to authenticated using (pro_id = auth.uid()) with check (pro_id = auth.uid()); end if;
  if not exists (select 1 from pg_policies where tablename = 'pay_methods' and policyname = 'pagamenti: i suoi clienti') then
    create policy "pagamenti: i suoi clienti" on public.pay_methods for select to authenticated using (active and pro_id = public.my_pro()); end if;
end $$;
