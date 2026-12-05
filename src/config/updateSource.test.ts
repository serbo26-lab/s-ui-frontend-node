import { beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import Data from '@/store/modules/data'
import HttpUtils from '@/plugins/httputil'

vi.mock('@/plugins/httputil', () => ({ default: { get: vi.fn() } }))

beforeEach(() => setActivePinia(createPinia()))

it('offers only fork releases and clears stale offers on a failed or foreign check', async () => {
  const store = Data()
  const release = { current: '1.6.9', latest: '1.7.0', hasUpdate: true, method: 'systemd' as const, url: 'https://github.com/serbo26-lab/s-ui-node/releases/tag/v1.7.0' }
  vi.mocked(HttpUtils.get).mockResolvedValueOnce({ success: true, msg: '', obj: release })
  await store.checkUpdate()
  expect(store.update).toEqual(release)
  vi.mocked(HttpUtils.get).mockResolvedValueOnce({ success: true, msg: '', obj: { ...release, url: 'https://github.com/alireza0/s-ui/releases/tag/v1.7.0' } })
  await store.checkUpdate()
  expect(store.update).toBeNull()
  store.update = release
  vi.mocked(HttpUtils.get).mockResolvedValueOnce({ success: false, msg: '', obj: {} })
  await store.checkUpdate()
  expect(store.update).toBeNull()
})
