export type Operator = 'add' | 'subtract' | 'multiply' | 'divide'

export type Action =
  | { type: 'digit'; digit: string }
  | { type: 'decimal' }
  | { type: 'backspace' }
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
// There is no plus-or-minus key, so typed entries are never negative. Negative numbers only come
// from results (e.g. 2 − 7 = −5), which can be used as the left operand of the next step.

const digitCount = (entry: string) => entry.replace(/[^0-9]/g, '').length

function appendDigit(entry: string, digit: string): string {
  if (entry === '0') return digit
  if (digitCount(entry) >= MAX_DIGITS) return entry
  return entry + digit
}

function appendDecimal(entry: string): string {
  return entry.includes('.') ? entry : `${entry}.`
}

function removeLast(entry: string): string {
  const shorter = entry.slice(0, -1)
  return shorter === '' ? '0' : shorter
}

/** Prepares a typed entry for use as an operand: drops a trailing ".". */
function normalize(entry: string): string {
  return entry.endsWith('.') ? entry.slice(0, -1) : entry
}

const SYMBOLS: Record<Operator, string> = { add: '+', subtract: '−', multiply: '×', divide: '÷' }

/** Applies an editing action to an entry; returns null when the action is not an edit. */
function edit(entry: string, action: Action): string | null {
  switch (action.type) {
    case 'digit': return appendDigit(entry, action.digit)
    case 'decimal': return appendDecimal(entry)
    case 'backspace': return removeLast(entry)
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
      if (action.type === 'operator') {
        return { phase: 'operator', left: normalize(state.entry), operator: action.operator, requestId: state.requestId }
      }
      const entry = edit(state.entry, action)
      return entry === null ? state : { ...state, entry }
    }

    case 'operator': {
      if (action.type === 'operator') return { ...state, operator: action.operator }
      if (action.type === 'digit' || action.type === 'decimal') {
        return {
          phase: 'enteringRight',
          left: state.left,
          operator: state.operator,
          entry: edit('0', action)!,
          requestId: state.requestId,
        }
      }
      return state
    }

    case 'enteringRight': {
      // "=" shows the result; an operator evaluates first, then continues with that operator.
      if (action.type === 'equals' || action.type === 'operator') {
        return {
          phase: 'pending',
          request: { left: state.left, operation: state.operator, right: normalize(state.entry) },
          then: action.type === 'operator' ? action.operator : 'show',
          requestId: state.requestId + 1,
        }
      }
      const entry = edit(state.entry, action)
      return entry === null ? state : { ...state, entry }
    }

    case 'pending': {
      // Only AC (handled above) works while a request is in flight; responses must match its id.
      if (action.type === 'resolved' && action.requestId === state.requestId) {
        if (state.then !== 'show') {
          return { phase: 'operator', left: action.result, operator: state.then, requestId: state.requestId }
        }
        return { phase: 'result', request: state.request, result: action.result, requestId: state.requestId }
      }
      if (action.type === 'failed' && action.requestId === state.requestId) {
        return { phase: 'error', request: state.request, message: action.message, requestId: state.requestId }
      }
      return state
    }

    case 'result': {
      if (action.type === 'operator') {
        return { phase: 'operator', left: state.result, operator: action.operator, requestId: state.requestId }
      }
      if (action.type === 'digit' || action.type === 'decimal') {
        return { phase: 'entering', entry: edit('0', action)!, requestId: state.requestId }
      }
      return state // "=" and backspace do nothing on a result
    }

    case 'error': {
      // The next key clears the error. Digits and "." also start a new entry; other keys only clear.
      if (action.type === 'digit' || action.type === 'decimal') {
        return { phase: 'entering', entry: edit('0', action)!, requestId: state.requestId }
      }
      if (action.type === 'resolved' || action.type === 'failed') return state
      return { ...initialState, requestId: state.requestId }
    }
  }
}

// -------------------------------------------------------------------------------- selectors

/** The raw value on the main line (ASCII "-" for negatives). */
export function displayValue(state: State): string {
  switch (state.phase) {
    case 'entering': return state.entry
    case 'operator': return state.left
    // The first number stays on the main line while the second is typed (it is shown on the
    // expression line) and while the request runs; the main line changes when the result arrives.
    case 'enteringRight': return state.left
    case 'pending': return state.request.left
    case 'result': return state.result
    case 'error': return ''
  }
}

const fullExpression = (request: CalculationRequest) =>
  `${pretty(request.left)} ${SYMBOLS[request.operation]} ${pretty(request.right)} =`

/**
 * The secondary line: "12 ÷" right after the operator, "12 ÷ 4" while the second number is typed
 * (so it stays visible even when it equals the first, e.g. 9 × 9), and "12 ÷ 4 =" after "=".
 */
export function expressionText(state: State): string {
  switch (state.phase) {
    case 'operator':
      return `${pretty(state.left)} ${SYMBOLS[state.operator]}`
    case 'enteringRight':
      return `${pretty(state.left)} ${SYMBOLS[state.operator]} ${pretty(state.entry)}`
    case 'pending':
    case 'result':
      return fullExpression(state.request)
    case 'error':
      return state.request ? fullExpression(state.request) : ''
    default:
      return ''
  }
}

/** Display form of a raw number: the real minus sign (U+2212) instead of the ASCII hyphen. */
const pretty = (value: string) => value.replace(/^-/, '−')

/** The main line as shown to the user. */
export function displayText(state: State): string {
  return pretty(displayValue(state))
}

/** The raw result to copy (ASCII hyphen, full precision), or null when no result is shown. */
export function copyValue(state: State): string | null {
  return state.phase === 'result' ? state.result : null
}

export function canCopy(state: State): boolean {
  return copyValue(state) !== null
}

export function isPending(state: State): boolean {
  return state.phase === 'pending'
}

/** The request the UI must send, or null when nothing is in flight. */
export function pendingRequest(state: State): CalculationRequest | null {
  return state.phase === 'pending' ? state.request : null
}

export function errorMessage(state: State): string | null {
  return state.phase === 'error' ? state.message : null
}

/** The operator whose key shows as pressed: only until the next number is typed. */
export function selectedOperator(state: State): Operator | null {
  return state.phase === 'operator' ? state.operator : null
}
