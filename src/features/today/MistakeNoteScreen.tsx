import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { SLOTS, mistakesOf, slotOf, solvedOf, startSession, type Slot } from '../bct/bctStudy'
import { AnswerDetails } from './AnswerDetails'
import { ExamChip } from './ExamChip'
import { itemInfo, titleOf } from './itemInfo'
import { useStudy } from './useStudy'

const AT_ONCE = 10
/** Solved questions pile up, so only the latest are drawn until asked for more. */
const PAGE = 20

export function MistakeNoteScreen() {
  const navigate = useNavigate()
  const { state, today, update } = useStudy()
  const [slot, setSlot] = useState<Slot | 'all'>('all')
  const [solved, setSolved] = useState(false)
  const [limit, setLimit] = useState(PAGE)
  const mistakes = mistakesOf(state)
  const right = solvedOf(state)
  const all = solved ? right : mistakes
  const matching = slot === 'all' ? all : all.filter((id) => slotOf(id) === slot)
  const shown = matching.slice(0, limit)
  const answeredOn = new Map(
    state.log.filter((entry) => entry.ok === solved).map((entry) => [entry.id, entry]),
  )
  const turnTo = (next: boolean) => {
    setSolved(next)
    setSlot('all')
    setLimit(PAGE)
  }
  const retry = (ids: string[]) => {
    update((current) => startSession(current, 'mistakes', today, ids))
    navigate('/today/session')
  }

  return (
    <div className="page">
      <header className="hero hero--compact">
        <p className="eyebrow">오답노트</p>
        <h1>{solved ? `맞힌 문제 ${right.length}개` : `틀린 문제 ${mistakes.length}개`}</h1>
      </header>
      <div className="know-buttons" role="group" aria-label="볼 문제">
        <button
          type="button"
          className="filter-chip"
          aria-pressed={!solved}
          onClick={() => turnTo(false)}
        >
          틀린 문제 {mistakes.length}
        </button>
        <button
          type="button"
          className="filter-chip"
          aria-pressed={solved}
          onClick={() => turnTo(true)}
        >
          맞힌 문제 {right.length}
        </button>
      </div>
      {all.length === 0 ? (
        <p className="card">
          {solved
            ? '맞힌 문제가 여기에 모입니다. 해설을 언제든 다시 볼 수 있습니다.'
            : '틀린 문제가 여기에 모입니다. 다시 풀어 맞히면 맞힌 문제로 옮겨 갑니다.'}
        </p>
      ) : (
        <>
          <div className="simple-filter-tabs" role="group" aria-label="종류">
            {[{ id: 'all' as const, exam: '', name: '전체' }, ...SLOTS].map((item) => (
              <button
                key={item.id}
                type="button"
                className="filter-chip"
                aria-pressed={slot === item.id}
                onClick={() => {
                  setSlot(item.id)
                  setLimit(PAGE)
                }}
              >
                {`${item.exam} ${item.name}`.trim()}{' '}
                {item.id === 'all' ? all.length : all.filter((id) => slotOf(id) === item.id).length}
              </button>
            ))}
          </div>
          {matching.length === 0 ? (
            <p className="card">이 종류에는 {solved ? '맞힌' : '틀린'} 문제가 없습니다.</p>
          ) : solved ? null : (
            <button
              type="button"
              className="primary-button full-width"
              onClick={() => retry(matching.slice(0, AT_ONCE))}
            >
              {matching.length > AT_ONCE ? `최근 ${AT_ONCE}문제` : `${matching.length}문제`} 다시
              풀기
            </button>
          )}
          <ul className="card-list">
            {shown.map((id) => {
              const title = titleOf(id)
              const entry = answeredOn.get(id)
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
                    <AnswerDetails id={id} picked={solved ? '' : entry?.picked} />
                  </details>
                  <button type="button" className="secondary-button" onClick={() => retry([id])}>
                    다시 풀기
                  </button>
                </li>
              )
            })}
          </ul>
          {matching.length > limit && (
            <button
              type="button"
              className="secondary-button full-width"
              onClick={() => setLimit(limit + PAGE)}
            >
              더 보기
            </button>
          )}
        </>
      )}
    </div>
  )
}
