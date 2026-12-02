-- ============================================================
--  ЭЕШ Сорил — Төлбөр ба эрх (schema.sql-ийн дараа ажиллуулна)
-- ============================================================

-- ---------- Шинэ багана ----------
alter table public.profiles add column if not exists paid_until timestamptz;
alter table public.tests    add column if not exists is_free boolean not null default false;

-- Хэрэглэгч бүрийн төлбөрийн код (гүйлгээний утга дээр бичнэ)
create or replace function public.pay_code(p_user uuid) returns text
language sql immutable set search_path = public as $$
  select 'ES' || upper(substr(replace(p_user::text, '-', ''), 1, 6));
$$;

-- ---------- Хүснэгтүүд ----------
create table if not exists public.plans (
  id        uuid primary key default gen_random_uuid(),
  name      text not null,
  days      int  not null check (days > 0),
  price     int  not null check (price >= 0),
  active    boolean not null default true,
  sort      int not null default 0
);

create table if not exists public.site_settings (
  key   text primary key,
  value text not null default ''
);

create table if not exists public.payments (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  plan_id      uuid references public.plans(id) on delete set null,
  plan_name    text not null,
  days         int  not null,
  amount       int  not null,
  ref_code     text not null,
  method       text not null default 'manual' check (method in ('manual','qpay','grant')),
  status       text not null default 'pending' check (status in ('pending','approved','rejected')),
  external_id  text,                 -- QPay invoice id (дараа)
  created_at   timestamptz not null default now(),
  decided_at   timestamptz
);
create index if not exists payments_user_idx on public.payments(user_id);
create index if not exists payments_status_idx on public.payments(status, created_at desc);

-- Анхны багц ба дансны мэдээлэл (багш дараа нь өөрчилнө)
insert into public.plans (name, days, price, sort)
select * from (values ('7 хоног', 7, 5000, 1), ('1 сар', 30, 15000, 2), ('3 сар', 90, 35000, 3)) v(name, days, price, sort)
where not exists (select 1 from public.plans);

insert into public.site_settings (key, value) values
  ('bank_name', ''), ('account_number', ''), ('account_name', ''),
  ('payment_note', 'Гүйлгээний утга дээр өөрийн төлбөрийн кодыг заавал бичнэ үү.'),
  ('contact', '')
on conflict (key) do nothing;

-- ---------- Эрх шалгах ----------

-- Сорил ЭХЛҮҮЛЭХ эрх: багш, үнэгүй сорил, идэвхтэй эрх, эсвэл анхны (үнэгүй) сорил
create or replace function public.can_start(p_test uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin()
      or exists (select 1 from public.tests where id = p_test and published and is_free)
      or exists (select 1 from public.profiles where id = auth.uid() and paid_until > now())
      or not exists (select 1 from public.attempts a join public.tests t on t.id = a.test_id
                      where a.user_id = auth.uid() and a.test_id <> p_test and not t.is_free);
$$;

-- Даалгаврыг ХАРАХ эрх: дээрхээс гадна өмнө нь өгсөн сорилынхоо дүн шинжилгээг харах
create or replace function public.can_view(p_test uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_start(p_test)
      or exists (select 1 from public.attempts where user_id = auth.uid() and test_id = p_test);
$$;

-- tests хүснэгтэд "question_count" гэж дуудах тооцоолсон багана (эрхгүй ч тоо нь харагдана)
create or replace function public.question_count(t public.tests) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.questions where test_id = t.id;
$$;

-- Сурагчийн өөрийн эрхийн мэдээлэл
create or replace function public.my_access()
returns table (paid_until timestamptz, free_used boolean, free_test uuid, pay_code text)
language sql stable security definer set search_path = public as $$
  select p.paid_until,
         exists (select 1 from public.attempts a join public.tests t on t.id = a.test_id where a.user_id = p.id and not t.is_free),
         (select a.test_id from public.attempts a join public.tests t on t.id = a.test_id
           where a.user_id = p.id and not t.is_free order by a.started_at limit 1),
         public.pay_code(p.id)
    from public.profiles p where p.id = auth.uid();
$$;

-- start_attempt-д эрхийн шалгалт нэмэх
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

  -- Дуусаагүй оролдлого байвал үргэлжлүүлнэ
  select * into a from public.attempts
   where user_id = auth.uid() and test_id = p_test and submitted_at is null
     and started_at + make_interval(mins => t.duration_min) > now()
   order by started_at desc limit 1;
  if found then return a; end if;

  if not public.can_start(p_test) then
    raise exception 'NEED_PLAN: Энэ сорилыг өгөхийн тулд эрх авах шаардлагатай';
  end if;

  insert into public.attempts (user_id, test_id) values (auth.uid(), p_test)
  returning * into a;
  return a;
end $$;

-- ---------- Төлбөр ----------

-- Сурагч эрх авах хүсэлт үүсгэнэ (данс руу шилжүүлэхээс өмнө)
create or replace function public.request_payment(p_plan uuid)
returns public.payments
language plpgsql security definer set search_path = public as $$
declare
  pl public.plans;
  r  public.payments;
begin
  if auth.uid() is null then raise exception 'Нэвтэрнэ үү'; end if;
  select * into pl from public.plans where id = p_plan and active;
  if not found then raise exception 'Багц олдсонгүй'; end if;
  -- Ижил багцын хүлээгдэж буй хүсэлт байвал түүнийг буцаана
  select * into r from public.payments
   where user_id = auth.uid() and plan_id = p_plan and status = 'pending' and method = 'manual'
   order by created_at desc limit 1;
  if found then return r; end if;
  insert into public.payments (user_id, plan_id, plan_name, days, amount, ref_code)
  values (auth.uid(), pl.id, pl.name, pl.days, pl.price, public.pay_code(auth.uid()))
  returning * into r;
  return r;
end $$;

-- Сурагч өөрийн хүлээгдэж буй хүсэлтийг цуцлах
create or replace function public.cancel_payment(p_id uuid)
returns void
language sql security definer set search_path = public as $$
  delete from public.payments where id = p_id and user_id = auth.uid() and status = 'pending';
$$;

-- Эрх сунгах (дотоод)
create or replace function public.extend_access(p_user uuid, p_days int)
returns timestamptz
language sql security definer set search_path = public as $$
  update public.profiles
     set paid_until = greatest(coalesce(paid_until, now()), now()) + make_interval(days => p_days)
   where id = p_user
  returning paid_until;
$$;

-- Багш төлбөр баталгаажуулах
create or replace function public.approve_payment(p_id uuid)
returns timestamptz
language plpgsql security definer set search_path = public as $$
declare
  r public.payments;
begin
  if not public.is_admin() then raise exception 'Зөвхөн багш'; end if;
  select * into r from public.payments where id = p_id for update;
  if not found then raise exception 'Олдсонгүй'; end if;
  if r.status <> 'pending' then raise exception 'Аль хэдийн шийдвэрлэсэн'; end if;
  update public.payments set status = 'approved', decided_at = now() where id = p_id;
  return public.extend_access(r.user_id, r.days);
end $$;

create or replace function public.reject_payment(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Зөвхөн багш'; end if;
  update public.payments set status = 'rejected', decided_at = now() where id = p_id and status = 'pending';
end $$;

-- Багш гараар эрх олгох (жишээ нь бэлнээр төлсөн, урамшуулал)
create or replace function public.grant_access(p_user uuid, p_days int)
returns timestamptz
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Зөвхөн багш'; end if;
  if p_days = 0 then raise exception 'Хоног 0 байж болохгүй'; end if;
  insert into public.payments (user_id, plan_name, days, amount, ref_code, method, status, decided_at)
  values (p_user, 'Багш олгосон', p_days, 0, public.pay_code(p_user), 'grant', 'approved', now());
  if p_days < 0 then
    update public.profiles set paid_until = paid_until + make_interval(days => p_days) where id = p_user;
    return (select paid_until from public.profiles where id = p_user);
  end if;
  return public.extend_access(p_user, p_days);
end $$;

-- ---------- Хамгаалалт ----------
alter table public.plans         enable row level security;
alter table public.site_settings enable row level security;
alter table public.payments      enable row level security;

drop policy if exists "plans read"  on public.plans;
drop policy if exists "plans admin" on public.plans;
create policy "plans read"  on public.plans for select using (active);
create policy "plans admin" on public.plans for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "settings read"  on public.site_settings;
drop policy if exists "settings admin" on public.site_settings;
create policy "settings read"  on public.site_settings for select using (true);
create policy "settings admin" on public.site_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "payments read" on public.payments;
create policy "payments read" on public.payments for select using (user_id = auth.uid() or public.is_admin());

-- Даалгаврыг зөвхөн эрхтэй хүн харна (төлбөртэй агуулгыг хамгаалах)
drop policy if exists "questions read" on public.questions;
create policy "questions read" on public.questions for select
  using (public.is_admin() or (
    exists (select 1 from public.tests t where t.id = test_id and t.published)
    and public.can_view(test_id)));

-- Сурагч paid_until-аа өөрөө өөрчлөхгүй: profiles-д зөвхөн багш update хийнэ (өмнөх дүрэм хэвээр)

-- Эрхүүд
grant select on public.plans, public.site_settings to anon, authenticated;
grant insert, update, delete on public.plans, public.site_settings to authenticated;
grant select on public.payments to authenticated;

revoke execute on function public.extend_access(uuid, int) from public, anon, authenticated;
revoke execute on function public.can_start(uuid)          from public, anon;
revoke execute on function public.can_view(uuid)           from public, anon;
revoke execute on function public.my_access()              from public, anon;
revoke execute on function public.request_payment(uuid)    from public, anon;
revoke execute on function public.cancel_payment(uuid)     from public, anon;
revoke execute on function public.approve_payment(uuid)    from public, anon;
revoke execute on function public.reject_payment(uuid)     from public, anon;
revoke execute on function public.grant_access(uuid, int)  from public, anon;
grant  execute on function public.can_start(uuid)          to authenticated;
grant  execute on function public.can_view(uuid)           to authenticated;
grant  execute on function public.my_access()              to authenticated;
grant  execute on function public.request_payment(uuid)    to authenticated;
grant  execute on function public.cancel_payment(uuid)     to authenticated;
grant  execute on function public.approve_payment(uuid)    to authenticated;
grant  execute on function public.reject_payment(uuid)     to authenticated;
grant  execute on function public.grant_access(uuid, int)  to authenticated;
grant  execute on function public.question_count(public.tests) to authenticated;
