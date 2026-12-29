import { afterEach, expect, it, vi } from 'vitest'
import { categorySuggestions } from './suggestions'

function suggestions() {
  return categorySuggestions('RunetFreedom', 'geosite', new AbortController().signal)
}

const site = { source: 'RunetFreedom', kind: 'geosite', names: ['sample', 'extra'] }

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
  vi.useRealTimers()
})

it('only requests category names and keeps the cache separate for each source and kind', async () => {
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json(site))
    .mockResolvedValueOnce(Response.json({ ...site, kind: 'geoip', names: ['net'] }))
    .mockResolvedValueOnce(Response.json({ ...site, source: 'Loyalsoldier', names: ['other'] }))
  vi.stubGlobal('fetch', request)
  const signal = new AbortController().signal
  await expect(suggestions()).resolves.toEqual({ tags: ['geosite:sample','geosite:extra'], stale: false })
  expect(request).toHaveBeenCalledWith(expect.stringMatching(/\/happ-geo\/RunetFreedom-geosite\.json$/),
    expect.objectContaining({ credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' }))
  expect((await categorySuggestions('RunetFreedom', 'geoip', signal)).tags).toEqual(['geoip:net'])
  expect((await categorySuggestions('Loyalsoldier', 'geosite', signal)).tags).toEqual(['geosite:other'])
  expect((await suggestions()).tags).toEqual(['geosite:sample', 'geosite:extra'])
  expect(request).toHaveBeenCalledTimes(3)
})

it('keeps recent suggestions when offline and drops obsolete entries', async () => {
  vi.useFakeTimers()
  const now = Date.now()
  const request = vi.fn().mockResolvedValueOnce(Response.json(site)).mockRejectedValue(new Error('offline'))
  vi.stubGlobal('fetch', request)
  const fresh = await suggestions()
  vi.setSystemTime(now + 13 * 3600000)
  await expect(suggestions()).resolves.toEqual({ ...fresh, stale: true })
  vi.setSystemTime(now + 8 * 86400000)
  await expect(suggestions()).resolves.toEqual({ tags: [], stale: false })
})

it.each([
  { ...site, source: 'Loyalsoldier' }, { ...site, kind: 'geoip' },
  { ...site, names: ['bad:tag'] }, { ...site, names: ['a','a'] }, { ...site, names: [] },
])('ignores a mismatched or invalid catalog %j', async value => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(value)))
  await expect(suggestions()).resolves.toEqual({ tags: [], stale: false })
  expect(localStorage).toHaveLength(0)
})

it('keeps suggestions usable when the browser blocks storage', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(site)))
  vi.stubGlobal('localStorage', undefined)
  expect((await suggestions()).tags).toEqual(['geosite:sample', 'geosite:extra'])
})

it('does not cache a response after a source change', async () => {
  const controller = new AbortController()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(site)))
  const result = categorySuggestions('RunetFreedom', 'geosite', controller.signal)
  controller.abort()
  await result
  expect(localStorage).toHaveLength(0)
})
