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
  it.each(['file:///tmp', 'http://user@x.test', 'http://[::]', 'https://test:0', 'http://x.test/?test', 'https://x.test/#anchor'])('rejects %s', (subURI) => {
    expect(previewBase({ ...defaults, subURI })).toBe('')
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

function mountLinks() {
  i18n.global.locale.value = 'en'
  return mount(ShadowrocketLinks, {
    props: { clientId: 7 },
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
  it('keeps copying available for long URLs and explains omissions', async () => {
    get.mockResolvedValueOnce({ success: true, obj: {
      servers: 'https://example.invalid/' + 'a'.repeat(2300), count: 1, issues: ['warp:chain'],
    } })
    const wrapper = mountLinks()
    await flushPromises()
    expect(wrapper.text()).toContain(shadowrocketMessages.en.chain)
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
    expect(writeText.mock.calls).toEqual([[servers], [rules]])
  } finally {
    clipboard.mockRestore()
  }
})
