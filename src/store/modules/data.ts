import HttpUtils from '@/plugins/httputil'
import { clientConflict, clientWrite } from '@/plugins/clientSave'
import { deleteIfCurrent, resourceConflict, savedData, type SaveResult } from '@/plugins/saveResponse'
import { defineStore } from 'pinia'
import { push } from 'notivue'
import { i18n } from '@/locales'
import { Inbound } from '@/types/inbounds'
import { Client } from '@/types/clients'
import { Outbound } from '@/types/outbounds'
import { Srv } from '@/types/services'
import { Endpoint } from '@/types/endpoints'
import { Config } from '@/types/config'
import { tls } from '@/types/tls'
import { isProjectRelease } from '@/config/project'

import { DnsServer, dnsRule, logicalDnsRule } from '@/types/dns'
import { RuleRow, rule, logicalRule } from '@/types/rules'

// A route rule the way the panel stores it. The rule itself may be simple or
// logical, and an imported one carries only the keys it sets.
export type RouteRuleRow = RuleRow<Partial<rule & logicalRule>>
export type DnsRuleRow = RuleRow<Partial<dnsRule & logicalDnsRule>>
// A DNS server with the id of its row and the stamp of its content (see
// RuleRow).
export type DnsServerRow = DnsServer & { id: number, stamp: string }

function notifySave(object: string, action: string) {
  const actionName = action === deleteIfCurrent ? 'del' : action
  const objectName = ['tls', 'config'].includes(object) ? object : object.slice(0, -1)
  push.success({
    title: i18n.global.t('success'),
    duration: 5000,
    message: i18n.global.t('actions.' + actionName) + " " + i18n.global.t('objects.' + objectName)
  })
}

// Online tags, by kind. The backend marks each list `omitempty`, so a poll
// with nobody online answers with {} rather than three empty lists. Every
// reader guards accordingly.
export interface Onlines {
  inbound?: string[]
  outbound?: string[]
  user?: string[]
}

type ClientCounters = Required<Pick<Client, 'id' | 'createdAt' | 'up' | 'down' | 'onlineAt'>>

function loadQuery(changeStamp: string, lastLoad: number, withUsage: boolean) {
  if (!changeStamp) return lastLoad > 0 ? { lu: lastLoad } : {}
  return withUsage ? { changeStamp, clientUsage: 1 } : { changeStamp }
}

// Only the Clients page requests usage on status polls. Keep the existing
// objects so selections and open editors survive a counter update.
function applyClientUsage(clients: Client[], counters: ClientCounters[]) {
  const byId = new Map(counters.map(row => [row.id, row]))
  for (const client of clients) {
    const row = client.id && byId.get(client.id)
    if (!row || row.createdAt !== client.createdAt) continue
    client.up = row.up
    client.down = row.down
    client.onlineAt = row.onlineAt
  }
}

// A response to api/load can contain just the current runtime status.
export interface LoadedData {
  time?: number
  onlines?: Onlines
  maintenance?: boolean
  lastLog?: string
  subURI?: string
  os?: string
  enableTraffic?: boolean
  config?: Config
  // Identifies the stored config `config` was read from; sent back on a config
  // save so the server can refuse one made from a stale page.
  configStamp?: string
  changeStamp?: string
  clientUsage?: ClientCounters[]
  clients?: Client[]
  inbounds?: Inbound[]
  outbounds?: Outbound[]
  services?: Srv[]
  endpoints?: Endpoint[]
  tls?: tls[]
  rules?: RouteRuleRow[]
  dnsservers?: DnsServerRow[]
  dnsrules?: DnsRuleRow[]
}

// What api/checkUpdate answers with. The server caches the lookup and answers
// with an empty `latest` when GitHub could not be reached. `method` is how this
// installation can take the update: in place under systemd, by pulling the
// image under docker, or by hand from the shell.
export interface UpdateInfo {
  current: string
  latest: string
  url: string
  hasUpdate: boolean
  method: 'systemd' | 'docker' | 'manual'
}

// The duplicate-tag check works on any of the five lists without caring which
// one it was handed.
type Tagged = Inbound | Outbound | Srv | Endpoint | DnsServerRow

const Data = defineStore('Data', {
  state: () => ({ 
    lastLoad: 0,
    changeStamp: '',
    loadEpoch: 0,
    usageRequest: 0,
    usageApplied: 0,
    refreshPending: false,
    reloadItems: localStorage.getItem("reloadItems")?.split(',')?? <string[]>[],
    subURI: "",
    os: "",
    enableTraffic: false,
    // The core is stopped on purpose. Polled with the rest so every page can
    // say so, not just the one that turned it on.
    maintenance: false,
    // A newer release, looked up once per page load.
    update: <UpdateInfo | null>null,
    updateVisible: false,
    onlines: <Onlines>{inbound: [], outbound: [], user: []},
    config: <Config>{},
    configStamp: "",
    inbounds: <Inbound[]>[],
    outbounds: <Outbound[]>[],
    services: <Srv[]>[],
    endpoints: <Endpoint[]>[],
    clients: <Client[]>[],
    tlsConfigs: <tls[]>[],
    rules: <RouteRuleRow[]>[],
    dnsServers: <DnsServerRow[]>[],
    dnsRules: <DnsRuleRow[]>[],
  }),
  actions: {
    invalidateData() {
      this.loadEpoch++
      this.lastLoad = 0
      this.changeStamp = ''
      this.refreshPending = true
    },
    async loadData(withUsage = false) {
      const epoch = this.loadEpoch
      const usage = withUsage && this.changeStamp ? ++this.usageRequest : 0
      const query = loadQuery(this.changeStamp, this.lastLoad, withUsage)
      const msg = await HttpUtils.get<LoadedData>('api/load', query)
      if (epoch !== this.loadEpoch) return
      if (msg.success && msg.obj) {
        if (msg.obj.onlines) this.onlines = msg.obj.onlines
        this.maintenance = msg.obj.maintenance ?? false
        if (msg.obj.lastLog) {
          push.error({
            title: i18n.global.t('error.core'),
            duration: 5000,
            message: msg.obj.lastLog
          })
        }
        
        if (msg.obj.config) {
          // Only a full read advances the server cursor. Partial replies to
          // writes cannot account for changes to other resources.
          this.changeStamp = msg.obj.changeStamp ?? ''
          this.refreshPending = false
          this.setNewData(msg.obj)
        } else if (usage > this.usageApplied && msg.obj.clientUsage) {
          this.usageApplied = usage
          applyClientUsage(this.clients, msg.obj.clientUsage)
        }
      }
    },
    async checkUpdate() {
      const msg = await HttpUtils.get<UpdateInfo>('api/checkUpdate')
      this.update = msg.success && msg.obj?.hasUpdate && isProjectRelease(msg.obj.url) ? msg.obj : null
    },
    setNewData(data: LoadedData) {
      // Both a full read and a partial write reply supersede earlier reads.
      // Polls carrying only runtime status do not change this snapshot.
      this.loadEpoch++
      // A partial save response cannot replace a missing full read.
      if (!this.refreshPending) {
        if (data.time) this.lastLoad = data.time
        else if (!this.lastLoad) this.lastLoad = Math.floor(Date.now() / 1000)
      }
      if (data.subURI) this.subURI = data.subURI
      if (data.os) this.os = data.os
      // hasOwn, not truthiness: turning traffic accounting off sends false,
      // which the old test discarded, so the panel kept showing it as on until
      // the page was reloaded.
      if (Object.hasOwn(data, 'enableTraffic')) this.enableTraffic = data.enableTraffic ?? false
      if (data.config) this.config = data.config
      if (data.configStamp) this.configStamp = data.configStamp
      this.applyCollections(data)
    },
    // Omitted collections are unchanged. A present null clears the list.
    applyCollections(data: LoadedData) {
      if (Object.hasOwn(data, 'clients')) this.clients = data.clients ?? []
      if (Object.hasOwn(data, 'inbounds')) this.inbounds = data.inbounds ?? []
      if (Object.hasOwn(data, 'outbounds')) this.outbounds = data.outbounds ?? []
      if (Object.hasOwn(data, 'services')) this.services = data.services ?? []
      if (Object.hasOwn(data, 'endpoints')) this.endpoints = data.endpoints ?? []
      if (Object.hasOwn(data, 'tls')) this.tlsConfigs = data.tls ?? []
      if (Object.hasOwn(data, 'rules')) this.rules = data.rules ?? []
      if (Object.hasOwn(data, 'dnsservers')) this.dnsServers = data.dnsservers ?? []
      if (Object.hasOwn(data, 'dnsrules')) this.dnsRules = data.dnsrules ?? []
    },
    async loadInbounds(ids: number[]): Promise<Inbound[]> {
      const options = ids.length > 0 ? {id: ids.join(",")} : {}
      // A filtered read with no matches serializes the Go slice as null.
      const msg = await HttpUtils.get<{ inbounds: Inbound[] | null }>('api/inbounds', options, { timeout: 30_000 })
      const rows = msg.success ? msg.obj?.inbounds : null
      return Array.isArray(rows) ? rows : []
    },
    async loadInbound(id: number): Promise<Inbound | undefined> {
      if (!Number.isSafeInteger(id) || id <= 0) return
      const rows = await this.loadInbounds([id]).catch(() => undefined)
      const row = rows?.[0]
      return row?.id === id && row.type && row.tag ? row : undefined
    },
    async loadClients(id: number): Promise<Client | undefined> {
      if (!Number.isSafeInteger(id) || id <= 0) return
      const msg = await HttpUtils.get<{ clients: Client[] }>('api/clients', { id })
      const client = msg.success ? msg.obj?.clients?.[0] : undefined
      return client?.id === id && client.name ? client : undefined
    },
    async save (object: string, action: string, data: unknown, initUsers?: number[], configBase?: string): Promise<boolean> {
      const guarded = object === 'clients' && ['edit', 'editbulk', 'del', 'delbulk'].includes(action)
      const write = guarded ? clientWrite(action, data) : undefined
      if (guarded && !write) {
        push.error({ message: i18n.global.t('client.conflict') })
        this.invalidateData()
        return false
      }
      const routeImport = object === 'rules' && action === 'import'
      const postData = {
        object: object,
        action: action,
        data: write?.data ?? JSON.stringify(data, null, 2),
        clientBase: write?.clientBase,
        initUsers: initUsers?.join(',') ?? undefined,
        // A route import also writes rule sets and the optional final outbound.
        configBase: object === 'config' || routeImport
          ? configBase ?? this.configStamp : undefined,
        lu: this.lastLoad > 0 ? this.lastLoad : undefined,
      }
      const epoch = this.loadEpoch
      const msg = await HttpUtils.post<SaveResult<LoadedData>>('api/save', postData)
      if (!msg.success) {
        if (routeImport || [clientConflict, resourceConflict].includes(msg.msg)) {
          this.invalidateData()
          await this.loadData().catch(() => undefined)
        } else if (object === 'config' && !configBase) {
          this.invalidateData()
        } else if (['rules', 'dnsrules', 'dnsservers', 'config'].includes(object)) {
          await this.reloadPolicy(object)
        }
        return false
      }
      const updated = savedData(msg)
      if (updated) notifySave(object, action)
      if (!updated || epoch !== this.loadEpoch) {
        // A missing or late partial reply cannot safely update the list.
        // Another save or poll may already show a different row under the
        // same tag. Reconcile without replaying the committed write.
        this.invalidateData()
        await this.loadData().catch(() => undefined)
        return true
      }
      this.setNewData(updated)
      return true
    },
    // Refresh only the refused resource. A concurrent poll or write takes
    // precedence over this read. Unsaved fields live in useConfigDraft.
    async reloadPolicy(object: string) {
      const epoch = this.loadEpoch
      const msg = await HttpUtils.get<LoadedData>('api/' + object)
      if (!msg.success || !msg.obj || epoch !== this.loadEpoch) return
      if (object === 'config' && (!msg.obj.config || !msg.obj.configStamp)) return
      this.setNewData(msg.obj)
    },
    // Check duplicate client name
    checkClientName (id: number, newName: string): boolean {
      const oldName = id > 0 ? this.clients.findLast(i => i.id == id)?.name : null
      if (newName != oldName && this.clients.findIndex(c => c.name == newName) != -1) {
        push.error({
          message: i18n.global.t('error.dplData') + ": " + i18n.global.t('client.name')
        })
        return true
      }
      return false
    },
    // Check bulk client names
    checkBulkClientNames (names: string[]): boolean {
      const newNames = new Set(names)
      const oldNames = new Set(this.clients.map(c => c.name))
      const allNames = new Set([...oldNames, ...newNames])
      if (newNames.size != names.length || oldNames.size + newNames.size != allNames.size) {
        push.error({
          message: i18n.global.t('error.dplData') + ": " + i18n.global.t('client.name')
        })
        return true
      }
      return false
    },
    // check duplicate tag
    checkTag (object: string, id: number, tag: string): boolean {
      let objects: Tagged[]
      switch (object) {
        case 'inbound':
          objects = this.inbounds
          break
        case 'outbound':
          objects = this.outbounds
          break
        case 'service':
          objects = this.services
          break
        case 'endpoint':
          objects = this.endpoints
          break
        case 'dnsserver':
          objects = this.dnsServers
          break
        default:
          return false
      }
      const oldObject = id > 0 ? objects.findLast(i => i.id == id) : null
      if (tag != oldObject?.tag && objects.findIndex(i => i.tag == tag) != -1) {
        push.error({
          message: i18n.global.t('error.dplData') + ": " + i18n.global.t('objects.tag')
        })
        return true
      }
      return false
    },
  }
})

export default Data
