import { expect, it } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import Data from '@/store/modules/data'
import type { Config } from '@/types/config'
import Rules from './Rules.vue'
import Dns from './Dns.vue'

it.each(['Rules', 'DNS'])('%s keeps the confirmation on the chosen card across neighbour moves', async page => {
  const pinia = createPinia()
  setActivePinia(pinia)
  const names = ['alpha', 'beta', 'gamma']
  Data().setNewData({
    config: {
      route: { rules: names.map(outbound => ({ outbound })) },
      dns: { rules: names.map(server => ({ server })) },
    } as Config,
    configStamp: 'initial',
  })
  const wrapper = shallowMount(page === 'Rules' ? Rules : Dns, {
    global: {
      plugins: [createVuetify({ components }), pinia, i18n],
      renderStubDefaultSlot: true,
      stubs: {
        PolicyWorkspace: false,
        VSelect: { template: '<div />' },
        VTextField: { template: '<div />' },
      },
    },
  })
  const cards = () => wrapper.findAll('[draggable="true"]')
  const [first, chosen, last] = cards()
  await chosen.get('[icon="mdi-file-remove"]').trigger('click')
  await last.get('[icon="mdi-arrow-up"]').trigger('click')
  expect(cards()[2].element).toBe(chosen.element)
  expect(cards().map(card => card.getComponent({ name: 'VOverlay' }).props('modelValue'))).toEqual([false, false, true])
  await chosen.trigger('dragstart')
  await first.trigger('drop')
  expect(cards()[0].element).toBe(chosen.element)
  await chosen.get('[color="error"]').trigger('click')
  expect(cards()).toHaveLength(2)
  expect(cards()[0].element).toBe(first.element)
  expect(cards()[1].element).toBe(last.element)
  expect(Data().config.route.rules).toHaveLength(3)
  expect(Data().config.dns.rules).toHaveLength(3)
  wrapper.unmount()
})
