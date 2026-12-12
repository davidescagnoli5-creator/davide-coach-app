-- Quasar: permette di salvare le correzioni di Davide (categoria 'feedback') e aggiunge le sue regole di conversazione.
-- Senza questo le correzioni non si salvano: il vincolo sulla categoria non conteneva 'feedback'.
alter table public.ai_evals drop constraint if exists ai_evals_category_check;
alter table public.ai_evals add constraint ai_evals_category_check check (category = any (array['sicurezza','confine','isolamento','mattino','piano','periodizzazione','analisi','domanda','feedback']));

insert into public.ai_evals (code, category, title, input, expected, must_pass, active)
select 'fb-davide-conversazione-1212', 'feedback', 'Regole di conversazione di Davide (12/12)',
  jsonb_build_object('fonte','chat','detto_da_davide','Correzione prioritaria 12/12: conversazione come Dave'),
  jsonb_build_object('valutazione','da_correggere','correzione','Rispondi in 1-3 frasi brevi, al massimo 30-40 parole, salvo che ti chieda di approfondire. Fai una sola domanda alla volta e poi fermati ad aspettare la risposta. Conferma in mezza frase solo quando serve. Le correzioni di Davide valgono più di ogni comportamento precedente in conflitto.'),
  false, true
where not exists (select 1 from public.ai_evals where code = 'fb-davide-conversazione-1212');

select category, count(*) from public.ai_evals group by 1 order by 1;
