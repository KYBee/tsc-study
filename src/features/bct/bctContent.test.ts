import { describe, expect, it } from 'vitest'

import {
  BCT_GROUPS,
  BCT_SECTIONS,
  BCT_THEMES,
  BCT_WORDS,
  groupsOf,
  optionsOf,
  type Trilingual,
} from './bctContent'

const questions = BCT_GROUPS.flatMap((group) => group.questions)
const hanzi = (value: string) => value.match(/[\u4e00-\u9fff]/g) ?? []
const vowelGroups = (value: string) => value.match(/[aāáǎàoōóǒòeēéěèiīíǐìuūúǔùüǘǚǜ]+/gi) ?? []

describe('BCT B content', () => {
  it('covers every part with unique question ids', () => {
    const counts = BCT_SECTIONS.map(
      (section) => groupsOf(section.id).flatMap((group) => group.questions).length,
    )
    expect(counts).toEqual([79, 45, 45, 70, 54, 30])
    expect(new Set(BCT_GROUPS.map((group) => group.group_id)).size).toBe(BCT_GROUPS.length)
    expect(new Set(questions.map((question) => question.question_id)).size).toBe(323)
  })

  it('has exactly one matching option for every answer and no repeated options', () => {
    for (const group of BCT_GROUPS) {
      for (const question of group.questions) {
        const options = optionsOf(group, question)
        expect(options.filter((option) => option.key === question.answer)).toHaveLength(1)
        expect(new Set(options.map((option) => option.zh)).size).toBe(options.length)
      }
    }
  })

  it('leaves two sentences unused in each fill-in text', () => {
    for (const group of groupsOf('R2').filter((item) => item.kind !== 'short')) {
      expect(group.shared_options).toHaveLength(7)
      expect(new Set(group.questions.map((question) => question.answer)).size).toBe(5)
      const body = group.paragraphs?.map((paragraph) => paragraph.zh).join('') ?? ''
      for (const question of group.questions) expect(body).toContain(`[${question.number}]`)
    }
  })

  it('has one blank in each short fill-in text', () => {
    const short = groupsOf('R2').filter((group) => group.kind === 'short')
    expect(short).toHaveLength(24)
    for (const group of short) {
      expect(group.questions).toHaveLength(1)
      expect(group.paragraphs?.map((paragraph) => paragraph.zh).join('')).toContain('[1]')
    }
  })

  it('gives pinyin for every Chinese text', () => {
    const texts: Trilingual[] = BCT_GROUPS.flatMap((group) => [
      ...(group.lines ?? []),
      ...(group.paragraphs ?? []),
      ...(group.materials ?? []),
      ...(group.shared_options ?? []),
      ...group.questions.flatMap((question) => [question.prompt, ...(question.options ?? [])]),
    ]).concat(BCT_WORDS, BCT_WORDS.map((word) => word.example))
    for (const text of texts) {
      const count = hanzi(text.zh).length
      expect(count === 0 || vowelGroups(text.pinyin).length > 0, text.zh).toBe(true)
      expect(vowelGroups(text.pinyin).length, text.zh).toBeLessThanOrEqual(count)
      expect(text.pinyin, text.zh).not.toMatch(/[\u4e00-\u9fff가-힣]/)
    }
  })

  it('has 20 unique words for each of 16 themes', () => {
    expect(BCT_THEMES).toHaveLength(16)
    for (const theme of BCT_THEMES) {
      expect(BCT_WORDS.filter((word) => word.theme === theme)).toHaveLength(20)
    }
    // The fill-in-the-blank card hides the word inside its own example.
    for (const word of BCT_WORDS) expect(word.example.zh, word.zh).toContain(word.zh)
    expect(new Set(BCT_WORDS.map((word) => word.zh)).size).toBe(BCT_WORDS.length)
  })
})
