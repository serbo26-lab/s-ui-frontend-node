import { i18n } from '@/locales'
import { registerHttpHooks } from '@/plugins/httputil'

export function registerClashHttpHooks() {
  registerHttpHooks({
    errorMessage(message) {
      if (message.endsWith('clash_group_cycle')) return i18n.global.t('setting.clashGroupCycle')
    },
  })
}
