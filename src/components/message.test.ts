import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import vuetify from '@/plugins/vuetify'
import Message from './message.vue'

it('changes notification direction with the active locale', async () => {
  const original = vuetify.locale.current.value
  const wrapper = mount(Message, {
    global: {
      plugins: [vuetify],
      stubs: {
        Notivue: { template: '<slot :clear="() => {}" />' },
        NotivueSwipe: { template: '<slot />' },
        Notification: { template: '<div data-notice></div>' },
      },
    },
  })
  try {
    for (const [locale, direction] of [['ru', 'ltr'], ['fa', 'rtl'], ['en', 'ltr']]) {
      vuetify.locale.current.value = locale
      await wrapper.vm.$nextTick()
      expect(wrapper.get('[data-notice]').attributes('dir')).toBe(direction)
    }
  } finally {
    vuetify.locale.current.value = original
    wrapper.unmount()
  }
})
