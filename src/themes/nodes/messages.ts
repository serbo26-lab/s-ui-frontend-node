// Keep the translation schema in one place; each key defines all supported locales.
type NodesLocale = 'en' | 'fa' | 'ru' | 'vi' | 'zhcn' | 'zhtw'
type Translation = Record<NodesLocale, string>

const translations = {
  palette: { en: "Color palette", fa: "پالت رنگ", ru: "Цветовая палитра", vi: "Bảng màu", zhcn: "调色板", zhtw: "調色盤" },
  resetPalette: { en: "Reset palette", fa: "بازنشانی پالت", ru: "Сбросить палитру", vi: "Đặt lại bảng màu", zhcn: "重置调色板", zhtw: "重設調色盤" },
  lowContrast: { en: "Some colors have insufficient text contrast.", fa: "کنتراست برخی رنگ‌ها کافی نیست.", ru: "Некоторые сочетания цветов имеют недостаточную контрастность.", vi: "Một số màu không đủ độ tương phản.", zhcn: "部分颜色的文字对比度不足。", zhtw: "部分顏色的文字對比度不足。" },
  paletteStorageError: { en: "Unable to save the palette.", fa: "ذخیره پالت ممکن نیست.", ru: "Не удалось сохранить палитру.", vi: "Không thể lưu bảng màu.", zhcn: "无法保存调色板。", zhtw: "無法儲存調色盤。" },
  loginIntro: { en: "Sign in to manage your panel.", fa: "برای مدیریت پنل وارد شوید.", ru: "Войдите для управления панелью.", vi: "Đăng nhập để quản lý bảng điều khiển.", zhcn: "登录以管理面板。", zhtw: "登入以管理面板。" },
  signIn: { en: "Sign in", fa: "ورود", ru: "Войти", vi: "Đăng nhập", zhcn: "登录", zhtw: "登入" },
  overview: { en: "Overview", fa: "نمای کلی", ru: "Обзор", vi: "Tổng quan", zhcn: "概览", zhtw: "概覽" },
  infrastructure: { en: "Infrastructure", fa: "زیرساخت", ru: "Инфраструктура", vi: "Hạ tầng", zhcn: "基础设施", zhtw: "基礎設施" },
  configuration: { en: "Configuration", fa: "پیکربندی", ru: "Конфигурация", vi: "Cấu hình", zhcn: "配置", zhtw: "設定" },
  administration: { en: "Administration", fa: "مدیریت", ru: "Администрирование", vi: "Quản trị", zhcn: "管理", zhtw: "管理" },
  waitingMeasurements: { en: "Waiting for measurements", fa: "در انتظار اندازه‌گیری", ru: "Ожидание измерений", vi: "Đang chờ số liệu", zhcn: "等待测量数据", zhtw: "等待測量資料" },
  write: { en: "Write", fa: "نوشتن", ru: "Запись", vi: "Ghi", zhcn: "写入", zhtw: "寫入" },
  read: { en: "Read", fa: "خواندن", ru: "Чтение", vi: "Đọc", zhcn: "读取", zhtw: "讀取" },
} satisfies Record<string, Translation>

const colors = {
  background: { en: "Background", fa: "پس‌زمینه", ru: "Фон", vi: "Nền", zhcn: "背景", zhtw: "背景" },
  surface: { en: "Tiles and panels", fa: "کاشی‌ها و پنل‌ها", ru: "Плитки и панели", vi: "Thẻ và bảng", zhcn: "卡片与面板", zhtw: "卡片與面板" },
  text: { en: "Text", fa: "متن", ru: "Текст", vi: "Văn bản", zhcn: "文字", zhtw: "文字" },
  muted: { en: "Secondary text", fa: "متن فرعی", ru: "Второстепенный текст", vi: "Văn bản phụ", zhcn: "次要文字", zhtw: "次要文字" },
  accent: { en: "Accent", fa: "رنگ تأکیدی", ru: "Акцент", vi: "Màu nhấn", zhcn: "强调色", zhtw: "強調色" },
  border: { en: "Borders", fa: "حاشیه‌ها", ru: "Рамки", vi: "Đường viền", zhcn: "边框", zhtw: "邊框" },
} satisfies Record<string, Translation>

function localize<T extends Record<string, Translation>>(messages: T, locale: NodesLocale) {
  return Object.fromEntries(Object.entries(messages).map(([key, values]) => [key, values[locale]])) as { [K in keyof T]: string }
}

export function nodesMessages(locale: NodesLocale) {
  return { ...localize(translations, locale), colors: localize(colors, locale) }
}
