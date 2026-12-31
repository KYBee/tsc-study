import { useCallback, useEffect, useRef, useState } from 'react'

import type { BctGroup, BctQuestion } from './bctContent'
import { speakLines, type SpeechLine, type SpeechResult } from './bctSpeech'

const VOICES = { 男: 'male', 女: 'female', 旁白: 'narrator' } as const

export function lineSpeech(group: BctGroup, index: number): SpeechLine[] {
  const line = group.lines?.[index]
  return line ? [{ text: line.zh, voice: VOICES[line.speaker] }] : []
}

/** The passage followed by its questions, as the real test reads them aloud. */
export function speechLinesOf(group: BctGroup, questions: BctQuestion[]): SpeechLine[] {
  return [
    ...(group.lines ?? []).map((line) => ({ text: line.zh, voice: VOICES[line.speaker] })),
    ...questions.map((question) => ({
      text: question.prompt.zh,
      voice: 'narrator' as const,
    })),
  ]
}

export function useSpeech() {
  const current = useRef<ReturnType<typeof speakLines> | null>(null)
  const [playing, setPlaying] = useState(false)
  const [unavailable, setUnavailable] = useState(false)

  const stop = useCallback(() => {
    current.current?.cancel()
    current.current = null
    setPlaying(false)
  }, [])

  const play = useCallback(async (lines: SpeechLine[], rate = 1): Promise<SpeechResult> => {
    current.current?.cancel()
    const speech = speakLines(lines, rate)
    current.current = speech
    setPlaying(true)
    setUnavailable(false)
    const result = await speech.finished
    if (current.current === speech) {
      current.current = null
      setPlaying(false)
      setUnavailable(result === 'unavailable')
    }
    return result
  }, [])

  useEffect(() => () => current.current?.cancel(), [])

  return { play, stop, playing, unavailable }
}
