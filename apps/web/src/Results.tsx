import { Clock3, RefreshCw } from 'lucide-react'
import type { Placement, University, WishExplanation } from './api'

// Translate the matching engine's decision for a single choice into a short explanation.
function explainChoice(choice: WishExplanation) {
  if (choice.status === 'assigned') return 'Assigned to you. Your score was ' + choice.score + '.'
  if (choice.status === 'not_considered') return 'You got a higher choice.'
  if (choice.status === 'ineligible') {
    // Each missing requirement contains both the actual and required value.
    const reasons = choice.failed?.map((rule) => {
      const field = rule.key === 'gpa' ? 'GPA' : rule.key.replaceAll('_', ' ')
      return field + ' must be ' + rule.op + ' ' + rule.threshold + ' (yours was ' + rule.value + ').'
    })
    return reasons?.join(' ') || 'You did not meet the requirements.'
  }
  if (choice.cutoff == null) return 'No seats were available.'
  if (choice.cutoff === choice.score) return 'Another student won the tie-break at ' + choice.score + '.'
  return 'Your score was ' + choice.score + '. The last admitted student scored ' + choice.cutoff + '.'
}

type ResultsProps = {
  universities: University[]
  result: Placement | null
  onRefresh: () => void
}

// Show the wishes used in the published run, which may differ from a more recent draft.
export default function Results({ universities, result, onRefresh }: ResultsProps) {
  // Resolve the IDs in the result using the catalogue already loaded by the student page.
  function universityName(id: string) {
    return universities.find((university) => university.id === id)?.name ?? id
  }

  return (
    <div className="narrow stack">
      <div className="row spread">
        <h1>My results</h1>
        <button onClick={onRefresh}>
          <RefreshCw />
          Refresh
        </button>
      </div>
      {!result ? (
        <div className="panel empty">
          <Clock3 size={36} />
          <h2>Waiting for results</h2>
          <p>Your placement will appear here once the administration publishes it.</p>
        </div>
      ) : (
        <>
          <div className="panel">
            {result.university_id ? (
              <>
                <p>You got choice #{result.rank}</p>
                <h2>{universityName(result.university_id)}</h2>
              </>
            ) : (
              <h2>You were not assigned a place in this round.</h2>
            )}
          </div>
          {result.explanation.map((choice) => (
            <section className="panel" key={choice.rank}>
              <h2>
                {choice.rank}. {universityName(choice.university)}
              </h2>
              <p>{explainChoice(choice)}</p>
            </section>
          ))}
        </>
      )}
    </div>
  )
}
