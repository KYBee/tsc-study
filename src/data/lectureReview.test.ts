import { describe, expect, it } from 'vitest'

import { loadTextPartsFixture } from './fixtureLoader'
import {
  isLectureQuestion,
  loadLectureReview,
  parseLectureReview,
} from './lectureReview'
import { createPublicContentRepository } from './publicContentRepository'

const normalize = (value: string) => value.replace(/[^一-鿿]/g, '')
const syllables = (value: string) => value.match(/[a-zà-ǜü]+/g) ?? []

describe('lecture review content', () => {
  const review = loadLectureReview()

  it('adds only questions that the workbook fixture does not have', () => {
    const existing = loadTextPartsFixture().questions
    const ids = new Set(existing.map((item) => item.question_id))
    const texts = new Set(existing.map((item) => normalize(item.question_zh)))

    expect(review.questions).toHaveLength(21)
    for (const question of review.questions) {
      expect(ids.has(question.question_id), question.question_id).toBe(false)
      expect(texts.has(normalize(question.question_zh)), question.question_id).toBe(false)
      expect(question.question_id.startsWith(`P${question.part}-1`)).toBe(true)
      expect(question.question_status).toBe('raw')
      expect(isLectureQuestion(question)).toBe(true)
    }
    expect(existing.some(isLectureQuestion)).toBe(false)
  })

  it('gives every question and correction one pinyin syllable per character', () => {
    for (const question of review.questions) {
      expect(syllables(question.question_pinyin ?? ''), question.question_id)
        .toHaveLength(normalize(question.question_zh).length)
      expect(question.question_ko).toBeTruthy()
    }
    for (const mistake of review.mistakes) {
      expect(syllables(mistake.correct_pinyin), mistake.lecture_mistake_id)
        .toHaveLength(normalize(mistake.correct_zh).length)
    }
  })

  it('keeps mistakes distinct from their corrections', () => {
    expect(review.mistakes).toHaveLength(26)
    for (const mistake of review.mistakes) {
      expect(mistake.wrong_zh).not.toBe(mistake.correct_zh)
    }
  })

  it('serves lecture questions and their sources from the default repository', async () => {
    const repository = createPublicContentRepository()

    await expect(repository.getQuestionById('P3-101')).resolves.toMatchObject({
      question_zh: '我吃什么都可以，你点菜吧。',
    })
    await expect(
      repository.listSourceReferencesForTarget('question', 'P3-101'),
    ).resolves.toHaveLength(1)
  })

  it('rejects duplicate records and records without a source', () => {
    expect(() =>
      parseLectureReview({
        ...review,
        questions: [review.questions[0], review.questions[0]],
      }),
    ).toThrow(/duplicate question/)
    expect(() =>
      parseLectureReview({ ...review, sourceReferences: [] }),
    ).toThrow(/has no source/)
  })
})
