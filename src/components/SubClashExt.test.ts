import { it, expect, vi } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import { i18n } from '@/locales'
import { push } from 'notivue'
import SubClashExt from './SubClashExt.vue'

vi.mock('notivue', () => ({ push: { error: vi.fn() } }))
vi.mock('@/plugins/httputil', () => ({ default: { post: vi.fn() } }))

it.each([
  ['ipv6: &flag true\nallow-lan: *flag\n'],
  ['custom: &port 8080\nmixed-port: *port\nallow-lan: true\n'],
])('never commits a partial mixed-port change in %s', async (source) => {
  const settings = {
    subClashExt: source,
    subClashNoDefGrp: 'true',
    subClashSprtAll: 'false',
    subClashUdp: 'true',
  }
  const wrapper = shallowMount(SubClashExt, {
    props: { settings },
    global: {
      plugins: [createVuetify(), i18n],
      renderStubDefaultSlot: true,
      stubs: {
        VSwitch: {
          props: ['label', 'modelValue'],
          template: `<button :data-option="label" @click="$emit('update:modelValue',!modelValue)"/>`,
        },
      },
    },
  })
  const button = wrapper.get('[data-option="mixed-port"]')
  vi.mocked(push.error).mockClear()
  await button.trigger('click')
  expect(push.error).toHaveBeenCalled()
  expect(settings.subClashExt).toBe(source)
  wrapper.unmount()
})
