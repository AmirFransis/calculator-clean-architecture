export type Operator = 'add' | 'subtract' | 'multiply' | 'divide'

export type Action =
  | { type: 'digit'; digit: string }
  | { type: 'decimal' }
  | { type: 'backspace' }
  | { type: 'toggleSign' }
  | { type: 'operator'; operator: Operator }
  | { type: 'equals' }
  | { type: 'clear' }
  | { type: 'resolved'; requestId: number; result: string }
  | { type: 'failed'; requestId: number; message: string }

export interface CalculationRequest {
  left: string
  operation: Operator
  right: string
}

export type State =
  | { phase: 'entering'; entry: string; requestId: number }
  | { phase: 'operator'; left: string; operator: Operator; requestId: number }
  | { phase: 'enteringRight'; left: string; operator: Operator; entry: string; requestId: number }
  | { phase: 'pending'; request: CalculationRequest; then: 'show' | Operator; requestId: number }
  | { phase: 'result'; request: CalculationRequest; result: string; requestId: number }
  | { phase: 'error'; request: CalculationRequest | null; message: string; requestId: number }

export const initialState: State = { phase: 'entering', entry: '0', requestId: 0 }

/**
 * Typed operands are capped at 28 digits (every digit counts, including the integer part),
 * so any typed value stays below decimal.MaxValue (about 7.9e28) and within its precision.
 */
export const MAX_DIGITS = 28

// ---------------------------------------------------------------- entry editing (pure string ops)

const digitCount = (entry: string) => entry.replace(/[^0-9]/g, '').length

function appendDigit(entry: string, digit: string): string {
  if (entry === '0') return digit
  if (entry === '-0') return `-${digit}`
  if (digitCount(entry) >= MAX_DIGITS) return entry
  return entry + digit
}

function appendDecimal(entry: string): string {
  return entry.includes('.') ? entry : `${entry}.`
}

function removeLast(entry: string): string {
  const shorter = entry.slice(0, -1)
  return shorter === '' || shorter === '-' ? '0' : shorter
}

function toggleSign(entry: string): string {
  return entry.startsWith('-') ? entry.slice(1) : `-${entry}`
}

/** Applies an editing action to an entry; returns null when the action is not an edit. */
function edit(entry: string, action: Action): string | null {
  switch (action.type) {
    case 'digit': return appendDigit(entry, action.digit)
    case 'decimal': return appendDecimal(entry)
    case 'backspace': return removeLast(entry)
    case 'toggleSign': return toggleSign(entry)
    default: return null
  }
}

// ---------------------------------------------------------------------------------- reducer

export function calculatorReducer(state: State, action: Action): State {
  if (action.type === 'clear') {
    return { ...initialState, requestId: state.requestId }
  }

  switch (state.phase) {
    case 'entering': {
      const entry = edit(state.entry, action)
      return entry === null ? state : { ...state, entry }
    }
    default:
      return state
  }
}

// -------------------------------------------------------------------------------- selectors

/** The raw value on the main line (ASCII "-" for negatives). */
export function displayValue(state: State): string {
  switch (state.phase) {
    case 'entering': return state.entry
    default: return ''
  }
}

export function expressionText(state: State): string {
  switch (state.phase) {
    default: return ''
  }
}

export function selectedOperator(state: State): Operator | null {
  switch (state.phase) {
    default: return null
  }
}
