-- Step 7: profilo "La mia AI" del coach (usato da Coach AI, bozze in chat e Assistente). Si può rieseguire.
alter table public.profiles add column if not exists ai jsonb not null default '{}'::jsonb;
grant update (ai) on public.profiles to authenticated;
notify pgrst, 'reload schema';
