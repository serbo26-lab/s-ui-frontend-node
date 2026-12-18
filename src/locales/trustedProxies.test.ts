import { expect, it } from 'vitest'
import { i18n, languages } from './index'

it.each(languages)('localizes panel proxy trust without losing existing settings in $value', ({ value }) => {
  const { te, t } = i18n.global
  for (const key of ['setting.webUri', 'setting.trustedProxies', 'setting.trustedProxiesHint']) {
    expect(te(key, value)).toBe(true)
  }
  const hint = t('setting.trustedProxiesHint', {}, { locale: value })
  expect(hint).toContain('X-Forwarded-For')
  expect(hint).toContain('X-Forwarded-Proto')
})
