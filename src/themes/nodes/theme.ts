import { loadPalette, paletteColors } from './palette'

export const nodesFontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"'

export const nodesTheme = {
  dark: true,
  colors: paletteColors(loadPalette()),
  variables: {
    'border-opacity': 0.18,
    'medium-emphasis-opacity': 0.75,
    'disabled-opacity': 0.45,
  },
}

export const nodesChart = {
  secondary: '#72c6aa',
  secondaryFill: 'rgba(114, 198, 170, 0.12)',
}
