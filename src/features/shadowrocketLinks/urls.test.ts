import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount, flushPromises } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import { i18n, languages } from '@/locales'
import { fitsQR, previewBase } from './urls'
import { shadowrocketMessages } from './locales'
import ShadowrocketLinks from './ShadowrocketLinks.vue'

const get = vi.hoisted(() => vi.fn())
vi.mock('@/plugins/httputil', () => ({ default: { get } }))
enableAutoUnmount(afterEach)
const defaults = { subURI: '', subDomain: '', subShadowrocketIP: '', subPort: '2345', subPath: '/list/', subKeyFile: '', subCertFile: '' }
describe('subscription preview', () => {
  it('uses the subscription service origin and recognizes an external prefix', () => {
    expect(previewBase(defaults)).toBe('')
    expect(previewBase({ ...defaults, subShadowrocketIP: '2001:db8::1' })).toBe('http://[2001:db8::1]:2345/list/')
    expect(previewBase({ ...defaults, subShadowrocketIP: '192.0.2.1', subDomain: 'sub.test',
      subKeyFile: 'key', subCertFile: 'cert' })).toBe('https://sub.test:2345/list/')
    expect(previewBase({ ...defaults, subDomain: 'sub.test', subURI: 'https://proxy.test/edge' })).toBe('https://proxy.test/edge/')
  })
  it.each([
    'host.invalid', 'localhost', '192.0.2.1:99', '192.0.2.1/24', '192.0.002.1', '192.1', '0xc0000201',
    '0.0.0.0', '127.1.2.3', '169.254.1.1', '224.0.0.1', '239.255.255.255', '255.255.255.255',
    '10.0.0.7', '172.16.0.1', '172.31.255.255', '192.168.10.1', '100.64.0.1', '100.127.255.255',
    '::', '[::1]', '0:0:0:0:0:0:0:1', 'fc00::1', 'FDFF::1', 'fe80::1', 'febf::1', 'ff02::1',
    '::ffff:192.0.2.1', '0:0:0:0:0:FFFF:c000:201', '2001:db8::1%test', '[2001:0DB8::1]',
  ])('does not preview %s as a public IP', (subShadowrocketIP) => {
    expect(previewBase({ ...defaults, subShadowrocketIP })).toBe('')
  })
  it.each([
    [' 192.0.2.1 ', '192.0.2.1'], ['2001:0DB8::2', '[2001:db8::2]'], ['[2001:db8::1]', '[2001:db8::1]'],
    ['100.63.255.255', '100.63.255.255'], ['100.128.0.1', '100.128.0.1'],
    ['172.15.255.255', '172.15.255.255'], ['172.32.0.1', '172.32.0.1'],
  ])('accepts a valid direct subscription IP %s', (subShadowrocketIP, host) => {
    expect(previewBase({ ...defaults, subShadowrocketIP })).toBe('http://' + host + ':2345/list/')
  })
  it('respects origin precedence and validates IPv6 used as the direct domain', () => {
    const data = { ...defaults, subShadowrocketIP: '10.0.0.7' }
    expect(previewBase({ ...data, subDomain: 'list.invalid' })).toBe('http://list.invalid:2345/list/')
    expect(previewBase({ ...data, subURI: 'https://proxy.invalid/' })).toBe('https://proxy.invalid/')
    expect(previewBase({ ...data, subDomain: 'fd00::7' })).toBe('')
    expect(previewBase({ ...data, subDomain: '2001:db8::7' })).toBe('http://[2001:db8::7]:2345/list/')
  })
  it.each(['file:///tmp', 'http://user@x.test', 'http://[::]', 'https://test:0', 'http://x.test/?test', 'https://x.test/#anchor'])('rejects %s', (subURI) => {
    expect(previewBase({ ...defaults, subURI })).toBe('')
  })
  it.each([
    'https://proxy.invalid:/', 'http://proxy.invalid:', 'https://192.0.2.1:/edge',
    'http://[2001:db8::1]:/', 'https://[2001:db8::1]:/edge',
  ])('does not normalize an empty port or use the fallback origin for %s', (subURI) => {
    expect(previewBase({ ...defaults, subURI, subDomain: 'other.invalid' })).toBe('')
  })
  it.each([
    ['https://proxy.invalid:443/edge', 'https://proxy.invalid/edge/'],
    ['https://[2001:db8::1]:8443/a:/b', 'https://[2001:db8::1]:8443/a:/b/'],
    ['http://proxy.invalid/edge:', 'http://proxy.invalid/edge:/'],
  ])('keeps valid ports and colons in the path of %s', (subURI, expected) => {
    expect(previewBase({ ...defaults, subURI })).toBe(expected)
  })
  it('uses the server whitespace rules on both sides of a pasted IP', () => {
    const preview = (subShadowrocketIP: string) => previewBase({ ...defaults, subShadowrocketIP })
    expect(preview('\u0085[2001:db8::1]\u0085 ')).toBe('http://[2001:db8::1]:2345/list/')
    expect(preview('\u0085[2001:db8::1]\uFEFF ')).toBe('')
    expect(preview('192.0.2.1\uFEFF')).toBe('')
    expect(preview('192.0.\u00852.1')).toBe('')
    expect(preview('\u0085')).toBe('')
  })
  it('does not show a downgraded or repaired address when direct publication would fail', () => {
    const direct = { ...defaults, subDomain: 'list.invalid' }
    expect(previewBase({ ...direct, subKeyFile: 'key' })).toBe('')
    expect(previewBase({ ...direct, subCertFile: 'cert' })).toBe('')
    expect(previewBase({ ...direct, subPath: 'relative/' })).toBe('')
    expect(previewBase({ ...direct, subPath: '//private/list/' })).toBe('http://list.invalid:2345//private/list/')
    expect(previewBase({ ...direct, subURI: 'https:list.invalid' })).toBe('')
    expect(previewBase({ ...direct, subURI: 'https://list.invalid/%xx' })).toBe('')
    expect(previewBase({ ...direct, subKeyFile: 'key', subURI: 'https://edge.invalid/' })).toBe('https://edge.invalid/')
  })
  it('normalizes only trailing slashes while retaining internal path separators', () => {
    const subURI = 'https://proxy.test/' + '/'.repeat(4096) + 'edge' + '/'.repeat(4096)
    expect(previewBase({ ...defaults, subURI })).toBe('https://proxy.test/' + '/'.repeat(4096) + 'edge/')
  })
  it('limits QR input by encoded bytes', () => {
    expect(fitsQR('я'.repeat(1100))).toBe(true)
    expect(fitsQR('я'.repeat(1101))).toBe(false)
  })
  it('has matching message keys for all panel languages', () => {
    for (const { value } of languages) {
      expect(Object.keys(shadowrocketMessages[value]).sort()).toEqual(Object.keys(shadowrocketMessages.en).sort())
    }
  })
})

function mountLinks(mode: 'links' | 'qr' = 'qr') {
  i18n.global.locale.value = 'en'
  return mount(ShadowrocketLinks, {
    props: { clientId: 7, mode },
    global: { plugins: [createVuetify({ components }), i18n], stubs: { QrcodeVue: true } },
  })
}
describe('client links', () => {
  it('never restores a previous recipient after a slow request', async () => {
    let finish!: (value: unknown) => void
    get.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
      .mockResolvedValueOnce({ success: true, obj: { problem: 'access' } })
    const wrapper = mountLinks()
    expect(get).toHaveBeenCalledWith('api/shadowrocket/links', { id: 7 })
    await wrapper.setProps({ clientId: 8 })
    await flushPromises()
    finish({ success: true, obj: { servers: 'https://example.invalid/old' } })
    await flushPromises()
    expect(wrapper.text()).toContain(shadowrocketMessages.en.access)
    expect(wrapper.html()).not.toContain('example.invalid')
  })
  it('passes each complete URL through to its QR code and read-only field unchanged', async () => {
    const base = 'https://[2001:db8::1]:2345/list/'
    const name = encodeURIComponent('с т е с т + A & B 🧪')
    const links = {
      servers: base + name + '?format=shadowrocket',
      install: base + name + '/shadowrocket/install',
      rules: base + 'synthetic/shadowrocket.conf',
    }
    get.mockResolvedValueOnce({ success: true, obj: links })
    const wrapper = mountLinks()
    await flushPromises()
    for (const [kind, url] of Object.entries(links)) {
      expect(wrapper.get('[data-testid=sr-qr-' + kind + ']').attributes('value')).toBe(url)
      expect(wrapper.find('[data-testid=sr-url-' + kind + ']').exists()).toBe(false)
    }
    await wrapper.setProps({ mode: 'links' })
    for (const [kind, url] of Object.entries(links)) {
      expect(wrapper.find('[data-testid=sr-qr-' + kind + ']').exists()).toBe(false)
      expect(wrapper.find('[data-testid=sr-show-qr-' + kind + ']').exists()).toBe(true)
      const input = wrapper.get<HTMLInputElement>('[data-testid=sr-url-' + kind + '] input')
      expect(input.element.value).toBe(url)
      expect(input.element.readOnly).toBe(true)
    }
  })
  it.each(['links', 'qr'] as const)('does not present an independent Clash assignment as a warning in %s mode', async mode => {
    get.mockResolvedValueOnce({ success: true, obj: {
      install: 'https://example.invalid/install', servers: 'https://example.invalid/list',
      count: 2, issues: ['warp:chain'],
    } })
    const wrapper = mountLinks(mode)
    await flushPromises()
    expect(wrapper.find('[data-testid=sr-link-issues]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain(shadowrocketMessages.en.chain)
    expect(wrapper.text()).toContain(shadowrocketMessages.en.missing)
    expect(wrapper.find('[data-testid=sr-copy-servers]').exists()).toBe(true)
  })
  it('distinguishes a missing relay and unsupported target from independent Clash assignments', async () => {
    get.mockResolvedValueOnce({ success: true, obj: {
      servers: 'https://example.invalid/list', count: 0, issues: ['local.2:chain.unavailable', 'node.9:chain.tls', 'warp:chain'],
    } })
    const wrapper = mountLinks()
    await flushPromises()
    expect(wrapper.text()).toContain(shadowrocketMessages.en.chainRelay)
    expect(wrapper.text()).toContain(shadowrocketMessages.en.chainTarget)
    expect(wrapper.text()).not.toContain(shadowrocketMessages.en.chain)
  })
  it('keeps copying available for long URLs without treating independent assignments as a problem', async () => {
    get.mockResolvedValueOnce({ success: true, obj: {
      servers: 'https://example.invalid/' + 'a'.repeat(2300), count: 1, issues: ['warp:chain'],
    } })
    const wrapper = mountLinks()
    await flushPromises()
    expect(wrapper.text()).not.toContain(shadowrocketMessages.en.chain)
    expect(wrapper.find('[data-testid=sr-link-issues]').exists()).toBe(false)
    expect(wrapper.text()).toContain(shadowrocketMessages.en.missing)
    expect(wrapper.find('[data-testid=sr-qr-servers]').exists()).toBe(false)
    expect(wrapper.find('[data-testid=sr-copy-servers]').exists()).toBe(true)
    expect(wrapper.find('[data-testid=sr-copy-rules]').exists()).toBe(false)
  })
})

it('keeps clipboard feedback beside the current URL and provides a fallback', async () => {
  const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('blocked'))
  const servers = 'https://list.invalid/a'
  const rules = 'https://list.invalid/b'
  const clipboard = vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(writeText)
  try {
    get.mockResolvedValueOnce({ success: true, obj: { servers, rules } })
    const wrapper = mountLinks()
    await flushPromises()
    await wrapper.get('[data-testid=sr-copy-servers]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid=sr-feedback-servers]').text()).toBe(shadowrocketMessages.en.copied)
    await wrapper.get('[data-testid=sr-copy-rules]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid=sr-feedback-servers]').text()).toBe('')
    expect(wrapper.get('[data-testid=sr-feedback-rules]').text()).toBe(shadowrocketMessages.en.manual)
    expect(wrapper.get<HTMLInputElement>('[data-testid=sr-url-rules] input').element.value).toBe(rules)
    expect(writeText.mock.calls).toEqual([[servers], [rules]])
  } finally {
    clipboard.mockRestore()
  }
})

it('hides installation when import is unavailable and retains both independent URLs', async () => {
  const links = { servers: 'https://list.invalid/demo?format=shadowrocket', rules: 'https://list.invalid/rules.conf' }
  get.mockResolvedValueOnce({ success: true, obj: { ...links, install: 'https://list.invalid/install' } })
    .mockResolvedValueOnce({ success: true, obj: links })
  const wrapper = mountLinks()
  await flushPromises()
  expect(wrapper.find('[data-testid=sr-copy-install]').exists()).toBe(true)
  await wrapper.setProps({ clientId: 10 })
  await flushPromises()
  expect(wrapper.text()).not.toContain(shadowrocketMessages.en.noInstall)
  expect(wrapper.text()).not.toContain(shadowrocketMessages.en.missing)
  for (const kind of ['qr', 'url', 'copy']) {
    expect(wrapper.find('[data-testid=sr-' + kind + '-install]').exists()).toBe(false)
  }
  for (const [kind, url] of Object.entries(links)) {
    expect(wrapper.get('[data-testid=sr-qr-' + kind + ']').attributes('value')).toBe(url)
    expect(wrapper.find('[data-testid=sr-copy-' + kind + ']').exists()).toBe(true)
  }
})

it.each(['emptyFilter', 'reapprove', 'filterRules'] as const)('distinguishes %s from an inactive client', async problem => {
  get.mockResolvedValueOnce({ success: true, obj: { problem } })
  const wrapper = mountLinks()
  await flushPromises()
  expect(wrapper.text()).toContain(shadowrocketMessages.en[problem])
  expect(wrapper.text()).not.toContain(shadowrocketMessages.en.access)
})

it('reports experimental AWG separately from publication errors', async () => {
  const servers = 'https://list.invalid/test?format=shadowrocket'
  get.mockResolvedValueOnce({ success: true, obj: { servers, experimentalAWG: true } })
  const wrapper = mountLinks()
  await flushPromises()
  expect(wrapper.text()).toContain(shadowrocketMessages.en.awgCompatibility)
  expect(wrapper.find('[data-testid=sr-link-issues]').exists()).toBe(false)
  expect(wrapper.get('[data-testid=sr-qr-servers]').attributes('value')).toBe(servers)
})

it('opens only the requested QR in the compact client tab', async () => {
  const servers = 'https://list.invalid/test?format=shadowrocket'
  get.mockResolvedValueOnce({ success: true, obj: { servers, rules: 'https://list.invalid/rules.conf' } })
  const wrapper = mountLinks('links')
  await flushPromises()
  expect(wrapper.find('[data-testid=sr-qr-servers]').exists()).toBe(false)
  await wrapper.get('[data-testid=sr-show-qr-servers]').trigger('click')
  await flushPromises()
  const qr = wrapper.findComponent({ name: 'ShadowrocketQR' })
  expect(qr.props('address')).toBe(servers)
  expect(qr.props('kind')).toBe('servers')
})

it('presents the personal AWG compatibility notice only once and keeps profile errors visible', async () => {
  get.mockResolvedValueOnce({ success: true, obj: {
    servers: 'https://list.invalid/a', experimentalAWG: true,
    issues: ['personal:experimentalAWG', 'personal:wgOptions'],
  } })
  const wrapper = mountLinks('links')
  await flushPromises()
  expect(wrapper.text()).toContain(shadowrocketMessages.en.awgCompatibility)
  const details = wrapper.get('[data-testid=sr-link-issues]').text()
  expect(details).toContain(i18n.global.t('personalWG.title'))
  expect(details).toContain(i18n.global.t('sr.wgOptions'))
  expect(details).not.toContain(i18n.global.t('personalWG.experimentalAWG'))
})
