import { beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import HttpUtils from '@/plugins/httputil'
import { useIPControl } from './state'
import type { IPEvent } from './types'

vi.mock('@/plugins/httputil', () => ({ default: { get: vi.fn() } }))
beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
})
const event = (id: number): IPEvent => ({ id, at: 100, client_id: 7, client_created_at: 10, code: 'limit_exceeded', denied: 2 })
const response = (obj: IPEvent[]) => ({ success: true, obj, msg: '' })

it('retains the exact filter and cursor when loading older journal records', async () => {
  const store = useIPControl()
  const get = vi.mocked(HttpUtils.get)
  const filter = { client_id: 7, client_created_at: 10, confirmed_only: true }
  get.mockResolvedValueOnce(response(Array.from({ length: 100 }, (_, i) => event(200-i))))
  get.mockResolvedValueOnce(response([event(100)]))
  expect(await store.loadEvents(filter)).toBe(true)
  expect(store.eventsHasMore).toBe(true)
  expect(await store.loadEvents(filter, true)).toBe(true)
  expect(get).toHaveBeenLastCalledWith('api/antiabuse/events', { ...filter, limit: 100, before: 101 })
  expect(store.events).toHaveLength(101)
  expect(store.eventsHasMore).toBe(false)
})

it('discard stale results after a changed client filter', async () => {
  const store = useIPControl()
  const get = vi.mocked(HttpUtils.get)
  let finish!: (value: ReturnType<typeof response>) => void
  get.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  get.mockResolvedValueOnce(response([event(22)]))
  const pending = store.loadEvents({ client_id: 7 })
  await store.loadEvents({ client_id: 8 })
  finish(response([event(11)]))
  expect(await pending).toBe(false)
  expect(store.events.map(row => row.id)).toEqual([22])
})
