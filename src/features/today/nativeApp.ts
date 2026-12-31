/** The part of the Android app that the page can call. It is absent in a browser. */
export interface AndroidApp {
  /** Answers given in the widget that this page has not stored yet, as JSON. */
  takeAnswers(): string
  ackAnswers(count: number): void
  savePlan(plan: string): void
  version(): string
  /**
   * A file of the app, written at once. The web view writes localStorage to disk minutes
   * later, so answers would be lost when Android ends the app in between.
   */
  readRecord(key: string): string
  writeRecord(key: string, text: string): boolean
  saveFile(name: string, text: string): boolean
  /** Asks the launcher to place the widget. False when the launcher cannot. */
  addWidget(): boolean
  /** Questions that were put into this build of the app, or an empty string. */
  personalQuestions(): string
  speak(id: string, text: string, rate: number, pitch: number, voice: string): void
  stopSpeaking(): void
  /** Names of the installed Mandarin voices, as a JSON array. */
  voices(): string
}

declare global {
  interface Window {
    AndroidApp?: AndroidApp
    __androidSpeechDone?: (id: string, ok: boolean) => void
  }
}

export const androidApp = () => (typeof window === 'undefined' ? undefined : window.AndroidApp)

/** Android's web view has no speech synthesis, so the browser API is mapped to the app's. */
export function installAndroidSpeech() {
  const app = androidApp()
  if (!app || typeof window.speechSynthesis !== 'undefined') return

  class Utterance {
    text: string
    lang = 'zh-CN'
    voice: { name: string } | null = null
    rate = 1
    pitch = 1
    onend: (() => void) | null = null
    onerror: (() => void) | null = null
    constructor(text: string) {
      this.text = text
    }
  }

  let count = 0
  const waiting = new Map<string, Utterance>()
  window.__androidSpeechDone = (id, ok) => {
    const utterance = waiting.get(id)
    waiting.delete(id)
    if (ok) utterance?.onend?.()
    else utterance?.onerror?.()
  }
  const synthesis = {
    getVoices: () =>
      (JSON.parse(app.voices()) as string[]).map((name) => ({ name, lang: 'zh-CN' })),
    speak(utterance: Utterance) {
      const id = String((count += 1))
      waiting.set(id, utterance)
      app.speak(id, utterance.text, utterance.rate, utterance.pitch, utterance.voice?.name ?? '')
    },
    cancel() {
      waiting.clear()
      app.stopSpeaking()
    },
    addEventListener() {},
    removeEventListener() {},
  }
  Object.assign(window, { speechSynthesis: synthesis, SpeechSynthesisUtterance: Utterance })
}
