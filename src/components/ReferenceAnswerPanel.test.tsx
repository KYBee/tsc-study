import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { findReferenceAnswer } from '../data/referenceAnswers'
import { ReferenceAnswerPanel } from './ReferenceAnswerPanel'

describe('ReferenceAnswerPanel', () => {
  it('renders nothing without an answer', () => {
    const { container } = render(<ReferenceAnswerPanel />)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows the structure, the unreviewed notice, pinyin and Korean', () => {
    const answer = findReferenceAnswer('question', 'P4-001')
    expect(answer).toBeDefined()
    render(<ReferenceAnswerPanel answer={answer} />)

    expect(screen.getByRole('heading', { name: '참고 답안' })).toBeInTheDocument()
    expect(screen.getByText(/직접 쓴 검수 전 답안/)).toBeInTheDocument()
    expect(screen.getByText(/공식 정답이나 등급 보장이\s+아닙니다/)).toBeInTheDocument()

    const structure = screen.getByRole('list', { name: '참고 답안 구조' })
    const items = within(structure).getAllByRole('listitem')
    expect(items).toHaveLength(answer!.structure_segments.length)
    answer!.structure_segments.forEach((segment, index) => {
      expect(within(items[index]).getByText(segment.label)).toBeInTheDocument()
      expect(within(items[index]).getByText(segment.content)).toBeInTheDocument()
    })
    expect(screen.getByText(answer!.answer_pinyin)).toBeInTheDocument()
    expect(screen.getByText(answer!.answer_ko)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '참고 답안 복사' })).toBeInTheDocument()
  })
})
