import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { calculate, type CalculationOutcome } from '../api'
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

describe('Keypad: calculating through the API', () => {
  beforeEach(() => {
    calculateMock.mockReset()
  })

  it('sends one request with both operands as strings and shows the result', async () => {
    calculateMock.mockResolvedValue({ ok: true, result: '3' })
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '1', '2', 'Divide', '4', 'Equals')

    expect(calculateMock).toHaveBeenCalledTimes(1)
    expect(calculateMock.mock.calls[0][0]).toEqual({ left: '12', operation: 'divide', right: '4' })
    expect(await within(mainLine()).findByText('3')).toBeInTheDocument()
    expect(expressionLine()).toHaveTextContent('12 ÷ 4 =')
  })

  it('chains from a result: 12 ÷ 4 = × 2 = sends 3 × 2', async () => {
    calculateMock.mockResolvedValueOnce({ ok: true, result: '3' }).mockResolvedValueOnce({ ok: true, result: '6' })
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '1', '2', 'Divide', '4', 'Equals')
    await screen.findByText('12 ÷ 4 =')
    await press(user, 'Multiply', '2', 'Equals')

    expect(calculateMock).toHaveBeenCalledTimes(2)
    expect(calculateMock.mock.calls[1][0]).toEqual({ left: '3', operation: 'multiply', right: '2' })
    expect(await screen.findByText('3 × 2 =')).toBeInTheDocument()
    expect(mainLine()).toHaveTextContent('6')
  })

  it('evaluates before chaining: 12 ÷ 4 × 2 = sends 12 ÷ 4, then 3 × 2', async () => {
    calculateMock.mockResolvedValueOnce({ ok: true, result: '3' }).mockResolvedValueOnce({ ok: true, result: '6' })
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '1', '2', 'Divide', '4', 'Multiply')
    expect(await screen.findByText('3 ×')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Multiply' })).toHaveAttribute('aria-pressed', 'true')
    await press(user, '2', 'Equals')

    expect(calculateMock.mock.calls.map((call) => call[0])).toEqual([
      { left: '12', operation: 'divide', right: '4' },
      { left: '3', operation: 'multiply', right: '2' },
    ])
    expect(await within(mainLine()).findByText('6')).toBeInTheDocument()
  })

  it('passes operands through as typed strings: 0.1 + 0.2 sends "0.1" and "0.2"', async () => {
    calculateMock.mockResolvedValue({ ok: true, result: '0.3' })
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '0', 'Decimal point', '1', 'Plus', '0', 'Decimal point', '2', 'Equals')

    expect(calculateMock.mock.calls[0][0]).toEqual({ left: '0.1', operation: 'add', right: '0.2' })
    expect(await screen.findByText('0.3')).toBeInTheDocument()
  })
})

/** A calculate() result the test resolves by hand. */
function deferred() {
  let resolve!: (outcome: CalculationOutcome) => void
  const promise = new Promise<CalculationOutcome>((r) => (resolve = r))
  return { promise, resolve }
}

describe('Keypad: pending and AC cancel', () => {
  beforeEach(() => {
    calculateMock.mockReset()
  })

  it('marks "=" busy and disabled, and the calculator busy, while the request runs', async () => {
    const request = deferred()
    calculateMock.mockReturnValue(request.promise)
    const user = userEvent.setup()
    const { container } = render(<Keypad />)

    await press(user, '1', '2', 'Divide', '4', 'Equals')

    const equals = screen.getByRole('button', { name: 'Equals, calculating' })
    expect(equals).toHaveAttribute('aria-busy', 'true')
    expect(equals).toHaveAttribute('aria-disabled', 'true')
    expect(container.querySelector('.pc-calc')).toHaveAttribute('aria-busy', 'true')
    expect(mainLine()).toHaveTextContent('4') // the main line keeps the previous value

    await act(async () => request.resolve({ ok: true, result: '3' }))

    const idle = screen.getByRole('button', { name: 'Equals' })
    expect(idle).not.toHaveAttribute('aria-busy')
    expect(idle).not.toHaveAttribute('aria-disabled')
    expect(container.querySelector('.pc-calc')).not.toHaveAttribute('aria-busy')
  })

  it('ignores every key except AC while pending', async () => {
    const request = deferred()
    calculateMock.mockReturnValue(request.promise)
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '1', '2', 'Divide', '4', 'Equals')
    await press(user, 'Equals, calculating', '5', 'Plus', 'Backspace', 'Plus or minus', 'Decimal point')

    expect(calculateMock).toHaveBeenCalledTimes(1)
    expect(mainLine()).toHaveTextContent('4')
    expect(expressionLine()).toHaveTextContent('12 ÷ 4 =')
  })

  it('cancels with AC: aborts the request and resets to "0"', async () => {
    const request = deferred()
    calculateMock.mockReturnValue(request.promise)
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '1', '2', 'Divide', '4', 'Equals')
    const signal = calculateMock.mock.calls[0][1]
    await press(user, 'All clear')

    expect(signal?.aborted).toBe(true)
    expect(mainLine()).toHaveTextContent('0')
    expect(expressionLine()).toHaveTextContent('')
    expect(screen.getByRole('button', { name: 'Equals' })).not.toHaveAttribute('aria-busy')
  })

  it('discards a response that arrives after AC', async () => {
    const request = deferred()
    calculateMock.mockReturnValue(request.promise)
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '1', '2', 'Divide', '4', 'Equals', 'All clear')
    await act(async () => request.resolve({ ok: true, result: '3' }))

    expect(mainLine()).toHaveTextContent('0')
    expect(expressionLine()).toHaveTextContent('')
  })
})
