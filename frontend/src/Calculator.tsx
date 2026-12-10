import { useId, useState, type FormEvent } from 'react'
import { calculate, type Operation } from './api'
import './Calculator.css'

const OPERATIONS: ReadonlyArray<{ value: Operation; label: string }> = [
  { value: 'add', label: 'Add (+)' },
  { value: 'subtract', label: 'Subtract (−)' },
  { value: 'multiply', label: 'Multiply (×)' },
  { value: 'divide', label: 'Divide (÷)' },
]

// Mirrors the API's accepted format: optional sign, digits, optional decimal point.
// No exponent or thousands separators. Range is checked by the server, which owns the rules.
const PLAIN_DECIMAL = /^\s*[+-]?(\d+(\.\d*)?|\.\d+)\s*$/

type Field = 'left' | 'right'
type FieldErrors = Partial<Record<Field, string>>
type ServerError = { title: string; detail?: string }

function validate(label: string, value: string): string | undefined {
  if (value.trim() === '') return `${label} is required.`
  if (!PLAIN_DECIMAL.test(value)) return `${label} must be a number like -12.5.`
  return undefined
}

export function Calculator() {
  const [left, setLeft] = useState('')
  const [operation, setOperation] = useState<Operation>('add')
  const [right, setRight] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [serverError, setServerError] = useState<ServerError | null>(null)
  const [result, setResult] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const ids = { left: useId(), right: useId(), operation: useId() }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setServerError(null)
    setResult(null)

    const errors: FieldErrors = {
      left: validate('First number', left),
      right: validate('Second number', right),
    }
    setFieldErrors(errors)
    if (errors.left || errors.right) return

    setPending(true)
    const outcome = await calculate({ left, operation, right })
    setPending(false)

    if (outcome.ok) {
      setResult(outcome.result)
      return
    }

    const serverFieldErrors: FieldErrors = {
      left: outcome.fieldErrors.left?.[0],
      right: outcome.fieldErrors.right?.[0],
    }
    setFieldErrors(serverFieldErrors)
    if (!serverFieldErrors.left && !serverFieldErrors.right) {
      const otherMessages = Object.values(outcome.fieldErrors).flat().join(' ')
      setServerError({ title: outcome.title, detail: outcome.detail ?? (otherMessages || undefined) })
    }
  }

  return (
    <form className="calculator" onSubmit={handleSubmit} noValidate aria-busy={pending}>
      <OperandField
        id={ids.left}
        label="First number"
        value={left}
        error={fieldErrors.left}
        onChange={setLeft}
      />

      <div className="calculator__field">
        <label htmlFor={ids.operation}>Operation</label>
        <select
          id={ids.operation}
          value={operation}
          onChange={(e) => setOperation(e.target.value as Operation)}
        >
          {OPERATIONS.map((op) => (
            <option key={op.value} value={op.value}>
              {op.label}
            </option>
          ))}
        </select>
      </div>

      <OperandField
        id={ids.right}
        label="Second number"
        value={right}
        error={fieldErrors.right}
        onChange={setRight}
      />

      <button type="submit" disabled={pending}>
        {pending ? 'Calculating…' : 'Calculate'}
      </button>

      {/* Always rendered so screen readers announce changes to the live region. */}
      <output className="calculator__result" role="status" aria-live="polite">
        {result !== null && (
          <>
            <span className="calculator__result-label">Result</span>
            <span className="calculator__result-value">{result}</span>
          </>
        )}
      </output>

      {serverError && (
        <div className="calculator__error" role="alert">
          <strong>{serverError.title}</strong>
          {serverError.detail && <p>{serverError.detail}</p>}
        </div>
      )}
    </form>
  )
}

interface OperandFieldProps {
  id: string
  label: string
  value: string
  error: string | undefined
  onChange: (value: string) => void
}

function OperandField({ id, label, value, error, onChange }: OperandFieldProps) {
  const errorId = `${id}-error`
  return (
    <div className="calculator__field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      {error && (
        <p id={errorId} className="calculator__field-error">
          {error}
        </p>
      )}
    </div>
  )
}
