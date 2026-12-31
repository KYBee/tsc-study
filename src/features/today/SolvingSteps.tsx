import { howToSolve } from './answerNotes'

/** The words that decide the question and how to get from them to the answer. */
export function SolvingSteps({ id }: { id: string }) {
  const how = howToSolve(id)
  if (!how) return null
  return (
    <section className="solving" aria-label="푸는 법">
      <h3>푸는 법</h3>
      <p className="solving__clue">
        <span lang="zh-CN">{how.clue}</span>
        <small>{how.clue_ko}</small>
      </p>
      <ol>
        {how.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </section>
  )
}
