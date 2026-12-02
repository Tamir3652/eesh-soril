// Сайтын нэрийг энд солино
export const SITE_NAME = 'ЭЕШ Сорил'
export const SITE_TAGLINE = 'Математик, физикийн ЭЕШ-д бэлдэх онлайн сорил'

// Хичээлүүд: шинэ хичээл нэмэхдээ энд нэмээд supabase/005_subjects.sql-ийн check-д нэмнэ
export const SUBJECTS = [
  { id: 'math', name: 'Математик', icon: '∑' },
  { id: 'physics', name: 'Физик', icon: '⚛' },
]
export const subjectOf = (id) => SUBJECTS.find((s) => s.id === id) ?? SUBJECTS[0]

// Grok бот (Багш → Grok бот). Түр унтраасан — дахин асаахдаа true болгоно.
// Унтраахад: цэс нуугдана, бот-api түлхүүрүүдийг мэдээллийн сан дээр идэвхгүй болгоно.
export const BOT_ENABLED = false
