import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { push } from 'notivue'
import api from './api'
import HttpUtils from './httputil'
import { i18n, languages } from '@/locales'
import Data from '@/store/modules/data'
import Nodes from '@/features/nodes/state/nodes'

vi.mock('notivue', () => ({ push: { warning: vi.fn(), error: vi.fn(), success: vi.fn() } }))

const saved = { success: true, msg: 'saved_refresh_required', obj: { reloadRequired: true } }
const failure = { success: false, msg: 'unavailable', obj: null }
const full = { success: true, msg: '', obj: { config: {}, configStamp: 'new' } }

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
})
afterEach(() => vi.restoreAllMocks())

describe('successful save with a failed follow-up read', () => {
  it.each(languages)('localizes the notification and read action in $value', ({ value }) => {
    for (const key of ['savedRefresh.notice', 'savedRefresh.refresh']) {
      expect(i18n.global.te(key, value)).toBe(true)
      expect(i18n.global.t(key, {}, { locale: value }).trim()).not.toBe('')
    }
  })

  it('sends one POST, bypasses the poll timestamp and displays one localized warning', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: saved })
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: full })
    const store = Data()
    store.lastLoad = 12
    expect(await store.save('clients', 'new', {})).toBe(true)
    expect(post).toHaveBeenCalledTimes(1)
    expect(get).toHaveBeenCalledWith('api/load', { params: {} })
    expect(store.configStamp).toBe('new')
    expect(store.lastLoad).toBeGreaterThan(12)
    expect(push.warning).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      message: i18n.global.t('savedRefresh.notice'),
    }))
    expect(push.success).not.toHaveBeenCalled()
  })

  it('retains the need for a full read after failure, a stale poll and a later partial update', async () => {
    const store = Data()
    store.configStamp = 'kept'
    store.lastLoad = 123
    const older = Promise.withResolvers<typeof full>()
    const get = vi.spyOn(HttpUtils, 'get').mockReturnValueOnce(older.promise)
      .mockResolvedValueOnce(failure).mockResolvedValueOnce(full)
    const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue(saved)
    const pending = store.loadData()
    expect(await store.save('config', 'set', {})).toBe(true)
    older.resolve({ ...full, obj: { config: {}, configStamp: 'stale' } })
    await pending
    store.setNewData({ clients: [] })
    expect(store.configStamp).toBe('kept')
    expect(store.lastLoad).toBe(0)
    await store.loadData()
    expect(get).toHaveBeenLastCalledWith('api/load', {})
    expect(store.configStamp).toBe('new')
    expect(store.refreshPending).toBe(false)
    expect(post).toHaveBeenCalledTimes(1)
  })

  it('does not turn a rejected refresh promise into a failed save', async () => {
    const store = Data()
    vi.spyOn(HttpUtils, 'post').mockResolvedValue(saved)
    vi.spyOn(HttpUtils, 'get').mockRejectedValue(new Error('offline'))
    expect(await store.save('clients', 'edit', { id: 1, editRevision: 'initial' })).toBe(true)
    expect(store.lastLoad).toBe(0)
    expect(store.refreshPending).toBe(true)
  })

  it.each(['nodes', 'nodetemplates', 'groups'] as const)('retains %s after failure and retries only the read', async object => {
    const store = Nodes()
    const previous = { nodes: [], nodetemplates: [{ id: 1, name: 'kept', config: {} }], nodeinbounds: [] }
    store.setBundle(previous)
    const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue(saved)
    const get = vi.spyOn(HttpUtils, 'get').mockResolvedValueOnce(failure)
      .mockResolvedValueOnce(saved)
      .mockResolvedValueOnce({ success: true, msg: '', obj: { ...previous, nodetemplates: [] } })
    const success = object === 'groups'
      ? await store.saveGroups(2, 1, ['example'])
      : await store.save(object, 'edit', { id: 2 })
    expect(success).toBe(true)
    expect(store.writes).toBe(0)
    expect(store.failed).toBe(true)
    expect(store.templates[0]?.name).toBe('kept')
    expect(get).toHaveBeenCalledWith('api/nodes')
    await store.load()
    expect(store.templates[0]?.name).toBe('kept')
    await store.load()
    expect(store.failed).toBe(false)
    expect(store.templates).toEqual([])
    expect(post).toHaveBeenCalledTimes(1)
  })

  it('applies the refreshed node bundle immediately after releasing the write counter', async () => {
    const store = Nodes()
    vi.spyOn(HttpUtils, 'post').mockResolvedValue(saved)
    vi.spyOn(HttpUtils, 'get').mockResolvedValue({
      success: true, msg: '', obj: { nodes: [], nodetemplates: [], nodeinbounds: [] },
    })
    expect(await store.saveGroups(2, 1, [])).toBe(true)
    expect(store.loaded).toBe(true)
    expect(store.failed).toBe(false)
  })
})

describe('deleting a resource with a reused tag', () => {
  const target = { id: 1, tag: 'shared' }
  const replacement = { ...target, id: 2 }
  const removed = { success: true, msg: '', obj: { inbounds: [], clients: [] } }
  const latest = { ...full, obj: { ...full.obj, changeStamp: 'after', inbounds: [replacement] } }

  it('keeps a replacement seen by a poll before the deletion response arrives', async () => {
    const store = Data()
    store.changeStamp = 'old'
    const delayed = Promise.withResolvers<typeof removed>()
    const post = vi.spyOn(HttpUtils, 'post').mockReturnValueOnce(delayed.promise)
    const get = vi.spyOn(HttpUtils, 'get').mockResolvedValueOnce(latest)
      .mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(latest)
    const pending = store.save('inbounds', 'deleteIfCurrent', target)
    await store.loadData()
    expect(store.inbounds).toEqual([replacement])
    delayed.resolve(removed)
    expect(await pending).toBe(true)
    expect(store.inbounds).toEqual([replacement])
    expect(store.refreshPending).toBe(true)
    expect(get).toHaveBeenLastCalledWith('api/load', {})
    await store.loadData()
    expect(get).toHaveBeenLastCalledWith('api/load', {})
    expect(store.changeStamp).toBe('after')
    expect(store.refreshPending).toBe(false)
    expect(post).toHaveBeenCalledTimes(1)
    expect(push.success).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      message: i18n.global.t('actions.del') + ' ' + i18n.global.t('objects.inbound'),
    }))
  })

  it('reconciles overlapping writes once without applying the late partial list', async () => {
    const store = Data()
    const delayed = Promise.withResolvers<typeof removed>()
    const post = vi.spyOn(HttpUtils, 'post').mockReturnValueOnce(delayed.promise)
      .mockResolvedValueOnce({ ...removed, obj: { inbounds: [replacement] } })
    const get = vi.spyOn(HttpUtils, 'get').mockResolvedValueOnce(latest)
    const pending = store.save('inbounds', 'deleteIfCurrent', target)
    expect(await store.save('inbounds', 'new', { tag: target.tag })).toBe(true)
    expect(store.inbounds).toEqual([replacement])
    delayed.resolve(removed)
    expect(await pending).toBe(true)
    expect(get).toHaveBeenCalledExactlyOnceWith('api/load', {})
    expect(store.inbounds).toEqual([replacement])
    expect(post).toHaveBeenCalledTimes(2)
    expect(push.success).toHaveBeenCalledTimes(2)
  })

  it('ignores a delayed older poll after a full read accepted a new cursor', async () => {
    const store = Data()
    const delayed = Promise.withResolvers<typeof latest>()
    vi.spyOn(HttpUtils, 'get').mockReturnValueOnce(delayed.promise).mockResolvedValueOnce(latest)
    const pending = store.loadData()
    await store.loadData()
    delayed.resolve({ ...latest, obj: { ...latest.obj, changeStamp: 'old', inbounds: [target] } })
    await pending
    expect(store.changeStamp).toBe('after')
    expect(store.inbounds).toEqual([replacement])
  })

  it('accepts a partial response after a status-only poll without reloading', async () => {
    const store = Data()
    const delayed = Promise.withResolvers<typeof removed>()
    vi.spyOn(HttpUtils, 'post').mockReturnValueOnce(delayed.promise)
    const get = vi.spyOn(HttpUtils, 'get').mockResolvedValueOnce({ ...full, obj: { onlines: {} } })
    const pending = store.save('inbounds', 'deleteIfCurrent', target)
    await store.loadData()
    delayed.resolve(removed)
    expect(await pending).toBe(true)
    expect(get).toHaveBeenCalledTimes(1)
    expect(store.refreshPending).toBe(false)
  })

  it('explains HTTP 412 once and reloads the replacement without resubmitting', async () => {
    const store = Data()
    store.changeStamp = 'old'
    const post = vi.spyOn(api, 'post').mockRejectedValue({ response: { status: 412, data: { msg: 'resource_conflict' } } })
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: {
      success: true, msg: '', obj: { config: {}, inbounds: [replacement], changeStamp: 'after' },
    } })
    expect(await store.save('inbounds', 'deleteIfCurrent', target)).toBe(false)
    expect(post).toHaveBeenCalledExactlyOnceWith('api/save', expect.objectContaining({
      object: 'inbounds', action: 'deleteIfCurrent', data: JSON.stringify(target, null, 2),
    }), undefined)
    expect(get).toHaveBeenCalledExactlyOnceWith('api/load', { params: {} })
    expect(store.inbounds).toEqual([replacement])
    expect(push.error).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ message: i18n.global.t('error.resourceConflict') }))
    expect(push.success).not.toHaveBeenCalled()
  })

  it('does not retry by tag when an older panel rejects the new action', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: { ...failure, msg: 'unknown action' } })
    expect(await Data().save('services', 'deleteIfCurrent', target)).toBe(false)
    expect(post).toHaveBeenCalledTimes(1)
    expect(push.success).not.toHaveBeenCalled()
  })

  it('retains the translated delete notice when the ID and tag match', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: full })
    expect(await Data().save('outbounds', 'deleteIfCurrent', target)).toBe(true)
    expect(post).toHaveBeenCalledTimes(1)
    expect(push.success).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      message: i18n.global.t('actions.del') + ' ' + i18n.global.t('objects.outbound'),
    }))
  })
})
