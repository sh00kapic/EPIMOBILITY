import { useState } from 'react'
import {
  Bookmark,
  ChevronDown,
  Globe2,
  GraduationCap,
  Languages,
  LayoutGrid,
  List,
  MapPin,
  Search,
  SlidersHorizontal,
  UsersRound,
} from 'lucide-react'
import type { University } from './api'

// The demo API returns French continent names. Each region has one decorative illustration.
const regions: Record<string, { name: string; position: string }> = {
  Europe: { name: 'Europe', position: '0% 0%' },
  Asie: { name: 'Asia', position: '100% 0%' },
  Afrique: { name: 'Africa', position: '0% 50%' },
  'Amérique du Nord': { name: 'North America', position: '100% 50%' },
  'Amérique du Sud': { name: 'South America', position: '0% 100%' },
  Océanie: { name: 'Oceania', position: '100% 100%' },
}

// Reuse the same picture and label on catalogue cards and wishlist rows.
export function RegionImage({ continent }: { continent: string }) {
  const region = regions[continent]
  return <div aria-hidden="true" className="scenery" style={{ backgroundPosition: region?.position }} />
}

// Keep the university's actual name even when its continent is translated.
export function UniversityName({ university }: { university: University }) {
  return (
    <div>
      <h2>{university.name}</h2>
      <p className="location">
        <MapPin size={16} />
        {regions[university.continent]?.name ?? university.continent}
      </p>
    </div>
  )
}

// Administrators can browse the catalogue without student wishlist controls.
type CatalogueProps = {
  universities: University[]
  wishes?: string[]
  onBookmark?: (university: University) => void
}

// Filter the loaded catalogue locally so changing a search doesn't make another request.
export default function Catalogue({ universities, wishes, onBookmark }: CatalogueProps) {
  // Search and eligibility filters are optional and can be combined.
  const [search, setSearch] = useState('')
  const [continent, setContinent] = useState('')
  const [gpa, setGpa] = useState('')
  const [english, setEnglish] = useState('')

  // Presentation settings do not affect the results.
  const [showFilters, setShowFilters] = useState(false)
  const [listView, setListView] = useState(false)

  // Search by the name, university ID or region shown on the card.
  const query = search.trim().toLowerCase()
  const continents = [...new Set(universities.map((university) => university.continent))]
  const englishLevels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
  const matches = universities.filter((university) => {
    const region = regions[university.continent]?.name ?? university.continent
    const text = [university.name, university.id, region].join(' ').toLowerCase()
    if (!text.includes(query)) return false
    if (continent && university.continent !== continent) return false
    if (gpa && university.min_gpa > Number(gpa)) return false
    if (english && englishLevels.indexOf(university.min_cefr) > englishLevels.indexOf(english)) return false
    return true
  })

  // Reset every filter, including ones hidden in the extra filters panel.
  function clearSearch() {
    setSearch('')
    setContinent('')
    setGpa('')
    setEnglish('')
  }

  return (
    <>
      <div className="heading">
        <h1>Explore universities</h1>
        <p>
          Browse {universities.length} partner universities across {continents.length} continents.
        </p>
      </div>
      <div className="toolbar">
        <label className="search">
          <Search />
          <input
            type="search"
            aria-label="Search universities"
            placeholder="Search universities…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label className="continent">
          <Globe2 />
          <select
            aria-label="Continent"
            value={continent}
            onChange={(event) => setContinent(event.target.value)}
          >
            <option value="">All continents</option>
            {continents.map((name) => (
              <option key={name} value={name}>
                {regions[name]?.name ?? name}
              </option>
            ))}
          </select>
          <ChevronDown size={16} />
        </label>
        <button
          aria-expanded={showFilters}
          className={gpa || english || showFilters ? 'selected' : ''}
          onClick={() => setShowFilters(!showFilters)}
        >
          <SlidersHorizontal /> Filters
        </button>
        <div className="view-switch">
          <button aria-label="Grid view" aria-pressed={!listView} onClick={() => setListView(false)}>
            <LayoutGrid />
          </button>
          <button aria-label="List view" aria-pressed={listView} onClick={() => setListView(true)}>
            <List />
          </button>
        </div>
      </div>
      {showFilters && (
        <div className="panel row filters">
          <label>
            Your GPA
            <input
              type="number"
              placeholder="0 to 4"
              min="0"
              max="4"
              step="0.01"
              value={gpa}
              onChange={(event) => setGpa(event.target.value)}
            />
          </label>
          <label>
            Your English level
            <select value={english} onChange={(event) => setEnglish(event.target.value)}>
              <option value="">Any level</option>
              {englishLevels.map((level) => (
                <option key={level}>{level}</option>
              ))}
            </select>
          </label>
          <p>Only show universities where you meet the selected requirements.</p>
        </div>
      )}
      {(query || continent || gpa || english) && (
        <div className="row search-count">
          <span role="status">
            {matches.length} {matches.length === 1 ? 'university' : 'universities'} found
          </span>
          <button onClick={clearSearch}>Clear filters</button>
        </div>
      )}
      <div className={listView ? 'catalogue list' : 'catalogue'}>
        {matches.map((university) => {
          // A filled bookmark shows that this university is already in the current draft.
          const chosen = wishes?.includes(university.id)
          const action = chosen ? 'Remove from wishlist' : 'Add to wishlist'
          return (
            <article key={university.id} className="university panel">
              <RegionImage continent={university.continent} />
              <UniversityName university={university} />
              <dl className="requirements">
                <div>
                  <dt>
                    <GraduationCap />
                    Min. GPA
                  </dt>
                  <dd>{university.min_gpa.toFixed(1)}</dd>
                </div>
                <div>
                  <dt>
                    <Languages />
                    English
                  </dt>
                  <dd>{university.min_cefr}</dd>
                </div>
                <div>
                  <dt>
                    <UsersRound />
                    Seats
                  </dt>
                  <dd>{university.capacity}</dd>
                </div>
              </dl>
              {wishes && (
                <button
                  className="bookmark"
                  title={onBookmark ? action : 'Wishlist closed'}
                  aria-label={action + ' – ' + university.name}
                  aria-pressed={chosen}
                  disabled={!onBookmark}
                  onClick={() => onBookmark?.(university)}
                >
                  <Bookmark fill={chosen ? 'currentColor' : 'none'} />
                </button>
              )}
            </article>
          )
        })}
      </div>
    </>
  )
}
