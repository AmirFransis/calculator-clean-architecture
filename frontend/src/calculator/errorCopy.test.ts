import { describe, expect, it } from 'vitest'
import type { CalculationOutcome } from '../api'
import { errorCopy } from './errorCopy'

type Failure = Extract<CalculationOutcome, { ok: false }>

const failure = (status: number | undefined, title: string, fieldErrors: Record<string, string[]> = {}): Failure => ({
  ok: false,
  status,
  title,
  detail: undefined,
  fieldErrors,
})

describe('errorCopy', () => {
  it.each(['Division by zero', 'Result out of range'])('uses the 422 title "%s" as is', (title) => {
    expect(errorCopy(failure(422, title))).toBe(title)
  })

  it('shows short copy for a 400 instead of the server message', () => {
    const outcome = failure(400, 'One or more validation errors occurred.', {
      left: ["'left' must be a plain decimal number such as \"-12.5\", between ..."],
    })
    expect(errorCopy(outcome)).toBe('Number out of range')
  })

  it('reports a network failure (no status) as the service being unavailable', () => {
    expect(errorCopy(failure(undefined, 'Could not reach the calculator service.'))).toBe('Service unavailable')
  })

  it.each([500, 502, 503])('reports any other status (%i) generically', (status) => {
    expect(errorCopy(failure(status, `Request failed (HTTP ${status}).`))).toBe('Something went wrong')
  })

  it('never returns text ending in punctuation (content rule: short, sentence case, no punctuation)', () => {
    const outcomes = [
      failure(422, 'Division by zero'),
      failure(400, 'One or more validation errors occurred.'),
      failure(undefined, 'Could not reach the calculator service.'),
      failure(500, 'An error occurred while processing your request.'),
    ]
    for (const outcome of outcomes) {
      expect(errorCopy(outcome)).not.toMatch(/[.!?:;,]$/)
    }
  })

  it('falls back to generic copy if a 422 ever arrives without a usable title', () => {
    expect(errorCopy(failure(422, ''))).toBe('Something went wrong')
  })
})
