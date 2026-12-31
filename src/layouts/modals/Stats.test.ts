import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import { i18n } from '@/locales'
import HttpUtils from '@/plugins/httputil'
import Stats from './Stats.vue'

const global = { plugins: [createVuetify({ components }), i18n] }
const response = (up: number) => ({
  success: true, msg: '',
  obj: { stats: { 0: [up, 8] }, bucketSpan: 60, startTime: 123, numBuckets: 2 },
})
const mountDialog = () => shallowMount(Stats, { global, props: { visible: false, tag: 'first', resource: 'user' } })

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  localStorage.removeItem('statsAutoRefresh')
})

it('keeps totals and chart data for the latest period when reads return out of order', async () => {
  const older = Promise.withResolvers<ReturnType<typeof response>>()
  const read = vi.spyOn(HttpUtils, 'get').mockReturnValueOnce(older.promise).mockResolvedValueOnce(response(5120))
  const form = mountDialog()
  await form.setProps({ visible: true })
  form.vm.limit = 6
  form.vm.selectPreset(6)
  await flushPromises()
  expect(read).toHaveBeenLastCalledWith('api/stats', { tag: 'first', resource: 'user', limit: 6 })
  older.resolve(response(1024))
  await flushPromises()
  expect(form.vm.loaded).toBe(true)
  expect(form.vm.totalUp).toBe(5120)
  expect(form.vm.totalDown).toBe(8)
  expect(form.vm.usage.datasets[0].data).toEqual([5120, null])
  form.unmount()
})

it('discards a pending response when the user enters an invalid interval or closes the chart', async () => {
  const pending = Promise.withResolvers<ReturnType<typeof response>>()
  const next = Promise.withResolvers<ReturnType<typeof response>>()
  vi.spyOn(HttpUtils, 'get').mockReturnValueOnce(pending.promise).mockReturnValueOnce(next.promise)
  const form = mountDialog()
  await form.setProps({ visible: true })
  form.vm.limit = 0
  form.vm.setRangeEnd(-1)
  pending.resolve(response(7))
  await flushPromises()
  expect(form.vm.alert).toBe(true)
  expect(form.vm.loaded).toBe(false)
  form.vm.rangeStart = 5
  form.vm.setRangeEnd(25)
  await form.setProps({ visible: false })
  next.resolve(response(8))
  await flushPromises()
  expect(form.vm.loading).toBe(false)
  expect(form.vm.loaded).toBe(false)
  expect(form.vm.totalUp).toBe(0)
  form.unmount()
})

it('skips auto refresh while loading and stops the polling timer on unmount', async () => {
  vi.useFakeTimers()
  localStorage.setItem('statsAutoRefresh', 'true')
  const pending = Promise.withResolvers<ReturnType<typeof response>>()
  const read = vi.spyOn(HttpUtils, 'get').mockReturnValueOnce(pending.promise).mockResolvedValue(response(2))
  const form = mountDialog()
  await form.setProps({ visible: true })
  await vi.advanceTimersByTimeAsync(10000)
  expect(read).toHaveBeenCalledTimes(1)
  pending.resolve(response(1))
  await vi.advanceTimersByTimeAsync(10000)
  expect(read).toHaveBeenCalledTimes(2)
  form.unmount()
  await vi.advanceTimersByTimeAsync(20000)
  expect(read).toHaveBeenCalledTimes(2)
})

it('requests node traffic only on the combined client chart, including custom periods', async () => {
  const view = mountDialog()
  await view.setProps({ resource: 'client' })
  view.vm.limit = 6
  expect(view.vm.statsQuery()?.params).toEqual({ resource: 'user', tag: 'first', includeNodes: 1, limit: 6 })
  view.vm.limit = 0
  view.vm.rangeStart = 100
  view.vm.rangeEnd = 120
  expect(view.vm.statsQuery()?.params).toEqual({ resource: 'user', tag: 'first', includeNodes: 1, start: 100, end: 120 })
  await view.setProps({ resource: 'node' })
  expect(view.vm.statsQuery()?.params).toEqual({ resource: 'node', tag: 'first', start: 100, end: 120 })
  view.unmount()
})

it('uses the exact custom interval and rounds the chart span to at least one hour', () => {
  const view = mountDialog()
  view.vm.limit = 0
  view.vm.rangeStart = 100
  view.vm.rangeEnd = 120
  expect(view.vm.statsQuery()).toEqual({
    params: { resource: 'user', tag: 'first', start: 100, end: 120 },
    span: 1,
  })
  view.vm.rangeEnd = 100
  expect(view.vm.statsQuery()).toBeUndefined()
  view.unmount()
})
