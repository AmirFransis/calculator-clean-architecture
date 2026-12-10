import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { calculate } from '../api'
import { Keypad } from './Keypad'

vi.mock('../api', () => ({ calculate: vi.fn() }))
const calculateMock = vi.mocked(calculate)

const KEY_NAMES = [
  'All clear', 'Backspace', 'Plus or minus', 'Divide',
  '7', '8', '9', 'Multiply',
  '4', '5', '6', 'Minus',
  '1', '2', '3', 'Plus',
  '0', 'Decimal point', 'Equals',
]

/** Clicks keys by their accessible names, e.g. press(user, '1', '2', 'Divide'). */
async function press(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) {
    await user.click(screen.getByRole('button', { name }))
  }
}

const mainLine = () => screen.getByRole('status')
const expressionLine = () => screen.getByTestId('expression')

describe('Keypad: rendering', () => {
  beforeEach(() => {
    calculateMock.mockReset()
  })

  it('renders the 19 keys in spec order with their spoken labels, inside a "Keypad" group', () => {
    render(<Keypad />)

    const keypad = screen.getByRole('group', { name: 'Keypad' })
    const names = within(keypad).getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent)
    expect(names).toEqual(KEY_NAMES)
  })

  it('starts with "0" on the main line, a polite atomic status region, and an empty expression', () => {
    render(<Keypad />)

    expect(mainLine()).toHaveTextContent('0')
    expect(mainLine()).toHaveAttribute('aria-live', 'polite')
    expect(mainLine()).toHaveAttribute('aria-atomic', 'true')
    expect(expressionLine()).toHaveTextContent('')
  })

  it('exposes aria-pressed="false" on the four operator keys only', () => {
    render(<Keypad />)

    for (const name of ['Divide', 'Multiply', 'Minus', 'Plus']) {
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'false')
    }
    expect(screen.getByRole('button', { name: '7' })).not.toHaveAttribute('aria-pressed')
    expect(screen.getByRole('button', { name: 'All clear' })).not.toHaveAttribute('aria-pressed')
  })

  it('shows typed digits on the main line and the pending expression on the secondary line', async () => {
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '1', '2', 'Decimal point', '5', 'Divide')

    expect(mainLine()).toHaveTextContent('12.5')
    expect(expressionLine()).toHaveTextContent('12.5 ÷')
    expect(screen.getByRole('button', { name: 'Divide' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('deselects the operator when the next number is typed', async () => {
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '1', 'Divide', '4')

    expect(screen.getByRole('button', { name: 'Divide' })).toHaveAttribute('aria-pressed', 'false')
    expect(mainLine()).toHaveTextContent('4')
  })

  it('uses the real sign glyphs as key labels', () => {
    render(<Keypad />)

    expect(screen.getByRole('button', { name: 'Minus' })).toHaveTextContent('−')
    expect(screen.getByRole('button', { name: 'Divide' })).toHaveTextContent('÷')
    expect(screen.getByRole('button', { name: 'Multiply' })).toHaveTextContent('×')
  })
})
