import type { Issue } from './model'

export type Report = (level: Issue['level'], path: string, message: string) => void

export function scalarText(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return fallback
}

// Iterative traversal keeps a long administrator-defined chain off the JS stack.
export function dependencyCycles(edges: Map<string, string[]>): string[][] {
  const done = new Set<string>()
  const active = new Map<string, number>()
  const cycles: string[][] = []
  for (const root of edges.keys()) {
    if (done.has(root)) continue
    const stack = [{ name: root, next: 0 }]
    active.set(root, 0)
    while (stack.length) {
      const frame = stack.at(-1)!
      const targets = edges.get(frame.name) ?? []
      const target = targets[frame.next++]
      if (target === undefined) {
        active.delete(frame.name)
        done.add(frame.name)
        stack.pop()
        continue
      }
      if (!edges.has(target) || done.has(target)) continue
      const start = active.get(target)
      if (start !== undefined) {
        cycles.push([...stack.slice(start).map(x => x.name), target])
        continue
      }
      active.set(target, stack.length)
      stack.push({ name: target, next: 0 })
    }
  }
  return cycles
}
