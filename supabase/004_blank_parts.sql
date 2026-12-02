-- ============================================================
--  ЭЕШ-ын II хэсгийн дэд хэсгүүд: (1) abcd → 3 оноо, (2) ef → 2 оноо ...
--  Хэсгийн бүх нүд зөв бол тэр хэсгийн оноог бүтнээр нь өгнө.
--  answer_keys.answer = '{"blanks":{"a":"5",...},"parts":[{"keys":"abcd","points":3},...]}'
--  (parts байхгүй хуучин хэлбэр '{"a":"5",...}' хэвээр ажиллана — нүд бүрээр хуваана)
-- ============================================================

create or replace function public.score_question(p_kind text, p_points numeric, p_key text, p_given jsonb)
returns numeric
language plpgsql immutable set search_path = public as $$
declare
  k jsonb;
  blanks jsonb;
  part jsonb;
  n int;
  c int;
  total numeric := 0;
  g text;
begin
  if p_key is null then return 0; end if;
  if p_kind = 'blanks' then
    k := p_key::jsonb;
    if p_given is null or jsonb_typeof(p_given) <> 'object' then return 0; end if;
    if k ? 'parts' then
      blanks := k->'blanks';
      for part in select * from jsonb_array_elements(k->'parts') loop
        select count(*) filter (where coalesce(p_given->>l, '') = '' or public.norm_answer(p_given->>l) <> public.norm_answer(blanks->>l))
          into c
          from regexp_split_to_table(part->>'keys', '') l;
        if c = 0 then total := total + (part->>'points')::numeric; end if;
      end loop;
      return total;
    end if;
    select count(*) into n from jsonb_object_keys(k);
    if n = 0 then return 0; end if;
    select count(*) into c from jsonb_each_text(k) e
     where coalesce(p_given->>e.key, '') <> '' and public.norm_answer(p_given->>e.key) = public.norm_answer(e.value);
    return round(p_points * c / n, 2);
  end if;
  g := case when p_given is null then '' when jsonb_typeof(p_given) = 'string' then p_given #>> '{}' else p_given::text end;
  if g <> '' and exists (select 1 from unnest(string_to_array(p_key, '|')) acc
                          where public.norm_answer(acc) = public.norm_answer(g)) then
    return p_points;
  end if;
  return 0;
end $$;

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
  bad text;
begin
  if not public.is_admin() then raise exception 'Зөвхөн багш оруулна'; end if;
  if coalesce(p->>'title','') = '' then raise exception 'title хоосон байна'; end if;
  if jsonb_typeof(p->'questions') <> 'array' then raise exception 'questions жагсаалт байх ёстой'; end if;

  insert into public.tests (title, description, duration_min, published, is_free)
  values (p->>'title', p->>'description',
          coalesce((p->>'duration_min')::int, 100),
          coalesce((p->>'published')::boolean, false),
          coalesce((p->>'is_free')::boolean, false))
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

revoke execute on function public.score_question(text, numeric, text, jsonb) from public, anon, authenticated;
