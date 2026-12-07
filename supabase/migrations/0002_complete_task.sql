-- Completing a task (and undoing that) changes two tables: it logs a completion and moves
-- the task on to its next cycle. These functions do both in one transaction, so a dropped
-- connection can't leave one done without the other.
-- They run as the caller (security invoker), so row level security still applies.

create function public.complete_task(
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
  v_completion_id uuid;
begin
  update public.tasks
     set cycle_start = p_cycle_start,
         due_date = p_due_date,
         subtasks = p_subtasks
   where id = p_task_id;
  if not found then
    raise exception 'Task % not found', p_task_id using errcode = 'P0002';
  end if;

  insert into public.completions (task_id, completed_on)
  values (p_task_id, p_completed_on) 
  returning id into v_completion_id;

  return v_completion_id;
end;
$$;

create function public.undo_completion(
  p_completion_id uuid,
  p_cycle_start date,
  p_due_date date,
  p_subtasks jsonb
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_task_id uuid;
begin
  delete from public.completions
   where id = p_completion_id
  returning task_id into v_task_id;
  if v_task_id is null then
    raise exception 'Completion % not found', p_completion_id using errcode = 'P0002';
  end if;

  update public.tasks
     set cycle_start = p_cycle_start,
         due_date = p_due_date,
         subtasks = p_subtasks
   where id = v_task_id;
end;
$$;

revoke execute on function public.complete_task(uuid, date, date, date, jsonb) from public, anon;
revoke execute on function public.undo_completion(uuid, date, date, jsonb) from public, anon;
grant execute on function public.complete_task(uuid, date, date, date, jsonb) to authenticated;
grant execute on function public.undo_completion(uuid, date, date, jsonb) to authenticated;
