import { describe, expect, it } from 'vitest'

import { BCT_GROUPS } from '../bct/bctContent'
import { howToSolve } from './answerNotes'
import { TSC_ITEMS } from './tscDaily'
import { widgetItem } from './widgetPlan'

const ids = [
  ...BCT_GROUPS.flatMap((group) => group.questions.map((question) => question.question_id)),
  ...TSC_ITEMS.map((item) => item.item_id),
]

describe('how to solve', () => {
  it('is written for every question', () => {
    expect(ids.filter((id) => !howToSolve(id))).toEqual([])
  })

  it('quotes words that are in the question', () => {
    const sources = new Map<string, string>([
      ...BCT_GROUPS.flatMap((group) =>
        group.questions.map(
          (question) =>
            [question.question_id, JSON.stringify({ ...group, questions: question })] as const,
        ),
      ),
      ...TSC_ITEMS.map((item) => [item.item_id, JSON.stringify(item)] as const),
    ])
    for (const id of ids) {
      const clue = JSON.stringify(howToSolve(id)?.clue).slice(1, -1)
      expect(sources.get(id)?.includes(clue), `${id}: ${clue}`).toBe(true)
    }
  })

  it('reaches the widget', () => {
    const item = widgetItem({ kind: 'tsc', id: TSC_ITEMS[0].item_id })
    const note = item?.notes.find(({ name }) => name === '풀이')
    expect(note?.text).toContain(howToSolve(TSC_ITEMS[0].item_id)?.steps[0])
  })
})
