import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import Student from '../Student'
import { mockFetch, universities } from './testData'

// Start with five saved choices and one extra university available in Explore.
const savedWishes = ['U1', 'U2', 'U3', 'U4', 'U5']

// Load the three responses Student requests when it opens. Later requests depend on the test.
async function openStudentPage() {
  const user = userEvent.setup()
  const fakeFetch = mockFetch()
  fakeFetch.mockResolvedValueOnce(Response.json(universities))
  fakeFetch.mockResolvedValueOnce(Response.json({ wishes: savedWishes }))
  fakeFetch.mockResolvedValueOnce(new Response(null, { status: 404 }))

  // jsdom has no window to scroll when the student switches pages.
  vi.stubGlobal('scrollTo', vi.fn())
  render(<Student brand={null} profile={null} />)
  await screen.findByRole('heading', { name: 'Explore universities' })

  return { user, fakeFetch }
}

// Read only visible headings. The hidden catalogue also contains these names.
function wishlistOrder() {
  const headings = screen.getAllByRole('heading', { level: 2 })
  return headings.map((heading) => heading.textContent)
}

// Check the boundaries as well as Undo so the first and last choices stay in the list.
test('a student can reorder choices and undo the change before saving', async () => {
  const { user, fakeFetch } = await openStudentPage()
  await user.click(screen.getByRole('button', { name: 'Wishlist 5' }))

  expect(screen.getByRole('button', { name: 'Move Paris up' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Move Tokyo down' })).toBeDisabled()

  await user.click(screen.getByRole('button', { name: 'Move Rome up' }))
  expect(wishlistOrder()).toEqual(['Rome', 'Paris', 'Berlin', 'Seoul', 'Tokyo'])

  await user.click(screen.getByRole('button', { name: 'Undo changes' }))
  expect(wishlistOrder()).toEqual(['Paris', 'Rome', 'Berlin', 'Seoul', 'Tokyo'])
  expect(screen.getByRole('button', { name: 'Save wishlist' })).toBeDisabled()
  expect(fakeFetch).toHaveBeenCalledTimes(3)
})

// Removing a choice should disable saving until a fifth university is selected.
test('saving requires five choices and sends their IDs in preference order', async () => {
  const { user, fakeFetch } = await openStudentPage()
  await user.click(screen.getByRole('button', { name: 'Wishlist 5' }))
  await user.click(screen.getByRole('button', { name: 'Remove Rome' }))

  expect(screen.getByRole('button', { name: 'Save wishlist' })).toBeDisabled()
  await user.click(screen.getByRole('button', { name: 'Explore' }))
  await user.click(screen.getByRole('button', { name: /Add to wishlist.*Cairo/ }))
  await user.click(screen.getByRole('button', { name: 'Review wishlist' }))

  // Cairo replaces the removed choice at the end of the draft.
  const updatedWishes = ['U1', 'U3', 'U4', 'U5', 'U6']
  fakeFetch.mockResolvedValueOnce(Response.json({ wishes: updatedWishes }))
  await user.click(screen.getByRole('button', { name: 'Save wishlist' }))

  expect(await screen.findByText('Wishlist saved.')).toBeVisible()
  expect(fakeFetch).toHaveBeenLastCalledWith('/api/me/wishes', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ wishes: updatedWishes }),
  })

  // After saving, Undo should restore the new order instead of the original one.
  await user.click(screen.getByRole('button', { name: 'Move Cairo up' }))
  await user.click(screen.getByRole('button', { name: 'Undo changes' }))
  expect(wishlistOrder()).toEqual(['Paris', 'Berlin', 'Seoul', 'Tokyo', 'Cairo'])
})

// With a full list the student must choose which slot the new bookmark takes.
test('replacing a choice keeps its rank and leaves the other four untouched', async () => {
  const { user } = await openStudentPage()

  // jsdom lacks the browser's dialog methods. Simulate just opening and closing this dialog.
  const dialog = screen.getByRole<HTMLDialogElement>('dialog', { hidden: true })
  dialog.showModal = () => dialog.setAttribute('open', '')
  dialog.close = () => dialog.removeAttribute('open')

  await user.click(screen.getByRole('button', { name: /Add to wishlist.*Cairo/ }))
  expect(screen.getByRole('dialog', { name: 'Replace a choice' })).toBeVisible()
  await user.click(within(dialog).getByRole('button', { name: '2. Rome' }))

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Review wishlist' }))
  expect(wishlistOrder()).toEqual(['Paris', 'Cairo', 'Berlin', 'Seoul', 'Tokyo'])
})

// A rejected save must never look successful. Keep the draft available for a retry.
test('a temporary save failure keeps the new order and enables another attempt', async () => {
  const { user, fakeFetch } = await openStudentPage()
  await user.click(screen.getByRole('button', { name: 'Wishlist 5' }))
  await user.click(screen.getByRole('button', { name: 'Move Paris down' }))

  // The result check after the failed save confirms that editing is still open.
  fakeFetch.mockResolvedValueOnce(Response.json({ detail: 'Try again later' }, { status: 503 }))
  fakeFetch.mockResolvedValueOnce(new Response(null, { status: 404 }))
  await user.click(screen.getByRole('button', { name: 'Save wishlist' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Try again later')
  expect(wishlistOrder()).toEqual(['Rome', 'Paris', 'Berlin', 'Seoul', 'Tokyo'])
  expect(screen.getByRole('button', { name: 'Save wishlist' })).toBeEnabled()
})

// Publication closes editing even for a student who did not receive a seat.
test('publication during a save restores the last saved order and locks editing', async () => {
  const { user, fakeFetch } = await openStudentPage()
  await user.click(screen.getByRole('button', { name: 'Wishlist 5' }))
  await user.click(screen.getByRole('button', { name: 'Move Paris down' }))

  // FastAPI rejects the write and the following result check finds a published decision.
  const publishedResult = { university_id: null, rank: null, explanation: [] }
  fakeFetch.mockResolvedValueOnce(Response.json({ detail: 'Wishes are closed' }, { status: 409 }))
  fakeFetch.mockResolvedValueOnce(Response.json(publishedResult))
  await user.click(screen.getByRole('button', { name: 'Save wishlist' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Wishes are closed')
  expect(wishlistOrder()).toEqual(['Paris', 'Rome', 'Berlin', 'Seoul', 'Tokyo'])
  expect(screen.queryByRole('button', { name: 'Save wishlist' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Remove Paris' })).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Explore' }))
  expect(screen.getByRole('button', { name: /Add to wishlist.*Cairo/ })).toBeDisabled()
})
