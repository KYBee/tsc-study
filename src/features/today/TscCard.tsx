import { useEffect, useRef, useState } from 'react'

import { Gloss } from '../bct/BctMaterial'
import type { ItemResult } from '../bct/bctStudy'
import { SolvingSteps } from './SolvingSteps'
import { SpeakPractice } from './SpeakPractice'
import { TSC_KINDS, type TscItem } from './tscDaily'
import { OtherNotes, PickedNote } from './WrongNotes'

const secondsSince = (start: number) => (Date.now() - start) / 1000

export function TscCard({
  item,
  onFinish,
  onSpoken,
}: {
  item: TscItem
  onFinish: (result: ItemResult) => void
  onSpoken: () => void
}) {
  const [selected, setSelected] = useState('')
  const startedAt = useRef(0)
  useEffect(() => {
    startedAt.current = Date.now()
  }, [])
  const kind = TSC_KINDS[item.kind]
  const correct = selected === item.answer

  const select = (key: string) => {
    setSelected(key)
    onFinish({
      answers: [{ id: item.item_id, picked: key, ok: key === item.answer, skill: 'TSC' }],
      seconds: secondsSince(startedAt.current),
    })
  }

  return (
    <>
      <section className="card bct-question" aria-labelledby="tsc-prompt">
        <h2 id="tsc-prompt" className="count-label">
          {kind.prompt}
        </h2>
        {item.context && (
          <p>
            <span lang="zh-CN">{item.context}</span>
            {selected && item.context_ko && <small className="block">{item.context_ko}</small>}
          </p>
        )}
        <p className="bct-question__prompt">
          {item.text.zh ? <span lang="zh-CN">{item.text.zh}</span> : item.text.ko}
          {selected && item.text.zh && <Gloss value={item.text} />}
        </p>
        <div className="bct-options">
          {item.options.map((option) => {
            const isAnswer = Boolean(selected) && option.key === item.answer
            const isWrongPick = option.key === selected && !correct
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
                disabled={Boolean(selected)}
                onClick={() => select(option.key)}
              >
                <strong>{option.key}</strong>
                <span>
                  <span lang="zh-CN">{option.zh}</span>
                  {selected && option.ko && <Gloss value={option} />}
                </span>
                {isAnswer && <span className="bct-option__mark">✓ 정답</span>}
                {isWrongPick && <span className="bct-option__mark">✗ 내 답</span>}
              </button>
            )
          })}
        </div>
        {selected && (
          <div className="bct-explanation" role="status">
            <p>
              <strong>{correct ? '맞았습니다' : `틀렸습니다 · 정답 ${item.answer}`}</strong>
            </p>
            <PickedNote id={item.item_id} picked={correct ? '' : selected} />
            <p>{item.explanation}</p>
            <SolvingSteps id={item.item_id} />
            <OtherNotes
              id={item.item_id}
              keys={item.options.map((option) => option.key)}
              picked={selected}
            />
          </div>
        )}
      </section>
      {selected && <SpeakPractice item={item} onSpoken={onSpoken} />}
    </>
  )
}
