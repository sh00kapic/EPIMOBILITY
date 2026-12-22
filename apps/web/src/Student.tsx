import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Bookmark, ClipboardCheck, Compass, Plus, X } from 'lucide-react'
import { errorMessage, getResult, request, type Placement, type University } from './api'
import Catalogue, { RegionImage, UniversityName } from './Catalogue'
import Results from './Results'

// The API requires exactly five different universities in order of preference.
const numberOfChoices = 5
type StudentPage = 'explore' | 'wishlist' | 'results'
type Wishlist = { wishes: string[] }

// Keep one draft across all three pages. Only Save wishlist writes it to the server.
export default function Student({ brand, profile }: { brand: ReactNode; profile: ReactNode }) {
  // Load the catalogue and placement once when the student signs in.
  const [page, setPage] = useState<StudentPage>('explore')
  const [universities, setUniversities] = useState<University[]>([])
  const [result, setResult] = useState<Placement | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Keep the last saved order separate so edits can be undone.
  const [saved, setSaved] = useState<string[]>([])
  const [draft, setDraft] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const changed = draft.length !== saved.length || draft.some((id, index) => id !== saved[index])
  const closed = result !== null

  // When the list is full, let the student pick a choice to replace.
  const [replacement, setReplacement] = useState<University | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  // Look up each university in preference order, starting with the first choice.
  const choices: University[] = []
  for (const id of draft) {
    const university = universities.find((item) => item.id === id)
    if (university) choices.push(university)
  }

  useEffect(() => {
    // Don't update a screen that the student has already left.
    let active = true

    // Fetch all three responses before enabling wishlist edits.
    async function loadStudent() {
      try {
        // The wishlist contains IDs only. The catalogue supplies their display names.
        const catalogue = await request<University[]>('/universities')
        const wishlist = await request<Wishlist>('/me/wishes')
        const placement = await getResult()
        if (!active) return
        setUniversities(catalogue)
        setSaved(wishlist.wishes)
        setDraft(wishlist.wishes)
        setResult(placement)
        setLoading(false)
      } catch (error) {
        if (active) setError(errorMessage(error))
      }
    }

    loadStudent()
    return () => {
      active = false
    }
  }, [])

  // Check for a new publication whenever the student opens Results.
  async function refreshResult() {
    setError('')
    try {
      const placement = await getResult()
      setResult(placement)
      if (placement) setDraft(saved)
    } catch (error) {
      setError(errorMessage(error))
    }
  }

  // Keep the search filters while switching between pages.
  function openPage(nextPage: StudentPage) {
    setMessage('')
    setPage(nextPage)
    if (nextPage === 'results') refreshResult()
    window.scrollTo(0, 0)
  }

  // Toggle a bookmark in the draft or ask which existing choice to replace.
  function toggleBookmark(university: University) {
    setMessage('')
    if (draft.includes(university.id)) {
      setDraft(draft.filter((id) => id !== university.id))
    } else if (draft.length < numberOfChoices) {
      setDraft([...draft, university.id])
    } else {
      setReplacement(university)
      dialog.current?.showModal()
    }
  }

  // Copy the order before replacing a university so the saved order stays intact.
  function replaceChoice(index: number) {
    if (!replacement) return
    const updated = [...draft]
    updated[index] = replacement.id
    setDraft(updated)
    dialog.current?.close()
  }

  // Swap the selected choice with its neighbour.
  function moveChoice(index: number, direction: number) {
    const updated = [...draft]
    const neighbour = index + direction
    updated[index] = draft[neighbour]
    updated[neighbour] = draft[index]
    setDraft(updated)
    setMessage('')
  }

  // The server checks the order and rejects changes after publication.
  async function saveWishlist() {
    setError('')
    setSaving(true)
    try {
      const response = await request<Wishlist>('/me/wishes', 'PUT', { wishes: draft })
      setSaved(response.wishes)
      setDraft(response.wishes)
      setMessage('Wishlist saved.')
    } catch (error) {
      await refreshResult()
      setError(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <main>
        {error ? (
          <p role="alert">
            {error} <button onClick={() => location.reload()}>Retry</button>
          </p>
        ) : (
          'Loading universities…'
        )}
      </main>
    )
  }

  return (
    <>
      <header>
        <div className="topbar">
          {brand}
          <nav aria-label="Student pages">
            <button aria-current={page === 'explore'} onClick={() => openPage('explore')}>
              <Compass />
              Explore
            </button>
            <button aria-current={page === 'wishlist'} onClick={() => openPage('wishlist')}>
              <Bookmark />
              Wishlist <span className="count">{draft.length}</span>
            </button>
            <button aria-current={page === 'results'} onClick={() => openPage('results')}>
              <ClipboardCheck />
              Results
            </button>
          </nav>
          {profile}
        </div>
      </header>
      <main>
        {error && <p role="alert">{error}</p>}
        {closed && page !== 'results' && (
          <p className="notice">Results are available. Your wishlist is now closed.</p>
        )}
        {changed && page !== 'wishlist' && (
          <div className="notice row spread" role="status">
            Unsaved changes · {draft.length} of {numberOfChoices} choices
            <button onClick={() => openPage('wishlist')}>Review wishlist</button>
          </div>
        )}
        <div hidden={page !== 'explore'}>
          <Catalogue
            universities={universities}
            wishes={draft}
            onBookmark={closed || saving ? undefined : toggleBookmark}
          />
        </div>
        {page === 'wishlist' && (
          <div className="narrow stack">
            <div>
              <h1>My wishlist</h1>
              <p>
                {closed
                  ? 'Your saved choices in preference order.'
                  : 'Rank five universities, starting with your first choice.'}
              </p>
            </div>
            {choices.map((university, index) => (
              <article className="panel wish" key={university.id}>
                <span className="rank">{index + 1}</span>
                <RegionImage continent={university.continent} />
                <UniversityName university={university} />
                {!closed && (
                  <div className="row controls">
                    <button
                      aria-label={'Move ' + university.name + ' up'}
                      disabled={saving || index === 0}
                      onClick={() => moveChoice(index, -1)}
                    >
                      <ArrowUp />
                    </button>
                    <button
                      aria-label={'Move ' + university.name + ' down'}
                      disabled={saving || index === choices.length - 1}
                      onClick={() => moveChoice(index, 1)}
                    >
                      <ArrowDown />
                    </button>
                    <button
                      aria-label={'Remove ' + university.name}
                      disabled={saving}
                      onClick={() => toggleBookmark(university)}
                    >
                      <X />
                    </button>
                  </div>
                )}
              </article>
            ))}
            {!closed && draft.length < numberOfChoices && (
              <button onClick={() => openPage('explore')}>
                <Plus />
                Add a university ({draft.length}/{numberOfChoices})
              </button>
            )}
            {!closed && (
              <div className="row actions">
                <span role="status">{changed ? 'Unsaved changes' : message || 'All changes saved'}</span>
                <button disabled={!changed || saving} onClick={() => setDraft(saved)}>
                  Undo changes
                </button>
                <button
                  className="primary"
                  disabled={!changed || saving || draft.length !== numberOfChoices}
                  onClick={saveWishlist}
                >
                  {saving ? 'Saving…' : 'Save wishlist'}
                </button>
              </div>
            )}
          </div>
        )}
        {page === 'results' && (
          <Results universities={universities} result={result} onRefresh={refreshResult} />
        )}
      </main>
      <dialog ref={dialog} aria-labelledby="replace-title">
        <div className="stack">
          <div>
            <h2 id="replace-title">Replace a choice</h2>
            <p>Your wishlist is full. Which choice should {replacement?.name} replace?</p>
          </div>
          {choices.map((university, index) => (
            <button key={university.id} onClick={() => replaceChoice(index)}>
              {index + 1}. {university.name}
            </button>
          ))}
          <button className="secondary" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
        </div>
      </dialog>
    </>
  )
}
