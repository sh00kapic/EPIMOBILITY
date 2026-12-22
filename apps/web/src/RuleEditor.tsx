import { useState } from 'react'
import { errorMessage, request } from './api'

// Only the weights and name are editable. Keep thresholds, tie-breaks and other rules unchanged.
type Criterion = { key: string; weight: number; min: number; max: number }
export type Configuration = {
  id: string
  name: string
  config: { name?: string; criteria?: Criterion[] }
}

// Create a separate version so existing runs can always be replayed.
export default function RuleEditor({
  configuration,
  onSave,
}: {
  configuration: Configuration
  onSave: (config: Configuration) => void
}) {
  // Show fractions as percentages to make the total easy to read.
  const criteria = configuration.config.criteria ?? []
  const [weights, setWeights] = useState(criteria.map((item) => String(Math.round(item.weight * 100))))
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  // Change just the selected weight, keeping the other inputs as they were.
  function changeWeight(index: number, value: string) {
    const updated = [...weights]
    updated[index] = value
    setWeights(updated)
  }

  // Validate the total and send a copy of the selected rules with updated weights.
  async function saveRules(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const total = weights.reduce((sum, weight) => sum + Number(weight), 0)
    if (total !== 100 || !name.trim()) {
      setMessage('Enter a name and choose weights that add up to 100%.')
      return
    }
    setBusy(true)
    try {
      // The scoring engine expects fractions between zero and one.
      const updatedCriteria = criteria.map((item, index) => ({
        ...item,
        weight: Number(weights[index]) / 100,
      }))
      const config = { ...configuration.config, name: name.trim(), criteria: updatedCriteria }
      const saved = await request<{ id: string; name: string }>('/admin/configs', 'POST', config)
      if (saved.id === configuration.id) setMessage('These weights already match the selected rules.')
      else onSave({ ...saved, config })
    } catch (error) {
      setMessage(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  if (!criteria.length) return null
  return (
    <details>
      <summary>Customize scoring weights</summary>
      <form className="row run-form" onSubmit={saveRules}>
        <label>
          New rule name
          <input required value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        {criteria.map((criterion, index) => (
          <label key={index}>
            {criterion.key.replaceAll('_', ' ')} (%)
            <input
              required
              type="number"
              min="0"
              max="100"
              value={weights[index]}
              onChange={(event) => changeWeight(index, event.target.value)}
            />
          </label>
        ))}
        <button disabled={busy}>Save rules</button>
      </form>
      {message && <p role="status">{message}</p>}
    </details>
  )
}
