import { useRef } from 'react'

// ЭЕШ-ын хариултын хуудас шиг: үсэг бүрт нэг оронтой тоо
export default function BlankInputs({ letters, value, onChange, onComplete, readOnly, keyValues }) {
  const refs = useRef({})
  const v = value && typeof value === 'object' ? value : {}

  function set(i, digit) {
    const next = { ...v, [letters[i]]: digit }
    onChange(next)
    if (digit !== '') {
      if (i < letters.length - 1) refs.current[letters[i + 1]]?.focus()
      else if (letters.every((l) => (next[l] ?? '') !== '')) onComplete?.()
    }
  }

  function onKeyDown(i, e) {
    const l = letters[i]
    if (e.key === 'Backspace' && (v[l] ?? '') === '' && i > 0) {
      e.preventDefault()
      refs.current[letters[i - 1]]?.focus()
      onChange({ ...v, [letters[i - 1]]: '' })
    } else if (e.key === 'ArrowLeft' && i > 0) refs.current[letters[i - 1]]?.focus()
    else if (e.key === 'ArrowRight' && i < letters.length - 1) refs.current[letters[i + 1]]?.focus()
    else if (e.key === 'Enter' && letters.every((x) => (v[x] ?? '') !== '')) onComplete?.()
  }

  return (
    <div className="blanks">
      {letters.map((l, i) => {
        const cls = keyValues
          ? (v[l] ?? '') !== '' && String(v[l]) === String(keyValues[l]) ? ' right' : ' wrong'
          : ''
        return (
          <label key={l} className={'blank' + cls}>
            <span className="blank-letter">{l}</span>
            <input
              ref={(el) => { refs.current[l] = el }}
              value={v[l] ?? ''}
              readOnly={readOnly}
              inputMode="numeric"
              pattern="[0-9]"
              maxLength={1}
              autoComplete="off"
              aria-label={`${l} нүд`}
              onFocus={(e) => e.target.select()}
              onKeyDown={(e) => !readOnly && onKeyDown(i, e)}
              onChange={(e) => {
                if (readOnly) return
                const d = e.target.value.replace(/[^0-9]/g, '').slice(-1)
                set(i, d)
              }}
            />
            {keyValues && String(v[l] ?? '') !== String(keyValues[l]) && <span className="blank-key">{keyValues[l]}</span>}
          </label>
        )
      })}
    </div>
  )
}
