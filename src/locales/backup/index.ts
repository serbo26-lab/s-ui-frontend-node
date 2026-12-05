import en from './en.json'
import fa from './fa.json'
import vi from './vi.json'
import zhcn from './zhcn.json'
import zhtw from './zhtw.json'
import ru from './ru.json'

const messages = { en, fa, vi, zhHans: zhcn, zhHant: zhtw, ru }

interface BaseMessages {
  main: { backup: Record<string, string> }
}

export function withBackupMessages<T extends BaseMessages>(base: T, locale: keyof typeof messages) {
  return {
    ...base,
    main: {
      ...base.main,
      backup: { ...base.main.backup, ...messages[locale] },
    },
  }
}
