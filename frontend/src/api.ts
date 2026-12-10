export type Operation = 'add' | 'subtract' | 'multiply' | 'divide'

export interface CalculationRequest {
  left: string
  operation: Operation
  right: string
}

export type CalculationOutcome =
  | { ok: true; result: string }
  | { ok: false; title: string; detail: string | undefined; fieldErrors: Record<string, string[]> }

export async function calculate(_request: CalculationRequest): Promise<CalculationOutcome> {
  throw new Error('Not implemented')
}
