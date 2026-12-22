import { vi } from 'vitest'
import type { University } from '../api'

// Six destinations let a student replace a choice when all five slots are filled.
// The French continent names match the data returned by FastAPI.
export const universities: University[] = [
  { id: 'U1', name: 'Paris', continent: 'Europe', min_gpa: 3, min_cefr: 'B2', capacity: 10 },
  { id: 'U2', name: 'Rome', continent: 'Europe', min_gpa: 3.5, min_cefr: 'B1', capacity: 5 },
  { id: 'U3', name: 'Berlin', continent: 'Europe', min_gpa: 2, min_cefr: 'C1', capacity: 8 },
  { id: 'U4', name: 'Seoul', continent: 'Asie', min_gpa: 2, min_cefr: 'B1', capacity: 7 },
  { id: 'U5', name: 'Tokyo', continent: 'Asie', min_gpa: 3, min_cefr: 'C1', capacity: 6 },
  { id: 'U6', name: 'Cairo', continent: 'Afrique', min_gpa: 2.5, min_cefr: 'B2', capacity: 9 },
]

// Replace only fetch. The real API helpers still build requests and read the responses.
export function mockFetch() {
  const fakeFetch = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', fakeFetch)
  return fakeFetch
}
