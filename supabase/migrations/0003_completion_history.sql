-- Completed tasks stay visible (crossed off) for the rest of the day and can be un-checked
-- from any device. For that, each completion now remembers the schedule it replaced, so
-- undoing it no longer depends on the device that completed it. It also records the due
-- date it satisfied, for showing past occurrences on the calendar.

alter table public.completions
  add column due_on date,
  add column previous_cycle_start date,
  add column previous_subtasks jsonb;

comment on column public.completions.due_on is
  'The due date this completion satisfied (the task''s due date before it was completed).';
comment on column public.completions.previous_cycle_start is
  'The task''s cycle start before completion; restored by undo_completion.';
comment on column public.completions.previous_subtasks is
  'The task''s subtasks before completion; restored by undo_completion.';

create index completions_user_day_idx on public.completions (user_id, completed_on);

-- Same signature as before; now also saves the schedule being replaced.
create or replace function public.complete_task(
  p_task_id uuid,
  p_completed_on date,
  p_cycle_start date,
  p_due_date date,
  p_subtasks jsonb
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

  insert into public.completions (task_id, completed_on, due_on, previous_cycle_start, previous_subtasks)
  values (p_task_id, p_completed_on, v_task.due_date, v_task.cycle_start, v_task.subtasks)
  returning id into v_completion_id;

  update public.tasks
     set cycle_start = p_cycle_start,
         due_date = p_due_date,
         subtasks = p_subtasks
   where id = p_task_id;

  return v_completion_id;
end;
$$;

-- Undo now reads the previous schedule from the completion instead of taking it from the client.
drop function public.undo_completion(uuid, date, date, jsonb);

create function public.undo_completion(p_completion_id uuid) returns void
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

  if v_completion.previous_cycle_start is null or v_completion.due_on is null then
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
         subtasks = coalesce(v_completion.previous_subtasks, '[]'::jsonb)
   where id = v_completion.task_id;

  delete from public.completions where id = p_completion_id;
end;
$$;

revoke execute on function public.undo_completion(uuid) from public, anon;
grant execute on function public.undo_completion(uuid) to authenticated;
