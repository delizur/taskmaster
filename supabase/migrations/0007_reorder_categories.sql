-- Reordering tabs by dragging them.
--
-- The app sends the whole new order of the user's tabs, and this saves it in one go, so the
-- tabs are never left half reordered. A tab not in the list (say, one just added on another
-- device) keeps its place after the others.

create function public.reorder_categories(p_ids uuid[]) returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.categories c
     set position = o.ord - 1
    from unnest(p_ids) with ordinality as o (id, ord)
   where c.id = o.id;

  update public.categories c
     set position = cardinality(p_ids) + r.n - 1
    from (select id, row_number() over (order by position, created_at) as n
            from public.categories
           where not (id = any (p_ids))) r
   where c.id = r.id;
end;
$$;

revoke execute on function public.reorder_categories(uuid[]) from public, anon;
grant execute on function public.reorder_categories(uuid[]) to authenticated;
