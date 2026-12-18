import type { trustedProxyMessages } from './trustedProxies'

export const savedRefresh = {
  en: {
    notice: 'Saved. If the view is out of date, refresh it. No need to save again.',
    refresh: 'Refresh data',
  },
  ru: {
    notice: 'Сохранено. Если на экране остались старые данные, обновите их. Повторно сохранять не нужно.',
    refresh: 'Обновить данные',
  },
  fa: {
    notice: 'تغییرات ذخیره شد. برای دیدن آخرین اطلاعات، داده‌ها را بازخوانی کنید. نیازی به ذخیره مجدد نیست.',
    refresh: 'بازخوانی داده‌ها',
  },
  vi: {
    notice: 'Đã lưu. Dữ liệu hiển thị có thể đã cũ. Hãy làm mới dữ liệu, không cần lưu lại.',
    refresh: 'Làm mới dữ liệu',
  },
  zhHans: {
    notice: '已保存。当前显示的数据可能已过期，请刷新查看最新数据，无需再次保存。',
    refresh: '刷新数据',
  },
  zhHant: {
    notice: '已儲存。目前顯示的資料可能已過期，請重新整理以查看最新資料，無需再次儲存。',
    refresh: '重新整理資料',
  },
} satisfies Record<keyof typeof trustedProxyMessages, { notice: string; refresh: string }>
