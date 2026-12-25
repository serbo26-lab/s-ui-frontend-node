import { describe, expect, it } from 'vitest'
import { availableApps, importView, shadowrocketLaunch, invalidApps, restoreApp, validLaunch, readImports, updateImport, validDownload } from './subImport'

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

describe('import actions', () => {
  it('only accepts commands for the selected app', () => {
    expect(validLaunch('happ', 'happ://add/{url}')).toBe(true)
    expect(validLaunch('clash', 'clashmi://install-config?name=Work&url={encoded}&overwrite=false')).toBe(true)
    for (const query of ['url={url}', 'url={encoded}&url=x', 'name={encoded}', 'url={encoded}#x', 'url={encoded}&name=%']) {
      expect(validLaunch('clash', 'clashmi://install-config?' + query)).toBe(false)
    }
    expect(validLaunch('happ', 'happ://other/{url}')).toBe(false)
    expect(validLaunch('clash', 'clashmi://other?url={encoded}')).toBe(false)
  })

  it('reports all invalid apps even when collapsed or disabled', () => {
    const changed = updateImport(source, 'clash', { launch: '' })
    const both = updateImport(changed, 'happ', { ios: 'https:invalid' })
    expect(invalidApps(both)).toEqual(['clash', 'happ'])
    const reset = restoreApp(both, source, 'clash')
    expect(invalidApps(reset)).toEqual(['happ'])
    expect(readImports(reset)?.clash.disabled).toBe(true)
    expect(readImports(reset)?.happ.ios).toBe('https:invalid')
  })
})

const extra = {
  launch: shadowrocketLaunch.direct,
  ios: 'https://store.invalid/ios', macos: 'https://store.invalid/mac',
  us: 'https://store.invalid/us', kz: 'https://store.invalid/kz',
}
const defaults = JSON.stringify({ ...JSON.parse(source), shadowrocket: extra })

describe('Shadowrocket in the shared import catalog', () => {
  it('only adds the third app to an old catalog after an explicit edit to that app', () => {
    expect(availableApps(importView(source, ''))).toEqual(['clash', 'happ'])
    expect(availableApps(importView(source, source))).toEqual(['clash', 'happ'])
    expect(availableApps(importView(source, defaults))).toEqual(['clash', 'happ', 'shadowrocket'])
    expect(importView(source, defaults)?.shadowrocket).toEqual(extra)
    expect(invalidApps(source, defaults)).toEqual([])
    expect(readImports(updateImport(source, 'happ', { disabled: true }, defaults))?.shadowrocket).toBeUndefined()
    expect(updateImport(source, 'shadowrocket', { disabled: true })).toBe(source)
    const expanded = updateImport(source, 'shadowrocket', { disabled: true }, defaults)
    expect(readImports(expanded)).toEqual({ ...readImports(source), shadowrocket: { ...extra, disabled: true } })
  })

  it('keeps other applications and the current switch when resetting download links and launch mode', () => {
    const changed = updateImport(defaults, 'shadowrocket', {
      disabled: true, launch: shadowrocketLaunch.june, ios: '', kz: 'https://store.invalid/other',
    })
    const customized = updateImport(changed, 'happ', { macos: 'https://store.invalid/new' })
    const restored = readImports(restoreApp(customized, defaults, 'shadowrocket'))
    expect(restored?.shadowrocket).toEqual({ ...extra, disabled: true })
    expect(restored?.clash).toEqual(readImports(source)?.clash)
    expect(restored?.happ).toEqual(readImports(customized)?.happ)
    expect(restoreApp(changed, source, 'shadowrocket')).toBe(changed)
    expect(readImports(restoreApp(changed, defaults, 'happ'))?.shadowrocket).toEqual(readImports(changed)?.shadowrocket)
    expect(readImports(restoreApp(source, defaults, 'shadowrocket'))?.shadowrocket).toEqual(extra)
  })

  it('allows exactly two Shadowrocket commands without changing Happ or Clash Mi', () => {
    for (const launch of Object.values(shadowrocketLaunch)) {
      expect(validLaunch('shadowrocket', launch)).toBe(true)
      expect(validLaunch('happ', launch)).toBe(false)
      expect(validLaunch('clash', launch)).toBe(false)
      expect(invalidApps(updateImport(defaults, 'shadowrocket', { launch }))).toEqual([])
    }
    for (const launch of ['happ://add/{url}', 'clashmi://install-config?url={encoded}', 'shadowrocket://add/{encoded}',
      'shadowrocket://add/{url}#title', 'shadowrocket://add/sub://{base64}', 'https://store.invalid/{url}']) {
      expect(invalidApps(updateImport(defaults, 'shadowrocket', { launch, disabled: true }))).toEqual(['shadowrocket'])
    }
  })

  it('rejects invalid downloads without interpreting links as commands or markup', () => {
    for (const ios of ['http://x.invalid/app', 'https://x.invalid/{url}', 'https://x.invalid/<b>',
      'https://x.invalid/"a"', 'https://x.invalid/%zz', 'https://u:p@x.invalid/app', 'https://x.invalid:0/']) {
      expect(invalidApps(updateImport(defaults, 'shadowrocket', { ios }))).toEqual(['shadowrocket'])
    }
    expect(validDownload('https://x.invalid/%D1%8F?src=a%20b')).toBe(true)
  })

  it('never repairs malformed JSON or a broken third app by implicitly substituting defaults', () => {
    for (const broken of ['{', '{}', JSON.stringify({ ...JSON.parse(source), shadowrocket: null }),
      JSON.stringify({ ...JSON.parse(source), shadowrocket: { ...extra, disabled: 'false' } })]) {
      expect(importView(broken, defaults)).toBeUndefined()
      expect(updateImport(broken, 'shadowrocket', extra, defaults)).toBe(broken)
      expect(restoreApp(broken, defaults, 'shadowrocket')).toBe(broken)
      expect(invalidApps(broken, defaults)).toContain('shadowrocket')
    }
  })
})
