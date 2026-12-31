import { useEffect, useRef, useState } from 'react'

import type { BctGroup, BctQuestion } from './bctContent'
import { ReadingMaterial, Transcript } from './BctMaterial'
import { BctQuestionCard } from './BctQuestionCard'
import type { ItemResult } from './bctStudy'
import { lineSpeech, speechLinesOf, useSpeech } from './useSpeech'

const RATES = [
  { value: 0.7, label: '느리게' },
  { value: 0.85, label: '조금 느리게' },
  { value: 1, label: '보통' },
  { value: 1.2, label: '빠르게' },
]

const secondsSince = (start: number) => (Date.now() - start) / 1000

interface GroupPracticeProps {
  group: BctGroup
  /** A daily set asks one question of a text at a time. */
  questions: BctQuestion[]
  rate: number
  onRateChange: (rate: number) => void
  /** Called once, when the last question is answered. */
  onFinish: (result: ItemResult) => void
}

export function GroupPractice({
  group,
  questions,
  rate,
  onRateChange,
  onFinish,
}: GroupPracticeProps) {
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [hint, setHint] = useState(false)
  const [scriptHidden, setScriptHidden] = useState(false)
  const { play, stop, playing, unavailable } = useSpeech()
  const startedAt = useRef(0)
  useEffect(() => {
    startedAt.current = Date.now()
  }, [])

  const listening = group.section === 'listening'
  const finished = questions.every((question) => answers[question.question_id])
  const missed = questions.some(
    (question) => finished && answers[question.question_id] !== question.answer,
  )

  const select = (questionId: string, key: string) => {
    if (answers[questionId]) return
    const next = { ...answers, [questionId]: key }
    setAnswers(next)
    if (questions.every((question) => next[question.question_id])) {
      onFinish({
        answers: questions.map((question) => ({
          id: question.question_id,
          picked: next[question.question_id],
          ok: next[question.question_id] === question.answer,
          skill: question.skill,
        })),
        seconds: secondsSince(startedAt.current),
      })
    }
  }

  return (
    <>
      {listening ? (
        <section className="card bct-player" aria-label="듣기">
          <button
            type="button"
            className="primary-button full-width"
            onClick={() => (playing ? stop() : void play(speechLinesOf(group, questions), rate))}
          >
            {playing ? '멈추기' : finished ? '다시 듣기' : '듣기'}
          </button>
          <div className="simple-filter-tabs" role="group" aria-label="읽는 속도">
            {RATES.map((item) => (
              <button
                key={item.value}
                type="button"
                className="filter-chip"
                aria-pressed={rate === item.value}
                onClick={() => {
                  stop()
                  onRateChange(item.value)
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          {unavailable && (
            <p className="notice" role="alert">
              중국어 음성을 재생하지 못했습니다. 기기 설정에서 중국어(간체) 음성을 추가하거나
              Chrome·Safari 최신 버전으로 열어 보세요. 대본을 보고 풀 수도 있습니다.
            </p>
          )}
          {finished || hint ? (
            <>
              {finished && (
                <p className="bct-train">
                  {missed
                    ? '못 들은 문장을 ▶로 다시 듣고 따라 말한 뒤, 대본을 가리고 한 번 더 들어 보세요.'
                    : '▶를 눌러 한 문장씩 따라 말해 보세요.'}
                </p>
              )}
              <Transcript
                group={group}
                hidden={scriptHidden}
                onPlay={(index) => void play(lineSpeech(group, index), rate)}
              />
              <button
                type="button"
                className="text-button"
                onClick={() => setScriptHidden(!scriptHidden)}
              >
                {scriptHidden ? '대본 보기' : '대본 가리기'}
              </button>
            </>
          ) : (
            <button type="button" className="text-button" onClick={() => setHint(true)}>
              대본 먼저 보기
            </button>
          )}
        </section>
      ) : (
        <section className="card" aria-label="읽기 자료">
          <ReadingMaterial group={group} gloss={finished || hint} />
          {!finished && (
            <button type="button" className="text-button" onClick={() => setHint(!hint)}>
              {hint ? '병음·뜻 숨기기' : '병음·뜻 보기'}
            </button>
          )}
        </section>
      )}
      {questions.map((question) => {
        const selected = answers[question.question_id]
        return (
          <BctQuestionCard
            key={question.question_id}
            group={group}
            question={question}
            selected={selected}
            revealed={Boolean(selected)}
            gloss={Boolean(selected) || hint}
            numbered={questions.length > 1}
            promptHidden={listening && !selected && !hint}
            onSelect={(key) => select(question.question_id, key)}
          />
        )
      })}
      {finished && questions.length > 1 && group.note && <p className="notice">{group.note}</p>}
    </>
  )
}
