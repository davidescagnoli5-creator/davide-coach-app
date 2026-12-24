-- DELTA r294 sopra plan-schedules.sql GIÀ ESEGUITO (Davide). NON eseguito da questo task.
-- Serve per: race invio-manuale/cron, cast JSON fragile, retry infinito, preavviso dopo modifica,
-- transizioni stato vietate al coach, cron garantito attivo, lettura whitelist cliente (roadmap).
-- Idempotente, nessuna cancellazione dati.
-- Pre-check messaggio unico (deve dare 0 righe; se >0 NON creare indice, segnalare):
-- select pro_id,client_id,file_type,substring(file_name from '"scheduleId"[[:space:]]*:[[:space:]]*"([^"]+)"') sid,count(*)
-- from public.messages where file_type like 'plan/%' group by 1,2,3,4 having count(*)>1;
create unique index if not exists messages_plan_schedule_uq on public.messages
  (pro_id,client_id,file_type,(substring(file_name from '"scheduleId"[[:space:]]*:[[:space:]]*"([^"]+)"')))
  where file_type like 'plan/%' and file_name like '%scheduleId%';

create or replace function public.plan_schedules_guard() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is not null then  -- coach via app; cron/definer ha auth.uid() null
    if tg_op='INSERT' and new.status<>'scheduled' then raise exception 'stato iniziale deve essere scheduled'; end if;
    if tg_op='UPDATE' and (old.status in ('sent','cancelled','sending') or new.status in ('sent','sending'))
      then raise exception 'invio già partito o chiuso: non modificabile'; end if;
  end if;
  return new;
end $$;
drop trigger if exists plan_schedules_guard on public.plan_schedules;
create trigger plan_schedules_guard before insert or update on public.plan_schedules
  for each row execute function public.plan_schedules_guard();

create or replace function public.plan_schedules_tick() returns int
language plpgsql security definer set search_path=public as $$
declare s public.plan_schedules%rowtype; d public.plan_drafts%rowtype; n int:=0; c int; mid bigint; names jsonb;
begin
  -- preavviso coach, una sola volta
  for s in select * from public.plan_schedules
    where status='scheduled' and reminded_at is null and remind_at is not null and remind_at<=now() and send_at>now()
    order by remind_at limit 100 for update skip locked loop
    insert into public.notifications(user_id,category,type,title,body,url,ref)
    values(s.pro_id,'promemoria','plan_schedule_reminder','Invio piano programmato',
      coalesce(nullif(s.title,''),'Piano')||' parte il '||to_char(s.send_at at time zone 'Europe/Rome','DD/MM/YYYY HH24:MI')||'. Puoi modificarlo o annullarlo.',
      '/#piani','plan-schedule-remind:'||s.id||':'||extract(epoch from s.remind_at)::bigint)
    on conflict(user_id,ref) where ref is not null do nothing;
    update public.plan_schedules set reminded_at=now(),updated_at=now() where id=s.id;
  end loop;

  for s in select * from public.plan_schedules
    where ((status='scheduled' and send_at<=now() and coalesce(next_try_at,send_at)<=now()) or (status='failed' and next_try_at is not null and next_try_at<=now()) or (status='sending' and updated_at<now()-interval '10 minutes'))
    order by send_at limit 50 for update skip locked loop
    update public.plan_schedules set status='sending',attempts=attempts+1,updated_at=now() where id=s.id returning * into s;
    begin
      if not exists(select 1 from public.profiles where id=s.client_id and pro_id=s.pro_id) then
        raise exception 'cliente non più collegato al coach';
      end if;
      if s.kind='wk' then
        select count(*) into c from public.workouts where id=any(s.workout_ids) and pro_id=s.pro_id and client_id=s.client_id;
        if c<>cardinality(s.workout_ids) then raise exception 'schede programmate non trovate: %/%',c,cardinality(s.workout_ids); end if;
        if exists(select 1 from public.workouts where id=any(s.workout_ids) and archived=false) then
          update public.plan_schedules set status='cancelled',last_error='già inviato manualmente',updated_at=now() where id=s.id; continue; end if;
        if s.archive_prev then
          update public.workouts set archived=true,
            cycle=coalesce(cycle,'{}'::jsonb)||jsonb_build_object('st','arch','archAt',now())
          where pro_id=s.pro_id and client_id=s.client_id and archived=false and not(id=any(s.workout_ids));
        end if;
        update public.workouts set archived=false,
          cycle=coalesce(cycle,'{}'::jsonb)||jsonb_build_object('st','ok','stAt',now(),'sentAt',now(),'scheduleId',s.id),
          updated_at=now()
        where id=any(s.workout_ids);
        get diagnostics c=row_count;
        if c<>cardinality(s.workout_ids) then raise exception 'attivazione schede incompleta: %/%',c,cardinality(s.workout_ids); end if;
        names=jsonb_build_object('wk',coalesce(nullif(s.title,''),'Programma di allenamento'),'ids',to_jsonb(s.workout_ids),'scheduleId',s.id);
      else
        select * into d from public.plan_drafts where id=s.draft_id and pro_id=s.pro_id and client_id=s.client_id and kind=s.kind for update;
        if not found then raise exception 'bozza programmata non trovata'; end if;
        if d.sent_at is not null then
          update public.plan_schedules set status='cancelled',last_error='bozza già inviata manualmente',updated_at=now() where id=s.id; continue; end if;
        if s.kind='meal' then
          insert into public.meal_plans(client_id,pro_id,plan,updated_at) values(s.client_id,s.pro_id,d.plan,now())
          on conflict(client_id) do update set pro_id=excluded.pro_id,plan=excluded.plan,updated_at=now();
        else
          insert into public.supp_plans(client_id,pro_id,plan,updated_at) values(s.client_id,s.pro_id,d.plan,now())
          on conflict(client_id) do update set pro_id=excluded.pro_id,plan=excluded.plan,updated_at=now();
        end if;
        update public.plan_drafts set status='ok',sent_at=now(),updated_at=now() where id=d.id;
        names=jsonb_build_object(s.kind,coalesce(nullif(s.title,''),d.name,'Piano'),'scheduleId',s.id);
      end if;
      select id into mid from public.messages
        where pro_id=s.pro_id and client_id=s.client_id and file_type='plan/'||s.kind
          and substring(file_name from '"scheduleId"[[:space:]]*:[[:space:]]*"([^"]+)"')=s.id::text limit 1;
      if mid is null then
        insert into public.messages(client_id,pro_id,sender,body,file_type,file_name)
        values(s.client_id,s.pro_id,s.pro_id,s.message,'plan/'||s.kind,names::text) returning id into mid;
      end if;
      update public.plan_schedules set status='sent',sent_at=now(),sent_message_id=mid,last_error=null,next_try_at=null,updated_at=now() where id=s.id;
      insert into public.notifications(user_id,category,type,title,body,url,ref)
      values(s.pro_id,'piani','plan_schedule_sent','Piano inviato',coalesce(nullif(s.title,''),'Piano')||' inviato come programmato.','/#piani','plan-schedule-sent:'||s.id)
      on conflict(user_id,ref) where ref is not null do nothing;
      n:=n+1;
    exception when others then
      update public.plan_schedules set status='failed',last_error=left(sqlerrm,500),
        next_try_at=case when attempts>=10 then null else now()+make_interval(mins=>least(60,greatest(1,attempts*5))) end,updated_at=now() where id=s.id;
      insert into public.notifications(user_id,category,type,title,body,url,ref)
      values(s.pro_id,'piani','plan_schedule_failed','Invio programmato da verificare',
        coalesce(nullif(s.title,''),'Piano')||': '||left(sqlerrm,300),'/#piani','plan-schedule-failed:'||s.id||':'||s.attempts)
      on conflict(user_id,ref) where ref is not null do nothing;
    end;
  end loop;
  return n;
end $$;
revoke execute on function public.plan_schedules_tick() from public,anon,authenticated;
-- cron garantito: ricrea job corretto e attivo (il vecchio script non correggeva job inattivo/errato)
do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname='plan_schedules_tick';
  perform cron.schedule('plan_schedules_tick','* * * * *','select public.plan_schedules_tick()');
end $$;
-- Lettura cliente whitelist (roadmap): la RLS della tabella resta solo-coach, il cliente
-- NON legge plan_schedules. Questa RPC security definer non prende parametri (client_id
-- solo da auth.uid(), impossibile chiedere schedule altrui) e restituisce SOLO
-- kind/send_at/client_id propri: mai draft_id, workout_ids, title, message, note/errori coach.
-- Filtro stati attivi server-side: sent/cancelled non devono apparire "programmato" al cliente.
create or replace function public.my_plan_schedules()
returns table(kind text, send_at timestamptz, client_id uuid)
language sql stable security definer set search_path=public as $$
  select s.kind, s.send_at, s.client_id
  from public.plan_schedules s
  where s.client_id=(select auth.uid())
    and s.status in ('scheduled','sending','failed')
  order by s.send_at;
$$;
revoke execute on function public.my_plan_schedules() from public,anon;
grant execute on function public.my_plan_schedules() to authenticated;
-- VERIFICA whitelist (come cliente autenticato, non SQL editor dove auth.uid() è null -> 0 righe):
-- select * from public.my_plan_schedules();  -- solo kind/send_at/client_id propri
-- VERIFICA (leggere esito): job attivo + ultimi run senza errori
select jobname,schedule,command,active from cron.job where jobname='plan_schedules_tick';
select status,return_message,start_time,end_time from cron.job_run_details
  where jobid=(select jobid from cron.job where jobname='plan_schedules_tick')
  order by start_time desc limit 5;
select status,count(*) from public.plan_schedules group by status;
