import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import { App } from './App'

const STUDY_KEY = 'tsc-study:bct-study:v2'
const DAY = { sessions: 1, daily: 1, seconds: 0, readSeconds: 0, readQuestions: 0 }

const store = (value: object) => window.localStorage.setItem(STUDY_KEY, JSON.stringify(value))
const stored = () => JSON.parse(window.localStorage.getItem(STUDY_KEY) ?? '{}')

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})

describe('daily questions and BCT section', () => {
  it('switches between TSC and BCT with their own bottom menus', async () => {
    const user = userEvent.setup()
    render(<App initialEntries={['/']} />)

    await user.click(
      within(screen.getByRole('navigation', { name: '시험 선택' })).getByRole('link', {
        name: 'BCT',
      }),
    )
    expect(await screen.findByRole('heading', { name: /^문제 \d+개$/ })).toBeVisible()
    const menu = within(screen.getByRole('navigation', { name: '하단 메뉴' }))
    expect(menu.getByRole('link', { name: /시험 안내/ })).toHaveAttribute('href', '/bct/guide')
    expect(menu.queryByRole('link', { name: /나의 답변/ })).not.toBeInTheDocument()
  })

  it('hides the listening question and script until it is answered', async () => {
    const user = userEvent.setup()
    render(<App initialEntries={['/bct/practice/L1']} />)

    expect(await screen.findByText('질문은 음성으로만 나옵니다')).toBeVisible()
    expect(screen.queryByText('会议几点开始？')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '듣기' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('중국어 음성을 재생하지 못했습니다')

    await user.click(screen.getByRole('button', { name: /九点半/ }))
    expect(screen.getByText('会议几点开始？')).toBeVisible()
    expect(screen.getByText(/틀렸습니다/)).toBeVisible()
    expect(screen.getByText(/张经理，明天的会议/)).toBeVisible()
  })

  it('lists a missed question and removes it after a correct answer', async () => {
    const user = userEvent.setup()
    store({ cards: { 'BCT-L1-G01-Q1': { box: 0, due: '2020-01-01' } }, log: [], days: {} })
    render(<App initialEntries={['/today/mistakes']} />)

    expect(await screen.findByRole('heading', { name: '틀린 문제 1개' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: '1문제 다시 풀기' }))
    await user.click(await screen.findByRole('button', { name: /十点半/ }))
    cleanup()
    render(<App initialEntries={['/today/mistakes']} />)
    expect(await screen.findByRole('heading', { name: '틀린 문제 0개' })).toBeVisible()
  })

  it('asks the daily questions, resumes them after leaving, and lists them in the record', async () => {
    const user = userEvent.setup()
    render(<App initialEntries={['/today']} />)

    expect(await screen.findByRole('heading', { name: '오늘의 4문제' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: '풀기' }))
    expect(await screen.findByText('1/4')).toBeVisible()
    const option = () => document.querySelector<HTMLElement>('.bct-option')!
    await user.click(option())
    await user.click(screen.getByRole('link', { name: '나가기' }))
    await user.click(await screen.findByRole('button', { name: '남은 3문제 풀기' }))
    expect(await screen.findByText('2/4')).toBeVisible()
    await user.click(option())
    expect(screen.getByRole('heading', { name: '말해 보기' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: '다음' }))
    await user.click(option())
    await user.click(screen.getByRole('button', { name: '다음' }))
    await user.click(option())
    await user.click(screen.getByRole('button', { name: '결과 보기' }))
    await user.click(screen.getByRole('link', { name: '확인' }))

    expect(await screen.findByRole('heading', { name: '오늘 문제 끝' })).toBeVisible()
    expect(screen.getByText('1일째 이어 가는 중')).toBeVisible()
    const rows = within(screen.getByRole('region', { name: '오늘의 문제' }))
    expect(rows.getAllByText(/^정답 [A-D]$/)[0]).not.toBeVisible()
    await user.click(rows.getByText('연결어'))
    expect(rows.getAllByText(/^정답 [A-D]$/)[3]).toBeVisible()
    expect(rows.getByRole('link', { name: '오늘 문장 말해 보기' })).toHaveAttribute(
      'href',
      '/today/speak',
    )
    await user.click(screen.getByRole('link', { name: '오늘 푼 문제 보기' }))
    expect(await screen.findByRole('heading', { name: /푼 문제 4\s*개/ })).toBeVisible()
    expect(stored().log).toHaveLength(4)
  })

  it('explains the wrong pick and teaches the words of the day', async () => {
    const user = userEvent.setup()
    render(<App initialEntries={['/bct/practice/L1']} />)
    await user.click(await screen.findByRole('button', { name: /九点半/ }))
    expect(screen.getByText('내 답 B')).toBeVisible()
    const others = screen.getByText('다른 보기가 틀린 이유')
    expect(within(others.parentElement!).getAllByText(/^[AC-D]$/)[0]).not.toBeVisible()
    await user.click(others)
    expect(screen.getByRole('list', { name: '다른 보기 해설' }).children).toHaveLength(2)
    cleanup()

    render(<App initialEntries={['/today']} />)
    await user.click(await screen.findByRole('button', { name: '단어 10개 외우기' }))
    await user.click(await screen.findByRole('button', { name: '뜻 보기' }))
    await user.click(screen.getByRole('button', { name: '알아요' }))
    expect(screen.getByText('2/10')).toBeVisible()
    await user.click(screen.getByRole('button', { name: '되돌리기' }))
    expect(screen.getByText('1/10')).toBeVisible()
    expect(stored().log).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: '뜻 보기' }))
    await user.click(screen.getByRole('button', { name: '알아요' }))
    expect(screen.getByRole('button', { name: '뜻 보기' })).toBeVisible()
    await user.click(screen.getByRole('link', { name: '나가기' }))
    expect(await screen.findByRole('button', { name: '단어 9개 외우기' })).toBeVisible()
  })

  it('loads a question file and rejects other files', async () => {
    const user = userEvent.setup()
    render(<App initialEntries={['/today/settings']} />)
    const input = await screen.findByLabelText('문제 파일이나 백업 불러오기')

    await user.upload(input, new File(['{"a":1}'], 'other.json', { type: 'application/json' }))
    expect(await screen.findByText(/쓸 수 있는 파일이 아닙니다/)).toBeVisible()

    const text = (zh: string) => ({ zh, pinyin: '', ko: zh })
    const group = {
      group_id: 'MY-1',
      section: 'reading',
      part: 1,
      paragraphs: [text('通知')],
      questions: [
        {
          question_id: 'MY-1-Q1',
          number: 1,
          prompt: text('这是什么？'),
          options: ['A', 'B', 'C', 'D'].map((key) => ({ key, ...text(key) })),
          answer: 'A',
          explanation: '설명',
          skill: '주제',
        },
      ],
    }
    const file = JSON.stringify({ type: 'bct-questions', groups: [group] })
    await user.upload(input, new File([file], 'mine.json', { type: 'application/json' }))
    expect(await screen.findByText(/문제 1개를 불러왔습니다/)).toBeVisible()
    await user.click(screen.getByRole('link', { name: 'BCT' }))
    expect(await screen.findByRole('heading', { name: '문제 324개' })).toBeVisible()
  })

  it('changes the number of daily questions and shows the progress', async () => {
    const user = userEvent.setup()
    render(<App initialEntries={['/today/settings']} />)
    expect(await screen.findByRole('heading', { name: '하루 4문제' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'TSC 늘리기' }))
    await user.click(screen.getByRole('button', { name: 'BCT 줄이기' }))
    await user.click(screen.getByRole('button', { name: 'TSC 늘리기' }))
    expect(screen.getByRole('heading', { name: '하루 5문제' })).toBeVisible()
    const menu = within(screen.getByRole('navigation', { name: '하단 메뉴' }))
    await user.click(menu.getByRole('link', { name: '오늘' }))
    expect(screen.getByRole('heading', { name: '오늘의 5문제' })).toBeVisible()
    await user.click(menu.getByRole('link', { name: '기록' }))
    expect(screen.getByRole('heading', { name: '진행률' })).toBeVisible()
    expect(screen.getByText('0/95')).toBeVisible()
  })

  it('survives a broken record', async () => {
    const user = userEvent.setup()
    store({ cards: 'broken', session: { items: [{ kind: 'question', id: 'gone' }] }, days: { x: DAY } })
    render(<App initialEntries={['/today']} />)

    await user.click(await screen.findByRole('button', { name: '풀기' }))
    expect(await screen.findByText('1/4')).toBeVisible()
    expect(stored()).toMatchObject({ cards: {}, days: { x: DAY } })
  })
})
