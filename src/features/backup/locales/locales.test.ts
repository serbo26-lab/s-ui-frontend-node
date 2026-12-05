import { expect, it } from 'vitest'
import { i18n, languages } from '@/locales'
import { backupMessages } from './index'

function flatten(value: object, prefix = ''): Record<string, string> {
  return Object.fromEntries(Object.entries(value).flatMap(([key, item]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof item === 'string' ? [[path, item]] : Object.entries(flatten(item, path))
  }))
}

it('provides export terms and original panel links in every supported language', () => {
  const expected = flatten(backupMessages.en)
  expect(Object.keys(backupMessages).sort()).toEqual(languages.map(item => item.value).sort())
  for (const locale of Object.keys(backupMessages) as (keyof typeof backupMessages)[]) {
    const messages = flatten(backupMessages[locale])
    expect(Object.keys(messages).sort()).toEqual(Object.keys(expected).sort())
    for (const [key, value] of Object.entries(messages)) {
      expect(i18n.global.te(key, locale), `${locale}: ${key}`).toBe(true)
      expect(value.trim()).not.toBe('')
      const translated = i18n.global.t(key, { version: '1.6.10' }, { locale })
      expect(translated, `${locale}: ${key}`).not.toBe(key)
      expect(translated).not.toContain('@:')
      expect(translated).not.toContain('\uFFFD')
      if (value.startsWith('@:')) expect(i18n.global.te(value.slice(2), locale), value).toBe(true)
    }
  }
})
