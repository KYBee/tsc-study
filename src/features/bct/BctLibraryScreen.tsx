import { Link } from 'react-router-dom'

import { BCT_SECTIONS, BCT_WORDS, allGroups, groupsOf, personalQuestionCount, type BctQuestion } from './bctContent'
import { useStudy } from '../today/useStudy'

export function BctLibraryScreen() {
  const { state } = useStudy()
  const questionCount = allGroups().reduce((sum, group) => sum + group.questions.length, 0)
  const personal = personalQuestionCount()
  const seenWords = BCT_WORDS.filter((word) => state.cards[word.word_id]).length

  return (
    <div className="page">
      <header className="hero hero--compact">
        <p className="eyebrow">골라 풀기</p>
        <h1>문제 {questionCount}개</h1>
        <p>더 하고 싶은 유형만 골라서 풉니다.</p>
      </header>
      <ul className="card-list">
        {BCT_SECTIONS.map((section) => {
          const groups = groupsOf(section.id)
          const questions = groups.flatMap((group) => group.questions)
          const isSolved = (question: BctQuestion) => Boolean(state.cards[question.question_id])
          const next = groups.find((group) => !group.questions.every(isSolved)) ?? groups[0]
          return (
            <li key={section.id} className="part-card">
              <Link
                className="part-card__link"
                to={`/bct/practice/${section.id}?group=${next.group_id}`}
              >
                <span className="part-card__body">
                  <strong>{section.name}</strong>
                  <small>{section.format}</small>
                  <small>
                    {questions.filter(isSolved).length} / {questions.length}문제
                  </small>
                </span>
                <span aria-hidden="true">›</span>
              </Link>
            </li>
          )
        })}
        <li className="part-card">
          <Link className="part-card__link" to="/bct/words">
            <span className="part-card__body">
              <strong>단어장</strong>
              <small>비즈니스 단어 {BCT_WORDS.length}개</small>
              <small>배운 단어 {seenWords}</small>
            </span>
            <span aria-hidden="true">›</span>
          </Link>
        </li>
      </ul>
      <p className="source-context">
        {personal > 0 && `이 중 ${personal}개는 불러온 문제입니다. `}
        기본 문제는 공식 기출이 아니라 공식 샘플의 형식과 난이도를 참고해 새로 만들었습니다. 병음과
        해석은 원어민 검수 전입니다.
      </p>
    </div>
  )
}
