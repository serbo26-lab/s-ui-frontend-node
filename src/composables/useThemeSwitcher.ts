import { useTheme } from 'vuetify'
import { computed } from 'vue'

export const themes = [
  { value: 'light', icon: 'mdi-white-balance-sunny' },
  { value: 'dark', icon: 'mdi-moon-waning-crescent' },
  { value: 'system', icon: 'mdi-laptop' },
  { value: 'modern', icon: 'mdi-view-dashboard-outline' },
]

export function useThemeSwitcher() {
  const theme = useTheme()

  const changeTheme = (th: string) => {
    theme.change(th)
    localStorage.setItem('theme', th)
  }

  const isModern = computed(() => theme.name.value === 'modern')
  const isActiveTheme = (th: string) => {
    return (theme.isSystem.value ? 'system' : theme.name.value) === th
  }

  return { themes, changeTheme, isActiveTheme, isModern }
}
