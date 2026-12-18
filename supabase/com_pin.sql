-- Fissaggio messaggi gruppo/community: durata e cadenza avvisi finché visualizzato
alter table public.com_posts add column if not exists pin_until timestamptz;
alter table public.com_posts add column if not exists pin_notify_hours int default 0;
alter table public.com_posts add column if not exists pin_notified_at timestamptz;
alter table public.com_posts add column if not exists pin_seen jsonb default '{}'::jsonb;
