import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import HttpUtils from '@/plugins/httputil'
import ClientIPCount from './ClientIPCount.vue'

vi.mock('@/plugins/httputil', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
})
afterEach(() => vi.useRealTimers())
const global = { plugins: [i18n], stubs: { VTooltip: true, VIcon: true } }

it('shows a complete zero but does not turn missing data into zero', async () => {
  vi.mocked(HttpUtils.get).mockResolvedValue({ success: true, msg: '', obj: {
    scope: 'scope', enabled: true, clients: [{ client_id: 1, available: true, active_count: 0 }],
  } })
  const wrapper = mount(ClientIPCount, { props: { clientId: 1, visible: true }, global })
  await flushPromises()
  expect(wrapper.text()).toMatch(/: 0$/)
  await wrapper.setProps({ clientId: 2 })
  vi.mocked(HttpUtils.get).mockResolvedValue({ success: true, msg: '', obj: {
    scope: 'scope', enabled: true, clients: [{ client_id: 2, available: false, active_count: null }],
  } })
  await wrapper.setProps({ visible: false })
  await wrapper.setProps({ visible: true })
  await flushPromises()
  expect(wrapper.text()).toMatch(/: -$/)
  expect(HttpUtils.post).not.toHaveBeenCalled()
  wrapper.unmount()
})

it('marks a partial zero until all assigned nodes report again', async () => {
  vi.useFakeTimers()
  const response = (partial: boolean, count: number) => ({ success: true, msg: '', obj: {
    scope: 'scope', enabled: true, clients: [{ client_id: 1, available: true, partial, active_count: count, applied: true }],
  } })
  vi.mocked(HttpUtils.get).mockResolvedValueOnce(response(true, 0)).mockResolvedValueOnce(response(false, 1))
  const wrapper = mount(ClientIPCount, { props: { clientId: 1, visible: true }, global })
  await flushPromises()
  expect(wrapper.text()).toMatch(/: 0$/)
  expect(wrapper.get('v-icon-stub').attributes('aria-label')).toBe(i18n.global.t('ipControl.partial'))
  await vi.advanceTimersByTimeAsync(5000)
  expect(wrapper.text()).toMatch(/: 1$/)
  expect(wrapper.find('v-icon-stub').exists()).toBe(false)
  wrapper.unmount()
})

it('expires the displayed value while the next request is stalled', async () => {
  vi.useFakeTimers()
  vi.mocked(HttpUtils.get).mockResolvedValueOnce({ success: true, msg: '', obj: {
    scope: 'scope', enabled: true, clients: [{ client_id: 1, available: true, partial: true, active_count: 2 }],
  } }).mockImplementation(() => new Promise(() => {}))
  const wrapper = mount(ClientIPCount, { props: { clientId: 1, visible: true }, global })
  await flushPromises()
  expect(wrapper.text()).toMatch(/: 2$/)
  expect(wrapper.find('v-icon-stub').exists()).toBe(true)
  await vi.advanceTimersByTimeAsync(15000)
  expect(wrapper.find('v-icon-stub').exists()).toBe(false)
  expect(wrapper.text()).toMatch(/: -$/)
  wrapper.unmount()
})
