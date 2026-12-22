import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import RuleEditor from '../RuleEditor'
import { mockFetch } from './testData'

// The API stores weights as fractions. The editor displays them as percentages.
const originalRules = {
  id: 'original',
  name: 'Default rules',
  config: {
    criteria: [
      { key: 'gpa', weight: 0.6, min: 0, max: 4 },
      { key: 'english_pct', weight: 0.4, min: 0, max: 100 },
    ],
  },
}

// Check that a total of 110% is caught before the browser sends a request.
test('invalid weights show an explanation and leave the original rules selected', async () => {
  const user = userEvent.setup()
  const fakeFetch = mockFetch()
  const onSave = vi.fn()
  render(<RuleEditor configuration={originalRules} onSave={onSave} />)

  await user.click(screen.getByText('Customize scoring weights'))
  await user.type(screen.getByLabelText('New rule name'), 'New rules')

  // Only change GPA, leaving the English weight at 40%.
  const gpa = screen.getByLabelText('gpa (%)')
  await user.clear(gpa)
  await user.type(gpa, '70')
  await user.click(screen.getByRole('button', { name: 'Save rules' }))

  expect(screen.getByRole('status')).toHaveTextContent('add up to 100%')
  expect(fakeFetch).not.toHaveBeenCalled()
  expect(onSave).not.toHaveBeenCalled()
})

// Valid edits should produce a new configuration without modifying the original.
test('saving converts percentages to fractions and selects the new rules', async () => {
  const user = userEvent.setup()
  const fakeFetch = mockFetch()
  const onSave = vi.fn()
  fakeFetch.mockResolvedValueOnce(Response.json({ id: 'new', name: 'Equal weights' }))
  render(<RuleEditor configuration={originalRules} onSave={onSave} />)

  await user.click(screen.getByText('Customize scoring weights'))
  await user.type(screen.getByLabelText('New rule name'), 'Equal weights')

  // Change both weights from their starting values to 50%.
  const gpa = screen.getByLabelText('gpa (%)')
  const english = screen.getByLabelText('english pct (%)')
  expect(gpa).toHaveValue(60)
  expect(english).toHaveValue(40)
  await user.clear(gpa)
  await user.type(gpa, '50')
  await user.clear(english)
  await user.type(english, '50')
  await user.click(screen.getByRole('button', { name: 'Save rules' }))

  // The minimum and maximum scores must survive the edit.
  const expectedConfig = {
    criteria: [
      { key: 'gpa', weight: 0.5, min: 0, max: 4 },
      { key: 'english_pct', weight: 0.5, min: 0, max: 100 },
    ],
    name: 'Equal weights',
  }
  await waitFor(() =>
    expect(onSave).toHaveBeenCalledWith({
      id: 'new',
      name: 'Equal weights',
      config: expectedConfig,
    }),
  )
  expect(fakeFetch).toHaveBeenCalledWith(
    '/api/admin/configs',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify(expectedConfig),
    }),
  )
  expect(originalRules.config.criteria[0].weight).toBe(0.6)
})
