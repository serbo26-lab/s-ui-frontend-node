import { expect, it } from 'vitest'
import { issueLocales } from './issueLocales'
import { localizeIssue } from './presentation'

it('localizes diagnostic templates while preserving appended user-defined names', () => {
  for (const [source, translations] of Object.entries(issueLocales)) {
    expect(translations).toHaveLength(4)
    for (const locale of ['ru', 'fa', 'vi', 'zhHans', 'zhHant']) {
      const suffix = source.endsWith(' ') || source.endsWith('#') ? 'Fixture Group' : ''
      const translated = localizeIssue({ level: 'warning', path: 'rules', message: source + suffix }, locale)
      expect(translated).not.toBe(source + suffix)
      expect(translated).not.toContain('undefined')
      if (suffix) expect(translated).toContain(suffix)
    }
    expect(localizeIssue({ level: 'warning', path: 'rules', message: source }, 'en')).toBe(source)
  }
})
