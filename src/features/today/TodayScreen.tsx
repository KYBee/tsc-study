import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { AnswerDetails } from './AnswerDetails'
import { ExamChip } from './ExamChip'
import { itemInfo } from './itemInfo'
import { Icon } from '../../components/Icon'
import { findWord } from '../bct/bctContent'
import {
  addDays,
  dailyAnswer,
  dailySet,
  dailyWords,
  daysBetween,
  isStudied,
  mistakesOf,
  spokenOn,
  startSession,
  streakOf,
  wordAnswer,
  type LogEntry,
  type SessionItem,
  type SessionPlan,
} from '../bct/bctStudy'
import { useStudy } from './useStudy'

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
const QUICK: Array<{ plan: SessionPlan; name: string; detail: string }> = [
  { plan: 'listening', name: '듣기', detail: '1문제' },
  { plan: 'reading', name: '읽기', detail: '1문제' },
  { plan: 'words', name: '단어', detail: '복습 퀴즈' },
]

function weekdayOf(key: string) {
  const [year, month, day] = key.split('-').map(Number)
  return WEEKDAYS[new Date(year, month - 1, day).getDay()]
}

function TodayRow({ item, answer }: { item: SessionItem; answer?: LogEntry }) {
  const name = (
    <>
      <ExamChip id={item.id} />
      <span>{itemInfo(item.id)?.name}</span>
    </>
  )
  if (!answer) {
    return (
      <li className="today-row">
        {name}
        <span className="today-row__state">아직</span>
      </li>
    )
  }
  return (
    <li>
      <details>
        <summary className="today-row">
          {name}
          <span
            className={`today-row__state today-row__state--${answer.ok ? 'right' : 'wrong'}`}
          >
            <Icon name={answer.ok ? 'check' : 'cross'} />
            {answer.ok ? '맞음' : '틀림'}
          </span>
        </summary>
        <AnswerDetails id={item.id} picked={answer.ok ? '' : answer.picked} />
      </details>
    </li>
  )
}

export function TodayScreen() {
  const navigate = useNavigate()
  const { state, today, update } = useStudy()
  const daily = useMemo(() => dailySet(state, today), [state, today])
  const left = daily.items.filter((item) => !dailyAnswer(state, item, today)).length
  const speakable = daily.items.filter((item) => item.kind === 'tsc')
  const spoken = speakable.filter((item) => spokenOn(state, today).includes(item.id)).length
  const mistakes = mistakesOf(state).length
  const words = dailyWords(state, today)
  const wordsLeft = words.filter((id) => !wordAnswer(state, id, today)).length
  const session = state.session
  const running =
    session?.plan === 'daily' &&
    state.daily?.date === today &&
    session.index < session.items.length &&
    session.items.length - session.index === left
  const studiedToday = isStudied(state, today)
  const streak = streakOf(state, today)
  const missedYesterday = !studiedToday && streak > 0 && !isStudied(state, addDays(today, -1))
  const daysLeft = state.examDate ? daysBetween(today, state.examDate) : null

  const start = (plan: SessionPlan) => {
    update((current) => startSession(current, plan, today))
    navigate('/today/session')
  }

  return (
    <div className="page">
      <header className="hero hero--compact">
        <p className="brand">
          <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" />
          <strong>짬짬중국어</strong>
          {daysLeft !== null && daysLeft >= 0 && <span>BCT까지 {daysLeft}일</span>}
        </p>
        <h1>{left === 0 ? '오늘 문제 끝' : `오늘의 ${daily.items.length}문제`}</h1>
      </header>

      <section className="card bct-today" aria-label="오늘의 문제">
        <ol className="today-list">
          {daily.items.map((item) => (
            <TodayRow key={item.id} item={item} answer={dailyAnswer(state, item, today)} />
          ))}
        </ol>
        {left > 0 ? (
          <button
            type="button"
            className="primary-button full-width"
            onClick={() => (running ? navigate('/today/session') : start('daily'))}
          >
            {left < daily.items.length ? `남은 ${left}문제 풀기` : '풀기'}
          </button>
        ) : (
          <>
            <p>문제를 누르면 해설이 보입니다. 내일은 새 문제가 나옵니다.</p>
            {speakable.length > 0 && (
              <Link className="primary-button full-width with-icon" to="/today/speak">
                <Icon name="mic" />
                {spoken === 0 ? '오늘 문장 말해 보기' : `말해 보기 ${spoken}/${speakable.length}`}
              </Link>
            )}
            {mistakes > 0 && (
              <Link className="secondary-button full-width" to="/today/mistakes">
                오답노트 {mistakes}개
              </Link>
            )}
            <Link className="secondary-button full-width" to="/today/record">
              오늘 푼 문제 보기
            </Link>
          </>
        )}
      </section>

      {words.length > 0 && (
        <section className="card" aria-labelledby="words-title">
          <div className="section-heading">
            <h2 id="words-title">오늘의 단어</h2>
            <span className="count-label">
              {words.length - wordsLeft}/{words.length}
            </span>
          </div>
          <p>오늘 문제에 나온 단어와 다시 볼 단어입니다.</p>
          {wordsLeft > 0 ? (
            <button
              type="button"
              className="secondary-button full-width"
              onClick={() => start('dailyWords')}
            >
              단어 {wordsLeft}개 외우기
            </button>
          ) : (
            <details className="today-words">
              <summary>오늘 단어 다시 보기</summary>
              <ul className="bct-facts">
                {words.flatMap((id) => {
                  const word = findWord(id)
                  return word
                    ? [
                        <li key={id}>
                          <span lang="zh-CN">{word.zh}</span> {word.pinyin} · {word.ko}
                        </li>,
                      ]
                    : []
                })}
              </ul>
            </details>
          )}
        </section>
      )}

      <section className="card bct-week" aria-label="이번 주 기록">
        <ol>
          {Array.from({ length: 7 }, (_, index) => addDays(today, index - 6)).map((key) => (
            <li key={key} className={key === today ? 'bct-week__today' : undefined}>
              <span>{weekdayOf(key)}</span>
              <span
                className={isStudied(state, key) ? 'bct-dot bct-dot--done' : 'bct-dot'}
                role="img"
                aria-label={isStudied(state, key) ? '공부함' : '기록 없음'}
              >
                {isStudied(state, key) ? '✓' : ''}
              </span>
            </li>
          ))}
        </ol>
        <p>
          {streak > 0 ? <strong>{streak}일째 이어 가는 중</strong> : '오늘이 첫날입니다'}
          {missedYesterday && ' · 어제 쉬었지만 오늘 하면 이어집니다'}
        </p>
      </section>

      {left === 0 && (
        <section aria-labelledby="quick-title">
          <h2 id="quick-title">더 풀고 싶을 때</h2>
          <div className="bct-quick">
            {QUICK.map((item) => (
              <button
                key={item.plan}
                type="button"
                className="secondary-button"
                onClick={() => start(item.plan)}
              >
                <strong>{item.name}</strong>
                <small>{item.detail}</small>
              </button>
            ))}
          </div>
        </section>
      )}

    </div>
  )
}
