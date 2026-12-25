import { defineStore } from 'pinia'
import HttpUtils from '@/plugins/httputil'
import { savedData, type SaveResult } from '@/plugins/saveResponse'
import type {
  NodesBundle,
  NodeAgentUpdate,
  NodeRecord,
  NodeTemplate,
  NodeInbound,
  NodeInstallation,
  NodeJob,
  ResourceBundle,
  NodeProvisionRequest,
  NodeTLSProfile,
} from '@/features/nodes/types/nodes'
import { push } from 'notivue'
import { i18n } from '@/locales'
import type { NodeConfiguration, NodeConfigurationSave } from '@/features/nodes/types/nodeConfiguration'

let requestSession = 0
export function invalidateNodesRequests() {
  requestSession++
}

// Remote objects have their own store and API. They never enter Data.inbounds.
export default defineStore('Nodes', {
  state: () => ({
    nodes: [] as NodeRecord[],
    agentupdates: [] as NodeAgentUpdate[],
    templates: [] as NodeTemplate[],
    tlsProfiles: [] as NodeTLSProfile[],
    inbounds: [] as NodeInbound[],
    installations: [] as NodeInstallation[],
    nodejobs: [] as NodeJob[],
    loaded: false,
    loading: false,
    failed: false,
    lastSaveError: '',
    writeEpoch: 0,
    writes: 0,
    nodeaccess: [] as NonNullable<NodesBundle['nodeaccess']>,
    resources: { dnsprofiles: [], domains: [], certificates: [], dnsrecords: [] } as ResourceBundle,
    resourcesLoading: false,
    resourcesFailed: false,
  }),
  actions: {
    async saveConfiguration(payload: NodeConfigurationSave): Promise<NodeConfiguration | undefined> {
      this.writeEpoch++
      this.writes++
      this.lastSaveError = ''
      const session = requestSession
      let saved: NodeConfiguration | undefined
      try {
        const result = await HttpUtils.post<NodeConfiguration>('api/node-configuration', {
          data: JSON.stringify(payload),
        })
        if (session !== requestSession) return
        if (result.success) saved = result.obj
        else this.lastSaveError = result.msg
      } catch {
        if (session === requestSession) this.lastSaveError = i18n.global.t('nodes.saveFailed')
      } finally {
        if (session === requestSession) this.writes = Math.max(0, this.writes - 1)
      }
      if (session !== requestSession) return
      if (saved) await this.refreshAfterProvision(session)
      return session === requestSession ? saved : undefined
    },
    async updateAgent(offer: NodeAgentUpdate, requestKey: string): Promise<boolean> {
      return this.hostOperation('api/node-agent-update', {
        node_id: offer.node_id,
        expected_generation: offer.expected_generation,
        target_digest: offer.target_digest,
        request_key: requestKey,
      })
    },
    async rebootNode(offer: NodeAgentUpdate, requestKey: string): Promise<boolean> {
      return this.hostOperation('api/node-reboot', {
        node_id: offer.node_id,
        expected_generation: offer.expected_generation,
        request_key: requestKey,
      })
    },
    async saveWebsite(node: NodeRecord, enabled: boolean): Promise<boolean> {
      return this.hostOperation('api/node-website', {
        node_id: node.id,
        expected_version: node.settings_version,
        expected_generation: node.management_generation,
        enabled,
      }, 300000)
    },
    async hostOperation(endpoint: string, payload: Record<string, unknown>, timeout?: number): Promise<boolean> {
      this.writeEpoch++
      this.writes++
      this.lastSaveError = ''
      const session = requestSession
      let success = false
      try {
        const data = { data: JSON.stringify(payload) }
        const result = timeout
          ? await HttpUtils.post(endpoint, data, { timeout })
          : await HttpUtils.post(endpoint, data)
        if (session !== requestSession) return false
        success = result.success
        if (!success) this.lastSaveError = result.msg
      } catch {
        if (session === requestSession) this.lastSaveError = i18n.global.t('nodes.saveFailed')
      } finally {
        if (session === requestSession) this.writes = Math.max(0, this.writes - 1)
      }
      if (session !== requestSession) return false
      await this.refreshAfterProvision(session)
      return success
    },
    async provision(request: NodeProvisionRequest): Promise<NodeJob | undefined> {
      this.writeEpoch++
      this.writes++
      this.lastSaveError = ''
      const session = requestSession
      let job: NodeJob | undefined
      try {
        const result = await HttpUtils.post<NodeJob>('api/node-provision', { data: JSON.stringify(request) })
        if (session !== requestSession) return
        if (result.success) job = result.obj
        else this.lastSaveError = result.msg
      } catch {
        if (session !== requestSession) return
        this.lastSaveError = i18n.global.t('nodes.saveFailed')
      } finally {
        if (session === requestSession) this.writes = Math.max(0, this.writes - 1)
      }
      if (session !== requestSession) return
      await this.refreshAfterProvision(session)
      return session === requestSession ? job : undefined
    },
    async refreshAfterProvision(session: number) {
      const epoch = this.writeEpoch
      try {
        const bundle = await HttpUtils.get<NodesBundle>('api/nodes')
        if (session !== requestSession || epoch !== this.writeEpoch || this.writes) return
        if (bundle.success) this.setBundle(bundle.obj)
        else this.failed = true
      } catch {
        if (session === requestSession) this.failed = true
      }
    },
    setBundle(bundle: NodesBundle) {
      if (!Array.isArray(bundle?.nodes) || !Array.isArray(bundle.nodetemplates) || !Array.isArray(bundle.nodeinbounds)) {
        this.failed = true
        return
      }
      this.agentupdates = bundle.agentupdates ?? []
      this.nodes = bundle.nodes
      this.templates = bundle.nodetemplates
      this.tlsProfiles = bundle.tls_profiles ?? []
      this.inbounds = bundle.nodeinbounds
      this.installations = bundle.installations ?? []
      this.nodejobs = bundle.nodejobs ?? []
      this.nodeaccess = bundle.nodeaccess ?? []
      this.loaded = true
      this.failed = false
    },
    async load() {
      if (this.loading || this.writes > 0) return
      const epoch = this.writeEpoch
      const session = requestSession
      this.loading = true
      try {
        const msg = await HttpUtils.get<NodesBundle>('api/nodes')
        if (session === requestSession && epoch === this.writeEpoch && !this.writes) {
          if (msg.success) this.setBundle(msg.obj)
          else this.failed = true
        }
      } catch {
        if (session === requestSession && epoch === this.writeEpoch) this.failed = true
      } finally {
        if (session === requestSession) this.loading = false
      }
    },
    async save(object: 'nodes' | 'nodetemplates', action: string, data: unknown) {
      return this.saveBundle('api/save', { object, action, data: JSON.stringify(data) })
    },
    async saveGroups(nodeId: number, revision: number, groups: string[], warpOnlyGroups?: string[]) {
      return this.saveBundle('api/node-groups', { data: JSON.stringify({
        node_id: nodeId, expected_revision: revision, groups, warp_only_groups: warpOnlyGroups,
      }) })
    },
    async saveBundle(endpoint: string, payload: Record<string, unknown>) {
      this.lastSaveError = ''
      this.writeEpoch++
      this.writes++
      const session = requestSession
      try {
        const msg = await HttpUtils.post<SaveResult<NodesBundle>>(endpoint, payload)
        if (session !== requestSession) return false
        if (!msg.success) {
          this.lastSaveError = msg.msg
          return false
        }
        const updated = savedData(msg)
        if (updated) {
          this.setBundle(updated)
          push.success({ message: i18n.global.t('nodes.saved') })
          return true
        }
      } catch {
        if (session === requestSession) this.lastSaveError = i18n.global.t('nodes.saveFailed')
        return false
      } finally {
        if (session === requestSession) this.writes = Math.max(0, this.writes - 1)
      }
      // Allow the GET after releasing the write counter. Keep the existing
      // bundle and offer a retry of the read when the refresh is unavailable.
      await this.refreshAfterProvision(session)
      return session === requestSession
    },
    async loadResources() {
      if (this.resourcesLoading || this.writes) return
      const session = requestSession,
        epoch = this.writeEpoch
      this.resourcesLoading = true
      try {
        const r = await HttpUtils.get<ResourceBundle>('api/node-resources')
        if (session === requestSession && epoch === this.writeEpoch) {
          if (r.success) {
            this.resources = r.obj
            this.resourcesFailed = false
          } else this.resourcesFailed = true
        }
      } catch {
        if (session === requestSession) this.resourcesFailed = true
      } finally {
        if (session === requestSession) this.resourcesLoading = false
      }
    },
    async resource(resource: string, action: string, data: unknown) {
      this.writes++
      this.writeEpoch++
      const session = requestSession
      this.lastSaveError = ''
      let success = false
      try {
        const r = await HttpUtils.post<ResourceBundle>('api/node-resource', {
          resource,
          action,
          data: JSON.stringify(data),
        })
        if (session === requestSession) {
          success = r.success
          if (!success) this.lastSaveError = r.msg
          else if (r.obj?.dnsprofiles) {
            this.resources = r.obj
            this.resourcesFailed = false
          }
        }
      } catch {
        if (session === requestSession) this.lastSaveError = i18n.global.t('nodes.saveFailed')
      } finally {
        if (session === requestSession) this.writes = Math.max(0, this.writes - 1)
      }
      if (success && session === requestSession) await this.loadResources()
      return success
    },
  },
})
