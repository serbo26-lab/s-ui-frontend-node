import { nodeNavigation } from '@/features/nodes/navigation'

export const menu = [
  { title: 'pages.home', icon: 'mdi-home',  path: '/' },
  { title: 'pages.inbounds', icon: 'mdi-cloud-download',  path: '/inbounds' },
  nodeNavigation,
  { title: 'pages.clients', icon: 'mdi-account-multiple',  path: '/clients' },
  { title: 'pages.outbounds', icon: 'mdi-cloud-upload',  path: '/outbounds' },
  { title: 'pages.endpoints', icon: 'mdi-cloud-tags',  path: '/endpoints' },
  { title: 'pages.services', icon: 'mdi-server',  path: '/services' },
  { title: 'pages.tls', icon: 'mdi-certificate',  path: '/tls' },
  { title: 'pages.basics', icon: 'mdi-application-cog',  path: '/basics' },
  { title: 'pages.rules', icon: 'mdi-routes',  path: '/rules' },
  { title: 'pages.dns', icon: 'mdi-dns',  path: '/dns' },
  { title: 'pages.admins', icon: 'mdi-account-tie',  path: '/admins' },
  { title: 'pages.settings', icon: 'mdi-cog',  path: '/settings' },
]

export type NavigationItem = typeof menu[number]

export const nodesSectionStarts: Readonly<Partial<Record<string, string>>> = {
  '/': 'nodesTheme.overview',
  '/inbounds': 'nodesTheme.infrastructure',
  '/tls': 'nodesTheme.configuration',
  '/admins': 'nodesTheme.administration',
}

export const nodesMobileIcons: Readonly<Partial<Record<string, string>>> = {
  '/': 'mdi-home-outline',
  '/inbounds': 'mdi-arrow-down-box',
  '/nodes': 'mdi-server-network-outline',
  '/clients': 'mdi-account-multiple-outline',
  '/outbounds': 'mdi-arrow-up-box',
  '/endpoints': 'mdi-lan-connect',
  '/services': 'mdi-server',
  '/tls': 'mdi-shield-lock-outline',
  '/basics': 'mdi-tune-variant',
  '/rules': 'mdi-routes',
  '/dns': 'mdi-dns-outline',
  '/admins': 'mdi-account-cog-outline',
  '/settings': 'mdi-cog-outline',
}
