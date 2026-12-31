import { z } from 'zod'

import listeningJson from '../../../data/working/bct-b-v1/listening.json'
import readingJson from '../../../data/working/bct-b-v1/reading.json'
import wordsJson from '../../../data/working/bct-b-v1/words.json'
import questionWordsJson from '../../../data/working/answer-notes-v1/words.json'

const text = z.string().min(1)
const trilingualSchema = z.object({ zh: text, pinyin: z.string(), ko: text })
const optionSchema = trilingualSchema.extend({ key: text })

const questionWordSchema = trilingualSchema.extend({ example: trilingualSchema })

/** How to solve one question: the words that decide it, then what to do in order. */
export const howSchema = z.object({ clue: text, clue_ko: text, steps: z.array(text).min(2).max(3) })
export type HowToSolve = z.infer<typeof howSchema>

const questionSchema = z.object({
  question_id: text,
  number: z.number().int().positive(),
  prompt: trilingualSchema,
  options: z.array(optionSchema).length(4).optional(),
  answer: text,
  explanation: text,
  skill: text,
  /** Why each wrong option is wrong. The project's own questions keep this in a separate file. */
  wrong: z.record(z.string(), text).optional(),
  words: z.array(questionWordSchema).optional(),
  how: howSchema.optional(),
})

export const groupSchema = z.object({
  group_id: text,
  section: z.enum(['listening', 'reading']),
  part: z.number().int().min(1).max(3),
  title: text.optional(),
  kind: z.string().optional(),
  note: z.string().optional(),
  lines: z
    .array(trilingualSchema.extend({ speaker: z.enum(['男', '女', '旁白']) }))
    .optional(),
  paragraphs: z.array(trilingualSchema).optional(),
  table: z
    .object({
      caption: trilingualSchema,
      head: z.array(trilingualSchema),
      rows: z.array(z.array(z.string())),
    })
    .optional(),
  materials: z.array(optionSchema.extend({ name: z.string() })).optional(),
  shared_options: z.array(optionSchema).optional(),
  questions: z.array(questionSchema).min(1),
})

const wordSchema = trilingualSchema.extend({
  word_id: text,
  theme: text,
  example: trilingualSchema,
})

export type Trilingual = z.infer<typeof trilingualSchema>
export type BctOption = z.infer<typeof optionSchema>
export type BctQuestion = z.infer<typeof questionSchema>
export type BctGroup = z.infer<typeof groupSchema>
export type BctWord = z.infer<typeof wordSchema>
export type BctSectionId = 'L1' | 'L2' | 'L3' | 'R1' | 'R2' | 'R3'

export const BCT_LISTENING = z.array(groupSchema).parse(listeningJson)
export const BCT_READING = z.array(groupSchema).parse(readingJson)
export const BCT_GROUPS = [...BCT_LISTENING, ...BCT_READING]
export const BCT_WORDS = z.array(wordSchema).parse(wordsJson)

type QuestionWord = z.infer<typeof questionWordSchema>
const QUESTION_WORDS = z.record(z.string(), z.array(questionWordSchema)).parse(questionWordsJson)
export const QUESTION_WORD_THEME = '문제에 나온 단어'
export const BCT_THEMES = [...new Set(BCT_WORDS.map((word) => word.theme))]

export interface BctSection {
  id: BctSectionId
  name: string
  format: string
  tip: string
}

export const BCT_SECTIONS: BctSection[] = [
  {
    id: 'L1',
    name: '짧은 대화 듣기',
    format: '듣기 1부분 · 두 문장 대화',
    tip: '보기부터 훑고 장소·이유·숫자 중 무엇을 물을지 짐작합니다.',
  },
  {
    id: 'L2',
    name: '긴 대화 듣기',
    format: '듣기 2부분 · 네 문장 대화',
    tip: '처음 계획이 뒤에서 바뀌는 대화가 많습니다. 마지막 두 문장을 끝까지 듣습니다.',
  },
  {
    id: 'L3',
    name: '안내·이야기 듣기',
    format: '듣기 3부분 · 글 하나에 세 문제',
    tip: '보기 세 묶음을 먼저 읽고, 숫자는 무엇의 숫자인지 함께 기억합니다.',
  },
  {
    id: 'R1',
    name: '업무 자료 읽기',
    format: '읽기 1부분 · 메일·공지·표·기사',
    tip: '질문을 먼저 읽고 자료에서 그 부분만 찾습니다. 표 아래의 조건도 확인합니다.',
  },
  {
    id: 'R2',
    name: '빈칸 문장 넣기',
    format: '읽기 2부분 · 앞뒤 논리',
    tip: '빈칸 앞뒤에서 짝이 되는 연결어(不是…而是, 与其…不如)를 먼저 찾습니다.',
  },
  {
    id: 'R3',
    name: '자료와 문장 연결',
    format: '읽기 3부분 · 자료 4개와 문장 5개',
    tip: '자료마다 핵심 조건을 표시한 뒤 연결합니다. 같은 자료를 두 번 고를 수 있습니다.',
  },
]

export function sectionOf(group: BctGroup): BctSectionId {
  return `${group.section === 'listening' ? 'L' : 'R'}${group.part}` as BctSectionId
}


/** Questions that the learner loaded from a file. They stay on the device. */
let personalGroups: BctGroup[] = []
let questionsById = new Map<string, { group: BctGroup; question: BctQuestion }>()
let wordsById = new Map<string, BctWord>()
let wordIdsByQuestion = new Map<string, string[]>()

export const findWord = (id: string) => wordsById.get(id)
export const allWords = () => [...wordsById.values()]
/** The words to learn from a question, of either exam. */
export const wordIdsOf = (questionId: string) => wordIdsByQuestion.get(questionId) ?? []

/** A word met in several questions is learned once, so its text is its identity. */
function indexWords() {
  const byText = new Map(BCT_WORDS.map((word) => [word.zh, word]))
  const add = (questionId: string, words: QuestionWord[]) => {
    const ids = words.map((word) => {
      const known = byText.get(word.zh) ?? {
        ...word,
        word_id: `QW-${word.zh}`,
        theme: QUESTION_WORD_THEME,
      }
      byText.set(word.zh, known)
      return known.word_id
    })
    wordIdsByQuestion.set(questionId, ids)
  }
  wordIdsByQuestion = new Map()
  for (const [questionId, words] of Object.entries(QUESTION_WORDS)) add(questionId, words)
  for (const { questions } of personalGroups) {
    for (const question of questions) if (question.words) add(question.question_id, question.words)
  }
  wordsById = new Map([...byText.values()].map((word) => [word.word_id, word]))
}

export function setPersonalGroups(groups: BctGroup[]) {
  personalGroups = groups
  questionsById = new Map(
    allGroups().flatMap((group) =>
      group.questions.map((question) => [question.question_id, { group, question }] as const),
    ),
  )
  indexWords()
}

export const personalQuestionCount = () =>
  personalGroups.reduce((sum, group) => sum + group.questions.length, 0)
export const isPersonal = (group: BctGroup) => personalGroups.includes(group)
export const allGroups = () => [...personalGroups, ...BCT_GROUPS]
export const findQuestion = (id: string) => questionsById.get(id)

export function groupsOf(sectionId: BctSectionId) {
  return allGroups().filter((group) => sectionOf(group) === sectionId)
}

setPersonalGroups([])

export function sectionName(sectionId: BctSectionId) {
  return BCT_SECTIONS.find((section) => section.id === sectionId)?.name ?? sectionId
}

export function optionsOf(group: BctGroup, question: BctQuestion): BctOption[] {
  return question.options ?? group.shared_options ?? group.materials ?? []
}
