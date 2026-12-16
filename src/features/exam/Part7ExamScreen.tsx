import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { useAppDependencies } from '../../app/dependencies'
import { useAsyncData } from '../../app/useAsyncData'
import { ErrorState } from '../../components/ErrorState'
import { LoadingState } from '../../components/LoadingState'
import { ReferenceAnswerPanel } from '../../components/ReferenceAnswerPanel'
import { findReferenceAnswer } from '../../data/referenceAnswers'
import { REVIEW_VISUAL_ASSETS_ENABLED } from '../../data/localVisualAssetUrl'
import type { RecallResult } from '../../domain/entities'
import { mapRecallResultToReviewStatus } from '../answer/part4AnswerDraft'
import { Part7VisualGallery } from '../part7/Part7VisualGallery'
import { StoryGuidePanel } from '../part7/StoryGuidePanel'
import { ExamStage } from './ExamStage'
import { PART7_EXAM_CONFIG } from './examSession'
import { createBrowserQuestionSpeechPlayer } from './questionSpeech'
import { useExamSession } from './useExamSession'

const RECALL_RESULTS: Array<{ value: RecallResult; label: string }> = [
  { value: 'could_not_say', label: '못 말함' },
  { value: 'used_keywords', label: '어느 정도 말함' },
  { value: 'almost', label: '거의 말함' },
  { value: 'memorized', label: '외워서 말함' },
]

const setNumber = (visualSetId: string) =>
  Number(visualSetId.match(/V(\d+)$/)?.[1] ?? 0)

export function Part7ExamScreen() {
  const { visualSetId = '' } = useParams()
  const { publicRepository, userRepository, questionSpeechPlayer } =
    useAppDependencies()
  const [message, setMessage] = useState('')
  const { data, error, loading } = useAsyncData(async () => {
    const visualSet = await publicRepository.getVisualSetById(visualSetId)
    if (!visualSet || visualSet.part !== 7) return undefined
    const [sets, assets, guide] = await Promise.all([
      publicRepository.listVisualSetsByPart(7),
      publicRepository.listVisualAssetsBySetId(visualSetId),
      publicRepository.getStoryGuideByVisualSetId(visualSetId),
    ])
    return { visualSet, sets, assets, guide }
  }, [publicRepository, visualSetId])
  const speechPlayer = useMemo(
    () => questionSpeechPlayer ?? createBrowserQuestionSpeechPlayer(),
    [questionSpeechPlayer],
  )
  const exam = useExamSession({
    config: PART7_EXAM_CONFIG,
    questionText: '',
    speechPlayer,
  })

  if (loading) return <LoadingState message="Part 7 실전 세트를 준비하는 중입니다" />
  if (error || !data) {
    return <ErrorState title="Part 7 실전 세트를 열 수 없습니다" message={visualSetId} />
  }
  if (!REVIEW_VISUAL_ASSETS_ENABLED) {
    return (
      <div className="page">
        <ErrorState
          title="그림 학습이 활성화되지 않았습니다"
          message="이 이미지 학습 자료는 현재 이 배포 환경에서 활성화되어 있지 않습니다."
          action={<Link className="primary-button" to="/">학습 홈</Link>}
        />
      </div>
    )
  }

  const number = setNumber(visualSetId)
  const index = data.sets.findIndex((item) => item.visual_set_id === visualSetId)
  const next = data.sets[index + 1]

  const recordRecall = async (result: RecallResult) => {
    const timestamp = new Date().toISOString()
    await userRepository.addRecallAttempt({
      recall_attempt_id: `ra-exam-${visualSetId}-${timestamp}`,
      question_id: visualSetId,
      target_type: 'visual_set',
      target_id: visualSetId,
      recall_mode: 'visual_only',
      result,
      attempted_at: timestamp,
    })
    await userRepository.upsertReviewState({
      review_state_id: `rs-visual-set-${visualSetId}`,
      target_type: 'visual_set',
      target_id: visualSetId,
      learning_status: mapRecallResultToReviewStatus(result),
      last_reviewed_at: timestamp,
    })
    setMessage('회상 결과와 복습 상태를 저장했습니다')
  }

  return (
    <div className="page exam-page">
      <header className="page-header">
        <Link className="back-link" to={`/parts/7/sets/${visualSetId}`}>
          ← 스토리 세트로 돌아가기
        </Link>
        <p className="eyebrow">PART 7 · 세트 {number}</p>
        <h1>Part 7 실전 모드</h1>
        <p>네 장의 그림을 보고 준비 30초 뒤 90초 동안 이야기합니다.</p>
      </header>
      <aside className="notice">
        진행 중에는 그림만 보고 말합니다. 이야기 흐름 자료는 종료 후 확인할 수 있습니다.
      </aside>
      <section className="card visual-set-main">
        <Part7VisualGallery assets={data.assets} setNumber={number} expandable />
      </section>
      <ExamStage state={exam.state} onStart={exam.start} />

      {exam.state.phase === 'finished' && (
        <>
          <section className="card">
            <StoryGuidePanel guide={data.guide} />
          </section>
          <ReferenceAnswerPanel
            answer={findReferenceAnswer('visual_set', visualSetId)}
          />
          <section className="card">
            <h2>스스로 말하기 결과</h2>
            <div className="status-button-group">
              {RECALL_RESULTS.map((result) => (
                <button
                  key={result.value}
                  type="button"
                  onClick={() => void recordRecall(result.value)}
                >
                  {result.label}
                </button>
              ))}
            </div>
          </section>
          {message && <p className="success-message" role="status">{message}</p>}
          <div className="button-row sticky-action">
            {next ? (
              <Link
                className="primary-button"
                to={`/parts/7/sets/${next.visual_set_id}/exam`}
              >
                다음 세트
              </Link>
            ) : (
              <Link className="primary-button" to="/parts/7">
                세트 목록으로
              </Link>
            )}
            <button className="secondary-button" type="button" onClick={exam.start}>
              같은 세트 다시 하기
            </button>
          </div>
        </>
      )}
    </div>
  )
}
