begin;

-- Keyset pagination for the topic list. With offset pagination, page N read and threw away N*20
-- topics, looking up each one's author and category first: on 20,000 topics, page 200 read 4,021
-- rows and took ~580 ms, and those deep pages used most of the database's time under load.
-- Continuing from the last topic shown lets the indexes start at the right row, so every page costs
-- the same. Pass the created_at and id of the last topic on the current page, or neither for page 1.
--
-- security invoker: the caller's row level security still hides hidden topics, and the
-- "not hidden" policy lets the planner use the partial indexes. Returns one extra row
-- (PAGE_SIZE + 1 = 21) so the client knows whether there is a next page.
create function public.community_topics_page(
  category_filter text default null,
  after_created_at timestamptz default null,
  after_id uuid default null
) returns setof public.community_topics
language plpgsql stable security invoker set search_path = '' as $$
declare
  cursor_at constant timestamptz := coalesce(after_created_at, 'infinity');
  cursor_id constant uuid := coalesce(after_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff');
begin
  if (after_created_at is null) <> (after_id is null) then
    raise invalid_parameter_value using message = 'Give both cursor values or neither.';
  end if;
  -- Two static queries rather than "category_filter is null or ...", so each one gets a plan that
  -- uses its own index: community_topics_recent or community_topics_category_recent.
  if category_filter is null then
    return query
      select topic.* from public.community_topics topic
      where (topic.created_at, topic.id) < (cursor_at, cursor_id)
      order by topic.created_at desc, topic.id desc
      limit 21;
  else
    return query
      select topic.* from public.community_topics topic
      where topic.category = category_filter and (topic.created_at, topic.id) < (cursor_at, cursor_id)
      order by topic.created_at desc, topic.id desc
      limit 21;
  end if;
end;
$$;
revoke all on function public.community_topics_page(text, timestamptz, uuid) from public, anon, authenticated;
grant execute on function public.community_topics_page(text, timestamptz, uuid) to anon, authenticated;

commit;
