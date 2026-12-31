import type { IconName } from '../../components/Icon'
import { findQuestion, sectionName, sectionOf } from '../bct/bctContent'
import { TSC_KINDS, findTscItem } from './tscDaily'

interface ItemInfo {
  exam: 'BCT' | 'TSC'
  /** One word for the chip. */
  short: string
  name: string
  icon: IconName
}

export function itemInfo(id: string): ItemInfo | null {
  const tsc = findTscItem(id)
  if (tsc) {
    return {
      exam: 'TSC',
      short: { reply: '대답', sentence: '문장', connective: '연결어' }[tsc.kind],
      name: TSC_KINDS[tsc.kind].name,
      icon: tsc.kind === 'connective' ? 'connect' : 'reply',
    }
  }
  const found = findQuestion(id)
  if (!found) return null
  const listening = found.group.section === 'listening'
  return {
    exam: 'BCT',
    short: listening ? '듣기' : '읽기',
    name: sectionName(sectionOf(found.group)),
    icon: listening ? 'listen' : 'read',
  }
}

/** The opening words, enough to recognise the question. */
export function titleOf(id: string) {
  const text = findTscItem(id)?.text
  if (text) return text.zh ? { lang: 'zh-CN', text: text.zh } : { lang: 'ko', text: text.ko }
  const found = findQuestion(id)
  // Texts to match only open with an instruction, so the question itself says more.
  const opening = found?.group.materials
    ? undefined
    : (found?.group.lines ?? found?.group.paragraphs)?.[0]?.zh
  return { lang: 'zh-CN', text: opening ?? found?.question.prompt.zh ?? '' }
}
