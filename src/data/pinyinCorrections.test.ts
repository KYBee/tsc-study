import { describe, expect, it } from 'vitest'

import {
  loadPart2VisualFixture,
  loadPart7VisualFixture,
  loadTextPartsFixture,
} from './fixtureLoader'
import { PINYIN_CORRECTIONS, applyPinyinCorrections } from './pinyinCorrections'

describe('pinyin corrections overlay', () => {
  it('applies every reviewed correction to a loaded fixture', () => {
    const text = loadTextPartsFixture()
    const part2 = loadPart2VisualFixture()
    const part7 = loadPart7VisualFixture()
    const loaded = new Map<string, string | undefined>()
    for (const question of [...text.questions, ...part7.questions]) {
      loaded.set(`question:${question.question_id}`, question.question_pinyin)
    }
    for (const visualQuestion of part2.visualQuestions) {
      loaded.set(
        `visual_question:${visualQuestion.visual_question_id}`,
        visualQuestion.question_pinyin,
      )
    }
    for (const answer of part2.modelAnswers) {
      loaded.set(`model_answer:${answer.answer_id}`, answer.answer_pinyin)
    }
    for (const expression of [
      ...text.learningExpressions,
      ...part2.learningExpressions,
      ...part7.learningExpressions,
    ]) {
      loaded.set(
        `learning_expression:${expression.expression_id}`,
        expression.language.pinyin,
      )
    }

    const stale = PINYIN_CORRECTIONS.filter((correction) => {
      const key = `${correction.target_type}:${correction.target_id}`
      // Part 2 canonical Questions are practised through VisualQuestions, and
      // expressions without a Part are not shipped in any app fixture.
      if (!loaded.has(key)) {
        return !/^(question:P2-|learning_expression:)/.test(key)
      }
      return loaded.get(key) !== correction.corrected
    })
    expect(stale).toEqual([])
  })

  it('reads polyphones, neutral tones and tone sandhi by word context', async () => {
    const questions = new Map(
      loadTextPartsFixture().questions.map((question) => [
        question.question_id,
        question.question_pinyin,
      ]),
    )
    expect(questions.get('P1-001')).toBe('nǐ jiào shén me míng zi ？')
    expect(questions.get('P3-064')).toContain('duō cháng shí jiān')
    expect(questions.get('P3-050')).toContain('dì yī míng')
    expect(questions.get('P6-014')).toContain('jiàng dī')
  })

  it('skips a correction when the fixture value is no longer the reviewed one', () => {
    const corrected = applyPinyinCorrections(
      {
        questions: [
          {
            ...loadTextPartsFixture().questions[0],
            question_id: 'P1-001',
            question_pinyin: 'changed upstream',
          },
        ],
      },
      [
        {
          target_type: 'question',
          target_id: 'P1-001',
          field: 'question_pinyin',
          text_zh: '你叫什么名字？',
          original: 'nǐ jiào shén me míng zì ？',
          corrected: 'nǐ jiào shén me míng zi ？',
          change_kind: 'corrected',
        },
      ],
    )
    expect(corrected.questions?.[0].question_pinyin).toBe('changed upstream')
  })
})
