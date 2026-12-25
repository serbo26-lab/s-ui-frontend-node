import { i18n } from '@/locales'
import { registerHttpHooks } from '@/plugins/httputil'

export function registerWarpHttpHooks() {
  registerHttpHooks({
    errorMessage(message) {
      const code = /\b(shadowrocket_chain_[a-z_]+)\b/.exec(message)?.[1] ??
        /\bwarp_([a-z]+(?:_[a-z]+)*)\b/.exec(message)?.[1]
      const key = 'warp.errors.' + code
      return code && i18n.global.te(key) ? i18n.global.t(key) : undefined
    },
  })
}
