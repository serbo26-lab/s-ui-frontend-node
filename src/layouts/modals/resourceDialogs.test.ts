import { beforeEach, expect, it, vi } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import { i18n } from '@/locales'
import Data from '@/store/modules/data'
import HttpUtils, { type Msg } from '@/plugins/httputil'
import { createInbound } from '@/types/inbounds'
import { createOutbound } from '@/types/outbounds'
import Inbound from './Inbound.vue'
import OutboundBulk from './OutboundBulk.vue'

const global = { plugins: [createVuetify({ components }), i18n] }
beforeEach(() => { setActivePinia(createPinia()) })

it('ignores a previous inbound read and allows a retry after a missing response', async () => {
  const row = createInbound('direct', { id: 1, tag: 'original' })
  const response = Promise.withResolvers<typeof row[]>()
  vi.spyOn(Data(), 'loadInbounds').mockReturnValueOnce(response.promise)
    .mockResolvedValueOnce([]).mockResolvedValueOnce([row])
  const write = vi.spyOn(Data(), 'save').mockResolvedValue(true)
  const form = shallowMount(Inbound, { global, props: { visible: true, id: 1 } })
  const pending = form.vm.loadData(1)
  await form.setProps({ visible: false })
  await form.setProps({ visible: true })
  await form.vm.loadData(1)
  await form.vm.saveChanges()
  expect(write).not.toHaveBeenCalled()
  expect(form.vm.loadFailed).toBe(true)
  expect(form.vm.loading).toBe(false)
  await form.vm.loadData(1)
  expect(form.vm.loadFailed).toBe(false)
  expect(form.vm.inbound.tag).toBe('original')
  form.vm.inbound.tag = 'edited'
  response.resolve([createInbound('direct', { id: 1, tag: 'older' })])
  await pending
  expect(form.vm.inbound.tag).toBe('edited')
  form.unmount()
})

it('waits for outbound saves in order and retries only failed rows', async () => {
  const form = shallowMount(OutboundBulk, { global, props: { visible: true, outboundTags: [] } })
  const pending = Promise.withResolvers<boolean>()
  const write = vi.spyOn(Data(), 'save').mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce(false).mockResolvedValueOnce(true)
  form.vm.outbounds = ['first', 'second'].map(tag => createOutbound('direct', { tag }))
  form.vm.outChecks = [0, 0]
  const request = form.vm.saveChanges()
  await form.vm.saveChanges()
  expect(write).toHaveBeenCalledTimes(1)
  expect(form.vm.loading).toBe(true)
  pending.resolve(true)
  await request
  expect(form.vm.outChecks).toEqual([1, 2])
  await form.vm.saveChanges()
  expect(write).toHaveBeenCalledTimes(3)
  expect(write).toHaveBeenLastCalledWith('outbounds', 'new', expect.objectContaining({ tag: 'second' }))
  expect(form.vm.outChecks).toEqual([1, 1])
  expect(form.vm.loading).toBe(false)
  form.unmount()
})

it('ignores a conversion after reopening and includes the URL test in the new batch', async () => {
  const form = shallowMount(OutboundBulk, { global, props: { visible: true, outboundTags: [] } })
  const pending = Promise.withResolvers<Msg<unknown>>()
  const data = { success: true, msg: '', obj: [createOutbound('direct', { tag: 'new' })] }
  const convert = vi.spyOn(HttpUtils, 'post').mockReturnValueOnce(pending.promise).mockResolvedValueOnce(data)
  const request = form.vm.linkCheck()
  await form.vm.linkCheck()
  expect(convert).toHaveBeenCalledTimes(1)
  await form.setProps({ visible: false })
  await form.setProps({ visible: true })
  form.vm.addUrlTest = true
  await form.vm.linkCheck()
  pending.resolve({ ...data, obj: [createOutbound('direct', { tag: 'old' })] })
  await request
  expect(form.vm.outChecks).toEqual([0, 0])
  expect(form.vm.outbounds[0].tag).toBe('new')
  expect(form.vm.outbounds[1]).toMatchObject({ type: 'urltest', outbounds: ['new'] })
  expect(form.vm.loading).toBe(false)
  form.unmount()
})
