import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { i18n } from '@/locales'
import Http from '@/plugins/httputil'
import api from '@/plugins/api'
import CompatibleBackup from './CompatibleBackup.vue'
import type { CompatibilityReport } from '../types'

vi.mock('@/plugins/httputil', () => ({ default: { get: vi.fn() } }))
vi.mock('@/plugins/api', () => ({ default: { get: vi.fn() } }))
vi.mock('notivue', () => ({ push: { error: vi.fn() } }))

let report: CompatibilityReport
beforeEach(() => {
  vi.clearAllMocks()
  report = { version: '1.6.11', omitted: [{ code: 'extension', table: 'nodes', count: 2 }], warnings: [], errors: [], confirmation: 'fixture-confirmation' }
  vi.mocked(Http.get).mockResolvedValue({ success: true, msg: '', obj: report })
})
afterEach(() => vi.restoreAllMocks())

function open() {
  return mount(CompatibleBackup, {
    props: { exclude: ['stats', 'changes'], disabled: false },
    global: { plugins: [i18n], renderStubDefaultSlot: true, stubs: {
      VBtn: { props: ['disabled', 'loading'], template: '<button :disabled="disabled || loading"><slot/></button>' },
      VDialog: true, VCard: true, VCardTitle: true, VCardText: true, VCardActions: true,
      VSpacer: true, VDivider: true, VAlert: { props: ['text'], template: '<p>{{text}}</p>' },
      VTable: { template: '<table><slot/></table>' },
    } },
  })
}

it('blocks unsupported exports while leaving normal backup outside this component', async () => {
  report.errors = [{ code: 'unsupported_config', table: 'inbounds', id: 7, field: 'options' }]
  const wrapper = open()
  await wrapper.find('button').trigger('click')
  await flushPromises()
  expect(Http.get).toHaveBeenCalledWith('api/getdb', { format: 'sui-report', exclude: 'stats,changes' })
  expect(wrapper.text()).toContain(i18n.global.t('backupCompatibility.codes.unsupported_config'))
  const download = wrapper.findAll('button').at(-1)!
  expect(download.attributes('disabled')).toBeDefined()
  await download.trigger('click')
  expect(api.get).not.toHaveBeenCalled()
  wrapper.unmount()
})

it('requires a new review if download returns a changed report', async () => {
  const changed = { ...report, confirmation: 'fixture-new-confirmation', omitted: [...report.omitted, { code: 'client_protocol', table: 'clients', id: 3 }] }
  vi.mocked(api.get).mockResolvedValue({ headers: { 'content-type': 'application/json' }, data: { text: async () => JSON.stringify({ success: true, obj: changed }) } })
  const wrapper = open()
  await wrapper.find('button').trigger('click')
  await flushPromises()
  await wrapper.findAll('button').at(-1)!.trigger('click')
  await flushPromises()
  expect(api.get).toHaveBeenCalledWith('api/getdb', expect.objectContaining({ params: { format: 'sui', exclude: 'stats,changes', confirm: 'fixture-confirmation' } }))
  expect(wrapper.text()).toContain(i18n.global.t('backupCompatibility.codes.client_protocol'))
  wrapper.unmount()
})

it('identifies clients losing their node routes and distinguishes the remaining count', async () => {
  const field = 'node_access_without_enabled_local_inbound'
  report.omitted.push(
    { code: 'extension', table: 'clients', field, id: 27 },
    { code: 'extension', table: 'clients', field, count: 4 },
    { code: 'missing_inbound', table: 'clients', field: 'inbounds', id: 20 },
  )
  const wrapper = open()
  await wrapper.find('button').trigger('click')
  await flushPromises()
  const rows = wrapper.findAll('tr').map(row => row.text())
  expect(rows[1]).toContain('#27')
  expect(rows[1]).toContain(i18n.global.t('backupCompatibility.lostNodeAccess'))
  expect(rows[2]).toContain(i18n.global.t('backupCompatibility.additionalClients'))
  expect(rows[2]).toContain('4')
  expect(rows[3]).toContain('inbounds')
  expect(wrapper.text()).not.toContain(field)
  wrapper.unmount()
})
