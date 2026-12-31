import { optionsOf, type BctGroup, type BctQuestion } from './bctContent'
import { Gloss } from './BctMaterial'
import { SolvingSteps } from '../today/SolvingSteps'
import { OtherNotes, PickedNote } from '../today/WrongNotes'

interface BctQuestionCardProps {
  group: BctGroup
  question: BctQuestion
  selected?: string
  revealed: boolean
  gloss: boolean
  numbered: boolean
  /** Listening prompts are only heard in the real test, so they stay hidden until answered. */
  promptHidden?: boolean
  onSelect: (key: string) => void
}

export function BctQuestionCard({
  group,
  question,
  selected,
  revealed,
  gloss,
  numbered,
  promptHidden = false,
  onSelect,
}: BctQuestionCardProps) {
  const lettersOnly = !question.options
  const correct = selected === question.answer
  const legendId = `${question.question_id}-prompt`

  return (
    <section className="card bct-question" aria-labelledby={legendId}>
      <h2 id={legendId} className="bct-question__prompt">
        {numbered && (
          <span className="bct-question__number">{question.number}. </span>
        )}
        {promptHidden ? (
          <span className="count-label">질문은 음성으로만 나옵니다</span>
        ) : (
          <span lang="zh-CN">{question.prompt.zh}</span>
        )}
        {gloss && !promptHidden && <Gloss value={question.prompt} />}
      </h2>
      <div className={lettersOnly ? 'bct-options bct-options--letters' : 'bct-options'}>
        {optionsOf(group, question).map((option) => {
          const isAnswer = revealed && option.key === question.answer
          const isWrongPick = revealed && option.key === selected && !correct
          return (
            <button
              key={option.key}
              type="button"
              className={[
                'bct-option',
                isAnswer && 'bct-option--answer',
                isWrongPick && 'bct-option--wrong',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-pressed={selected === option.key}
              disabled={revealed}
              onClick={() => onSelect(option.key)}
            >
              <strong>{option.key}</strong>
              {!lettersOnly && (
                <span>
                  <span lang="zh-CN">{option.zh}</span>
                  {gloss && <Gloss value={option} />}
                </span>
              )}
              {isAnswer && <span className="bct-option__mark">✓ 정답</span>}
              {isWrongPick && <span className="bct-option__mark">✗ 내 답</span>}
            </button>
          )
        })}
      </div>
      {revealed && (
        <div className="bct-explanation" role="status">
          <p>
            <strong>
              {correct ? '맞았습니다' : `${selected ? '틀렸습니다' : '답하지 않음'} · 정답 ${question.answer}`}
            </strong>{' '}
            <span className="count-label">{question.skill}</span>
          </p>
          <PickedNote id={question.question_id} picked={correct ? '' : selected} />
          <p>{question.explanation}</p>
          <SolvingSteps id={question.question_id} />
          <OtherNotes
            id={question.question_id}
            keys={optionsOf(group, question).map((option) => option.key)}
            picked={selected}
          />
        </div>
      )}
    </section>
  )
}
