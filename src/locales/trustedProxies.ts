// Keep the panel's HTTP forwarding policy distinct from IP control on inbounds.
export const trustedProxyMessages = {
  en: {
    trustedProxies: "Trusted Proxies",
    trustedProxiesHint: "Reverse proxies whose X-Forwarded-For / X-Forwarded-Proto are believed: IPs or CIDR ranges, comma separated; empty = none. Takes effect after a panel restart",
  },
  fa: {
    trustedProxies: "پروکسی‌های مورد اعتماد",
    trustedProxiesHint: "ریورس پروکسی‌هایی که هدرهای X-Forwarded-For و X-Forwarded-Proto آن‌ها پذیرفته می‌شود: آی‌پی یا رنج CIDR، جدا شده با کاما؛ خالی = هیچ‌کدام. پس از ری‌استارت پنل اعمال می‌شود",
  },
  vi: {
    trustedProxies: "Proxy tin cậy",
    trustedProxiesHint: "Các reverse proxy được tin tưởng tiêu đề X-Forwarded-For / X-Forwarded-Proto: IP hoặc dải CIDR, phân tách bằng dấu phẩy; để trống = không tin ai. Có hiệu lực sau khi khởi động lại bảng điều khiển",
  },
  ru: {
    trustedProxies: "Доверенные прокси",
    trustedProxiesHint: "Обратные прокси, чьим заголовкам X-Forwarded-For / X-Forwarded-Proto доверяют: IP или диапазоны CIDR через запятую; пусто = никому. Применяется после перезапуска панели",
  },
  zhHans: {
    trustedProxies: "受信代理",
    trustedProxiesHint: "信任其 X-Forwarded-For / X-Forwarded-Proto 头的反向代理：IP 或 CIDR 网段，以逗号分隔；留空 = 不信任任何代理。重启面板后生效",
  },
  zhHant: {
    trustedProxies: "受信代理",
    trustedProxiesHint: "信任其 X-Forwarded-For / X-Forwarded-Proto 標頭的反向代理：IP 或 CIDR 網段，以逗號分隔；留空 = 不信任任何代理。重新啟動面板後生效",
  },
}
