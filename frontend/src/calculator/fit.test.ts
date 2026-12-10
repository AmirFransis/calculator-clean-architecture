import { describe, expect, it, vi } from 'vitest'
import { chooseFit, type FitSize } from './fit'

/** A measure function where the content is `widths[size]` wide in a `client`-wide box. */
const measuring = (widths: Record<FitSize, number>, client = 300) =>
  vi.fn((size: FitSize) => ({ scrollWidth: widths[size], clientWidth: client }))

describe('chooseFit', () => {
  it('keeps the largest size (48px) when the value fits', () => {
    expect(chooseFit(measuring({ lg: 200, md: 150, sm: 100 }))).toEqual({ size: 'lg', overflow: false })
  })

  it('steps down to 34px when the value only fits there', () => {
    expect(chooseFit(measuring({ lg: 400, md: 290, sm: 200 }))).toEqual({ size: 'md', overflow: false })
  })

  it('steps down to 24px when the value only fits there', () => {
    expect(chooseFit(measuring({ lg: 500, md: 400, sm: 280 }))).toEqual({ size: 'sm', overflow: false })
  })

  it('stays at 24px and reports overflow when the value fits at no size', () => {
    expect(chooseFit(measuring({ lg: 900, md: 700, sm: 500 }))).toEqual({ size: 'sm', overflow: true })
  })

  it('tolerates a 1px rounding difference', () => {
    expect(chooseFit(measuring({ lg: 301, md: 200, sm: 100 }))).toEqual({ size: 'lg', overflow: false })
  })

  it('measures from the largest size down and stops at the first fit', () => {
    const measure = measuring({ lg: 400, md: 290, sm: 200 })
    chooseFit(measure)
    expect(measure.mock.calls.map((call) => call[0])).toEqual(['lg', 'md'])
  })
})
