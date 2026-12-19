import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import { i18n } from '@/locales'
import Data from '@/store/modules/data'
import HttpUtils, { type Msg } from '@/plugins/httputil'
import { createOutbound } from '@/types/outbounds'
import OutboundBulk from './OutboundBulk.vue'

vi.mock('notivue', () => ({ push: { error: vi.fn(), success: vi.fn() } }))

const global = { plugins: [createVuetify({ components }), i18n] }
const ok = (obj: unknown) => ({ success: true, msg: '', obj })
const failed = { success: false, msg: 'not saved', obj: null }
const saved = (revision: string) => ok({ outboundRevision: revision })
const first = 'a'.repeat(64)
const second = 'b'.repeat(64)

beforeEach(() => {
  setActivePinia(createPinia())
  vi.spyOn(Data(), 'loadData').mockResolvedValue(undefined)
})
afterEach(() => { vi.restoreAllMocks() })

async function draft(tags = ['Germany', 'France']) {
  const form = shallowMount(OutboundBulk, { global, props: { visible: true, outboundTags: [] } })
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValueOnce(
    ok(tags.map(tag => createOutbound('socks', { tag, server: 'localhost', server_port: 1 })))
  )
  form.vm.addUrlTest = true
  await form.vm.linkCheck()
  post.mockClear()
  return { form, post }
}

it('does not group an existing name with the newly imported rows', async () => {
  Data().outbounds = [createOutbound('direct', { id: 8, tag: 'Germany' })]
  const { form, post } = await draft()
  post.mockResolvedValue(saved(second))
  await form.vm.saveChanges()
  expect(post).toHaveBeenCalledTimes(1)
  expect(JSON.parse((post.mock.calls[0][1] as { data: string }).data).tag).toBe('France')
  expect(form.vm.outChecks).toEqual([2, 1, 2])
  form.unmount()
})

it('retries only the failed member and groups the committed revisions in subscription order', async () => {
  const { form, post } = await draft()
  post.mockResolvedValueOnce(failed).mockResolvedValueOnce(saved(second))
    .mockResolvedValueOnce(saved(first)).mockResolvedValueOnce(saved('c'.repeat(64)))
  await form.vm.saveChanges()
  expect(post).toHaveBeenCalledTimes(2)
  expect(form.vm.outChecks).toEqual([2, 1, 2])
  await form.vm.saveChanges()
  await form.vm.saveChanges()
  expect(post).toHaveBeenCalledTimes(4)
  expect(post).toHaveBeenLastCalledWith('api/save', expect.objectContaining({
    object: 'outbounds', action: 'import', memberRevisions: JSON.stringify([first, second])
  }))
  expect(form.vm.outChecks).toEqual([1, 1, 1])
  form.unmount()
})

it('stops a closed batch after the current write instead of continuing on a new dialog', async () => {
  const { form, post } = await draft()
  const pending = Promise.withResolvers<Msg<unknown>>()
  post.mockReturnValueOnce(pending.promise).mockResolvedValue(saved(second))
  const request = form.vm.saveChanges()
  await form.vm.saveChanges()
  expect(post).toHaveBeenCalledTimes(1)
  form.vm.closeModal()
  pending.resolve(saved(first))
  await request
  expect(post).toHaveBeenCalledTimes(1)
  expect(form.vm.outChecks).toEqual([])
  expect(form.vm.loading).toBe(false)
  form.unmount()
})

it('requires a receipt even if the unconfirmed tag appears after a refresh', async () => {
  const { form, post } = await draft()
  post.mockRejectedValueOnce(new Error('connection lost')).mockResolvedValueOnce(saved(second))
  await form.vm.saveChanges()
  expect(post).toHaveBeenCalledTimes(2)
  expect(form.vm.outChecks).toEqual([2, 1, 2])
  Data().outbounds = [createOutbound('direct', { id: 8, tag: 'Germany' })]
  await form.vm.saveChanges()
  expect(post).toHaveBeenCalledTimes(2)
  expect(form.vm.outChecks).toEqual([2, 1, 2])
  form.unmount()
})

it('rejects a response without a revision and never falls back to a plain group write', async () => {
  const { form, post } = await draft()
  post.mockResolvedValueOnce(ok({})).mockResolvedValueOnce(saved('invalid'))
  await form.vm.saveChanges()
  expect(post).toHaveBeenCalledTimes(2)
  expect(form.vm.outChecks).toEqual([2, 2, 2])
  form.unmount()
})

it('retries a rejected group without resubmitting its members', async () => {
  const { form, post } = await draft()
  post.mockResolvedValueOnce(saved(first)).mockResolvedValueOnce(saved(second))
    .mockResolvedValueOnce(failed).mockResolvedValueOnce(saved('c'.repeat(64)))
  await form.vm.saveChanges()
  expect(form.vm.outChecks).toEqual([1, 1, 2])
  await form.vm.saveChanges()
  expect(post).toHaveBeenCalledTimes(4)
  expect(post.mock.calls[2]).toEqual(post.mock.calls[3])
  expect(form.vm.outChecks).toEqual([1, 1, 1])
  form.unmount()
})

it('disambiguates repeated subscription names even if a generated suffix was taken', async () => {
  const { form } = await draft(['a', 'a-3', 'a'])
  expect(form.vm.outbounds[3].outbounds).toEqual(['a', 'a-3', 'a-4'])
  form.unmount()
})
