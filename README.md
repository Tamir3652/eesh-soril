# ЭЕШ Сорил — математикийн онлайн сорилын сайт

React (Vite) + Supabase. Vercel дээр байршуулна.

## Бүтэц
- `supabase/schema.sql` — мэдээллийн сан (Supabase → SQL Editor дээр нэг удаа Run хийнэ)
- `sample-tests/` — жишээ сорилын файлууд (Багшийн хэсэг → Сорил оруулах)
- `src/config.js` — сайтын нэр
- `src/pages/` — хуудаснууд (нүүр, бүртгэл, тест өгөх, дүн, багшийн хэсэг)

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
  "duration_min": 100,
  "published": false,
  "questions": [
    { "text": "$x^2=4$ бол эерэг $x$?", "options": ["1","2","3","4","5"], "answer": "B", "points": 1, "explanation": "..." },
    { "label": "2.1", "text": "Нөхөх даалгавар", "answer": "0.5|1/2", "points": 2 }
  ]
}
```
- `options` байвал сонгох даалгавар (хариулт A–E), байхгүй бол хариулт бичих даалгавар.
- Хэд хэдэн зөв хариултыг `|`-ээр тусгаарлана. Томьёог `$...$` дотор LaTeX-ээр бичнэ.
- Зураг: `"image_url": "https://..."`

## Компьютер дээрээ ажиллуулах
```
npm install
cp .env.example .env   # утгуудаа бичнэ
npm run dev
```
