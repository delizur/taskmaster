-- Taskmaster schema: categories, tasks and their completion history.
-- Every row belongs to a user, and row level security limits each user to their own rows.
-- Run this once in the Supabase dashboard (SQL Editor) or with `supabase db push`.

-- Categories -----------------------------------------------------------------

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  -- lets tasks reference (id, user_id) so a task can only point at its owner's category
  unique (id, user_id)
);

-- No two categories of the same user may share a name, ignoring case.
create unique index categories_user_name_key on public.categories (user_id, lower(name));
create index categories_user_position_idx on public.categories (user_id, position);

-- Tasks ----------------------------------------------------------------------

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  notes text,
  interval_every integer not null check (interval_every > 0),
  interval_unit text not null check (interval_unit in ('day', 'week', 'month')),
  -- the current cycle runs from cycle_start to due_date; urgency is the share of it left
  cycle_start date not null,
  due_date date not null check (due_date > cycle_start),
  -- checklist items: [{ "id": "...", "title": "...", "done": false }]
  subtasks jsonb not null default '[]'::jsonb check (jsonb_typeof(subtasks) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- deleting a category deletes its tasks
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade
);

create index tasks_user_due_idx on public.tasks (user_id, due_date);
create index tasks_category_idx on public.tasks (category_id);

create function public.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- Completions (history) ------------------------------------------------------

create table public.completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  completed_on date not null,
  created_at timestamptz not null default now()
);

create index completions_task_idx on public.completions (task_id, completed_on);

-- Access ---------------------------------------------------------------------

grant select, insert, update, delete
  on public.categories, public.tasks, public.completions
  to authenticated;

alter table public.categories enable row level security;
alter table public.tasks enable row level security;
alter table public.completions enable row level security;

create policy "Users manage their own categories" on public.categories
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage their own tasks" on public.tasks
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage their own completions" on public.completions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Live sync between devices ----------------------------------------------------

alter publication supabase_realtime add table public.categories, public.tasks, public.completions;

-- Default categories -------------------------------------------------------------

create function public.seed_default_categories() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.categories (user_id, name, position)
  values (new.id, 'Groceries', 0), (new.id, 'Laundry', 1), (new.id, 'Cleaning', 2);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.seed_default_categories();

-- Users created before this migration ran get the defaults too.
insert into public.categories (user_id, name, position)
select u.id, d.name, d.position
from auth.users u
cross join (values ('Groceries', 0), ('Laundry', 1), ('Cleaning', 2)) as d (name, position)
where not exists (select 1 from public.categories c where c.user_id = u.id);
