import type { CalculationOutcome } from '../api'

export function errorCopy(_outcome: Extract<CalculationOutcome, { ok: false }>): string {
  return ''
}
