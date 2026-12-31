import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { findQuestion } from '../bct/bctContent'
import { SLOTS, mistakesOf, slotOf, startSession, type Slot } from '../bct/bctStudy'
import { AnswerDetails } from './AnswerDetails'
import { ExamChip } from './ExamChip'
import { itemInfo } from './itemInfo'
import { findTscItem } from './tscDaily'
import { useStudy } from './useStudy'

const AT_ONCE = 10

function titleOf(id: string) {
  const text = findTscItem(id)?.text
  if (text) return text.zh ? { lang: 'zh-CN', text: text.zh } : { lang: 'ko', text: text.ko }
  const found = findQuestion(id)
  const opening = (found?.group.lines ?? found?.group.paragraphs)?.[0]?.zh
  return { lang: 'zh-CN', text: opening ?? found?.question.prompt.zh ?? '' }
}

export function MistakeNoteScreen() {
  const navigate = useNavigate()
  const { state, today, update } = useStudy()
  const [slot, setSlot] = useState<Slot | 'all'>('all')
  const all = mistakesOf(state)
  const shown = slot === 'all' ? all : all.filter((id) => slotOf(id) === slot)
  const missedOn = new Map(
    state.log.filter((entry) => !entry.ok).map((entry) => [entry.id, entry]),
  )
  const retry = (ids: string[]) => {
    update((current) => startSession(current, 'mistakes', today, ids))
    navigate('/today/session')
  }

  return (
    <div className="page">
      <header className="hero hero--compact">
        <p className="eyebrow">오답노트</p>
        <h1>틀린 문제 {all.length}개</h1>
      </header>
      {all.length === 0 ? (
        <p className="card">틀린 문제가 여기에 모입니다. 다시 풀어 맞히면 빠집니다.</p>
      ) : (
        <>
          <div className="simple-filter-tabs" role="group" aria-label="종류">
            {[{ id: 'all' as const, exam: '', name: '전체' }, ...SLOTS].map((item) => (
              <button
                key={item.id}
                type="button"
                className="filter-chip"
                aria-pressed={slot === item.id}
                onClick={() => setSlot(item.id)}
              >
                {`${item.exam} ${item.name}`.trim()}{' '}
                {item.id === 'all' ? all.length : all.filter((id) => slotOf(id) === item.id).length}
              </button>
            ))}
          </div>
          {shown.length > 0 ? (
            <button
              type="button"
              className="primary-button full-width"
              onClick={() => retry(shown.slice(0, AT_ONCE))}
            >
              {shown.length > AT_ONCE ? `최근 ${AT_ONCE}문제` : `${shown.length}문제`} 다시 풀기
            </button>
          ) : (
            <p className="card">이 종류에는 틀린 문제가 없습니다.</p>
          )}
          <ul className="card-list">
            {shown.map((id) => {
              const title = titleOf(id)
              const entry = missedOn.get(id)
              return (
                <li key={id} className="card mistake-item">
                  <div className="mistake-item__head">
                    <ExamChip id={id} />
                    <span>{itemInfo(id)?.name}</span>
                    {entry && (
                      <small>
                        {Number(entry.date.slice(5, 7))}월 {Number(entry.date.slice(8))}일
                      </small>
                    )}
                  </div>
                  <p className="mistake-item__title" lang={title.lang}>
                    {title.text}
                  </p>
                  <details>
                    <summary>정답과 해설</summary>
                    <AnswerDetails id={id} picked={entry?.picked} />
                  </details>
                  <button type="button" className="secondary-button" onClick={() => retry([id])}>
                    다시 풀기
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}
