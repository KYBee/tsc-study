/** Line icons on a 24 by 24 grid. The Android widget uses the same shapes. */
const PATHS = {
  listen: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z',
  read: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
  reply: 'M4 5h16v11h-9l-4 4v-4H4z',
  connect:
    'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
  mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4',
  check: 'M5 12l5 5L19 7',
  cross: 'M6 6l12 12M18 6L6 18',
  calendar: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4',
  chart: 'M5 20v-7M12 20V5M19 20V10',
  book: 'M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14',
  repeat: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6',
  pencil: 'M4 20l1-4L16 5l3 3L8 19z',
  alert: 'M12 4l9 16H3zM12 10v4M12 17v.5',
  cards: 'M4 8h12v12H4zM8 8V4h12v12h-4',
  sliders: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
  info: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM12 11v5M12 8v.5',
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
