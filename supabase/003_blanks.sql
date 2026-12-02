-- ============================================================
--  ЭЕШ-ын II хэсгийн "нөхөх" даалгавар: a, b, c ... нүд бүрт нэг оронтой тоо
--  questions.kind = 'blanks', options = ["a","b","c"], answer_keys.answer = '{"a":"3","b":"1","c":"2"}'
-- ============================================================

alter table public.questions drop constraint if exists questions_kind_check;
alter table public.questions add constraint questions_kind_check check (kind in ('choice','input','blanks'));

-- Нэг даалгаврын оноог тооцох (blanks бол нүд бүрээр хэсэгчилсэн оноо)
create or replace function public.score_question(p_kind text, p_points numeric, p_key text, p_given jsonb)
returns numeric
language plpgsql immutable set search_path = public as $$
declare
  k jsonb;
  n int;
  c int;
  g text;
begin
  if p_key is null then return 0; end if;
  if p_kind = 'blanks' then
    k := p_key::jsonb;
    select count(*) into n from jsonb_object_keys(k);
    if n = 0 or p_given is null or jsonb_typeof(p_given) <> 'object' then return 0; end if;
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

create or replace function public.submit_attempt(p_attempt uuid, p_answers jsonb)
returns public.attempts
language plpgsql security definer set search_path = public as $$
declare
  a public.attempts;
  v_score numeric := 0;
  v_max   numeric := 0;
  q record;
begin
  select * into a from public.attempts where id = p_attempt and user_id = auth.uid();
  if not found then raise exception 'Оролдлого олдсонгүй'; end if;
  if a.submitted_at is not null then return a; end if;

  for q in
    select qs.id, qs.kind, qs.points, ak.answer
      from public.questions qs
      left join public.answer_keys ak on ak.question_id = qs.id
     where qs.test_id = a.test_id
  loop
    v_max := v_max + q.points;
    v_score := v_score + public.score_question(q.kind, q.points, q.answer, p_answers -> q.id::text);
  end loop;

  update public.attempts
     set answers = coalesce(p_answers, '{}'::jsonb),
         submitted_at = now(), score = v_score, max_score = v_max
   where id = p_attempt
  returning * into a;
  return a;
end $$;

-- Сорил оруулах: "blanks": {"a":"3","b":"1"} гэж бичвэл нөхөх даалгавар болно
create or replace function public.import_test(p jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_test uuid;
  v_q uuid;
  item jsonb;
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
      v_answer := (item->'blanks')::text;
      select jsonb_agg(k order by k) into v_options from jsonb_object_keys(item->'blanks') k;
      v_points := coalesce((item->>'points')::numeric, (select count(*) from jsonb_object_keys(item->'blanks')));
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
