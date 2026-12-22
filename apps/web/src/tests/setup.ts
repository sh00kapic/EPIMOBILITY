import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Start each test with an empty page and restore browser functions replaced in the last test.
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
