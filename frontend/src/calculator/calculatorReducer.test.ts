import { describe, expect, it } from 'vitest'
import {
  calculatorReducer,
  canCopy,
  copyValue,
  displayText,
  displayValue,
  isPending,
  errorMessage,
  expressionText,
  initialState,
  pendingRequest,
  selectedOperator,
  type State,
} from './calculatorReducer'
import { apply, digits, run, toAction } from './testKeys'

describe('calculatorReducer: entry', () => {
  it('starts at "0" with an empty expression and no operator selected', () => {
    expect(displayValue(initialState)).toBe('0')
    expect(expressionText(initialState)).toBe('')
    expect(selectedOperator(initialState)).toBeNull()
  })

  it('appends digits', () => {
    expect(displayValue(run('1', '2', '3'))).toBe('123')
  })

  it('replaces a leading zero, and keeps a single zero', () => {
    expect(displayValue(run('0', '7'))).toBe('7')
    expect(displayValue(run('0', '0'))).toBe('0')
  })

  it('turns "-0" followed by a digit into a negative number', () => {
    expect(displayValue(run('±', '5'))).toBe('-5')
  })

  it('adds the decimal point once, and "0." when the entry is fresh', () => {
    expect(displayValue(run('.'))).toBe('0.')
    expect(displayValue(run('1', '.', '5', '.', '2'))).toBe('1.52')
    expect(displayValue(run('±', '.'))).toBe('-0.')
  })

  it('accepts 28 digits and ignores the 29th', () => {
    const max = '1234567890123456789012345678'
    expect(displayValue(run(...digits(max)))).toBe(max)
    expect(displayValue(run(...digits(max), '9'))).toBe(max)
  })

  it('counts every digit toward the cap, including the leading zero of "0."', () => {
    const fraction = '1'.repeat(27)
    expect(displayValue(run('.', ...digits(fraction)))).toBe(`0.${fraction}`)
    expect(displayValue(run('.', ...digits(fraction), '2'))).toBe(`0.${fraction}`)
  })

  it('removes the last character with backspace, never leaving "" or "-"', () => {
    expect(displayValue(run('1', '2', '⌫'))).toBe('1')
    expect(displayValue(run('5', '⌫'))).toBe('0')
    expect(displayValue(run('5', '±', '⌫'))).toBe('0')
    expect(displayValue(run('⌫'))).toBe('0')
    expect(displayValue(run('1', '.', '⌫'))).toBe('1')
  })

  it('toggles the sign, including on zero', () => {
    expect(displayValue(run('5', '±'))).toBe('-5')
    expect(displayValue(run('5', '±', '±'))).toBe('5')
    expect(displayValue(run('±'))).toBe('-0')
  })

  it('resets with AC', () => {
    expect(run('1', '2', 'AC')).toEqual(initialState)
  })
})

describe('calculatorReducer: operators', () => {
  it('commits the entry as the left operand and selects the operator', () => {
    const state = run('1', '2', '÷')
    expect(state.phase).toBe('operator')
    expect(displayValue(state)).toBe('12')
    expect(expressionText(state)).toBe('12 ÷')
    expect(selectedOperator(state)).toBe('divide')
  })

  it('normalises the committed operand: trailing "." and negative zero', () => {
    expect(expressionText(run('5', '.', '+'))).toBe('5 +')
    expect(expressionText(run('±', '×'))).toBe('0 ×')
    expect(expressionText(run('±', '.', '×'))).toBe('0 ×')
  })

  it('replaces the operator when another one is pressed straight away', () => {
    const state = run('1', '2', '÷', '×')
    expect(state.phase).toBe('operator')
    expect(selectedOperator(state)).toBe('multiply')
    expect(expressionText(state)).toBe('12 ×')
  })

  it('starts the right operand on the next digit and deselects the operator', () => {
    const state = run('1', '2', '÷', '4')
    expect(state.phase).toBe('enteringRight')
    expect(displayValue(state)).toBe('4')
    expect(selectedOperator(state)).toBeNull()
  })

  it('shows the right operand on the expression line as it is typed', () => {
    expect(expressionText(run('9', '×', '9'))).toBe('9 × 9')
    expect(expressionText(run('1', '2', '÷', '3', '4'))).toBe('12 ÷ 34')
    expect(expressionText(run('1', '÷', '.'))).toBe('1 ÷ 0.')
  })

  it('starts the right operand as "0." on the decimal point', () => {
    expect(displayValue(run('1', '÷', '.'))).toBe('0.')
  })

  it('ignores backspace, plus/minus and equals while an operator is selected', () => {
    const state = run('1', '2', '÷')
    expect(run('1', '2', '÷', '⌫')).toEqual(state)
    expect(run('1', '2', '÷', '±')).toEqual(state)
    expect(run('1', '2', '÷', '=')).toEqual(state)
  })

  it('edits the right operand like the left one, with the same 28-digit cap', () => {
    const max = '9'.repeat(28)
    expect(displayValue(run('1', '+', ...digits(max), '9'))).toBe(max)
    expect(displayValue(run('1', '+', '5', '±'))).toBe('-5')
    expect(displayValue(run('1', '+', '5', '⌫'))).toBe('0')
  })

  it('ignores equals when only a number has been typed', () => {
    const state = run('1', '2')
    expect(calculatorReducer(state, { type: 'equals' })).toBe(state)
  })

  it('resets with AC from the operator and right-operand phases', () => {
    expect(run('1', '÷', 'AC')).toEqual(initialState)
    expect(run('1', '÷', '2', 'AC')).toEqual(initialState)
  })
})

describe('calculatorReducer: equals, pending and responses', () => {
  const pending = () => run('1', '2', '÷', '4', '=')

  it('moves to pending with a string request and the full expression', () => {
    const state = pending()
    expect(state.phase).toBe('pending')
    expect(pendingRequest(state)).toEqual({ left: '12', operation: 'divide', right: '4' })
    expect(expressionText(state)).toBe('12 ÷ 4 =')
  })

  it('keeps the previous value on the main line while pending', () => {
    expect(displayValue(pending())).toBe('4')
  })

  it('normalises the right operand in the request', () => {
    expect(pendingRequest(run('1', '+', '5', '.', '='))).toEqual({ left: '1', operation: 'add', right: '5' })
  })

  it('gives every request a new id', () => {
    const first = pending()
    const second = apply(first, 'AC', '7', '+', '1', '=')
    expect(second.requestId).toBeGreaterThan(first.requestId)
  })

  it.each(['1', '.', '⌫', '±', '+', '='] as const)('ignores "%s" while pending', (key) => {
    const state = pending()
    expect(calculatorReducer(state, toAction(key))).toBe(state)
  })

  it('cancels with AC while pending', () => {
    const state = apply(pending(), 'AC')
    expect(state.phase).toBe('entering')
    expect(displayValue(state)).toBe('0')
    expect(expressionText(state)).toBe('')
  })

  it('discards a response that arrives after AC', () => {
    const before = pending()
    const cancelled = apply(before, 'AC')
    expect(apply(cancelled, { type: 'resolved', requestId: before.requestId, result: '3' })).toBe(cancelled)
    expect(apply(cancelled, { type: 'failed', requestId: before.requestId, message: 'Division by zero' })).toBe(cancelled)
  })

  it('discards a stale response even after a new request has started', () => {
    const first = pending()
    const second = apply(first, 'AC', '7', '+', '1', '=')
    const afterStale = apply(second, { type: 'resolved', requestId: first.requestId, result: '3' })
    expect(afterStale).toBe(second)
  })

  it('shows the result when the current request resolves', () => {
    const before = pending()
    const state = apply(before, { type: 'resolved', requestId: before.requestId, result: '3' })
    expect(state.phase).toBe('result')
    expect(displayValue(state)).toBe('3')
    expect(expressionText(state)).toBe('12 ÷ 4 =')
  })

  it('shows the error and keeps the expression when the current request fails', () => {
    const before = run('8', '÷', '0', '=')
    const state = apply(before, { type: 'failed', requestId: before.requestId, message: 'Division by zero' })
    expect(state.phase).toBe('error')
    expect(errorMessage(state)).toBe('Division by zero')
    expect(expressionText(state)).toBe('8 ÷ 0 =')
  })
})

const resolve = (state: State, result: string) => apply(state, { type: 'resolved', requestId: state.requestId, result })

describe('calculatorReducer: chaining', () => {
  const result3 = () => resolve(run('1', '2', '÷', '4', '='), '3')

  it('uses the result as the new left operand when an operator follows "="', () => {
    const state = apply(result3(), '×')
    expect(state.phase).toBe('operator')
    expect(expressionText(state)).toBe('3 ×')
    expect(selectedOperator(state)).toBe('multiply')
  })

  it('evaluates first when an operator follows a complete expression (12 ÷ 4 ×)', () => {
    const state = run('1', '2', '÷', '4', '×')
    expect(state.phase).toBe('pending')
    expect(pendingRequest(state)).toEqual({ left: '12', operation: 'divide', right: '4' })
  })

  it('continues with the queued operator once the chained request resolves', () => {
    const state = resolve(run('1', '2', '÷', '4', '×'), '3')
    expect(state.phase).toBe('operator')
    expect(displayValue(state)).toBe('3')
    expect(expressionText(state)).toBe('3 ×')
    expect(selectedOperator(state)).toBe('multiply')
  })

  it('makes the next chained request with the previous result as left operand', () => {
    const state = apply(resolve(run('1', '2', '÷', '4', '×'), '3'), '2', '=')
    expect(pendingRequest(state)).toEqual({ left: '3', operation: 'multiply', right: '2' })
  })

  it('starts a new calculation when a digit or "." follows a result', () => {
    const digit = apply(result3(), '7')
    expect(digit.phase).toBe('entering')
    expect(displayValue(digit)).toBe('7')
    expect(expressionText(digit)).toBe('')
    expect(displayValue(apply(result3(), '.'))).toBe('0.')
  })

  it('ignores "=" and backspace on a result', () => {
    const state = result3()
    expect(calculatorReducer(state, { type: 'equals' })).toBe(state)
    expect(calculatorReducer(state, { type: 'backspace' })).toBe(state)
  })

  it('negates a result into a new entry and clears the expression', () => {
    const state = apply(result3(), '±')
    expect(state.phase).toBe('entering')
    expect(displayValue(state)).toBe('-3')
    expect(expressionText(state)).toBe('')
    expect(displayValue(apply(resolve(run('1', '−', '4', '='), '-3'), '±'))).toBe('3')
  })
})

const fail = (state: State, message: string) => apply(state, { type: 'failed', requestId: state.requestId, message })

describe('calculatorReducer: errors', () => {
  const divisionByZero = () => fail(run('8', '÷', '0', '='), 'Division by zero')

  it.each([
    ['5', '5'],
    ['.', '0.'],
  ] as const)('clears the error and starts a new entry on "%s"', (key, expected) => {
    const state = apply(divisionByZero(), key)
    expect(state.phase).toBe('entering')
    expect(displayValue(state)).toBe(expected)
    expect(expressionText(state)).toBe('')
    expect(errorMessage(state)).toBeNull()
  })

  it.each(['+', '=', '±', '⌫', 'AC'] as const)('only clears the error on "%s"', (key) => {
    const state = apply(divisionByZero(), key)
    expect(state).toEqual({ ...initialState, requestId: state.requestId })
  })

  it('ignores late responses while showing an error', () => {
    const state = divisionByZero()
    expect(apply(state, { type: 'resolved', requestId: state.requestId, result: '1' })).toBe(state)
  })

  it('drops the queued operator when a chained request fails (12 ÷ 0 ×)', () => {
    const state = fail(run('1', '2', '÷', '0', '×'), 'Division by zero')
    expect(state.phase).toBe('error')
    expect(expressionText(state)).toBe('12 ÷ 0 =')
    expect(apply(state, '3').phase).toBe('entering')
    expect(selectedOperator(apply(state, '3'))).toBeNull()
  })
})

describe('calculatorReducer: selectors', () => {
  const MINUS = '−'

  it('displays negative numbers with the real minus sign (U+2212)', () => {
    expect(displayText(run('5', '±'))).toBe(`${MINUS}5`)
    expect(displayText(run('±'))).toBe(`${MINUS}0`)
    expect(displayText(run('1', '2'))).toBe('12')
  })

  it('keeps the ASCII hyphen in the raw value sent to the API', () => {
    expect(displayValue(run('5', '±'))).toBe('-5')
    expect(pendingRequest(run('5', '±', '+', '1', '='))).toEqual({ left: '-5', operation: 'add', right: '1' })
  })

  it('uses real signs for negative operands in the expression line', () => {
    expect(expressionText(run('5', '±', '+'))).toBe(`${MINUS}5 +`)
    expect(expressionText(run('3', '×', '2', '±', '='))).toBe(`3 × ${MINUS}2 =`)
    expect(expressionText(run('2', '−', '7'))).toBe(`2 ${MINUS} 7`)
    expect(expressionText(run('3', '×', '2', '±'))).toBe(`3 × ${MINUS}2`)
  })

  it('displays a negative result with U+2212 and copies it with the ASCII hyphen', () => {
    const state = resolve(run('2', '−', '7', '='), '-5')
    expect(displayText(state)).toBe(`${MINUS}5`)
    expect(copyValue(state)).toBe('-5')
  })

  it('allows copying only while a result is shown', () => {
    const result = resolve(run('1', '+', '1', '='), '2')
    expect(canCopy(result)).toBe(true)
    expect(canCopy(initialState)).toBe(false)
    expect(canCopy(run('1', '+'))).toBe(false)
    expect(canCopy(run('1', '+', '1', '='))).toBe(false)
    expect(canCopy(fail(run('1', '÷', '0', '='), 'Division by zero'))).toBe(false)
    expect(copyValue(initialState)).toBeNull()
  })

  it('reports the pending state', () => {
    expect(isPending(run('1', '+', '1', '='))).toBe(true)
    expect(isPending(run('1', '+', '1'))).toBe(false)
  })
})
