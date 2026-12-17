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

export const i18n = createI18n({
  legacy: false,
  locale: localStorage.getItem("locale") ?? 'en',
  fallbackLocale: 'en',
  messages: {
    en: { ...withBackupMessages(en, 'en'), ...nodeMessages.en, ...ipMessages.en, ...backupMessages.en, ...warpMessages.en },
    fa: { ...withBackupMessages(fa, 'fa'), ...nodeMessages.fa, ...ipMessages.fa, ...backupMessages.fa, ...warpMessages.fa },
    vi: { ...withBackupMessages(vi, 'vi'), ...nodeMessages.vi, ...ipMessages.vi, ...backupMessages.vi, ...warpMessages.vi },
    zhHans: { ...withBackupMessages(zhcn, 'zhHans'), ...nodeMessages.zhHans, ...ipMessages.zhHans, ...backupMessages.zhHans, ...warpMessages.zhHans },
    zhHant: { ...withBackupMessages(zhtw, 'zhHant'), ...nodeMessages.zhHant, ...ipMessages.zhHant, ...backupMessages.zhHant, ...warpMessages.zhHant },
    ru: { ...withBackupMessages(ru, 'ru'), ...nodeMessages.ru, ...ipMessages.ru, ...backupMessages.ru, ...warpMessages.ru },
  },
})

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
]
