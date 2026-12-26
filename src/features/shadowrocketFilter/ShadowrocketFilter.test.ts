import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { ComponentPublicInstance } from 'vue'
import { i18n } from '@/locales'
import HttpUtils from '@/plugins/httputil'
import Data from '@/store/modules/data'
import ShadowrocketFilter from './ShadowrocketFilter.vue'
import { type Permit } from './policy'

const signature = 'a'.repeat(64)
const source = 'sub.' + 'b'.repeat(64)
const item: Permit = {
  source: 'node.1.2', protocol: 'vless', transport: 'ws', tls: 'none', role: 'direct',
  endpoint: 'a.invalid:443', signature,
}
const empty = JSON.stringify({ version: 1, enabled: false, allow: [] })
const active = JSON.stringify({ version: 1, enabled: true, allow: [] })
const ok = {
  success: true, msg: '', obj: {
    count: 1, excluded: 1, deferred: 1,
    candidates: [
      { rule: item, allowed: true, sni: 'a.invalid' },
      { rule: { ...item, source, tls: 'tls' }, allowed: false, reason: 'filter.denied' },
    ],
    issues: ['node.1:warp_only.unbound', 'warp:filter.unused', 'node.2:filter.hop', 'warp:chain'],
    sources: [{ source, index: 2 }],
  },
}
const field = { props: ['modelValue', 'disabled'], emits: ['update:modelValue'], template: '<div />' }
const container = { template: '<div><slot /></div>' }
const stub = { VAutocomplete: field, VSwitch: field, VSelect: field, VTextField: field, VAlert: true,
  VRow: container, VCol: container, VTable: { template: '<table><slot /></table>' },
  VProgressLinear: true, VDivider: true, VIcon: true, VSpacer: true, VChip: container,
  VExpansionPanels: { name: 'VExpansionPanels', props: ['modelValue'], emits: ['update:modelValue'], template: '<div><slot /></div>' },
  VExpansionPanel: container, VExpansionPanelTitle: container, VExpansionPanelText: container,
  VDialog: { props: ['modelValue'], template: '<div v-if="modelValue"><slot /></div>' },
  VCard: container, VCardText: container, VCardActions: container,
  VBtn: { template: '<button><slot /></button>' } }
const id = (name: string) => '[data-testid="sr-filter-' + name + '"]'
const wrappers: VueWrapper[] = []
async function toggle(w: VueWrapper) {
  const panels = w.getComponent({ name: 'VExpansionPanels' })
  panels.vm.$emit('update:modelValue', panels.props('modelValue') === 'filter' ? undefined : 'filter')
  await flushPromises()
}
function screen(modelValue = empty) {
  vi.spyOn(HttpUtils, 'get').mockResolvedValue({ success: true, msg: '', obj: { nodes: [], nodeinbounds: [], nodetemplates: [] } })
  const pinia = createPinia()
  setActivePinia(pinia)
  const w = mount(ShadowrocketFilter, {
    props: { modelValue, disabled: false }, global: { plugins: [pinia, i18n], stubs: stub },
  })
  wrappers.push(w)
  const input = async (name: string, value: unknown) => {
    w.getComponent<ComponentPublicInstance>(id(name)).vm.$emit('update:modelValue', value)
    await flushPromises()
  }
  const last = () => w.emitted<string[]>('update:modelValue')?.at(-1)?.[0]
  return { w, input, last }
}
afterEach(() => {
  wrappers.splice(0).forEach(w => w.unmount())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('previews unsaved rules and chains without repeating an external inspection', async () => {
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue(ok)
  const { w, input } = screen()
  const routes = { template: '[Rule]\nFINAL,PROXY', chains: '[]', warpOnly: '[]' }
  await w.setProps({ routes })
  await toggle(w)
  await input('client', 17)
  await w.get(id('inspect-2')).trigger('click')
  await flushPromises()
  const next = { ...routes, template: '', chains: '[{"profile_id":1,"node_id":2}]' }
  await w.setProps({ routes: next })
  await flushPromises()
  expect(post).toHaveBeenLastCalledWith('api/shadowrocketPreview', { id: 17, policy: empty, ...next }, expect.anything())
})

it('starts closed, uses the selected client and sends an inspect ID only after an explicit click', async () => {
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue(ok)
  const { w, input, last } = screen()
  expect(w.getComponent({ name: 'VExpansionPanels' }).props('modelValue')).toBeUndefined()
  await toggle(w)
  expect(w.getComponent({ name: 'VExpansionPanels' }).props('modelValue')).toBe('filter')
  expect(post).not.toHaveBeenCalled()
  Data().clients = []
  await input('client', 17)
  expect(post).toHaveBeenLastCalledWith('api/shadowrocketPreview', { id: 17, policy: empty }, expect.anything())
  expect(w.get(id('summary')).text()).toContain(i18n.global.t('srFilter.deferred'))
  expect(w.get(id('issues')).text()).toContain(i18n.global.t('srFilter.unbound'))
  expect(w.get(id('issues')).text()).toContain(i18n.global.t('srFilter.missingHop'))
  expect(w.get(id('issues')).text()).not.toContain(i18n.global.t('sr.chain'))
  expect(w.get(id('candidates')).text()).toContain('SNI · a.invalid')
  await w.get(id('inspect-2')).trigger('click')
  await flushPromises()
  expect(post).toHaveBeenLastCalledWith('api/shadowrocketPreview', { id: 17, policy: empty, inspect: source }, expect.anything())
  await w.get(id('add-0')).trigger('click')
  expect(JSON.parse(last()!)).toEqual({ version: 1, enabled: false, allow: [item] })
  await w.setProps({ modelValue: last() })
  await flushPromises()
  expect(post).toHaveBeenLastCalledWith('api/shadowrocketPreview', { id: 17, policy: last() }, expect.anything())
  expect(w.get(id('add-0')).attributes('disabled')).toBeDefined()
  await w.get(id('remove-0')).trigger('click')
  expect(last()).toEqual(empty)
  expect(post.mock.calls.filter(call => Object.hasOwn(call[1]!, 'inspect'))).toHaveLength(1)
})

it('narrows the candidate picker without combining fields or changing the policy', async () => {
  vi.spyOn(HttpUtils, 'post').mockResolvedValue(ok)
  const { w, input, last } = screen()
  await toggle(w)
  await input('client', 1)
  await input('tls', 'tls')
  expect(w.find(id('add-1')).exists()).toBe(false)
  expect(w.get(id('candidates')).text()).not.toContain(source.slice(4, 12))
  expect(w.get(id('candidates')).text()).toContain(i18n.global.t('srFilter.subscription'))
  await input('source', 'node.1.2')
  expect(w.find(id('candidates')).exists()).toBe(false)
  await input('tls', null)
  await input('search', 'VLESS WS a.invalid')
  expect(w.find(id('candidates')).exists()).toBe(true)
  expect(last()).toBeUndefined()
  await w.get(id('add-0')).trigger('click')
  expect(JSON.parse(last()!).allow).toEqual([item])
})

it('allows an active empty list, requires consent to disable and preserves approved rows', async () => {
  const { w, input, last } = screen()
  await toggle(w)
  await input('enable', true)
  expect(last()).toBe(active)
  await w.setProps({ modelValue: active })
  expect(w.find(id('empty')).exists()).toBe(true)
  await w.setProps({ modelValue: JSON.stringify({ version: 1, enabled: true, allow: [item] }) })
  await input('enable', false)
  expect(w.find(id('cancel-disable')).exists()).toBe(true)
  await w.get(id('cancel-disable')).trigger('click')
  expect(w.emitted('update:modelValue')).toHaveLength(1)
  await input('enable', false)
  await w.get(id('confirm-disable')).trigger('click')
  expect(JSON.parse(last()!)).toEqual({ version: 1, enabled: false, allow: [item] })
  await w.setProps({ disabled: true })
  await input('enable', false)
  expect(w.find(id('confirm-disable')).exists()).toBe(false)
  expect(w.emitted('update:modelValue')).toHaveLength(2)
})

it('ignores a stale client response and clears a previous preview on access or transport failure', async () => {
  let reply!: (result: typeof ok) => void
  const late = new Promise<typeof ok>(resolve => { reply = resolve })
  vi.spyOn(HttpUtils, 'post').mockReturnValueOnce(late).mockResolvedValueOnce({ success: true, msg: '', obj: { problem: 'access' } })
    .mockResolvedValueOnce(ok).mockRejectedValueOnce(new Error('unavailable'))
  const { w, input } = screen()
  await toggle(w)
  await input('client', 1)
  await input('client', 2)
  reply(ok)
  await flushPromises()
  expect(w.find(id('summary')).exists()).toBe(false)
  expect(w.getComponent({ name: 'VAlert' }).attributes('text')).toBe(i18n.global.t('sr.access'))
  await input('client', 3)
  expect(w.find(id('summary')).exists()).toBe(true)
  await w.get(id('refresh')).trigger('click')
  await flushPromises()
  expect(w.find(id('summary')).exists()).toBe(false)
})

it('explains an unsupported rules template or missing route target without any candidates', async () => {
  vi.spyOn(HttpUtils, 'post').mockResolvedValue({
    success: true, msg: '', obj: {
      count: 0, excluded: 1, deferred: 0, candidates: null, sources: null, issues: ['rules:filter.target'],
    },
  })
  const { w, input } = screen(active)
  await toggle(w)
  await input('client', 17)
  expect(w.get(id('route-warning')).attributes('text')).toBe(i18n.global.t('srFilter.target'))
  expect(w.find(id('candidates')).exists()).toBe(false)
})

it('refuses to edit unknown policy versions or silently treat them as disabled', async () => {
  const { w, last } = screen(empty.replace('1', '2'))
  await toggle(w)
  expect(w.find(id('enable')).exists()).toBe(false)
  expect(last()).toBeUndefined()
})

it('distinguishes personal profiles at one endpoint without adding metadata to the approval', async () => {
  const first: Permit = { ...item, protocol: 'wireguard', transport: 'udp', source: 'personal.' + signature }
  const second = { ...first, source: 'personal.' + 'b'.repeat(64), signature: 'c'.repeat(64) }
  vi.spyOn(HttpUtils, 'post').mockResolvedValue({
    success: true, msg: '', obj: {
      count: 0, excluded: 2, deferred: 0, issues: ['personal:experimentalAWG'],
      candidates: [{ rule: first, personalId: 1, allowed: false }, { rule: second, personalId: 22, allowed: false }],
    },
  })
  const { w, input, last } = screen(active)
  await toggle(w)
  await input('client', 17)
  expect(w.get(id('personal-awg')).attributes('text')).toBe(i18n.global.t('personalWG.experimentalAWG'))
  expect(w.find(id('issues')).exists()).toBe(false)
  await input('search', '#22')
  expect(w.get(id('candidates')).text()).toContain(i18n.global.t('personalWG.title') + ' #22')
  expect(w.get(id('candidates')).text()).not.toContain('#1')
  await w.get(id('add-0')).trigger('click')
  expect(JSON.parse(last()!).allow).toEqual([second])
})
