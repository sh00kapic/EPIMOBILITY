// Keep the field names from FastAPI so the responses can be used directly.
export type Account = {
  email: string
  role: 'student' | 'admin'
  student_id: string | null
}

export type University = {
  id: string
  name: string
  continent: string
  capacity: number
  min_gpa: number
  min_cefr: string
}

export type WishExplanation = {
  rank: number
  university: string
  status: 'assigned' | 'rejected' | 'not_considered' | 'ineligible'
  score: number
  cutoff?: number | null
  failed?: { key: string; value: string | number; op: string; threshold: string | number }[]
}

export type Placement = {
  university_id: string | null
  rank: number | null
  explanation: WishExplanation[]
}

// The browser sends the HTTP-only session cookie automatically. No token is stored in React.
export async function sendRequest(path: string, method = 'GET', body?: object) {
  const response = await fetch('/api' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: JSON.stringify(body),
  })

  // These two endpoints use a missing response to describe normal screen states.
  if (path === '/me' && response.status === 401) return response
  if (path === '/me/result' && response.status === 404) return response
  if (response.status === 401 && path !== '/auth/login') {
    throw new Error('Your session expired. Reload the page to sign in again.')
  }

  if (!response.ok) {
    // FastAPI can return a short explanation or a list of field errors.
    const problem = await response.json().catch(() => null)
    if (typeof problem?.detail === 'string') throw new Error(problem.detail)
    if (response.status === 422) throw new Error('Check the values and try again.')
    throw new Error('Cannot reach the mobility service. Try again in a moment.')
  }

  return response
}

// Read JSON only for endpoints that return data. Logout has no response body.
export async function request<ResponseData>(
  path: string,
  method = 'GET',
  body?: object,
): Promise<ResponseData> {
  const response = await sendRequest(path, method, body)
  return response.json()
}

// A new visitor has no session yet.
export async function getAccount(): Promise<Account | null> {
  const response = await sendRequest('/me')
  return response.ok ? response.json() : null
}

// The results endpoint returns 404 until an administrator publishes a run.
export async function getResult(): Promise<Placement | null> {
  const response = await sendRequest('/me/result')
  return response.ok ? response.json() : null
}

// Use a plain message for network failures and show the API's explanation when available.
export function errorMessage(error: unknown) {
  if (error instanceof TypeError) return 'Cannot reach the mobility service. Check your connection.'
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}
