import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { useAppDependencies } from '../../app/dependencies'
import { useAsyncData } from '../../app/useAsyncData'
import { ErrorState } from '../../components/ErrorState'
import { LanguageBlock } from '../../components/LanguageBlock'
import { LoadingState } from '../../components/LoadingState'
import { ReferenceAnswerPanel } from '../../components/ReferenceAnswerPanel'
import { findReferenceAnswer } from '../../data/referenceAnswers'
import type { Question, RecallResult } from '../../domain/entities'
import { mapRecallResultToReviewStatus } from '../answer/part4AnswerDraft'
import { ExamStage } from './ExamStage'
import {
  TEXT_EXAM_PART_SETTINGS,
  isTextExamPart,
  speechWatchdogMsFor,
  type TextExamPart,
} from './examSession'
import { createBrowserQuestionSpeechPlayer } from './questionSpeech'
import { useExamSession } from './useExamSession'

const RECALL_RESULTS: Array<{ value: RecallResult; label: string }> = [
  { value: 'could_not_say', label: '못 말함' },
  { value: 'used_keywords', label: '어느 정도 말함' },
  { value: 'almost', label: '거의 말함' },
  { value: 'memorized', label: '외워서 말함' },
]

export function QuestionExamScreen() {
  const { questionId = '' } = useParams()
  const { publicRepository } = useAppDependencies()
  const { data, error, loading } = useAsyncData(async () => {
    const question = await publicRepository.getQuestionById(questionId)
    if (!question || !isTextExamPart(question.part)) return undefined
    const questions = await publicRepository.listQuestionsByPart(question.part)
    return { question, questions, part: question.part }
  }, [publicRepository, questionId])

  if (loading) return <LoadingState message="실전 문제를 준비하는 중입니다" />
  if (error || !data) {
    return <ErrorState title="실전 문제를 찾을 수 없습니다" message={questionId} />
  }
  return <QuestionExamContent key={questionId} {...data} />
}

function QuestionExamContent({
  question,
  questions,
  part,
}: {
  question: Question
  questions: Question[]
  part: TextExamPart
}) {
  const setting = TEXT_EXAM_PART_SETTINGS[part]
  const { userRepository, questionSpeechPlayer } = useAppDependencies()
  const [message, setMessage] = useState('')
  const speechPlayer = useMemo(
    () => questionSpeechPlayer ?? createBrowserQuestionSpeechPlayer(),
    [questionSpeechPlayer],
  )
  const exam = useExamSession({
    config: setting.config,
    questionText: question.question_zh,
    speechPlayer,
    speechWatchdogMs: speechWatchdogMsFor(question.question_zh),
  })
  const running =
    exam.state.phase !== 'idle' && exam.state.phase !== 'finished'
  const questionIndex = questions.findIndex((item) => item.question_id === question.question_id)
  const nextQuestion = questions[questionIndex + 1]

  const recordRecall = async (result: RecallResult) => {
    const timestamp = new Date().toISOString()
    await userRepository.addRecallAttempt({
      recall_attempt_id: `ra-exam-${question.question_id}-${timestamp}`,
      question_id: question.question_id,
      target_type: 'question',
      target_id: question.question_id,
      recall_mode: 'question_only',
      result,
      attempted_at: timestamp,
    })
    await userRepository.upsertReviewState({
      review_state_id: `rs-question-${question.question_id}`,
      target_type: 'question',
      target_id: question.question_id,
      learning_status: mapRecallResultToReviewStatus(result),
      last_reviewed_at: timestamp,
    })
    setMessage('회상 결과와 복습 상태를 저장했습니다')
  }

  return (
    <div className="page exam-page">
      <header className="page-header">
        <Link className="back-link" to={`/questions/${question.question_id}`}>
          ← 학습 문제로 돌아가기
        </Link>
        <p className="eyebrow">PART {part} · {question.question_id}</p>
        <h1>Part {part} 실전 모드</h1>
        <p>{setting.description}</p>
      </header>
      <aside className="notice">
        {setting.showsQuestionText
          ? '실전 진행 중에는 질문을 중국어로만 표시합니다. 병음·한국어는 종료 후 확인할 수 있습니다.'
          : '실전 진행 중에는 질문 중국어·병음·한국어를 표시하지 않습니다.'}
      </aside>
      {setting.showsQuestionText && running && (
        <section className="card" aria-label="실전 질문">
          <p className="exam-question-text" lang="zh-CN">{question.question_zh}</p>
        </section>
      )}
      <ExamStage state={exam.state} onStart={exam.start} />

      {exam.state.phase === 'finished' && (
        <>
          <section className="card">
            <h2>문제 확인</h2>
            <LanguageBlock
              label={`Part ${part} 질문`}
              language={{
                zh: question.question_zh,
                pinyin: question.question_pinyin,
                ko: question.question_ko,
              }}
            />
            <button className="secondary-button" type="button" onClick={exam.replayQuestion}>
              연습용으로 질문 다시 듣기
            </button>
          </section>
          <ReferenceAnswerPanel
            answer={findReferenceAnswer('question', question.question_id)}
          />
          <section className="card">
            <h2>스스로 말하기 결과</h2>
            <div className="status-button-group">
              {RECALL_RESULTS.map((result) => (
                <button key={result.value} type="button" onClick={() => void recordRecall(result.value)}>
                  {result.label}
                </button>
              ))}
            </div>
          </section>
          {message && <p className="success-message" role="status">{message}</p>}
          <div className="button-row sticky-action">
            {nextQuestion && (
              <Link className="primary-button" to={`/questions/${nextQuestion.question_id}/exam`}>
                다음 문제
              </Link>
            )}
            <button className="secondary-button" type="button" onClick={exam.start}>
              같은 문제 다시 하기
            </button>
          </div>
        </>
      )}
    </div>
  )
}
