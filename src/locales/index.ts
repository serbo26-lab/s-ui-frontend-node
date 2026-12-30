import happ from '@/features/happ/messages.json'
import certificates from '@/features/certificates/messages.json'
import { shadowrocketMessages } from '@/features/shadowrocketLinks/locales'
import personalWG from '@/features/personalWireGuard/messages.json'
import filterMessages from '@/features/shadowrocketFilter/messages.json'
import { warpMessages } from '@/features/warp/locales'
import { createI18n } from 'vue-i18n'
import en from './en'
import fa from './fa'
import vi from './vi'
import zhcn from './zhcn'
import zhtw from './zhtw'
import ru from './ru'
import { withBackupMessages } from './backup'
import { ipMessages } from '@/features/antiabuse/locales'
import { nodeMessages } from '@/features/nodes/locales'
import { backupMessages } from '@/features/backup/locales'
import { clientDialogMessages } from './clientDialogs'
import { trafficMessages } from './traffic'
import { savedRefresh } from './savedRefresh'
import changeLogMessages from './changeLog.json'
import formOptions from './formOptions.json'
import endpointFormMessages from './endpointForms.json'
import subImportMessages from './subImport.json'
import { trustedProxyMessages } from './trustedProxies'

type PanelLocale = keyof typeof trustedProxyMessages
const changeLog: Record<PanelLocale, typeof changeLogMessages.en> = changeLogMessages
const endpointForms: Record<PanelLocale, typeof endpointFormMessages.en> = endpointFormMessages

function panelMessages<T extends typeof en>(base: T, lang: PanelLocale) {
  const log = changeLog[lang]
  const forms = endpointForms[lang]
  const vpn = base.types.openvpn
  return {
    ...withBackupMessages(base, lang),
    actions: { ...base.actions, ...log.actions },
    admin: { ...base.admin, ...log.admin },
    endpoint: { import: forms.import },
    types: {
      ...base.types,
      openvpn: { ...vpn, ...forms.openvpn, tls: { ...vpn.tls, ...forms.openvpn.tls } },
    },
    savedRefresh: savedRefresh[lang],
    sr: {
      ...shadowrocketMessages[lang],
      personal: personalWG[lang].title, experimentalAWG: personalWG[lang].experimentalAWG,
      filter: filterMessages[lang].denied, warp_only: filterMessages[lang].unbound,
    },
    personalWG: personalWG[lang],
    srFilter: filterMessages[lang],
    trafficActions: trafficMessages[lang],
    client: { ...base.client, ...clientDialogMessages[lang] },
    setting: { ...base.setting, ...log.setting, ...trustedProxyMessages[lang], ...subImportMessages[lang] },
    ...nodeMessages[lang],
    ...ipMessages[lang],
    ...backupMessages[lang],
    ...warpMessages[lang],
    certs: certificates[lang],
    happ: happ[lang],
  }
}

export const i18n = createI18n({
  legacy: false,
  locale: localStorage.getItem("locale") ?? 'en',
  fallbackLocale: 'en',
  messages: {
    en: panelMessages(en, 'en'),
    fa: panelMessages(fa, 'fa'),
    vi: panelMessages(vi, 'vi'),
    zhHans: panelMessages(zhcn, 'zhHans'),
    zhHant: panelMessages(zhtw, 'zhHant'),
    ru: panelMessages(ru, 'ru'),
  },
})

for (const [locale, messages] of Object.entries(formOptions)) {
  i18n.global.mergeLocaleMessage(locale, messages)
}

// Screen readers pick their voice from the page language, and index.html can
// only say "en". A locale change reloads the page, so setting it once is enough.
document.documentElement.lang = ({ zhHans: 'zh-Hans', zhHant: 'zh-Hant' } as Record<string, string>)[i18n.global.locale.value] ?? i18n.global.locale.value

export const locale = (() => {
  const l = i18n.global.locale.value
  switch (l) {
    case "zhHans":
      return "zh-cn"
    case "zhHant":
      return "zh-tw"
    default:
      return l
  }
})()

export const languages = [
  { title: 'English', value: 'en' },
  { title: 'فارسی', value: 'fa' },
  { title: 'Tiếng Việt', value: 'vi' },
  { title: '简体中文', value: 'zhHans' },
  { title: '繁體中文', value: 'zhHant' },
  { title: 'Русский', value: 'ru' },
] satisfies { title: string; value: keyof typeof trustedProxyMessages }[]
