import { describe, expect, it } from 'vitest'

const styles = Object.values(import.meta.glob<string>('./**/*.css', { query: '?raw', import: 'default', eager: true })).join('\n')

describe('Nodes style dependencies', () => {
  it('defines every shared Nodes custom property used across the stylesheet modules', () => {
    const definitions = new Set([...styles.matchAll(/(--nodes-[\w-]+)\s*:/g)].map(match => match[1]))
    const references = [...styles.matchAll(/var\(\s*(--nodes-[\w-]+)/g)].map(match => match[1])
    expect(references.length).toBeGreaterThan(0)
    expect([...new Set(references.filter(name => !definitions.has(name)))]).toEqual([])
  })
})
