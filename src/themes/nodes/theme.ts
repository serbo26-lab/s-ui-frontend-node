import { loadPalette, paletteColors } from './palette'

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
