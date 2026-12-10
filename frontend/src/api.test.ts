import { beforeEach, describe, expect, it, vi } from 'vitest'
import { calculate } from './api'

const fetchMock = vi.fn<typeof fetch>()

function jsonResponse(status: number, body: unknown, contentType = 'application/json'): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': contentType } })
}

describe('calculate', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  it('POSTs the operands as strings to /api/calculations', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { result: '0.3' }))

    await calculate({ left: '0.1', operation: 'add', right: '0.2' })

    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/calculations')
    expect(init?.method).toBe('POST')
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json')
    expect(JSON.parse(init?.body as string)).toEqual({ left: '0.1', operation: 'add', right: '0.2' })
  })

  it('returns the result string on 200', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { result: '0.3333333333333333333333333333' }))

    const outcome = await calculate({ left: '1', operation: 'divide', right: '3' })

    expect(outcome).toEqual({ ok: true, result: '0.3333333333333333333333333333' })
  })

  it('surfaces ProblemDetails title and detail on 422', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        422,
        { status: 422, title: 'Division by zero', detail: 'Cannot divide by zero.' },
        'application/problem+json',
      ),
    )

    const outcome = await calculate({ left: '1', operation: 'divide', right: '0' })

    expect(outcome).toEqual({
      ok: false,
      status: 422,
      title: 'Division by zero',
      detail: 'Cannot divide by zero.',
      fieldErrors: {},
    })
  })

  it('surfaces validation errors per field on 400', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        400,
        {
          status: 400,
          title: 'One or more validation errors occurred.',
          errors: { left: ["'left' must be a plain decimal number"] },
        },
        'application/problem+json',
      ),
    )

    const outcome = await calculate({ left: 'abc', operation: 'add', right: '1' })

    expect(outcome).toEqual({
      ok: false,
      status: 400,
      title: 'One or more validation errors occurred.',
      detail: undefined,
      fieldErrors: { left: ["'left' must be a plain decimal number"] },
    })
  })

  it('returns a generic error when the error body is not JSON (e.g. proxy 502)', async () => {
    fetchMock.mockResolvedValue(new Response('<html>Bad Gateway</html>', { status: 502 }))

    const outcome = await calculate({ left: '1', operation: 'add', right: '1' })

    expect(outcome).toEqual({
      ok: false,
      status: 502,
      title: 'Request failed (HTTP 502).',
      detail: undefined,
      fieldErrors: {},
    })
  })

  it('returns a network error without a status when fetch rejects', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    const outcome = await calculate({ left: '1', operation: 'add', right: '1' })

    expect(outcome).toEqual({
      ok: false,
      status: undefined,
      title: 'Could not reach the calculator service.',
      detail: undefined,
      fieldErrors: {},
    })
  })

  it('passes an AbortSignal through to fetch', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { result: '2' }))
    const controller = new AbortController()

    await calculate({ left: '1', operation: 'add', right: '1' }, controller.signal)

    expect(fetchMock.mock.calls[0][1]?.signal).toBe(controller.signal)
  })
})
