import type { Client } from '@/types/clients'

export type ClientFilter = {
  state: string
  group: string | null
  text: string
}

export function filterClients<T extends Client>(clients: T[], filter: ClientFilter | undefined, online: string[] = []): T[] {
  if (!filter) return clients
  const text = filter.text.toLowerCase()
  const names = new Set(online)
  return clients.filter(c => {
    if (filter.group !== null && c.group !== filter.group) return false
    if (text && ![c.name, c.desc].some(field => field?.toLowerCase().includes(text))) return false
    switch (filter.state) {
      case 'disable': return !c.enable
      case 'expired': return c.expiry > 0 && c.expiry < Date.now() / 1000
      case 'online': return names.has(c.name)
      default: return true
    }
  })
}
