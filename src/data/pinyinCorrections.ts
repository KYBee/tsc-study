import pinyinCorrections from '../../data/working/quality-review-v1/pinyin-corrections.json'
import type {
  LearningExpression,
  ModelAnswer,
  Question,
  VisualQuestion,
} from '../domain/entities'

export type PinyinCorrectionTargetType =
  | 'question'
  | 'visual_question'
  | 'model_answer'
  | 'learning_expression'

export interface PinyinCorrection {
  target_type: PinyinCorrectionTargetType
  target_id: string
  field: string
  text_zh: string
  original: string
  corrected: string
  change_kind: 'corrected' | 'added'
}

export const PINYIN_CORRECTIONS = pinyinCorrections as PinyinCorrection[]

const indexByTarget = (corrections: readonly PinyinCorrection[]) => {
  const index = new Map<string, PinyinCorrection>()
  for (const correction of corrections) {
    index.set(`${correction.target_type}:${correction.target_id}`, correction)
  }
  return index
}

const DEFAULT_INDEX = indexByTarget(PINYIN_CORRECTIONS)

// A correction applies only while the fixture still holds the value that was
// reviewed. If the source pinyin changes later, the stale correction is skipped
// rather than overwriting newer data.
const resolve = (
  index: Map<string, PinyinCorrection>,
  targetType: PinyinCorrectionTargetType,
  targetId: string,
  current: string | undefined,
) => {
  const correction = index.get(`${targetType}:${targetId}`)
  if (!correction || (current ?? '') !== correction.original) return current
  return correction.corrected
}

export interface PinyinCorrectable {
  questions?: Question[]
  visualQuestions?: VisualQuestion[]
  modelAnswers?: ModelAnswer[]
  learningExpressions?: LearningExpression[]
}

export function applyPinyinCorrections<T extends PinyinCorrectable>(
  fixture: T,
  corrections: readonly PinyinCorrection[] = PINYIN_CORRECTIONS,
): T {
  const index =
    corrections === PINYIN_CORRECTIONS ? DEFAULT_INDEX : indexByTarget(corrections)
  const next: T = { ...fixture }

  if (fixture.questions) {
    next.questions = fixture.questions.map((question) => ({
      ...question,
      question_pinyin: resolve(
        index,
        'question',
        question.question_id,
        question.question_pinyin,
      ),
    }))
  }
  if (fixture.visualQuestions) {
    next.visualQuestions = fixture.visualQuestions.map((visualQuestion) => ({
      ...visualQuestion,
      question_pinyin: resolve(
        index,
        'visual_question',
        visualQuestion.visual_question_id,
        visualQuestion.question_pinyin,
      ),
    }))
  }
  if (fixture.modelAnswers) {
    next.modelAnswers = fixture.modelAnswers.map((answer) => ({
      ...answer,
      answer_pinyin: resolve(
        index,
        'model_answer',
        answer.answer_id,
        answer.answer_pinyin,
      ),
    }))
  }
  if (fixture.learningExpressions) {
    next.learningExpressions = fixture.learningExpressions.map((expression) => ({
      ...expression,
      language: {
        ...expression.language,
        pinyin: resolve(
          index,
          'learning_expression',
          expression.expression_id,
          expression.language.pinyin,
        ),
      },
    }))
  }

  return next
}
