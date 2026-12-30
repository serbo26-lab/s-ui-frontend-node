import { ref, onScopeDispose } from 'vue'
import HttpUtils from '@/plugins/httputil'
import type { Finding } from './checks'
import { regexTypes } from './logical'
import {
  asList,
  asMap,
  parseChildren,
  parseCondition,
  parseRule,
  ruleLists,
  logicalTypes,
  type Condition,
  type Mapping,
  type Path,
} from './model'

interface Expression {
  pattern: string
  filter: boolean
  path: Path
  label: string
}

function expressions(config: Mapping) {
  const out: Expression[] = []
  function visit(item: Condition | undefined, path: Path, prefix = '') {
    if (!item) return
    if (regexTypes.has(item.type)) {
      // ParseRulePayload trims each comma-delimited field before joining the pattern.
      const pattern = item.value
        .split(',')
        .map((x) => x.trim())
        .join(',')
      out.push({ path, label: prefix + item.type, pattern, filter: false })
    }
    for (const child of item.children) visit(child, path, prefix)
  }
  for (const list of ruleLists(config)) {
    list.rules.forEach((line, index) => {
      if (typeof line !== 'string' || !line.toUpperCase().includes('-REGEX')) return
      const { type, value } = parseRule(line)
      const path = [...list.path, index]
      if (type === 'SUB-RULE') visit(parseCondition(value), path)
      else
        visit(
          {
            type,
            value,
            children: logicalTypes.includes(type) ? (parseChildren(value) ?? []) : [],
          },
          path,
        )
    })
  }
  for (const [name, entry] of Object.entries(asMap(config['rule-providers']))) {
    const provider = asMap(entry)
    if (provider.behavior !== 'classical') continue
    asList(provider.payload).forEach((line, index) => {
      if (typeof line === 'string' && line.toUpperCase().includes('-REGEX'))
        visit(
          parseCondition('(' + line.trim() + ')'),
          ['rule-providers', name],
          'payload #' + (index + 1) + ' · ',
        )
    })
  }
  asList(config['proxy-groups']).forEach((group, index) => {
    for (const key of ['filter', 'exclude-filter']) {
      const value = asMap(group)[key]
      if (typeof value !== 'string') continue
      for (const pattern of value.split(String.fromCodePoint(96))) {
        if (pattern) out.push({ path: ['proxy-groups', index], label: key, pattern, filter: true })
      }
    }
  })
  return out
}

function changedExpressions(after: Mapping, before?: Mapping) {
  const counts = new Map<string, number>()
  const key = (e: Expression) => JSON.stringify([e.path[0], e.filter, e.pattern])
  if (before) for (const e of expressions(before)) counts.set(key(e), (counts.get(key(e)) ?? 0) + 1)
  return expressions(after).filter((e) => {
    const count = counts.get(key(e)) ?? 0
    if (!count) return true
    counts.set(key(e), count - 1)
    return false
  })
}

async function compile(items: Expression[], signal: AbortSignal) {
  const errors: Finding[] = []
  for (let start = 0; start < items.length; start += 256) {
    signal.throwIfAborted()
    const batch = items.slice(start, start + 256)
    const patterns = batch.map(({ pattern, filter }) => ({ pattern, filter }))
    const res = await HttpUtils.post<number[]>(
      'api/clash/regex',
      { patterns: JSON.stringify(patterns) },
      { signal, timeout: 10000 },
    )
    if (!res.success || !Array.isArray(res.obj)) throw new Error('regexUnavailable')
    for (const index of res.obj) {
      const item = batch[index]
      if (!Number.isInteger(index) || !item) throw new Error('regexUnavailable')
      errors.push({
        level: 'error',
        term: 'invalidRegex',
        path: item.path,
        detail: ' · ' + item.label + ' · ' + item.pattern,
      })
    }
  }
  return errors
}

// A result belongs to one draft. Ignore outstanding replies when the editor closes.
export function useRegexValidation() {
  const validating = ref(false)
  let pending: AbortController | undefined
  function cancel() {
    pending?.abort()
    pending = undefined
    validating.value = false
  }
  onScopeDispose(cancel)
  function validate(
    after: Mapping,
    before: Mapping | undefined,
    done: (errors: Finding[]) => void,
  ) {
    cancel()
    const items = changedExpressions(after, before)
    if (!items.length) return done([])
    const request = new AbortController()
    pending = request
    validating.value = true
    const finish = (errors: Finding[]) => {
      if (pending !== request) return
      pending = undefined
      validating.value = false
      done(errors)
    }
    compile(items, request.signal).then(finish, () =>
      finish([{ level: 'error', term: 'regexUnavailable', path: [], detail: '' }]),
    )
  }
  return { validate, validating, cancel }
}
