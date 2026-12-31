import { Link, useLocation } from 'react-router-dom'

import { Icon } from './Icon'
import { getSafeReturnPath, sectionOfPath } from '../app/navigationContext'

const TABS = [
  { label: '학습', icon: 'book', path: '/' },
  { label: '복습', icon: 'repeat', path: '/review' },
  { label: '나의 답변', icon: 'pencil', path: '/my-answers' },
  { label: '실수 노트', icon: 'alert', path: '/mistakes' },
] as const

const TODAY_TABS = [
  { label: '오늘', icon: 'calendar', path: '/today' },
  { label: '오답노트', icon: 'alert', path: '/today/mistakes' },
  { label: '기록', icon: 'chart', path: '/today/record' },
  { label: '설정', icon: 'sliders', path: '/today/settings' },
] as const

const BCT_TABS = [
  { label: '골라 풀기', icon: 'book', path: '/bct' },
  { label: '단어장', icon: 'cards', path: '/bct/words' },
  { label: '시험 안내', icon: 'info', path: '/bct/guide' },
] as const

const SECTION_TABS = { today: TODAY_TABS, tsc: TABS, bct: BCT_TABS }
type TabPath = (typeof SECTION_TABS)[keyof typeof SECTION_TABS][number]['path']

function isActiveTab(
  pathname: string,
  path: TabPath,
  returnTo: string,
) {
  const isQuestionFlow = pathname.startsWith('/questions/')
  if (isQuestionFlow && returnTo === '/my-answers') {
    return path === '/my-answers'
  }
  if (path === '/') {
    return (
      pathname === '/' ||
      pathname.startsWith('/parts/') ||
      pathname.startsWith('/questions/')
    )
  }
  if (path === '/today') return pathname === path || pathname.startsWith('/today/speak')
  if (path === '/bct') return pathname === path || pathname.startsWith('/bct/practice/')
  return pathname === path || pathname.startsWith(`${path}/`)
}

export function BottomNavigation() {
  const { pathname, state } = useLocation()
  const returnTo = getSafeReturnPath(state)

  return (
    <nav className="bottom-navigation" aria-label="하단 메뉴">
      <div className="bottom-navigation__inner">
        {SECTION_TABS[sectionOfPath(pathname)].map((tab) => {
          const active = isActiveTab(pathname, tab.path, returnTo)
          return (
            <Link
              key={tab.path}
              className={active ? 'bottom-tab bottom-tab--active' : 'bottom-tab'}
              to={tab.path}
              aria-current={active ? 'page' : undefined}
            >
              <Icon name={tab.icon} />
              <span>{tab.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
