-- Stage 7c: deleting your own account from Settings.
--
-- The app can't delete users itself, so this function does it for the person signed in, and
-- only for them. Everything of theirs (tabs, tasks, completions, list items, purchases) is
-- deleted with them, by the `on delete cascade` on each table's user_id.

create function public.delete_my_account() returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'You’re not signed in.' using errcode = 'P0001';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
