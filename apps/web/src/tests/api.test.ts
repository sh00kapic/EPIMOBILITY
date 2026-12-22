import { expect, test } from 'vitest'
import { errorMessage, getAccount, getResult, request, sendRequest } from '../api'
import { mockFetch } from './testData'

// An anonymous visitor should see the login screen, without an expired-session error.
test('getAccount returns null when there is no session', async () => {
  const fakeFetch = mockFetch()
  fakeFetch.mockResolvedValueOnce(new Response(null, { status: 401 }))

  await expect(getAccount()).resolves.toBeNull()
})

// The same HTTP status has a different meaning on a protected page.
test('a protected request asks the student to sign in again after a 401', async () => {
  const fakeFetch = mockFetch()
  fakeFetch.mockResolvedValueOnce(new Response(null, { status: 401 }))

  await expect(request('/me/wishes')).rejects.toThrow('Your session expired')
})

// Only a missing result means the student is waiting for publication.
test('getResult returns null for an unpublished result', async () => {
  const fakeFetch = mockFetch()
  fakeFetch.mockResolvedValueOnce(new Response(null, { status: 404 }))

  await expect(getResult()).resolves.toBeNull()
})

// A server outage must not be mistaken for an unpublished result.
test('getResult reports an error when the server returns a non-JSON error page', async () => {
  const fakeFetch = mockFetch()
  fakeFetch.mockResolvedValueOnce(new Response('Service unavailable', { status: 503 }))

  await expect(getResult()).rejects.toThrow('Cannot reach the mobility service')
})

// FastAPI sometimes gives a list of invalid fields instead of a short error message.
test('a list of validation errors becomes a readable message', async () => {
  const fakeFetch = mockFetch()
  fakeFetch.mockResolvedValueOnce(Response.json({ detail: [{ msg: 'Invalid rank' }] }, { status: 422 }))

  await expect(request('/me/wishes', 'PUT', { wishes: [] })).rejects.toThrow('Check the values')
})

// Logout succeeds with an empty response. Trying to read JSON here would fail.
test('sendRequest accepts a successful logout with no response body', async () => {
  const fakeFetch = mockFetch()
  fakeFetch.mockResolvedValueOnce(new Response(null, { status: 204 }))

  const response = await sendRequest('/auth/logout', 'POST')
  expect(response.status).toBe(204)
  expect(fakeFetch).toHaveBeenCalledWith('/api/auth/logout', expect.objectContaining({ method: 'POST' }))
})

// Browsers report a network failure as a TypeError.
test('errorMessage turns a network failure into a connection hint', () => {
  const networkError = new TypeError('Failed to fetch')
  expect(errorMessage(networkError)).toContain('Check your connection')
})
