import { Link, useParams } from 'react-router-dom'

import { dailySet, markSpoken } from '../bct/bctStudy'
import { NotFoundScreen } from '../question/NotFoundScreen'
import { SpeakPractice } from './SpeakPractice'
import { TSC_KINDS, findTscItem } from './tscDaily'
import { useStudy } from './useStudy'

/** Opened from the widget and the record to say an answered question aloud. */
export function SpeakScreen() {
  const { today, update } = useStudy()
  const item = findTscItem(useParams().itemId ?? '')
  if (!item) return <NotFoundScreen />
  const right = item.options.find((option) => option.key === item.answer)!
  return (
    <div className="page">
      <header className="hero hero--compact">
        <p className="eyebrow">TSC {TSC_KINDS[item.kind].name}</p>
        <h1 lang="zh-CN">{item.kind === 'connective' ? item.text.zh.replace('＿＿', right.zh) : right.zh}</h1>
      </header>
      <SpeakPractice
        item={item}
        onSpoken={() => update((current) => markSpoken(current, item.item_id, today))}
      />
      <Link className="primary-button full-width" to="/today">
        오늘 문제로
      </Link>
    </div>
  )
}

/** Both TSC questions of the day, said from memory once the four are done. */
export function SpeakTodayScreen() {
  const { state, today, update } = useStudy()
  const items = dailySet(state, today).items.flatMap((item) => findTscItem(item.id) ?? [])
  return (
    <div className="page">
      <header className="hero hero--compact">
        <p className="eyebrow">TSC</p>
        <h1>오늘 문장 말해 보기</h1>
      </header>
      {items.map((item, index) => (
        <SpeakPractice
          key={item.item_id}
          item={item}
          title={`${index + 1}. ${TSC_KINDS[item.kind].name}`}
          onSpoken={() => update((current) => markSpoken(current, item.item_id, today))}
        />
      ))}
      <Link className="primary-button full-width" to="/today">
        오늘 문제로
      </Link>
    </div>
  )
}
