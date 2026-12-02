-- ============================================================
--  Эрхийн багцын "Онцгой санал" ба нэмэлт тайлбар
-- ============================================================
alter table public.plans add column if not exists featured boolean not null default false;
alter table public.plans add column if not exists note text;
