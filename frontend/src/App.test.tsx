import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'

vi.mock('./api', () => ({ calculate: vi.fn() }))

describe('App', () => {
  it('renders the keypad calculator under a "Calculator" heading', () => {
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: 'Calculator' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Keypad' })).toBeInTheDocument()
  })

  it('no longer renders the old form', () => {
    render(<App />)

    expect(screen.queryByLabelText('First number')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Calculate' })).not.toBeInTheDocument()
  })
})
