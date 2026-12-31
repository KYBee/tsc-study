import { z } from 'zod'

import notesJson from '../../../data/working/answer-notes-v1/notes.json'
import itemsJson from '../../../data/working/tsc-daily-v1/items.json'

const text = z.string().min(1)
const trilingualSchema = z.object({ zh: z.string(), pinyin: z.string(), ko: z.string() })

const tscItemSchema = z.object({
  item_id: text,
  kind: z.enum(['reply', 'sentence', 'connective']),
  /** The original speaking question and its reference answer. */
  speak: z
    .object({
      part: z.number().int(),
      zh: text,
      pinyin: text,
      ko: text,
      answer_zh: text,
      answer_pinyin: text,
      answer_ko: text,
    })
    .nullable(),
  context: z.string().nullable(),
  context_ko: z.string().nullable(),
  text: trilingualSchema,
  options: z.array(trilingualSchema.extend({ key: text, note: text.optional() })).min(2),
  answer: text,
  explanation: text,
})

export type TscItem = z.infer<typeof tscItemSchema>
export type TscSlot = 'T1' | 'T2'

/** Reasons written for one question replace the general one. */
const WHY = z.record(z.string(), z.object({ why: text.optional() })).parse(notesJson)
export const TSC_ITEMS = z
  .array(tscItemSchema)
  .parse(itemsJson)
  .map((item) => ({ ...item, explanation: WHY[item.item_id]?.why ?? item.explanation }))
const BY_ID = new Map(TSC_ITEMS.map((item) => [item.item_id, item]))
export const findTscItem = (id: string) => BY_ID.get(id)

export const TSC_KINDS: Record<TscItem['kind'], { name: string; prompt: string }> = {
  reply: { name: '알맞은 대답', prompt: '이 말에 알맞은 대답은?' },
  sentence: { name: '맞는 문장', prompt: '뜻에 맞는 바른 문장은?' },
  connective: { name: '연결어', prompt: '빈칸에 알맞은 말은?' },
}

export const tscSlotOf = (item: TscItem): TscSlot => (item.kind === 'connective' ? 'T2' : 'T1')

/** Daily order. A corrected sentence follows every fifth reply so that the days differ. */
export const TSC_BY_SLOT: Record<TscSlot, TscItem[]> = (() => {
  const sentences = TSC_ITEMS.filter((item) => item.kind === 'sentence')
  return {
    T1: TSC_ITEMS.filter((item) => item.kind === 'reply').flatMap((item, index) => [
      item,
      ...(index % 5 === 4 ? sentences.slice((index - 4) / 5, (index + 1) / 5) : []),
    ]),
    T2: TSC_ITEMS.filter((item) => item.kind === 'connective'),
  }
})()
