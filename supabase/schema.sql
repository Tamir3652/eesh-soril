-- ============================================================
--  ЭЕШ Сорил — Supabase мэдээллийн сангийн бүтэц
--  Supabase → SQL Editor → New query → энэ бүгдийг хуулж тавиад Run
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Хүснэгтүүд ----------

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '',
  school      text,
  grade       text,
  phone       text,
  role        text not null default 'student' check (role in ('student','admin')),
  created_at  timestamptz not null default now()
);

create table if not exists public.tests (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  description   text,
  duration_min  int  not null default 100 check (duration_min > 0),
  published     boolean not null default false,
  created_at    timestamptz not null default now()
);

create table if not exists public.questions (
  id         uuid primary key default gen_random_uuid(),
  test_id    uuid not null references public.tests(id) on delete cascade,
  position   int  not null,
  section    text not null default '1',
  label      text,                       -- жишээ: "1", "2.1a"
  kind       text not null check (kind in ('choice','input')),
  text       text not null,
  image_url  text,
  options    jsonb,                      -- ["...", "...", ...]  (A, B, C, D, E)
  points     numeric not null default 1
);
create index if not exists questions_test_idx on public.questions(test_id, position);

-- Зөв хариулт тусдаа хүснэгтэд: сурагчид шууд уншиж чадахгүй
create table if not exists public.answer_keys (
  question_id  uuid primary key references public.questions(id) on delete cascade,
  answer       text not null,            -- "B"  эсвэл  "12"  эсвэл  "0.5|1/2"
  explanation  text
);

create table if not exists public.attempts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  test_id       uuid not null references public.tests(id) on delete cascade,
  started_at    timestamptz not null default now(),
  submitted_at  timestamptz,
  answers       jsonb not null default '{}'::jsonb,
  score         numeric,
  max_score     numeric
);
create index if not exists attempts_user_idx on public.attempts(user_id);
create index if not exists attempts_test_idx on public.attempts(test_id);

-- ---------- Туслах функцууд ----------

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Хариултыг харьцуулахад хэвийн болгох: зай, том жижиг үсэг, таслал
create or replace function public.norm_answer(t text) returns text
language sql immutable set search_path = public as $$
  select replace(regexp_replace(lower(coalesce(t,'')), '\s+', '', 'g'), ',', '.');
$$;

-- Шинэ хэрэглэгч бүртгүүлэхэд profile автоматаар үүсгэнэ
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, school, grade, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.raw_user_meta_data->>'school',
    new.raw_user_meta_data->>'grade',
    new.raw_user_meta_data->>'phone'
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Тест эхлүүлэх / дуусгах ----------

-- Тест эхлүүлэх: дуусаагүй, хугацаа нь дуусаагүй оролдлого байвал түүнийг буцаана
create or replace function public.start_attempt(p_test uuid)
returns public.attempts
language plpgsql security definer set search_path = public as $$
declare
  t public.tests;
  a public.attempts;
begin
  if auth.uid() is null then raise exception 'Нэвтэрнэ үү'; end if;
  select * into t from public.tests where id = p_test and (published or public.is_admin());
  if not found then raise exception 'Тест олдсонгүй'; end if;

  select * into a from public.attempts
   where user_id = auth.uid() and test_id = p_test and submitted_at is null
     and started_at + make_interval(mins => t.duration_min) > now()
   order by started_at desc limit 1;
  if found then return a; end if;

  insert into public.attempts (user_id, test_id) values (auth.uid(), p_test)
  returning * into a;
  return a;
end $$;

-- Хариулт хадгалах (явцын дунд)
create or replace function public.save_answers(p_attempt uuid, p_answers jsonb)
returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.attempts set answers = coalesce(p_answers, '{}'::jsonb)
   where id = p_attempt and user_id = auth.uid() and submitted_at is null;
end $$;

-- Тест илгээх: оноог сервер дээр бодно (сурагч оноогоо өөрчилж чадахгүй)
create or replace function public.submit_attempt(p_attempt uuid, p_answers jsonb)
returns public.attempts
language plpgsql security definer set search_path = public as $$
declare
  a public.attempts;
  v_score numeric := 0;
  v_max   numeric := 0;
  q record;
  given text;
begin
  select * into a from public.attempts where id = p_attempt and user_id = auth.uid();
  if not found then raise exception 'Оролдлого олдсонгүй'; end if;
  if a.submitted_at is not null then return a; end if;

  for q in
    select qs.id, qs.points, ak.answer
      from public.questions qs
      left join public.answer_keys ak on ak.question_id = qs.id
     where qs.test_id = a.test_id
  loop
    v_max := v_max + q.points;
    given := coalesce(p_answers->>q.id::text, '');
    if given <> '' and q.answer is not null and exists (
         select 1 from unnest(string_to_array(q.answer, '|')) acc
          where public.norm_answer(acc) = public.norm_answer(given)) then
      v_score := v_score + q.points;
    end if;
  end loop;

  update public.attempts
     set answers = coalesce(p_answers, '{}'::jsonb),
         submitted_at = now(), score = v_score, max_score = v_max
   where id = p_attempt
  returning * into a;
  return a;
end $$;

-- Дууссан тестийн дүн шинжилгээ: зөв хариулт, тайлбартай
create or replace function public.attempt_review(p_attempt uuid)
returns table (question_id uuid, correct_answer text, explanation text)
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.attempts
                  where id = p_attempt and submitted_at is not null
                    and (user_id = auth.uid() or public.is_admin())) then
    raise exception 'Зөвшөөрөлгүй';
  end if;
  return query
    select ak.question_id, ak.answer, ak.explanation
      from public.answer_keys ak
      join public.questions qs on qs.id = ak.question_id
      join public.attempts at on at.test_id = qs.test_id
     where at.id = p_attempt;
end $$;

-- ---------- Багш: файлаас тест оруулах ----------
create or replace function public.import_test(p jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_test uuid;
  v_q uuid;
  item jsonb;
  i int := 0;
begin
  if not public.is_admin() then raise exception 'Зөвхөн багш оруулна'; end if;
  if coalesce(p->>'title','') = '' then raise exception 'title хоосон байна'; end if;
  if jsonb_typeof(p->'questions') <> 'array' then raise exception 'questions жагсаалт байх ёстой'; end if;

  insert into public.tests (title, description, duration_min, published)
  values (p->>'title', p->>'description',
          coalesce((p->>'duration_min')::int, 100),
          coalesce((p->>'published')::boolean, false))
  returning id into v_test;

  for item in select * from jsonb_array_elements(p->'questions') loop
    i := i + 1;
    if coalesce(item->>'answer','') = '' then
      raise exception 'Асуулт % -д answer алга байна', i;
    end if;
    insert into public.questions (test_id, position, section, label, kind, text, image_url, options, points)
    values (v_test, i,
            coalesce(item->>'section','1'),
            coalesce(item->>'label', i::text),
            case when item ? 'options' then 'choice' else coalesce(item->>'kind','input') end,
            item->>'text',
            item->>'image_url',
            item->'options',
            coalesce((item->>'points')::numeric, 1))
    returning id into v_q;
    insert into public.answer_keys (question_id, answer, explanation)
    values (v_q, item->>'answer', item->>'explanation');
  end loop;
  return v_test;
end $$;

-- ---------- Хамгаалалт (Row Level Security) ----------

alter table public.profiles    enable row level security;
alter table public.tests       enable row level security;
alter table public.questions   enable row level security;
alter table public.answer_keys enable row level security;
alter table public.attempts    enable row level security;

drop policy if exists "profiles read"   on public.profiles;
drop policy if exists "profiles admin"  on public.profiles;
create policy "profiles read"  on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "profiles admin" on public.profiles for update using (public.is_admin());

drop policy if exists "tests read"  on public.tests;
drop policy if exists "tests admin" on public.tests;
create policy "tests read"  on public.tests for select using (published or public.is_admin());
create policy "tests admin" on public.tests for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "questions read"  on public.questions;
drop policy if exists "questions admin" on public.questions;
create policy "questions read" on public.questions for select
  using (public.is_admin() or exists (select 1 from public.tests t where t.id = test_id and t.published));
create policy "questions admin" on public.questions for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "keys admin" on public.answer_keys;
create policy "keys admin" on public.answer_keys for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "attempts read" on public.attempts;
drop policy if exists "attempts admin delete" on public.attempts;
create policy "attempts read" on public.attempts for select using (user_id = auth.uid() or public.is_admin());
create policy "attempts admin delete" on public.attempts for delete using (public.is_admin());

-- Функцуудыг нэвтэрсэн хэрэглэгч л дуудна
revoke execute on function public.start_attempt(uuid)            from public, anon;
revoke execute on function public.save_answers(uuid, jsonb)      from public, anon;
revoke execute on function public.submit_attempt(uuid, jsonb)    from public, anon;
revoke execute on function public.attempt_review(uuid)           from public, anon;
revoke execute on function public.import_test(jsonb)             from public, anon;
revoke execute on function public.handle_new_user()              from public, anon, authenticated;
revoke execute on function public.is_admin()                     from public, anon;
grant  execute on function public.is_admin()                     to authenticated;
grant  execute on function public.start_attempt(uuid)            to authenticated;
grant  execute on function public.save_answers(uuid, jsonb)      to authenticated;
grant  execute on function public.submit_attempt(uuid, jsonb)    to authenticated;
grant  execute on function public.attempt_review(uuid)           to authenticated;
grant  execute on function public.import_test(jsonb)             to authenticated;

-- Хүснэгтийн эрх (RLS дүрмүүд дээрх хамгаалалтыг хийнэ)
grant usage on schema public to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.tests, public.questions, public.answer_keys to authenticated;
grant select, delete on public.attempts to authenticated;
