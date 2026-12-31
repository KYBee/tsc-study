import { useState } from 'react'
import { Link } from 'react-router-dom'

import { BCT_THEMES, QUESTION_WORD_THEME, allWords } from './bctContent'
import { Gloss } from './BctMaterial'
import { useStudy } from '../today/useStudy'
import { useSpeech } from './useSpeech'

export function BctWordsScreen() {
  const { state } = useStudy()
  const { play, unavailable } = useSpeech()
  const [theme, setTheme] = useState<string>(BCT_THEMES[0])
  const [hideMeaning, setHideMeaning] = useState(false)
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())
  // Words of questions that were not asked yet would give those questions away.
  const words = allWords().filter(
    (word) =>
      word.theme === theme && (theme !== QUESTION_WORD_THEME || state.cards[word.word_id]),
  )

  return (
    <div className="page">
      <header className="page-header page-header--compact">
        <Link className="back-link" to="/bct">
          ← 골라 풀기
        </Link>
        <h1>단어장</h1>
        <p>오늘 공부에서 배운 단어는 1일, 3일, 7일, 14일, 30일 뒤에 다시 나옵니다.</p>
      </header>
      <div className="simple-filter-tabs" role="group" aria-label="주제">
        {[QUESTION_WORD_THEME, ...BCT_THEMES].map((item) => (
          <button
            key={item}
            type="button"
            className="filter-chip"
            aria-pressed={theme === item}
            onClick={() => setTheme(item)}
          >
            {item}
          </button>
        ))}
      </div>
      <label className="bct-check">
        <input
          type="checkbox"
          checked={hideMeaning}
          onChange={(event) => {
            setHideMeaning(event.target.checked)
            setOpened(new Set())
          }}
        />
        뜻 가리기
      </label>
      {unavailable && (
        <p className="notice" role="alert">
          중국어 음성을 재생하지 못했습니다. 기기에 중국어(간체) 음성이 있는지 확인하세요.
        </p>
      )}
      <ul className="card-list">
        {words.map((word) => (
          <li key={word.word_id} className="card bct-word">
            <div className="section-heading">
              <p className="bct-word__zh" lang="zh-CN">
                {word.zh}
              </p>
              <button
                type="button"
                className="text-button"
                aria-label={`${word.zh} 듣기`}
                onClick={() =>
                  void play(
                    [
                      { text: word.zh, voice: 'female' },
                      { text: word.example.zh, voice: 'female' },
                    ],
                    0.85,
                  )
                }
              >
                듣기
              </button>
            </div>
            {hideMeaning && !opened.has(word.word_id) ? (
              <button
                type="button"
                className="text-button"
                onClick={() => setOpened(new Set([...opened, word.word_id]))}
              >
                뜻 보기
              </button>
            ) : (
              <>
                <p>
                  <Gloss value={word} />
                </p>
                <p className="bct-word__example">
                  <span lang="zh-CN">{word.example.zh}</span>
                  <Gloss value={word.example} />
                </p>
              </>
            )}
            {state.cards[word.word_id] && (
              <p className="count-label">다음 복습 {state.cards[word.word_id].due.slice(5)}</p>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
