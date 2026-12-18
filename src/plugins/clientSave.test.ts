import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { push } from 'notivue'
import api from './api'
import { i18n } from '@/locales'
import Data from '@/store/modules/data'
import { clientWrite } from './clientSave'

vi.mock('notivue', () => ({ push: { error: vi.fn(), success: vi.fn() } }))

const first = { id: 1, editRevision: 'one', enable: false }
const second = { id: 2, editRevision: 'two', enable: true }

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
})
afterEach(() => vi.restoreAllMocks())

it.each([
  ['edit', first, { id: 1, enable: false }],
  ['editbulk', [first, second], [{ id: 1, enable: false }, { id: 2, enable: true }]],
  ['del', first, 1],
  ['delbulk', [first, second], [1, 2]],
] as const)('sends the displayed revisions separately for %s', (action, data, expected) => {
  const write = clientWrite(action, data)!
  expect(JSON.parse(write.clientBase)).toEqual(Array.isArray(data) ? { 1: 'one', 2: 'two' } : { 1: 'one' })
  expect(JSON.parse(write.data)).toEqual(expected)
})

it('does not send an unguarded write when a stamp is missing or a target is duplicated', async () => {
  const post = vi.spyOn(api, 'post')
  for (const rows of [[first, { id: 2 }], [first, first], [], [null]]) {
    expect(await Data().save('clients', 'editbulk', rows)).toBe(false)
  }
  expect(post).not.toHaveBeenCalled()
})

it('explains HTTP 412 once, refreshes the list and never retries the stale write', async () => {
  const store = Data()
  store.changeStamp = 'old'
  const post = vi.spyOn(api, 'post').mockRejectedValue({ response: { status: 412, data: { msg: 'client_conflict' } } })
  const get = vi.spyOn(api, 'get').mockResolvedValue({ data: {
    success: true, msg: '', obj: { config: {}, clients: [second], changeStamp: 'after' },
  } })
  expect(await store.save('clients', 'edit', first)).toBe(false)
  expect(post).toHaveBeenCalledTimes(1)
  expect(get).toHaveBeenCalledExactlyOnceWith('api/load', { params: {} })
  expect(store.clients).toEqual([second])
  expect(push.error).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ message: i18n.global.t('client.conflict') }))
  expect(push.success).not.toHaveBeenCalled()
})

it('uses the full server cursor across partial saves and ignores older in-flight reads', async () => {
  const store = Data()
  const full = { data: { success: true, msg: '', obj: { config: {}, changeStamp: 'server', clients: [first] } } }
  const older = Promise.withResolvers<typeof full>()
  const get = vi.spyOn(api, 'get').mockResolvedValueOnce(full).mockReturnValueOnce(older.promise)
    .mockResolvedValueOnce({ data: { success: true, msg: '', obj: { onlines: {} } } })
  vi.spyOn(api, 'post').mockResolvedValue({ data: {
    success: true, msg: '', obj: { clients: [second], changeStamp: 'not-a-full-read' },
  } })
  await store.loadData()
  const pending = store.loadData()
  expect(await store.save('clients', 'edit', first)).toBe(true)
  older.resolve(full)
  await pending
  await store.loadData()
  expect(get).toHaveBeenLastCalledWith('api/load', { params: { changeStamp: 'server' } })
  expect(store.clients).toEqual([second])
})
