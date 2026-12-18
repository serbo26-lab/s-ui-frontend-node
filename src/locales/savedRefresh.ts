import type { trustedProxyMessages } from './trustedProxies'

export const savedRefresh = {
  en: {
    conflict: 'Configuration changed elsewhere. Copy the draft fields you need before reloading.',
    discard: 'Discard draft and reload',
    notice: 'Saved. If the view is out of date, refresh it. No need to save again.',
    refresh: 'Refresh data',
  },
  ru: {
    conflict: 'Конфигурация изменилась. Перед обновлением скопируйте нужные поля черновика.',
    discard: 'Сбросить черновик и обновить',
    notice: 'Сохранено. Если на экране остались старые данные, обновите их. Повторно сохранять не нужно.',
    refresh: 'Обновить данные',
  },
  fa: {
    conflict: 'پیکربندی تغییر کرده است. پیش از بازخوانی، تغییرات مورد نیاز را کپی کنید.',
    discard: 'حذف پیش‌نویس و بازخوانی',
    notice: 'تغییرات ذخیره شد. برای دیدن آخرین اطلاعات، داده‌ها را بازخوانی کنید. نیازی به ذخیره مجدد نیست.',
    refresh: 'بازخوانی داده‌ها',
  },
  vi: {
    conflict: 'Cấu hình đã thay đổi. Hãy sao chép các trường cần giữ trước khi tải lại.',
    discard: 'Bỏ bản nháp và tải lại',
    notice: 'Đã lưu. Dữ liệu hiển thị có thể đã cũ. Hãy làm mới dữ liệu, không cần lưu lại.',
    refresh: 'Làm mới dữ liệu',
  },
  zhHans: {
    conflict: '配置已更改。重新加载前请复制需要保留的草稿内容。',
    discard: '放弃草稿并重新加载',
    notice: '已保存。当前显示的数据可能已过期，请刷新查看最新数据，无需再次保存。',
    refresh: '刷新数据',
  },
  zhHant: {
    conflict: '設定已變更。重新載入前請複製需要保留的草稿內容。',
    discard: '捨棄草稿並重新載入',
    notice: '已儲存。目前顯示的資料可能已過期，請重新整理以查看最新資料，無需再次儲存。',
    refresh: '重新整理資料',
  },
} satisfies Record<keyof typeof trustedProxyMessages, { notice: string; refresh: string; conflict: string; discard: string }>
