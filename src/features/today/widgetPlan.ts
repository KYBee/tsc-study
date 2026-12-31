import { optionsOf, findQuestion, findWord, type BctGroup } from '../bct/bctContent'
import {
  addDays,
  dailyAnswer,
  dailySet,
  dailyWords,
  isStudied,
  recordAnswers,
  type SessionItem,
  type Slot,
  type StudyState,
  wordAnswer,
} from '../bct/bctStudy'
import type { SpeechLine } from '../bct/bctSpeech'
import { speechLinesOf } from '../bct/useSpeech'
import { itemInfo } from './itemInfo'
import { wrongNote } from './answerNotes'
import { TSC_KINDS, findTscItem } from './tscDaily'

/** Everything the widget needs to ask a question without opening the app. */
export interface WidgetItem {
  id: string
  slot: Slot
  /** Exam and kind in two words, for the chip. */
  tag: string
  material: string[]
  prompt: string
  /** `why` tells what was wrong with a wrong option, shown when it was picked. */
  options: Array<{ key: string; text: string; why: string }>
  answer: string
  /** Shown once answered, each under its own name. */
  notes: Array<{ name: string; text: string }>
  speech: SpeechLine[]
}

export interface WidgetWord {
  id: string
  zh: string
  pinyin: string
  ko: string
  example: string
  speech: SpeechLine[]
}

/** The widget's answer for a word that the learner knew. */
export const WORD_KNOWN = 'know'

export interface WidgetPlan {
  days: Array<{ date: string; items: WidgetItem[]; words: WidgetWord[] }>
  answers: Array<{ date: string; id: string; picked: string }>
  studied: string[]
  rate: number
}

const DAYS = 60

function readingText(group: BctGroup) {
  return [
    ...(group.paragraphs ?? []).map((paragraph) => paragraph.zh),
    ...(group.table
      ? [
          group.table.caption.zh,
          group.table.head.map((cell) => cell.zh).join(' | '),
          ...group.table.rows.map((row) => row.join(' | ')),
        ]
      : []),
  ]
}

const notes = (rows: Array<[string, string]>) =>
  rows.filter(([, text]) => text).map(([name, text]) => ({ name, text }))

function tagOf(id: string) {
  const info = itemInfo(id)
  return info ? `${info.exam} ${info.short}` : ''
}

function whyWrong(id: string, option: { key: string; ko: string }) {
  const note = wrongNote(id, option.key)
  return note && option.ko && !note.includes(option.ko) ? `${option.ko}\n${note}` : note
}

export function widgetWord(id: string): WidgetWord | null {
  const word = findWord(id)
  if (!word) return null
  return {
    id,
    zh: word.zh,
    pinyin: word.pinyin,
    ko: word.ko,
    example: `${word.example.zh}\n${word.example.pinyin}\n${word.example.ko}`,
    speech: [
      { text: word.zh, voice: 'female' },
      { text: word.example.zh, voice: 'female' },
    ],
  }
}

export function widgetItem(item: SessionItem): WidgetItem | null {
  const tsc = findTscItem(item.id)
  if (tsc) {
    const kind = TSC_KINDS[tsc.kind]
    const right = tsc.options.find((option) => option.key === tsc.answer)!
    const zh = tsc.text.zh
    return {
      id: tsc.item_id,
      slot: tsc.kind === 'connective' ? 'T2' : 'T1',
      tag: tagOf(tsc.item_id),
      material: [tsc.context, zh || tsc.text.ko].filter((line): line is string => Boolean(line)),
      prompt: kind.prompt,
      options: tsc.options.map((option) => ({
        key: option.key,
        text: option.zh,
        why: whyWrong(tsc.item_id, option),
      })),
      answer: tsc.answer,
      notes: notes([
        ['정답', tsc.kind === 'connective' ? '' : `${right.pinyin}${zh ? `\n${right.ko}` : ''}`],
        ['왜', tsc.explanation],
        ['뜻', zh ? [tsc.context_ko, tsc.text.ko].filter(Boolean).join('\n') : ''],
      ]),
      speech: tsc.kind === 'reply' ? [{ text: zh, voice: 'narrator' }] : [],
    }
  }
  const found = findQuestion(item.id)
  if (!found) return null
  const { group, question } = found
  const listening = group.section === 'listening'
  const options = optionsOf(group, question)
  const right = options.find((option) => option.key === question.answer)
  return {
    id: question.question_id,
    slot: listening ? 'L' : 'R',
    tag: tagOf(question.question_id),
    material: listening ? [] : readingText(group),
    prompt: listening ? '듣고 알맞은 답을 고르세요' : question.prompt.zh,
    options: options.map((option) => ({
      key: option.key,
      text: option.zh,
      why: whyWrong(question.question_id, option),
    })),
    answer: question.answer,
    notes: notes([
      ['정답', right?.ko ?? ''],
      ['왜', question.explanation],
      ['질문', `${listening ? `${question.prompt.zh}\n` : ''}${question.prompt.ko}`],
      [
        '대본',
        listening
          ? (group.lines ?? []).map((line) => `${line.speaker} ${line.zh}\n${line.ko}`).join('\n')
          : '',
      ],
      ['해석', listening ? '' : (group.paragraphs ?? []).map(({ ko }) => ko).join('\n')],
    ]),
    speech: listening ? speechLinesOf(group, [question]) : [],
  }
}

/** Today's set and the new questions of the days that follow. */
export function buildWidgetPlan(state: StudyState, today: string, count = DAYS): WidgetPlan {
  const days: WidgetPlan['days'] = []
  let ahead: StudyState = { ...state, session: null }
  for (let index = 0; index < count; index += 1) {
    const date = addDays(today, index)
    const daily = dailySet(ahead, date)
    const words = dailyWords({ ...ahead, daily }, date)
    days.push({
      date,
      items: daily.items.flatMap((item) => widgetItem(item) ?? []),
      words: words.flatMap((id) => widgetWord(id) ?? []),
    })
    const newWords = words.filter((id) => !wordAnswer(ahead, id, date))
    const open = daily.items.filter((item) => !dailyAnswer(ahead, item, date))
    ahead = recordAnswers(
      { ...ahead, daily },
      {
        answers: [...open.map((item) => item.id), ...newWords].map((id) => ({
          id,
          picked: '',
          ok: true,
          skill: '',
        })),
        seconds: 0,
      },
      date,
    )
  }
  const answers = days[0].items.flatMap(({ id }) => {
    const entry = state.log.find((item) => item.date === today && item.id === id)
    return entry ? [{ date: today, id, picked: entry.picked }] : []
  })
  for (const { id } of days[0].words) {
    const entry = wordAnswer(state, id, today)
    if (entry) answers.push({ date: today, id, picked: entry.ok ? WORD_KNOWN : '' })
  }
  const studied = Array.from({ length: 400 }, (_, index) => addDays(today, -index)).filter((day) =>
    isStudied(state, day),
  )
  return { days, answers, studied, rate: state.rate }
}
