import { describe, expect, it } from 'vitest'
import {
  calculatorReducer,
  displayValue,
  expressionText,
  initialState,
  selectedOperator,
} from './calculatorReducer'
import { digits, run } from './testKeys'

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
    expect(expressionText(state)).toBe('12 ÷')
    expect(selectedOperator(state)).toBeNull()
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
