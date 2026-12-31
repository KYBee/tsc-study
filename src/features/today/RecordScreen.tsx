import { useState } from 'react'
import { Link } from 'react-router-dom'

import {
  BCT_SECTIONS,
  findQuestion,
  findWord,
  sectionName,
  sectionOf,
} from '../bct/bctContent'
import {
  READING_TARGET_SECONDS,
  accuracyOf,
  addDays,
  isStudied,
  streakOf,
  weakSkills,
  type LogEntry,
  type StudyState,
} from '../bct/bctStudy'
import { TSC_KINDS, findTscItem, type TscItem } from './tscDaily'
import { ProgressCard } from './ProgressCard'
import { useStudy } from './useStudy'

function paceOf(state: StudyState, lastDay: string) {
  const days = Array.from({ length: 7 }, (_, index) => state.days[addDays(lastDay, -index)])
  const questions = days.reduce((sum, day) => sum + (day?.readQuestions ?? 0), 0)
  const seconds = days.reduce((sum, day) => sum + (day?.readSeconds ?? 0), 0)
  return questions >= 3 ? Math.round(seconds / questions) : null
}

function QuestionLink({ id, detail }: { id: string; detail: string }) {
  const tsc = findTscItem(id)
  if (tsc) return <TscReview item={tsc} detail={detail} />
  const found = findQuestion(id)
  if (!found) return null
  const { group, question } = found
  const opening = (group.lines ?? group.paragraphs)?.[0]?.zh.slice(0, 24)
  return (
    <li className="part-card">
      <Link
        className="part-card__link"
        to={`/bct/practice/${sectionOf(group)}?group=${group.group_id}`}
      >
        <span className="part-card__body">
          <strong lang="zh-CN">{question.prompt.zh}</strong>
          <small lang="zh-CN">{opening}…</small>
          <small>
            {sectionName(sectionOf(group))} · {detail}
          </small>
        </span>
        <span aria-hidden="true">›</span>
      </Link>
    </li>
  )
}

function TscReview({ item, detail }: { item: TscItem; detail: string }) {
  const right = item.options.find((option) => option.key === item.answer)
  return (
    <li className="card">
      <details>
        <summary>
          {item.text.zh ? <span lang="zh-CN">{item.text.zh}</span> : item.text.ko}
          <small className="today-detail">
            TSC {TSC_KINDS[item.kind].name} · {detail}
          </small>
        </summary>
        {item.text.zh && <p>{item.text.ko}</p>}
        <p>
          정답 {item.answer}. <span lang="zh-CN">{right?.zh}</span>
          {right?.pinyin && ` (${right.pinyin})`}
        </p>
        <p>{item.explanation}</p>
        <Link className="text-link" to={`/today/speak/${item.item_id}`}>
          말해 보기
        </Link>
      </details>
    </li>
  )
}

function describe(entry: LogEntry) {
  const answer = (findQuestion(entry.id)?.question ?? findTscItem(entry.id))?.answer
  return entry.ok ? `내 답 ${entry.picked}, 맞음` : `내 답 ${entry.picked}, 정답 ${answer}`
}

export function RecordScreen() {
  const { state, today } = useStudy()
  const [selected, setSelected] = useState(today)
  const entries = state.log.filter((entry) => entry.date === selected)
  const questions = entries.filter((entry) => entry.section !== 'W')
  const words = [...new Set(entries.filter((entry) => entry.section === 'W').map(({ id }) => id))]
  const skills = weakSkills(state)
  const pace = paceOf(state, today)
  const lastPace = paceOf(state, addDays(today, -7))

  return (
    <div className="page">
      <header className="hero hero--compact">
        <p className="eyebrow">기록</p>
        <h1>{streakOf(state, today)}일 연속</h1>
      </header>

      <ProgressCard state={state} today={today} />

      <section className="card" aria-labelledby="month-title">
        <h2 id="month-title">최근 4주</h2>
        <ol className="bct-month">
          {Array.from({ length: 28 }, (_, index) => addDays(today, index - 27)).map((key) => (
            <li key={key}>
              <button
                type="button"
                className={isStudied(state, key) ? 'bct-dot bct-dot--done' : 'bct-dot'}
                aria-pressed={selected === key}
                aria-label={`${key} ${isStudied(state, key) ? '공부함' : '기록 없음'}`}
                onClick={() => setSelected(key)}
              >
                {Number(key.slice(8))}
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="day-title">
        <h2 id="day-title">
          {Number(selected.slice(5, 7))}월 {Number(selected.slice(8))}일에 푼 문제{' '}
          {questions.length}개
        </h2>
        {questions.length === 0 && <p className="card">이날 푼 문제가 없습니다.</p>}
        <ul className="card-list">
          {questions.map((entry, index) => (
            <QuestionLink key={index} id={entry.id} detail={describe(entry)} />
          ))}
        </ul>
        {words.length > 0 && (
          <p className="card">
            단어:{' '}
            <span lang="zh-CN">
              {words
                .map((id) => findWord(id)?.zh)
                .filter(Boolean)
                .join('、')}
            </span>
          </p>
        )}
      </section>

      {BCT_SECTIONS.some((section) => accuracyOf(state, section.id) !== null) && (
        <section className="card" aria-labelledby="accuracy-title">
          <h2 id="accuracy-title">BCT 유형별 정답률</h2>
          <p>최근 20문제 기준입니다. 낮은 유형이 먼저 나옵니다.</p>
          <ul className="bct-bars">
            {BCT_SECTIONS.map((section) => {
              const accuracy = accuracyOf(state, section.id)
              return (
                <li key={section.id}>
                  <span>{section.name}</span>
                  <strong>
                    {accuracy === null ? '5문제부터 표시' : `${Math.round(accuracy * 100)}%`}
                  </strong>
                  <span className="bct-bar" aria-hidden="true">
                    <i style={{ width: `${(accuracy ?? 0) * 100}%` }} />
                  </span>
                </li>
              )
            })}
          </ul>
          {skills.length > 0 && (
            <p>
              자주 틀리는 질문:{' '}
              {skills
                .map((item) => `${item.skill}(${item.total - item.right}/${item.total})`)
                .join(', ')}
            </p>
          )}
          {pace !== null && (
            <p>
              읽기 문제당 {pace}초{lastPace !== null && ` (그 전 7일 ${lastPace}초)`}. 실제 시험은
              평균 {READING_TARGET_SECONDS}초이지만, 한 지문에 여러 문제가 나와서 여기보다 덜
              걸립니다.
            </p>
          )}
        </section>
      )}
    </div>
  )
}
