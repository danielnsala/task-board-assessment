-- Fresh projects only. Existing projects: run migrations/002_board_extras.sql once instead.

begin;

-- Each task belongs to one authenticated guest.
create table public.tasks (
    id uuid primary key default gen_random_uuid(),

    user_id uuid not null
        default auth.uid()
        references auth.users(id) on delete cascade,

    title text not null
        constraint tasks_title_length
        check (
            char_length(btrim(title)) between 1 and 200
        ),

    description text not null default ''
        constraint tasks_description_length
        check (char_length(description) <= 5000),

    status text not null default 'todo'
        constraint tasks_status_valid
        check (
            status in (
                'todo',
                'in_progress',
                'in_review',
                'done'
            )
        ),

    priority text not null default 'normal'
        constraint tasks_priority_valid
        check (priority in ('low', 'normal', 'high')),

    due_date date,

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- Supports loading a guest's tasks in creation order.
create index tasks_user_created_idx
    on public.tasks (user_id, created_at desc, id);

-- Maintain timestamps and prevent identity changes.
create function public.prepare_task_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.title := btrim(new.title);

    if TG_OP = 'UPDATE' then
        new.id := old.id;
        new.user_id := old.user_id;
        new.created_at := old.created_at;
    else
        new.created_at := now();
    end if;

    new.updated_at := now();

    return new;
end;
$$;

create trigger tasks_prepare_write
before insert or update on public.tasks
for each row
execute function public.prepare_task_write();

-- Require ownership checks for API access.
alter table public.tasks enable row level security;

create policy tasks_select_own
on public.tasks
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy tasks_insert_own
on public.tasks
for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy tasks_update_own
on public.tasks
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy tasks_delete_own
on public.tasks
for delete
to authenticated
using ((select auth.uid()) = user_id);

-- Unauthenticated visitors cannot access tasks.
revoke all on table public.tasks from anon, authenticated;

grant select, insert, update, delete
on table public.tasks
to authenticated;

-- The function is invoked by its trigger, not directly by clients.
revoke execute on function public.prepare_task_write()
from public, anon, authenticated;

commit;

-- Apply once AFTER schema.sql. Additive: existing tasks are preserved.
begin;

create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  color text not null default '#27644c' check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  unique (user_id, id)
);
create unique index team_members_owner_name on public.team_members(user_id, lower(btrim(name)));
create table public.labels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 30),
  color text not null default '#526ba3' check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  unique (user_id, id)
);
create unique index labels_owner_name on public.labels(user_id, lower(btrim(name)));

alter table public.tasks add constraint tasks_owner_id_unique unique (user_id, id);
alter table public.tasks add column assignee_id uuid;
alter table public.tasks add constraint tasks_assignee_same_owner
  foreign key (user_id, assignee_id) references public.team_members(user_id, id)
  on delete set null (assignee_id);

create table public.task_labels (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  task_id uuid not null,
  label_id uuid not null,
  primary key (task_id, label_id),
  foreign key (user_id, task_id) references public.tasks(user_id, id) on delete cascade,
  foreign key (user_id, label_id) references public.labels(user_id, id) on delete cascade
);
create index task_labels_owner on public.task_labels(user_id);
create index task_labels_label on public.task_labels(user_id, label_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  task_id uuid not null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  foreign key (user_id, task_id) references public.tasks(user_id, id) on delete cascade
);
create index comments_task_time on public.comments(user_id, task_id, created_at, id);

create table public.task_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid not null,
  message text not null,
  created_at timestamptz not null default now(),
  foreign key (user_id, task_id) references public.tasks(user_id, id) on delete cascade
);
create index task_activity_task_time on public.task_activity(user_id, task_id, created_at, id);

-- Guest owners alone can access each table. Activity is read-only to clients.
do $$
declare t text;
begin
  foreach t in array array['team_members','labels','task_labels','comments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy owner_select on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy owner_insert on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy owner_delete on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, delete on public.%I to authenticated', t);
  end loop;
end;
$$;
-- Names/colors can be edited, but identity and ownership cannot be changed.
grant update (name, color) on public.team_members, public.labels to authenticated;
create policy owner_update on public.team_members for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy owner_update on public.labels for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
alter table public.task_activity enable row level security;
create policy owner_select on public.task_activity for select to authenticated
  using ((select auth.uid()) = user_id);
revoke all on public.task_activity from anon, authenticated;
grant select on public.task_activity to authenticated;

-- Server timestamps for guest-entered comments.
create function public.prepare_comment() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.body := btrim(new.body);
  new.created_at := now();
  return new;
end;
$$;
create trigger comments_prepare before insert on public.comments
for each row execute function public.prepare_comment();
revoke execute on function public.prepare_comment() from public, anon, authenticated;

-- Trigger-only definer: history is generated by successful database writes,
-- never supplied by browser code. Fully qualified names and fixed search path.
create function public.record_task_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare message_text text; member_name text;
begin
  if TG_OP = 'INSERT' then
    insert into public.task_activity(user_id, task_id, message)
    values (new.user_id, new.id, 'Created task');
    if new.assignee_id is not null then
      select name into member_name from public.team_members where id=new.assignee_id and user_id=new.user_id;
      insert into public.task_activity(user_id,task_id,message)
      values(new.user_id,new.id,'Assigned to ' || coalesce(member_name,'team member'));
    end if;
  else
    if new.status is distinct from old.status then
      insert into public.task_activity(user_id,task_id,message)
      values(new.user_id,new.id,'Moved from ' || replace(old.status,'_',' ') || ' to ' || replace(new.status,'_',' '));
    end if;
    if new.assignee_id is distinct from old.assignee_id then
      select m.name into member_name from public.team_members m where m.id = new.assignee_id and m.user_id = new.user_id;
      message_text := case when new.assignee_id is null then 'Removed assignee' else 'Assigned to ' || coalesce(member_name,'team member') end;
      insert into public.task_activity(user_id,task_id,message) values(new.user_id,new.id,message_text);
    end if;
    if (new.title,new.description,new.priority,new.due_date) is distinct from (old.title,old.description,old.priority,old.due_date) then
      insert into public.task_activity(user_id,task_id,message) values(new.user_id,new.id,'Updated task details');
    end if;
  end if;
  return new;
end;
$$;
create trigger task_activity_after_write after insert or update on public.tasks
for each row execute function public.record_task_activity();
revoke execute on function public.record_task_activity() from public, anon, authenticated;

create function public.record_label_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner_id uuid; target_id uuid; tag_id uuid; label_name text;
begin
  if TG_OP = 'DELETE' then
    owner_id := old.user_id; target_id := old.task_id; tag_id := old.label_id;
  else
    owner_id := new.user_id; target_id := new.task_id; tag_id := new.label_id;
  end if;
  -- Cascading task deletion should not leave history or prevent the deletion.
  if exists(select 1 from public.tasks where id=target_id and user_id=owner_id) then
    select name into label_name from public.labels where id=tag_id and user_id=owner_id;
    insert into public.task_activity(user_id,task_id,message)
    values(owner_id,target_id, case when TG_OP='DELETE' then 'Removed label' else 'Added label' end || coalesce(': ' || label_name,''));
  end if;
  return null;
end;
$$;
create trigger label_activity_after_write after insert or delete on public.task_labels
for each row execute function public.record_label_activity();
revoke execute on function public.record_label_activity() from public, anon, authenticated;

-- Save task fields and label changes in ONE transaction, under caller RLS.
create function public.save_task(p_id uuid, p_task jsonb, p_label_ids uuid[] default '{}')
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare saved public.tasks; result jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if p_label_ids is null or cardinality(p_label_ids) > 20 then
    raise exception 'Choose at most 20 labels';
  end if;
  if exists(select 1 from unnest(p_label_ids) wanted(id)
    where not exists(select 1 from public.labels l where l.id=wanted.id and l.user_id=auth.uid())) then
    raise exception 'Label unavailable' using errcode='42501';
  end if;
  if p_id is null then
    insert into public.tasks(title,description,status,priority,due_date,assignee_id)
    values(p_task->>'title',coalesce(p_task->>'description',''),p_task->>'status',p_task->>'priority',
      nullif(p_task->>'due_date','')::date,nullif(p_task->>'assignee_id','')::uuid)
    returning * into saved;
  else
    update public.tasks set title=p_task->>'title',description=coalesce(p_task->>'description',''),
      status=p_task->>'status',priority=p_task->>'priority',due_date=nullif(p_task->>'due_date','')::date,
      assignee_id=nullif(p_task->>'assignee_id','')::uuid
    where id=p_id returning * into saved;
    if not found then raise exception 'Task unavailable' using errcode='42501'; end if;
  end if;
  delete from public.task_labels where task_id=saved.id and not(label_id=any(p_label_ids));
  insert into public.task_labels(task_id,label_id)
    select saved.id, id from (select distinct unnest(p_label_ids) as id) desired
    where not exists(select 1 from public.task_labels x where x.task_id=saved.id and x.label_id=desired.id);
  select to_jsonb(saved) || jsonb_build_object('label_ids',coalesce(jsonb_agg(label_id order by label_id),'[]'::jsonb))
    into result from public.task_labels where task_id=saved.id;
  return result;
end;
$$;
revoke execute on function public.save_task(uuid,jsonb,uuid[]) from public, anon;
grant execute on function public.save_task(uuid,jsonb,uuid[]) to authenticated;

-- Refresh the REST schema cache after the transaction commits.
notify pgrst, 'reload schema';
commit;
