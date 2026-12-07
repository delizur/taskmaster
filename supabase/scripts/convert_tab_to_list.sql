-- Turns an existing chores tab (e.g. Groceries) into a shopping list. Run migration 0006 first.
--
-- Run this in the Supabase SQL Editor in two steps:
--   1. Set your email and the tab's name in PART 1, select PART 1 and click Run. It changes
--      nothing; it shows the items the tab's tasks would become.
--   2. If that looks right, set the same email and name in PART 2, select PART 2 and click Run.
--      It ends by showing what the list now holds.
--
-- What PART 2 does:
--   - Each step of each task becomes an item: still to buy if the step wasn't ticked, otherwise
--     remembered (off the list, ready to add again). Steps skipped this time count as ticked.
--   - A task without steps becomes an item named after the task, still to buy.
--   - Items with the same name (ignoring case) are merged.
--   - The tab becomes a list tab, and its tasks are deleted, with their completion history.

-- PART 1: preview ------------------------------------------------------------------

with target as (
  select c.id
    from public.categories c
    join auth.users u on u.id = c.user_id
   where u.email = 'you@example.com'   -- <- your email
     and c.name = 'Groceries'          -- <- the tab
),
items as (
  select coalesce(btrim(step ->> 'title'), t.name) as name,
         case when step is null then true
              else not coalesce((step ->> 'done')::boolean, false)
                   and not coalesce((step ->> 'skipped')::boolean, false)
         end as needed,
         t.name as from_task
    from public.tasks t
    left join lateral jsonb_array_elements(case when jsonb_array_length(t.subtasks) > 0 then t.subtasks end) step on true
   where t.category_id in (select id from target)
)
select min(name) as item, bool_or(needed) as on_the_list, string_agg(distinct from_task, ', ') as from_tasks
  from items
 where name <> ''
 group by lower(name)
 order by 2 desc, 1;

-- PART 2: convert (run after checking PART 1) ---------------------------------------

begin;

-- the tab to convert (still a chores tab), looked up once
create temp table convert_target on commit drop as
select c.id, c.user_id
  from public.categories c
  join auth.users u on u.id = c.user_id
 where u.email = 'you@example.com'   -- <- your email
   and c.name = 'Groceries'          -- <- the tab
   and c.kind = 'chores';

with items as (
  select tg.id as category_id,
         tg.user_id,
         coalesce(btrim(step ->> 'title'), t.name) as name,
         case when step is null then true
              else not coalesce((step ->> 'done')::boolean, false)
                   and not coalesce((step ->> 'skipped')::boolean, false)
         end as needed
    from public.tasks t
    join convert_target tg on tg.id = t.category_id
    left join lateral jsonb_array_elements(case when jsonb_array_length(t.subtasks) > 0 then t.subtasks end) step on true
),
merged as (
  select category_id, user_id, min(name) as name, bool_or(needed) as needed
    from items
   where name <> ''
   group by category_id, user_id, lower(name)
)
insert into public.list_items (category_id, user_id, name, needed)
select category_id, user_id, left(name, 100), needed from merged;

delete from public.tasks where category_id in (select id from convert_target);

update public.categories set kind = 'list' where id in (select id from convert_target);

-- what the tab now holds
select l.name, l.needed as on_the_list
  from public.list_items l
 where l.category_id in (select id from convert_target)
 order by 2 desc, 1;

commit;
