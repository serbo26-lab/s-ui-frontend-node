import { expect, it } from 'vitest'
import { editableGroupField, groupInclusionPatch, groupTypeDefaults, newGroupValue, setGroupMembers, supportsGroupForm } from './groupForm'
import { readConfig, setValue, type Value } from './model'

it('creates a subscription-backed group without a direct-only placeholder', () => {
  expect(newGroupValue('Media')).toEqual({ name: 'Media', type: 'select', 'include-all-proxies': true })
  expect(supportsGroupForm(newGroupValue('Media'))).toBe(true)
  expect(supportsGroupForm({ type: 'future-method', custom: true })).toBe(false)
})

it('fills only missing probe settings when selecting an automatic method', () => {
  expect(groupTypeDefaults({ type: 'select' }, 'url-test')).toEqual({ type: 'url-test', url: 'https://www.gstatic.com/generate_204', interval: 300 })
  expect(groupTypeDefaults({ url: 'https://example.test/check', interval: 0 }, 'fallback')).toEqual({ type: 'fallback' })
  expect(groupTypeDefaults({ url: '', interval: 10, tolerance: 50 }, 'select')).toEqual({ type: 'select' })
})

it('splits the combined inclusion flag only on editing, preserving the other effective source', () => {
  for (const key of ['include-all-proxies', 'include-all-providers'] as const) {
    const other = key === 'include-all-proxies' ? 'include-all-providers' : 'include-all-proxies'
    for (const enabled of [false, true]) {
      expect(groupInclusionPatch({ 'include-all': true }, key, enabled)).toEqual({ 'include-all': false, [other]: true, [key]: enabled })
    }
  }
  expect(groupInclusionPatch({ 'include-all': false }, 'include-all-proxies', true)).toEqual({ 'include-all-proxies': true })
})

it('keeps nonstandard existing values available to the generic additional editor', () => {
  for (const [key, value] of [['interval', '300'], ['proxies', { future: true }], ['use', ['source', 1]], ['include-all', 'true'], ['name', false]] as [string, Value][]) {
    expect(editableGroupField(key, value)).toBe(false)
  }
  expect(editableGroupField('use', [])).toBe(true)
  expect(editableGroupField('interval', 0)).toBe(true)
  expect(editableGroupField('include-all', false)).toBe(true)
})

it('edits individual YAML paths without rewriting untouched comments, members or extensions', () => {
  const source = '# retained\nproxy-groups:\n  - name: Media\n    type: select\n    proxies: [B, A] # order\n    include-all: true\n    future: &options {flag: false, count: 0}\ncopy: *options\n'
  let changed = source
  for (const [key, value] of Object.entries(groupTypeDefaults({ type: 'select' }, 'url-test'))) changed = setValue(changed, ['proxy-groups', 0, key], value)
  const group = (readConfig(changed)['proxy-groups'] as { [key: string]: Value }[])[0]!
  expect(group.proxies).toEqual(['B', 'A'])
  expect(group['include-all']).toBe(true)
  expect(group.future).toEqual({ flag: false, count: 0 })
  expect(changed).toContain('# retained')
  expect(changed).toContain('# order')
  expect(changed).toContain('&options')
  expect(changed).toContain('copy: *options')
})

it('preserves sequence metadata and surviving member nodes when changing selection order', () => {
  const source = 'proxy-groups:\n  - name: A\n    type: select\n    proxies: &members [LeafA, LeafB] # order\ncopy: *members\n'
  const changed = setGroupMembers(source, ['proxy-groups', 0, 'proxies'], ['LeafB', 'LeafC', 'LeafA'])
  expect(changed).toContain('&members')
  expect(changed).toContain('# order')
  expect(changed).toContain('copy: *members')
  expect(readConfig(changed).copy).toEqual(['LeafB', 'LeafC', 'LeafA'])
  expect(setGroupMembers(source, ['proxy-groups', 0, 'proxies'], ['LeafA', 'LeafB'])).toBe(source)
  expect(() => setGroupMembers(source, ['copy'], ['LeafC'])).toThrow('Alias-backed field')
})
