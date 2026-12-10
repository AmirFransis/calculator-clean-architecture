import { describe, expect, it } from 'vitest'
import { displayValue, expressionText, initialState, selectedOperator } from './calculatorReducer'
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
