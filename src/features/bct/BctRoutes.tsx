import { Route, Routes } from 'react-router-dom'

import { NotFoundScreen } from '../question/NotFoundScreen'
import { BctGuideScreen } from './BctGuideScreen'
import { BctLibraryScreen } from './BctLibraryScreen'
import { BctPracticeScreen } from './BctPracticeScreen'
import { BctWordsScreen } from './BctWordsScreen'

export default function BctRoutes() {
  return (
    <Routes>
      <Route index element={<BctLibraryScreen />} />
      <Route path="practice/:section" element={<BctPracticeScreen />} />
      <Route path="words" element={<BctWordsScreen />} />
      <Route path="guide" element={<BctGuideScreen />} />
      <Route path="*" element={<NotFoundScreen />} />
    </Routes>
  )
}
