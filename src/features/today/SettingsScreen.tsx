import { useState } from 'react'

import { personalQuestionCount } from '../bct/bctContent'
import {
  EXAMS,
  MAX_PER_EXAM,
  MAX_WORDS,
  addDays,
  progressOf,
  setPerDay,
  setWordsPerDay,
  type Exam,
} from '../bct/bctStudy'
import { downloadReminder } from './calendarReminder'
import { androidApp } from './nativeApp'
import { saveFile } from './saveFile'
import { backupText, useStudy } from './useStudy'

const KINDS: Record<Exam, string> = { BCT: '듣기·읽기', TSC: '대답·연결어' }

export function SettingsScreen() {
  const { state, today, update, importFile } = useStudy()
  const [time, setTime] = useState('07:30')
  const [message, setMessage] = useState('')
  const total = state.perDay.BCT + state.perDay.TSC
  const progress = progressOf(state, today)
  const personal = personalQuestionCount()

  return (
    <div className="page">
      <header className="hero hero--compact">
        <p className="eyebrow">설정</p>
        <h1>하루 {total}문제</h1>
      </header>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}

      <section className="card bct-settings" aria-labelledby="count-title">
        <h2 id="count-title">하루 문제와 단어</h2>
        {EXAMS.map((name) => {
          const value = state.perDay[name]
          const left = progress.slots
            .filter((slot) => slot.exam === name)
            .reduce((sum, slot) => sum + slot.count - slot.done, 0)
          const change = (next: number) =>
            update((current) => setPerDay(current, name, next, today))
          return (
            <div key={name} className="stepper" role="group" aria-label={name}>
              <span>
                <strong>{name}</strong>
                <small>
                  {KINDS[name]} · 남은 문제 {left}개
                </small>
              </span>
              <button
                type="button"
                aria-label={`${name} 줄이기`}
                disabled={value === 0 || total === 1}
                onClick={() => change(value - 1)}
              >
                −
              </button>
              <output>{value}</output>
              <button
                type="button"
                aria-label={`${name} 늘리기`}
                disabled={value === MAX_PER_EXAM}
                onClick={() => change(value + 1)}
              >
                +
              </button>
            </div>
          )
        })}
        <div className="stepper" role="group" aria-label="단어">
          <span>
            <strong>단어</strong>
            <small>그날 문제에 나온 단어</small>
          </span>
          <button
            type="button"
            aria-label="단어 줄이기"
            disabled={state.wordsPerDay === 0}
            onClick={() => update((now) => setWordsPerDay(now, now.wordsPerDay - 5, today))}
          >
            −
          </button>
          <output>{state.wordsPerDay}</output>
          <button
            type="button"
            aria-label="단어 늘리기"
            disabled={state.wordsPerDay === MAX_WORDS}
            onClick={() => update((now) => setWordsPerDay(now, now.wordsPerDay + 5, today))}
          >
            +
          </button>
        </div>
        <p>오늘 문제부터 앱과 위젯에 함께 바뀝니다. 이미 푼 문제는 그대로 남습니다.</p>
      </section>

      <section className="card bct-settings" aria-labelledby="remind-title">
        <h2 id="remind-title">위젯·알림·시험일</h2>
        {androidApp() && (
          <button
            type="button"
            className="secondary-button"
            onClick={() =>
              setMessage(
                androidApp()?.addWidget()
                  ? ''
                  : '홈 화면을 길게 누르고 위젯에서 ‘짬짬중국어’를 골라 주세요.',
              )
            }
          >
            홈 화면에 위젯 추가
          </button>
        )}
        <label>
          알림 시각
          <input type="time" value={time} onChange={(event) => setTime(event.target.value)} />
        </label>
        <button
          type="button"
          className="secondary-button"
          disabled={!time}
          onClick={() => setMessage(downloadReminder(time, addDays(today, 1)))}
        >
          캘린더에 넣기
        </button>
        <p>내려받은 파일을 열면 캘린더에 매일 반복 알림이 추가됩니다.</p>
        <label>
          BCT 시험일
          <input
            type="date"
            value={state.examDate}
            onChange={(event) => {
              const examDate = event.target.value
              update((current) => ({ ...current, examDate }))
            }}
          />
        </label>
      </section>

      <section className="card bct-settings" aria-labelledby="file-title">
        <h2 id="file-title">백업·불러오기</h2>
        <p>
          기록은 이 기기에만 저장됩니다. 기기를 바꾸거나 앱을 지우기 전에 백업하세요.
          {personal > 0 && ` 불러온 문제는 ${personal}개입니다.`}
        </p>
        <button
          type="button"
          className="secondary-button"
          onClick={() =>
            setMessage(
              saveFile(`study-backup-${today}.json`, 'application/json', backupText(state)),
            )
          }
        >
          기록 백업하기
        </button>
        <label className="secondary-button file-button">
          문제 파일이나 백업 불러오기
          <input
            type="file"
            accept=".json,application/json"
            onChange={async (event) => {
              const input = event.target
              const file = input.files?.[0]
              if (!file) return
              setMessage(importFile(await file.text()))
              input.value = ''
            }}
          />
        </label>
      </section>
      {androidApp() && <p className="count-label">짬짬중국어 {androidApp()?.version()}</p>}
    </div>
  )
}
