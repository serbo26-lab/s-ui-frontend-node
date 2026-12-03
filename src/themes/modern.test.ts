import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { createVuetify } from 'vuetify'
import { themes, useThemeSwitcher } from '@/composables/useThemeSwitcher'
import { modernTheme } from './modern'
import { i18n, languages } from '@/locales'

afterEach(() => localStorage.removeItem('theme'))

describe('Modern theme', () => {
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
