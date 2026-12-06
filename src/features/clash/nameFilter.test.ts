import { expect, it } from 'vitest'
import { readNameFilter, writeNameFilter } from './nameFilter'

it('round trips literal names without interpreting regex syntax or the group separator', () => {
  for (const text of ['Edge', 'Edge.1 [test]', '(?i)manual', 'NL|US', 'path\\item', 'one`two', '\\x60', '日本']) {
    for (const insensitive of [true, false]) {
      const state = { mode: 'contains' as const, text, insensitive }
      const pattern = writeNameFilter(state)
      expect(pattern).not.toContain('`')
      expect(readNameFilter(pattern)).toEqual(state)
    }
  }
})

it('retains complex existing expressions byte for byte', () => {
  for (const pattern of ['(?i)^(?=.*edge)(?!.*backup).*', 'A|B', '^region-[0-9]+$', 'a`b']) {
    const state = readNameFilter(pattern)
    expect(state.mode).toBe('regex')
    expect(writeNameFilter(state)).toBe(pattern)
  }
})
