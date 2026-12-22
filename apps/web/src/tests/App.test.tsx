import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import App from '../App'
import { mockFetch, universities } from './testData'

// Start as a signed-out visitor and submit the login form using sample credentials.
async function submitLogin() {
  const user = userEvent.setup()
  render(<App />)
  await user.type(await screen.findByLabelText('Email address'), 'student@example.test')
  await user.type(screen.getByLabelText('Password'), 'sample-password')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  return user
}

// An incorrect password should leave the form usable and show the server's explanation.
test('a failed login displays the error and enables Sign in again', async () => {
  const fakeFetch = mockFetch()
  fakeFetch.mockResolvedValueOnce(new Response(null, { status: 401 }))
  fakeFetch.mockResolvedValueOnce(Response.json({ detail: 'Incorrect email or password' }, { status: 401 }))

  await submitLogin()

  expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password')
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled()
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
})

// The login response starts a session. The account endpoint tells React which workspace to open.
test('a student can sign in, see the catalogue and sign out', async () => {
  const fakeFetch = mockFetch()
  const student = { email: 'student@example.test', role: 'student', student_id: 'S1' }

  // First check the existing session, then sign in and read the new account.
  fakeFetch.mockResolvedValueOnce(new Response(null, { status: 401 }))
  fakeFetch.mockResolvedValueOnce(Response.json({ role: 'student' }))
  fakeFetch.mockResolvedValueOnce(Response.json(student))

  // The student page loads its catalogue, saved choices and publication status.
  fakeFetch.mockResolvedValueOnce(Response.json(universities))
  fakeFetch.mockResolvedValueOnce(Response.json({ wishes: ['U1', 'U2', 'U3', 'U4', 'U5'] }))
  fakeFetch.mockResolvedValueOnce(new Response(null, { status: 404 }))
  const user = await submitLogin()

  expect(await screen.findByRole('heading', { name: 'Explore universities' })).toBeVisible()
  expect(fakeFetch).toHaveBeenCalledWith(
    '/api/auth/login',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ email: student.email, password: 'sample-password' }),
    }),
  )

  // Logout ends the server session and removes the student workspace.
  fakeFetch.mockResolvedValueOnce(new Response(null, { status: 204 }))
  await user.click(screen.getByLabelText('Account menu'))
  await user.click(screen.getByRole('button', { name: 'Sign out' }))
  expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeVisible()
  expect(fakeFetch).toHaveBeenLastCalledWith('/api/auth/logout', expect.objectContaining({ method: 'POST' }))
})

// A valid session should take an administrator directly to the matching page.
test('an existing admin session skips login and opens matching', async () => {
  const fakeFetch = mockFetch()
  const admin = { email: 'admin@example.test', role: 'admin', student_id: null }
  fakeFetch.mockResolvedValueOnce(Response.json(admin))
  fakeFetch.mockResolvedValueOnce(Response.json([])) // Rule configurations
  fakeFetch.mockResolvedValueOnce(Response.json([])) // Previous runs
  fakeFetch.mockResolvedValueOnce(Response.json(universities))

  render(<App />)

  expect(await screen.findByRole('heading', { name: 'Student matching' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Sign in' })).not.toBeInTheDocument()
  expect(screen.queryByRole('navigation', { name: 'Student pages' })).not.toBeInTheDocument()
})
