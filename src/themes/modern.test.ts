/* eslint-disable vue/one-component-per-file -- independent inline test harnesses */
import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, reactive, ref } from 'vue'
import { VCard, VCardText, VCardSubtitle, VChip, VIcon, VRow, VCol, VTextField } from 'vuetify/components'
import Headers from '@/components/Headers.vue'
import { createVuetify } from 'vuetify'
import { themes, useThemeSwitcher } from '@/composables/useThemeSwitcher'
import { modernTheme } from './modern'
import { activateModernIcon } from './modernKeyboard'
import { i18n, languages } from '@/locales'

afterEach(() => {
  localStorage.removeItem('theme')
  document.documentElement.removeAttribute('data-sui-modern')
})

describe('Modern theme', () => {
  it('activates only existing enabled icon buttons in Modern', () => {
    const icon = document.createElement('i')
    icon.className = 'v-icon--clickable'
    icon.setAttribute('role', 'button')
    icon.tabIndex = 0
    const parent = document.createElement('div')
    parent.append(icon)
    let clicks = 0
    icon.addEventListener('click', () => clicks++)
    parent.addEventListener('keydown', activateModernIcon)
    const press = (key: string, extra: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra })
      icon.dispatchEvent(event)
      return event
    }
    press('Enter')
    expect(clicks).toBe(0)
    document.documentElement.setAttribute('data-sui-modern', '')
    expect(press('Enter').defaultPrevented).toBe(true)
    expect(press(' ').defaultPrevented).toBe(true)
    press('Enter', { repeat: true })
    press('Enter', { ctrlKey: true })
    press('Tab')
    icon.classList.add('v-icon--disabled')
    press('Enter')
    icon.classList.remove('v-icon--disabled')
    icon.setAttribute('aria-disabled', 'true')
    press('Enter')
    icon.removeAttribute('aria-disabled')
    icon.tabIndex = -1
    press('Enter')
    expect(clicks).toBe(2)
    icon.tabIndex = 0
    document.documentElement.removeAttribute('data-sui-modern')
    press('Enter')
    expect(clicks).toBe(2)
    parent.removeEventListener('keydown', activateModernIcon)
  })

  it('keeps the original theme choices and adds Modern', () => {
    expect(themes.map(theme => theme.value)).toEqual(['light', 'dark', 'system', 'modern'])
    for (const language of languages) {
      expect(i18n.global.t('theme.modern', {}, { locale: language.value as typeof i18n.global.locale.value })).toBe('Modern')
    }
  })

  it('provides Modern login copy in each supported locale', () => {
    for (const language of languages) {
      const locale = language.value as typeof i18n.global.locale.value
      for (const key of ['modern.loginIntro', 'modern.signIn']) {
        const value = i18n.global.t(key, {}, { locale })
        expect(value).not.toBe(key)
        expect(value.trim().length).toBeGreaterThan(0)
        expect(value).not.toContain('??')
        if (locale !== 'en') {
          expect(value).not.toBe(i18n.global.t(key, {}, { locale: 'en' }))
        }
      }
    }
  })

  it('preserves shared form state and newly added rows through theme changes', async () => {
    const data = reactive<{ headers: Record<string, string> }>({ headers: { Host: 'example.test' } })
    const extra = ref(false)
    const label = ref('Shared field')
    const value = ref('original')
    const vuetify = createVuetify({
      components: { VCard, VCardText, VCardSubtitle, VChip, VIcon, VRow, VCol, VTextField },
      theme: { defaultTheme: 'light', themes: { modern: modernTheme } },
    })
    const wrapper = mount(defineComponent({
      setup() {
        const { changeTheme } = useThemeSwitcher()
        return () => h('div', [
          h(Headers, { data }),
          extra.value ? h(VTextField, {
            label: label.value,
            modelValue: value.value,
            'onUpdate:modelValue': (v: string) => { value.value = v },
          }) : null,
          ...themes.map(theme => h('button', {
            'data-theme': theme.value,
            onClick: () => changeTheme(theme.value),
          }, theme.value)),
        ])
      },
    }), { global: { plugins: [vuetify, i18n] } })
    const shared = wrapper.getComponent(Headers).vm
    for (const name of ['light', 'modern', 'dark', 'system', 'modern']) {
      await wrapper.get('button[data-theme="' + name + '"]').trigger('click')
      expect(wrapper.getComponent(Headers).vm).toBe(shared)
      data.headers['X-Fixture-' + name] = name
      extra.value = true
      label.value = 'Updated shared field ' + name
      await nextTick()
      expect(wrapper.findAll('input').map(input => input.element.value)).toContain(name)
      const input = wrapper.findAll('input').at(-1)!
      await input.setValue('edited-' + name)
      expect(value.value).toBe('edited-' + name)
      expect(wrapper.text()).toContain(label.value)
      extra.value = false
      await nextTick()
      expect(wrapper.text()).not.toContain(label.value)
    }
    expect(data.headers.Host).toBe('example.test')
    wrapper.unmount()
  })

  it('switches the same component between all themes without remounting', async () => {
    const vuetify = createVuetify({ theme: { defaultTheme: 'light', themes: { modern: modernTheme } } })
    const wrapper = mount(defineComponent({
      setup() {
        const { changeTheme, isActiveTheme, isModern } = useThemeSwitcher()
        return () => h('div', [
          h('span', isModern.value ? 'modern' : 'classic'),
          ...themes.map(theme => h('button', {
            'data-theme': theme.value,
            'aria-pressed': isActiveTheme(theme.value),
            onClick: () => changeTheme(theme.value),
          }, theme.value)),
        ])
      },
    }), { global: { plugins: [vuetify] } })

    for (const name of ['modern', 'dark', 'system', 'light']) {
      await wrapper.get('button[data-theme="' + name + '"]').trigger('click')
      await nextTick()
      expect(localStorage.getItem('theme')).toBe(name)
      expect(wrapper.get('button[data-theme="' + name + '"]').attributes('aria-pressed')).toBe('true')
      expect(wrapper.get('span').text()).toBe(name === 'modern' ? 'modern' : 'classic')
    }
    wrapper.unmount()
  })
})
