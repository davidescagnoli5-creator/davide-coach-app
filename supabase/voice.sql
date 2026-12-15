-- Messaggi vocali: colonne su messages + bucket privato "voice" con permessi per coppia cliente/coach.
alter table public.messages add column if not exists kind text not null default 'text' check (kind in ('text','audio'));
alter table public.messages add column if not exists audio_path text;
alter table public.messages add column if not exists duration real;
alter table public.messages drop constraint if exists messages_body_check;
alter table public.messages add constraint messages_body_check check (char_length(body) <= 4000 and (kind = 'audio' or char_length(body) >= 1));
alter table public.messages alter column body set default '';
alter table public.messages add constraint messages_audio_check check (kind = 'text' or audio_path is not null) not valid;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('voice', 'voice', false, 10485760, array['audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/aac','audio/x-m4a','audio/wav'])
on conflict (id) do nothing;

-- percorso file: <client_id>/<pro_id>/<nome>
drop policy if exists "vocali: carico nella mia conversazione" on storage.objects;
create policy "vocali: carico nella mia conversazione" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'voice' and (
      ((storage.foldername(objects.name))[1] = auth.uid()::text and (storage.foldername(objects.name))[2] = public.my_pro()::text)
      or ((storage.foldername(objects.name))[2] = auth.uid()::text and exists (
            select 1 from public.profiles p where p.id::text = (storage.foldername(objects.name))[1] and p.pro_id = auth.uid()))
    ));

drop policy if exists "vocali: ascolto la mia conversazione" on storage.objects;
create policy "vocali: ascolto la mia conversazione" on storage.objects for select to authenticated
  using (bucket_id = 'voice' and auth.uid()::text in ((storage.foldername(name))[1], (storage.foldername(name))[2]));
