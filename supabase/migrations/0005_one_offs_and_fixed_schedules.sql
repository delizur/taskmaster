-- Stage 4a: one-off tasks and fixed schedules.
--
-- One-off: a task that doesn't repeat (no interval). Its due date is optional. Completing it
-- marks it finished; it then leaves the list but keeps its completions, so the calendar
-- still shows it on the day it was done.
--
-- Fixed schedule: a repeating task whose due dates are set from outside (e.g. bins out every
-- Tuesday). They're counted from anchor_date, so doing it late or early doesn't move them.
-- The usual schedule, 'after_done', counts the next due date from the day it was done.

alter table public.tasks
  alter column interval_every drop not null,
  alter column interval_unit drop not null,
  alter column cycle_start drop not null,
  alter column due_date drop not null,
  add column schedule text not null default 'after_done' check (schedule in ('after_done', 'fixed')),
  add column anchor_date date,
  add column finished boolean not null default false,
  -- no interval means a one-off; then both parts are empty
  add constraint tasks_interval_complete check ((interval_every is null) = (interval_unit is null)),
  -- a cycle has both ends or neither
  add constraint tasks_cycle_complete check ((cycle_start is null) = (due_date is null)),
  -- only a one-off can be without a due date
  add constraint tasks_repeating_has_due_date check (interval_every is null or due_date is not null),
  -- a fixed schedule repeats, from a known date
  add constraint tasks_fixed_has_anchor check (
    schedule = 'after_done' or (interval_every is not null and anchor_date is not null)
  );

comment on column public.tasks.schedule is
  '''after_done'': the next due date is counted from the day it was done. ''fixed'': due dates are anchor_date plus whole intervals.';
comment on column public.tasks.anchor_date is
  'For fixed schedules: a due date on the schedule; every other is a whole number of intervals from it.';
comment on column public.tasks.finished is
  'A one-off that has been done. It stays for its history; undoing the completion clears this.';

-- Completing now says whether the task is finished (a one-off). The old version without
-- p_finished is replaced rather than overloaded, so calls by name stay unambiguous.
drop function public.complete_task(uuid, date, date, date, jsonb);

create function public.complete_task(
  p_task_id uuid,
  p_completed_on date,
  p_cycle_start date,
  p_due_date date,
  p_subtasks jsonb,
  p_finished boolean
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

  insert into public.completions (task_id, completed_on, due_on, previous_cycle_start, previous_subtasks)
  values (p_task_id, p_completed_on, v_task.due_date, v_task.cycle_start, v_task.subtasks)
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

revoke execute on function public.complete_task(uuid, date, date, date, jsonb, boolean) from public, anon;
grant execute on function public.complete_task(uuid, date, date, date, jsonb, boolean) to authenticated;

-- Undo also un-finishes a one-off. A one-off without a due date has no previous cycle,
-- so that is no longer a sign of a completion too old to undo; previous_subtasks is.
create or replace function public.undo_completion(p_completion_id uuid) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_completion public.completions%rowtype;
begin
  select * into v_completion from public.completions where id = p_completion_id for update;
  if not found then
    raise exception 'That completion was already undone.' using errcode = 'P0001';
  end if;

  if v_completion.previous_subtasks is null then
    raise exception 'This completion is too old to undo.' using errcode = 'P0001';
  end if;

  -- Undoing an earlier completion would wind the task back past a later one.
  if exists (
    select 1 from public.completions c
     where c.task_id = v_completion.task_id
       and c.created_at > v_completion.created_at
  ) then
    raise exception 'Only the most recent completion of a task can be undone.' using errcode = 'P0001';
  end if;

  update public.tasks
     set cycle_start = v_completion.previous_cycle_start,
         due_date = v_completion.due_on,
         subtasks = v_completion.previous_subtasks,
         finished = false
   where id = v_completion.task_id;

  delete from public.completions where id = p_completion_id;
end;
$$;
