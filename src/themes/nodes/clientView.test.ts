import { describe, expect, it } from 'vitest'
import { clientViewStorageKey, loadClientView, persistClientView } from './clientView'

describe('NODES client layout preference', () => {
  it.each([null, '', 'invalid', 'tiles'])('keeps tiles as the default for %s', saved => {
    expect(loadClientView({ getItem: () => saved })).toBe('tiles')
  })

  it.each(['tiles', 'rows'] as const)('restores a saved %s layout', view => {
    const saved = new Map<string, string>()
    persistClientView(view, { setItem: (key, value) => saved.set(key, value) })
    expect(saved.get(clientViewStorageKey)).toBe(view)
    expect(loadClientView({ getItem: key => saved.get(key) ?? null })).toBe(view)
  })

  it('remains usable when storage access is denied', () => {
    const denied = () => { throw new Error('Storage unavailable') }
    expect(loadClientView({ getItem: denied })).toBe('tiles')
    expect(() => persistClientView('rows', { setItem: denied })).not.toThrow()
  })
})
