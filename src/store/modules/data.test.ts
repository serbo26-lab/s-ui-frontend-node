import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import Data, { type LoadedData } from './data'
import HttpUtils from '@/plugins/httputil'
import { useConfigDraft } from '@/composables/useConfigDraft'

// checkTag and checkClientName raise a toast on a clash, which needs a mounted
// Vue app. The tests care about the verdict, not the toast.
vi.mock('notivue', () => ({
  push: { error: vi.fn(), success: vi.fn() },
}))

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('client usage polls', () => {
  afterEach(() => vi.restoreAllMocks())

  function start() {
    const store = Data()
    store.changeStamp = 'stable'
    store.clients = [{
      id: 7, createdAt: 123, editRevision: 'draft', enable: true, name: 'sample',
      inbounds: [], volume: 0, expiry: 0, up: 1, down: 2, desc: 'note', group: '',
    }]
    return store
  }

  function response(up: number, createdAt = 123) {
    const row = { id: 7, createdAt, up, down: up * 2, onlineAt: 999 }
    return { success: true, msg: '', obj: { clientUsage: [row] } }
  }

  it('updates counters in place, including a reset, without invalidating a draft', async () => {
    const store = start()
    const row = store.clients[0]
    const epoch = store.loadEpoch
    const get = vi.spyOn(HttpUtils, 'get').mockResolvedValueOnce(response(15)).mockResolvedValueOnce(response(0))
    await store.loadData(true)
    expect(get).toHaveBeenCalledWith('api/load', { changeStamp: 'stable', clientUsage: 1 })
    expect(store.clients[0]).toBe(row)
    expect(row).toMatchObject({ up: 15, down: 30, onlineAt: 999, editRevision: 'draft', desc: 'note' })
    await store.loadData(true)
    expect(row).toMatchObject({ up: 0, down: 0 })
    expect(store.loadEpoch).toBe(epoch)
    expect(store.changeStamp).toBe('stable')
  })

  it('ignores a reused ID and keeps other pages on the original poll', async () => {
    const store = start()
    const get = vi.spyOn(HttpUtils, 'get').mockResolvedValueOnce(response(9, 124)).mockResolvedValueOnce(response(12))
    await store.loadData(true)
    await store.loadData()
    expect(get).toHaveBeenLastCalledWith('api/load', { changeStamp: 'stable' })
    expect(store.clients[0].up).toBe(1)
  })

  it('discards a late reply after a newer usage poll or a write', async () => {
    const store = start()
    const first = Promise.withResolvers<ReturnType<typeof response>>()
    const third = Promise.withResolvers<ReturnType<typeof response>>()
    vi.spyOn(HttpUtils, 'get').mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce(response(0)).mockReturnValueOnce(third.promise)
    const pending = store.loadData(true)
    await store.loadData(true)
    first.resolve(response(30))
    await pending
    expect(store.clients[0].up).toBe(0)
    const late = store.loadData(true)
    store.setNewData({ clients: [{ ...store.clients[0], up: 4 }] })
    third.resolve(response(50))
    await late
    expect(store.clients[0].up).toBe(4)
  })
})

// api/load only ships a section when something changed since the last poll.
// Every other poll answers with onlines and maintenance alone, so a missing
// section has to mean "unchanged", never "empty".
describe('setNewData with a partial payload', () => {
  const seed = () => {
    const store = Data()
    store.setNewData({
      config: {},
      clients: [{ enable: true, name: 'alice', inbounds: [], volume: 0, expiry: 0, up: 0, down: 0, desc: '', group: '' }],
      inbounds: [{ id: 1, type: 'direct', tag: 'in-1' }],
      outbounds: [{ id: 1, type: 'direct', tag: 'out-1' }],
      services: [{ id: 1, type: 'derp', tag: 'srv-1' }],
      endpoints: [{ id: 1, type: 'wireguard', tag: 'ep-1' }],
      tls: [{ id: 1, name: 'tls-1' }],
      subURI: 'https://example.test/sub/',
      os: 'linux',
    } as unknown as LoadedData)
    return store
  }

  it('leaves every section alone when the poll carries none of them', () => {
    const store = seed()
    store.setNewData({} as LoadedData)
    expect(store.inbounds).toHaveLength(1)
    expect(store.outbounds).toHaveLength(1)
    expect(store.services).toHaveLength(1)
    expect(store.endpoints).toHaveLength(1)
    expect(store.clients).toHaveLength(1)
    expect(store.tlsConfigs).toHaveLength(1)
    expect(store.subURI).toBe('https://example.test/sub/')
    expect(store.os).toBe('linux')
  })

  it('replaces only the section it was sent', () => {
    const store = seed()
    store.setNewData({ inbounds: [] } as unknown as LoadedData)
    expect(store.inbounds).toHaveLength(0)
    expect(store.outbounds).toHaveLength(1)
    expect(store.clients).toHaveLength(1)
  })

  it('accepts an explicitly empty section as a real change', () => {
    const store = seed()
    store.setNewData({ clients: [] } as LoadedData)
    expect(store.clients).toHaveLength(0)
  })

  it('keeps the mark of the last change so the next poll can ask for newer ones', () => {
    const store = Data()
    expect(store.lastLoad).toBe(0)
    store.setNewData({ time: 7 } as LoadedData)
    expect(store.lastLoad).toBe(7)
  })

  it('keeps the old mark when the answer to a save has none', async () => {
    const store = Data()
    store.setNewData({ time: 7 } as LoadedData)
    const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue({ success: true, msg: '', obj: { rules: [] } } as never)
    await store.save('rules', 'del', 1)
    expect(post.mock.calls[0][1]).toMatchObject({ lu: 7 })
    expect(store.lastLoad).toBe(7)
  })
})

// Regression: turning traffic accounting off sends false, and a truthiness test
// discarded it, so the panel kept showing accounting as on until a page reload.
describe('setNewData and enableTraffic', () => {
  it('applies a false the backend actually sent', () => {
    const store = Data()
    store.setNewData({ enableTraffic: true } as LoadedData)
    expect(store.enableTraffic).toBe(true)
    store.setNewData({ enableTraffic: false } as LoadedData)
    expect(store.enableTraffic).toBe(false)
  })

  it('keeps the current value when the key is absent', () => {
    const store = Data()
    store.setNewData({ enableTraffic: true } as LoadedData)
    store.setNewData({} as LoadedData)
    expect(store.enableTraffic).toBe(true)
  })
})

describe('checkTag', () => {
  beforeEach(() => {
    const store = Data()
    store.setNewData({
      inbounds: [{ id: 1, type: 'direct', tag: 'taken' }, { id: 2, type: 'direct', tag: 'other' }],
      outbounds: [{ id: 1, type: 'direct', tag: 'out-taken' }],
    } as unknown as LoadedData)
  })

  it('rejects a tag another object already holds', () => {
    expect(Data().checkTag('inbound', 0, 'taken')).toBe(true)
  })

  it('accepts a tag nobody holds', () => {
    expect(Data().checkTag('inbound', 0, 'free')).toBe(false)
  })

  it('lets an object keep its own tag while being edited', () => {
    expect(Data().checkTag('inbound', 1, 'taken')).toBe(false)
  })

  it('still rejects a sibling\'s tag while being edited', () => {
    expect(Data().checkTag('inbound', 1, 'other')).toBe(true)
  })

  it('keeps the lists separate, so an inbound tag frees the name for an outbound', () => {
    expect(Data().checkTag('outbound', 0, 'taken')).toBe(false)
  })

  it('passes an object kind it does not know', () => {
    expect(Data().checkTag('nonsense', 0, 'taken')).toBe(false)
  })
})

describe('checkClientName', () => {
  beforeEach(() => {
    const store = Data()
    store.setNewData({
      clients: [
        { id: 1, enable: true, name: 'alice', inbounds: [], volume: 0, expiry: 0, up: 0, down: 0, desc: '', group: '' },
        { id: 2, enable: true, name: 'bob', inbounds: [], volume: 0, expiry: 0, up: 0, down: 0, desc: '', group: '' },
      ],
    } as unknown as LoadedData)
  })

  it('rejects a name another client already holds', () => {
    expect(Data().checkClientName(0, 'alice')).toBe(true)
  })

  it('accepts a free name', () => {
    expect(Data().checkClientName(0, 'carol')).toBe(false)
  })

  it('lets a client keep its own name while being edited', () => {
    expect(Data().checkClientName(1, 'alice')).toBe(false)
  })

  it('still rejects another client\'s name while being edited', () => {
    expect(Data().checkClientName(1, 'bob')).toBe(true)
  })
})

describe('checkBulkClientNames', () => {
  beforeEach(() => {
    Data().setNewData({
      clients: [{ id: 1, enable: true, name: 'alice', inbounds: [], volume: 0, expiry: 0, up: 0, down: 0, desc: '', group: '' }],
    } as unknown as LoadedData)
  })

  it('rejects a batch that repeats a name inside itself', () => {
    expect(Data().checkBulkClientNames(['carol', 'carol'])).toBe(true)
  })

  it('rejects a batch that collides with an existing client', () => {
    expect(Data().checkBulkClientNames(['alice'])).toBe(true)
  })

  it('accepts a batch of names nobody holds', () => {
    expect(Data().checkBulkClientNames(['carol', 'dave'])).toBe(false)
  })
})

// A config save names the config its page was loaded with, so the server can
// refuse one from a stale page instead of letting it overwrite newer rules.
describe('save and the config stamp', () => {
  it('keeps the stamp that came with the config', () => {
    const store = Data()
    store.setNewData({ config: {}, configStamp: 'abc' } as unknown as LoadedData)
    expect(store.configStamp).toBe('abc')
    // A poll without the config leaves it alone.
    store.setNewData({} as LoadedData)
    expect(store.configStamp).toBe('abc')
  })

  it('sends the stamp with a config save, and only then', async () => {
    const { default: HttpUtils } = await import('@/plugins/httputil')
    const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue({ success: true, msg: '', obj: {} })
    const store = Data()
    store.configStamp = 'abc'
    await store.save('config', 'set', {})
    expect(post.mock.calls[0][1]).toMatchObject({ object: 'config', configBase: 'abc' })
    await store.save('inbounds', 'new', {})
    expect((post.mock.calls[1][1] as Record<string, unknown>).configBase).toBeUndefined()
    post.mockRestore()
  })

  it('fetches everything on the next poll after a refused config save', async () => {
    const { default: HttpUtils } = await import('@/plugins/httputil')
    const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue({ success: false, msg: 'stale', obj: {} })
    const store = Data()
    store.lastLoad = 123
    expect(await store.save('config', 'set', {})).toBe(false)
    expect(store.lastLoad).toBe(0)
    post.mockRestore()
  })
})

// Route rules, DNS servers and DNS rules are tables of their own now, loaded
// and saved apart from the base config.
describe('routing tables', () => {
  it('takes the rows from a load and keeps them across a poll without them', () => {
    const store = Data()
    store.setNewData({
      rules: [{ id: 1, name: 'ads', rule: { action: 'reject' } }],
      dnsservers: [{ id: 1, type: 'local', tag: 'local' }],
      dnsrules: [{ id: 2, name: '', rule: { action: 'route', server: 'local' } }],
    } as unknown as LoadedData)
    store.setNewData({} as LoadedData)
    expect(store.rules.map(r => r.name)).toEqual(['ads'])
    expect(store.dnsServers.map(s => s.tag)).toEqual(['local'])
    expect(store.dnsRules.map(r => r.id)).toEqual([2])
    store.setNewData({ rules: [] } as unknown as LoadedData)
    expect(store.rules).toHaveLength(0)
    expect(store.dnsServers).toHaveLength(1)
  })

  it('checks a DNS server tag against the other servers', () => {
    const store = Data()
    store.setNewData({
      dnsservers: [{ id: 1, type: 'local', tag: 'local' }, { id: 2, type: 'https', tag: 'public' }],
    } as unknown as LoadedData)
    expect(store.checkTag('dnsserver', 0, 'public')).toBe(true)
    expect(store.checkTag('dnsserver', 2, 'public')).toBe(false)
    expect(store.checkTag('dnsserver', 1, 'public')).toBe(true)
    expect(store.checkTag('dnsserver', 0, 'other')).toBe(false)
  })
})

// Each page edits its own copy so refreshing one resource cannot erase a draft.
describe('a refused save', () => {
  const refuse = async (object: string, keepEdits = false) => {
    const store = Data()
    store.setNewData({ time: 7, configStamp: 'old', config: { log: { level: 'info' } }, rules: [{ id: 1, name: '', rule: {} }] } as unknown as LoadedData)
    const draft = useConfigDraft()
    draft.appConfig.value.log = { level: 'edited' }
    vi.spyOn(HttpUtils, 'post').mockResolvedValue({ success: false, msg: 'no', obj: null } as never)
    const get = vi.spyOn(HttpUtils, 'get').mockResolvedValue({ success: true, msg: '', obj: { rules: [{ id: 2, name: 'new', rule: {} }] } } as never)
    await store.save(object, 'edit', {}, undefined, keepEdits ? 'old' : undefined)
    return { store, get, draft }
  }

  it('of a rule fetches the rules and leaves the config alone', async () => {
    const { store, get, draft } = await refuse('rules')
    expect(get).toHaveBeenCalledWith('api/rules')
    expect(store.rules.map(r => r.id)).toEqual([2])
    expect(draft.appConfig.value.log.level).toBe('edited')
    expect(store.lastLoad).toBeGreaterThan(0)
  })

  it('refreshes both base and row data after a refused route import', async () => {
    const store = Data()
    store.setNewData({ configStamp: 'start', config: { route: { final: 'a' } } } as unknown as LoadedData)
    store.changeStamp = 'old'
    const draft = useConfigDraft()
    draft.appConfig.value.route.final = 'unsaved'
    vi.spyOn(HttpUtils, 'post').mockResolvedValue({ success: false, msg: 'refused', obj: null })
    const get = vi.spyOn(HttpUtils, 'get').mockResolvedValue({ success: true, msg: '', obj: {
      config: { route: { final: 'b' } }, configStamp: 'new', changeStamp: 'fresh',
      rules: [{ id: 2, stamp: 'changed', rule: {}, name: '' }],
    } })
    expect(await store.save('rules', 'import', {}, undefined, 'start')).toBe(false)
    expect(get).toHaveBeenCalledWith('api/load', {})
    expect(store.changeStamp).toBe('fresh')
    expect(store.rules[0].stamp).toBe('changed')
    expect(store.config.route.final).toBe('b')
    expect(draft.stale.value).toBe(true)
    expect(draft.appConfig.value.route.final).toBe('unsaved')
  })

  it('of the config fetches everything, unless the page keeps its edits', async () => {
    expect((await refuse('config')).store.lastLoad).toBe(0)
    setActivePinia(createPinia())
    expect((await refuse('config', true)).store.lastLoad).toBeGreaterThan(0)
  })

  it('of a part of the config fetches the config to try again from', async () => {
    const store = Data()
    store.setNewData({ config: { log: { level: 'info' } }, configStamp: 'old' } as unknown as LoadedData)
    const draft = useConfigDraft()
    draft.appConfig.value.log = { level: 'edited' }
    vi.spyOn(HttpUtils, 'post').mockResolvedValue({ success: false, msg: 'stale', obj: null } as never)
    vi.spyOn(HttpUtils, 'get').mockResolvedValue({ success: true, msg: '', obj: { config: { log: { level: 'warn' } }, configStamp: 'new' } } as never)
    await store.save('config', 'set', {}, undefined, 'old')
    expect(draft.stale.value).toBe(true)
    expect(store.configStamp).toBe('new')
    expect(store.config.log.level).toBe('warn')
    expect(draft.appConfig.value.log.level).toBe('edited')
  })

  it('leaves the stored config as the server sent it', async () => {
    const { store } = await refuse('rules')
    expect(store.config).toEqual({ log: { level: 'info' } })
  })
})
