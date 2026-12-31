import { expect, it } from 'vitest'
import { i18n, languages } from './index'
import changeLog from './changeLog.json'
import endpointForms from './endpointForms.json'
import formOptions from './formOptions.json'

function verifyMessages(lang: typeof languages[number]['value'], entries: object, prefix: string) {
  for (const [key, value] of Object.entries(entries)) {
    const path = prefix ? prefix + '.' + key : key
    if (typeof value === 'string') {
      expect(value.trim()).not.toBe('')
      expect(i18n.global.te(path, lang), path).toBe(true)
      expect(i18n.global.t(path, { message: 'test' }, { locale: lang })).toBe(value.replace('{message}', 'test'))
    } else verifyMessages(lang, value, path)
  }
}

it.each(languages)('adds log and endpoint form translations without replacing sibling fields in $value', ({ value }) => {
  verifyMessages(value, changeLog[value], '')
  verifyMessages(value, endpointForms[value].import, 'endpoint.import')
  verifyMessages(value, endpointForms[value].openvpn, 'types.openvpn')
  const { optionsOf, ...fields } = formOptions[value]
  verifyMessages(value, fields, '')
  expect(i18n.global.t('optionsOf', { name: 'TLS' }, { locale: value })).toBe(optionsOf.replace('{name}', 'TLS'))
  const existing = [
    'actions.edit', 'admin.changes', 'setting.trafficAge', 'setting.appImport',
    'types.openvpn.server', 'types.openvpn.tls.verifyClient', 'dns.server',
  ]
  for (const key of existing) expect(i18n.global.te(key, value), key).toBe(true)
})
