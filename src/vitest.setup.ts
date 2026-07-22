import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  window.history.replaceState(null, '')
  document.documentElement.removeAttribute('data-mode')
  document.documentElement.removeAttribute('data-theme')
})
