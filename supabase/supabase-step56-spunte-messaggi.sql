-- Step 56: spunte dei messaggi come WhatsApp (inviato / consegnato / letto)
-- Solo aggiunte: nessun DROP, nessun dato cancellato.

-- 1) quando il messaggio arriva sul dispositivo di chi lo riceve
alter table public.messages add column if not exists delivered_at timestamptz;

-- messaggi già letti: erano per forza anche consegnati
update public.messages set delivered_at = read_at where delivered_at is null and read_at is not null;

-- letto implica consegnato (vale per chat, finestre flottanti e qualsiasi altra lettura)
create or replace function public.messages_delivered_on_read() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.read_at is not null and new.delivered_at is null then new.delivered_at := new.read_at; end if;
  return new;
end $$;
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'messages_delivered_on_read' and tgrelid = 'public.messages'::regclass) then
    create trigger messages_delivered_on_read before update on public.messages
      for each row execute function public.messages_delivered_on_read();
  end if;
end $$;

-- 2) il professionista decide se i suoi clienti vedono le sue conferme di lettura (spunte azzurre).
--    Predefinito per tutti i coach: visibili. Il cliente non ha questa scelta: il coach vede sempre le sue.
alter table public.profiles add column if not exists read_receipts boolean not null default true;

-- 3) scelta di Davide (solo il suo profilo): i clienti non vedono quando lui ha letto
update public.profiles set read_receipts = false where id = 'e735d679-f0ec-4450-87fd-7bc1d96fbcf9';
