import { useState } from 'react'

import { loadLectureReview } from '../../data/lectureReview'

const ALL = '전체'

export function LectureMistakes() {
  const { mistakes, sourceReferences } = loadLectureReview()
  const [category, setCategory] = useState(ALL)
  const categories = [ALL, ...new Set(mistakes.map((item) => item.category))]
  const visible = mistakes.filter(
    (item) => category === ALL || item.category === category,
  )

  return (
    <section aria-labelledby="lecture-mistakes-heading">
      <div className="section-heading">
        <h2 id="lecture-mistakes-heading">강의 오답노트</h2>
        <p className="count-label" aria-live="polite">{visible.length}개</p>
      </div>
      <p className="source-context">
        강의에서 교정된 표현을 정리한 검수 전 자료입니다. 틀린 문장을 먼저 소리
        내어 고쳐 본 뒤 정답을 확인하세요.
      </p>
      <div
        className="simple-filter-tabs lecture-mistake-filters"
        role="group"
        aria-label="강의 오답 유형"
      >
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            className="filter-chip"
            aria-pressed={category === item}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>
      <ul className="mistake-list" aria-label="강의 오답 목록">
        {visible.map((mistake) => (
          <li key={mistake.lecture_mistake_id} className="card mistake-card">
            <p className="eyebrow">{mistake.category}</p>
            <div className="mistake-comparison">
              <div>
                <span>틀린 표현</span>
                <del lang="zh-CN">{mistake.wrong_zh}</del>
              </div>
            </div>
            <details className="details-panel lecture-mistake-answer">
              <summary>고친 표현 보기</summary>
              <div className="mistake-comparison">
                <div>
                  <span>고친 표현</span>
                  <ins lang="zh-CN">{mistake.correct_zh}</ins>
                  <p className="language-pinyin">{mistake.correct_pinyin}</p>
                  <p className="language-ko">{mistake.correct_ko}</p>
                </div>
              </div>
              <p className="mistake-reason">
                <strong>왜 틀렸나요?</strong>
                {mistake.reason}
              </p>
              <p className="lecture-mistake-source">
                출처:{' '}
                {sourceReferences
                  .filter((item) =>
                    mistake.source_reference_ids.includes(item.source_reference_id),
                  )
                  .map((item) => item.source_locator)
                  .join(', ')}
                {mistake.adaptation_note && ` · ${mistake.adaptation_note}`}
              </p>
            </details>
          </li>
        ))}
      </ul>
    </section>
  )
}
