export type Operation = 'add' | 'subtract' | 'multiply' | 'divide'

/** Operands travel as strings so decimal precision is never lost to JavaScript's double. */
export interface CalculationRequest {
  left: string
  operation: Operation
  right: string
}

/** Never throws: every failure (HTTP or network) comes back as `{ ok: false }`. */
export type CalculationOutcome =
  | { ok: true; result: string }
  | { ok: false; title: string; detail: string | undefined; fieldErrors: Record<string, string[]> }

interface ProblemDetails {
  title?: string
  detail?: string
  errors?: Record<string, string[]>
}

export async function calculate(request: CalculationRequest): Promise<CalculationOutcome> {
  let response: Response
  try {
    response = await fetch('/api/calculations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })
  } catch {
    return failure('Could not reach the calculator service.')
  }

  if (response.ok) {
    const body = (await response.json()) as { result: string }
    return { ok: true, result: body.result }
  }

  const problem = await readProblem(response)
  if (!problem?.title) {
    return failure(`Request failed (HTTP ${response.status}).`)
  }

  return failure(problem.title, problem.detail, problem.errors)
}

async function readProblem(response: Response): Promise<ProblemDetails | undefined> {
  try {
    return (await response.json()) as ProblemDetails
  } catch {
    return undefined
  }
}

function failure(
  title: string,
  detail?: string,
  fieldErrors: Record<string, string[]> = {},
): CalculationOutcome {
  return { ok: false, title, detail, fieldErrors }
}
