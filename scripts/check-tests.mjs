#!/usr/bin/env node
// Сорилын JSON файлуудыг шалгана: npm run check:tests [файл...]
// Файл заагаагүй бол sample-tests/*.json бүгдийг шалгана.
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateTest } from '../src/validateTest.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const files = args.length ? args
  : readdirSync(join(root, 'sample-tests')).filter((f) => f.endsWith('.json')).map((f) => join('sample-tests', f))

// $...$ хаалт тэнцүү эсэх ($$ болон \$-ийг тооцохгүй)
const dollarsBalanced = (s) => (String(s ?? '').replace(/\\\$/g, '').replace(/\$\$/g, '').match(/\$/g) || []).length % 2 === 0

let failed = 0
for (const f of files) {
  const errs = []
  let p
  try { p = JSON.parse(readFileSync(resolve(root, f), 'utf8')) } catch (e) { errs.push(`JSON уншиж чадсангүй: ${e.message}`) }
  if (p) {
    errs.push(...validateTest(p))
    ;(p.questions || []).forEach((q, i) => {
      const n = i + 1
      for (const [field, val] of [['text', q.text], ['explanation', q.explanation], ...(q.options || []).map((o, j) => [`options[${j}]`, o])])
        if (!dollarsBalanced(val)) errs.push(`${n}-р асуултын ${field} дотор $ хаалт тэнцүү биш`)
      const img = q.image_url
      if (img && img.startsWith('/') && !existsSync(join(root, 'public', img)))
        errs.push(`${n}-р асуултын зураг public${img} олдсонгүй`)
      if (img && img.startsWith('data:')) errs.push(`${n}-р асуултын image_url data: хэлбэртэй — public/img/ руу файл болгож хадгална`)
    })
  }
  if (errs.length) {
    failed++
    console.error(`✗ ${f}`)
    errs.forEach((e) => console.error(`    ${e}`))
  } else console.log(`✓ ${f} (${p.questions.length} асуулт)`)
}
process.exit(failed ? 1 : 0)
