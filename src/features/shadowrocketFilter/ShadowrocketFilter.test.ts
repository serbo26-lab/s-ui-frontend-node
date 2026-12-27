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
  VTabs: { ...field, template: '<div><slot /></div>' }, VTab: container, VPagination: field, VCardTitle: container,
  VDialog: { props: ['modelValue'], template: '<div v-if="modelValue"><slot /></div>' },
  VCard: container, VCardText: container, VCardActions: container,
  VBtn: { template: '<button><slot /></button>' } }
const id = (name: string) => '[data-testid="sr-filter-' + name + '"]'
const wrappers: VueWrapper[] = []
async function open(w: VueWrapper, preview = true) {
  await w.get(id('toggle')).trigger('click')
  if (preview) await w.get(id('start')).trigger('click')
  await flushPromises()
}
async function apply(w: VueWrapper) {
  await w.get(id('apply')).trigger('click')
  await flushPromises()
}
function screen(modelValue = empty) {
  vi.spyOn(HttpUtils, 'get').mockResolvedValue({ success: true, msg: '', obj: { nodes: [], nodeinbounds: [], nodetemplates: [] } })
  const pinia = createPinia()
  setActivePinia(pinia)
  const w = mount(ShadowrocketFilter, {
    props: { modelValue, disabled: false }, global: { plugins: [pinia, i18n], stubs: stub, mocks: { $vuetify: { display: { xs: false } } } },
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
  await open(w)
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
  expect(w.find(id('content')).exists()).toBe(false)
  await open(w)
  expect(w.find(id('content')).exists()).toBe(true)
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
  await flushPromises()
  const updated = JSON.stringify({ version: 1, enabled: false, allow: [item] })
  expect(last()).toBeUndefined()
  expect(post).toHaveBeenLastCalledWith('api/shadowrocketPreview', { id: 17, policy: updated }, expect.anything())
  expect(w.find(id('add-0')).exists()).toBe(false)
  await input('tabs', 'list')
  await apply(w)
  expect(last()).toEqual(updated)
  await w.setProps({ modelValue: updated })
  await open(w, false)
  await w.get(id('remove-0')).trigger('click')
  await apply(w)
  expect(last()).toEqual(empty)
  expect(post.mock.calls.filter(call => Object.hasOwn(call[1]!, 'inspect'))).toHaveLength(1)
})

it('narrows the candidate picker without combining fields or changing the policy', async () => {
  vi.spyOn(HttpUtils, 'post').mockResolvedValue(ok)
  const { w, input, last } = screen()
  await open(w)
  await input('client', 1)
  expect(w.find(id('tls')).exists()).toBe(false)
  await w.get(id('more')).trigger('click')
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
  await apply(w)
  expect(JSON.parse(last()!).allow).toEqual([item])
})

it('allows an active empty list, requires consent to disable and preserves approved rows', async () => {
  const { w, input, last } = screen()
  await input('enable', true)
  expect(last()).toBe(active)
  await w.setProps({ modelValue: active })
  expect(w.find(id('empty')).exists()).toBe(true)
  expect(w.find(id('content')).exists()).toBe(false)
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
  await open(w)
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
  await open(w)
  await input('client', 17)
  expect(w.get(id('route-warning')).attributes('text')).toBe(i18n.global.t('srFilter.target'))
  expect(w.find(id('candidates')).exists()).toBe(false)
})

it('refuses to edit unknown policy versions or silently treat them as disabled', async () => {
  const { w, last } = screen(empty.replace('1', '2'))
  expect(w.getComponent<ComponentPublicInstance>(id('enable')).props()).toMatchObject({ disabled: true })
  expect(w.get(id('toggle')).attributes('disabled')).toBeDefined()
  expect(w.find(id('content')).exists()).toBe(false)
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
  await open(w)
  await input('client', 17)
  expect(w.get(id('personal-awg')).attributes('text')).toBe(i18n.global.t('personalWG.experimentalAWG'))
  expect(w.find(id('issues')).exists()).toBe(false)
  await input('search', '#22')
  expect(w.get(id('candidates')).text()).toContain(i18n.global.t('personalWG.title') + ' #22')
  expect(w.get(id('candidates')).text()).not.toContain('#1')
  await w.get(id('add-0')).trigger('click')
  await apply(w)
  expect(JSON.parse(last()!).allow).toEqual([second])
})

it('keeps edits local until Apply, supports discard and rejects a changed settings baseline', async () => {
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue(ok)
  const { w, last } = screen(JSON.stringify({ version: 1, enabled: true, allow: [item] }))
  await open(w, false)
  expect(w.find(id('client')).exists()).toBe(false)
  await w.get(id('remove-0')).trigger('click')
  await w.get(id('close')).trigger('click')
  await w.get(id('cancel-discard')).trigger('click')
  expect(w.find(id('draft-empty')).exists()).toBe(true)
  await w.get(id('close')).trigger('click')
  await w.get(id('confirm-discard')).trigger('click')
  await open(w, false)
  expect(w.find(id('draft-empty')).exists()).toBe(false)
  await w.get(id('remove-0')).trigger('click')
  await w.setProps({ modelValue: empty })
  expect(w.get(id('apply')).attributes('disabled')).toBeDefined()
  await apply(w)
  expect(last()).toBeUndefined()
  expect(post).not.toHaveBeenCalled()
})

const many = Array.from({ length: 501 }, (_, i) => ({ ...item, endpoint: 'row-' + i + '.invalid:443' }))

it('pages and searches the shared list, removing exactly the selected connection', async () => {
  const { w, input, last } = screen(JSON.stringify({ version: 1, enabled: true, allow: many }))
  await open(w, false)
  expect(w.get(id('allow')).findAll('tbody tr')).toHaveLength(10)
  await input('page', 51)
  expect(w.get(id('allow')).text()).toContain(many[500].endpoint)
  await w.get(id('remove-0')).trigger('click')
  expect(w.get(id('allow')).text()).toContain(many[499].endpoint)
  await input('search', many[124].endpoint)
  expect(w.get(id('allow')).findAll('tbody tr')).toHaveLength(1)
  await apply(w)
  expect(JSON.parse(last()!).allow).toEqual(many.slice(0, 500))
})

it('keeps the preview page after adding a row and distinguishes membership from publication', async () => {
  vi.spyOn(HttpUtils, 'post').mockResolvedValue({
    ...ok, obj: { ...ok.obj, count: many.length, candidates: many.map(rule => ({ rule, allowed: true })) },
  })
  const { w, input, last } = screen()
  await open(w)
  await input('client', 23)
  await input('page', 51)
  expect(w.get(id('candidates')).text()).toContain(i18n.global.t('srFilter.allowed'))
  expect(w.get(id('add-0')).text()).toBe(i18n.global.t('srFilter.add'))
  await w.get(id('add-0')).trigger('click')
  await flushPromises()
  expect(w.get(id('listed-0')).text()).toBe(i18n.global.t('srFilter.added'))
  expect(w.get(id('candidates')).text()).toContain(many[500].endpoint)
  await apply(w)
  expect(JSON.parse(last()!).allow).toEqual([many[500]])
})

it('keeps the table stable but disables approval during a draft check and drops failed results', async () => {
  let finish!: (result: typeof ok) => void
  const pending = new Promise<typeof ok>(resolve => { finish = resolve })
  vi.spyOn(HttpUtils, 'post').mockResolvedValueOnce(ok).mockReturnValueOnce(pending)
  const { w, input } = screen()
  await open(w)
  await input('client', 17)
  await w.get(id('add-1')).trigger('click')
  expect(w.get(id('add-0')).attributes('disabled')).toBeDefined()
  expect(w.get(id('inspect-2')).attributes('disabled')).toBeDefined()
  finish({ ...ok, success: false })
  await flushPromises()
  expect(w.find(id('candidates')).exists()).toBe(false)
  expect(w.find(id('summary')).exists()).toBe(false)
})
