-- ============================================================
--  Төлбөртэй сорил зөвхөн эрхтэй хүнд. "Үнэгүй" (is_free) сорилыг бүгд өгнө.
--  ("Эхний 1 сорил үнэгүй" дүрмийг цуцалсан)
-- ============================================================
create or replace function public.can_start(p_test uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin()
      or exists (select 1 from public.tests where id = p_test and published and is_free)
      or exists (select 1 from public.profiles where id = auth.uid() and paid_until > now());
$$;
