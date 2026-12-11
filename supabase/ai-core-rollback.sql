-- Salute 360 AI · ritorno indietro della migrazione ai-core.sql
-- ATTENZIONE: cancella le tabelle ai_* create dalla Fase 1 e i loro dati (metodo, registro, consumi, crediti).
-- Da eseguire solo su indicazione esplicita di Davide. Non tocca nessuna tabella preesistente
-- (ai_path_changes, ai_audit_log, ai_daily, ai_triangulation_runs restano come sono).
-- L'estensione vector resta installata: altre parti del database potrebbero usarla.

drop function if exists public.ai_my_wallet();
drop function if exists public.ai_topup(uuid, numeric, text, text);
drop function if exists public.ai_charge(uuid, numeric, bigint, text);
drop function if exists public.ai_kb_search(extensions.vector, int, text);
drop function if exists public.ai_kb_text_search(text, int, text);
drop function if exists public.ai_decide(uuid, text, text);
drop trigger if exists ai_credits_guard on public.ai_credits;
drop function if exists public.ai_credits_guard();

drop table if exists public.ai_eval_results;
drop table if exists public.ai_evals;
drop table if exists public.ai_auto_modes;
drop table if exists public.ai_credit_moves;
drop table if exists public.ai_credits;
drop table if exists public.ai_subscriptions;
drop table if exists public.ai_plans;
drop table if exists public.ai_usage;
drop table if exists public.ai_tool_calls;
drop table if exists public.ai_decisions;
drop table if exists public.ai_client_events;
drop table if exists public.ai_client_memory;
drop table if exists public.ai_model_routes;
drop table if exists public.ai_model_prices;
drop table if exists public.ai_prompts;
drop table if exists public.ai_rules;
drop table if exists public.ai_knowledge_chunks;
drop table if exists public.ai_knowledge_docs;

drop function if exists public.ai_is_pro_of(uuid);
drop function if exists public.ai_can_see_client(uuid);
drop function if exists public.ai_my_scope();
