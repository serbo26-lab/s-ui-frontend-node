export interface NameFilter { mode: 'contains' | 'regex'; text: string; insensitive: boolean }
function escapeText(text: string): string { return text.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`).replaceAll('`', String.raw`\x60`) }
export function readNameFilter(value: string): NameFilter {
  const insensitive = value.startsWith('(?i)')
  const pattern = insensitive ? value.slice(4) : value
  const text = pattern.replace(/\\([.*+?^${}()|[\]\\])|\\x60/g, (value, escaped: string | undefined) => escaped ?? (value === String.raw`\x60` ? '`' : value))
  if (escapeText(text) === pattern) return { mode: 'contains', text, insensitive }
  return { mode: 'regex', text: value, insensitive: false }
}
export function writeNameFilter(value: NameFilter): string {
  if (!value.text) return ''
  if (value.mode === 'regex') return value.text
  return (value.insensitive ? '(?i)' : '') + escapeText(value.text)
}
