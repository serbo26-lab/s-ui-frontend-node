// Plugins
import { registerClashHttpHooks } from '@/features/clashVisual/integration'
import { registerWarpHttpHooks } from '@/features/warp/integration'
import vuetify from './vuetify'
import { registerIPControlHttpHooks } from '@/features/antiabuse/integration'
import { registerNodeHttpHooks } from '@/features/nodes/integration'

// Types
import type { App } from 'vue'

export function registerPlugins (app: App) {
  registerClashHttpHooks()
  registerWarpHttpHooks()
  registerNodeHttpHooks()
  registerIPControlHttpHooks()
  app
    .use(vuetify)
}
