import { Icon } from '../../components/Icon'
import { itemInfo } from './itemInfo'

/** BCT is filled and TSC is outlined, so the exam is never told by color alone. */
export function ExamChip({ id }: { id: string }) {
  const info = itemInfo(id)
  if (!info) return null
  return (
    <span className={info.exam === 'TSC' ? 'exam-chip exam-chip--tsc' : 'exam-chip'}>
      <Icon name={info.icon} />
      {info.exam}
    </span>
  )
}
