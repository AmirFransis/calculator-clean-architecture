import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { calculate, type CalculationOutcome, type Operation } from './api'
import { Calculator } from './Calculator'

vi.mock('./api', () => ({ calculate: vi.fn() }))
const calculateMock = vi.mocked(calculate)

async function submit(left: string, operation: Operation, right: string) {
  const user = userEvent.setup()
  if (left) await user.type(screen.getByLabelText('First number'), left)
  await user.selectOptions(screen.getByLabelText('Operation'), operation)
  if (right) await user.type(screen.getByLabelText('Second number'), right)
  await user.click(screen.getByRole('button', { name: 'Calculate' }))
  return user
}

describe('Calculator', () => {
  beforeEach(() => {
    calculateMock.mockReset()
  })

  it('renders both operands, the four operations and a Calculate button', () => {
    render(<Calculator />)

    expect(screen.getByLabelText('First number')).toBeInTheDocument()
    expect(screen.getByLabelText('Second number')).toBeInTheDocument()
    const options = screen.getAllByRole('option').map((o) => (o as HTMLOptionElement).value)
    expect(options).toEqual(['add', 'subtract', 'multiply', 'divide'])
    expect(screen.getByRole('button', { name: 'Calculate' })).toBeEnabled()
  })

  it('sends the operands as typed and shows the result', async () => {
    calculateMock.mockResolvedValue({ ok: true, result: '0.3' })
    render(<Calculator />)

    await submit('0.1', 'add', '0.2')

    expect(calculateMock).toHaveBeenCalledWith({ left: '0.1', operation: 'add', right: '0.2' })
    expect(await screen.findByRole('status')).toHaveTextContent('0.3')
  })

  it('sends the selected operation', async () => {
    calculateMock.mockResolvedValue({ ok: true, result: '2' })
    render(<Calculator />)

    await submit('6', 'divide', '3')

    expect(calculateMock).toHaveBeenCalledWith({ left: '6', operation: 'divide', right: '3' })
  })

  it.each([
    ['empty', '', 'First number is required.'],
    ['text', 'abc', 'First number must be a number like -12.5.'],
    ['scientific notation', '1e3', 'First number must be a number like -12.5.'],
    ['thousands separator', '1,000', 'First number must be a number like -12.5.'],
  ])('rejects a %s first operand inline without calling the API', async (_case, left, message) => {
    render(<Calculator />)

    await submit(left, 'add', '1')

    expect(calculateMock).not.toHaveBeenCalled()
    const input = screen.getByLabelText('First number')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription(message)
  })

  it('validates the second operand too', async () => {
    render(<Calculator />)

    await submit('1', 'add', '')

    expect(calculateMock).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Second number')).toHaveAccessibleDescription('Second number is required.')
  })

  it('shows the ProblemDetails title and detail from a 422 in an alert', async () => {
    calculateMock.mockResolvedValue({
      ok: false,
      status: 422,
      title: 'Division by zero',
      detail: 'Cannot divide by zero.',
      fieldErrors: {},
    })
    render(<Calculator />)

    await submit('10', 'divide', '0')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Division by zero')
    expect(alert).toHaveTextContent('Cannot divide by zero.')
    expect(screen.queryByRole('status')).not.toHaveTextContent(/\d/)
  })

  it('shows server-side field errors next to the field', async () => {
    calculateMock.mockResolvedValue({
      ok: false,
      status: 400,
      title: 'One or more validation errors occurred.',
      detail: undefined,
      fieldErrors: { left: ["'left' must be between -79228162514264337593543950335 and 79228162514264337593543950335."] },
    })
    render(<Calculator />)

    await submit('79228162514264337593543950336', 'add', '1')

    const input = screen.getByLabelText('First number')
    expect(await screen.findByText(/must be between/)).toBeInTheDocument()
    expect(input).toHaveAttribute('aria-invalid', 'true')
  })

  it('disables the button and shows progress while the request is pending', async () => {
    let resolve!: (outcome: CalculationOutcome) => void
    calculateMock.mockReturnValue(new Promise((r) => (resolve = r)))
    render(<Calculator />)

    await submit('1', 'add', '2')

    expect(screen.getByRole('button', { name: 'Calculating…' })).toBeDisabled()

    resolve({ ok: true, result: '3' })

    expect(await screen.findByRole('button', { name: 'Calculate' })).toBeEnabled()
    expect(screen.getByRole('status')).toHaveTextContent('3')
  })

  it('clears a previous error after a successful calculation', async () => {
    calculateMock
      .mockResolvedValueOnce({ ok: false, status: 422, title: 'Division by zero', detail: undefined, fieldErrors: {} })
      .mockResolvedValueOnce({ ok: true, result: '5' })
    render(<Calculator />)

    const user = await submit('10', 'divide', '0')
    expect(await screen.findByRole('alert')).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Second number'))
    await user.type(screen.getByLabelText('Second number'), '2')
    await user.click(screen.getByRole('button', { name: 'Calculate' }))

    expect(await screen.findByRole('status')).toHaveTextContent('5')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
