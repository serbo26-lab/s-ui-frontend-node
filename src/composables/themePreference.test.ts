import { describe, expect, it } from 'vitest'
import { preferredTheme } from './themePreference'

describe('fork theme preference', () => {
  it('starts fresh profiles in NODES', () => {
    for (const saved of [null, '', 'unknown']) {
      expect(preferredTheme({ getItem: () => saved })).toBe('nodes')
    }
  })
  it.each(['light', 'dark', 'system', 'nodes'])('preserves the saved %s theme', saved => {
    expect(preferredTheme({ getItem: () => saved })).toBe(saved)
  })
})
