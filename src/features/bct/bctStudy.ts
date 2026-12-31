import {
  BCT_SECTIONS,
  BCT_WORDS,
  allWords,
  findQuestion,
  findWord,
  groupsOf,
  isPersonal,
  sectionOf,
  type BctGroup,
  wordIdsOf,
  type BctSectionId,
} from './bctContent'
import { TSC_BY_SLOT, findTscItem, tscSlotOf, type TscSlot } from '../today/tscDaily'

export type WordMode = 'card' | 'learn' | 'meaning' | 'listen' | 'blank'
export type SessionItem =
  | { kind: 'word'; id: string; mode: WordMode }
  | { kind: 'question'; id: string }
  | { kind: 'tsc'; id: string }
export type SessionPlan = 'daily' | 'dailyWords' | 'words' | 'listening' | 'reading' | 'mistakes'
type Side = BctGroup['section']

/** The kinds of daily questions. */
export const SLOTS = [
  { id: 'L', exam: 'BCT', name: '듣기' },
  { id: 'R', exam: 'BCT', name: '읽기' },
  { id: 'T1', exam: 'TSC', name: '대답·문장' },
  { id: 'T2', exam: 'TSC', name: '연결어' },
] as const
export type Slot = (typeof SLOTS)[number]['id']
export type Exam = (typeof SLOTS)[number]['exam']
export type PerDay = Record<Exam, number>
export const EXAMS: Exam[] = ['BCT', 'TSC']
export const MAX_PER_EXAM = 10
export const MAX_WORDS = 30
/** Words answered on an earlier day that may return among the day's words. */
const REVIEW_SHARE = 0.4

export interface Card {
  /** 0 = missed, which puts a question into the mistake note. Words move up box by box. */
  box: number
  /** Local date, YYYY-MM-DD. Only words return by date; questions leave it empty. */
  due: string
}

export interface LogEntry {
  id: string
  section: BctSectionId | 'W' | 'T'
  skill: string
  picked: string
  ok: boolean
  date: string
}

export interface DayRecord {
  /** Finished sets of any kind, the day's questions included. */
  sessions: number
  /** 1 once all of the day's questions are answered. */
  daily: number
  seconds: number
  readSeconds: number
  readQuestions: number
}

export interface Session {
  plan: SessionPlan
  items: SessionItem[]
  index: number
  right: number
  total: number
  seconds: number
  missed: string[]
}

export interface DailySet {
  date: string
  items: SessionItem[]
}

export interface StudyState {
  cards: Record<string, Card>
  log: LogEntry[]
  days: Record<string, DayRecord>
  session: Session | null
  /** The questions of a day. They stay the same until the next day. */
  daily: DailySet | null
  /** How many questions of each exam a day asks. */
  perDay: PerDay
  /** The words of a day, taken from its questions. */
  words: { date: string; ids: string[] } | null
  wordsPerDay: number
  rate: number
  examDate: string
  /** TSC questions said aloud on a day. */
  spoken: { date: string; ids: string[] } | null
}

export const READING_TARGET_SECONDS = 90
const WORD_DAYS = [1, 1, 3, 7, 14, 30]
const LOG_LIMIT = 3000
const RECENT = 20

export const EMPTY_STATE: StudyState = {
  cards: {},
  log: [],
  days: {},
  session: null,
  daily: null,
  perDay: { BCT: 2, TSC: 2 },
  words: null,
  wordsPerDay: 10,
  rate: 1,
  examDate: '',
  spoken: null,
}

export function dateKey(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function addDays(key: string, days: number) {
  const [year, month, day] = key.split('-').map(Number)
  return dateKey(new Date(year, month - 1, day + days))
}

export function daysBetween(from: string, to: string) {
  const time = (key: string) => {
    const [year, month, day] = key.split('-').map(Number)
    return Date.UTC(year, month - 1, day)
  }
  return Math.round((time(to) - time(from)) / 86_400_000)
}

/**
 * A missed question waits in the mistake note until it is answered correctly there; the
 * next days bring new questions. Words keep returning at growing intervals.
 */
export function reviewCard(
  card: Card | undefined,
  ok: boolean,
  today: string,
  kind: SessionItem['kind'],
): Card {
  if (kind === 'word') {
    const box = ok ? Math.min(WORD_DAYS.length - 1, (card?.box ?? 0) + 1) : 0
    return { box, due: addDays(today, WORD_DAYS[box]) }
  }
  return { box: ok ? 2 : 0, due: '' }
}

export function wordMode(card: Card | undefined): WordMode {
  if (!card || card.box <= 1) return 'meaning'
  return card.box === 2 ? 'listen' : 'blank'
}

/** Accuracy over the latest answers, or null when there are too few to judge. */
export function accuracyOf(state: StudyState, section: LogEntry['section']) {
  const recent = state.log.filter((entry) => entry.section === section).slice(-RECENT)
  if (recent.length < 5) return null
  return recent.filter((entry) => entry.ok).length / recent.length
}

export function weakSkills(state: StudyState) {
  const skills = new Map<string, { right: number; total: number }>()
  for (const entry of state.log) {
    if (entry.section === 'W' || entry.section === 'T') continue
    const count = skills.get(entry.skill) ?? { right: 0, total: 0 }
    count.total += 1
    if (entry.ok) count.right += 1
    skills.set(entry.skill, count)
  }
  return [...skills]
    .map(([skill, count]) => ({ skill, ...count }))
    .filter((item) => item.total >= 3 && item.right / item.total < 0.8)
    .sort((first, second) => first.right / first.total - second.right / second.total)
    .slice(0, 5)
}

function dueIds(state: StudyState, today: string, exists: (id: string) => boolean) {
  return Object.entries(state.cards)
    .filter(([id, card]) => card.due !== '' && card.due <= today && exists(id))
    .sort(([, first], [, second]) => first.box - second.box || first.due.localeCompare(second.due))
    .map(([id]) => id)
}

export const dueWordCount = (state: StudyState, today: string) =>
  dueIds(state, today, (id) => Boolean(findWord(id))).length

export function slotOf(id: string): Slot | null {
  const tsc = findTscItem(id)
  if (tsc) return tscSlotOf(tsc)
  const group = findQuestion(id)?.group
  if (!group) return null
  return group.section === 'listening' ? 'L' : 'R'
}

/** Missed questions that were not answered correctly since, the latest first. */
export function mistakesOf(state: StudyState): string[] {
  const last = new Map(state.log.map((entry, index) => [entry.id, index]))
  return Object.entries(state.cards)
    .filter(([id, card]) => card.box === 0 && slotOf(id) !== null)
    .map(([id]) => id)
    .sort((first, second) => (last.get(second) ?? -1) - (last.get(first) ?? -1))
}

/** Questions whose latest answer was right, the latest first. */
export function solvedOf(state: StudyState): string[] {
  const missed = new Set(mistakesOf(state))
  const ids = state.log.map((entry) => entry.id).reverse()
  return [...new Set(ids)].filter((id) => slotOf(id) !== null && !missed.has(id))
}

export interface Accuracy {
  right: number
  total: number
}

const accuracyIn = (entries: LogEntry[]): Accuracy => ({
  right: entries.filter((entry) => entry.ok).length,
  total: entries.length,
})

/** Only the first answer to a question tells how well it went; retries know the solution. */
export function progressOf(state: StudyState, today: string) {
  const seen = new Set<string>()
  const first = state.log.filter((entry) => {
    if (slotOf(entry.id) === null || seen.has(entry.id)) return false
    seen.add(entry.id)
    return true
  })
  const between = (from: number, to: number) =>
    accuracyIn(
      first.filter(({ date }) => date > addDays(today, from) && date <= addDays(today, to)),
    )
  const slots = SLOTS.map((slot) => {
    const ids =
      slot.id === 'T1' || slot.id === 'T2'
        ? TSC_BY_SLOT[slot.id].map((item) => item.item_id)
        : BCT_SECTIONS.filter((section) => section.id[0] === slot.id).flatMap((section) =>
            groupsOf(section.id).flatMap((group) =>
              group.questions.map((question) => question.question_id),
            ),
          )
    return {
      ...slot,
      done: ids.filter((id) => state.cards[id]).length,
      count: ids.length,
      accuracy: accuracyIn(first.filter((entry) => slotOf(entry.id) === slot.id)),
    }
  })
  return {
    slots,
    done: slots.reduce((sum, slot) => sum + slot.done, 0),
    count: slots.reduce((sum, slot) => sum + slot.count, 0),
    words: {
      done: allWords().filter((word) => state.cards[word.word_id]).length,
      count: allWords().length,
    },
    thisWeek: between(-7, 0),
    lastWeek: between(-14, -7),
  }
}

/** Of the questions seen before, the one whose latest answer is oldest. */
function longestAgo(state: StudyState, fits: (id: string) => boolean) {
  const last = new Map<string, number>()
  state.log.forEach((entry, index) => {
    if (fits(entry.id)) last.set(entry.id, index)
  })
  return [...last].sort(([, first], [, second]) => first - second)[0]?.[0]
}

function pickWords(state: StudyState, today: string): SessionItem[] {
  const limit = 6
  const due = dueIds(state, today, (id) => Boolean(findWord(id))).slice(0, limit)
  // A backlog of reviews comes before new words.
  const fresh = BCT_WORDS.filter((word) => !state.cards[word.word_id])
    .slice(0, due.length >= limit ? 0 : 3)
    .map((word) => word.word_id)
  const review = (id: string): SessionItem => ({ kind: 'word', id, mode: wordMode(state.cards[id]) })
  if (due.length + fresh.length > 0) {
    return [
      ...due.map(review),
      ...fresh.map((id) => ({ kind: 'word' as const, id, mode: 'learn' as const })),
      ...fresh.map((id) => ({ kind: 'word' as const, id, mode: 'meaning' as const })),
    ]
  }
  // Everything is learned and nothing is due: practise the words that come up next.
  return BCT_WORDS.map((word) => word.word_id)
    .sort((first, second) => state.cards[first].due.localeCompare(state.cards[second].due))
    .slice(0, limit)
    .map(review)
}

/** Loaded questions first; the questions of one text are spread over many days. */
function newQuestion(state: StudyState, sectionId: BctSectionId, chosen: string[]) {
  const usedGroups = new Set(chosen.map((id) => findQuestion(id)?.group))
  return groupsOf(sectionId)
    .filter((group) => !usedGroups.has(group))
    .flatMap((group) =>
      group.questions
        .filter((question) => !state.cards[question.question_id])
        .map((question) => ({ question, personal: isPersonal(group) })),
    )
    .sort(
      (first, second) =>
        Number(second.personal) - Number(first.personal) ||
        first.question.number - second.question.number,
    )[0]?.question.question_id
}

/** Adds this many questions of one side to those already chosen, and returns the new ones. */
function pickQuestions(
  state: StudyState,
  today: string,
  side: Side,
  count: number,
  already: string[] = [],
) {
  const chosen = [...already]
  const sections = BCT_SECTIONS.filter((section) => section.id[0] === (side === 'listening' ? 'L' : 'R'))
  const shift = daysBetween('2026-01-01', today)
  const used = new Map<BctSectionId, number>()
  for (const id of already) {
    const group = findQuestion(id)?.group
    if (group) used.set(sectionOf(group), (used.get(sectionOf(group)) ?? 0) + 1)
  }
  for (let index = 0; index < count; index += 1) {
    const next = sections
      .flatMap((section, order) => {
        const id = newQuestion(state, section.id, chosen)
        if (!id) return []
        // Weak types come first; types already chosen step back; ties rotate daily.
        const score =
          (accuracyOf(state, section.id) ?? 0.7) +
          (used.get(section.id) ?? 0) * 0.5 +
          ((order + shift) % sections.length) * 0.15
        return [{ id, section: section.id, score }]
      })
      .sort((first, second) => first.score - second.score)[0]
    if (next) {
      chosen.push(next.id)
      used.set(next.section, (used.get(next.section) ?? 0) + 1)
      continue
    }
    // Every question has been seen: repeat the one answered longest ago.
    const oldest = longestAgo(
      state,
      (id) => !chosen.includes(id) && findQuestion(id)?.group.section === side,
    )
    if (oldest) chosen.push(oldest)
  }
  return chosen.slice(already.length)
}

function pickTsc(state: StudyState, slot: TscSlot, already: string[]) {
  return (
    TSC_BY_SLOT[slot].find((item) => !state.cards[item.item_id] && !already.includes(item.item_id))
      ?.item_id ?? longestAgo(state, (id) => !already.includes(id) && slotOf(id) === slot)
  )
}

/** Fills each exam up to its number. Answered items always stay; open ones may go. */
function fillDaily(state: StudyState, today: string, current: SessionItem[]): SessionItem[] {
  const columns = EXAMS.map((exam) => {
    const slots = SLOTS.filter((slot) => slot.exam === exam).map((slot) => slot.id)
    const wanted = state.perDay[exam]
    // With an odd number, the kind that gets one more changes every day.
    if (wanted % 2 === 1 && daysBetween('2026-01-01', today) % 2 === 1) slots.reverse()
    const items = current.filter((item) => slots.some((slot) => slot === slotOf(item.id)))
    let open = wanted - items.filter((item) => dailyAnswer(state, item, today)).length
    const chosen = items
      .filter((item) => dailyAnswer(state, item, today) || (open -= 1) >= 0)
      .map((item) => item.id)
    while (chosen.length < wanted) {
      const inSlot = (slot: Slot) => chosen.filter((id) => slotOf(id) === slot)
      const slot = inSlot(slots[1]).length < inSlot(slots[0]).length ? slots[1] : slots[0]
      const id =
        slot === 'T1' || slot === 'T2'
          ? pickTsc(state, slot, chosen)
          : pickQuestions(state, today, slot === 'L' ? 'listening' : 'reading', 1, inSlot(slot))[0]
      if (!id) break
      chosen.push(id)
    }
    return chosen.map(toQuestionItem)
  })
  // The exams take turns, so a longer day stays varied.
  return Array.from({ length: Math.max(...columns.map((column) => column.length)) }, (_, row) =>
    columns.flatMap((column) => column[row] ?? []),
  ).flat()
}

export function dailySet(state: StudyState, today: string): DailySet {
  return state.daily?.date === today
    ? state.daily
    : { date: today, items: fillDaily(state, today, []) }
}

function fillWords(state: StudyState, today: string, already: string[]): string[] {
  const chosen = new Set(already)
  const add = (ids: string[], limit: number) => {
    for (const id of ids) {
      if (chosen.size >= limit) return
      if (findWord(id)) chosen.add(id)
    }
  }
  const wanted = state.wordsPerDay
  const isNew = (id: string) => !state.cards[id]
  // Words that were not known, or are due again, come before new ones.
  add(
    dueIds(state, today, (id) => Boolean(findWord(id))),
    Math.min(wanted, already.length + Math.floor(wanted * REVIEW_SHARE)),
  )
  // One word of each question in turn, so that every question gives some.
  const lists = dailySet(state, today).items.map((item) => wordIdsOf(item.id).filter(isNew))
  const longest = Math.max(0, ...lists.map((list) => list.length))
  add(
    Array.from({ length: longest }, (_, row) => lists.flatMap((list) => list[row] ?? [])).flat(),
    wanted,
  )
  add(BCT_WORDS.map((word) => word.word_id).filter(isNew), wanted)
  add(dueIds(state, today, (id) => Boolean(findWord(id))), wanted)
  return [...chosen]
}

/** The day's words. They stay the same until the next day. */
export function dailyWords(state: StudyState, today: string): string[] {
  return state.words?.date === today ? state.words.ids : fillWords(state, today, [])
}

export const wordAnswer = (state: StudyState, id: string, today: string) =>
  state.log.find((entry) => entry.date === today && entry.id === id)

/** Changes the number of daily words, today's included. Answered words stay. */
export function setWordsPerDay(state: StudyState, count: number, today: string): StudyState {
  const wordsPerDay = Math.min(MAX_WORDS, Math.max(0, count))
  const next = { ...state, wordsPerDay }
  const ids = dailyWords(state, today)
  const answered = ids.filter((id) => wordAnswer(state, id, today))
  const open = ids.filter((id) => !answered.includes(id))
  const kept = [...answered, ...open.slice(0, Math.max(0, wordsPerDay - answered.length))]
  return {
    ...next,
    words: { date: today, ids: kept.length < wordsPerDay ? fillWords(next, today, kept) : kept },
    session: state.session?.plan === 'dailyWords' ? null : state.session,
  }
}

/** Changes the number of daily questions, today's included. */
export function setPerDay(
  state: StudyState,
  exam: Exam,
  count: number,
  today: string,
): StudyState {
  const perDay = { ...state.perDay, [exam]: Math.min(MAX_PER_EXAM, Math.max(0, count)) }
  if (EXAMS.every((name) => perDay[name] === 0)) return state
  const next = { ...state, perDay }
  return {
    ...next,
    daily: { date: today, items: fillDaily(next, today, dailySet(state, today).items) },
    session: state.session?.plan === 'daily' ? null : state.session,
  }
}

/** The first answer given to an item of the day's set, if there is one. */
export const dailyAnswer = (state: StudyState, item: SessionItem, today: string) =>
  state.log.find((entry) => entry.date === today && entry.id === item.id)

export const spokenOn = (state: StudyState, date: string) =>
  state.spoken?.date === date ? state.spoken.ids : []

export function markSpoken(state: StudyState, id: string, date: string): StudyState {
  const ids = spokenOn(state, date)
  return ids.includes(id) ? state : { ...state, spoken: { date, ids: [...ids, id] } }
}

const toQuestionItem = (id: string): SessionItem => ({
  kind: findTscItem(id) ? 'tsc' : 'question',
  id,
})

export function buildItems(state: StudyState, today: string, plan: SessionPlan): SessionItem[] {
  if (plan === 'words') return pickWords(state, today)
  if (plan === 'dailyWords') {
    return dailyWords(state, today)
      .filter((id) => !wordAnswer(state, id, today))
      .map((id) => ({ kind: 'word', id, mode: 'card' }))
  }
  if (plan === 'daily') {
    return dailySet(state, today).items.filter((item) => !dailyAnswer(state, item, today))
  }
  if (plan === 'mistakes') return mistakesOf(state).map(toQuestionItem)
  return pickQuestions(state, today, plan, 1).map(toQuestionItem)
}

export function startSession(
  state: StudyState,
  plan: SessionPlan,
  today: string,
  /** Asks only these questions, in this order. */
  only?: string[],
): StudyState {
  const items = only ? only.map(toQuestionItem) : buildItems(state, today, plan)
  return {
    ...state,
    daily: dailySet(state, today),
    words: { date: today, ids: dailyWords(state, today) },
    session: { plan, items, index: 0, right: 0, total: 0, seconds: 0, missed: [] },
  }
}

export interface Answer {
  id: string
  picked: string
  ok: boolean
  skill: string
}

export interface ItemResult {
  answers: Answer[]
  seconds: number
}

const EMPTY_DAY: DayRecord = {
  sessions: 0,
  daily: 0,
  seconds: 0,
  readSeconds: 0,
  readQuestions: 0,
}

// A page left open should not count as study time.
const studySeconds = (seconds: number) => Math.min(300, Math.max(0, Math.round(seconds)))

/** Records answers in the review schedule, the answer log and the daily totals. */
export function recordAnswers(state: StudyState, result: ItemResult, today: string): StudyState {
  const day = { ...(state.days[today] ?? EMPTY_DAY) }
  const seconds = studySeconds(result.seconds)
  day.seconds += seconds
  const cards = { ...state.cards }
  const log = [...state.log]
  let reading = 0
  for (const answer of result.answers) {
    const group = findQuestion(answer.id)?.group
    const card = cards[answer.id]
    const kind = findWord(answer.id) ? 'word' : 'question'
    // Repeating a word early must not push its review further away.
    const early = kind === 'word' && answer.ok && card !== undefined && card.due > today
    if (!early) cards[answer.id] = reviewCard(card, answer.ok, today, kind)
    log.push({ ...answer, section: group ? sectionOf(group) : findTscItem(answer.id) ? 'T' : 'W', date: today })
    if (group?.section === 'reading') reading += 1
  }
  if (reading > 0) {
    day.readSeconds += seconds
    day.readQuestions += reading
  }
  const next = { ...state, cards, log: log.slice(-LOG_LIMIT) }
  const daily = state.daily
  if (
    day.daily === 0 &&
    daily?.date === today &&
    daily.items.every((item) => dailyAnswer(next, item, today))
  ) {
    day.daily = 1
    day.sessions += 1
  }
  return { ...next, days: { ...state.days, [today]: day } }
}

/** Moves the running session on. A missed word comes back once more at the end. */
export function advanceSession(state: StudyState, result: ItemResult, today: string): StudyState {
  const session = state.session
  const item = session?.items[session.index]
  if (!session || !item) return state
  const recorded = recordAnswers(state, result, today)
  const right = result.answers.filter((answer) => answer.ok).length
  const newlyMissed = right < result.answers.length && !session.missed.includes(item.id)
  const next: Session = {
    ...session,
    items:
      newlyMissed && item.kind === 'word'
        ? [...session.items, { ...item, mode: 'meaning' }]
        : session.items,
    index: session.index + 1,
    right: session.right + right,
    total: session.total + result.answers.length,
    seconds: session.seconds + studySeconds(result.seconds),
    missed: newlyMissed ? [...session.missed, item.id] : session.missed,
  }
  // The day's set is counted when its last answer is recorded.
  if (next.index < next.items.length || session.plan === 'daily') {
    return { ...recorded, session: next }
  }
  const day = recorded.days[today]
  return {
    ...recorded,
    session: next,
    days: {
      ...recorded.days,
      [today]: {
        ...day,
        sessions: day.sessions + 1,
      },
    },
  }
}

/** One answered question is enough to keep the habit going. */
export const isStudied = (state: StudyState, key: string) => state.days[key] !== undefined

/** One missed day is forgiven when six study days separate it from the next one. */
export function streakOf(state: StudyState, today: string) {
  let count = 0
  let sinceRest = Infinity
  let day = isStudied(state, today) ? today : addDays(today, -1)
  for (;;) {
    if (isStudied(state, day)) {
      count += 1
      sinceRest += 1
    } else if (sinceRest >= 6 && isStudied(state, addDays(day, -1))) {
      sinceRest = 0
    } else {
      return count
    }
    day = addDays(day, -1)
  }
}

export function shouldSpeedUp(state: StudyState) {
  const recent = state.log.filter((entry) => entry.section[0] === 'L').slice(-10)
  return (
    state.rate < 1.2 && recent.length === 10 && recent.filter((entry) => entry.ok).length >= 8
  )
}
