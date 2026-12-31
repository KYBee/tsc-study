import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'

import { Icon } from '../../components/Icon'
import { findQuestion, findWord, sectionName, sectionOf } from '../bct/bctContent'
import {
  addDays,
  advanceSession,
  dateKey,
  dueWordCount,
  markSpoken,
  shouldSpeedUp,
  streakOf,
  type ItemResult,
  type Session,
  type StudyState,
} from '../bct/bctStudy'
import { GroupPractice } from '../bct/GroupPractice'
import { ExamChip } from './ExamChip'
import { itemInfo } from './itemInfo'
import { TscCard } from './TscCard'
import { TSC_KINDS, findTscItem } from './tscDaily'
import { useStudy } from './useStudy'
import { WordCard } from '../bct/WordCard'

function Finished({
  session,
  state,
  onSpeedUp,
}: {
  session: Session
  state: StudyState
  onSpeedUp: () => void
}) {
  const today = dateKey(new Date())
  const words = dueWordCount(state, addDays(today, 1))
  const daily =
    session.plan === 'daily' && Boolean(state.daily?.items.some((item) => item.kind === 'tsc'))
  const missedQuestions = session.missed.flatMap((id) => findQuestion(id) ?? [])
  const missedTsc = session.missed.flatMap((id) => findTscItem(id) ?? [])
  const missedWords = session.missed.flatMap((id) => findWord(id) ?? [])

  return (
    <div className="page">
      <header className="hero hero--compact">
        <p className="eyebrow">{streakOf(state, today)}일째</p>
        <h1>끝났습니다</h1>
      </header>
      <section className="card" aria-label="결과">
        <p className="bct-score">
          {session.right} / {session.total}
        </p>
        <p>
          약 {Math.max(1, Math.round(session.seconds / 60))}분 공부했습니다.
          {words > 0 && ` 내일 복습할 단어는 ${words}개입니다.`}
        </p>
      </section>
      {shouldSpeedUp(state) && (
        <section className="card" aria-label="듣기 속도">
          <p>최근 듣기 10문제 중 8문제 이상 맞혔습니다. 속도를 한 단계 올려 볼까요?</p>
          <button type="button" className="secondary-button" onClick={onSpeedUp}>
            속도 올리기
          </button>
        </section>
      )}
      {session.missed.length > 0 && (
        <section className="card" aria-label="틀린 것">
          <h2>틀린 것</h2>
          <p>문제는 오답노트에 담기고, 단어는 내일 다시 나옵니다.</p>
          <ul className="bct-facts">
            {missedWords.map((word) => (
              <li key={word.word_id}>
                <span lang="zh-CN">{word.zh}</span> {word.ko}
              </li>
            ))}
            {missedTsc.map((item) => (
              <li key={item.item_id}>
                TSC {TSC_KINDS[item.kind].name}:{' '}
                {item.text.zh ? <span lang="zh-CN">{item.text.zh}</span> : item.text.ko}
              </li>
            ))}
            {missedQuestions.map(({ group, question }) => (
              <li key={question.question_id}>
                {sectionName(sectionOf(group))}: <span lang="zh-CN">{question.prompt.zh}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {daily && (
        <Link className="primary-button full-width with-icon" to="/today/speak">
          <Icon name="mic" />
          오늘 문장 말해 보기
        </Link>
      )}
      <Link className={`${daily ? 'secondary' : 'primary'}-button full-width`} to="/today">
        확인
      </Link>
    </div>
  )
}

export function SessionScreen() {
  const { state, update } = useStudy()
  // The answer is saved at once; the finished item stays on screen until "다음".
  const [shown, setShown] = useState<{ index: number; done: boolean }>(() => ({
    index: state.session?.index ?? 0,
    done: false,
  }))
  // The record before the last judged word, to take a mistaken tap back.
  const [before, setBefore] = useState<StudyState | null>(null)
  const session = state.session
  if (!session) return <Navigate replace to="/today" />

  const item = session.items[shown.index]
  if (!item) {
    return (
      <Finished
        session={session}
        state={state}
        onSpeedUp={() =>
          update((current) => ({ ...current, rate: current.rate < 1 ? 1 : 1.2 }))
        }
      />
    )
  }

  const next = () => {
    setShown({ index: shown.index + 1, done: false })
    window.scrollTo?.(0, 0)
  }
  const undo = () => {
    if (!before) return
    update((current) => (current.log.length === before.log.length + 1 ? before : current))
    setShown({ index: shown.index - 1, done: false })
    setBefore(null)
  }
  const finish = (result: ItemResult) => {
    const today = dateKey(new Date())
    setBefore(item.kind === 'word' && item.mode === 'card' ? state : null)
    update((current) =>
      current.session?.index === shown.index ? advanceSession(current, result, today) : current,
    )
    // Judging a word is the last step of its card, so the next one follows at once.
    if (item.kind === 'word' && item.mode === 'card') next()
    else setShown({ index: shown.index, done: true })
  }
  const found = item.kind === 'question' ? findQuestion(item.id) : undefined
  const tsc = item.kind === 'tsc' ? findTscItem(item.id) : undefined
  const word = item.kind === 'word' ? findWord(item.id) : undefined

  // Questions answered in the widget or before a break count toward the day's four.
  const total =
    session.plan === 'daily' && state.daily
      ? Math.max(state.daily.items.length, session.items.length)
      : session.items.length
  const position = total - session.items.length + shown.index

  return (
    <div className="page bct-session">
      <header className="bct-session__bar">
        <Link className="text-link" to="/today">
          나가기
        </Link>
        <progress
          aria-label="진행"
          value={position + (shown.done ? 1 : 0)}
          max={total}
        />
        <span>
          {position + 1}/{total}
        </span>
      </header>
      <h1 className="bct-session__title">
        <ExamChip id={item.id} />
        {itemInfo(item.id)?.name ?? '단어'}
        {before && (
          <button type="button" className="text-button bct-session__undo" onClick={undo}>
            되돌리기
          </button>
        )}
      </h1>
      {found && (
        <GroupPractice
          key={shown.index}
          group={found.group}
          questions={[found.question]}
          rate={state.rate}
          onRateChange={(rate) => update((current) => ({ ...current, rate }))}
          onFinish={finish}
        />
      )}
      {tsc && (
        <TscCard
          key={shown.index}
          item={tsc}
          onFinish={finish}
          onSpoken={() =>
            update((current) => markSpoken(current, tsc.item_id, dateKey(new Date())))
          }
        />
      )}
      {word && item.kind === 'word' && (
        <WordCard key={shown.index} word={word} mode={item.mode} onFinish={finish} />
      )}
      {shown.done && (
        <div className="bct-session__next">
          <button type="button" className="primary-button full-width" onClick={next}>
            {shown.index + 1 < session.items.length ? '다음' : '결과 보기'}
          </button>
        </div>
      )}
    </div>
  )
}
