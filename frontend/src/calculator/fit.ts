export type FitSize = 'lg' | 'md' | 'sm'

export interface Fit {
  size: FitSize
  overflow: boolean
}

export function chooseFit(_measure: (size: FitSize) => { scrollWidth: number; clientWidth: number }): Fit {
  return { size: 'lg', overflow: false }
}
