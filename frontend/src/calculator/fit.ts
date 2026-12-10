export type FitSize = 'lg' | 'md' | 'sm'

export interface Fit {
  size: FitSize
  overflow: boolean
}

/** Result sizes from the spec, largest first: 48px, 34px, 24px. */
const SIZES: readonly FitSize[] = ['lg', 'md', 'sm']

/**
 * Picks the largest font size at which the main line fits, measuring with the caller's function
 * (which applies the size and reads the element's widths). If even 24px doesn't fit, the line
 * stays at 24px and overflows, so it scrolls sideways. 1px of slack absorbs subpixel rounding.
 */
export function chooseFit(measure: (size: FitSize) => { scrollWidth: number; clientWidth: number }): Fit {
  for (const size of SIZES) {
    const { scrollWidth, clientWidth } = measure(size)
    const fits = scrollWidth <= clientWidth + 1
    if (fits) return { size, overflow: false }
    if (size === 'sm') return { size, overflow: true }
  }
  return { size: 'sm', overflow: true }
}
