import { sentences, splitLabel } from './readable'

/** Shows a long text one sentence per line. */
export function Sentences({ text }: { text: string }) {
  const lines = sentences(text)
  if (lines.length === 1) return text
  return lines.map((line, index) => {
    const [label, rest] = splitLabel(line)
    return (
      <span key={index} className="sentence">
        {label && <strong>{label}</strong>}
        {rest}
      </span>
    )
  })
}
