import { useEffect, useLayoutEffect, useReducer, useRef, useState, type Dispatch, type ReactNode } from 'react'
import { calculate } from '../api'
import {
  calculatorReducer,
  displayText,
  errorMessage,
  expressionText,
  canCopy,
  copyValue,
  initialState,
  isPending,
  pendingRequest,
  selectedOperator,
  type Action,
  type CalculationRequest,
  type Operator,
} from './calculatorReducer'
import { errorCopy } from './errorCopy'
import { copyToClipboard } from './copyToClipboard'
import { chooseFit, type Fit } from './fit'
import { actionForKey } from './keymap'
import { BackspaceIcon, CheckIcon, CopyIcon, WarningIcon } from './icons'
import './Keypad.css'

type KeyRole = 'digit' | 'op' | 'eq'

interface KeyDef {
  id: string
  label: ReactNode
  role: KeyRole
  action: Action
  ariaLabel?: string
  wide?: boolean
  operator?: Operator
}

const digit = (d: string, wide = false): KeyDef => ({
  id: d,
  label: d,
  role: 'digit',
  action: { type: 'digit', digit: d },
  wide,
})

const op = (operator: Operator, label: string, ariaLabel: string): KeyDef => ({
  id: operator,
  label,
  role: 'op',
  action: { type: 'operator', operator },
  ariaLabel,
  operator,
})

/** Spec layout: AC ⌫ ± ÷ / 7 8 9 × / 4 5 6 − / 1 2 3 + / 0 (wide) . = */
const KEYS: KeyDef[] = [
  { id: 'ac', label: 'AC', role: 'op', action: { type: 'clear' }, ariaLabel: 'All clear' },
  { id: 'back', label: <BackspaceIcon />, role: 'op', action: { type: 'backspace' }, ariaLabel: 'Backspace' },
  { id: 'neg', label: '±', role: 'op', action: { type: 'toggleSign' }, ariaLabel: 'Plus or minus' },
  op('divide', '÷', 'Divide'),
  digit('7'), digit('8'), digit('9'),
  op('multiply', '×', 'Multiply'),
  digit('4'), digit('5'), digit('6'),
  op('subtract', '−', 'Minus'),
  digit('1'), digit('2'), digit('3'),
  op('add', '+', 'Plus'),
  digit('0', true),
  { id: 'dot', label: '.', role: 'digit', action: { type: 'decimal' }, ariaLabel: 'Decimal point' },
  { id: 'eq', label: '=', role: 'eq', action: { type: 'equals' }, ariaLabel: 'Equals' },
]

/**
 * Runs the reducer's pending request through api.ts. The cleanup aborts the fetch and ignores its
 * outcome. That happens on AC (the request disappears from state) and on React StrictMode's
 * development re-run. The reducer also drops responses whose id is stale.
 */
function useCalculationRequest(request: CalculationRequest | null, requestId: number, dispatch: Dispatch<Action>) {
  useEffect(() => {
    if (!request) return undefined

    const controller = new AbortController()
    let active = true

    void calculate(request, controller.signal).then((outcome) => {
      if (!active) return
      dispatch(
        outcome.ok
          ? { type: 'resolved', requestId, result: outcome.result }
          : { type: 'failed', requestId, message: errorCopy(outcome) },
      )
    })

    return () => {
      active = false
      controller.abort()
    }
  }, [request, requestId, dispatch])
}

/**
 * Fits the main line: steps the font down (48 → 34 → 24px) until the value fits, then lets it
 * scroll sideways. A result shows its start first; typed input shows its end (the latest digit).
 * Re-fits when the value changes and when the line is resized.
 */
function useMainLineFit(text: string, showStart: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState<Fit>({ size: 'lg', overflow: false })
  const [fades, setFades] = useState({ left: false, right: false })

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return undefined

    // A soft fade marks each edge where digits are clipped.
    const updateFades = () => {
      const max = element.scrollWidth - element.clientWidth
      const left = max > 1 && element.scrollLeft > 1
      const right = max > 1 && element.scrollLeft < max - 1
      setFades((current) => (current.left === left && current.right === right ? current : { left, right }))
    }

    const refit = () => {
      const next = chooseFit((size) => {
        element.dataset.size = size
        return { scrollWidth: element.scrollWidth, clientWidth: element.clientWidth }
      })
      element.dataset.size = next.size
      if (next.overflow) element.scrollLeft = showStart ? 0 : element.scrollWidth
      setFit((current) => (current.size === next.size && current.overflow === next.overflow ? current : next))
      updateFades()
    }

    refit()
    element.addEventListener('scroll', updateFades, { passive: true })
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refit)
    observer?.observe(element)
    return () => {
      element.removeEventListener('scroll', updateFades)
      observer?.disconnect()
    }
  }, [text, showStart])

  return { ref, fit, fades }
}

/** The on-screen key (KeyDef id) that a keyboard action corresponds to. */
function keyIdFor(action: Action): string | null {
  switch (action.type) {
    case 'digit': return action.digit
    case 'decimal': return 'dot'
    case 'operator': return action.operator
    case 'equals': return 'eq'
    case 'backspace': return 'back'
    case 'clear': return 'ac'
    case 'toggleSign': return 'neg'
    default: return null
  }
}

const FLASH_MS = 120

/**
 * Physical keyboard support, listening on the whole document because the calculator is the page.
 * Handled keys get preventDefault (so "/" doesn't open Firefox quick find, for example), and the
 * matching on-screen pill flashes its pressed state for 120ms.
 */
function useKeyboard(dispatch: Dispatch<Action>) {
  const [flash, setFlash] = useState<{ id: string; at: number } | null>(null)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const action = actionForKey(event)
      if (!action) return
      event.preventDefault()
      dispatch(action)
      const id = keyIdFor(action)
      if (id) setFlash({ id, at: event.timeStamp })
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [dispatch])

  useEffect(() => {
    if (!flash) return undefined
    const timer = setTimeout(() => setFlash(null), FLASH_MS)
    return () => clearTimeout(timer)
  }, [flash])

  return flash?.id ?? null
}

const COPIED_MS = 1500

/**
 * Copy state for the current result. "Copied" shows for 1.5s, and only while the value that was
 * copied is still the one on screen, so a new result never inherits the confirmation.
 */
function useCopy(value: string | null) {
  const [copiedValue, setCopiedValue] = useState<string | null>(null)

  useEffect(() => {
    if (copiedValue === null) return undefined
    const timer = setTimeout(() => setCopiedValue(null), COPIED_MS)
    return () => clearTimeout(timer)
  }, [copiedValue])

  const copy = async () => {
    if (value !== null && (await copyToClipboard(value))) setCopiedValue(value)
  }

  return { copy, copied: value !== null && copiedValue === value }
}

export function Keypad() {
  const [state, dispatch] = useReducer(calculatorReducer, initialState)
  const selected = selectedOperator(state)
  const pending = isPending(state)
  const error = errorMessage(state)
  const text = displayText(state)
  const { ref: mainLineRef, fit, fades } = useMainLineFit(text, canCopy(state))
  const resultValue = copyValue(state)
  const { copy, copied } = useCopy(resultValue)

  useCalculationRequest(pendingRequest(state), state.requestId, dispatch)
  const flashedKey = useKeyboard(dispatch)

  return (
    <div className="pc-calc" aria-busy={pending || undefined}>
      <div className={`pc-display${error ? ' is-error' : ''}`}>
        <div className="pc-top">
          {resultValue !== null && (
            <button
              type="button"
              className={`pc-copy${copied ? ' is-copied' : ''}`}
              aria-label="Copy result"
              onClick={() => void copy()}
            >
              {copied ? <CheckIcon /> : <CopyIcon />}
            </button>
          )}
          <span className="pc-copied" aria-live="polite">
            {copied ? 'Copied' : ''}
          </span>
          <div className="pc-expr" data-testid="expression">
            {expressionText(state)}
          </div>
        </div>
        <div className="pc-main">
          {error ? (
            <div className="pc-scroll" role="alert">
              <span className="pc-error">
                <WarningIcon />
                <span>{error}</span>
              </span>
            </div>
          ) : (
            <div
              ref={mainLineRef}
              className={`pc-scroll${fades.left ? ' fade-l' : ''}${fades.right ? ' fade-r' : ''}`}
              role="status"
              aria-live="polite"
              aria-atomic="true"
              data-size={fit.size}
              data-overflow={fit.overflow || undefined}
              tabIndex={fit.overflow ? 0 : undefined}
              aria-label={fit.overflow ? 'Result, scrolls sideways' : undefined}
            >
              <span className="pc-value">{text}</span>
            </div>
          )}
        </div>
      </div>

      <div className="pc-keys" role="group" aria-label="Keypad">
        {KEYS.map((key) => {
          const busy = key.role === 'eq' && pending
          return (
            <button
              key={key.id}
              type="button"
              className={`pc-key pc-key--${key.role}${key.wide ? ' pc-key--wide' : ''}${
                flashedKey === key.id ? ' is-pressed' : ''
              }`}
              aria-label={busy ? 'Equals, calculating' : key.ariaLabel}
              aria-pressed={key.operator ? selected === key.operator : undefined}
              aria-busy={busy || undefined}
              aria-disabled={busy || undefined}
              onClick={() => dispatch(key.action)}
            >
              {key.role === 'eq' ? (
                <>
                  <span className="pc-label">{key.label}</span>
                  <span className="pc-spinner" aria-hidden="true" />
                  {/* Shown instead of the spinner under prefers-reduced-motion. */}
                  <span className="pc-dots" aria-hidden="true">
                    …
                  </span>
                </>
              ) : (
                key.label
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
