import { describe, expect, it } from 'vitest'
import { actionForKey, type KeyInput } from './keymap'

const key = (value: string, extra: Partial<KeyInput> = {}): KeyInput => ({
  key: value,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  target: document.body,
  ...extra,
})

describe('actionForKey', () => {
  it.each(['0', '1', '5', '9'])('maps digit "%s"', (digit) => {
    expect(actionForKey(key(digit))).toEqual({ type: 'digit', digit })
  })

  it.each(['.', ','])('maps "%s" to the decimal point', (value) => {
    expect(actionForKey(key(value))).toEqual({ type: 'decimal' })
  })

  it.each([
    ['+', 'add'],
    ['-', 'subtract'],
    ['*', 'multiply'],
    ['x', 'multiply'],
    ['X', 'multiply'],
    ['/', 'divide'],
  ] as const)('maps "%s" to %s', (value, operator) => {
    expect(actionForKey(key(value))).toEqual({ type: 'operator', operator })
  })

  it.each(['Enter', '='])('maps "%s" to equals', (value) => {
    expect(actionForKey(key(value))).toEqual({ type: 'equals' })
  })

  it('maps Backspace, Escape and Delete', () => {
    expect(actionForKey(key('Backspace'))).toEqual({ type: 'backspace' })
    expect(actionForKey(key('Escape'))).toEqual({ type: 'clear' })
    expect(actionForKey(key('Delete'))).toEqual({ type: 'clear' })
  })

  it('leaves F9 to the browser: there is no plus-or-minus key', () => {
    expect(actionForKey(key('F9'))).toBeNull()
  })

  it.each(['ctrlKey', 'metaKey', 'altKey'] as const)('ignores chords with %s (e.g. Ctrl+C, Ctrl+-)', (modifier) => {
    expect(actionForKey(key('c', { [modifier]: true }))).toBeNull()
    expect(actionForKey(key('-', { [modifier]: true }))).toBeNull()
    expect(actionForKey(key('1', { [modifier]: true }))).toBeNull()
  })

  it.each(['a', 'Tab', 'ArrowLeft', ' ', 'Shift', '%', '('])('ignores unmapped key "%s"', (value) => {
    expect(actionForKey(key(value))).toBeNull()
  })

  it('leaves Enter to a focused button, so the focused key activates itself', () => {
    const button = document.createElement('button')
    expect(actionForKey(key('Enter', { target: button }))).toBeNull()
    expect(actionForKey(key('=', { target: button }))).toEqual({ type: 'equals' })
  })
})
