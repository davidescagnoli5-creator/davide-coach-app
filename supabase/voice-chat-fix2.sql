-- Fix lettore vocale chat, secondo passaggio (2026-12-10): i vocali davano ancora 404.
-- 1) Normalizza messages.audio_path: rimuove URL completi (firmati/pubblici), prefisso
--    bucket "voice/" e slash iniziali, così la chiave coincide con l'oggetto in storage.
-- 2) Ricrea la policy SELECT del bucket voice in forma esplicita (coppia cliente/coach
--    dalle cartelle del percorso, più il proprietario del file).
-- 3) Diagnostica finale: quanti vocali hanno l'oggetto corrispondente e quali mancano.
-- Idempotente: tocca solo audio_path non normalizzati e le policy del bucket voice.

update public.messages
   set audio_path = regexp_replace(
         regexp_replace(
           regexp_replace(audio_path, '^.*/(?:object/(?:sign|public|authenticated)/)?voice/', ''),
           '^/+', ''),
         '^(voice/)+', '')
 where kind = 'audio'
   and audio_path is not null
   and audio_path ~ '(^/|^(voice/)+|/voice/|://)';

drop policy if exists "vocali: ascolto la mia conversazione" on storage.objects;
create policy "vocali: ascolto la mia conversazione" on storage.objects for select to authenticated
  using (
    bucket_id = 'voice'
    and (
      owner = auth.uid()
      or (storage.foldername(name))[1] = auth.uid()::text
      or (storage.foldername(name))[2] = auth.uid()::text
    )
  );

-- diagnostica: corrispondenza messaggi vocali <-> oggetti storage
select
  (select count(*) from public.messages where kind = 'audio') as vocali_totali,
  (select count(*) from public.messages m where m.kind = 'audio' and exists (
     select 1 from storage.objects o where o.bucket_id = 'voice' and o.name = m.audio_path)) as vocali_con_file,
  (select count(*) from public.messages m where m.kind = 'audio' and not exists (
     select 1 from storage.objects o where o.bucket_id = 'voice' and o.name = m.audio_path)) as vocali_senza_file,
  (select coalesce(jsonb_agg(x), '[]'::jsonb) from (
     select jsonb_build_object('id', m.id, 'audio_path', m.audio_path, 'client_id', m.client_id, 'pro_id', m.pro_id) x
       from public.messages m where m.kind = 'audio' and not exists (
         select 1 from storage.objects o where o.bucket_id = 'voice' and o.name = m.audio_path)
       order by m.created_at desc limit 10) q) as esempi_senza_file,
  (select count(*) from storage.objects where bucket_id = 'voice') as oggetti_bucket_voice;
