import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import Catalogue from '../Catalogue'
import { universities } from './testData'

// The student should be able to search using the English region shown on the card.
test('search finds both Asian universities regardless of spaces and capitalization', async () => {
  const user = userEvent.setup()
  render(<Catalogue universities={universities} />)

  await user.type(screen.getByRole('searchbox'), '  ASia  ')

  expect(screen.getAllByRole('article')).toHaveLength(2)
  expect(screen.getByRole('heading', { name: 'Seoul' })).toBeVisible()
  expect(screen.getByRole('heading', { name: 'Tokyo' })).toBeVisible()
})

// Each filter excludes a different university. Paris meets both minimums exactly.
test('continent, GPA and English filters work together and include equal scores', async () => {
  const user = userEvent.setup()
  render(<Catalogue universities={universities} />)

  await user.selectOptions(screen.getByLabelText('Continent'), 'Europe')
  await user.click(screen.getByRole('button', { name: 'Filters' }))
  await user.type(screen.getByLabelText('Your GPA'), '3')
  await user.selectOptions(screen.getByLabelText('Your English level'), 'B2')

  expect(screen.getAllByRole('article')).toHaveLength(1)
  expect(screen.getByRole('heading', { name: 'Paris' })).toBeVisible()
})

// Clearing an empty search should remove even the filters hidden behind the Filters button.
test('clearing filters restores every university after an empty search', async () => {
  const user = userEvent.setup()
  render(<Catalogue universities={universities} />)

  await user.click(screen.getByRole('button', { name: 'Filters' }))
  await user.type(screen.getByLabelText('Your GPA'), '2')
  await user.click(screen.getByRole('button', { name: 'Filters' }))
  await user.type(screen.getByRole('searchbox'), 'Paris')
  expect(screen.getByRole('status')).toHaveTextContent('0 universities found')

  await user.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(screen.getByRole('searchbox')).toHaveValue('')
  expect(screen.getAllByRole('article')).toHaveLength(universities.length)
})
