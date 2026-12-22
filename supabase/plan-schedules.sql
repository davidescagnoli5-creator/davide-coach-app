-- Invio programmato dei piani preparati in anticipo (Davide 22/12).
-- Bozze invisibili fino a send_at; claim atomico, retry, messaggio unico, preavviso coach.
create extension if not exists pg_cron;
create table if not exists public.plan_schedules (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('wk','meal','supp')),
  draft_id bigint references public.plan_drafts(id) on delete cascade,
  workout_ids bigint[] not null default '{}',
  title text not null default '',
  message text not null check (char_length(message) between 1 and 4000),
  send_at timestamptz not null,
  remind_at timestamptz,
  archive_prev boolean not null default true,
  status text not null default 'scheduled' check (status in ('scheduled','sending','sent','cancelled','failed')),
  attempts int not null default 0,
  next_try_at timestamptz,
  reminded_at timestamptz,
  sent_at timestamptz,
  sent_message_id bigint references public.messages(id) on delete set null,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind='wk' and draft_id is null and cardinality(workout_ids)>0) or (kind in ('meal','supp') and draft_id is not null and cardinality(workout_ids)=0))
);
create unique index if not exists plan_schedules_draft_active_uq on public.plan_schedules(draft_id)
  where draft_id is not null and status in ('scheduled','sending','failed');
create unique index if not exists plan_schedules_workout_active_uq on public.plan_schedules(pro_id,client_id,workout_ids)
  where kind='wk' and status in ('scheduled','sending','failed');
create index if not exists plan_schedules_due_idx on public.plan_schedules(status,send_at,next_try_at);
alter table public.plan_schedules enable row level security;
drop policy if exists "invii programmati: solo coach" on public.plan_schedules;
create policy "invii programmati: solo coach" on public.plan_schedules for all to authenticated
  using (pro_id=(select auth.uid()))
  with check (pro_id=(select auth.uid()) and public.is_my_client(client_id));
grant select,insert,update,delete on public.plan_schedules to authenticated;
do $$ begin
  alter publication supabase_realtime add table public.plan_schedules;
exception when duplicate_object then null; end $$;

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
      '/#piani','plan-schedule-remind:'||s.id)
    on conflict(user_id,ref) where ref is not null do nothing;
    update public.plan_schedules set reminded_at=now(),updated_at=now() where id=s.id;
  end loop;

  for s in select * from public.plan_schedules
    where ((status in ('scheduled','failed') and send_at<=now() and coalesce(next_try_at,send_at)<=now()) or (status='sending' and updated_at<now()-interval '10 minutes'))
    order by send_at limit 50 for update skip locked loop
    update public.plan_schedules set status='sending',attempts=attempts+1,updated_at=now() where id=s.id returning * into s;
    begin
      if not exists(select 1 from public.profiles where id=s.client_id and pro_id=s.pro_id) then
        raise exception 'cliente non più collegato al coach';
      end if;
      if s.kind='wk' then
        select count(*) into c from public.workouts where id=any(s.workout_ids) and pro_id=s.pro_id and client_id=s.client_id;
        if c<>cardinality(s.workout_ids) then raise exception 'schede programmate non trovate: %/%',c,cardinality(s.workout_ids); end if;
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
        if d.sent_at is not null then raise exception 'bozza già inviata'; end if;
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
          and file_name is not null and (file_name::jsonb->>'scheduleId')=s.id::text limit 1;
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
        next_try_at=now()+make_interval(mins=>least(60,greatest(1,attempts*5))),updated_at=now() where id=s.id;
      insert into public.notifications(user_id,category,type,title,body,url,ref)
      values(s.pro_id,'piani','plan_schedule_failed','Invio programmato da verificare',
        coalesce(nullif(s.title,''),'Piano')||': '||left(sqlerrm,300),'/#piani','plan-schedule-failed:'||s.id||':'||s.attempts)
      on conflict(user_id,ref) where ref is not null do nothing;
    end;
  end loop;
  return n;
end $$;
revoke execute on function public.plan_schedules_tick() from public,anon,authenticated;
do $$ begin
  if not exists(select 1 from cron.job where jobname='plan_schedules_tick') then
    perform cron.schedule('plan_schedules_tick','* * * * *','select public.plan_schedules_tick()');
  end if;
end $$;
select 'plan_schedules ok' as esito,count(*) as programmati from public.plan_schedules;
