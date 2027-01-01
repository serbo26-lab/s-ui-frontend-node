import { reactive } from 'vue'
import { afterEach, expect, it, onTestFinished, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { i18n, languages } from '@/locales'
import HttpUtils, { type Msg } from '@/plugins/httputil'
import { useIPControl } from '@/features/antiabuse/state'
import { createClient } from '@/types/clients'
import { packets } from './packetBuilder'
import { applyPreset, detectPreset } from './presets'
import WarpEditor from './WarpEditor.vue'
import WarpPolicy from './WarpPolicy.vue'
import WarpRegistrations from './WarpRegistrations.vue'
import type { Options, Profile, Status } from './types'

vi.mock('@/plugins/httputil', () => ({ default: { get: vi.fn(), post: vi.fn() } }))

const options: Options = {
  server: 'engage.cloudflareclient.com', port: 2408, ipv6: true, udp: true, mtu: 1280,
  remote_dns: true, dns_mode: 'google', custom_dns: [], persistent: false, keepalive: 25,
  noise: false, jc: 6, jmin: 10, jmax: 50, initial: false, custom_initial: true,
  domain: '', timings: false, ranges: { 'rekey-timeout': 'invalid' },
  extensions: false, random_trailers: true, disable_cookies: true,
}
const profiles: Profile[] = [{ id: 1, tag: 'example', options }]
const dialog = { name: 'VDialog', props: ['modelValue', 'width', 'scrollable', 'transition'], template: '<div v-if="modelValue"><slot /></div>' }
const container = { template: '<div><slot /></div>' }
const globalOptions = { plugins: [i18n], directives: { tooltip: {} }, stubs: {
  VDialog: dialog,
  VRadioGroup: { ...container, name: 'VRadioGroup', props: ['modelValue'] }, VRadio: true,
  VCard: container, VCardText: container, VCardActions: container,
  VCardTitle: { template: '<h2><slot /></h2>' }, VDivider: true, VSpacer: true,
  VRow: container, VCol: container, VList: container, VAlert: container,
  VSwitch: { name: 'VSwitch', props: ['label', 'color', 'baseColor'], template: '<button>{{ label }}</button>' },
  VCombobox: true, VSelect: true, VProgressCircular: true,
  VBtn: { template: '<button><slot /></button>' },
  VTextField: { name: 'VTextField', props: ['modelValue', 'label'], template: '<input :value="modelValue" :aria-label="label">' },
  VForm: { methods: { validate: async () => ({ valid: true }) }, template: '<form><slot /></form>' },
  VListItem: { template: '<div><slot /><slot name="subtitle" /><slot name="append" /></div>' },
} }

afterEach(() => {
  vi.useRealTimers()
  vi.resetAllMocks()
  i18n.global.locale.value = 'en'
})

it('identifies existing AWG profiles by their active fields without storing preset names', () => {
  const defaults = { ...options, ranges: { 'rekey-timeout': '6-9' } }
  const o = structuredClone(options)
  expect(detectPreset(o, defaults)).toBe('custom')
  for (const preset of ['default', 'alternative', 'minimal'] as const) {
    applyPreset(o, defaults, preset)
    const saved = structuredClone(o)
    expect(detectPreset(saved, defaults)).toBe(preset)
    expect(saved).toEqual(o)
    expect(saved).not.toHaveProperty('preset')
    expect(detectPreset({ ...saved, custom_initial: true }, defaults)).toBe('custom')
    expect(detectPreset({ ...saved, disable_cookies: false }, defaults)).toBe('custom')
  }
  expect(detectPreset({ ...o, random_trailers: true }, defaults)).toBe('custom')
  expect(detectPreset({ ...o, ranges: {} }, defaults)).toBe('minimal')
})

it('applies AWG presets in the draft and detects edits without changing connection settings', async () => {
  const defaults = {
    ...options, noise: true, initial: true, custom_initial: false, timings: true,
    extensions: true, ranges: { 'rekey-timeout': '6-9' },
  }
  const connection = { server: '192.0.2.1', port: 500, mtu: 1360, persistent: true, keepalive: 15,
    dns_mode: 'custom' as const, custom_dns: ['192.0.2.2'], ipv6: false, udp: false, remote_dns: false }
  const draft = reactive({ id: 0, tag: 'example', options: { ...structuredClone(defaults), ...connection } })
  const global = { ...globalOptions, stubs: { ...globalOptions.stubs,
    VSelect: { name: 'VSelect', props: ['modelValue', 'label'], template: '<div />' },
  } }
  const wrapper = mount(WarpEditor, { props: { draft, servers: [connection.server], defaults }, global })
  const field = wrapper.findAllComponents({ name: 'VSelect' }).find(el => el.props('label') === 'Preset')!
  const select = async (value: string) => {
    field.vm.$emit('update:modelValue', value)
    await flushPromises()
  }
  expect(field.props('modelValue')).toBe('default')
  await select('alternative')
  expect(draft.options).toMatchObject({ timings: true, random_trailers: false, disable_cookies: true })
  draft.options.ranges['rekey-timeout'] = ''
  await flushPromises()
  expect(field.props('modelValue')).toBe('custom')
  await select('minimal')
  expect(draft.options).toMatchObject({ timings: false, random_trailers: false, disable_cookies: true })
  expect(field.props('modelValue')).toBe('minimal')
  await select('default')
  expect(draft.options).toEqual({ ...defaults, ...connection })
  await select('custom')
  expect(draft.options).toEqual({ ...defaults, ...connection })
  draft.options.jc = 16
  await flushPromises()
  expect(field.props('modelValue')).toBe('custom')
  draft.options.jc = 6
  await flushPromises()
  expect(field.props('modelValue')).toBe('default')
  expect(draft.tag).toBe('example')
  expect(HttpUtils.post).not.toHaveBeenCalled()
  wrapper.unmount()
})

it('uses the panel dialog and stages disabled AWG values without exposing their fields', async () => {
  vi.mocked(HttpUtils.post).mockResolvedValue({ success: true, msg: '', obj: null })
  const draft = structuredClone(profiles[0])
  const wrapper = mount(WarpEditor, { props: { draft, servers: [options.server], defaults: options }, global: globalOptions })
  const modal = wrapper.findComponent({ name: 'VDialog' })
  expect(modal.props('width')).toBe('800')
  expect(modal.props('transition')).toBe('dialog-bottom-transition')
  expect(wrapper.get('h2').text()).toContain('AWG')
  const switches = wrapper.findAllComponents({ name: 'VSwitch' })
  expect(switches.map(sw => sw.props('label'))).toContain(i18n.global.t('warp.keepalive'))
  for (const sw of switches) {
    expect(sw.props('color')).toBe('primary')
    expect(sw.props('baseColor')).toContain('on-surface')
  }
  expect(wrapper.findAllComponents({ name: 'VTextField' }).map(field => field.props('label'))).not.toContain(i18n.global.t('warp.domain'))
  expect(HttpUtils.post).not.toHaveBeenCalled()
  const save = wrapper.findAll('button').find(button => button.text() === i18n.global.t('actions.save'))!
  await save.trigger('click')
  await flushPromises()
  expect(HttpUtils.post).toHaveBeenCalledWith('api/warp/save', expect.objectContaining({ options: expect.objectContaining({ initial: false, custom_initial: true, domain: '', timings: false }) }), expect.anything())
  expect(wrapper.emitted('saved')).toHaveLength(1)
  wrapper.unmount()
})

const defaultPackets = {
  i2: '<b 0x0102030405060708>', i3: '<b 0x3e3f404142434445>',
  i4: '<b 0x7b7c7d7e7f808182>', i5: '<b 0xb8b9babbbcbdbebf>',
}

function packetEditor(supportsInitialPackets: boolean, existing?: Options, supportsI1Modes = false, generators: string[] = []) {
  vi.mocked(HttpUtils.post).mockResolvedValue({ success: true, msg: '', obj: null })
  const defaults = {
    ...options, noise: true, initial: true, custom_initial: false, timings: true,
    extensions: true, ranges: { 'rekey-timeout': '6-9' },
    ...(supportsInitialPackets ? { ...defaultPackets, jc: 12, jmin: 24, jmax: 1250, random_trailers: false } : {}),
  }
  const draft = reactive({ ...profiles[0], options: structuredClone(existing ?? defaults) })
  const global = { ...globalOptions, stubs: { ...globalOptions.stubs,
    VSelect: { name: 'VSelect', props: ['modelValue', 'label', 'items'], template: '<div />' },
    VTextarea: { name: 'VTextarea', props: ['modelValue'], template: '<textarea />' },
  } }
  const wrapper = mount(WarpEditor, { props: { draft, servers: [options.server], defaults, supportsInitialPackets, supportsI1Modes, generators }, global })
  onTestFinished(() => wrapper.unmount())
  const preset = wrapper.findAllComponents({ name: 'VSelect' }).find(el => el.props('label') === 'Preset')!
  const select = async (value: string) => {
    preset.vm.$emit('update:modelValue', value)
    await flushPromises()
  }
  const save = async () => {
    await wrapper.findAll('button').find(button => button.text() === i18n.global.t('actions.save'))!.trigger('click')
    await flushPromises()
  }
  return { wrapper, o: draft.options, preset, select, save, defaults }
}

it('keeps I1 independent of the preset and rechecks its size when switching AWG versions', async () => {
  const { wrapper, o, select, save } = packetEditor(true, undefined, true)
  const mode = wrapper.findAllComponents({ name: 'VSelect' }).find(field => field.props('label') === 'I1')!
  expect(mode.props('items')).toHaveLength(7)
  mode.vm.$emit('update:modelValue', 'random')
  await flushPromises()
  const size = wrapper.findAllComponents({ name: 'VTextField' }).find(field => field.props('label') === 'Size in bytes')!
  size.vm.$emit('update:modelValue', 1100)
  await select('alternative')
  expect(mode.props('modelValue')).toBe('random')
  o.timings = o.extensions = false
  await save()
  expect(HttpUtils.post).not.toHaveBeenCalled()
  o.timings = true
  await save()
  expect(vi.mocked(HttpUtils.post).mock.calls[0][1]).toMatchObject({ options: {
    i1_mode: 'random', i1_size: 1100, i2: '', jc: 6,
  } })
})

it('regenerates an existing QUIC packet only on explicit request', async () => {
  const { wrapper, save } = packetEditor(true, { ...options, initial: true, domain: 'lab.example', i1: '<b 0x01>' }, true)
  const renew = wrapper.findAll('button').find(btn => btn.text() === i18n.global.t('warp.i1.renew'))!
  await renew.trigger('click')
  expect(HttpUtils.post).not.toHaveBeenCalled()
  await save()
  expect(vi.mocked(HttpUtils.post).mock.calls[0][1]).toMatchObject({
    regenerate_i1: true, options: { domain: 'lab.example', i1_mode: 'quic' },
  })
})

it('reopens DNS and restores the custom QUIC domain without requesting a new packet', async () => {
  const { wrapper, save } = packetEditor(true, {
    ...options, initial: true, custom_initial: false, domain: 'dns.example', i1_mode: 'dns',
    i1: '<r 2><b 0x0102>', saved_quic_domain: 'quic.example', saved_quic: '<b 0xff>',
  }, true)
  const mode = wrapper.findAllComponents({ name: 'VSelect' }).find(field => field.props('label') === 'I1')!
  const domain = () => wrapper.findAllComponents({ name: 'VTextField' }).find(field => field.props('label') === 'I1 domain')!
  expect(domain().props('modelValue')).toBe('dns.example')
  mode.vm.$emit('update:modelValue', 'quic')
  await flushPromises()
  expect(domain().props('modelValue')).toBe('quic.example')
  expect(wrapper.text()).toContain(i18n.global.t('warp.i1.renew'))
  await save()
  const request = vi.mocked(HttpUtils.post).mock.calls[0][1] as Profile
  expect(request.options).toMatchObject({ i1_mode: 'quic', domain: 'quic.example' })
  expect(request.options).not.toHaveProperty('saved_quic')
  expect(request.options).not.toHaveProperty('saved_quic_domain')
  expect(request).not.toHaveProperty('regenerate_i1')
})

it('preserves the working I1 when a multiline draft is hidden and saves other changes', async () => {
  const { wrapper, o, save } = packetEditor(true, {
    ...options, initial: true, custom_initial: false, i1_mode: 'manual', i1: '<r 8>',
  }, true)
  const input = () => wrapper.findComponent({ name: 'VTextarea' })
  const invalid = '<r 1>\n<r 2>'
  input().vm.$emit('update:modelValue', invalid)
  await save()
  expect(HttpUtils.post).not.toHaveBeenCalled()
  o.initial = false
  await flushPromises()
  o.initial = true
  await flushPromises()
  expect(input().props('modelValue')).toBe(invalid)
  o.initial = false
  o.mtu = 1320
  await flushPromises()
  await save()
  expect(vi.mocked(HttpUtils.post).mock.calls[0][1]).toMatchObject({
    options: { initial: false, i1_mode: 'manual', i1: '<r 8>', mtu: 1320 },
  })
})

it('uses the server default and restores its packets after switching presets', async () => {
  const { wrapper, o, select, preset, defaults, save } = packetEditor(true)
  expect(wrapper.findAll('input[aria-label^="I"]')).toHaveLength(4)
  expect(preset.props('items')).toHaveLength(4)
  expect(preset.props('modelValue')).toBe('default')
  o.i3 = '<r 8>'
  await flushPromises()
  expect(preset.props('modelValue')).toBe('custom')
  for (const other of ['minimal', 'alternative']) {
    await select(other)
    expect(preset.props('modelValue')).toBe(other)
    expect(o).toMatchObject({ jc: 6, jmin: 10, jmax: 50, timings: other !== 'minimal', random_trailers: false })
    expect([o.i2, o.i3, o.i4, o.i5]).toEqual([undefined, undefined, undefined, undefined])
    await select('default')
    expect(o).toEqual(defaults)
    expect(preset.props('modelValue')).toBe('default')
  }
  o.custom_initial = true
  o.domain = 'other.example.test'
  await flushPromises()
  expect(o).toMatchObject(defaultPackets)
  expect(wrapper.find('input[aria-label="I2"]').exists()).toBe(true)
  o.initial = false
  await flushPromises()
  expect(wrapper.find('input[aria-label="I2"]').exists()).toBe(false)
  await save()
  expect(vi.mocked(HttpUtils.post).mock.calls[0][1]).toMatchObject({ options: { initial: false, ...defaultPackets } })
})

function packetControls(wrapper: ReturnType<typeof packetEditor>['wrapper']) {
  const mode = () => wrapper.findAllComponents({ name: 'VSelect' }).find(el => el.props('label') === i18n.global.t('warp.builder.packets'))!
  const pick = async (value: string) => {
    mode().vm.$emit('update:modelValue', value)
    await flushPromises()
  }
  const click = async (label: string) => {
    await wrapper.findAll('button').find(button => button.text() === label)!.trigger('click')
    await flushPromises()
  }
  return { mode, pick, click }
}

function i1Controls(existing?: Options, generators = ['dns_edns0', 'stun_priority', 'stun_fingerprint', 'sip_options']) {
  const editor = packetEditor(true, existing, true, generators)
  const field = (label: string) => editor.wrapper.findAllComponents({ name: 'VSelect' }).find(el => el.props('label') === label)!
  const choose = async (label: string, value: string | boolean) => {
    field(label).vm.$emit('update:modelValue', value)
    await flushPromises()
  }
  const i1 = (mode: string) => choose('I1', mode)
  const attribute = (name: string) => choose(i18n.global.t('warp.builder.attribute'), name)
  const values = () => packets(editor.o)
  return { ...editor, field, choose, i1, attribute, values }
}

const blank = { i2: '', i3: '', i4: '', i5: '' }

it('prefills the packets for each I1 choice and keeps both standard QUIC combinations available', async () => {
  const { wrapper, field, i1, attribute, values, o, save } = i1Controls()
  expect(values()).toEqual(defaultPackets)
  await i1('stun')
  expect(field(i18n.global.t('warp.builder.attribute')).props('modelValue')).toBe('none')
  expect(values()).toEqual(defaultPackets)
  await attribute('priority')
  expect(values()).toEqual(blank)
  await i1('dns')
  expect(field(i18n.global.t('warp.builder.format')).props('modelValue')).toBe(true)
  expect(values()).toEqual(defaultPackets)
  await i1('stun')
  expect(values()).toEqual(blank)
  await attribute('none')
  expect(values()).toEqual(defaultPackets)
  await attribute('fingerprint')
  expect(values()).toEqual(blank)
  await i1('sip')
  expect(values()).toEqual(defaultPackets)
  await i1('standard')
  expect(values()).toEqual(blank)
  await packetControls(wrapper).pick('standard')
  expect(values()).toEqual(defaultPackets)
  expect(o).toMatchObject({ jc: 12, jmin: 24, jmax: 1250, disable_cookies: true, random_trailers: false })
  await save()
  expect(vi.mocked(HttpUtils.post).mock.calls[0][1]).toMatchObject({ options: { i1_mode: 'standard', ...defaultPackets } })
})

it('preserves saved DNS, custom packets and edits across I1 changes', async () => {
  const { wrapper, field, choose, i1, attribute, values, save } = i1Controls({
    ...options, initial: true, i1_mode: 'dns', i1_query: 'AAAA', domain: 'dns.example', i2: '<r 7>',
  })
  const format = i18n.global.t('warp.builder.format')
  expect(field(format).props('modelValue')).toBe(false)
  await choose(format, true)
  expect(values()).toEqual({ ...blank, i2: '<r 7>' })
  const i2 = wrapper.findAllComponents({ name: 'VTextField' }).find(el => el.props('label') === 'I2')!
  i2.vm.$emit('update:modelValue', '<r 9>')
  await i1('stun')
  await attribute('priority')
  await i1('dns')
  await save()
  expect(vi.mocked(HttpUtils.post).mock.calls[0][1]).toMatchObject({ options: {
    ...blank, i2: '<r 9>', i1_generator: { kind: 'dns_edns0', domain: 'dns.example', query: 'AAAA', udp_size: 1232 },
  } })
})

it('leaves saved packet exceptions intact on open and keeps pending previews when changing I1', async () => {
  const { wrapper, i1, values, save } = i1Controls({
    ...options, initial: true, custom_initial: false, i1_mode: 'manual', ...defaultPackets,
    i1_generator: { kind: 'stun_priority', priority: 17 },
  })
  const { pick, click } = packetControls(wrapper)
  expect(values()).toEqual(defaultPackets)
  await pick('random')
  await click(i18n.global.t('warp.builder.preview'))
  await i1('standard')
  expect(values()).toEqual(defaultPackets)
  await save()
  expect(HttpUtils.post).not.toHaveBeenCalled()
  await click(i18n.global.t('warp.builder.cancel'))
  await i1('stun')
  await save()
  expect(vi.mocked(HttpUtils.post).mock.calls[0][1]).toMatchObject({ options: {
    ...blank, i1_generator: { kind: 'stun_priority', priority: 17 },
  } })
})

it('keeps plain DNS available on servers without EDNS0', async () => {
  const { i1, save } = i1Controls(undefined, [])
  await i1('dns')
  await save()
  const request = vi.mocked(HttpUtils.post).mock.calls[0][1] as Profile
  expect(request.options).toMatchObject({ i1_mode: 'dns', i1_query: 'A', ...defaultPackets })
  expect(request.options.i1_generator).toBeUndefined()
})

it('keeps the first manual packet editable after clearing the defaults', async () => {
  const { wrapper, save } = packetEditor(true)
  const { mode, pick, click } = packetControls(wrapper)
  await pick('disabled')
  await click(i18n.global.t('warp.builder.clear'))
  await pick('manual')
  await pick('disabled')
  expect(mode().props('modelValue')).toBe('disabled')
  const field = wrapper.findAllComponents({ name: 'VTextField' }).find(el => el.props('label') === 'I2')!
  field.vm.$emit('update:modelValue', '<r 7>')
  await flushPromises()
  expect(mode().props('modelValue')).toBe('manual')
  expect(field.isVisible()).toBe(true)
  await save()
  expect(vi.mocked(HttpUtils.post).mock.calls[0][1]).toMatchObject({ options: {
    i2: '<r 7>', i3: '', i4: '', i5: '',
  } })
})

it('restores only the server packets directly and can undo the replacement', async () => {
  const { wrapper, o, select, save } = packetEditor(true, undefined, true)
  const { mode, pick, click } = packetControls(wrapper)
  expect(mode().props('modelValue')).toBe('standard')
  await select('minimal')
  expect(mode().props('modelValue')).toBe('disabled')
  const i1 = wrapper.findAllComponents({ name: 'VSelect' }).find(field => field.props('label') === 'I1')!
  i1.vm.$emit('update:modelValue', 'hybrid')
  const before = { ...o }
  await pick('standard')
  expect(o).toEqual({ ...before, ...defaultPackets })
  expect(i1.props('modelValue')).toBe('hybrid')
  await click(i18n.global.t('warp.i1.undo'))
  expect(mode().props('modelValue')).toBe('disabled')
  o.i2 = '<r 10>'
  await pick('random')
  await click(i18n.global.t('warp.builder.preview'))
  await pick('standard')
  expect(o).toMatchObject(defaultPackets)
  await click(i18n.global.t('warp.i1.undo'))
  expect(o.i2).toBe('<r 10>')
  expect(o.i3).toBe('')
  await pick('standard')
  await save()
  expect(vi.mocked(HttpUtils.post).mock.calls[0][1]).toMatchObject({ options: {
    i1_mode: 'hybrid', jc: 6, timings: false, ...defaultPackets,
  } })
})

it('restores each AWG section independently', async () => {
  const { wrapper, o, defaults, save } = packetEditor(true)
  const { click } = packetControls(wrapper)
  const restore = async (section: string) => {
    const label = i18n.global.t('warp.restoreSection', { section })
    await wrapper.get('button[aria-label="' + label + '"]').trigger('click')
  }
  await click('16 / 40 / 70')
  Object.assign(o, { random_trailers: true, disable_cookies: false, i2: '<r 7>', mtu: 1400 })
  o.ranges['rekey-timeout'] = ''
  await click('12 / 24 / 1250')
  expect(o).toMatchObject({ jc: 12, jmin: 24, jmax: 1250, random_trailers: true, ranges: { 'rekey-timeout': '' } })
  await restore('AWG 3.0')
  expect(o.ranges).toEqual(defaults.ranges)
  expect(o.random_trailers).toBe(true)
  o.ranges['rekey-timeout'] = '8-10'
  await restore('AWG 3.1')
  expect(defaults.ranges['rekey-timeout']).toBe('6-9')
  await save()
  expect(vi.mocked(HttpUtils.post).mock.calls[0][1]).toMatchObject({ options: {
    random_trailers: false, disable_cookies: true, ranges: { 'rekey-timeout': '8-10' }, i2: '<r 7>', mtu: 1400,
  } })
})

it('fills omitted legacy ranges on enable and preserves deliberately blank fields', async () => {
  const { wrapper, o } = packetEditor(false, { ...options, noise: true, ranges: {} })
  const enable = async (value: boolean) => {
    wrapper.findAllComponents({ name: 'VSwitch' }).find(sw => sw.props('label') === 'AWG 3.0')!.vm.$emit('update:modelValue', value)
    await flushPromises()
  }
  expect(wrapper.findAll('button').filter(button => button.text() === '6 / 10 / 50')).toHaveLength(1)
  expect(o.ranges).toEqual({})
  await enable(true)
  expect(o.ranges).toEqual({ 'rekey-timeout': '6-9' })
  o.ranges['rekey-timeout'] = ''
  await enable(false)
  await enable(true)
  expect(o.ranges['rekey-timeout']).toBe('')
})

it('prefills inactive I1 domains once and keeps edits across mode changes', async () => {
  const { wrapper, save } = packetEditor(true, undefined, true)
  const i1 = wrapper.findAllComponents({ name: 'VSelect' }).find(field => field.props('label') === 'I1')!
  const domain = () => wrapper.findAllComponents({ name: 'VTextField' }).find(el => el.props('label') === i18n.global.t('warp.domain'))!
  for (const mode of ['dns', 'quic']) {
    i1.vm.$emit('update:modelValue', mode)
    await flushPromises()
    expect(domain().props('modelValue')).toBe('example.com')
    domain().vm.$emit('update:modelValue', mode + '.example')
  }
  i1.vm.$emit('update:modelValue', 'dns')
  await flushPromises()
  await save()
  expect(vi.mocked(HttpUtils.post).mock.calls[0][1]).toMatchObject({ options: { i1_mode: 'dns', domain: 'dns.example' } })
})

it('clears all four saved packets explicitly on selecting Alternative', async () => {
  const { select, save } = packetEditor(true)
  await select('alternative')
  await save()
  expect(vi.mocked(HttpUtils.post).mock.calls[0][1]).toMatchObject({ options: {
    jc: 6, jmin: 10, jmax: 50, i2: '', i3: '', i4: '', i5: '', timings: true, random_trailers: false, disable_cookies: true,
  } })
})

it('preserves the former default on edit until a preset is selected', async () => {
  const previous = {
    ...options, noise: true, initial: true, custom_initial: false, timings: true,
    extensions: true, ranges: { 'rekey-timeout': '6-9' },
  }
  const { o, preset, save } = packetEditor(true, previous)
  expect(preset.props('modelValue')).toBe('custom')
  expect(o).toEqual(previous)
  await save()
  expect(vi.mocked(HttpUtils.post).mock.calls[0][1]).toMatchObject({ options: {
    ...previous, i2: '', i3: '', i4: '', i5: '',
  } })
})

it('rechecks gaps after a version switch, rejects multiline paste and sends explicit clears', async () => {
  const { wrapper, o, select, save } = packetEditor(true)
  await select('alternative')
  o.i5 = ' <r 8> '
  o.timings = o.extensions = false
  await save()
  expect(HttpUtils.post).not.toHaveBeenCalled()
  o.extensions = true
  await flushPromises()
  const field = wrapper.findAllComponents({ name: 'VTextField' }).find(el => el.props('label') === 'I5')!
  await field.trigger('paste', { clipboardData: { getData: () => '<r\n 8>' } })
  await save()
  expect(HttpUtils.post).not.toHaveBeenCalled()
  field.vm.$emit('update:modelValue', null)
  o.i3 = '  <b 0x00Ff> '
  await save()
  expect(vi.mocked(HttpUtils.post).mock.calls[0][1]).toMatchObject({ options: { i2: '', i3: '<b 0x00Ff>', i4: '', i5: '' } })
})

it('hides unsupported fields and omits new keys on older servers', async () => {
  const { wrapper, o, preset, save } = packetEditor(false)
  expect(wrapper.find('input[aria-label="I2"]').exists()).toBe(false)
  expect(preset.props('modelValue')).toBe('default')
  expect(o).toMatchObject({ jc: 6, jmin: 10, jmax: 50, random_trailers: true })
  o.i2 = '<r 8>'
  await save()
  const sent = vi.mocked(HttpUtils.post).mock.calls[0][1] as Profile
  expect(sent.options).not.toHaveProperty('i2')
  expect(sent.options).not.toHaveProperty('i5')
})

it('localizes a provider pause and preserves an open detail across status polling', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  setActivePinia(createPinia())
  const control = useIPControl()
  control.config = { revision: 1, enabled: false, default_limit: 1, activity_seconds: 60, transition_seconds: 120, trusted_proxies: [], groups: [] }
  const status: Status = { limit: 1, source: 'default', assigned: [1], busy: [1], entries: [
    { profile_id: 1, number: 1, published: true },
    { profile_id: 1, number: 2, published: false, error: 'rate_limited' },
  ] }
  vi.mocked(HttpUtils.get).mockImplementation(async (path: string) => {
    if (path === 'api/warp/profiles') return { success: true, msg: '', obj: { profiles, defaults: options, servers: [options.server] } }
    if (path === 'api/warp/detail') return { success: true, msg: '', obj: { device_id: 'test-device', access_token: 'example', license_key: 'sample', private_key: 'test-private', public_key: 'test-public', peer_key: 'test-peer', reserved: [1, 2, 3] } }
    return { success: true, msg: '', obj: structuredClone(status) }
  })
  const client = createClient({ id: 1, warp_profiles: [1] })
  const wrapper = mount(WarpRegistrations, { props: { client }, global: globalOptions })
  await flushPromises()
  for (const language of languages) {
    i18n.global.locale.value = language.value as typeof i18n.global.locale.value
    await flushPromises()
    expect(wrapper.html()).toContain(i18n.global.t('warp.errors.rate_limited'))
  }
  const view = wrapper.get('button[icon="mdi-eye"]')
  await view.trigger('click')
  await flushPromises()
  const fields = () => wrapper.findAllComponents({ name: 'VTextField' })
  expect(fields().some(field => field.props('modelValue') === 'test-private')).toBe(true)
  await vi.advanceTimersByTimeAsync(1500)
  await flushPromises()
  expect(fields().some(field => field.props('modelValue') === 'test-private')).toBe(true)
  for (const [value, key] of [
    ['test-private', 'types.wg.privKey'], ['test-public', 'tls.pubKey'], ['test-peer', 'types.wg.pubKey'],
    ['test-device', 'warp.device'], ['example', 'warp.token'], ['sample', 'warp.license'], ['1, 2, 3', 'warp.reserved'],
  ]) {
    expect(fields().find(field => field.props('modelValue') === value)?.props('label')).toBe(i18n.global.t(key))
  }
  await wrapper.setProps({ client: createClient({ id: 2, warp_profiles: [1] }) })
  expect(fields()).toHaveLength(0)
  wrapper.unmount()
  expect(vi.getTimerCount()).toBe(0)
})

it('keeps hidden numeric inputs decodable and submits once while validation is pending', async () => {
  vi.mocked(HttpUtils.post).mockResolvedValue({ success: true, msg: '', obj: null })
  const draft = structuredClone(profiles[0])
  const validation = Promise.withResolvers<{ valid: boolean }>()
  const validate = vi.fn().mockResolvedValueOnce({ valid: false }).mockReturnValueOnce(validation.promise)
  const global = { ...globalOptions, stubs: { ...globalOptions.stubs,
    VForm: { methods: { validate }, template: '<form><slot /></form>' },
  } }
  const wrapper = mount(WarpEditor, { props: { draft, servers: [options.server], defaults: options }, global })
  const save = wrapper.findAll('button').find(button => button.text() === i18n.global.t('actions.save'))!
  await save.trigger('click')
  await flushPromises()
  expect(HttpUtils.post).not.toHaveBeenCalled()

  Object.assign(draft.options, { jc: '', jmin: 1.5, jmax: 70, keepalive: -1 })
  await Promise.all([save.trigger('click'), save.trigger('click')])
  expect(HttpUtils.post).not.toHaveBeenCalled()
  validation.resolve({ valid: true })
  await flushPromises()
  expect(validate).toHaveBeenCalledTimes(2)
  expect(HttpUtils.post).toHaveBeenCalledTimes(1)
  expect(HttpUtils.post).toHaveBeenCalledWith('api/warp/save', expect.objectContaining({
    options: expect.objectContaining({ jc: 6, jmin: 10, jmax: 70, keepalive: 25, noise: false, persistent: false }),
  }), expect.anything())
  wrapper.unmount()
})

it('shows a localized queue deadline and distinguishes an uncertain device from an ordinary failure', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  setActivePinia(createPinia())
  const deadline = Date.now() + 120001
  const status: Status = {
    limit: 1, source: 'default', assigned: [1], busy: [1], retry_after: deadline,
    entries: [{ profile_id: 1, number: 1, published: false, error: 'registration', uncertain: true }],
  }
  vi.mocked(HttpUtils.get).mockImplementation(async (path: string) => {
    const obj = path === 'api/warp/profiles' ? { profiles, defaults: options, servers: [options.server] } : structuredClone(status)
    return { success: true, msg: '', obj }
  })
  const client = createClient({ id: 1, warp_profiles: [1] })
  const wrapper = mount(WarpRegistrations, { props: { client }, global: globalOptions })
  await flushPromises()
  const resume = new Date(Math.ceil(deadline / 1000) * 1000)
  const tags: Record<string, string> = { zhHans: 'zh-Hans', zhHant: 'zh-Hant' }
  for (const language of languages) {
    i18n.global.locale.value = language.value as typeof i18n.global.locale.value
    await flushPromises()
    const time = resume.toLocaleString(tags[language.value] ?? language.value, { dateStyle: 'medium', timeStyle: 'long' })
    expect(wrapper.text()).toContain(time)
    expect(wrapper.text()).toContain(i18n.global.t('warp.errors.uncertain'))
    expect(wrapper.text()).not.toContain(i18n.global.t('warp.errors.registration'))
  }
  status.entries[0].uncertain = false
  delete status.retry_after
  await vi.advanceTimersByTimeAsync(1500)
  await flushPromises()
  expect(wrapper.text()).toContain(i18n.global.t('warp.errors.registration'))
  expect(wrapper.text()).not.toContain(i18n.global.t('warp.errors.uncertain'))
  expect(wrapper.text()).not.toContain(String(resume.getFullYear()))
  expect(HttpUtils.post).not.toHaveBeenCalled()
  wrapper.unmount()
})

it('refreshes an idle queue once at the deadline and cancels pending waits on close or client change', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  setActivePinia(createPinia())
  const maxDelay = 2_147_483_647
  const status: Status = {
    limit: 1, source: 'default', assigned: [1], busy: [], entries: [],
    retry_after: Date.now() + maxDelay + 1100,
  }
  const reads = vi.fn(() => structuredClone(status))
  vi.mocked(HttpUtils.get).mockImplementation(async (path: string) => {
    const obj = path === 'api/warp/status' ? reads() : { profiles, defaults: options, servers: [options.server] }
    return { success: true, msg: '', obj }
  })
  const client = createClient({ id: 1, warp_profiles: [1] })
  const wrapper = mount(WarpRegistrations, { props: { client }, global: globalOptions })
  await flushPromises()
  expect(wrapper.text()).toContain('no earlier than')
  await vi.advanceTimersByTimeAsync(maxDelay + 1099)
  expect(reads).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(1)
  await flushPromises()
  expect(reads).toHaveBeenCalledTimes(2)
  expect(wrapper.text()).not.toContain('no earlier than')
  expect(vi.getTimerCount()).toBe(0)

  status.retry_after = Date.now() + 10000
  await wrapper.setProps({ client: createClient({ id: 2, warp_profiles: [1] }) })
  await flushPromises()
  expect(vi.getTimerCount()).toBe(1)
  await wrapper.setProps({ client: createClient({ id: 0 }) })
  expect(vi.getTimerCount()).toBe(0)
  await wrapper.setProps({ client })
  await flushPromises()
  expect(vi.getTimerCount()).toBe(1)
  wrapper.unmount()
  expect(vi.getTimerCount()).toBe(0)
  expect(HttpUtils.post).not.toHaveBeenCalled()
})

async function openPolicy(obj: { by_ip: boolean; fixed_count?: number }) {
  vi.mocked(HttpUtils.get).mockResolvedValue({ success: true, msg: '', obj })
  vi.mocked(HttpUtils.post).mockResolvedValue({ success: true, msg: '', obj: null })
  const wrapper = mount(WarpPolicy, { props: { showLabel: false }, global: globalOptions })
  onTestFinished(() => wrapper.unmount())
  await wrapper.get('[data-testid="warp-policy"]').trigger('click')
  await flushPromises()
  const mode = wrapper.getComponent({ name: 'VRadioGroup' })
  const save = wrapper.get('[data-testid="warp-policy-save"]')
  const field = () => wrapper.findComponent({ name: 'VTextField' })
  return { mode, field, save }
}

it('accepts only a changed whole WARP count within the allowed range', async () => {
  const { field, save } = await openPolicy({ by_ip: false, fixed_count: 1 })
  expect(field().props('modelValue')).toBe(1)
  for (const value of ['', '0', '-1', '1.2', '101', '1']) {
    field().vm.$emit('update:modelValue', value)
    await flushPromises()
    expect(save.attributes('disabled')).toBeDefined()
  }
  field().vm.$emit('update:modelValue', '2')
  await flushPromises()
  await save.trigger('click')
  expect(HttpUtils.post).toHaveBeenCalledWith('api/warp/policy', { by_ip: false, fixed_count: 2 }, expect.anything())
})

it('remembers the fixed target when switching modes and omits it in IP mode', async () => {
  const { field, mode, save } = await openPolicy({ by_ip: false, fixed_count: 2 })
  mode.vm.$emit('update:modelValue', true)
  await flushPromises()
  expect(field().exists()).toBe(false)
  await save.trigger('click')
  expect(HttpUtils.post).toHaveBeenCalledWith('api/warp/policy', { by_ip: true }, expect.anything())
  const reopened = await openPolicy({ by_ip: true, fixed_count: 2 })
  reopened.mode.vm.$emit('update:modelValue', false)
  await flushPromises()
  expect(reopened.field().props('modelValue')).toBe(2)
})

it('retains the original one-registration switch on older panels', async () => {
  const { field, mode, save } = await openPolicy({ by_ip: true })
  mode.vm.$emit('update:modelValue', false)
  await flushPromises()
  expect(field().exists()).toBe(false)
  await save.trigger('click')
  expect(HttpUtils.post).toHaveBeenCalledWith('api/warp/policy', { by_ip: false }, expect.anything())
})

function registrationFixture() {
  setActivePinia(createPinia())
  const status: Status = {
    limit: 1, source: 'default', assigned: [1], busy: [],
    entries: [{ profile_id: 1, number: 1, published: false, error: 'registration' }],
  }
  const saved = () => ({ success: true, msg: '', obj: structuredClone(status) })
  const read = vi.fn<() => Promise<Msg<unknown>>>(async () => saved())
  vi.mocked(HttpUtils.get).mockImplementation(async path => {
    if (path === 'api/warp/status') return read()
    return { success: true, msg: '', obj: { profiles, defaults: options, servers: [options.server] } }
  })
  const post = vi.mocked(HttpUtils.post).mockResolvedValue({ success: true, msg: '', obj: null })
  const client = createClient({ id: 1, warp_profiles: [1] })
  async function open() {
    const wrapper = mount(WarpRegistrations, { props: { client }, global: globalOptions })
    onTestFinished(() => { if (wrapper.exists()) wrapper.unmount() })
    await flushPromises()
    const button = (label: string) => wrapper.findAll('button').find(b => b.text() === label)!
    return {
      wrapper, button,
      add: () => button(i18n.global.t('actions.add') + ' WARP'),
      retry: () => button(i18n.global.t('nodes.retry')),
      refresh: () => button(i18n.global.t('warp.refreshStatus')),
    }
  }
  return { open, status, read, saved, post }
}

it('allows restoring a removed registration within the fixed count only', async () => {
  const { open, status } = registrationFixture()
  status.source = 'fixed'
  status.limit = 2
  status.entries = [{ profile_id: 1, number: 1, published: true }]
  status.removed = [1]
  const first = await open()
  expect(first.wrapper.text()).toContain(i18n.global.t('warp.perProfile'))
  expect(first.wrapper.text()).not.toContain(i18n.global.t('warp.pending'))
  expect(first.add()).toBeDefined()
  first.wrapper.unmount()
  status.limit = 1
  const second = await open()
  expect(second.add()).toBeUndefined()
})

it('blocks add and retry after an accepted request until the status read succeeds', async () => {
  const { open, read, saved, post } = registrationFixture()
  const { wrapper, add, retry, refresh } = await open()
  read.mockResolvedValueOnce({ success: false, msg: '', obj: null })
  await Promise.all([add().trigger('click'), add().trigger('click')])
  await flushPromises()
  expect(post).toHaveBeenCalledTimes(1)
  expect(post).toHaveBeenCalledWith('api/warp/register', { client: 1, profile: 1, manual: true }, expect.anything())
  expect(add().element.disabled).toBe(true)
  expect(retry().element.disabled).toBe(true)
  expect(wrapper.text()).toContain(i18n.global.t('warp.statusUnavailable'))
  await retry().trigger('click')
  const response = Promise.withResolvers<Msg<unknown>>()
  read.mockReturnValueOnce(response.promise)
  await refresh().trigger('click')
  expect(add().element.disabled).toBe(true)
  expect(refresh().element.disabled).toBe(true)
  response.resolve(saved())
  await flushPromises()
  expect(post).toHaveBeenCalledTimes(1)
  expect(wrapper.text()).not.toContain(i18n.global.t('warp.statusUnavailable'))
  expect(add().element.disabled).toBe(false)
  await retry().trigger('click')
  await flushPromises()
  expect(post).toHaveBeenCalledTimes(2)
  expect(post).toHaveBeenLastCalledWith('api/warp/register', {
    client: 1, profile: 1, manual: false, retryPlan: [{ number: 1, uncertain: false }],
  }, expect.anything())
})

it('sends the reviewed retry plan and refreshes a stale refusal without silently retrying', async () => {
  const { open, status, read, post } = registrationFixture()
  const { wrapper, retry } = await open()
  // Another panel lost the provider response after this tab saw a definite failure.
  status.entries[0].uncertain = true
  post.mockResolvedValueOnce({ success: false, msg: 'warp_retry_changed', obj: null })
  await retry().trigger('click')
  await flushPromises()
  expect(post).toHaveBeenCalledWith('api/warp/register', {
    client: 1, profile: 1, manual: false, retryPlan: [{ number: 1, uncertain: false }],
  }, expect.anything())
  expect(read).toHaveBeenCalledTimes(2)
  expect(wrapper.text()).toContain(i18n.global.t('warp.errors.uncertain'))
  await retry().trigger('click')
  expect(wrapper.find('button[color="warning"]').exists()).toBe(true)
  expect(post).toHaveBeenCalledTimes(1)
})

it('keeps a reopened card from sending a second command while the first is in flight', async () => {
  const { open, read, status, post } = registrationFixture()
  const first = await open()
  const response = Promise.withResolvers<Msg<unknown>>()
  post.mockReturnValueOnce(response.promise)
  await first.add().trigger('click')
  first.wrapper.unmount()
  const next = await open()
  const readsWhilePending = read.mock.calls.length
  await next.add()?.trigger('click')
  status.busy = [1]
  response.resolve({ success: true, msg: '', obj: null })
  await flushPromises()
  expect(readsWhilePending).toBe(1)
  expect(read).toHaveBeenCalledTimes(2)
  expect(post).toHaveBeenCalledTimes(1)
  expect(next.add().element.disabled).toBe(true)
})

it('ignores a late failure after changing clients and recovers from an empty response', async () => {
  const { open, read, post } = registrationFixture()
  const { wrapper, add, refresh } = await open()
  const response = Promise.withResolvers<Msg<unknown>>()
  read.mockReturnValueOnce(response.promise)
  await add().trigger('click')
  await flushPromises()
  await wrapper.setProps({ client: createClient({ id: 2, warp_profiles: [1] }) })
  await flushPromises()
  expect(add().element.disabled).toBe(false)
  response.resolve({ success: false, msg: '', obj: null })
  await flushPromises()
  expect(refresh()).toBeUndefined()
  read.mockResolvedValueOnce({ success: true, msg: '', obj: null })
  await add().trigger('click')
  await flushPromises()
  expect(add().element.disabled).toBe(true)
  await refresh().trigger('click')
  await flushPromises()
  expect(add().element.disabled).toBe(false)
  expect(post).toHaveBeenLastCalledWith('api/warp/register', { client: 2, profile: 1, manual: true }, expect.anything())
})

it('asks before retrying uncertain results, counts this profile only and submits just once', async () => {
  const { status, open, post } = registrationFixture()
  status.entries.push(
    { profile_id: 1, number: 2, published: false, error: 'registration', uncertain: true },
    { profile_id: 1, number: 3, published: true },
    { profile_id: 2, number: 1, published: false, error: 'registration', uncertain: true },
  )
  const { wrapper, retry, button } = await open()
  await retry().trigger('click')
  expect(post).not.toHaveBeenCalled()
  const prompt = () => wrapper.findAllComponents({ name: 'VDialog' }).find(d => d.props('modelValue'))!
  const confirm = () => prompt().get('button[color="warning"]')
  for (const language of languages) {
    i18n.global.locale.value = language.value as typeof i18n.global.locale.value
    await flushPromises()
    expect(prompt().text()).toContain(i18n.global.t('warp.retrySummary', { profile: 'example', total: 2, unknown: 1 }))
    expect(prompt().text()).toContain(i18n.global.t('warp.errors.uncertain'))
  }
  await button(i18n.global.t('actions.close')).trigger('click')
  expect(post).not.toHaveBeenCalled()
  await retry().trigger('click')
  await Promise.all([confirm().trigger('click'), confirm().trigger('click')])
  await flushPromises()
  expect(post).toHaveBeenCalledTimes(1)
  expect(post).toHaveBeenCalledWith('api/warp/register', {
    client: 1, profile: 1, manual: false, retryPlan: [{ number: 1, uncertain: false }, { number: 2, uncertain: true }],
  }, expect.anything())
})

it('retains the queue deadline through a failed poll and reads again without resubmitting', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  const { status, open, read, post } = registrationFixture()
  status.retry_after = Date.now() + 3000
  status.busy = [1]
  const { wrapper, add, refresh } = await open()
  read.mockRejectedValueOnce(new Error('offline'))
  await vi.advanceTimersByTimeAsync(1500)
  await flushPromises()
  expect(wrapper.text()).toContain('no earlier than')
  expect(refresh().element.disabled).toBe(false)
  expect(add().element.disabled).toBe(true)
  status.busy = []
  delete status.retry_after
  await vi.advanceTimersByTimeAsync(1499)
  expect(read).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(1)
  await flushPromises()
  expect(read).toHaveBeenCalledTimes(3)
  expect(post).not.toHaveBeenCalled()
  expect(refresh()).toBeUndefined()
  expect(add().element.disabled).toBe(false)
})

it('dismisses the retry prompt if the affected slots or client change', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const { status, open, post } = registrationFixture()
  status.busy = [2]
  status.entries[0].uncertain = true
  const { wrapper, retry } = await open()
  const visible = () => wrapper.find('button[color="warning"]').exists()
  await retry().trigger('click')
  expect(visible()).toBe(true)
  await vi.advanceTimersByTimeAsync(1500)
  await flushPromises()
  expect(visible()).toBe(true)
  status.entries[0].number++
  await vi.advanceTimersByTimeAsync(1500)
  await flushPromises()
  expect(visible()).toBe(false)
  await retry().trigger('click')
  await wrapper.setProps({ client: createClient({ id: 2, warp_profiles: [1] }) })
  await flushPromises()
  expect(visible()).toBe(false)
  expect(post).not.toHaveBeenCalled()
})

it('expires a confirmation after another attempt with the same uncertain outcome', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const { status, open, post } = registrationFixture()
  status.busy = [2]
  status.entries[0].uncertain = true
  status.entries[0].revision = 'previous'
  const { wrapper, retry } = await open()
  const selector = 'button[color="warning"]'
  await retry().trigger('click')
  expect(wrapper.find(selector).exists()).toBe(true)
  status.entries[0].revision = 'latest'
  await vi.advanceTimersByTimeAsync(1500)
  await flushPromises()
  expect(wrapper.find(selector).exists()).toBe(false)
  expect(post).not.toHaveBeenCalled()
  await retry().trigger('click')
  await wrapper.get(selector).trigger('click')
  await flushPromises()
  expect(post).toHaveBeenCalledExactlyOnceWith('api/warp/register', {
    client: 1, profile: 1, manual: false, retryPlan: [{ number: 1, uncertain: true, revision: 'latest' }],
  }, expect.anything())
})

it.each([
  ['mdi-delete', 'remove', 'warp.revoke'],
  ['mdi-refresh', 'replace', 'warp.replace'],
])('confirms %s against the displayed registration', async (icon, action, label) => {
  const { open, status, post } = registrationFixture()
  status.entries = [{ profile_id: 1, number: 7, revision: 'current', published: true }]
  const { wrapper, button } = await open()
  await wrapper.get('button[icon="' + icon + '"]').trigger('click')
  expect(post).not.toHaveBeenCalled()
  await button(i18n.global.t(label)).trigger('click')
  await flushPromises()
  expect(post).toHaveBeenCalledWith('api/warp/revoke', {
    client: 1, profile: 1, number: 7, revision: 'current', action,
  }, expect.anything())
})

it.each([
  [false, true, undefined],
  [true, undefined, true],
  [true, true, false],
] as const)('saves WARP recovery with support %s and initial value %s', async (supported, value, expected) => {
  vi.mocked(HttpUtils.post).mockResolvedValue({ success: true, msg: '', obj: null })
  const draft = structuredClone(profiles[0])
  draft.options.clash_recovery = value
  const defaults = supported ? { ...options, clash_recovery: false } : options
  const wrapper = mount(WarpEditor, { props: { draft, servers: [options.server], defaults }, global: globalOptions })
  const toggle = wrapper.findAllComponents({ name: 'VSwitch' }).find(item => item.text() === i18n.global.t('warp.recovery'))
  expect(!!toggle).toBe(supported)
  if (toggle) {
    expect(toggle.attributes('modelvalue')).toBe(String(value ?? false))
    toggle.vm.$emit('update:modelValue', !value)
  }
  await wrapper.findAll('button').find(button => button.text() === i18n.global.t('actions.save'))!.trigger('click')
  await flushPromises()
  const posted = vi.mocked(HttpUtils.post).mock.calls[0][1] as Profile
  expect(posted.options.clash_recovery).toBe(expected)
  wrapper.unmount()
})

it.each([
  [options.server, 30, true, 30],
  [options.server, 0, true, 0],
  ['162.159.192.1', 30, false, 0],
  [options.server, undefined, true, 0],
  [options.server, undefined, false, undefined],
] as const)('handles server refresh for %s with interval %s', async (server, interval, visible, expected) => {
  vi.mocked(HttpUtils.post).mockResolvedValue({ success: true, msg: '', obj: null })
  const draft = structuredClone(profiles[0])
  Object.assign(draft.options, { server, refresh_server_ip_interval: interval })
  const defaults = expected === undefined ? options : { ...options, refresh_server_ip_interval: 30 }
  const props = { draft, servers: [server], defaults }
  const wrapper = mount(WarpEditor, { props, global: globalOptions })
  expect(wrapper.text().includes(i18n.global.t('warp.refreshServerIP'))).toBe(visible)
  await wrapper.findAll('button').find(button => button.text() === i18n.global.t('actions.save'))!.trigger('click')
  await flushPromises()
  const posted = vi.mocked(HttpUtils.post).mock.calls[0][1] as Profile
  expect(posted.options.refresh_server_ip_interval).toBe(expected)
  wrapper.unmount()
})
