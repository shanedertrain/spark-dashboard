import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ModalProvider, useModal } from './useModal'

// Validates the shared modal infra: open/close, ✕, Esc, and the browser Back button (popstate)
// closing the modal in place — ported from the old inline modal behavior.

function Harness() {
  const { open } = useModal()
  return <button onClick={() => open({
    title: 'Detail', body: <div>hello-body <button type="button">body action</button></div>,
  })}>go</button>
}

function boot() {
  return render(<ModalProvider><Harness /></ModalProvider>)
}

beforeEach(() => { window.history.replaceState(null, '') })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

test('modal opens as a labelled dialog and moves focus inside', async () => {
  boot()
  expect((document.getElementById('modal') as HTMLElement).hidden).toBe(true)
  await userEvent.click(screen.getByText('go'))
  expect((document.getElementById('modal') as HTMLElement).hidden).toBe(false)
  expect(document.getElementById('modal-body')?.textContent).toMatch(/hello-body/)
  const dialog = screen.getByRole('dialog')
  expect(dialog.getAttribute('aria-modal')).toBe('true')
  expect(dialog.getAttribute('aria-labelledby')).toBe('modal-title')
  expect(document.activeElement).toBe(document.getElementById('modal-close'))
  expect(window.history.state?.modal).toBe(true)   // pushed an entry for Back to pop
})

test('Tab and Shift+Tab wrap focus inside the dialog', async () => {
  const user = userEvent.setup()
  boot()
  await user.click(screen.getByText('go'))
  const close = document.getElementById('modal-close') as HTMLButtonElement
  const action = screen.getByText('body action')
  expect(document.activeElement).toBe(close)

  await user.tab()
  expect(document.activeElement).toBe(action)
  await user.tab()
  expect(document.activeElement).toBe(close)
  await user.tab({ shift: true })
  expect(document.activeElement).toBe(action)
})

test.each([
  ['close button', async () => { await userEvent.click(document.getElementById('modal-close')!) }],
  ['Escape', () => { fireEvent.keyDown(document, { key: 'Escape' }) }],
  ['Back button', () => { fireEvent.popState(window) }],
  ['backdrop', () => { fireEvent.click(document.getElementById('modal')!) }],
])('%s closes the modal and restores its activating trigger', async (_name, closeModal) => {
  boot()
  const trigger = screen.getByText('go')
  await userEvent.click(trigger)
  await closeModal()
  expect((document.getElementById('modal') as HTMLElement).hidden).toBe(true)
  expect(document.activeElement).toBe(trigger)
})
