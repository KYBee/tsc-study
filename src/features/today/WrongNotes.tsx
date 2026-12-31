import { findQuestion } from '../bct/bctContent'
import { Sentences } from '../bct/Sentences'
import { wrongNote } from './answerNotes'

/** Texts to match have a translation here instead of a reason, and the steps compare them. */
const isTranslated = (id: string) => Boolean(findQuestion(id)?.group.materials)

/** Why the picked option is wrong. It comes right after the result. */
export function PickedNote({ id, picked }: { id: string; picked?: string }) {
  const note = picked && !isTranslated(id) ? wrongNote(id, picked) : ''
  if (!note) return null
  return (
    <p className="picked-note">
      <strong>내 답 {picked}</strong>
      <span>
        <Sentences text={note} />
      </span>
    </p>
  )
}

/** The remaining wrong options, opened on demand. */
export function OtherNotes({ id, keys, picked }: { id: string; keys: string[]; picked?: string }) {
  const translated = isTranslated(id)
  const rows = keys
    .filter((key) => translated || key !== picked)
    .map((key) => ({ key, note: wrongNote(id, key) }))
    .filter(({ note }) => note)
  if (rows.length === 0) return null
  return (
    <details className="fold wrong-notes">
      <summary>{translated ? '다른 보기 해석' : '다른 보기가 틀린 이유'}</summary>
      <ul aria-label="다른 보기 해설">
        {rows.map(({ key, note }) => (
          <li key={key}>
            <strong>{key}</strong>
            <span>
              <Sentences text={note} />
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}
