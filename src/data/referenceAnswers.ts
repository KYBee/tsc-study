import { z } from 'zod'

import lectureReferenceAnswersJson from '../../data/working/lecture-review-v1/reference-answers.json'
import referenceAnswersJson from '../../data/working/reference-answers-v1/reference-answers.json'

// Reference answers are written inside this project and have not been reviewed
// by a native speaker or a TSC instructor. They stay in their own working
// dataset so that the source fixtures keep saying "no ModelAnswer", and the UI
// always labels them as unreviewed reference material.
export const referenceAnswerSchema = z
  .object({
    reference_answer_id: z.string().min(1),
    target_type: z.enum(['question', 'visual_set']),
    target_id: z.string().min(1),
    part: z.union([
      z.literal(1),
      z.literal(3),
      z.literal(4),
      z.literal(5),
      z.literal(6),
      z.literal(7),
    ]),
    answer_zh: z.string().min(1),
    answer_pinyin: z.string().min(1),
    answer_ko: z.string().min(1),
    structure_segments: z
      .array(
        z
          .object({ label: z.string().min(1), content: z.string().min(1) })
          .strict(),
      )
      .min(1),
    answer_status: z.literal('review_needed'),
    provenance_kind: z.literal('project_created'),
    review_notes: z.string().min(1),
  })
  .strict()

export type ReferenceAnswer = z.infer<typeof referenceAnswerSchema>
export type ReferenceAnswerTargetType = ReferenceAnswer['target_type']

export function parseReferenceAnswers(input: unknown): ReferenceAnswer[] {
  const answers = z.array(referenceAnswerSchema).parse(input)
  const seen = new Set<string>()
  for (const answer of answers) {
    const key = `${answer.target_type}:${answer.target_id}`
    if (seen.has(key)) {
      throw new Error(`ReferenceAnswer: duplicate target ${key}`)
    }
    seen.add(key)
    const joined = answer.structure_segments
      .map((segment) => segment.content)
      .join('')
    if (joined !== answer.answer_zh) {
      throw new Error(
        `ReferenceAnswer ${answer.reference_answer_id}: segments do not match answer_zh`,
      )
    }
  }
  return answers
}

let cachedIndex: Map<string, ReferenceAnswer> | undefined

export function loadReferenceAnswers(): ReferenceAnswer[] {
  return [...referenceAnswerIndex().values()]
}

function referenceAnswerIndex() {
  if (!cachedIndex) {
    cachedIndex = new Map(
      parseReferenceAnswers([
        ...referenceAnswersJson,
        ...lectureReferenceAnswersJson,
      ]).map((answer) => [
        `${answer.target_type}:${answer.target_id}`,
        answer,
      ]),
    )
  }
  return cachedIndex
}

export function findReferenceAnswer(
  targetType: ReferenceAnswerTargetType,
  targetId: string,
): ReferenceAnswer | undefined {
  return referenceAnswerIndex().get(`${targetType}:${targetId}`)
}
