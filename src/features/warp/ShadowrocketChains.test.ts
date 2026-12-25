import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { i18n, languages } from '@/locales'
import HttpUtils from '@/plugins/httputil'
import AssignmentSelect from '@/components/AssignmentSelect.vue'
import ShadowrocketChains from './ShadowrocketChains.vue'
import { readChains } from './shadowrocketChains'

vi.mock('./api', async () => {
  const { ref } = await import('vue')
  return {
    useProfiles: () => ({
      profiles: ref([
        { id: 1, tag: 'Main', options: { noise: true, udp: true } },
        { id: 2, tag: 'Other', options: { extensions: true, disable_cookies: true, udp: true } },
        { id: 3, tag: 'No UDP', options: { initial: true, udp: false } },
        { id: 4, tag: 'No AWG', options: { extensions: true, udp: true } },
      ]),
      loading: ref(false), failed: ref(false), load: vi.fn(),
    }),
  }
})
vi.mock('@/features/nodes/state/nodes', () => ({
  default: () => ({
    nodes: Array.from({ length: 14 }, (_, i) => ({
      name: 'Node ' + (i + 1), id: i + 1, assignment_mode: 'node',
      agent_protocol: i === 13 ? 1 : 2, template_target_version: 1, enable: i !== 10,
    })),
    inbounds: [
      ...Array.from({ length: 14 }, (_, i) => ({
        node_id: i + 1, type: 'vless', enable: i !== 11, retired: i === 12,
      })),
      { node_id: 1, type: 'trojan', enable: true },
      { node_id: 2, type: 'vless', enable: true },
    ],
    loaded: true, load: vi.fn(),
  }),
}))

const local = { success: true, msg: '', obj: { inbounds: [
  { id: 1, type: 'vless', tag: 'Local 1' },
  { id: 2, type: 'vless', tag: 'Local 2', enable: true },
  { id: 3, type: 'vless', tag: 'Disabled', enable: false },
  { id: 4, type: 'vmess', tag: 'Wrong type', enable: true },
] } }
const container = { template: '<div><slot /></div>' }

async function open(modelValue = '[]', failure = false, warpOnly?: string) {
  const get = vi.spyOn(HttpUtils, 'get')
  if (failure) get.mockResolvedValueOnce({ success: false, obj: null, msg: 'error' })
  get.mockResolvedValue(local)
  const wrapper = mount(ShadowrocketChains, {
    props: { modelValue, warpOnly },
    global: {
      plugins: [i18n],
      directives: { tooltip: {} },
      stubs: {
        VDivider: true, VRow: container, VCol: container, VAlert: container, VProgressLinear: true,
        VBtn: { template: '<button><slot /></button>' },
        VSelect: { template: '<div><slot name="append" /></div>' }, VIcon: { template: '<button />' },
      },
    },
  })
  await flushPromises()
  const field = (name: string) => wrapper.findAllComponents(AssignmentSelect)
    .find(w => w.attributes('data-testid') === 'sr-chains-' + name)!
  const event = () => wrapper.emitted<string[]>('update:modelValue')?.at(-1)?.[0]
  const conditional = () => wrapper.emitted<string[]>('update:warpOnly')?.at(-1)?.[0]
  return { wrapper, field, event, conditional }
}

afterEach(() => vi.restoreAllMocks())

const endpointTerms = {
  en: ['address', 'port'],
  ru: ['адрес', 'порт'],
  fa: ['نشانی', 'درگاه'],
  vi: ['địa chỉ', 'cổng'],
  zhHans: ['地址', '端口'],
  zhHant: ['位址', '連接埠'],
}

it.each(languages.map(lang => lang.value))('asks to verify the selected endpoint and hop in %s without changing assignments', async locale => {
  const initial = i18n.global.locale.value
  const { wrapper, field, event } = await open('[{"profile_id":1,"inbound_id":2}]')
  try {
    i18n.global.locale.value = locale
    await flushPromises()
    expect(i18n.global.te('warp.srSelection', locale)).toBe(true)
    expect(wrapper.find('[type="warning"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid=sr-chain-short-warning]').text()).toContain(i18n.global.t('warp.srSelectionShort'))
    const selection = i18n.global.t('warp.srSelection')
    await wrapper.get('[data-testid=sr-chain-details]').trigger('click')
    expect(wrapper.get('[type=warning]').text()).toContain(selection)
    expect(wrapper.get('[type=warning]').text()).toContain(i18n.global.t('warp.srWarning'))
    for (const term of ['Shadowrocket', 'HOP', 'EXIT', 'VLESS', 'WARP-AWG', 'WIREGUARD', ...endpointTerms[locale]]) {
      expect(selection).toContain(term)
    }
    expect(field('local-1').props('modelValue')).toEqual([2])
    expect(event()).toBeUndefined()
  } finally {
    wrapper.unmount()
    i18n.global.locale.value = initial
  }
})

it('selects ten managed nodes and two local VLESS inbounds, reserving each target once', async () => {
  const { wrapper, field, event } = await open()
  expect(wrapper.findAllComponents(AssignmentSelect)).toHaveLength(4)
  expect(field('nodes-1').props('items')).toHaveLength(10)
  expect(field('local-1').props('items')).toHaveLength(2)
  await field('nodes-1').get('button').trigger('click')
  await wrapper.setProps({ modelValue: event() })
  expect(wrapper.get('[data-testid=sr-chains-empty-nodes-2]').attributes('aria-label')).toContain(i18n.global.t('warp.srNoTargets'))
  expect(field('local-2').props('disabled')).toBe(false)
  await field('local-1').get('button').trigger('keydown.enter')
  await wrapper.setProps({ modelValue: event() })
  const rows = JSON.parse(event()!)
  expect(rows).toEqual([
    { profile_id: 1, inbound_id: 1 }, { profile_id: 1, inbound_id: 2 },
    ...Array.from({ length: 10 }, (_, n) => ({ profile_id: 1, node_id: n + 1 })),
  ])
  expect(wrapper.find('[data-testid=sr-chains-nodes-2]').exists()).toBe(false)
  expect(wrapper.find('[data-testid=sr-chains-local-2]').exists()).toBe(false)
  field('nodes-1').vm.$emit('update:modelValue', [11])
  expect(wrapper.emitted('update:modelValue')).toHaveLength(2)
  field('nodes-1').vm.$emit('update:modelValue', [1, 1])
  await wrapper.setProps({ modelValue: event() })
  expect(JSON.parse(event()!)).toEqual(rows.slice(0, 3))
  expect(field('nodes-2').props('items')).toHaveLength(9)
  wrapper.unmount()
})

it('reserves nodes across scopes and profiles while keeping local IDs independent', async () => {
  const common = '[{"profile_id":1,"node_id":1},{"profile_id":1,"inbound_id":2}]'
  const { wrapper, field, event, conditional } = await open(common, false, '[]')
  expect(wrapper.findAllComponents(AssignmentSelect)).toHaveLength(6)
  expect(field('warp-only-1').props('label')).toBe(i18n.global.t('warp.srWarpOnly'))
  expect(field('warp-only-1').props('items')).toHaveLength(9)
  field('warp-only-1').vm.$emit('update:modelValue', [1])
  field('warp-only-2').vm.$emit('update:modelValue', [1])
  expect(conditional()).toBeUndefined()
  await field('warp-only-2').get('button').trigger('click')
  expect(JSON.parse(conditional()!)).toEqual(Array.from({ length: 9 }, (_, i) => ({ profile_id: 2, node_id: i + 2 })))
  expect(event()).toBeUndefined()
  await wrapper.setProps({ warpOnly: conditional() })
  expect(field('nodes-1').props('items').map(i => i.value)).toEqual([1])
  expect(wrapper.get('[data-testid=sr-chains-empty-nodes-2]').attributes('aria-label')).toContain(i18n.global.t('warp.srNoTargets'))
  expect(field('local-1').props('modelValue')).toEqual([2])
  field('nodes-1').vm.$emit('update:modelValue', [2])
  expect(event()).toBeUndefined()
  field('warp-only-2').vm.$emit('update:modelValue', [])
  expect(conditional()).toBe('[]')
  await wrapper.setProps({ warpOnly: conditional() })
  field('nodes-1').vm.$emit('update:modelValue', [1, 2])
  expect(JSON.parse(event()!)).toContainEqual({ profile_id: 1, node_id: 2 })
  wrapper.unmount()
})

it('keeps orphaned WARP-only dependencies until the operator explicitly clears them', async () => {
  const stale = [{ profile_id: 1, node_id: 20 }, { profile_id: 30, node_id: 1 }]
  const { wrapper, field, event, conditional } = await open('[]', false, JSON.stringify(stale))
  expect(field('warp-only-30').props('modelValue')).toEqual([1])
  expect(wrapper.get('[data-testid=sr-chains-empty-nodes-30]').attributes('aria-label')).toContain(i18n.global.t('warp.srNoTargets'))
  expect(field('nodes-1').props('items').map(i => i.value)).not.toContain(1)
  await field('warp-only-1').get('button').trigger('keydown.space')
  expect(JSON.parse(conditional()!)).toEqual(expect.arrayContaining(stale))
  expect(event()).toBeUndefined()
  await wrapper.setProps({ warpOnly: conditional() })
  field('warp-only-30').vm.$emit('update:modelValue', [])
  await wrapper.setProps({ warpOnly: conditional() })
  expect(field('nodes-1').props('items').map(i => i.value)).toEqual([1])
  wrapper.unmount()
})

it.each([
  'null', '[{"profile_id":1,"inbound_id":2}]',
  '[{"profile_id":1,"node_id":1}]', '[{"profile_id":2,"node_id":1}]',
  '[{"profile_id":2,"node_id":2,"node_id":3}]',
])('disables both sections when the conditional list is invalid or overlaps common nodes: %s', async warpOnly => {
  const { wrapper, event, conditional } = await open('[{"profile_id":1,"node_id":1}]', false, warpOnly)
  expect(wrapper.findComponent(AssignmentSelect).exists()).toBe(false)
  expect(event()).toBeUndefined()
  expect(conditional()).toBeUndefined()
  wrapper.unmount()
})

it('preserves stale selections until removal, without allowing new ones on a missing profile', async () => {
  const missing = { profile_id: 30, node_id: 1 }
  const orphan = { profile_id: 1, inbound_id: 8 }
  const { wrapper, field, event } = await open(JSON.stringify([missing, orphan]))
  expect(event()).toBeUndefined()
  expect(field('nodes-1').props('items')).toHaveLength(9)
  expect(field('nodes-30').props('items')).toHaveLength(1)
  expect(wrapper.get('[data-testid=sr-chains-empty-local-30]').attributes('aria-label')).toContain(i18n.global.t('warp.srNoTargets'))
  field('nodes-30').vm.$emit('update:modelValue', [2])
  expect(event()).toBeUndefined()
  await field('local-1').get('button').trigger('click')
  expect(JSON.parse(event()!)).toContainEqual(orphan)
  await wrapper.setProps({ modelValue: event() })
  field('nodes-30').vm.$emit('update:modelValue', [])
  await wrapper.setProps({ modelValue: event() })
  expect(field('nodes-1').props('items')).toHaveLength(10)
  field('local-1').vm.$emit('update:modelValue', [])
  expect(event()).toBe('[]')
  wrapper.unmount()
})

it('keeps the original assignments after a failed read and allows a retry', async () => {
  const { wrapper, field, event } = await open('[{"profile_id":1,"inbound_id":2}]', true)
  expect(wrapper.findComponent(AssignmentSelect).exists()).toBe(false)
  await wrapper.get('[data-testid=sr-chain-retry]').trigger('click')
  await flushPromises()
  expect(field('local-1').props('modelValue')).toEqual([2])
  await wrapper.setProps({ disabled: true })
  field('local-1').vm.$emit('update:modelValue', [])
  expect(event()).toBeUndefined()
  wrapper.unmount()
})

it.each([
  '{', 'null', '[null]', '[{"profile_id":0,"inbound_id":7}]',
  '[{"profile_id":1,"inbound_id":1,"node_id":1}]',
  '[{"profile_id":1,"node_id":7},{"profile_id":2,"node_id":7}]',
  '[{"profile_id":1,"node_id":7},{"profile_id":1,"node_id":7}]',
  '[{"profile_id":1,"node_id":7,"extra":false}]',
])('rejects invalid chain drafts without inventing an empty replacement: %s', value => {
  expect(readChains(value)).toBeUndefined()
})

it.each([
  '[{"profile_id":1,"profile_id":2,"node_id":1}]',
  '[{"profile_id":1,"inbound_id":1,"inbound_id":2}]',
  String.raw`[{"profile_id":1,"node_id":1,"node_\u0069d":2}]`,
  '[{"profile_id":1.0,"node_id":1}]',
  '[{"profile_id":1,"node_id":1e1}]',
  '[{"profile_id":1,"node_id":1.0000000000000001}]',
  '[{"profile_id":1,"node_id":9007199254740993}]',
])('does not silently normalize ambiguous or non-integer IDs on the next edit: %s', value => {
  expect(readChains(value)).toBeUndefined()
})

it('allows escaped field names and whitespace around valid integer identifiers', () => {
  const value = String.raw`[ { "node_\u0069d" : 11 ,
     "profile_id":  1 } , { "profile_id": 2 , "inbound_id":11 } ]`
  expect(readChains(value)).toEqual([{ profile_id: 1, node_id: 11 }, { profile_id: 2, inbound_id: 11 }])
})

it('blocks edits of a damaged list instead of saving the last member and dropping its predecessor', async () => {
  const { wrapper, field, event } = await open('[{"profile_id":1,"node_id":1,"node_id":2}]')
  field('local-1')?.vm.$emit('update:modelValue', [2])
  await flushPromises()
  expect(event()).toBeUndefined()
  expect(wrapper.findComponent(AssignmentSelect).exists()).toBe(false)
  wrapper.unmount()
})

it('retains a missing target and a missing profile when changing a separate assignment', async () => {
  const missing = { profile_id: 30, node_id: 1 }
  const orphan = { profile_id: 1, inbound_id: 8 }
  const { wrapper, field, event } = await open(JSON.stringify([missing, orphan]))
  field('nodes-1').vm.$emit('update:modelValue', [2])
  await wrapper.setProps({ modelValue: event() })
  field('local-2').vm.$emit('update:modelValue', [1])
  await wrapper.setProps({ modelValue: event() })
  expect(JSON.parse(event()!)).toEqual([
    orphan, { profile_id: 1, node_id: 2 }, { profile_id: 2, inbound_id: 1 }, missing,
  ])
  expect(field('nodes-2').props('items').map(i => i.value)).not.toContain(1)
  wrapper.unmount()
})
