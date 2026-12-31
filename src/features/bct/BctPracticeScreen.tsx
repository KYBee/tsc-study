import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'

import { BCT_SECTIONS, groupsOf } from './bctContent'
import { dateKey, recordAnswers } from './bctStudy'
import { GroupPractice } from './GroupPractice'
import { useStudy } from '../today/useStudy'

export function BctPracticeScreen() {
  const { section: sectionId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const [attempt, setAttempt] = useState(0)
  const { state, update } = useStudy()
  const section = BCT_SECTIONS.find((item) => item.id === sectionId)

  if (!section) {
    return (
      <div className="page">
        <h1>없는 연습입니다</h1>
        <Link className="text-link" to="/bct">
          골라 풀기로 돌아가기
        </Link>
      </div>
    )
  }

  const groups = groupsOf(section.id)
  const index = Math.max(
    0,
    groups.findIndex((group) => group.group_id === params.get('group')),
  )
  const group = groups[index]
  const move = (next: number) => {
    setParams({ group: groups[next].group_id }, { replace: true })
    window.scrollTo?.(0, 0)
  }

  return (
    <div className="page">
      <header className="page-header page-header--compact">
        <Link className="back-link" to="/bct">
          ← 골라 풀기
        </Link>
        <p className="eyebrow">
          {index + 1} / {groups.length}
        </p>
        <h1>{section.name}</h1>
        <p>{section.tip}</p>
      </header>
      <GroupPractice
        key={`${group.group_id}-${attempt}`}
        group={group}
        questions={group.questions}
        rate={state.rate}
        onRateChange={(rate) => update((current) => ({ ...current, rate }))}
        onFinish={(result) =>
          update((current) => recordAnswers(current, result, dateKey(new Date())))
        }
      />
      <div className="bct-pager">
        <button
          type="button"
          className="secondary-button"
          disabled={index === 0}
          onClick={() => move(index - 1)}
        >
          이전
        </button>
        <button
          type="button"
          className="secondary-button"
          onClick={() => setAttempt((value) => value + 1)}
        >
          다시 풀기
        </button>
        <button
          type="button"
          className="primary-button"
          disabled={index === groups.length - 1}
          onClick={() => move(index + 1)}
        >
          다음
        </button>
      </div>
    </div>
  )
}
