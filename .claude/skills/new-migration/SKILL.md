---
name: new-migration
description: Supabase мэдээллийн санд шинэ SQL migration (supabase/NNN_нэр.sql) нэмэх. Хүснэгт, багана, функц, RLS бодлого өөрчлөх, эсвэл public.score_question / import_test-ийг шинэчлэх үед ашиглана.
---

# Шинэ migration нэмэх

Энэ төсөлд migration-ийг Supabase CLI-аар биш, **Supabase → SQL Editor** дээр гараар Run хийдэг. Тиймээс файл бүр дахин ажиллуулахад аюулгүй байх ёстой.

## Алхмууд

1. `ls supabase/*.sql` — хамгийн сүүлийн дугаарыг олоод дараагийн 3 оронтой дугаарыг ав (жишээ нь `007` → `008`). `schema.sql` бол анхны суурь.
2. `supabase/NNN_богино_нэр.sql` файл үүсгэ. Толгой нь бусад файлтай ижил хэлбэртэй:
   ```sql
   -- ============================================================
   --  Юу өөрчилж байгааг монголоор нэг-хоёр мөрөөр
   --  (шаардлагатай бол: ХХХ.sql-ийн дараа ажиллуулна)
   -- ============================================================
   ```
3. Дахин ажиллуулж болохуйц бич:
   - `create table if not exists`, `alter table … add column if not exists`
   - `create or replace function`
   - `drop policy if exists …;` дараа нь `create policy …`
   - Шинэ хүснэгт бүрд `alter table … enable row level security;` ба бодлого
   - `security definer` функцэд `set search_path = public` ба шаардлагатай бол `revoke execute … from public, anon, authenticated;`
4. Хуучин migration файлыг **засахгүй** — өөрчлөлтийг үргэлж шинэ файлд хийнэ.
5. Хэрэв `score_question` эсвэл `norm_answer`-ийг өөрчилж байгаа бол `src/scoring.js` болон хоёр `supabase/functions/*/scoring.ts`-ийг ижил болгож, `tests/scoring.test.mjs`-д тохиолдол нэмээд `npm test` ажиллуул.
6. Хэрэв `import_test`-ийн шалгалтыг өөрчилбөл `src/validateTest.js`-ийг ижил болго.
7. `README.md`-ийн **Бүтэц** хэсэгт шинэ файлыг нэг мөрөөр нэм.
8. Хэрэглэгчид энэ файлыг Supabase → SQL Editor дээр Run хийх хэрэгтэйг сануул.
