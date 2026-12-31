import { useCallback, useEffect, useState } from 'react'
import { z } from 'zod'

import {
  findQuestion,
  findWord,
  groupSchema,
  setPersonalGroups,
  type BctGroup,
} from '../bct/bctContent'
import {
  EMPTY_STATE,
  MAX_PER_EXAM,
  MAX_WORDS,
  dailyAnswer,
  dateKey,
  recordAnswers,
  wordAnswer,
  type SessionItem,
  type StudyState,
} from '../bct/bctStudy'
import { androidApp } from './nativeApp'
import { findTscItem } from './tscDaily'
import { WORD_KNOWN, buildWidgetPlan } from './widgetPlan'

const STUDY_KEY = 'tsc-study:bct-study:v2'
const PERSONAL_KEY = 'tsc-study:bct-personal-questions:v1'

const count = z.number().nonnegative()
const perExam = count.int().max(MAX_PER_EXAM)
const itemSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('word'),
    id: z.string().refine((id) => Boolean(findWord(id))),
    mode: z.enum(['card', 'learn', 'meaning', 'listen', 'blank']),
  }),
  z.object({
    kind: z.literal('question'),
    id: z.string().refine((id) => Boolean(findQuestion(id))),
  }),
  z.object({
    kind: z.literal('tsc'),
    id: z.string().refine((id) => Boolean(findTscItem(id))),
  }),
])
// Each field falls back on its own so that one broken value does not erase the rest.
const stateSchema = z.object({
  cards: z.record(z.string(), z.object({ box: count.int().max(5), due: z.string() })).catch({}),
  log: z
    .array(
      z.object({
        id: z.string(),
        section: z.enum(['L1', 'L2', 'L3', 'R1', 'R2', 'R3', 'W', 'T']),
        skill: z.string(),
        picked: z.string(),
        ok: z.boolean(),
        date: z.string(),
      }),
    )
    .catch([]),
  days: z
    .record(
      z.string(),
      z.object({
        sessions: count,
        daily: count,
        seconds: count,
        readSeconds: count,
        readQuestions: count,
      }),
    )
    .catch({}),
  session: z
    .object({
      plan: z.enum(['daily', 'dailyWords', 'words', 'listening', 'reading', 'mistakes']),
      items: z.array(itemSchema).min(1),
      index: count.int(),
      right: count,
      total: count,
      seconds: count,
      missed: z.array(z.string()),
    })
    .nullable()
    .catch(null),
  daily: z.object({ date: z.string(), items: z.array(itemSchema).min(1) }).nullable().catch(null),
  perDay: z
    .object({ BCT: perExam, TSC: perExam })
    .refine((value) => Object.values(value).some((number) => number > 0))
    .catch(EMPTY_STATE.perDay),
  words: z
    .object({
      date: z.string(),
      ids: z.array(z.string().refine((id) => Boolean(findWord(id)))),
    })
    .nullable()
    .catch(null),
  wordsPerDay: count.int().max(MAX_WORDS).catch(EMPTY_STATE.wordsPerDay),
  rate: z.number().min(0.5).max(1.5).catch(EMPTY_STATE.rate),
  examDate: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).catch(''),
  spoken: z.object({ date: z.string(), ids: z.array(z.string()) }).nullable().catch(null),
})

function read(key: string): unknown {
  try {
    const saved = androidApp()?.readRecord(key) || window.localStorage.getItem(key)
    return JSON.parse(saved ?? 'null')
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    const text = JSON.stringify(value)
    const app = androidApp()
    if (app) return app.writeRecord(key, text)
    window.localStorage.setItem(key, text)
    return true
  } catch {
    // Storage can be blocked or full. Studying still works, but is not remembered.
    return false
  }
}

const widgetAnswersSchema = z.object({
  answers: z.array(
    z.object({ id: z.string(), picked: z.string(), date: z.string(), seconds: count }),
  ),
  /** The set that the widget shows today. */
  set: z
    .object({ date: z.string(), ids: z.array(z.string()), words: z.array(z.string()).optional() })
    .nullable(),
})

function toItem(id: string): SessionItem[] {
  if (findQuestion(id)) return [{ kind: 'question', id }]
  return findTscItem(id) ? [{ kind: 'tsc', id }] : []
}

/** Adds answers given in the widget, as if they had been given here. */
export function mergeWidgetAnswers(state: StudyState, value: unknown): StudyState {
  const parsed = widgetAnswersSchema.safeParse(value)
  if (!parsed.success) return state
  const { answers, set } = parsed.data
  let next = state
  if (set && next.daily?.date !== set.date) {
    const items = set.ids.flatMap(toItem)
    if (items.length > 0) next = { ...next, daily: { date: set.date, items } }
  }
  if (set?.words && next.words?.date !== set.date) {
    const ids = set.words.filter((id) => findWord(id))
    if (ids.length > 0) next = { ...next, words: { date: set.date, ids } }
  }
  for (const { id, picked, date, seconds } of answers) {
    if (findWord(id)) {
      if (wordAnswer(next, id, date)) continue
      const ok = picked === WORD_KNOWN
      const answer = { id, picked: ok ? '알아요' : '몰라요', ok, skill: '단어 뜻' }
      next = recordAnswers(next, { answers: [answer], seconds }, date)
      if (next.session?.plan === 'dailyWords') next = { ...next, session: null }
      continue
    }
    const found = findQuestion(id)?.question ?? findTscItem(id)
    if (!found || dailyAnswer(next, { kind: 'question', id }, date)) continue
    const skill = 'skill' in found ? found.skill : 'TSC'
    const answer = { id, picked, ok: picked === found.answer, skill }
    next = recordAnswers(next, { answers: [answer], seconds }, date)
    // The running set would ask the same question again, so it starts over with the rest.
    if (next.session?.plan === 'daily') next = { ...next, session: null }
  }
  return next
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

let bundled: BctGroup[] | null = null

/** An updated app may bring better notes, so its own questions replace the stored copies. */
function withBundled(stored: BctGroup[]) {
  const app = androidApp()
  if (!app) return stored
  if (!bundled) {
    const file = questionFileSchema.safeParse(parseJson(app.personalQuestions()))
    bundled = file.success ? file.data.groups : []
  }
  const ids = new Set(bundled.map((group) => group.group_id))
  return [...bundled, ...stored.filter((group) => !ids.has(group.group_id))]
}

export function loadStudy(): StudyState {
  const app = androidApp()
  const personal = z.array(groupSchema).safeParse(read(PERSONAL_KEY))
  setPersonalGroups(withBundled(personal.success ? personal.data : []))
  const parsed = stateSchema.safeParse(read(STUDY_KEY))
  const state = parsed.success ? parsed.data : EMPTY_STATE
  if (!app) return state
  const waiting = parseJson(app.takeAnswers())
  const merged = mergeWidgetAnswers(state, waiting)
  // The widget forgets its answers only after they are stored here.
  if (merged === state || write(STUDY_KEY, merged)) {
    app.ackAnswers(widgetAnswersSchema.safeParse(waiting).data?.answers.length ?? 0)
  }
  return merged
}

const questionFileSchema = z.object({
  type: z.literal('bct-questions'),
  groups: z.array(groupSchema).min(1),
})
const backupSchema = z.object({
  type: z.literal('bct-backup'),
  state: z.record(z.string(), z.unknown()),
  groups: z.array(groupSchema),
})
const fileSchema = z.discriminatedUnion('type', [questionFileSchema, backupSchema])

export function backupText(state: StudyState) {
  return JSON.stringify({ type: 'bct-backup', state, groups: read(PERSONAL_KEY) ?? [] })
}

function savePersonal(groups: BctGroup[]) {
  if (!write(PERSONAL_KEY, groups)) throw new Error('storage')
}

export function useStudy() {
  const [state, setState] = useState(loadStudy)
  const [today, setToday] = useState(() => dateKey(new Date()))

  // The app can stay open overnight, and the widget can be used while it is hidden.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== 'visible') return
      setToday(dateKey(new Date()))
      if (androidApp()) setState(loadStudy())
    }
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [])

  useEffect(() => {
    const app = androidApp()
    if (!app) return
    const timer = window.setTimeout(
      () => app.savePlan(JSON.stringify(buildWidgetPlan(state, today))),
      200,
    )
    return () => window.clearTimeout(timer)
  }, [state, today])

  const update = useCallback((change: (current: StudyState) => StudyState) => {
    setState((current) => {
      const next = change(current)
      write(STUDY_KEY, next)
      return next
    })
  }, [])

  /** Accepts a question file or a backup and returns the message to show. */
  const importFile = useCallback((text: string) => {
    let value: unknown
    try {
      value = JSON.parse(text)
    } catch {
      return 'JSON 파일이 아닙니다.'
    }
    const parsed = fileSchema.safeParse(value)
    if (!parsed.success) return '이 앱에서 쓸 수 있는 파일이 아닙니다.'
    if (
      parsed.data.type === 'bct-backup' &&
      loadStudy().log.length > 0 &&
      !window.confirm('지금 기록을 지우고 백업한 기록으로 바꿀까요?')
    ) {
      return '불러오지 않았습니다.'
    }
    try {
      savePersonal(parsed.data.groups)
    } catch {
      return '저장 공간이 부족해 불러오지 못했습니다.'
    }
    if (parsed.data.type === 'bct-backup') {
      write(STUDY_KEY, parsed.data.state)
    } else {
      // Today's set may still use the new questions when none of it is answered.
      const current = loadStudy()
      const day = dateKey(new Date())
      if (current.daily && !current.daily.items.some((item) => dailyAnswer(current, item, day))) {
        write(STUDY_KEY, { ...current, daily: null, session: null })
      }
    }
    setState(loadStudy())
    const questions = parsed.data.groups.reduce((sum, group) => sum + group.questions.length, 0)
    return parsed.data.type === 'bct-backup'
      ? '백업한 기록을 불러왔습니다.'
      : `문제 ${questions}개를 불러왔습니다. 하루 문제에 먼저 나옵니다.`
  }, [])

  return { state, today, update, importFile }
}
