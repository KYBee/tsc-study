/** Texts up to this length are read at a glance and stay on one line. */
const SHORT = 42

// A quoted question or exclamation in the middle of a sentence does not end it.
const ZH_END = /(?<=[。；！？]|[。；][”’」）])(?![”’」）。；！？]|$)/u
const LATIN_END = /(?<=[^\d\s][.;!?]["”’)]*)\s+/u
// Longer openings, such as "一家公司做过一个实验：", are sentences and not labels.
const LABEL = /^([^，。；！？“”[]{1,8}：)(?=[^“”])/u

/** One sentence or condition per line, because a long block of hanzi is hard to scan. */
export function sentences(text: string): string[] {
  if (text.length <= SHORT) return [text]
  return text
    .split(/[\u4e00-\u9fff].*[。；！？，]/u.test(text) ? ZH_END : LATIN_END)
    .map((part) => part.trim())
    .filter(Boolean)
}

/** Splits "工作城市：北京。" so that the label can stand out. */
export function splitLabel(line: string): [label: string, rest: string] {
  const label = LABEL.exec(line)?.[1] ?? ''
  return [label, line.slice(label.length)]
}

/** For the widget: `**` marks bold and an empty line becomes a small gap. */
export function widgetText(text: string): string {
  const lines = sentences(text)
  if (lines.length === 1) return text
  return lines
    .map((line) => {
      const [label, rest] = splitLabel(line)
      return label ? `**${label}**${rest}` : line
    })
    .join('\n\n')
}
