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