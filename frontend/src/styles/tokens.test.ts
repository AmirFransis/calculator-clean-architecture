/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const read = (relative: string) =>
  readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8').replace(/\r\n/g, '\n')

describe('design tokens', () => {
  it('frontend copy matches design/tokens.css (the design source of truth)', () => {
    expect(read('./tokens.css')).toBe(read('../../../design/tokens.css'))
  })
})
