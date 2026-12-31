import { useEffect, useRef, useState } from 'react'

import { Icon } from '../../components/Icon'
import { allWords, type BctWord } from './bctContent'
import { Gloss } from './BctMaterial'
import type { ItemResult, WordMode } from './bctStudy'
import { useSpeech } from './useSpeech'

const PROMPTS: Record<WordMode, string> = {
  card: '뜻을 떠올려 보세요',
  learn: '새 단어',
  meaning: '무슨 뜻일까요?',
  listen: '듣고 뜻을 고르세요',
  blank: '빈칸에 들어갈 단어는?',
}
const SKILLS: Record<WordMode, string> = {
  card: '단어 뜻',
  learn: '단어 뜻',
  meaning: '단어 뜻',
  listen: '단어 듣기',
  blank: '단어 쓰임',
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[other]] = [result[other], result[index]]
  }
  return result
}

const meaningsOf = (word: BctWord) => word.ko.split(', ')

/** Words that share a meaning, such as 费用 and 成本, would give two right answers. */
function sharesMeaning(first: BctWord, second: BctWord) {
  return meaningsOf(first).some((meaning) => meaningsOf(second).includes(meaning))
}

function optionsFor(word: BctWord) {
  const others = shuffle(allWords().filter((other) => !sharesMeaning(other, word)))
  const sameTheme = others.filter((other) => other.theme === word.theme)
  const picked = sameTheme.slice(0, 2)
  return shuffle([
    word,
    ...picked,
    ...others.filter((other) => !picked.includes(other)).slice(0, 3 - picked.length),
  ])
}

interface WordCardProps {
  word: BctWord
  mode: WordMode
  onFinish: (result: ItemResult) => void
}

export function WordCard({ word, mode, onFinish }: WordCardProps) {
  const [options] = useState(() => optionsFor(word))
  const [picked, setPicked] = useState<string | null>(null)
  const [textShown, setTextShown] = useState(false)
  const { play, unavailable } = useSpeech()
  const startedAt = useRef(0)
  const [revealed, setRevealed] = useState(false)
  const answered = mode === 'learn' || picked !== null || revealed
  const speak = () =>
    void play(
      answered
        ? [
            { text: word.zh, voice: 'female' },
            { text: word.example.zh, voice: 'female' },
          ]
        : [{ text: word.zh, voice: 'female' }],
      0.85,
    )

  const finish = useRef(onFinish)
  useEffect(() => {
    startedAt.current = Date.now()
    // A new word has nothing to answer, so it can be passed at once.
    if (mode === 'learn') finish.current({ answers: [], seconds: 5 })
  }, [mode])

  const showWord =
    mode === 'card' ||
    mode === 'learn' ||
    mode === 'meaning' ||
    answered ||
    textShown ||
    unavailable

  return (
    <>
      <section
        className={`card bct-question word-card${mode === 'card' ? ' word-card--flip' : ''}`}
        aria-label={PROMPTS[mode]}
        // The button below does the same for the keyboard and screen readers.
        onClick={mode === 'card' ? () => setRevealed(true) : undefined}
      >
        <p
          className="count-label word-card__kind"
          // The place is kept, so that the word does not move.
          style={revealed ? { visibility: 'hidden' } : undefined}
        >
          {PROMPTS[mode]}
        </p>
        {mode === 'blank' && !answered ? (
          <div>
            <p className="word-card__sentence" lang="zh-CN">
              {word.example.zh.replace(word.zh, '＿＿')}
            </p>
            <p>{word.example.ko}</p>
          </div>
        ) : (
          <div>
            <p className="word-card__zh" lang="zh-CN">
              {showWord ? word.zh : '？'}
            </p>
            {mode !== 'listen' && (answered || mode === 'meaning' || mode === 'card') && (
              <button
                type="button"
                className="text-button with-icon"
                onClick={(event) => {
                  // Listening must not turn the card over.
                  event.stopPropagation()
                  speak()
                }}
              >
                <Icon name="listen" />
                듣기
              </button>
            )}
          </div>
        )}
        {mode === 'listen' && (
          <div className="secondary-actions">
            <button type="button" className="secondary-button" onClick={speak}>
              듣기
            </button>
            {!showWord && (
              <button type="button" className="text-button" onClick={() => setTextShown(true)}>
                글자로 보기
              </button>
            )}
          </div>
        )}
        {unavailable && (
          <p className="notice" role="alert">
            중국어 음성을 재생하지 못했습니다. 글자를 보고 풀어 주세요.
          </p>
        )}
        {answered && (
          <div>
            <p className="word-card__pinyin">{word.pinyin}</p>
            <p className="word-card__meaning">{word.ko}</p>
            <p className="word-card__example">
              <span lang="zh-CN">{word.example.zh}</span>
              <Gloss value={word.example} />
            </p>
          </div>
        )}
        {mode !== 'learn' && mode !== 'card' && (
          <div className="bct-options">
            {options.map((option) => {
              const isAnswer = option.word_id === word.word_id
              return (
                <button
                  key={option.word_id}
                  type="button"
                  className={[
                    'bct-option',
                    picked && isAnswer && 'bct-option--answer',
                    picked === option.word_id && !isAnswer && 'bct-option--wrong',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  disabled={picked !== null}
                  onClick={() => {
                    setPicked(option.word_id)
                    onFinish({
                      answers: [
                        {
                          id: word.word_id,
                          picked: mode === 'blank' ? option.zh : option.ko,
                          ok: isAnswer,
                          skill: SKILLS[mode],
                        },
                      ],
                      seconds: (Date.now() - startedAt.current) / 1000,
                    })
                  }}
                >
                  {mode === 'blank' ? <span lang="zh-CN">{option.zh}</span> : option.ko}
                  {picked && isAnswer && <span className="bct-option__mark">정답</span>}
                  {picked === option.word_id && !isAnswer && (
                    <span className="bct-option__mark">내 답</span>
                  )}
                </button>
              )
            })}
          </div>
        )}
      </section>
      {mode === 'card' && (
        <div className="bct-session__next">
          {!revealed && (
            <button
              type="button"
              className="primary-button full-width"
              onClick={() => setRevealed(true)}
            >
              뜻 보기
            </button>
          )}
          {revealed && (
            <div className="know-buttons">
              {[false, true].map((ok) => (
                <button
                  key={String(ok)}
                  type="button"
                  className={ok ? 'primary-button' : 'secondary-button'}
                  aria-pressed={picked === String(ok)}
                  disabled={picked !== null}
                  onClick={() => {
                    setPicked(String(ok))
                    onFinish({
                      answers: [
                        {
                          id: word.word_id,
                          picked: ok ? '알아요' : '몰라요',
                          ok,
                          skill: SKILLS.card,
                        },
                      ],
                      seconds: (Date.now() - startedAt.current) / 1000,
                    })
                  }}
                >
                  {ok ? '알아요' : '몰라요'}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  )
}
