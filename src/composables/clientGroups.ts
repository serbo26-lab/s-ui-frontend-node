import { i18n } from '@/locales'

// Group names are exact identifiers. HTML collapses spaces and a real group
// can be named like a translated filter option. Quote only ambiguous labels.
export function groupLabel(value: string) {
  const none = i18n.global.t('none')
  if (!value) return none
  if (value !== none && value !== i18n.global.t('all') &&
      !value.startsWith('"') && value === value.trim() && !/ {2}|[^\S ]/u.test(value)) return value
  return JSON.stringify(value).replaceAll('␠', String.raw`\u2420`).replace(/\s/gu, char =>
    char === ' ' ? '␠' : String.raw`\u${char.codePointAt(0)?.toString(16).padStart(4, '0')}`)
}

export function groupOption(value: string) {
  return { title: groupLabel(value), value }
}
