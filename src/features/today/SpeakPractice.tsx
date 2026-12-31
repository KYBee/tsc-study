import { useEffect, useRef, useState } from 'react'

import { Icon } from '../../components/Icon'
import { Gloss } from '../bct/BctMaterial'
import { useSpeech } from '../bct/useSpeech'
import type { TscItem } from './tscDaily'

/** Answer time of the real test, in seconds. */
const LIMITS: Record<number, number> = { 3: 15, 4: 25, 5: 50, 6: 40 }

/** Says the answer aloud, records it and plays it back. Recordings are not stored. */
export function SpeakPractice({
  item,
  title = '말해 보기',
  onSpoken,
}: {
  item: TscItem
  title?: string
  /** Called after each finished recording. */
  onSpoken: () => void
}) {
  const { play, unavailable } = useSpeech()
  const recorder = useRef<MediaRecorder | null>(null)
  const opening = useRef(false)
  const mounted = useRef(true)
  const [left, setLeft] = useState<number | null>(null)
  const [url, setUrl] = useState('')
  const [message, setMessage] = useState('')
  const limit = LIMITS[item.speak?.part ?? 3] ?? 25
  const recording = left !== null

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (recorder.current?.state === 'recording') recorder.current.stop()
    }
  }, [])
  useEffect(() => () => URL.revokeObjectURL(url), [url])
  useEffect(() => {
    if (left === null) return
    const timer = window.setTimeout(() => {
      if (left <= 1) recorder.current?.stop()
      else setLeft(left - 1)
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [left])

  const record = async () => {
    if (opening.current) return
    opening.current = true
    setMessage('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const release = () => stream.getTracks().forEach((track) => track.stop())
      if (!mounted.current) return release()
      const next = new MediaRecorder(stream)
      const chunks: Blob[] = []
      next.ondataavailable = (event) => chunks.push(event.data)
      next.onstop = () => {
        release()
        if (!mounted.current) return
        setLeft(null)
        setUrl(URL.createObjectURL(new Blob(chunks, { type: next.mimeType })))
        onSpoken()
      }
      recorder.current = next
      next.start()
      setLeft(limit)
    } catch {
      setMessage('마이크를 쓸 수 없습니다. 설정에서 마이크 권한을 허용해 주세요.')
    } finally {
      opening.current = false
    }
  }

  return (
    <section className="card today-speak" aria-label={title}>
      <h2>{title}</h2>
      {item.speak ? (
        <>
          <p>
            <span lang="zh-CN">{item.speak.zh}</span>
            <Gloss value={item.speak} />
          </p>
          <p className="count-label">
            TSC {item.speak.part}부분 · {limit}초
          </p>
          <button
            type="button"
            className="secondary-button"
            disabled={recording}
            onClick={() => void play([{ text: item.speak!.zh, voice: 'narrator' }])}
          >
            질문 듣기
          </button>
        </>
      ) : (
        <>
          <p>이 뜻을 중국어로 말해 보세요.</p>
          <p>{item.text.ko}</p>
          <details>
            <summary>바른 문장</summary>
            <p lang="zh-CN">{item.options.find((option) => option.key === item.answer)?.zh}</p>
          </details>
        </>
      )}
      <button
        type="button"
        className={
          recording
            ? 'primary-button full-width with-icon'
            : 'secondary-button full-width with-icon'
        }
        onClick={() => (recording ? recorder.current?.stop() : void record())}
      >
        <Icon name="mic" />
        {recording ? `녹음 끝내기 (${left}초)` : url ? '다시 녹음하기' : '녹음하기'}
      </button>
      {url && !recording && <audio controls src={url} aria-label="내 녹음" />}
      {(message || unavailable) && (
        <p className="notice" role="alert">
          {message || '중국어 음성을 재생하지 못했습니다.'}
        </p>
      )}
      {item.speak && (
        <details>
          <summary>참고 답안</summary>
          <p>
            <span lang="zh-CN">{item.speak.answer_zh}</span>
            <Gloss
              value={{
                zh: item.speak.answer_zh,
                pinyin: item.speak.answer_pinyin,
                ko: item.speak.answer_ko,
              }}
            />
          </p>
          <button
            type="button"
            className="text-button"
            onClick={() => void play([{ text: item.speak!.answer_zh, voice: 'female' }])}
          >
            답안 듣기
          </button>
          <p className="count-label">원어민 검수 전 답안입니다</p>
        </details>
      )}
    </section>
  )
}
