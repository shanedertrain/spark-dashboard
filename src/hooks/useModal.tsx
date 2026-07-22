import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Modal, type ModalContent } from '../components/Modal'

interface ModalApi { open: (c: ModalContent) => void; close: () => void }

const Ctx = createContext<ModalApi | null>(null)

// Panels call useModal().open({title, status?, body}) to show the shared modal. Body components
// self-fetch (showing their own "loading…") — no imperative content updates needed.
export function useModal(): ModalApi {
  const c = useContext(Ctx)
  if (!c) throw new Error('useModal must be used within <ModalProvider>')
  return c
}

// Provider-optional variant for chrome that may render outside a ModalProvider (e.g. the Card
// expand button in a standalone component test) — returns a no-op instead of throwing.
const NOOP_MODAL: ModalApi = { open: () => {}, close: () => {} }
export function useOptionalModal(): ModalApi {
  return useContext(Ctx) ?? NOOP_MODAL
}

// Provides the modal + its open/close controls, and ports the old inline history behavior: opening
// pushes a history entry so the browser Back button (popstate) closes the modal in place instead of
// navigating off the dashboard; ✕ / Esc / backdrop also close, popping our entry to keep history clean.
export function ModalProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<ModalContent | null>(null)
  const openRef = useRef(false)
  const returnFocusRef = useRef<HTMLElement | SVGElement | null>(null)
  const wasOpenRef = useRef(false)

  const open = useCallback((next: ModalContent) => {
    if (!openRef.current) {
      const active = document.activeElement
      returnFocusRef.current = active instanceof HTMLElement || active instanceof SVGElement
        ? active
        : null
    }
    setContent(next)
    openRef.current = true
    if (!(window.history.state && window.history.state.modal)) {
      window.history.pushState({ modal: true }, '')
    }
  }, [])

  useEffect(() => {
    if (content) {
      wasOpenRef.current = true
      document.getElementById('modal-close')?.focus()
      return
    }
    if (!wasOpenRef.current) return
    wasOpenRef.current = false
    const trigger = returnFocusRef.current
    returnFocusRef.current = null
    if (trigger?.isConnected) trigger.focus()
  }, [content])

  const close = useCallback(() => {
    if (!openRef.current) return
    setContent(null)
    openRef.current = false
    if (window.history.state && window.history.state.modal) window.history.back()
  }, [])

  useEffect(() => {
    // Back press: pop our pushed state -> close in place, no navigation (don't re-call history.back).
    const onPop = () => { if (openRef.current) { setContent(null); openRef.current = false } }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && openRef.current) close() }
    window.addEventListener('popstate', onPop)
    document.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('popstate', onPop)
      document.removeEventListener('keydown', onKey)
    }
  }, [close])

  return (
    <Ctx.Provider value={{ open, close }}>
      {children}
      <Modal content={content} onClose={close} />
    </Ctx.Provider>
  )
}
