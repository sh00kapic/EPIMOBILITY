import { useEffect, useState, type ReactNode } from 'react'
import { Compass, Play, Workflow } from 'lucide-react'
import { errorMessage, request, type University } from './api'
import Catalogue from './Catalogue'
import RuleEditor, { type Configuration } from './RuleEditor'

// Each run records the rules, lottery seed and summary calculated by FastAPI.
type Run = {
  id: number
  config_id: string
  algorithm: 'gale_shapley' | 'boston'
  seed: number
  published_at: string | null
  replay_of: number | null
  duration_ms: number
  metrics: {
    students: number
    assigned: number
    pct_first: number
    mean_rank: number | null
    blocking_pairs: number
    fill_rate: number | null
  }
}

type Comparison = {
  a: Run
  b: Run
  moved: { student_id: string; a: string | null; b: string | null }[]
}

// Reuse these labels in the history and in the comparison.
function runTitle(run: Run) {
  return '#' + run.id + (run.algorithm === 'boston' ? ' Boston' : ' Gale-Shapley')
}

// Show the same metrics for one run or two runs side by side.
function RunSummary({ run }: { run: Run }) {
  const metrics = run.metrics
  return (
    <div>
      <h2>{runTitle(run)}</h2>
      <p>
        {metrics.assigned} of {metrics.students} placed · {metrics.pct_first}% first choice
      </p>
      <p>
        Mean rank {metrics.mean_rank ?? '–'} · {metrics.blocking_pairs} blocking pairs
      </p>
      <p>
        {metrics.fill_rate ?? 0}% of seats filled · {run.duration_ms} ms
      </p>
    </div>
  )
}

// Compare two snapshots and see which students changed destinations.
function CompareRuns({ runs }: { runs: Run[] }) {
  // Start with the two newest runs.
  const [first, setFirst] = useState(runs[1].id)
  const [second, setSecond] = useState(runs[0].id)
  const [comparison, setComparison] = useState<Comparison | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // Ask the server for the changes so students without placements are counted too.
  async function compare() {
    setBusy(true)
    setError('')
    try {
      setComparison(await request<Comparison>('/admin/runs/' + first + '/compare/' + second))
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  // Both selectors offer the same set of runs.
  const options = runs.map((run) => (
    <option key={run.id} value={run.id}>
      {runTitle(run)}
    </option>
  ))
  return (
    <section className="panel stack">
      <h2>Compare runs</h2>
      <div className="row">
        <select
          aria-label="First run"
          value={first}
          disabled={busy}
          onChange={(event) => {
            setFirst(Number(event.target.value))
            setComparison(null)
          }}
        >
          {options}
        </select>
        <select
          aria-label="Second run"
          value={second}
          disabled={busy}
          onChange={(event) => {
            setSecond(Number(event.target.value))
            setComparison(null)
          }}
        >
          {options}
        </select>
        <button disabled={busy || first === second} onClick={compare}>
          Compare
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {comparison && (
        <>
          <div className="row spread">
            <RunSummary run={comparison.a} />
            <RunSummary run={comparison.b} />
          </div>
          <details>
            <summary>{comparison.moved.length} students changed placement</summary>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Run #{first}</th>
                    <th>Run #{second}</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.moved.map((change) => (
                    <tr key={change.student_id}>
                      <td>{change.student_id}</td>
                      <td>{change.a ?? 'Unassigned'}</td>
                      <td>{change.b ?? 'Unassigned'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  )
}

// Run matching, replay snapshots and publish a reviewed result.
export default function Admin({ brand, profile }: { brand: ReactNode; profile: ReactNode }) {
  // Load the data available to this administrator.
  const [exploring, setExploring] = useState(false)
  const [universities, setUniversities] = useState<University[]>([])
  const [configs, setConfigs] = useState<Configuration[]>([])
  const [runs, setRuns] = useState<Run[]>([])
  const [busy, setBusy] = useState(true)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  // These form fields determine the next run.
  const [configId, setConfigId] = useState('')
  const [algorithm, setAlgorithm] = useState('gale_shapley')
  const [seed, setSeed] = useState('')
  const selectedConfig = configs.find((config) => config.id === configId)

  useEffect(() => {
    // Select the first available rule set and load the run history.
    async function loadAdmin() {
      try {
        const configurations = await request<Configuration[]>('/admin/configs')
        setConfigs(configurations)
        setConfigId(configurations[0]?.id ?? '')
        setRuns(await request<Run[]>('/admin/runs'))
        setUniversities(await request<University[]>('/universities'))
      } catch (error) {
        setError(errorMessage(error))
      } finally {
        setBusy(false)
      }
    }
    loadAdmin()
  }, [])

  // The API returns an existing version if the same weights have already been saved.
  function selectRules(config: Configuration) {
    if (!configs.some((item) => item.id === config.id)) setConfigs([...configs, config])
    setConfigId(config.id)
    setMessage('Selected ' + config.name + '.')
  }

  // Start matching without reloading the page when the form is submitted.
  function startMatching(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    changeRuns('create')
  }

  // Creating and replaying both add a new run. Publishing updates an existing run.
  async function changeRuns(action: 'create' | 'replay' | 'publish', id?: number) {
    if (
      action === 'publish' &&
      !confirm(
        'Publish run #' +
          id +
          '? This closes all wishlists and replaces any current results. Students will see the choices used when this run was created.',
      )
    )
      return
    setBusy(true)
    setMessage('')
    setError('')
    try {
      if (action === 'create') {
        // An empty seed asks the server to choose a random lottery seed.
        const settings = { config_id: configId, algorithm, seed: seed ? Number(seed) : null }
        const created = await request<Run>('/admin/runs', 'POST', settings)
        setRuns([created, ...runs])
        setMessage('Created ' + runTitle(created) + '.')
      } else if (action === 'replay') {
        const replay = await request<{ run: Run; identical: boolean }>(
          '/admin/runs/' + id + '/replay',
          'POST',
        )
        setRuns([replay.run, ...runs])
        setMessage(replay.identical ? 'Replay matches the original.' : 'Replay differs from the original.')
      } else {
        const published = await request<Run>('/admin/runs/' + id + '/publish', 'POST')
        setRuns(runs.map((run) => (run.id === id ? published : run)))
        setMessage('Published run #' + id + '.')
      }
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  // The latest publication is the one students see, regardless of run number.
  const publicationDates = runs.map((run) => run.published_at).filter((date) => date !== null)
  const latestPublication = publicationDates.sort().at(-1)

  return (
    <>
      <header>
        <div className="topbar">
          {brand}
          <nav aria-label="Admin pages">
            <button aria-current={!exploring} onClick={() => setExploring(false)}>
              <Workflow />
              Matching
            </button>
            <button aria-current={exploring} onClick={() => setExploring(true)}>
              <Compass />
              Explore
            </button>
          </nav>
          {profile}
        </div>
      </header>
      <main>
        {error && <p role="alert">{error}</p>}
        {exploring ? (
          <Catalogue universities={universities} />
        ) : (
          <div className="stack admin">
            <h1>Student matching</h1>
            <section className="panel stack">
              <h2>New run</h2>
              <form className="row run-form" onSubmit={startMatching}>
                <label>
                  Rules
                  <select value={configId} onChange={(event) => setConfigId(event.target.value)}>
                    {configs.map((config) => (
                      <option key={config.id} value={config.id}>
                        {config.name} · {config.id.slice(0, 5)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Algorithm
                  <select value={algorithm} onChange={(event) => setAlgorithm(event.target.value)}>
                    <option value="gale_shapley">Gale-Shapley</option>
                    <option value="boston">Boston</option>
                  </select>
                </label>
                <label>
                  Lottery seed
                  <input
                    type="number"
                    placeholder="Random"
                    min="0"
                    max="2147483647"
                    value={seed}
                    onChange={(event) => setSeed(event.target.value)}
                  />
                </label>
                <button className="primary" disabled={busy || !selectedConfig}>
                  <Play />
                  Run matching
                </button>
              </form>
              {selectedConfig && (
                <RuleEditor key={configId} configuration={selectedConfig} onSave={selectRules} />
              )}
            </section>
            {message && (
              <p className="notice" role="status">
                {message}
              </p>
            )}
            {runs.length >= 2 && <CompareRuns key={runs.length} runs={runs} />}
            <h2>Run history</h2>
            {!runs.length && <p>{busy ? 'Loading…' : 'Run matching to see student placements here.'}</p>}
            {runs.map((run) => (
              <article className="panel row spread" key={run.id}>
                <RunSummary run={run} />
                <div>
                  <strong>{configs.find((config) => config.id === run.config_id)?.name}</strong>
                  <p>
                    Seed {run.seed}
                    {run.replay_of && ' · Replay of #' + run.replay_of}
                  </p>
                  {run.published_at && (
                    <p>
                      {latestPublication === run.published_at ? 'Current result' : 'Previously published'}
                    </p>
                  )}
                </div>
                <div className="row">
                  <button disabled={busy} onClick={() => changeRuns('replay', run.id)}>
                    Replay
                  </button>
                  {run.algorithm === 'gale_shapley' && latestPublication !== run.published_at && (
                    <button className="primary" disabled={busy} onClick={() => changeRuns('publish', run.id)}>
                      Publish
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </>
  )
}
