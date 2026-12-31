export interface SpeechLine {
  text: string
  voice: 'male' | 'female' | 'narrator'
}

export type SpeechResult = 'done' | 'cancelled' | 'unavailable'

const MALE_VOICE = /eddy|reed|rocko|grandpa|yunxi|yunyang|yunjian|kangkang|\bmale/i
const PREFERRED_FEMALE_VOICE = /tingting|xiaoxiao|xiaoyi|huihui|yaoyao|google/i

export function pickVoice(voices: SpeechSynthesisVoice[], role: SpeechLine['voice']) {
  const chinese = voices.filter((voice) => /^zh([-_]cn|[-_]hans|$)/i.test(voice.lang))
  const male = chinese.find((voice) => MALE_VOICE.test(voice.name))
  const female =
    chinese.find((voice) => PREFERRED_FEMALE_VOICE.test(voice.name)) ??
    chinese.find((voice) => !MALE_VOICE.test(voice.name)) ??
    chinese[0]
  if (role === 'male') return { voice: male ?? female, pitch: male ? 1 : 0.6 }
  return { voice: female, pitch: role === 'narrator' ? 0.9 : 1.1 }
}

function loadVoices(synthesis: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const voices = synthesis.getVoices()
  if (voices.length > 0) return Promise.resolve(voices)
  // Chrome fills the list asynchronously after the first call.
  return new Promise((resolve) => {
    const finish = () => {
      window.clearTimeout(timer)
      synthesis.removeEventListener?.('voiceschanged', finish)
      resolve(synthesis.getVoices())
    }
    const timer = window.setTimeout(finish, 1500)
    synthesis.addEventListener?.('voiceschanged', finish)
  })
}

/** Speaks the lines in order. `cancel` settles the promise with "cancelled". */
export function speakLines(lines: SpeechLine[], rate: number) {
  let cancelled = false
  let settle: ((result: SpeechResult) => void) | undefined

  const run = async (): Promise<SpeechResult> => {
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      return 'unavailable'
    }
    const synthesis = window.speechSynthesis
    const voices = await loadVoices(synthesis)
    if (cancelled) return 'cancelled'
    if (!pickVoice(voices, 'female').voice) return 'unavailable'
    synthesis.cancel()

    for (const line of lines) {
      const { voice, pitch } = pickVoice(voices, line.voice)
      const utterance = new SpeechSynthesisUtterance(line.text)
      utterance.lang = 'zh-CN'
      utterance.voice = voice ?? null
      utterance.pitch = pitch
      utterance.rate = rate
      const result = await new Promise<SpeechResult>((resolve) => {
        // Some browsers never fire "end", so a generous limit moves the exam on.
        const limit = window.setTimeout(
          () => finish('done'),
          6000 + (line.text.length * 600) / rate,
        )
        const finish = (value: SpeechResult) => {
          window.clearTimeout(limit)
          resolve(value)
        }
        settle = finish
        utterance.onend = () => finish('done')
        utterance.onerror = () => finish('unavailable')
        synthesis.speak(utterance)
      })
      settle = undefined
      if (cancelled) return 'cancelled'
      if (result !== 'done') return result
    }
    return 'done'
  }

  return {
    finished: run().catch((): SpeechResult => 'unavailable'),
    cancel() {
      cancelled = true
      settle?.('cancelled')
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    },
  }
}
