import { asList, asMap, strings, type Mapping } from './model'

// Only known PASS paths can be excluded statically. A mixed/dynamic group may
// choose another target, and UDP support can still change runtime routing.
export function passTarget(target: string, config: Mapping, seen = new Set<string>()): boolean {
  if (target === 'PASS') return true
  if (seen.has(target) || seen.size >= 64) return false
  const proxy = asList(config.proxies)
    .map(asMap)
    .find((value) => value.name === target)
  if (proxy) return proxy.type === 'pass'
  const group = asList(config['proxy-groups'])
    .map(asMap)
    .find((value) => value.name === target)
  if (
    !group ||
    group['include-all'] ||
    group['include-all-proxies'] ||
    group['include-all-providers'] ||
    strings(group.use).length
  )
    return false
  const members = strings(group.proxies)
  const visited = new Set(seen).add(target)
  return members.length > 0 && members.every((member) => passTarget(member, config, visited))
}
