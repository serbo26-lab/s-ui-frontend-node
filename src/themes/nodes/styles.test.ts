/// <reference types="node" />
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const directory = join(process.cwd(), 'src/themes/nodes')
const styles = readdirSync(directory, { recursive: true, encoding: 'utf8' }).filter((name): name is string => typeof name === 'string' && name.endsWith('.css'))
  .map(name => readFileSync(join(directory, name), 'utf8')).join('\n')

describe('Nodes style dependencies', () => {
  it('defines every shared Nodes custom property used across the stylesheet modules', () => {
    const definitions = new Set([...styles.matchAll(/(--nodes-[\w-]+)\s*:/g)].map(match => match[1]))
    const references = [...styles.matchAll(/var\(\s*(--nodes-[\w-]+)/g)].map(match => match[1])
    expect(references.length).toBeGreaterThan(0)
    expect([...new Set(references.filter(name => !definitions.has(name)))]).toEqual([])
  })
})
