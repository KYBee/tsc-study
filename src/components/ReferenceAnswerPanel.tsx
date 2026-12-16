import type { ReferenceAnswer } from '../data/referenceAnswers'

interface ReferenceAnswerPanelProps {
  answer?: ReferenceAnswer
  className?: string
}

export function ReferenceAnswerPanel({
  answer,
  className = 'card guide-details reference-answer-panel',
}: ReferenceAnswerPanelProps) {
  if (!answer) return null
  return (
    <details className={className}>
      <summary>
        <h2>참고 답안</h2>
      </summary>
      <p className="source-context">
        이 프로젝트에서 직접 쓴 검수 전 답안입니다. 공식 정답이나 등급 보장이
        아닙니다. 구조와 표현을 참고하고, 내용은 내 상황에 맞게 바꿔 말하세요.
      </p>
      <ol className="reference-answer-segments" aria-label="참고 답안 구조">
        {answer.structure_segments.map((segment, index) => (
          <li key={`${index}-${segment.label}`}>
            <span className="language-label">{segment.label}</span>
            <p className="language-zh" lang="zh-CN">
              {segment.content}
            </p>
          </li>
        ))}
      </ol>
      <details className="reference-answer-extra">
        <summary>참고 답안 병음</summary>
        <p className="language-pinyin">{answer.answer_pinyin}</p>
      </details>
      <details className="reference-answer-extra">
        <summary>참고 답안 한국어 해석</summary>
        <p className="language-ko" lang="ko">
          {answer.answer_ko}
        </p>
      </details>
      <button
        className="text-button"
        type="button"
        onClick={() => void navigator.clipboard?.writeText(answer.answer_zh)}
      >
        참고 답안 복사
      </button>
    </details>
  )
}
