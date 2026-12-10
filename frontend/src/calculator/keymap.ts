import type { Action, Operator } from './calculatorReducer'

export interface KeyInput {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  target: EventTarget | null
}

const OPERATORS: Record<string, Operator> = {
  '+': 'add',
  '-': 'subtract',
  '*': 'multiply',
  x: 'multiply',
  X: 'multiply',
  '/': 'divide',
}

const COMMANDS: Record<string, Action> = {
  '.': { type: 'decimal' },
  ',': { type: 'decimal' },
  Enter: { type: 'equals' },
  '=': { type: 'equals' },
  Backspace: { type: 'backspace' },
  Escape: { type: 'clear' },
  Delete: { type: 'clear' },
}

/**
 * Keyboard map from the design spec: digits, "." and ",", + - * / (and x), Enter or =,
 * Backspace, Escape or Delete (AC). The spec's F9 (plus or minus) is gone with the ± key.
 * Chords with Ctrl, Meta or Alt are left to the browser (copy, zoom, tab switching).
 * Enter on a focused button is left to the button, so the focused key activates itself.
 */
export function actionForKey(input: KeyInput): Action | null {
  if (input.ctrlKey || input.metaKey || input.altKey) return null
  if (input.key === 'Enter' && input.target instanceof HTMLButtonElement) return null

  if (/^[0-9]$/.test(input.key)) return { type: 'digit', digit: input.key }
  const operator = OPERATORS[input.key]
  if (operator) return { type: 'operator', operator }
  return COMMANDS[input.key] ?? null
}
