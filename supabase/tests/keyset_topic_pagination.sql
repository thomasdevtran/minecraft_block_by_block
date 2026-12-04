begin;

-- 45 topics in two categories. Pairs share a created_at so the id tiebreak is exercised,
-- and every seventh topic is hidden.
insert into public.community_topics (id, category, title, body, hidden, created_at)
select ('20000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
       case when n % 2 = 0 then 'help' else 'ideas' end,
       'Keyset topic ' || n, 'Keyset body', n % 7 = 0,
       timestamptz '2026-12-01 00:00:00+00' + (n / 2) * interval '1 second'
from generate_series(100, 144) n;

set local role anon;
do $$
declare
  expected uuid[];
  walked uuid[];
  page_ids uuid[];
  last_at timestamptz;
  last_id uuid;
  pages integer;
  filter text;
begin
  foreach filter in array array[null, 'help'] loop
    select array_agg(id order by created_at desc, id desc) into expected
      from public.community_topics where filter is null or category = filter;
    walked := '{}'; last_at := null; last_id := null; pages := 0;
    loop
      select array_agg(id order by created_at desc, id desc) into page_ids
        from public.community_topics_page(filter, last_at, last_id);
      pages := pages + 1;
      assert coalesce(array_length(page_ids, 1), 0) <= 21, 'A page returned more than 21 rows';
      -- The 21st row only signals that another page exists; the client shows 20.
      walked := walked || coalesce(page_ids[1:20], '{}');
      exit when coalesce(array_length(page_ids, 1), 0) <= 20;
      select created_at, id into last_at, last_id from public.community_topics where id = page_ids[20];
      assert pages < 50, 'Paging did not finish';
    end loop;
    assert walked = expected, format('Keyset pages differ from the full ordered list (filter %s)', coalesce(filter, 'none'));
    assert not exists (select from public.community_topics_page(filter) where hidden), 'A hidden topic was returned';
  end loop;

  begin
    perform public.community_topics_page(null, now(), null);
    raise exception 'A half cursor was accepted';
  exception when invalid_parameter_value then null;
  end;
  assert has_function_privilege('anon', 'public.community_topics_page(text,timestamptz,uuid)', 'EXECUTE'), 'Anonymous readers cannot page topics';
end;
$$;
reset role;

select 'Keyset topic pagination checks passed' as result;
rollback;
