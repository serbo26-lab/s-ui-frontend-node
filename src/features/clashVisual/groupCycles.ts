import { asList, asMap, strings, type Mapping } from './model'
import { dependencyCycles } from './validationUtils'

function explicitMembers(config: Mapping, supportAll: boolean) {
  const edges = new Map<string, string[]>()
  for (const entry of asList(config['proxy-groups'])) {
    const group = asMap(entry)
    const name = group.name
    if (typeof name !== 'string' || !name) continue
    // Only the server can apply Mihomo's regexp2 exclusions exactly.
    if (group['exclude-filter']) continue
    const members = strings(group.proxies).filter(
      (member) => !supportAll || member.toLowerCase() !== 'all',
    )
    edges.set(name, (edges.get(name) ?? []).concat(members))
  }
  return edges
}

// The raw editor accepts legacy templates and client-specific targets. Limit
// this check to explicit references which introduce a cycle in this edit.
export function newGroupCycle(before: Mapping, after: Mapping, supportAll: boolean) {
  const cycles = dependencyCycles(explicitMembers(after, supportAll))
  if (!cycles.length) return
  const previous = explicitMembers(before, supportAll)
  return cycles.find((path) =>
    path.some((name, i) => i > 0 && !previous.get(path[i - 1]!)?.includes(name)),
  )
}
