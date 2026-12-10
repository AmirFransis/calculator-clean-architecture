import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { calculate, type CalculationOutcome } from '../api'
import { Keypad } from './Keypad'

vi.mock('../api', () => ({ calculate: vi.fn() }))
const calculateMock = vi.mocked(calculate)

const KEY_NAMES = [
  'All clear', 'Backspace', 'Divide',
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

  it('renders the 18 keys in order with their spoken labels, inside a "Keypad" group', () => {
    render(<Keypad />)

    const keypad = screen.getByRole('group', { name: 'Keypad' })
    const names = within(keypad).getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent)
    expect(names).toEqual(KEY_NAMES)
  })

  it('has no plus-or-minus key; AC spans two columns to fill the top row', () => {
    render(<Keypad />)

    expect(screen.queryByRole('button', { name: 'Plus or minus' })).not.toBeInTheDocument()
    expect(screen.queryByText('±')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'All clear' })).toHaveClass('pc-key--wide')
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
    expect(expressionLine()).toHaveTextContent('1 ÷ 4')
  })

  it('keeps the first number on the main line until "=" shows the result (9 × 7)', async () => {
    calculateMock.mockResolvedValue({ ok: true, result: '63' })
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '9', 'Multiply', '7')
    expect(expressionLine()).toHaveTextContent('9 × 7')
    expect(within(mainLine()).getByText('9')).toBeInTheDocument()

    await press(user, 'Equals')
    expect(await within(mainLine()).findByText('63')).toBeInTheDocument()
    expect(expressionLine()).toHaveTextContent('9 × 7 =')
  })

  it('shows the second number on the expression line as it is typed (9 × 9)', async () => {
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '9', 'Multiply')
    expect(expressionLine()).toHaveTextContent('9 ×')

    await press(user, '9')
    expect(expressionLine()).toHaveTextContent('9 × 9')
    expect(mainLine()).toHaveTextContent('9')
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
    expect(mainLine()).toHaveTextContent('12') // the first number stays until the result arrives

    await act(async () => request.resolve({ ok: true, result: '3' }))

    const idle = screen.getByRole('button', { name: 'Equals' })
    expect(idle).not.toHaveAttribute('aria-busy')
    expect(idle).not.toHaveAttribute('aria-disabled')
    expect(container.querySelector('.pc-calc')).not.toHaveAttribute('aria-busy')
  })

  it('renders a static "…" dot row next to the spinner for reduced-motion users', async () => {
    calculateMock.mockReturnValue(deferred().promise)
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '1', 'Plus', '1', 'Equals')

    const equals = screen.getByRole('button', { name: 'Equals, calculating' })
    const dots = equals.querySelector('.pc-dots')
    expect(dots).toHaveTextContent('…')
    expect(dots).toHaveAttribute('aria-hidden', 'true')
    expect(equals.querySelector('.pc-spinner')).toHaveAttribute('aria-hidden', 'true')
  })

  it('ignores every key except AC while pending', async () => {
    const request = deferred()
    calculateMock.mockReturnValue(request.promise)
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '1', '2', 'Divide', '4', 'Equals')
    await press(user, 'Equals, calculating', '5', 'Plus', 'Backspace', 'Decimal point')

    expect(calculateMock).toHaveBeenCalledTimes(1)
    expect(mainLine()).toHaveTextContent('12')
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

const failure = (status: number | undefined, title: string, fieldErrors: Record<string, string[]> = {}) =>
  ({ ok: false, status, title, detail: undefined, fieldErrors }) as const

describe('Keypad: errors', () => {
  beforeEach(() => {
    calculateMock.mockReset()
  })

  it('shows a 422 in the error panel with role=alert and keeps the failed expression', async () => {
    calculateMock.mockResolvedValue(failure(422, 'Division by zero'))
    const user = userEvent.setup()
    const { container } = render(<Keypad />)

    await press(user, '8', 'Divide', '0', 'Equals')

    expect(await screen.findByRole('alert')).toHaveTextContent('Division by zero')
    expect(container.querySelector('.pc-display')).toHaveClass('is-error')
    expect(expressionLine()).toHaveTextContent('8 ÷ 0 =')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows "Result out of range" for an overflow 422', async () => {
    calculateMock.mockResolvedValue(failure(422, 'Result out of range'))
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '9', 'Multiply', '9', 'Equals')

    expect(await screen.findByRole('alert')).toHaveTextContent('Result out of range')
  })

  it('shows short copy for a 400, never the server message', async () => {
    calculateMock.mockResolvedValue(
      failure(400, 'One or more validation errors occurred.', { left: ["'left' must be a plain decimal number"] }),
    )
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '1', 'Plus', '1', 'Equals')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Number out of range')
    expect(alert).not.toHaveTextContent(/validation|plain decimal/)
  })

  it('shows "Service unavailable" when the API cannot be reached', async () => {
    calculateMock.mockResolvedValue(failure(undefined, 'Could not reach the calculator service.'))
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '1', 'Plus', '1', 'Equals')

    expect(await screen.findByRole('alert')).toHaveTextContent('Service unavailable')
  })

  it('clears the error on the next key press, and a digit starts a new number', async () => {
    calculateMock.mockResolvedValue(failure(422, 'Division by zero'))
    const user = userEvent.setup()
    const { container } = render(<Keypad />)

    await press(user, '8', 'Divide', '0', 'Equals')
    await screen.findByRole('alert')
    await press(user, '5')

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(container.querySelector('.pc-display')).not.toHaveClass('is-error')
    expect(mainLine()).toHaveTextContent('5')
    expect(expressionLine()).toHaveTextContent('')
  })
})

describe('Keypad: minus sign', () => {
  beforeEach(() => {
    calculateMock.mockReset()
  })

  // Without a ± key, negative numbers come from results: 2 − 7 = −5.

  it('displays a negative result with U+2212', async () => {
    calculateMock.mockResolvedValue({ ok: true, result: '-5' })
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '2', 'Minus', '7', 'Equals')

    expect(await within(mainLine()).findByText('−5')).toBeInTheDocument()
    expect(mainLine()).not.toHaveTextContent('-5')
  })

  it('sends the ASCII hyphen to the API when chaining from a negative result', async () => {
    calculateMock.mockResolvedValueOnce({ ok: true, result: '-5' }).mockResolvedValueOnce({ ok: true, result: '-4' })
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '2', 'Minus', '7', 'Equals')
    await within(mainLine()).findByText('−5')
    await press(user, 'Plus', '1', 'Equals')

    expect(calculateMock.mock.calls[1][0]).toEqual({ left: '-5', operation: 'add', right: '1' })
    expect(await within(mainLine()).findByText('−4')).toBeInTheDocument()
    expect(expressionLine()).toHaveTextContent('−5 + 1 =')
  })
})

/**
 * jsdom has no layout, so the main line's widths are stubbed: the content is `widths[size]` wide
 * at each font size (read from data-size) inside a 300px box.
 */
function stubMainLineWidths(widths: Record<'lg' | 'md' | 'sm', number>) {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
    if (!this.classList.contains('pc-scroll')) return 0
    return widths[(this.dataset.size as 'lg' | 'md' | 'sm') ?? 'lg']
  })
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('pc-scroll') ? 300 : 0
  })
  return vi.spyOn(Element.prototype, 'scrollLeft', 'set')
}

describe('Keypad: long results', () => {
  const ONE_THIRD = '0.3333333333333333333333333333'

  beforeEach(() => {
    calculateMock.mockReset()
  })

  it('keeps 48px and no scrolling when the value fits', () => {
    stubMainLineWidths({ lg: 100, md: 80, sm: 60 })
    render(<Keypad />)

    expect(mainLine()).toHaveAttribute('data-size', 'lg')
    expect(mainLine()).not.toHaveAttribute('tabindex')
    expect(mainLine()).not.toHaveAttribute('aria-label')
  })

  it('steps down to 34px when the value only fits there', async () => {
    stubMainLineWidths({ lg: 400, md: 290, sm: 200 })
    calculateMock.mockResolvedValue({ ok: true, result: '123456789.123' })
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '1', 'Plus', '1', 'Equals')

    await within(mainLine()).findByText('123456789.123')
    expect(mainLine()).toHaveAttribute('data-size', 'md')
    expect(mainLine()).not.toHaveAttribute('tabindex')
  })

  it('steps down to 24px, then scrolls a 28-digit result from its start, focusable and labelled', async () => {
    const scrollLeft = stubMainLineWidths({ lg: 900, md: 640, sm: 450 })
    calculateMock.mockResolvedValue({ ok: true, result: ONE_THIRD })
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '1', 'Divide', '3', 'Equals')

    await within(mainLine()).findByText(ONE_THIRD)
    expect(mainLine()).toHaveAttribute('data-size', 'sm')
    expect(mainLine()).toHaveAttribute('data-overflow', 'true')
    expect(mainLine()).toHaveAttribute('tabindex', '0')
    expect(mainLine()).toHaveAttribute('aria-label', 'Result, scrolls sideways')
    expect(scrollLeft).toHaveBeenLastCalledWith(0) // a result shows its start first
  })

  it('scrolls typed input to its end so the latest digit stays visible', async () => {
    const scrollLeft = stubMainLineWidths({ lg: 900, md: 640, sm: 450 })
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '1', '2', '3')

    expect(mainLine()).toHaveAttribute('data-overflow', 'true')
    expect(scrollLeft).toHaveBeenLastCalledWith(450)
  })

  it('drops the focusability and label again once the value fits', async () => {
    const widths = { lg: 900, md: 640, sm: 450 }
    stubMainLineWidths(widths)
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '1', '2')
    expect(mainLine()).toHaveAttribute('tabindex', '0')

    widths.lg = 100
    await press(user, 'All clear')

    expect(mainLine()).toHaveAttribute('data-size', 'lg')
    expect(mainLine()).not.toHaveAttribute('tabindex')
    expect(mainLine()).not.toHaveAttribute('aria-label')
    expect(mainLine()).not.toHaveAttribute('data-overflow')
  })
})

describe('Keypad: fade on clipped edges', () => {
  beforeEach(() => {
    calculateMock.mockReset()
  })

  /** Overflowing line (450px content in a 300px box) with a controllable scroll position. */
  function overflowingLine() {
    stubMainLineWidths({ lg: 900, md: 640, sm: 450 })
    let position = 0
    vi.spyOn(Element.prototype, 'scrollLeft', 'get').mockImplementation(() => position)
    return {
      scrollTo(value: number) {
        position = value
        fireEvent.scroll(mainLine())
      },
    }
  }

  it('fades only the right edge while a long result shows its start', async () => {
    overflowingLine()
    calculateMock.mockResolvedValue({ ok: true, result: '0.3333333333333333333333333333' })
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '1', 'Divide', '3', 'Equals')
    await within(mainLine()).findByText('0.3333333333333333333333333333')

    expect(mainLine()).toHaveClass('fade-r')
    expect(mainLine()).not.toHaveClass('fade-l')
  })

  it('fades both edges in the middle and only the left edge at the end', async () => {
    const line = overflowingLine()
    const user = userEvent.setup()
    render(<Keypad />)
    await press(user, '1', '2', '3')

    act(() => line.scrollTo(75))
    expect(mainLine()).toHaveClass('fade-l')
    expect(mainLine()).toHaveClass('fade-r')

    act(() => line.scrollTo(150)) // max scroll = 450 - 300
    expect(mainLine()).toHaveClass('fade-l')
    expect(mainLine()).not.toHaveClass('fade-r')
  })

  it('shows no fade when the value fits', () => {
    stubMainLineWidths({ lg: 100, md: 80, sm: 60 })
    render(<Keypad />)

    expect(mainLine()).not.toHaveClass('fade-l')
    expect(mainLine()).not.toHaveClass('fade-r')
  })
})

describe('Keypad: copy button', () => {
  const copyButton = () => screen.queryByRole('button', { name: 'Copy result' })

  beforeEach(() => {
    calculateMock.mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('is hidden until a result is shown, and hidden again on the next key', async () => {
    calculateMock.mockResolvedValue({ ok: true, result: '3' })
    const user = userEvent.setup()
    render(<Keypad />)

    expect(copyButton()).not.toBeInTheDocument()
    await press(user, '1', '2', 'Divide', '4')
    expect(copyButton()).not.toBeInTheDocument()

    await press(user, 'Equals')
    expect(await screen.findByRole('button', { name: 'Copy result' })).toBeInTheDocument()

    await press(user, '7')
    expect(copyButton()).not.toBeInTheDocument()
  })

  it('copies the full raw value and confirms with "Copied" for 1.5 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    calculateMock.mockResolvedValue({ ok: true, result: '0.3333333333333333333333333333' })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(<Keypad />)

    await press(user, '1', 'Divide', '3', 'Equals')
    await user.click(await screen.findByRole('button', { name: 'Copy result' }))

    expect(await navigator.clipboard.readText()).toBe('0.3333333333333333333333333333')
    const status = screen.getByText('Copied')
    expect(status).toHaveAttribute('aria-live', 'polite')

    await act(async () => {
      vi.advanceTimersByTime(1500)
    })
    expect(screen.queryByText('Copied')).not.toBeInTheDocument()
  })

  it('copies a negative result with the ASCII hyphen while displaying U+2212', async () => {
    calculateMock.mockResolvedValue({ ok: true, result: '-5' })
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '2', 'Minus', '7', 'Equals')
    expect(await within(mainLine()).findByText('−5')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Copy result' }))

    expect(await navigator.clipboard.readText()).toBe('-5')
  })

  it('falls back to execCommand("copy") when the Clipboard API is unavailable', async () => {
    calculateMock.mockResolvedValue({ ok: true, result: '3' })
    const user = userEvent.setup()
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
    const execCommand = vi.fn(() => true)
    Object.defineProperty(document, 'execCommand', { value: execCommand, configurable: true })
    render(<Keypad />)

    await press(user, '1', '2', 'Divide', '4', 'Equals')
    await user.click(await screen.findByRole('button', { name: 'Copy result' }))

    expect(execCommand).toHaveBeenCalledWith('copy')
    expect(await screen.findByText('Copied')).toBeInTheDocument()
  })
})

describe('Keypad: keyboard', () => {
  beforeEach(() => {
    calculateMock.mockReset()
  })

  it('calculates from the keyboard anywhere on the page: 12/4 Enter', async () => {
    calculateMock.mockResolvedValue({ ok: true, result: '3' })
    const user = userEvent.setup()
    render(<Keypad />)

    await user.keyboard('12/4{Enter}')

    expect(calculateMock.mock.calls[0][0]).toEqual({ left: '12', operation: 'divide', right: '4' })
    expect(await within(mainLine()).findByText('3')).toBeInTheDocument()
  })

  it('accepts "x" for multiply and "," for the decimal point', async () => {
    calculateMock.mockResolvedValue({ ok: true, result: '7.5' })
    const user = userEvent.setup()
    render(<Keypad />)

    await user.keyboard('3x2,5=')

    expect(calculateMock.mock.calls[0][0]).toEqual({ left: '3', operation: 'multiply', right: '2.5' })
  })

  it('edits with Backspace and ignores F9 (no plus-or-minus key)', async () => {
    const user = userEvent.setup()
    render(<Keypad />)

    await user.keyboard('56{Backspace}{F9}')

    expect(within(mainLine()).getByText('5')).toBeInTheDocument()
    expect(fireEvent.keyDown(document.body, { key: 'F9' })).toBe(true) // default not prevented
  })

  it.each(['{Escape}', '{Delete}'])('clears with %s', async (clearKey) => {
    const user = userEvent.setup()
    render(<Keypad />)

    await user.keyboard(`12+3${clearKey}`)

    expect(mainLine()).toHaveTextContent('0')
    expect(expressionLine()).toHaveTextContent('')
  })

  it('ignores browser shortcuts such as Ctrl+- and Ctrl+1', async () => {
    const user = userEvent.setup()
    render(<Keypad />)

    await user.keyboard('{Control>}-1{/Control}')

    expect(mainLine()).toHaveTextContent('0')
    expect(expressionLine()).toHaveTextContent('')
  })

  it('lets Enter activate the focused key instead of pressing "="', async () => {
    const user = userEvent.setup()
    render(<Keypad />)

    await press(user, '1', 'Plus')
    screen.getByRole('button', { name: '7' }).focus()
    await user.keyboard('{Enter}')

    expect(expressionLine()).toHaveTextContent('1 + 7')
    expect(calculateMock).not.toHaveBeenCalled()
  })

  it('prevents the browser default for handled keys only', () => {
    render(<Keypad />)

    expect(fireEvent.keyDown(document.body, { key: '/' })).toBe(false) // handled: default prevented
    expect(fireEvent.keyDown(document.body, { key: 'Tab' })).toBe(true) // not handled: default kept
  })

  describe('key flash', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    it.each([
      ['5', '5'],
      ['/', 'Divide'],
      ['{Escape}', 'All clear'],
      [',', 'Decimal point'],
    ])('flashes the on-screen pill for "%s" for 120ms', async (keys, name) => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      render(<Keypad />)

      await user.keyboard(keys)
      expect(screen.getByRole('button', { name })).toHaveClass('is-pressed')

      await act(async () => {
        vi.advanceTimersByTime(120)
      })
      expect(screen.getByRole('button', { name })).not.toHaveClass('is-pressed')
    })

    it('does not flash on a mouse click (the :active state covers that)', async () => {
      const user = userEvent.setup()
      render(<Keypad />)

      await press(user, '5')

      expect(screen.getByRole('button', { name: '5' })).not.toHaveClass('is-pressed')
    })
  })

  it('stops listening when unmounted', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<Keypad />)
    unmount()

    await user.keyboard('5')

    expect(fireEvent.keyDown(document.body, { key: '5' })).toBe(true)
  })
})
