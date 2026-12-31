import { progressOf, type Accuracy, type StudyState } from '../bct/bctStudy'

const percent = ({ right, total }: Accuracy) => Math.round((right / total) * 100)

export function ProgressCard({ state, today }: { state: StudyState; today: string }) {
  const { slots, done, count, words, thisWeek, lastWeek } = progressOf(state, today)
  const rows = [
    ...slots.map((slot) => ({ ...slot, name: `${slot.exam} ${slot.name}` })),
    { id: 'W', name: '단어', done: words.done, count: words.count, accuracy: null },
  ]
  return (
    <section className="card" aria-labelledby="progress-title">
      <h2 id="progress-title">진행률</h2>
      <p className="progress-total">
        <strong>{done}</strong> / {count}문제
      </p>
      <ul className="bct-bars">
        {rows.map((row) => (
          <li key={row.id}>
            <span>{row.name}</span>
            <span>
              {row.done}/{row.count}
              {row.accuracy && row.accuracy.total > 0 && (
                <strong> · 정답률 {percent(row.accuracy)}%</strong>
              )}
            </span>
            <span className="bct-bar" aria-hidden="true">
              <i style={{ width: `${(row.done / row.count) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
      {thisWeek.total > 0 && (
        <p className="progress-week">
          최근 7일 <strong>{percent(thisWeek)}%</strong> ({thisWeek.right}/{thisWeek.total})
          {lastWeek.total > 0 &&
            ` · 그 전 7일 ${percent(lastWeek)}% (${lastWeek.right}/${lastWeek.total})`}
        </p>
      )}
      <p className="progress-note">정답률은 문제를 처음 풀었을 때의 답으로 계산합니다.</p>
    </section>
  )
}
