type Fields = Record<string, unknown>

// The options of a rule that its form has no input for. An edit would drop them
// otherwise, be it only of the name. They belong to the action, and go with it
// when another one is chosen. `stored` is the rule as it was opened, `options`
// are the keys an action may have and `inputs` those the form has an input for,
// by action. In a logical rule everything next to its rules belongs to the
// action.
export function hiddenOptions(stored: Fields, action: string | undefined, options: string[], inputs: Record<string, string[]>): Fields {
  if ((stored.action ?? 'route') !== action) return {}
  const own = new Set(['type', 'mode', 'rules', 'invert', 'action', ...(inputs[action ?? ''] ?? [])])
  return Object.fromEntries(Object.entries(stored).filter(([key]) =>
    !own.has(key) && (stored.type === 'logical' || options.includes(key))))
}

// The two editors hold simple conditions in their first row and display
// action properties separately. Keep the saved snapshot independent.
export function readRule(data: string, actions: string[]) {
  const saved: Fields = JSON.parse(data)
  const rule = structuredClone(saved)
  rule.action ??= 'route'
  if (rule.type === 'logical') {
    rule.mode ??= 'and'
    if (!Array.isArray(rule.rules) || rule.rules.length === 0) rule.rules = [{}]
    return { saved, draft: rule }
  }
  const conditions: Fields = {}
  const draft: Fields = { type: 'simple', mode: 'and', rules: [conditions] }
  for (const [key, value] of Object.entries(rule)) {
    if (actions.includes(key)) draft[key] = value
    else conditions[key] = value
  }
  return { saved, draft }
}

interface RuleDraft {
  action?: string
  invert?: boolean
  type: string
  mode: string
  rules: object[]
}

export function writeRule(draft: RuleDraft, stored: Fields, keys: string[], inputs: Record<string, string[]>, options: Fields): Fields {
  const { action, invert, type, mode, rules } = draft
  const fields = { ...hiddenOptions(stored, action, keys, inputs), action, invert: invert || undefined, ...options }
  if (type === 'simple') return { ...rules[0], ...fields }
  return { ...fields, type: 'logical', mode, rules }
}

interface DnsOptions {
  disable_cache?: boolean
  client_subnet?: string
  rewrite_ttl?: number
}

export function dnsOptions({ disable_cache, client_subnet, rewrite_ttl }: DnsOptions) {
  return {
    disable_cache: disable_cache || undefined,
    client_subnet: client_subnet || undefined,
    rewrite_ttl: rewrite_ttl != null && rewrite_ttl >= 0 ? rewrite_ttl : undefined,
  }
}

export function rejectOptions({ method, no_drop }: { method?: string, no_drop?: boolean }) {
  return { method: method || undefined, no_drop: no_drop || undefined }
}
