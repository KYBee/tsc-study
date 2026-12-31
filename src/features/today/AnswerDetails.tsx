import { Link } from 'react-router-dom'

import { findQuestion, optionsOf } from '../bct/bctContent'
import { Gloss, ReadingMaterial, Transcript } from '../bct/BctMaterial'
import { Sentences } from '../bct/Sentences'
import { sentences } from '../bct/readable'
import { SolvingSteps } from './SolvingSteps'
import { findTscItem } from './tscDaily'
import { OtherNotes, PickedNote } from './WrongNotes'

/** The question, its answer, how to solve it and the whole translation, for looking back. */
export function AnswerDetails({ id, picked = '' }: { id: string; picked?: string }) {
  const tsc = findTscItem(id)
  const found = findQuestion(id)
  const question = tsc ?? found?.question
  const text = tsc?.text ?? found?.question.prompt
  if (!question || !text) return null
  const options = tsc?.options ?? (found ? optionsOf(found.group, found.question) : [])
  const right = options.find((option) => option.key === question.answer)
  const name = found?.group.materials?.find((item) => item.key === question.answer)?.name
  // A long text would push the reason off the screen; it is in the full text below.
  const long = sentences(right?.zh ?? '').length > 1
  return (
    <div className="today-why">
      {tsc?.context && (
        <p>
          <span lang="zh-CN">{tsc.context}</span>
          <small>{tsc.context_ko}</small>
        </p>
      )}
      <p>
        <span lang="zh-CN">{text.zh}</span>
        <small>{text.ko}</small>
      </p>
      <p>
        <strong>
          정답 {question.answer} {name && <span lang="zh-CN">{name}</span>}
        </strong>{' '}
        {!long && (
          <>
            <span lang="zh-CN">{right?.zh}</span>
            {right?.pinyin && <small>{right.pinyin}</small>}
            <small>{right?.ko}</small>
          </>
        )}
      </p>
      <PickedNote id={id} picked={picked} />
      <p>
        <Sentences text={question.explanation} />
      </p>
      <SolvingSteps id={id} />
      <OtherNotes id={id} keys={options.map((option) => option.key)} picked={picked} />
      {tsc && (
        <Link className="text-link" to={`/today/speak/${id}`}>
          말해 보기
        </Link>
      )}
      {found && (
        <details className="fold">
          <summary>{found.group.section === 'listening' ? '대본과 해석' : '지문과 해석'}</summary>
          {found.group.section === 'listening' ? (
            <Transcript group={found.group} />
          ) : (
            <ReadingMaterial group={found.group} gloss />
          )}
          {found.question.options && (
            <ul className="bct-material__options">
              {found.question.options.map((option) => (
                <li key={option.key}>
                  <strong>{option.key}</strong>
                  <span>
                    <span lang="zh-CN">{option.zh}</span>
                    <Gloss value={option} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </details>
      )}
    </div>
  )
}
