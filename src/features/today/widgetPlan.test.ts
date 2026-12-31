import { afterEach, describe, expect, it, vi } from 'vitest'

import { EMPTY_STATE, mistakesOf, setPerDay, startSession } from '../bct/bctStudy'
import type { AndroidApp } from './nativeApp'
import { loadStudy, mergeWidgetAnswers } from './useStudy'
import { WORD_KNOWN, buildWidgetPlan } from './widgetPlan'

const TODAY = '2026-12-30'

afterEach(() => {
  delete window.AndroidApp
  window.localStorage.clear()
})

describe('widget plan', () => {
  it('prepares four answerable questions a day without repeating one', () => {
    const plan = buildWidgetPlan(EMPTY_STATE, TODAY)
    expect(plan.days).toHaveLength(60)
    const items = plan.days.flatMap((day) => day.items)
    expect(new Set(items.map((item) => item.id)).size).toBe(240)
    for (const { items: set } of plan.days) {
      expect(set.map((item) => item.slot)).toEqual(['L', 'T1', 'R', 'T2'])
    }
    for (const item of items) {
      expect(item.options.map((option) => option.key)).toContain(item.answer)
      expect(item.options.every((option) => option.text)).toBe(true)
      expect(item.prompt).not.toBe('')
      if (item.slot === 'L') expect(item.speech.length).toBeGreaterThan(1)
      else expect(item.material.length).toBeGreaterThan(0)
      expect(item.tag).toMatch(item.slot.startsWith('T') ? /^TSC / : /^BCT /)
      expect(item.notes.map((note) => note.name)).toContain('왜')
      // A wrong pick is always explained, except where the reason already says it.
      for (const option of item.options) {
        const explained = option.key !== item.answer && !item.id.startsWith('TD-lm-')
        expect(Boolean(option.why), `${item.id} ${option.key}`).toBe(explained)
      }
    }
  })

  it('names the cells of a table instead of drawing columns', () => {
    const items = buildWidgetPlan(EMPTY_STATE, TODAY).days.flatMap((day) => day.items)
    const table = items.find((item) => item.material.some((text) => text.startsWith('**牡丹厅**')))
    expect(table?.material.join()).toContain('可容纳人数：20人')
    expect(items.flatMap((item) => item.material).join()).not.toContain(' | ')
  })

  it('prepares ten words a day', () => {
    for (const { words } of buildWidgetPlan(EMPTY_STATE, TODAY).days) {
      expect(new Set(words.map((word) => word.id)).size).toBe(10)
      for (const word of words) expect(word.pinyin && word.ko && word.example).toBeTruthy()
    }
  })

  it('follows the chosen number of questions', () => {
    let state = EMPTY_STATE
    for (const exam of ['BCT', 'TSC'] as const) state = setPerDay(state, exam, 10, TODAY)
    const plan = buildWidgetPlan(state, TODAY)
    for (const day of plan.days) expect(new Set(day.items.map(({ id }) => id)).size).toBe(20)
  })

  it('starts with the set that is open in the app', () => {
    const state = startSession(EMPTY_STATE, 'daily', TODAY)
    const [today] = buildWidgetPlan(state, TODAY, 1).days
    expect(today.items.map((item) => item.id)).toEqual(state.daily!.items.map((item) => item.id))
  })
})

describe('widget answers', () => {
  const plan = buildWidgetPlan(EMPTY_STATE, TODAY, 1).days[0]
  const wrong = plan.items[0].options.find((option) => option.key !== plan.items[0].answer)!.key
  const waiting = {
    answers: [
      { id: plan.items[0].id, picked: wrong, date: TODAY, seconds: 10 },
      { id: plan.items[1].id, picked: plan.items[1].answer, date: TODAY, seconds: 10 },
      { id: 'gone', picked: 'A', date: TODAY, seconds: 1 },
    ],
    set: { date: TODAY, ids: plan.items.map((item) => item.id) },
  }

  it('are recorded once, fill the mistake note and restart the running set', () => {
    const started = startSession(EMPTY_STATE, 'daily', TODAY)
    const state = mergeWidgetAnswers(started, waiting)
    expect(state.log.map((entry) => entry.ok)).toEqual([false, true])
    expect(mistakesOf(state)).toEqual([plan.items[0].id])
    expect(state.session).toBeNull()
    expect(mergeWidgetAnswers(state, waiting).log).toHaveLength(2)
    expect(buildWidgetPlan(state, TODAY, 2).answers).toHaveLength(2)
    expect(buildWidgetPlan(state, TODAY, 2).days[1].items[0].id).not.toBe(plan.items[0].id)
  })

  it('record words as known or not', () => {
    const [known, forgotten] = plan.words
    const state = mergeWidgetAnswers(EMPTY_STATE, {
      answers: [
        { id: known.id, picked: WORD_KNOWN, date: TODAY, seconds: 3 },
        { id: forgotten.id, picked: 'forget', date: TODAY, seconds: 3 },
      ],
      set: { ...waiting.set, words: plan.words.map((word) => word.id) },
    })
    expect(state.log.map((entry) => entry.ok)).toEqual([true, false])
    expect(state.words?.ids).toHaveLength(10)
    expect(mistakesOf(state)).toEqual([])
    const [today, tomorrow] = buildWidgetPlan(state, TODAY, 2).days
    expect(today.words.map((word) => word.id)).toEqual(plan.words.map((word) => word.id))
    expect(tomorrow.words[0].id).toBe(forgotten.id)
  })

  it('leave the widget only after the app has written them to its file', () => {
    const ackAnswers = vi.fn()
    const files = new Map<string, string>()
    let full = true
    window.AndroidApp = {
      takeAnswers: () => JSON.stringify(waiting),
      ackAnswers,
      personalQuestions: () => '',
      readRecord: (key: string) => files.get(key) ?? '',
      writeRecord: (key: string, text: string) => {
        if (!full) files.set(key, text)
        return !full
      },
    } as unknown as AndroidApp
    // A record from before the app kept its own file is taken over.
    window.localStorage.setItem(
      'tsc-study:bct-study:v2',
      JSON.stringify({ ...EMPTY_STATE, examDate: '2027-04-11' }),
    )
    loadStudy()
    expect(ackAnswers).not.toHaveBeenCalled()
    full = false
    expect(loadStudy().log).toHaveLength(2)
    expect(ackAnswers).toHaveBeenCalledWith(3)
    window.localStorage.clear()
    expect(loadStudy()).toMatchObject({ examDate: '2027-04-11', log: [{}, {}] })
  })
})
