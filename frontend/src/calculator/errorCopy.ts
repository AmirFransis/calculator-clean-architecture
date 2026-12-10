import type { CalculationOutcome } from '../api'

/**
 * Display copy for a failed calculation, following the design's content rule:
 * short, sentence case, no punctuation. Raw server messages are never shown.
 *
 * | Outcome                  | Copy                                  |
 * |--------------------------|---------------------------------------|
 * | 422                      | the ProblemDetails title (already short: "Division by zero", "Result out of range") |
 * | 400                      | "Number out of range" (typed input is capped, so this is the only realistic cause) |
 * | no response (network)    | "Service unavailable"                 |
 * | anything else            | "Something went wrong"                |
 */
export function errorCopy(outcome: Extract<CalculationOutcome, { ok: false }>): string {
  if (outcome.status === 422 && outcome.title.trim() !== '') return outcome.title
  if (outcome.status === 400) return 'Number out of range'
  if (outcome.status === undefined) return 'Service unavailable'
  return 'Something went wrong'
}
