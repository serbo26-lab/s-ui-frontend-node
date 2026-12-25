<template>
  <v-dialog
    transition="dialog-bottom-transition"
    width="400"
  >
    <v-card
      id="qrcode-modal"
      class="rounded-lg"
      :loading="loadingRecord"
    >
      <v-card-title>
        <v-row>
          <v-col>{{ $t('a11y.qrCode') }}</v-col>
          <v-spacer />
          <v-col cols="auto">
            <v-icon
              :aria-label="$t('actions.close')"
              icon="mdi-close-box"
              @click="$emit('close')"
            />
          </v-col>
        </v-row>
      </v-card-title>
      <v-divider />
      <v-skeleton-loader
        v-if="loadingRecord"
        class="mx-auto border"
        width="80%"
        type="text, image, divider, text, image"
      />
      <v-card-text v-else-if="loadFailed">
        <v-alert
          type="error"
          variant="tonal"
        >
          {{ $t('client.loadFailed') }}
          <v-btn
            variant="text"
            @click="reload"
          >
            {{ $t('nodes.retry') }}
          </v-btn>
        </v-alert>
      </v-card-text>
      <v-card-text
        v-else-if="record?.id"
        style="overflow-y: auto; padding: 0"
      >
        <v-tabs
          v-model="tab"
          density="compact"
          fixed-tabs
          show-arrows
          align-tabs="center"
        >
          <v-tab value="sub">
            {{ $t('setting.sub') }}
          </v-tab>
          <v-tab value="link">
            {{ $t('client.links') }}
          </v-tab>
          <v-tab
            value="shadowrocket"
            data-testid="sr-qr-tab"
          >
            Shadowrocket
          </v-tab>
        </v-tabs>
        <v-window
          v-model="tab"
          style="margin-top: 10px;"
        >
          <v-window-item
            v-if="!clientSub"
            value="sub"
          >
            <v-alert
              type="warning"
              variant="tonal"
              class="ma-3"
            >
              {{ $t('client.invalidSubscription') }}
            </v-alert>
          </v-window-item>
          <v-window-item
            v-else
            value="sub"
          >
            <v-row>
              <v-col style="text-align: center;">
                <v-chip>{{ $t('setting.sub') }}</v-chip><br>
                <QrcodeVue
                  :value="clientSub"
                  :size="size"
                  :margin="1"
                  style="border-radius: 1rem; cursor: copy;"
                  @click="copyToClipboard(clientSub)"
                />
              </v-col>
            </v-row>
            <v-row>
              <v-col style="text-align: center;">
                <v-chip>{{ $t('setting.jsonSub') }}</v-chip><br>
                <QrcodeVue
                  :value="clientSub + '?format=json'"
                  :size="size"
                  :margin="1"
                  style="border-radius: 1rem; cursor: copy;"
                  @click="copyToClipboard(clientSub + '?format=json')"
                />
              </v-col>
            </v-row>
            <v-row>
              <v-col style="text-align: center;">
                <v-chip>{{ $t('setting.clashSub') }}</v-chip><br>
                <QrcodeVue
                  :value="clientSub + '?format=clash'"
                  :size="size"
                  :margin="1"
                  style="border-radius: 1rem; cursor: copy;"
                  @click="copyToClipboard(clientSub + '?format=clash')"
                />
                <div class="d-flex justify-center flex-wrap ga-2">
                  <v-btn
                    variant="text"
                    @click="copyToClipboard(clientSub+'?format=clash')"
                  >
                    {{ $t('nodeUI.copyClash') }}
                  </v-btn><v-btn
                    variant="text"
                    :href="clientSub+'?format=clash'"
                    target="_blank"
                    rel="noopener"
                  >
                    {{ $t('nodeUI.openClash') }}
                  </v-btn>
                </div>
              </v-col>
            </v-row>
            <v-row>
              <v-col style="text-align: center;">
                <v-chip>SING-BOX ({{ $t('client.scanOnly') }})</v-chip><br>
                <QrcodeVue
                  :value="singbox"
                  :size="size"
                  :margin="1"
                  style="border-radius: .8rem; cursor: not-allowed;"
                />
              </v-col>
            </v-row>
            <v-row>
              <v-col style="text-align: center;">
                <v-chip>HAPP ({{ $t('client.scanOnly') }})</v-chip><br>
                <QrcodeVue
                  :value="happ"
                  :size="size"
                  :margin="1"
                  style="border-radius: .8rem; cursor: not-allowed;"
                />
              </v-col>
            </v-row>
            <v-row>
              <v-col style="text-align: center;">
                <v-chip>GHOSTLANE ({{ $t('client.scanOnly') }})</v-chip><br>
                <QrcodeVue
                  :value="ghostlane"
                  :size="size"
                  :margin="1"
                  style="border-radius: .8rem; cursor: not-allowed;"
                />
              </v-col>
            </v-row>
          </v-window-item>
          <v-window-item value="link">
            <NodeClientLinks
              v-slot="{ links: displayedLinks }"
              :client-id="id"
              :active="visible && tab === 'link' && !!record.nodes?.length"
              :local-links="clientLinks"
            >
              <v-row
                v-for="(l, index) in displayedLinks"
                :key="index"
              >
                <v-col style="text-align: center;">
                  <v-chip>{{ l.remark || $t('client.' + l.type) }}</v-chip><br>
                  <QrcodeVue
                    :value="l.uri"
                    :size="size"
                    :margin="1"
                    style="border-radius: .5rem; cursor: copy;"
                    @click="copyToClipboard(l.uri)"
                  />
                </v-col>
              </v-row>
            </NodeClientLinks>
          </v-window-item>
          <v-window-item value="shadowrocket">
            <ShadowrocketLinks
              v-if="visible && tab === 'shadowrocket'"
              :client-id="id"
            />
          </v-window-item>
        </v-window>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script lang="ts">
import { isHttpUrl } from '@/plugins/httpUrl'
import ShadowrocketLinks from '@/features/shadowrocketLinks/ShadowrocketLinks.vue'
import { subscriptionQRSize } from '@/features/shadowrocketLinks/urls'
import QrcodeVue from 'qrcode.vue'
import NodeClientLinks from '@/features/nodes/components/NodeClientLinks.vue'
import { useClientRecord } from '@/composables/useClientRecord'
import Data from '@/store/modules/data'
import Clipboard from 'clipboard'
import { i18n } from '@/locales'
import { push } from 'notivue'

export default {
  components: { ShadowrocketLinks, QrcodeVue, NodeClientLinks },
  props: {
    id: { type: Number, required: true },
    visible: { type: Boolean, required: true },
  },
  emits: ['close'],
  setup(props) { return useClientRecord(props) },
  data() {
    return {
      tab: "sub",
    }
  },
  computed: {
    clientSub(): string {
      const name = this.record?.name
      // The subscription handler accepts a single /:subid path segment.
      if (!name || name.includes('/') || name === '.' || name === '..') return ''
      const base = Data().subURI
      if (!isHttpUrl(base)) return ''
      return base + encodeURIComponent(name)
    },
    singbox() {
      const url = this.clientSub + '?format=json'
      return 'sing-box://import-remote-profile?url=' + encodeURIComponent(url) + '#' + encodeURIComponent(this.record?.name ?? '')
    },
    // Happ takes the subscription URL as it is, unencoded, after happ://add/.
    happ() {
      return "happ://add/" + this.clientSub + "?format=happ"
    },
    // Ghostlane takes the subscription URL the same way and reads the plain links.
    ghostlane() {
      return "ghostlane://add/" + this.clientSub
    },
    size() {
      return subscriptionQRSize(window.innerWidth)
    }
  },
  watch: {
    record() {
      this.tab = "sub"
    },
  },
  methods: {
    async copyToClipboard(txt:string) {
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(txt)
          push.success({ message: i18n.global.t('success') + ": " + i18n.global.t('copyToClipboard'), duration: 5000 })
          return
        } catch {
          // Older browsers and restricted contexts use the existing fallback.
        }
      }
      const hiddenButton = document.createElement('button')
      hiddenButton.className = 'clipboard-btn'
      document.body.appendChild(hiddenButton)

      const clipboard = new Clipboard('.clipboard-btn', {
        text: () => txt,
        container: document.getElementById('qrcode-modal')?? undefined
      });

      clipboard.on('success', () => {
        clipboard.destroy()
        push.success({
          message: i18n.global.t('success') + ": " + i18n.global.t('copyToClipboard'),
          duration: 5000,
        })
      })

      clipboard.on('error', () => {
        clipboard.destroy()
        push.error({
          message: i18n.global.t('failed') + ": " + i18n.global.t('copyToClipboard'),
          duration: 5000,
        })
      })

      // Perform click on hidden button to trigger copy
      hiddenButton.click()
      document.body.removeChild(hiddenButton)
    }
  }
}
</script>
