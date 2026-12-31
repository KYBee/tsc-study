import { findQuestion, optionsOf } from '../bct/bctContent'
import { findTscItem } from './tscDaily'
import { WrongNotes } from './WrongNotes'

/** The question, its answer and the reason, for looking back. */
export function AnswerDetails({ id, picked = '' }: { id: string; picked?: string }) {
  const tsc = findTscItem(id)
  const found = findQuestion(id)
  const question = tsc ?? found?.question
  const text = tsc?.text ?? found?.question.prompt
  if (!question || !text) return null
  const options = tsc?.options ?? (found ? optionsOf(found.group, found.question) : [])
  const right = options.find((option) => option.key === question.answer)
  return (
    <div className="today-why">
      <p>
        <span lang="zh-CN">{text.zh}</span>
        <small>{text.ko}</small>
      </p>
      <p>
        <strong>정답 {question.answer}</strong> <span lang="zh-CN">{right?.zh}</span>
        {right?.pinyin && <small>{right.pinyin}</small>}
        <small>{right?.ko}</small>
      </p>
      <p>{question.explanation}</p>
      <WrongNotes id={id} keys={options.map((option) => option.key)} picked={picked} />
    </div>
  )
}
