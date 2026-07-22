import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { expect, test } from 'vitest'

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../styles.css'), 'utf8')

function ruleFor(selector: string): string {
  // the {...} block for a selector (these MAGI rules have no nested braces)
  const i = css.indexOf(selector)
  return i < 0 ? '' : css.slice(i, css.indexOf('}', i) + 1)
}

test('pending cores blink a brighter teal at 2Hz (0.5s period)', () => {
  expect(css).toMatch(/@keyframes\s+magi-pending-blink/)
  expect(css).toMatch(/#5aafc8/i)                            // the brighter teal mid-color
  const rule = ruleFor('.magi .core.pending .core-box')
  expect(rule).toMatch(/magi-pending-blink\s+0\.5s/)         // 0.5s = 2Hz
  expect(rule).toMatch(/#37788a/)                            // base teal preserved
})

test('active cores blink darker-orange to current orange at 1Hz (1s period)', () => {
  expect(css).toMatch(/@keyframes\s+magi-active-blink/)
  expect(css).toMatch(/#c77b28/i)                            // the darker orange mid-color
  const rule = ruleFor('.magi .core.active .core-box')
  expect(rule).toMatch(/magi-active-blink\s+1s/)             // 1s = 1Hz
  expect(rule).toMatch(/var\(--amber\)/)                     // current orange base preserved
  expect(rule).toMatch(/active-pulse/)                       // existing glow pulse kept
})

test('deliberating cores blink (magi-deliberate-blink) at 2Hz (0.5s period)', () => {
  expect(css).toMatch(/@keyframes\s+magi-deliberate-blink/)
  const rule = ruleFor('.magi .core.deliberating .core-box')
  expect(rule).toMatch(/magi-deliberate-blink\s+0\.5s/)     // 0.5s = 2Hz
  expect(rule).not.toMatch(/animation:\s*deliberate\b/)     // no longer the old non-blink anim
})

test('reduced-motion mode never re-enables MAGI animations', () => {
  const start = css.indexOf('@media (prefers-reduced-motion: reduce)')
  const end = css.indexOf('.magi-fullscreen-btn', start)
  const animationValues = [...css.slice(start, end).matchAll(/\banimation\s*:\s*([^;}]+)/g)]
    .map((match) => match[1].trim())

  expect(start).toBeGreaterThanOrEqual(0)
  expect(end).toBeGreaterThan(start)
  expect(animationValues.length).toBeGreaterThan(0)
  expect(animationValues.every((value) => /^none\b/.test(value))).toBe(true)
})
