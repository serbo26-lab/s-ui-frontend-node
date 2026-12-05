import { useTheme } from 'vuetify'
import { computed } from 'vue'
import { preferredTheme } from './themePreference'

export const themes = [
  { value: 'light', icon: 'mdi-white-balance-sunny' },
  { value: 'dark', icon: 'mdi-moon-waning-crescent' },
  { value: 'system', icon: 'mdi-laptop' },
  { value: 'nodes', icon: 'mdi-view-grid-outline' },
]

export function useThemeSwitcher() {
  const theme = useTheme()

  const changeTheme = (th: string) => {
    theme.change(th)
    localStorage.setItem('theme', th)
  }

  const isActiveTheme = (th: string) => {
    return preferredTheme() === th
  }

  const isNodes = computed(() => theme.name.value === 'nodes')
  return { themes, changeTheme, isActiveTheme, isNodes }
}
