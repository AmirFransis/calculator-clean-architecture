export type Operator = 'add' | 'subtract' | 'multiply' | 'divide'

export type Action =
  | { type: 'digit'; digit: string }
  | { type: 'decimal' }
  | { type: 'backspace' }
  | { type: 'toggleSign' }
  | { type: 'operator'; operator: Operator }
  | { type: 'equals' }
  | { type: 'clear' }
  | { type: 'resolved'; requestId: number; result: string }
  | { type: 'failed'; requestId: number; message: string }

export interface CalculationRequest {
  left: string
  operation: Operator
  right: string
}

export type State =
  | { phase: 'entering'; entry: string; requestId: number }
  | { phase: 'operator'; left: string; operator: Operator; requestId: number }
  | { phase: 'enteringRight'; left: string; operator: Operator; entry: string; requestId: number }
  | { phase: 'pending'; request: CalculationRequest; then: 'show' | Operator; requestId: number }
  | { phase: 'result'; request: CalculationRequest; result: string; requestId: number }
  | { phase: 'error'; request: CalculationRequest | null; message: string; requestId: number }

export const initialState: State = { phase: 'entering', entry: '0', requestId: 0 }

export function calculatorReducer(state: State, _action: Action): State {
  return state
}

export function displayValue(_state: State): string {
  return ''
}

export function expressionText(_state: State): string {
  return ''
}

export function selectedOperator(_state: State): Operator | null {
  return null
}
