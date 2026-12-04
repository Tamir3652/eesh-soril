# ЭЕШ Сорил

Математик, физикийн ЭЕШ-ийн онлайн сорилын сайт. React 19 + Vite (JS, TypeScript биш), Supabase (Postgres, RLS, Edge Functions), Vercel дээр байршдаг. Дэлгэрэнгүйг `README.md`-ээс харна.

## Хэл
- UI-ийн бичвэр, кодын тайлбар, commit мессеж **монголоор** бичнэ (сүүлийн commit-уудын хэв маягийг дага).
- Хэрэглэгчтэй монголоор харилцана.

## Командууд
- `npm run dev` — локал сервер (`.env` дотор `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY` хэрэгтэй)
- `npm run lint` — oxlint
- `npm test` — оноо тооцох дүрэм бүх хувилбарт ижил эсэх (`tests/scoring.test.mjs`)
- `npm run check:tests [файл…]` — сорилын JSON файлыг шалгана (бүтэц, хариулт, нүд, зураг, `$` хаалт)
- `npm run build` — Vercel-ийн build

Өөрчлөлт хийсний дараа `lint`, `test`, `build`-ийг ажиллуул.

## Чухал дүрмүүд

### Оноо тооцох дүрэм 4 газар байна — бүгдийг ижил байлга
1. `src/scoring.js` (сайт)
2. `supabase/functions/grok-check/scoring.ts`
3. `supabase/functions/bot-api/scoring.ts` (2-той **байт бүрээрээ ижил**)
4. SQL `public.score_question` (одоогийн хувилбар `supabase/004_blank_parts.sql`; `norm_answer` нь `schema.sql`-д)

Нэгийг нь өөрчилбөл бусдыг нь шинэчилж, `tests/scoring.test.mjs`-д тохиолдол нэмнэ. SQL-ийг шинэ migration-аар өөрчилнө.

### Сорил оруулах шалгалт 2 газар
`src/validateTest.js` (Багшийн хэсэг + `check-tests` скрипт) ба SQL `public.import_test`. Дүрэм өөрчилбөл хоёуланг нь.

### Мэдээллийн сан
- Migration-ууд `supabase/NNN_нэр.sql`, Supabase SQL Editor дээр гараар Run хийнэ. Хуучин файлыг засахгүй, шинэ файл нэмнэ (`/new-migration` skill).
- Хамгаалалт RLS дээр тулгуурладаг — зөв хариулт (`answer_keys`) клиент рүү хэзээ ч шууд гарахгүй.

### Сорилын JSON (`sample-tests/`)
- Хэлбэрийг README-ийн "Сорилын файлын хэлбэр" хэсгээс харна.
- Зураг `public/img/`-д, нэр нь `<он><хувилбар>-<дугаар>.png` (жишээ `2026a-8.png`, `2026a-2-3.png` = II хэсгийн 2.3, физик бол `2025phys-17.png`). `image_url`-д `/img/…` гэж бичнэ, `data:` холбоос хэрэглэхгүй.
- Томьёо `$...$` дотор LaTeX; JSON дотор `\` → `\\`.
- Физикийн сорилд `g = 10 м/с²` гэж тооцно.

### Тохиргоо
- Сайтын нэр, хичээлүүд, ботыг асаах/унтраах: `src/config.js`. Шинэ хичээл нэмбэл `supabase/005_subjects.sql`-ийн check-ийг шинэ migration-аар өргөтгөнө.
- `.env` файлыг уншихгүй, commit хийхгүй.
