import { describe, expect, it } from 'vitest'

import { loadPart7VisualFixture, loadTextPartsFixture } from './fixtureLoader'
import { loadLectureReview } from './lectureReview'
import {
  findReferenceAnswer,
  loadReferenceAnswers,
  parseReferenceAnswers,
} from './referenceAnswers'

const HANZI = /[一-鿿]/
const PUNCTUATION = '，。？！、：；'

describe('reference answers', () => {
  const textQuestions = [
    ...loadTextPartsFixture().questions,
    ...loadLectureReview().questions,
  ]
  const answers = loadReferenceAnswers()

  it('covers every text Part question and every Part 7 set exactly once', () => {
    const questionIds = textQuestions
      .map((question) => question.question_id)
      .sort()
    const setIds = loadPart7VisualFixture()
      .visualSets.map((set) => set.visual_set_id)
      .sort()

    expect(
      answers
        .filter((answer) => answer.target_type === 'question')
        .map((answer) => answer.target_id)
        .sort(),
    ).toEqual(questionIds)
    expect(
      answers
        .filter((answer) => answer.target_type === 'visual_set')
        .map((answer) => answer.target_id)
        .sort(),
    ).toEqual(setIds)
    expect(answers).toHaveLength(226)
  })

  it('keeps the part of each answer in line with its target', () => {
    const partByQuestion = new Map(
      textQuestions.map((question) => [
        question.question_id,
        question.part,
      ]),
    )
    for (const answer of answers) {
      expect(answer.part).toBe(
        answer.target_type === 'question'
          ? partByQuestion.get(answer.target_id)
          : 7,
      )
    }
  })

  it('marks every answer as project-created and not yet reviewed', () => {
    for (const answer of answers) {
      expect(answer.answer_status).toBe('review_needed')
      expect(answer.provenance_kind).toBe('project_created')
      expect(answer.review_notes).toContain('검수 전')
    }
  })

  it('uses only Chinese characters and Chinese punctuation in the answer text', () => {
    for (const answer of answers) {
      for (const char of answer.answer_zh) {
        expect(
          HANZI.test(char) || PUNCTUATION.includes(char),
          `${answer.reference_answer_id}: ${char}`,
        ).toBe(true)
      }
    }
  })

  it('aligns pinyin with the Chinese text, allowing merged erhua', () => {
    for (const answer of answers) {
      const tokens = answer.answer_pinyin.split(' ')
      const chars = [...answer.answer_zh]
      let tokenIndex = 0
      for (let index = 0; index < chars.length; index += 1) {
        const char = chars[index]
        const token = tokens[tokenIndex]
        if (PUNCTUATION.includes(char)) {
          expect(token, answer.reference_answer_id).toBe(char)
          tokenIndex += 1
          continue
        }
        expect(token, answer.reference_answer_id).toMatch(/^[a-züà-ǜ]+$/)
        // A merged erhua syllable such as "diǎnr" covers the character and 儿.
        if (chars[index + 1] === '儿' && token.endsWith('r') && token !== 'ér') {
          const next = tokens[tokenIndex + 1]
          if (next !== 'ér') index += 1
        }
        tokenIndex += 1
      }
      expect(tokenIndex, answer.reference_answer_id).toBe(tokens.length)
    }
  })

  it('finds an answer by target and returns nothing for other targets', () => {
    expect(findReferenceAnswer('question', 'P4-001')?.part).toBe(4)
    expect(findReferenceAnswer('visual_set', 'vs-P7-V01')?.part).toBe(7)
    expect(findReferenceAnswer('question', 'vs-P7-V01')).toBeUndefined()
    expect(findReferenceAnswer('question', 'P2-001')).toBeUndefined()
  })

  it('rejects duplicated targets and segments that drift from the answer', () => {
    const [first] = answers
    expect(() => parseReferenceAnswers([first, first])).toThrow(/duplicate/)
    expect(() =>
      parseReferenceAnswers([{ ...first, answer_zh: `${first.answer_zh}。` }]),
    ).toThrow(/segments/)
    expect(() =>
      parseReferenceAnswers([{ ...first, answer_status: 'approved' }]),
    ).toThrow()
  })
})
