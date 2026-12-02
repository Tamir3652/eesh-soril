-- ============================================================
--  Grok бот: даалгавар шалгах үр дүн + ботын API түлхүүр
-- ============================================================

-- Grok-оор даалгавар бодуулж, зөв хариулттай тулгасан үр дүн
create table if not exists public.ai_checks (
  id           uuid primary key default gen_random_uuid(),
  test_id      uuid not null references public.tests(id) on delete cascade,
  question_id  uuid not null references public.questions(id) on delete cascade,
  model        text not null,
  ai_answer    jsonb,               -- "B" эсвэл {"a":"5",...} эсвэл "0.5"
  match        boolean,             -- бүрэн зөв эсэх
  score        numeric,             -- авах байсан оноо
  max_score    numeric,
  reasoning    text,                -- Grok-ийн товч бодолт
  error        text,
  created_at   timestamptz not null default now()
);
create index if not exists ai_checks_test_idx on public.ai_checks(test_id, created_at desc);

-- Гадны бот (Messenger г.м.) сайтын даалгаврыг авч, хариултыг шалгуулах түлхүүр
create table if not exists public.bot_keys (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  key         text not null unique default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  last_used   timestamptz
);

alter table public.ai_checks enable row level security;
alter table public.bot_keys  enable row level security;

drop policy if exists "ai_checks admin" on public.ai_checks;
create policy "ai_checks admin" on public.ai_checks for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "bot_keys admin" on public.bot_keys;
create policy "bot_keys admin" on public.bot_keys for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.ai_checks, public.bot_keys to authenticated;

-- Edge function-ууд (service_role) хүснэгт унших эрх
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
