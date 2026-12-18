-- Stage 6b: changes made offline.
--
-- The app can now be used without a connection: changes are made on the device and sent
-- when it's back online. Something made offline (a completion, a list item) is given its id
-- on the device, so later changes can refer to it (e.g. undoing that completion) before it
-- reaches the database. These two functions now accept that id. Tasks and categories are
-- inserted directly, with their id, so they need no change here.
--
-- The old versions are replaced rather than overloaded, so calls by name stay unambiguous.

drop function public.complete_task(uuid, date, date, date, jsonb, boolean);

create function public.complete_task(
  p_task_id uuid,
  p_completed_on date,
  p_cycle_start date,
  p_due_date date,
  p_subtasks jsonb,
  p_finished boolean,
  p_completion_id uuid default null
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_task public.tasks%rowtype;
  v_completion_id uuid;
begin
  select * into v_task from public.tasks where id = p_task_id for update;
  if not found then
    raise exception 'That task no longer exists.' using errcode = 'P0001';
  end if;
  if v_task.finished then
    raise exception 'That task is already done.' using errcode = 'P0001';
  end if;

  insert into public.completions (id, task_id, completed_on, due_on, previous_cycle_start, previous_subtasks)
  values (coalesce(p_completion_id, gen_random_uuid()), p_task_id, p_completed_on, v_task.due_date,
          v_task.cycle_start, v_task.subtasks)
  returning id into v_completion_id;

  update public.tasks
     set cycle_start = p_cycle_start,
         due_date = p_due_date,
         subtasks = p_subtasks,
         finished = p_finished
   where id = p_task_id;

  return v_completion_id;
end;
$$;

revoke execute on function public.complete_task(uuid, date, date, date, jsonb, boolean, uuid) from public, anon;
grant execute on function public.complete_task(uuid, date, date, date, jsonb, boolean, uuid) to authenticated;

drop function public.add_list_item(uuid, text);

-- Puts an item on a list: an item already known by that name (ignoring case) is put back on
-- the list, otherwise a new one is added (with p_item_id, if given). Returns the item's id.
create function public.add_list_item(p_category_id uuid, p_name text, p_item_id uuid default null) returns uuid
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

  insert into public.list_items (id, category_id, name)
  values (coalesce(p_item_id, gen_random_uuid()), p_category_id, v_name)
  on conflict (category_id, lower(btrim(name))) do update
    set needed = true,
        added_at = case when public.list_items.needed then public.list_items.added_at else now() end,
        snoozed_until = null
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function public.add_list_item(uuid, text, uuid) from public, anon;
grant execute on function public.add_list_item(uuid, text, uuid) to authenticated;
