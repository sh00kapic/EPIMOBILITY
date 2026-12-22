import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import Admin from '../Admin'
import { mockFetch, universities } from './testData'

// Both runs use the same rules and lottery seed, but only Gale-Shapley can be published.
const rules = { id: 'default', name: 'Default rules', config: { criteria: [] } }
const stableRun = {
  id: 1,
  config_id: rules.id,
  algorithm: 'gale_shapley',
  seed: 7,
  duration_ms: 10,
  published_at: null,
  replay_of: null,
  metrics: { students: 10, assigned: 8, pct_first: 60, mean_rank: 1.5, blocking_pairs: 0, fill_rate: 80 },
}
const bostonRun = { ...stableRun, id: 2, algorithm: 'boston' }

// Let the admin page load its rule list, run history and university catalogue.
async function openMatchingPage() {
  const user = userEvent.setup()
  const fakeFetch = mockFetch()
  fakeFetch.mockResolvedValueOnce(Response.json([rules]))
  fakeFetch.mockResolvedValueOnce(Response.json([bostonRun, stableRun]))
  fakeFetch.mockResolvedValueOnce(Response.json(universities))

  render(<Admin brand={null} profile={null} />)
  await screen.findByRole('heading', { name: '#1 Gale-Shapley' })
  return { user, fakeFetch }
}

// A comparison-only run must never offer the action that closes all student wishlists.
test('only the Gale-Shapley run offers publication', async () => {
  await openMatchingPage()
  const runs = screen.getAllByRole('article')

  expect(runs[0]).toHaveTextContent('#2 Boston')
  expect(within(runs[0]).queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument()
  expect(runs[1]).toHaveTextContent('#1 Gale-Shapley')
  expect(within(runs[1]).getByRole('button', { name: 'Publish' })).toBeEnabled()
})

// Cancelling the browser confirmation must leave the backend untouched.
test('cancelling publication sends no request', async () => {
  const { user, fakeFetch } = await openMatchingPage()
  const confirmPublication = vi.fn().mockReturnValue(false)
  vi.stubGlobal('confirm', confirmPublication)
  fakeFetch.mockClear()

  await user.click(screen.getByRole('button', { name: 'Publish' }))

  expect(confirmPublication).toHaveBeenCalledWith(expect.stringContaining('Publish run #1?'))
  expect(fakeFetch).not.toHaveBeenCalled()
  expect(screen.getByRole('button', { name: 'Publish' })).toBeEnabled()
})

// The response from the server determines which run students can see.
test('confirming publication marks the run as current and removes its Publish button', async () => {
  const { user, fakeFetch } = await openMatchingPage()
  const publishedRun = { ...stableRun, published_at: '2026-12-22T12:00:00Z' }
  vi.stubGlobal('confirm', () => true)
  fakeFetch.mockResolvedValueOnce(Response.json(publishedRun))

  await user.click(screen.getByRole('button', { name: 'Publish' }))

  expect(await screen.findByText('Current result')).toBeVisible()
  expect(fakeFetch).toHaveBeenLastCalledWith(
    '/api/admin/runs/1/publish',
    expect.objectContaining({
      method: 'POST',
    }),
  )
  expect(screen.queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument()
})
