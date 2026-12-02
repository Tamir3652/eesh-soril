-- ============================================================
--  Хичээл: сорил бүр "math" (математик) эсвэл "physics" (физик)
--  Хуучин сорилууд бүгд математик болно. 004_blank_parts.sql-ийн дараа ажиллуулна.
-- ============================================================

alter table public.tests add column if not exists subject text not null default 'math';
alter table public.tests drop constraint if exists tests_subject_check;
alter table public.tests add constraint tests_subject_check check (subject in ('math','physics'));
create index if not exists tests_subject_idx on public.tests(subject, created_at desc);

-- Сорил оруулах: JSON-д "subject": "physics" гэж бичвэл физикийн сорил болно (бичээгүй бол математик)
create or replace function public.import_test(p jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_test uuid;
  v_q uuid;
  item jsonb;
  part jsonb;
  i int := 0;
  v_kind text;
  v_answer text;
  v_options jsonb;
  v_points numeric;
  v_subject text;
  bad text;
begin
  if not public.is_admin() then raise exception 'Зөвхөн багш оруулна'; end if;
  if coalesce(p->>'title','') = '' then raise exception 'title хоосон байна'; end if;
  if jsonb_typeof(p->'questions') <> 'array' then raise exception 'questions жагсаалт байх ёстой'; end if;

  v_subject := coalesce(nullif(p->>'subject',''), 'math');
  if v_subject not in ('math','physics') then
    raise exception 'subject нь "math" эсвэл "physics" байх ёстой';
  end if;

  insert into public.tests (title, description, duration_min, published, is_free, subject)
  values (p->>'title', p->>'description',
          coalesce((p->>'duration_min')::int, 100),
          coalesce((p->>'published')::boolean, false),
          coalesce((p->>'is_free')::boolean, false),
          v_subject)
  returning id into v_test;

  for item in select * from jsonb_array_elements(p->'questions') loop
    i := i + 1;
    if item ? 'blanks' then
      if jsonb_typeof(item->'blanks') <> 'object' or item->'blanks' = '{}'::jsonb then
        raise exception 'Асуулт % -ийн blanks буруу байна', i;
      end if;
      select e.key into bad from jsonb_each_text(item->'blanks') e where e.value !~ '^[0-9]$' limit 1;
      if bad is not null then raise exception 'Асуулт % -ийн "%" нүдэнд нэг оронтой тоо (0-9) байх ёстой', i, bad; end if;
      v_kind := 'blanks';
      select jsonb_agg(k order by k) into v_options from jsonb_object_keys(item->'blanks') k;
      if item ? 'parts' then
        for part in select * from jsonb_array_elements(item->'parts') loop
          select l into bad from regexp_split_to_table(part->>'keys', '') l where not (item->'blanks') ? l limit 1;
          if bad is not null then raise exception 'Асуулт % -ийн parts дотор "%" нүд blanks-д алга', i, bad; end if;
        end loop;
        v_answer := jsonb_build_object('blanks', item->'blanks', 'parts', item->'parts')::text;
        v_points := (select sum((pp->>'points')::numeric) from jsonb_array_elements(item->'parts') pp);
      else
        v_answer := (item->'blanks')::text;
        v_points := coalesce((item->>'points')::numeric, (select count(*) from jsonb_object_keys(item->'blanks')));
      end if;
    else
      if coalesce(item->>'answer','') = '' then raise exception 'Асуулт % -д answer алга байна', i; end if;
      v_kind := case when item ? 'options' then 'choice' else 'input' end;
      v_answer := item->>'answer';
      v_options := item->'options';
      v_points := coalesce((item->>'points')::numeric, 1);
    end if;

    insert into public.questions (test_id, position, section, label, kind, text, image_url, options, points)
    values (v_test, i, coalesce(item->>'section','1'), coalesce(item->>'label', i::text),
            v_kind, item->>'text', item->>'image_url', v_options, v_points)
    returning id into v_q;
    insert into public.answer_keys (question_id, answer, explanation)
    values (v_q, v_answer, item->>'explanation');
  end loop;
  return v_test;
end $$;

revoke execute on function public.import_test(jsonb) from public, anon;
grant  execute on function public.import_test(jsonb) to authenticated;
