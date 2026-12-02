import katex from 'katex'
import 'katex/dist/katex.min.css'

// "$...$" доторх хэсгийг томьёо, "$$...$$" доторхыг тусдаа мөрөнд томьёогоор харуулна.
function renderPart(tex, display) {
  try {
    return katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: false })
  } catch {
    return escapeHtml(tex)
  }
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

export function mathToHtml(text = '') {
  const re = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g
  let out = ''
  let last = 0
  let m
  while ((m = re.exec(text))) {
    out += escapeHtml(text.slice(last, m.index)).replace(/\n/g, '<br/>')
    out += m[1] !== undefined ? renderPart(m[1], true) : renderPart(m[2], false)
    last = re.lastIndex
  }
  out += escapeHtml(text.slice(last)).replace(/\n/g, '<br/>')
  return out
}

export default function MathText({ text, as: Tag = 'span', className }) {
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: mathToHtml(String(text ?? '')) }} />
}
