import { Route, Routes } from 'react-router-dom'

import { NotFoundScreen } from '../question/NotFoundScreen'
import { MistakeNoteScreen } from './MistakeNoteScreen'
import { RecordScreen } from './RecordScreen'
import { SessionScreen } from './SessionScreen'
import { SettingsScreen } from './SettingsScreen'
import { SpeakScreen, SpeakTodayScreen } from './SpeakScreen'
import { TodayScreen } from './TodayScreen'

export default function TodayRoutes() {
  return (
    <Routes>
      <Route index element={<TodayScreen />} />
      <Route path="session" element={<SessionScreen />} />
      <Route path="speak" element={<SpeakTodayScreen />} />
      <Route path="speak/:itemId" element={<SpeakScreen />} />
      <Route path="mistakes" element={<MistakeNoteScreen />} />
      <Route path="settings" element={<SettingsScreen />} />
      <Route path="record" element={<RecordScreen />} />
      <Route path="*" element={<NotFoundScreen />} />
    </Routes>
  )
}
