import { useReducer, type ReactNode } from 'react'
import {
  calculatorReducer,
  displayText,
  expressionText,
  initialState,
  selectedOperator,
  type Action,
  type Operator,
} from './calculatorReducer'
import { BackspaceIcon } from './icons'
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

export function Keypad() {
  const [state, dispatch] = useReducer(calculatorReducer, initialState)
  const selected = selectedOperator(state)

  return (
    <div className="pc-calc">
      <div className="pc-display">
        <div className="pc-top">
          <div className="pc-expr" data-testid="expression">
            {expressionText(state)}
          </div>
        </div>
        <div className="pc-main">
          <div className="pc-scroll" role="status" aria-live="polite" aria-atomic="true">
            <span className="pc-value">{displayText(state)}</span>
          </div>
        </div>
      </div>

      <div className="pc-keys" role="group" aria-label="Keypad">
        {KEYS.map((key) => (
          <button
            key={key.id}
            type="button"
            className={`pc-key pc-key--${key.role}${key.wide ? ' pc-key--wide' : ''}`}
            aria-label={key.ariaLabel}
            aria-pressed={key.operator ? selected === key.operator : undefined}
            onClick={() => dispatch(key.action)}
          >
            {key.role === 'eq' ? <span className="pc-label">{key.label}</span> : key.label}
          </button>
        ))}
      </div>
    </div>
  )
}
