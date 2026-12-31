import { z } from 'zod'

import howJson from '../../../data/working/answer-notes-v1/how.json'
import notesJson from '../../../data/working/answer-notes-v1/notes.json'
import { findQuestion, howSchema, optionsOf, type HowToSolve } from '../bct/bctContent'
import { findTscItem } from './tscDaily'

const NOTES = z
  .record(z.string(), z.object({ wrong: z.record(z.string(), z.string().min(1)) }))
  .parse(notesJson)

const HOW = z.record(z.string(), howSchema).parse(howJson)

/** Written in advance for every question; a personal question brings its own. */
export const howToSolve = (id: string): HowToSolve | undefined =>
  findQuestion(id)?.question.how ?? HOW[id]

/** Why this option is wrong, written in advance. Empty for the right answer. */
export function wrongNote(id: string, key: string): string {
  const tsc = findTscItem(id)
  if (tsc) return NOTES[id]?.wrong[key] ?? tsc.options.find((item) => item.key === key)?.note ?? ''
  const found = findQuestion(id)
  if (!found || key === found.question.answer) return ''
  const { group, question } = found
  const written = question.wrong?.[key] ?? NOTES[id]?.wrong[key]
  if (written) return written
  const option = optionsOf(group, question).find((item) => item.key === key)
  if (!option) return ''
  // What the text says is enough to see that it does not fit.
  if (group.materials) return option.ko
  // The choices are shared by all blanks of the text.
  const own = group.questions.find((item) => item.answer === key)
  return own ? `${own.number}번 빈칸에 들어갈 문장입니다.` : '어느 빈칸에도 들어가지 않는 문장입니다.'
}
