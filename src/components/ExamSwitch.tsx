import { Link, useLocation } from 'react-router-dom'

import { sectionOfPath } from '../app/navigationContext'

const SECTIONS = [
  { id: 'today', label: '오늘', path: '/today' },
  { id: 'tsc', label: 'TSC', path: '/' },
  { id: 'bct', label: 'BCT', path: '/bct' },
]

export function ExamSwitch() {
  const current = sectionOfPath(useLocation().pathname)
  return (
    <nav className="exam-switch" aria-label="시험 선택">
      {SECTIONS.map((section) => (
        <Link
          key={section.id}
          to={section.path}
          aria-current={section.id === current ? 'true' : undefined}
        >
          {section.label}
        </Link>
      ))}
    </nav>
  )
}
