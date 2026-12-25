import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { i18n } from '@/locales'
import HttpUtils from '@/plugins/httputil'
import Data from '@/store/modules/data'
import { createClient } from '@/types/clients'
import { createInbound } from '@/types/inbounds'
import ClientDialog from './Client.vue'
import QrCode from './QrCode.vue'
import ClientEditBulk from './ClientEditBulk.vue'
import ClientAddBulk from './ClientAddBulk.vue'

vi.mock('@/plugins/httputil', () => ({ default: { get: vi.fn(), post: vi.fn() } }))

const content = { template: '<div><slot /></div>' }
const global = {
  plugins: [createVuetify({ components, directives }), i18n],
  stubs: {
    VDialog: content, VCard: content, VCardText: content, VCardActions: content, VAlert: content,
    VBtn: { template: '<button><slot /></button>' },
  },
}
const props = { visible: true, id: 1 }
const edit = () => shallowMount(ClientDialog, { props: { ...props, inboundTags: [], groups: [] }, global })
const qr = () => shallowMount(QrCode, { props, global })
function reply(id: number, name: string) {
  return { success: true, msg: '', obj: { clients: [createClient({ id, name })] } }
}

beforeEach(() => {
  vi.resetAllMocks()
  setActivePinia(createPinia())
  Data().subURI = 'https://example.test/sub/'
})

for (const [label, mount] of [['editor', edit], ['QR', qr]] as const) {
  describe(label, () => {
    it.each([1, 2])('ignores a late response after reopening for id %i', async id => {
      const first = Promise.withResolvers<ReturnType<typeof reply>>()
      vi.mocked(HttpUtils.get).mockReturnValueOnce(first.promise).mockResolvedValueOnce(reply(id, 'current'))
      const wrapper = mount()
      await wrapper.setProps({ visible: false })
      await wrapper.setProps({ visible: true, id })
      await flushPromises()
      first.resolve(reply(1, 'previous'))
      await flushPromises()
      expect(wrapper.vm.record?.name).toBe('current')
      await wrapper.setProps({ visible: false })
      expect(wrapper.vm.record).toBeUndefined()
      wrapper.unmount()
    })

    it('does not present a missing or mismatched record and allows a retry', async () => {
      vi.mocked(HttpUtils.get).mockResolvedValueOnce({ success: true, msg: '', obj: { clients: null } })
        .mockResolvedValueOnce(reply(2, 'other')).mockResolvedValueOnce(reply(1, 'current'))
      const wrapper = mount()
      for (let attempt = 0; attempt < 2; attempt++) {
        await flushPromises()
        expect(wrapper.vm.record).toBeUndefined()
        expect(wrapper.text()).toContain(i18n.global.t('client.loadFailed'))
        await wrapper.get('button').trigger('click')
      }
      await flushPromises()
      expect(wrapper.vm.record?.name).toBe('current')
      wrapper.unmount()
    })
  })
}

it('blocks saving on a load error instead of writing new credentials', async () => {
  vi.mocked(HttpUtils.get).mockResolvedValueOnce({ success: false, msg: '', obj: null })
  const wrapper = edit()
  await flushPromises()
  await wrapper.vm.saveChanges()
  expect(HttpUtils.post).not.toHaveBeenCalled()
  wrapper.unmount()
})

it('does not close a different client on completion of an earlier save', async () => {
  vi.mocked(HttpUtils.get).mockResolvedValueOnce(reply(1, 'first')).mockResolvedValueOnce(reply(2, 'second'))
  const save = Promise.withResolvers<boolean>()
  vi.spyOn(Data(), 'save').mockReturnValueOnce(save.promise)
  const wrapper = edit()
  await flushPromises()
  const pending = wrapper.vm.saveChanges()
  await wrapper.setProps({ visible: false })
  await wrapper.setProps({ visible: true, id: 2 })
  await flushPromises()
  save.resolve(true)
  await pending
  expect(wrapper.emitted('close')).toBeUndefined()
  expect(wrapper.vm.client.name).toBe('second')
  wrapper.unmount()
})

it('preserves counters for stale zero reads but lets the operator request a reset', async () => {
  vi.mocked(HttpUtils.get).mockResolvedValue(reply(1, 'draft'))
  const save = vi.spyOn(Data(), 'save').mockResolvedValue(false)
  const wrapper = edit()
  await flushPromises()
  await wrapper.vm.saveChanges()
  expect(save).toHaveBeenLastCalledWith('clients', 'edit', expect.objectContaining({ preserveTraffic: true }))
  wrapper.vm.resetUsage()
  await wrapper.vm.saveChanges()
  expect(save).toHaveBeenLastCalledWith('clients', 'edit', expect.objectContaining({ up: 0, down: 0, preserveTraffic: false }))
  await wrapper.setProps({ visible: false })
  await wrapper.setProps({ visible: true })
  await flushPromises()
  await wrapper.vm.saveChanges()
  expect(save).toHaveBeenLastCalledWith('clients', 'edit', expect.objectContaining({ preserveTraffic: true }))
  wrapper.unmount()
})

function editWithFields() {
  const field = { inheritAttrs: false, template: '<div />' }
  return shallowMount(ClientDialog, {
    props: { ...props, inboundTags: [], groups: [] },
    global: {
      ...global,
      stubs: {
        ...global.stubs, VContainer: content, VWindow: content, VWindowItem: content, VRow: content,
        VCol: content, VTextField: field, VCombobox: field, VSelect: field,
      },
    },
  })
}

it('distinguishes a disabled snapshot from an explicit switch back to off', async () => {
  const paused = reply(1, 'paused')
  paused.obj.clients[0].enable = false
  vi.mocked(HttpUtils.get).mockResolvedValue(paused)
  const save = vi.spyOn(Data(), 'save').mockResolvedValue(false)
  const wrapper = editWithFields()
  await flushPromises()
  wrapper.vm.client.remark = 'edited'
  const snapshot = expect.objectContaining({ enable: false, enableExplicit: false, preserveTraffic: true })
  await wrapper.vm.saveChanges()
  expect(save).toHaveBeenLastCalledWith('clients', 'edit', snapshot)

  const toggle = wrapper.findComponent(components.VSwitch)
  toggle.vm.$emit('update:modelValue', true)
  toggle.vm.$emit('update:modelValue', false)
  wrapper.vm.resetUsage()
  await wrapper.vm.saveChanges()
  expect(save).toHaveBeenLastCalledWith('clients', 'edit',
    expect.objectContaining({ enable: false, enableExplicit: true, preserveTraffic: false }))

  await wrapper.setProps({ visible: false })
  await wrapper.setProps({ visible: true })
  await flushPromises()
  await wrapper.vm.saveChanges()
  expect(save).toHaveBeenLastCalledWith('clients', 'edit', snapshot)
  wrapper.unmount()
})

it('preserves the reset interval, anchor and expiry when switching schedule modes', async () => {
  const draft = reply(1, 'scheduled')
  const schedule = { delayStart: false, autoReset: true, resetDays: 30, nextReset: 1_900_000_000, expiry: 2_000_000_000 }
  Object.assign(draft.obj.clients[0], schedule)
  vi.mocked(HttpUtils.get).mockResolvedValue(draft)
  const save = vi.spyOn(Data(), 'save').mockResolvedValue(false)
  const wrapper = editWithFields()
  await flushPromises()
  const [, delay, automatic] = wrapper.findAllComponents(components.VSwitch)
  delay.vm.$emit('update:modelValue', true)
  expect(wrapper.vm.client.resetDays).toBe(30)
  automatic.vm.$emit('update:modelValue', false)
  await wrapper.vm.saveChanges()
  expect(save).toHaveBeenLastCalledWith('clients', 'edit', expect.objectContaining({
    delayStart: true, autoReset: false, resetDays: 30, nextReset: 0, expiry: 0,
  }))
  automatic.vm.$emit('update:modelValue', true)
  delay.vm.$emit('update:modelValue', false)
  await wrapper.vm.saveChanges()
  expect(save).toHaveBeenLastCalledWith('clients', 'edit', expect.objectContaining(schedule))
  wrapper.vm.client.resetDays = 0
  await wrapper.vm.saveChanges()
  expect(save).toHaveBeenCalledTimes(2)
  wrapper.vm.client.resetDays = 31
  await wrapper.vm.saveChanges()
  expect(save).toHaveBeenLastCalledWith('clients', 'edit',
    expect.objectContaining({ resetDays: 31, nextReset: schedule.nextReset + 86400 }))
  automatic.vm.$emit('update:modelValue', false)
  await wrapper.vm.saveChanges()
  expect(save).toHaveBeenLastCalledWith('clients', 'edit', expect.objectContaining({ resetDays: 0, nextReset: 0 }))
  wrapper.unmount()
})

it('only enables eligible bulk targets on explicit request and resets intent on reopen', async () => {
  const clients = [createClient({ id: 1, enable: false }), createClient({ id: 2, enable: false, expiry: 1 }),
    createClient({ id: 3, enable: false, volume: 5, up: 5 })]
  const save = vi.spyOn(Data(), 'save').mockResolvedValue(false)
  const wrapper = shallowMount(ClientEditBulk, { global, props: { visible: true, clients, inboundTags: [] } })
  wrapper.vm.selectedClients.model = 'all'
  wrapper.vm.editData.addDays = 1
  await wrapper.vm.saveChanges()
  for (const record of save.mock.calls[0][2] as object[]) expect(record).not.toHaveProperty('enable')
  wrapper.vm.editData.enable = true
  await wrapper.vm.saveChanges()
  const [active, expired, exhausted] = save.mock.calls[1][2] as object[]
  expect(active).toHaveProperty('enable', true)
  expect(expired).not.toHaveProperty('enable')
  expect(exhausted).not.toHaveProperty('enable')
  await wrapper.setProps({ visible: false })
  await wrapper.setProps({ visible: true })
  expect(wrapper.vm.editData.enable).toBe(false)
  expect(clients[0].enable).toBe(false)
  wrapper.unmount()
})

it('preserves reset schedules, traffic and group inheritance on a bulk edit', async () => {
  const schedule = { delayStart: true, autoReset: true, resetDays: 14, nextReset: 1_800_000_000 }
  const client = createClient({ id: 1, nodes: [4, 5], group_nodes: [4], direct_nodes: [5], ...schedule })
  const save = vi.spyOn(Data(), 'save').mockResolvedValue(true)
  const wrapper = shallowMount(ClientEditBulk, { global, props: { visible: true, clients: [client], inboundTags: [] } })
  wrapper.vm.selectedClients.model = 'all'
  wrapper.vm.actionMode = 'add_nodes'
  wrapper.vm.editData.inboundTags = [6]
  await wrapper.vm.saveChanges()
  expect(save).toHaveBeenCalledWith('clients', 'editbulk', [
    expect.objectContaining({ ...schedule, preserveTraffic: true, direct_nodes: [5, 6] }),
  ])
  const [submitted] = save.mock.calls[0][2] as object[]
  expect(submitted).not.toHaveProperty('enable')
  expect(submitted).not.toHaveProperty('group_nodes')
  expect(submitted).not.toHaveProperty('nodes')
  expect(client.direct_nodes).toEqual([5])
  wrapper.unmount()
})

it('encodes the client name as a single path segment for every subscription QR', async () => {
  const name = 'Тест %2F ?x=1+#tag'
  const url = Data().subURI + encodeURIComponent(name)
  vi.mocked(HttpUtils.get).mockResolvedValue(reply(1, name))
  const wrapper = qr()
  await flushPromises()
  expect(wrapper.vm.clientSub).toBe(url)
  const singbox = new URL(wrapper.vm.singbox)
  expect(singbox.searchParams.get('url')).toBe(url + '?format=json')
  expect(decodeURIComponent(singbox.hash.slice(1))).toBe(name)
  expect(wrapper.vm.happ).toBe('happ://add/' + url + '?format=happ')
  expect(wrapper.vm.ghostlane).toBe('ghostlane://add/' + url)
  wrapper.unmount()
})

it.each(['user/other', '.', '..'])('never makes an ambiguous QR for %s', async name => {
  vi.mocked(HttpUtils.get).mockResolvedValue(reply(1, name))
  const wrapper = qr()
  await flushPromises()
  expect(wrapper.vm.clientSub).toBe('')
  wrapper.unmount()
})

it('keeps the active local links in the same order in the editor and QR dialog', async () => {
  const data = reply(1, 'sample')
  const local = (remark: string) => ({ type: 'local' as const, remark, uri: 'vless://' + remark })
  const external = { type: 'external' as const, uri: 'vless://external' }
  const active = [local('beta'), local('alpha')]
  data.obj.clients[0].links = [active[0], local('paused'), active[1], external]
  vi.mocked(HttpUtils.get).mockResolvedValue(data)
  Data().inbounds = [createInbound('direct', { tag: 'paused', enable: false })]
  const editor = edit()
  const codes = qr()
  await flushPromises()
  expect(editor.vm.links).toEqual(active)
  expect(codes.vm.clientLinks).toEqual([...active, external])
  Data().inbounds[0].enable = true
  await flushPromises()
  expect(editor.vm.links).toEqual([active[0], local('paused'), active[1]])
  expect(codes.vm.clientLinks).toEqual([...editor.vm.links, external])
  editor.unmount()
  codes.unmount()
})

it('retains the original draft and stamp when an updated list arrives before a rejected save', async () => {
  const initial = reply(1, 'draft')
  initial.obj.clients[0].editRevision = 'initial'
  vi.mocked(HttpUtils.get).mockResolvedValue(initial)
  const save = vi.spyOn(Data(), 'save').mockResolvedValue(false)
  const wrapper = edit()
  await flushPromises()
  wrapper.vm.client.desc = 'unsaved description'
  Data().clients = [createClient({ id: 1, editRevision: 'newer', enable: false })]
  await wrapper.vm.saveChanges()
  expect(save).toHaveBeenCalledWith('clients', 'edit', expect.objectContaining({ editRevision: 'initial' }))
  expect(wrapper.emitted('close')).toBeUndefined()
  expect(wrapper.vm.client.desc).toBe('unsaved description')
  expect(wrapper.vm.saving).toBe(false)
  wrapper.unmount()
})

it('does not expand a pending bulk delete or replace its revisions on a poll', async () => {
  const original = createClient({ id: 1, editRevision: 'original' })
  const save = vi.spyOn(Data(), 'save').mockResolvedValue(false)
  const wrapper = shallowMount(ClientEditBulk, { global, props: { visible: true, clients: [original], inboundTags: [] } })
  wrapper.vm.selectedClients.model = 'all'
  wrapper.vm.actionMode = 'delete_bulk'
  await wrapper.setProps({ clients: [{ ...original, editRevision: 'newer' }, createClient({ id: 2 })] })
  await wrapper.vm.saveChanges()
  expect(save).toHaveBeenCalledWith('clients', 'delbulk', [expect.objectContaining({ id: 1, editRevision: 'original' })])
  expect(wrapper.emitted('close')).toBeUndefined()
  wrapper.unmount()
})

async function openBulkAdd() {
  const wrapper = shallowMount(ClientAddBulk, { global, props: { visible: false, groups: [], inboundTags: [] } })
  await wrapper.setProps({ visible: true })
  return wrapper
}

it.each([0, -1, 1.5, ''])('rejects invalid reset interval %s for individual and bulk drafts', async days => {
  const save = vi.spyOn(Data(), 'save').mockResolvedValue(true)
  vi.mocked(HttpUtils.get).mockResolvedValue(reply(1, 'trial'))
  const wrapper = edit()
  const bulk = await openBulkAdd()
  await flushPromises()
  Object.assign(wrapper.vm.client, { autoReset: true, resetDays: days })
  Object.assign(bulk.vm.bulkData, { delayStart: true, resetDays: days })
  await wrapper.vm.saveChanges()
  await bulk.vm.saveChanges()
  expect(save).not.toHaveBeenCalled()
  expect(bulk.vm.clients).toHaveLength(0)
  wrapper.unmount()
  bulk.unmount()
})

it('starts bulk schedules at one day and clears the interval for unscheduled clients', async () => {
  const save = vi.spyOn(Data(), 'save').mockResolvedValue(false)
  const bulk = await openBulkAdd()
  bulk.vm.bulkData.delayStart = true
  await bulk.vm.saveChanges()
  expect(save).toHaveBeenLastCalledWith('clients', 'addbulk', [expect.objectContaining({ resetDays: 1 })])
  bulk.vm.bulkData.delayStart = false
  await bulk.vm.saveChanges()
  expect(save).toHaveBeenLastCalledWith('clients', 'addbulk', [expect.objectContaining({ resetDays: 0 })])
  bulk.unmount()
})

it.each([0, -1, 1.5, 101])('refuses invalid bulk count %i before building any records', async count => {
  const save = vi.spyOn(Data(), 'save').mockResolvedValue(true)
  const wrapper = await openBulkAdd()
  wrapper.vm.count = count
  await wrapper.vm.saveChanges()
  expect(save).not.toHaveBeenCalled()
  expect(wrapper.vm.saving).toBe(false)
  expect(wrapper.vm.clients).toHaveLength(0)
  wrapper.unmount()
})

it('allows a retry after duplicate names and ignores a late bulk creation result in a new draft', async () => {
  const response = Promise.withResolvers<boolean>()
  const save = vi.spyOn(Data(), 'save').mockReturnValue(response.promise)
  vi.spyOn(Data(), 'checkBulkClientNames').mockReturnValueOnce(true)
  const wrapper = await openBulkAdd()
  await wrapper.vm.saveChanges()
  expect(save).not.toHaveBeenCalled()
  expect(wrapper.vm.saving).toBe(false)
  wrapper.vm.count = 100
  const submitted = wrapper.vm.saveChanges()
  expect(wrapper.vm.clients).toHaveLength(100)
  await wrapper.vm.saveChanges()
  expect(save).toHaveBeenCalledTimes(1)
  await wrapper.setProps({ visible: false })
  await wrapper.setProps({ visible: true })
  wrapper.vm.count = 2
  response.resolve(true)
  await submitted
  expect(wrapper.emitted('close')).toBeUndefined()
  expect(wrapper.vm.count).toBe(2)
  expect(wrapper.vm.saving).toBe(false)
  wrapper.unmount()
})

it.each(['change_limits', 'delete_bulk'])('protects the next bulk draft from a delayed %s response', async action => {
  const response = Promise.withResolvers<boolean>()
  vi.spyOn(Data(), 'save').mockReturnValueOnce(response.promise)
  const clients = [createClient({ id: 1, editRevision: 'first' })]
  const wrapper = shallowMount(ClientEditBulk, { global, props: { visible: true, clients, inboundTags: [] } })
  wrapper.vm.selectedClients.model = 'all'
  wrapper.vm.actionMode = action
  const submitted = wrapper.vm.saveChanges()
  await wrapper.setProps({ visible: false })
  await wrapper.setProps({ visible: true })
  wrapper.vm.editData.addDays = 30
  response.resolve(true)
  await submitted
  expect(wrapper.emitted('close')).toBeUndefined()
  expect(wrapper.vm.editData.addDays).toBe(30)
  expect(wrapper.vm.saving).toBe(false)
  wrapper.unmount()
})

it('validates the subscription base in the QR dialog without URL.canParse', async () => {
  vi.stubGlobal('URL', new Proxy(URL, {
    get: (target, key) => key === 'canParse' ? undefined : Reflect.get(target, key),
  }))
  vi.mocked(HttpUtils.get).mockResolvedValue(reply(1, 'sample'))
  const wrapper = qr()
  try {
    await flushPromises()
    expect(wrapper.vm.clientSub).toBe('https://example.test/sub/sample')
    Data().subURI = 'http://[2001:db8::1]/'
    expect(wrapper.vm.clientSub).toBe('http://[2001:db8::1]/sample')
    for (const base of ['ftp://example.test/', 'http://[::', '/relative/']) {
      Data().subURI = base
      expect(wrapper.vm.clientSub).toBe('')
    }
  } finally {
    wrapper.unmount()
    vi.unstubAllGlobals()
  }
})
