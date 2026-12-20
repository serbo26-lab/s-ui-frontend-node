import { expect, it } from 'vitest'
import { i18n, languages } from './index'

it.each(languages)('localizes client and QR actions alongside WARP in $value', ({ value }) => {
  const keys = [
    'trafficActions.resetConfirm', 'trafficActions.ageInvalid', 'trafficActions.ageConfirm',
    'trafficActions.enableEligible', 'client.name', 'client.local', 'client.scanOnly', 'client.invalidSubscription',
    'client.conflict', 'client.loadFailed', 'nodes.retry', 'warp.errors.rate_limited',
  ]
  for (const key of keys) {
    expect(i18n.global.te(key, value), key).toBe(true)
    const text = i18n.global.t(key, {}, { locale: value })
    expect(text.trim()).not.toBe('')
    expect(text).not.toBe(key)
  }
})
