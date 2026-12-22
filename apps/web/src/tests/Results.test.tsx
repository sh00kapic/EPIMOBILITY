import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { Placement } from '../api'
import Results from '../Results'
import { universities } from './testData'

// Students waiting for publication can check again without reloading the page.
test('Refresh requests the latest result when publication is pending', async () => {
  const user = userEvent.setup()
  const refresh = vi.fn()
  render(<Results universities={universities} result={null} onRefresh={refresh} />)

  expect(screen.getByText('Waiting for results')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Refresh' }))
  expect(refresh).toHaveBeenCalledOnce()
})

// Use the published ranking to explain why an earlier choice was skipped.
test('the result shows the assigned university and the unmet GPA requirement', () => {
  const result: Placement = {
    university_id: 'U1',
    rank: 2,
    explanation: [
      {
        university: 'U2',
        rank: 1,
        status: 'ineligible',
        score: 60,
        failed: [{ key: 'gpa', value: 3, op: '>=', threshold: 3.5 }],
      },
      { university: 'U1', rank: 2, status: 'assigned', score: 65 },
    ],
  }

  render(<Results universities={universities} result={result} onRefresh={vi.fn()} />)

  expect(screen.getByText('You got choice #2')).toBeVisible()
  expect(screen.getByRole('heading', { name: 'Paris' })).toBeVisible()
  expect(screen.getByText('GPA must be >= 3.5 (yours was 3).')).toBeVisible()
})

// A published result can also mean that none of the student's choices was available.
test('a student without a seat sees the difference between a tie and no available places', () => {
  const result: Placement = {
    university_id: null,
    rank: null,
    explanation: [
      { university: 'U1', rank: 1, status: 'rejected', score: 70, cutoff: 70 },
      { university: 'U2', rank: 2, status: 'rejected', score: 68, cutoff: null },
    ],
  }

  render(<Results universities={universities} result={result} onRefresh={vi.fn()} />)

  expect(screen.getByText('You were not assigned a place in this round.')).toBeVisible()
  expect(screen.getByText('Another student won the tie-break at 70.')).toBeVisible()
  expect(screen.getByText('No seats were available.')).toBeVisible()
})
