import { saveFile } from './saveFile'

/** A daily repeating calendar event in the device's local time. */
export function buildReminder(time: string, startDate: string, url: string) {
  const start = `${startDate.replaceAll('-', '')}T${time.replace(':', '')}00`
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//tsc-study//daily//KO',
    'BEGIN:VEVENT',
    'UID:bct-daily@tsc-study',
    `DTSTAMP:${start}Z`,
    `DTSTART:${start}`,
    'DURATION:PT10M',
    'RRULE:FREQ=DAILY',
    'SUMMARY:TSC·BCT 오늘 문제',
    `DESCRIPTION:${url}`,
    `URL:${url}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:TSC·BCT 오늘 문제',
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}

export function downloadReminder(time: string, startDate: string) {
  const text = buildReminder(time, startDate, `${window.location.origin}/today`)
  return saveFile('daily-four.ics', 'text/calendar;charset=utf-8', text)
}
