import type { BctGroup, Trilingual } from './bctContent'
import { Sentences } from './Sentences'

export function Gloss({ value }: { value: Trilingual }) {
  return (
    <>
      {value.pinyin && (
        <span className="bct-gloss language-pinyin" lang="zh-Latn">
          <Sentences text={value.pinyin} />
        </span>
      )}
      {value.ko !== value.zh && (
        <span className="bct-gloss language-ko">
          <Sentences text={value.ko} />
        </span>
      )}
    </>
  )
}

function Chart({ table }: { table: NonNullable<BctGroup['table']> }) {
  const values = table.rows.flatMap((row) => row.slice(1).map(Number))
  const max = Math.ceil(Math.max(...values) / 100) * 100
  const height = 150
  const slot = 78
  const base = height + 22
  const series = table.head.slice(1)
  return (
    <div className="bct-chart">
      <p className="bct-chart__legend">
        {series.map((item, index) => (
          <span key={item.zh}>
            <i className={`bct-chart__key bct-chart__fill-${index + 1}`} aria-hidden="true" />
            <span lang="zh-CN">{item.zh}</span>
          </span>
        ))}
      </p>
      <svg viewBox={`0 0 ${slot * table.rows.length} ${base + 24}`} aria-hidden="true">
        {[0, max / 2, max].map((tick) => (
          <line
            key={tick}
            className="bct-chart__grid"
            x1="0"
            x2={slot * table.rows.length}
            y1={base - (tick / max) * height}
            y2={base - (tick / max) * height}
          />
        ))}
        {table.rows.map((row, rowIndex) => (
          <g key={row[0]}>
            {row.slice(1).map((cell, index) => {
              const barHeight = (Number(cell) / max) * height
              const x = rowIndex * slot + 14 + index * 26
              const top = base - barHeight
              return (
                <g key={series[index].zh}>
                  <path
                    className={`bct-chart__fill-${index + 1}`}
                    d={`M${x} ${base}V${top + 4}q0-4 4-4h16q4 0 4 4V${base}z`}
                  >
                    <title>{`${row[0]} ${series[index].zh}: ${cell}`}</title>
                  </path>
                  <text className="bct-chart__value" x={x + 12} y={top - 5}>
                    {cell}
                  </text>
                </g>
              )
            })}
            <text className="bct-chart__label" x={rowIndex * slot + 39} y={base + 17}>
              {row[0]}
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}

function DataTable({ table, gloss }: { table: NonNullable<BctGroup['table']>; gloss: boolean }) {
  return (
    <div className="bct-table-wrap" tabIndex={0} role="region" aria-label={table.caption.ko}>
      <table className="bct-table">
        <thead>
          <tr>
            {table.head.map((cell) => (
              <th key={cell.zh} scope="col">
                <span lang="zh-CN">{cell.zh}</span>
                {gloss && <Gloss value={cell} />}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell, index) =>
                index === 0 ? (
                  <th key={index} scope="row" lang="zh-CN">
                    {cell}
                  </th>
                ) : (
                  <td key={index} lang="zh-CN">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ReadingMaterial({ group, gloss }: { group: BctGroup; gloss: boolean }) {
  return (
    <div className="bct-material">
      {group.table && (
        <>
          <p className="bct-material__caption">
            <span lang="zh-CN">{group.table.caption.zh}</span>
            {gloss && <Gloss value={group.table.caption} />}
          </p>
          {group.kind === 'chart' ? (
            <>
              <Chart table={group.table} />
              <details className="details-panel">
                <summary>표로 보기</summary>
                <DataTable table={group.table} gloss={gloss} />
              </details>
            </>
          ) : (
            <DataTable table={group.table} gloss={gloss} />
          )}
        </>
      )}
      {group.paragraphs?.map((paragraph) => (
        <p key={paragraph.zh}>
          <span lang="zh-CN">
            <Sentences text={paragraph.zh} />
          </span>
          {gloss && <Gloss value={paragraph} />}
        </p>
      ))}
      {group.materials?.map((material) => (
        <section key={material.key} className="bct-material__item">
          <h3>
            {material.key}
            {material.name && <span lang="zh-CN"> {material.name}</span>}
          </h3>
          <p>
            <span lang="zh-CN">
              <Sentences text={material.zh} />
            </span>
            {gloss && <Gloss value={material} />}
          </p>
        </section>
      ))}
      {group.shared_options && (
        <ul className="bct-material__options">
          {group.shared_options.map((option) => (
            <li key={option.key}>
              <strong>{option.key}</strong>
              <span>
                <span lang="zh-CN">{option.zh}</span>
                {gloss && <Gloss value={option} />}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** With `onPlay`, each line becomes a button so that one sentence can be repeated aloud. */
export function Transcript({
  group,
  hidden = false,
  onPlay,
}: {
  group: BctGroup
  hidden?: boolean
  onPlay?: (index: number) => void
}) {
  return (
    <ol className="bct-transcript">
      {group.lines?.map((line, index) => (
        <li key={index}>
          {onPlay && (
            <button
              type="button"
              className="bct-line-play"
              aria-label={`${index + 1}번째 문장 듣기`}
              onClick={() => onPlay(index)}
            >
              ▶
            </button>
          )}
          {hidden ? (
            <span className="count-label">대본 가림</span>
          ) : (
            <p>
              <strong lang="zh-CN">
                {line.speaker === '旁白' ? '' : `${line.speaker}: `}
              </strong>
              <span lang="zh-CN">
                <Sentences text={line.zh} />
              </span>
              <Gloss value={line} />
            </p>
          )}
        </li>
      ))}
    </ol>
  )
}
