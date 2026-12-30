import { z } from 'zod'

import mistakesJson from '../../data/working/lecture-review-v1/mistakes.json'
import questionsJson from '../../data/working/lecture-review-v1/questions.json'
import sourceReferencesJson from '../../data/working/lecture-review-v1/source-references.json'
import sourcesJson from '../../data/working/lecture-review-v1/sources.json'
import type { Question, Source, SourceReference } from '../domain/entities'
import {
  questionSchema,
  sourceReferenceSchema,
  sourceSchema,
} from '../domain/validation'

// Material collected by re-reading the lecture videos and documents. It stays
// apart from the workbook fixtures, whose exact contents are hash-checked, and
// nothing in it has been reviewed by a native speaker or the instructor.
export const LECTURE_QUESTION_TAG = '강의 보강'

const lectureMistakeSchema = z
  .object({
    lecture_mistake_id: z.string().min(1),
    category: z.string().min(1),
    wrong_zh: z.string().min(1),
    correct_zh: z.string().min(1),
    correct_pinyin: z.string().min(1),
    correct_ko: z.string().min(1),
    reason: z.string().min(1),
    source_kind: z.literal('instructor'),
    source_reference_ids: z.array(z.string().min(1)).min(1),
    adaptation_note: z.string(),
    mistake_status: z.literal('review_needed'),
  })
  .strict()

export type LectureMistake = z.infer<typeof lectureMistakeSchema>

export interface LectureReview {
  questions: Question[]
  mistakes: LectureMistake[]
  sources: Source[]
  sourceReferences: SourceReference[]
}

const ensureUnique = (label: string, ids: string[]) => {
  if (new Set(ids).size !== ids.length) {
    throw new Error(`LectureReview: duplicate ${label}`)
  }
}

export function parseLectureReview(input: {
  questions: unknown
  mistakes: unknown
  sources: unknown
  sourceReferences: unknown
}): LectureReview {
  const review: LectureReview = {
    questions: z.array(questionSchema).parse(input.questions) as Question[],
    mistakes: z.array(lectureMistakeSchema).parse(input.mistakes),
    sources: z.array(sourceSchema).parse(input.sources) as Source[],
    sourceReferences: z
      .array(sourceReferenceSchema)
      .parse(input.sourceReferences) as SourceReference[],
  }

  ensureUnique('question', review.questions.map((item) => item.question_id))
  ensureUnique('mistake', review.mistakes.map((item) => item.lecture_mistake_id))
  ensureUnique('source', review.sources.map((item) => item.source_id))
  ensureUnique(
    'source reference',
    review.sourceReferences.map((item) => item.source_reference_id),
  )

  const sourceIds = new Set(review.sources.map((item) => item.source_id))
  for (const reference of review.sourceReferences) {
    if (!sourceIds.has(reference.source_id)) {
      throw new Error(
        `LectureReview: unknown source ${reference.source_id}`,
      )
    }
  }
  const hasReference = (type: 'question' | 'correction', id: string) =>
    review.sourceReferences.some(
      (item) => item.target_type === type && item.target_id === id,
    )
  for (const question of review.questions) {
    if (!hasReference('question', question.question_id)) {
      throw new Error(`LectureReview: ${question.question_id} has no source`)
    }
  }
  for (const mistake of review.mistakes) {
    if (!hasReference('correction', mistake.lecture_mistake_id)) {
      throw new Error(`LectureReview: ${mistake.lecture_mistake_id} has no source`)
    }
  }
  return review
}

let cachedReview: LectureReview | undefined

export function loadLectureReview(): LectureReview {
  cachedReview ??= parseLectureReview({
    questions: questionsJson,
    mistakes: mistakesJson,
    sources: sourcesJson,
    sourceReferences: sourceReferencesJson,
  })
  return cachedReview
}

export const isLectureQuestion = (question: Question) =>
  question.tags?.includes(LECTURE_QUESTION_TAG) ?? false
