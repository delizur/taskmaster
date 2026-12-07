-- Lets you change the date a task was completed ("I actually did it yesterday").
-- If it's the task's most recent completion, the task's next due date moves with it:
-- the next cycle is counted from the day it was really done.

create function public.set_completion_date(
  p_completion_id uuid,
  p_completed_on date,
  p_cycle_start date,
  p_due_date date
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_completion public.completions%rowtype;
  v_previous date;
  v_next date;
begin
  select * into v_completion from public.completions where id = p_completion_id for update;
  if not found then
    raise exception 'That completion no longer exists.' using errcode = 'P0001';
  end if;

  -- a day of leeway, since the server's date can be ahead of or behind the user's
  if p_completed_on > current_date + 1 then
    raise exception 'The date can''t be in the future.' using errcode = 'P0001';
  end if;

  -- Keep the task's history in order: not before the previous completion, not after the next.
  select max(completed_on) into v_previous
    from public.completions
   where task_id = v_completion.task_id and created_at < v_completion.created_at;
  select min(completed_on) into v_next
    from public.completions
   where task_id = v_completion.task_id and created_at > v_completion.created_at;

  if v_previous is not null and p_completed_on < v_previous then
    raise exception 'It can''t be before the previous time this task was done (%).',
      to_char(v_previous, 'Mon FMDD, YYYY') using errcode = 'P0001';
  end if;
  if v_next is not null and p_completed_on > v_next then
    raise exception 'It can''t be after the next time this task was done (%).',
      to_char(v_next, 'Mon FMDD, YYYY') using errcode = 'P0001';
  end if;

  update public.completions set completed_on = p_completed_on where id = p_completion_id;

  -- The most recent completion sets the task's current cycle.
  if v_next is null then
    update public.tasks
       set cycle_start = p_cycle_start,
           due_date = p_due_date
     where id = v_completion.task_id;
  end if;
end;
$$;

revoke execute on function public.set_completion_date(uuid, date, date, date) from public, anon;
grant execute on function public.set_completion_date(uuid, date, date, date) to authenticated;
