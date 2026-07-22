import { useModal } from '../hooks/useModal'
import { InstructInterface } from './InstructInterface'

// Trigger under the MAGI graphic (yellow/orange accent, like the card titles) that opens the coding-agent panel.
export function InstructButton() {
  const { open } = useModal()
  return (
    <button className="instruct-btn"
      onClick={() => open({ title: 'INSTRUCTIONS', body: <InstructInterface /> })}>
      Instructions
    </button>
  )
}
