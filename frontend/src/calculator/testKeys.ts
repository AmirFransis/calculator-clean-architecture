import { calculatorReducer, initialState, type Action, type State } from './calculatorReducer'

/** Key tokens as they appear on the keypad, for readable reducer tests. */
export type KeyToken =
  | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
  | '.' | '±' | '⌫' | 'AC' | '+' | '−' | '×' | '÷' | '='

export function toAction(token: KeyToken): Action {
  switch (token) {
    case '.': return { type: 'decimal' }
    case '±': return { type: 'toggleSign' }
    case '⌫': return { type: 'backspace' }
    case 'AC': return { type: 'clear' }
    case '+': return { type: 'operator', operator: 'add' }
    case '−': return { type: 'operator', operator: 'subtract' }
    case '×': return { type: 'operator', operator: 'multiply' }
    case '÷': return { type: 'operator', operator: 'divide' }
    case '=': return { type: 'equals' }
    default: return { type: 'digit', digit: token }
  }
}

/** Applies key tokens (or raw actions) to a state, starting from the initial state by default. */
export function run(...steps: Array<KeyToken | Action>): State {
  return apply(initialState, ...steps)
}

export function apply(state: State, ...steps: Array<KeyToken | Action>): State {
  return steps.reduce<State>(
    (current, step) => calculatorReducer(current, typeof step === 'string' ? toAction(step) : step),
    state,
  )
}

/** Splits a string of digits into digit tokens: digits('12') -> ['1', '2']. */
export function digits(value: string): KeyToken[] {
  return [...value].map((c) => (c === '.' ? '.' : c)) as KeyToken[]
}
