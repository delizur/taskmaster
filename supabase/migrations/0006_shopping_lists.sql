-- Stage 4b: shopping lists.
--
-- A tab (category) is now either a chores tab, holding tasks, or a list tab, holding a running
-- shopping list. A list is never "done" as a whole: each item is put on the list when it's
-- needed and ticked off when it's bought. Items are kept after they're bought, so they can be
-- added again quickly and suggested when it's probably time to buy them again.
--
-- This migration doesn't change any existing data: every existing tab stays a chores tab.
-- (Only new accounts get Groceries as a list. Converting an existing tab is a separate script,
-- supabase/scripts/convert_tab_to_list.sql.)

alter table public.categories
  add column kind text not null default 'chores' check (kind in ('chores', 'list'));

comment on column public.categories.kind is
  '''chores'': holds tasks. ''list'': holds a shopping list (list_items).';

-- List items ----------------------------------------------------------------------

create table public.list_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  -- e.g. "2L" or "the oat one"
  note text check (note is null or char_length(note) <= 200),
  -- on the list now
  needed boolean not null default true,
  -- when it was last put on the list; the list shows the newest first
  added_at timestamptz not null default now(),
  -- when it was last ticked off as bought, and the day it was bought
  bought_at timestamptz,
  last_bought_on date,
  -- "usually needed again after": set by the user, or worked out from past purchases
  usual_gap_days integer check (usual_gap_days between 1 and 365),
  learned_gap_days integer check (learned_gap_days >= 1),
  -- "Not yet": not suggested again before this day
  snoozed_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- deleting a list deletes its items
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade
);

-- One item per name in a list, ignoring case, so adding "milk" again reuses "Milk".
create unique index list_items_category_name_idx on public.list_items (category_id, lower(btrim(name)));

create trigger list_items_set_updated_at
  before update on public.list_items
  for each row execute function public.set_updated_at();

-- Purchases: when each item was bought. Used to undo a purchase and to learn how often an item
-- is bought. They're never shown on the calendar.
create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id uuid not null references public.list_items (id) on delete cascade,
  bought_on date not null,
  -- the item as it was before this purchase, restored by undo_purchase
  previous_bought_at timestamptz,
  previous_last_bought_on date,
  previous_snoozed_until date,
  created_at timestamptz not null default now()
);

create index purchases_item_idx on public.purchases (item_id, created_at);

-- Access ---------------------------------------------------------------------------

grant select, insert, update, delete on public.list_items, public.purchases to authenticated;

alter table public.list_items enable row level security;
alter table public.purchases enable row level security;

create policy "Users manage their own list items" on public.list_items
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage their own purchases" on public.purchases
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

alter publication supabase_realtime add table public.list_items, public.purchases;

-- Functions --------------------------------------------------------------------------

-- Puts an item on a list: an item already known by that name (ignoring case) is put back on
-- the list, otherwise a new one is added. Returns the item's id.
create function public.add_list_item(p_category_id uuid, p_name text) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_name text := btrim(p_name);
  v_id uuid;
begin
  if not exists (select 1 from public.categories where id = p_category_id and kind = 'list') then
    raise exception 'That list no longer exists.' using errcode = 'P0001';
  end if;

  insert into public.list_items (category_id, name)
  values (p_category_id, v_name)
  on conflict (category_id, lower(btrim(name))) do update
    set needed = true,
        added_at = case when public.list_items.needed then public.list_items.added_at else now() end,
        snoozed_until = null
  returning id into v_id;

  return v_id;
end;
$$;

-- How often an item is usually bought: the median gap between its last few purchases, once
-- there are at least two gaps (three purchases on different days). Null until then.
create function public.learned_gap_days(p_item_id uuid) returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  with recent as (
    select distinct bought_on from public.purchases
     where item_id = p_item_id
     order by bought_on desc
     limit 6
  ),
  gaps as (
    select bought_on - lag(bought_on) over (order by bought_on) as gap from recent
  )
  select case when count(gap) >= 2
              then greatest(1, round(percentile_cont(0.5) within group (order by gap))::integer)
         end
    from gaps
   where gap is not null;
$$;

-- Ticks an item off as bought on p_bought_on: it leaves the list and the purchase is recorded.
create function public.buy_list_item(p_item_id uuid, p_bought_on date) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_item public.list_items%rowtype;
begin
  select * into v_item from public.list_items where id = p_item_id for update;
  if not found then
    raise exception 'That item no longer exists.' using errcode = 'P0001';
  end if;

  insert into public.purchases (item_id, bought_on, previous_bought_at, previous_last_bought_on, previous_snoozed_until)
  values (p_item_id, p_bought_on, v_item.bought_at, v_item.last_bought_on, v_item.snoozed_until);

  update public.list_items
     set needed = false,
         bought_at = now(),
         last_bought_on = greatest(p_bought_on, coalesce(v_item.last_bought_on, p_bought_on)),
         snoozed_until = null,
         learned_gap_days = public.learned_gap_days(p_item_id)
   where id = p_item_id;
end;
$$;

-- Undoes an item's most recent purchase: it goes back on the list as it was.
create function public.undo_purchase(p_item_id uuid) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_purchase public.purchases%rowtype;
begin
  perform 1 from public.list_items where id = p_item_id for update;
  select * into v_purchase from public.purchases
   where item_id = p_item_id
   order by created_at desc
   limit 1;
  if not found then
    raise exception 'There''s no purchase of that item to undo.' using errcode = 'P0001';
  end if;

  delete from public.purchases where id = v_purchase.id;

  update public.list_items
     set needed = true,
         bought_at = v_purchase.previous_bought_at,
         last_bought_on = v_purchase.previous_last_bought_on,
         snoozed_until = v_purchase.previous_snoozed_until,
         learned_gap_days = public.learned_gap_days(p_item_id)
   where id = p_item_id;
end;
$$;

revoke execute on function public.add_list_item(uuid, text) from public, anon;
revoke execute on function public.learned_gap_days(uuid) from public, anon;
revoke execute on function public.buy_list_item(uuid, date) from public, anon;
revoke execute on function public.undo_purchase(uuid) from public, anon;
grant execute on function public.add_list_item(uuid, text) to authenticated;
grant execute on function public.learned_gap_days(uuid) to authenticated;
grant execute on function public.buy_list_item(uuid, date) to authenticated;
grant execute on function public.undo_purchase(uuid) to authenticated;

-- New accounts start with Groceries as a list.
create or replace function public.seed_default_categories() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.categories (user_id, name, position, kind)
  values (new.id, 'Groceries', 0, 'list'), (new.id, 'Laundry', 1, 'chores'), (new.id, 'Cleaning', 2, 'chores');
  return new;
end;
$$;
