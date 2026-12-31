import { wrongNote } from './answerNotes'

/** What was wrong with the picked option first, then the other wrong ones. */
export function WrongNotes({
  id,
  keys,
  picked = '',
}: {
  id: string
  keys: string[]
  picked?: string
}) {
  const rows = [...keys]
    .sort((first, second) => Number(second === picked) - Number(first === picked))
    .map((key) => ({ key, note: wrongNote(id, key) }))
    .filter(({ note }) => note)
  if (rows.length === 0) return null
  return (
    <ul className="wrong-notes" aria-label="오답 해설">
      {rows.map(({ key, note }) => (
        <li key={key} className={key === picked ? 'wrong-notes__picked' : undefined}>
          <strong>{key === picked ? `내 답 ${key}` : key}</strong>
          <span>{note}</span>
        </li>
      ))}
    </ul>
  )
}
