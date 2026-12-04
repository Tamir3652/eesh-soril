# ЭЕШ Сорил — математикийн онлайн сорилын сайт

React (Vite) + Supabase. Vercel дээр байршуулна.

## Бүтэц
- `supabase/schema.sql` — мэдээллийн сан (Supabase → SQL Editor дээр нэг удаа Run хийнэ)
- `supabase/002_payments.sql` — төлбөр, эрхийн хэсэг (schema.sql-ийн дараа Run хийнэ)
- `supabase/003_blanks.sql` — ЭЕШ-ын нөхөх (a, b, c…) даалгавар
- `supabase/004_blank_parts.sql` — нөхөх даалгаврын дэд хэсгийн оноо
- `supabase/006_bot.sql` — Grok шалгалтын үр дүн, ботын түлхүүр
- `supabase/functions/grok-check` — Grok-оор даалгавар бодуулж шалгах (Secrets: `XAI_API_KEY`, сонголтоор `GROK_MODEL`)
- `supabase/functions/bot-api` — гадны ботод зориулсан API (Багш → Grok бот → Ботын түлхүүр, API)
- `sample-tests/ESH-2025-A.json`, `ESH-2026-A.json` — ЭЕШ 2025, 2026 А хувилбар (бодолтын тайлбартай)
- `sample-tests/` — жишээ сорилын файлууд (Багшийн хэсэг → Сорил оруулах)
- `src/config.js` — сайтын нэр
- `src/pages/` — хуудаснууд (нүүр, бүртгэл, тест өгөх, дүн, багшийн хэсэг)
- `src/validateTest.js` — сорилын JSON шалгах дүрэм (Багшийн хэсэг ба `npm run check:tests`)
- `tests/` — оноо тооцох дүрмийн тест (`npm test`)
- `CLAUDE.md`, `.claude/` — Claude Code-ийн тохиргоо (hook, skill)

## Орчны хувьсагч (Vercel → Settings → Environment Variables)
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_KEY` (publishable / anon key)

## Өөрийгөө багш (admin) болгох
Сайтад бүртгүүлсний дараа Supabase → SQL Editor:
```sql
update profiles set role = 'admin'
where id = (select id from auth.users where email = 'ТАНЫ_ИМЭЙЛ');
```

## Сорилын файлын хэлбэр (JSON)
```json
{
  "title": "Сорилын нэр",
  "subject": "math",
  "duration_min": 100,
  "published": false,
  "questions": [
    { "text": "$x^2=4$ бол эерэг $x$?", "options": ["1","2","3","4","5"], "answer": "B", "points": 1, "explanation": "..." },
    { "label": "2.1", "text": "$x_1 = a$, $x_2 = b$, үржвэр $\\overline{cd}$", "blanks": { "a": "3", "b": "4", "c": "1", "d": "2" } },
    { "label": "2.2", "text": "Чөлөөт хариулт", "answer": "0.5|1/2", "points": 2 }
  ]
}
```
- `subject`: `"math"` (математик) эсвэл `"physics"` (физик). Бичээгүй бол математик. Хуучин сайтад анх нэг удаа `supabase/005_subjects.sql`-ийг ажиллуулна.
- `options` байвал сонгох даалгавар (хариулт A–E).
- `blanks` байвал ЭЕШ-ын II хэсгийн нөхөх даалгавар: үсэг бүрт нэг оронтой тоо (0–9). Оноо нь анхдагчаар нүдний тоотой тэнцүү, нүд бүрээр хэсэгчлэн тооцно.
- `parts` нэмбэл ЭЕШ шиг дэд хэсгээр оноо өгнө: `"parts": [{"keys":"abcd","points":3}, {"keys":"ef","points":2}]` — хэсгийн бүх нүд зөв бол тэр хэсгийн оноо бүтнээрээ.
- Бичвэрт нүдийг `$\\boxed{a}$` гэж харуулна. Зургийг `public/img/` хавтаст хийж `"image_url": "/img/нэр.png"` гэж холбоно.
- Аль нь ч байхгүй бол чөлөөт хариулт бичих даалгавар (`answer`).
- Хэд хэдэн зөв хариултыг `|`-ээр тусгаарлана. Томьёог `$...$` дотор LaTeX-ээр бичнэ.
- Зураг: `"image_url": "https://..."`

## Компьютер дээрээ ажиллуулах
```
npm install
cp .env.example .env   # утгуудаа бичнэ
npm run dev
```

Шалгах командууд: `npm run lint`, `npm test`, `npm run check:tests`, `npm run build` (GitHub дээр PR бүрт автоматаар ажиллана).

## Төлбөр ба эрх
- Бүртгүүлсэн хэрэглэгч эхний 1 сорилыг үнэгүй өгнө (багшийн "Үнэгүй" гэж тэмдэглэсэн сорилууд тооцогдохгүй).
- Цааш нь эрхийн багц (7 хоног, 1 сар, 3 сар…) авна. Үнэ, дансыг Багш → **Үнэ, данс** хэсэгт тохируулна.
- Сурагч багц сонгоход "Хүлээгдэж буй" хүсэлт үүснэ, гүйлгээний утга нь хувийн код (ES……).
- Багш → **Төлбөр** хэсгээс дансны хуулгатай тулгаж **Баталгаажуулах** дарахад эрх нээгдэнэ.
- Багш → **Сурагчид** хэсгээс гараар эрх олгож болно.
- Эрхгүй хэрэглэгч түгжээтэй сорилын даалгаврыг харах боломжгүй (RLS).
