import { afterEach, describe, expect, it } from 'vitest'

import {
  BCT_WORDS,
  wordIdsOf,
  allGroups,
  findQuestion,
  groupsOf,
  sectionOf,
  setPersonalGroups,
  type BctGroup,
} from './bctContent'
import {
  EMPTY_STATE,
  addDays,
  advanceSession,
  buildItems,
  dailyAnswer,
  mistakesOf,
  solvedOf,
  progressOf,
  setPerDay,
  slotOf,
  recordAnswers,
  reviewCard,
  startSession,
  streakOf,
  dailyWords,
  setWordsPerDay,
  dailySet,
  type DayRecord,
  type LogEntry,
  type SessionItem,
  type StudyState,
} from './bctStudy'
import { TSC_BY_SLOT, TSC_ITEMS, findTscItem } from '../today/tscDaily'
import { buildReminder } from '../today/calendarReminder'

const TODAY = '2026-12-30'
const DAY: DayRecord = { sessions: 1, daily: 1, seconds: 60, readSeconds: 0, readQuestions: 0 }
const answer = (id: string, ok: boolean) => ({
  answers: [{ id, ok, picked: 'A', skill: '이유' }],
  seconds: 20,
})
const ids = (items: SessionItem[]) => items.map((item) => item.id)
const sections = (items: SessionItem[]) =>
  items.map((item) => sectionOf(findQuestion(item.id)!.group))
const studied = (...offsets: number[]): StudyState => ({
  ...EMPTY_STATE,
  days: Object.fromEntries(offsets.map((offset) => [addDays(TODAY, -offset), DAY])),
})

afterEach(() => setPersonalGroups([]))

describe('review schedule', () => {
  it('keeps a missed question in the note until it is corrected', () => {
    expect(reviewCard(undefined, true, TODAY, 'question')).toEqual({ box: 2, due: '' })
    const missed = reviewCard(undefined, false, TODAY, 'question')
    expect(missed).toEqual({ box: 0, due: '' })
    expect(reviewCard(missed, true, TODAY, 'question')).toEqual({ box: 2, due: '' })
  })

  it('widens the gap between word reviews', () => {
    expect(reviewCard(undefined, true, TODAY, 'word')).toEqual({ box: 1, due: '2026-12-31' })
    expect(reviewCard({ box: 5, due: TODAY }, true, TODAY, 'word').box).toBe(5)
  })

  it('does not push a card further away when it is repeated early', () => {
    const id = BCT_WORDS[0].word_id
    const once = recordAnswers(EMPTY_STATE, answer(id, true), TODAY)
    expect(recordAnswers(once, answer(id, true), TODAY).cards).toEqual(once.cards)
    expect(recordAnswers(once, answer(id, false), TODAY).cards[id].box).toBe(0)
  })
})

describe('daily questions', () => {
  it('gives one listening, one reading and two different TSC questions', () => {
    const items = buildItems(EMPTY_STATE, TODAY, 'daily')
    expect(items.map((item) => item.kind)).toEqual(['question', 'tsc', 'question', 'tsc'])
    expect(findQuestion(items[0].id)?.group.section).toBe('listening')
    expect(findQuestion(items[2].id)?.group.section).toBe('reading')
    expect(findTscItem(items[1].id)?.kind).not.toBe('connective')
    expect(findTscItem(items[3].id)?.kind).toBe('connective')
  })

  it('changes the number of questions at once and keeps the answered ones', () => {
    let state = startSession(EMPTY_STATE, 'daily', TODAY)
    const set = ids(state.daily!.items)
    state = recordAnswers(state, answer(set[0], true), TODAY)
    state = setPerDay(state, 'TSC', 5, TODAY)
    state = setPerDay(state, 'BCT', 0, TODAY)
    const items = ids(state.daily!.items)
    expect(items).toHaveLength(6)
    expect(items.slice(0, 3)).toEqual([set[0], set[1], set[3]])
    expect(new Set(items).size).toBe(6)
    expect(state.session).toBeNull()
    expect(ids(dailySet(state, addDays(TODAY, 1)).items)).toHaveLength(5)
    expect(setPerDay(state, 'TSC', 0, TODAY)).toBe(state)
  })

  it('balances the two kinds of an exam, over two days if the number is odd', () => {
    const state = setPerDay(EMPTY_STATE, 'BCT', 3, TODAY)
    const listening = [0, 1].map(
      (offset) =>
        ids(dailySet({ ...state, daily: null }, addDays(TODAY, offset)).items).filter(
          (id) => slotOf(id) === 'L',
        ).length,
    )
    expect(listening.sort()).toEqual([1, 2])
  })

  it('repeats the question answered longest ago once all were seen', () => {
    const [first, second, ...rest] = TSC_BY_SLOT.T2.map((item) => item.item_id)
    let state: StudyState = EMPTY_STATE
    for (const id of [first, second, ...rest, first]) {
      state = recordAnswers(state, answer(id, true), TODAY)
    }
    expect(ids(dailySet(state, addDays(TODAY, 1)).items)[3]).toBe(second)
  })

  it('counts progress and only first answers', () => {
    const [one, two] = TSC_BY_SLOT.T2.map((item) => item.item_id)
    let state = recordAnswers(EMPTY_STATE, answer(one, false), addDays(TODAY, -8))
    state = recordAnswers(state, answer(one, true), TODAY)
    state = recordAnswers(state, answer(two, true), TODAY)
    const progress = progressOf(state, TODAY)
    expect(progress.done).toBe(2)
    expect(progress.slots[3]).toMatchObject({
      id: 'T2',
      done: 2,
      count: 95,
      accuracy: { right: 1, total: 2 },
    })
    expect(progress.lastWeek).toEqual({ right: 0, total: 1 })
    expect(progress.thisWeek).toEqual({ right: 1, total: 1 })
  })

  it('keeps the set of the day and asks only what is left', () => {
    let state = startSession(EMPTY_STATE, 'daily', TODAY)
    const set = ids(state.daily!.items)
    state = recordAnswers(state, answer(set[1], false), TODAY)
    expect(ids(dailySet(state, TODAY).items)).toEqual(set)
    expect(ids(buildItems(state, TODAY, 'daily'))).toEqual([set[0], set[2], set[3]])
    expect(streakOf(state, TODAY)).toBe(1)
    expect(state.days[TODAY].daily).toBe(0)
    for (const id of [set[0], set[2], set[3]]) state = recordAnswers(state, answer(id, true), TODAY)
    expect(state.days[TODAY]).toMatchObject({ sessions: 1, daily: 1 })
    const tomorrow = ids(dailySet(state, addDays(TODAY, 1)).items)
    expect(tomorrow).toHaveLength(4)
    expect(tomorrow.filter((id) => set.includes(id))).toEqual([])
    expect(mistakesOf(state)).toEqual([set[1]])
    // Corrected on the same day, it leaves the note; the day's result stays as it was.
    const corrected = recordAnswers(state, answer(set[1], true), TODAY)
    expect(mistakesOf(corrected)).toEqual([])
    expect(dailyAnswer(corrected, state.daily!.items[1], TODAY)?.ok).toBe(false)
  })

  it('never repeats a question until its kind has been seen, and then goes on', () => {
    let state: StudyState = EMPTY_STATE
    let day = TODAY
    const seen = new Set<string>()
    const total = allGroups().flatMap((group) => group.questions).length + TSC_ITEMS.length
    for (let count = 0; count < 200; count += 1) {
      state = startSession(state, 'daily', day)
      const items = ids(state.daily!.items)
      expect(new Set(items).size).toBe(4)
      for (const id of items) {
        seen.add(id)
        state = recordAnswers(state, answer(id, true), day)
      }
      day = addDays(day, 1)
    }
    expect(seen.size).toBe(total)
  })

  it('asks loaded questions first', () => {
    const source = groupsOf('R1')[3]
    const personal: BctGroup = {
      ...source,
      group_id: 'MY-1',
      questions: [{ ...source.questions[0], question_id: 'MY-1-Q1' }],
    }
    setPersonalGroups([personal])
    const log = Array.from({ length: 5 }, () => ({
      ...answer('gone', false).answers[0],
      section: 'R1' as const,
      date: TODAY,
    }))
    expect(ids(buildItems({ ...EMPTY_STATE, log }, TODAY, 'reading'))).toEqual(['MY-1-Q1'])
  })

  it('puts a weak part first', () => {
    const entry = (section: LogEntry['section'], ok: boolean): LogEntry => ({
      id: 'gone',
      section,
      skill: '이유',
      picked: 'A',
      ok,
      date: TODAY,
    })
    const log = Array.from({ length: 10 }, (_, index) => [
      entry('L2', index < 2),
      entry('L1', true),
    ]).flat()
    const state = { ...EMPTY_STATE, log }
    expect(sections(buildItems(state, TODAY, 'listening'))).toEqual(['L2'])
  })
})

describe('daily words', () => {
  it('come from the questions of the day, some from each', () => {
    const words = dailyWords(EMPTY_STATE, TODAY)
    expect(new Set(words).size).toBe(10)
    const items = ids(dailySet(EMPTY_STATE, TODAY).items)
    const fromQuestions = items.flatMap(wordIdsOf)
    expect(words.every((id) => fromQuestions.includes(id))).toBe(true)
    for (const id of items) expect(wordIdsOf(id).some((word) => words.includes(word))).toBe(true)
  })

  it('bring back a word that was not known, and keep known ones away for a while', () => {
    let state = startSession(EMPTY_STATE, 'dailyWords', TODAY)
    const [missed, ...known] = state.words!.ids
    expect(state.session?.items[0]).toEqual({ kind: 'word', id: missed, mode: 'card' })
    state = recordAnswers(state, answer(missed, false), TODAY)
    for (const id of known) state = recordAnswers(state, answer(id, true), TODAY)
    const next = dailyWords(state, addDays(TODAY, 1))
    expect(next[0]).toBe(missed)
    expect(next).toHaveLength(10)
    // Reviews take at most four of ten places.
    expect(next.filter((id) => state.cards[id])).toHaveLength(4)
  })

  it('change in number at once and keep the answered ones', () => {
    let state = startSession(EMPTY_STATE, 'dailyWords', TODAY)
    const last = state.words!.ids[9]
    state = recordAnswers(state, answer(last, true), TODAY)
    state = setWordsPerDay(state, 5, TODAY)
    expect(state.words!.ids).toHaveLength(5)
    expect(state.words!.ids).toContain(last)
    state = setWordsPerDay(state, 20, TODAY)
    expect(new Set(state.words!.ids).size).toBe(20)
    expect(setWordsPerDay(state, 0, addDays(TODAY, 1)).words!.ids).toEqual([])
  })
})

describe('session', () => {
  it('repeats a missed word once and counts the day when it ends', () => {
    const id = BCT_WORDS[0].word_id
    let state = startSession(EMPTY_STATE, 'words', TODAY)
    state.session!.items = [{ kind: 'word', id, mode: 'blank' }]
    state = advanceSession(state, answer(id, false), TODAY)
    expect(state.session?.items).toHaveLength(2)
    state = advanceSession(state, answer(id, false), TODAY)
    expect(state.session?.items).toHaveLength(2)
    expect(state.days[TODAY]).toMatchObject({ sessions: 1, daily: 0 })
    expect(streakOf(state, TODAY)).toBe(1)
  })
})

describe('solved questions', () => {
  it('lists right answers and takes a corrected mistake over from the notes', () => {
    const [first, second] = allGroups().flatMap((group) => group.questions).map(
      (question) => question.question_id,
    )
    const day = (state: StudyState, id: string, ok: boolean) =>
      recordAnswers(state, { answers: [{ id, picked: 'A', ok, skill: '' }], seconds: 1 }, TODAY)
    let state = day(day(EMPTY_STATE, first, true), second, false)
    expect(solvedOf(state)).toEqual([first])
    expect(mistakesOf(state)).toEqual([second])
    state = day(state, second, true)
    expect(solvedOf(state)).toEqual([second, first])
    expect(mistakesOf(state)).toEqual([])
  })
})

describe('streak', () => {
  it('waits for today and forgives one missed day, but not two', () => {
    expect(streakOf(studied(1, 2, 3), TODAY)).toBe(3)
    expect(streakOf(studied(0, 1, 3, 4), TODAY)).toBe(4)
    expect(streakOf(studied(0, 1, 4, 5), TODAY)).toBe(2)
    expect(streakOf(studied(0, 2, 4), TODAY)).toBe(2)
  })
})

describe('calendar reminder', () => {
  it('repeats every day at the chosen local time', () => {
    const file = buildReminder('07:30', '2026-12-31', 'https://example.com/today')
    expect(file).toContain('DTSTART:20261231T073000\r\n')
    expect(file).toContain('RRULE:FREQ=DAILY\r\n')
    expect(file).toContain('BEGIN:VALARM')
  })
})
