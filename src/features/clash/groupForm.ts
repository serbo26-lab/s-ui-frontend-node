import { isSeq } from 'yaml'
import { asList, asMap, checkEditablePath, edit, getValue, groupTypes, readConfig, setValue, type Mapping, type Path, type Value } from './model'
import { scalarText } from './validationUtils'

const textFields = new Set(['name', 'type', 'url', 'filter', 'exclude-filter', 'strategy'])
const numberFields = new Set(['interval', 'tolerance'])
const listFields = new Set(['proxies', 'use'])
const flagFields = new Set(['include-all', 'include-all-proxies', 'include-all-providers'])

export function editableGroupField(key: string, value: Value | undefined): boolean {
  if (textFields.has(key)) return value === undefined || typeof value === 'string'
  if (numberFields.has(key)) return value === undefined || typeof value === 'number'
  if (listFields.has(key)) return value === undefined || (Array.isArray(value) && value.every(item => typeof item === 'string'))
  if (flagFields.has(key)) return value === undefined || typeof value === 'boolean'
  return false
}

export function supportsGroupForm(value: Value): boolean {
  return groupTypes.includes(scalarText(asMap(value).type))
}

export function groupTypeDefaults(group: Mapping, type: string): Mapping {
  const patch: Mapping = { type }
  if (['url-test', 'fallback', 'load-balance'].includes(type)) {
    if (group.url === undefined) patch.url = 'https://www.gstatic.com/generate_204'
    if (group.interval === undefined) patch.interval = 300
  }
  return patch
}

// include-all is shorthand for both switches. Expand it only on an explicit edit.
export function groupInclusionPatch(group: Mapping, key: 'include-all-proxies' | 'include-all-providers', enabled: boolean): Mapping {
  if (group['include-all'] !== true) return { [key]: enabled }
  const other = key === 'include-all-proxies' ? 'include-all-providers' : 'include-all-proxies'
  return { 'include-all': false, [other]: true, [key]: enabled }
}

export function newGroupValue(name: string): Mapping {
  return { name, type: 'select', 'include-all-proxies': true }
}

export function setGroupMembers(source: string, path: Path, members: string[]): string {
  const previous = getValue(readConfig(source), path)
  if (previous === undefined) return setValue(source, path, members)
  if (JSON.stringify(previous) === JSON.stringify(members)) return source
  const names = asList(previous)
  return edit(source, doc => {
    checkEditablePath(doc, path)
    const sequence = doc.getIn(path, true)
    if (!isSeq(sequence)) throw new Error('Expected a member list')
    const nodes = sequence.items.slice(), used = new Set<number>()
    sequence.items = members.map(name => {
      const index = names.findIndex((value, i) => value === name && !used.has(i))
      if (index < 0) return doc.createNode(name)
      used.add(index)
      return nodes[index]!
    })
  })
}
