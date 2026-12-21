import { describe, expect, it } from 'vitest'
import { readImports, updateImport, validDownload } from './subImport'

const source = JSON.stringify({
  happ: { launch: 'happ://add/{url}', android: 'https://downloads.example.test/stable.apk', ios: 'https://store.example.test/app' },
  clash: { launch: 'clashmi://install-config?url={encoded}', disabled: true },
})

describe('subscription import settings', () => {
  it('clears only the selected platform and preserves the other app', () => {
    const next = readImports(updateImport(source, 'happ', { android: '' }))
    expect(next?.happ.android).toBe('')
    expect(next?.happ.ios).toBe(readImports(source)?.happ.ios)
    expect(next?.clash).toEqual(readImports(source)?.clash)
  })
  it('keeps links when toggling an app', () => {
    const next = updateImport(source, 'happ', { disabled: true })
    expect(readImports(next)?.happ.disabled).toBe(true)
    expect(readImports(next)?.happ.android).toBe(readImports(source)?.happ.android)
  })
  it('does not replace malformed settings', () => {
    expect(updateImport('{', 'happ', { disabled: false })).toBe('{')
    expect(readImports('{}')).toBeUndefined()
  })
  it('accepts empty or public HTTPS fields', () => {
    expect(validDownload('')).toBe(true)
    expect(validDownload('https://store.example.test/app')).toBe(true)
    expect(validDownload('http://store.example.test/app')).toBe(false)
    expect(validDownload('https://user:pass@store.example.test/')).toBe(false)
  })
})
