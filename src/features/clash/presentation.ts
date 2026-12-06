import type { Issue } from './model'
import { useI18n } from 'vue-i18n'
import { issueLocales } from './issueLocales'

// Stable translation templates at the presentation boundary. Technical keys and
// user-defined names are deliberately left untouched; no generated YAML is changed.
const ru: Record<string,string> = {
  'Expected a sequence':'Ожидается список',
  'Expected a mapping':'Ожидается объект',
  'Missing group name':'Не указано название группы',
  'Duplicate group name: ':'Повторяющееся название группы: ',
  'Missing group type':'Не указан тип группы',
  'Group type not covered by this catalog':'Тип группы отсутствует в текущем каталоге',
  'S-UI merges this name with a default group; existing default fields take priority':'S-UI объединяет эту группу со стандартной; существующие стандартные поля имеют приоритет',
  'No explicit or dynamic group members':'Не заданы участники группы или динамический источник',
  'Unknown proxy provider: ':'Неизвестный источник прокси: ',
  'Member may be generated for a client: ':'Участник может быть сформирован для клиента: ',
  'Empty fallback cannot be a proxy group':'Резерв для пустой группы не может быть группой прокси',
  'Relay was removed in the cataloged Mihomo revision; use dialer-proxy':'Relay удалён в изученной версии Mihomo; используйте dialer-proxy',
  'Group dependency cycle: ':'Циклическая зависимость групп: ',
  'Missing or unknown provider type':'Не указан или неизвестен тип источника',
  'HTTP provider requires URL':'Для HTTP-источника необходим URL',
  'File provider requires path':'Для файлового источника необходим путь',
  'MRS does not support classical behavior':'MRS не поддерживает behavior: classical',
  'Rule must be a string':'Правило должно быть строкой',
  'Rule needs raw/core validation':'Правило требует проверки в YAML или ядром',
  'Rule follows MATCH and can be unreachable':'Правило находится после MATCH и может быть недостижимым',
  'Duplicate rule':'Дублирующееся правило',
  'Unknown rule provider: ':'Неизвестный набор правил: ',
  'Unknown sub-rule: ':'Неизвестный список SUB-RULE: ',
  'Target may be generated for a client: ':'Назначение может быть сформировано для клиента: ',
  'Platform limitation: check Clash Mi, especially iOS':'Возможны платформенные ограничения Clash Mi, особенно на iOS',
  'Sub-rule dependency cycle: ':'Циклическая зависимость SUB-RULE: ',
  'respect-rules should have proxy-server-nameserver to avoid DNS dependency loops':'Для respect-rules задайте proxy-server-nameserver во избежание циклических зависимостей DNS',
  'Clash Mi overrides may replace or prepend subscription settings, groups and rules':'Настройки Clash Mi могут заменять или дополнять параметры, группы и правила подписки',
  'Name is required':'Необходимо указать название',
  'Comma or line break may make rule references ambiguous':'Запятая или перенос строки могут сделать ссылки неоднозначными',
  'Duplicate proxy or group name: ':'Повторяющееся название прокси или группы: ',
  'Name conflicts with built-in policy: ':'Название совпадает со встроенной политикой: ',
  'Unknown proxy protocol for cataloged Mihomo':'Протокол отсутствует в каталоге изученной версии Mihomo',
  'Missing required proxy field':'Не задан обязательный параметр прокси',
  'Proxy port must be 1–65535':'Порт прокси должен быть от 1 до 65535',
  'TLS certificate verification disabled':'Проверка сертификата TLS отключена',
  'max-streams conflicts with max-connections/min-streams':'max-streams конфликтует с max-connections или min-streams',
  'Expected a non-negative integer':'Ожидается целое неотрицательное число',
  'Unknown balancing strategy':'Неизвестная стратегия балансировки',
  'Dialer dependency cycle: ':'Циклическая зависимость dialer-proxy: ',
  'Inline provider requires payload sequence':'Встроенный источник требует список payload',
  'Unknown rule provider behavior':'Неизвестное значение behavior',
  'Unknown provider format':'Неизвестный формат источника',
  'NOT requires exactly one condition':'NOT требует ровно одно условие',
  'AND normally requires multiple conditions':'AND обычно требует несколько условий',
  'OR normally requires multiple conditions':'OR обычно требует несколько условий',
  'Unknown nested rule provider: ':'Неизвестный набор во вложенном условии: ',
  'Same condition already appears at #':'Такое условие уже есть в правиле №',
  'NETWORK expects tcp or udp':'NETWORK ожидает tcp или udp',
  'No primary DNS servers configured':'Не настроены основные DNS-серверы',
  'Expected a CIDR range':'Ожидается диапазон CIDR',
  'Unknown DNS rule provider: ':'Неизвестный набор правил DNS: ',
  'Port must be 0–65535':'Порт должен быть от 0 до 65535',
  'Domain condition may be covered by earlier rule #':'Доменное условие может перекрываться более ранним правилом №',
  'Clash Mi iOS: ASN rules may be ignored by the studied fork':'В изученном форке Clash Mi для iOS правила ASN могут пропускаться',
  'No known reference found; check raw rules and client overrides':'Не найдены известные ссылки; проверьте исходные правила и переопределения клиента',
}
export function localizeIssue(issue:Issue,locale:string):string {
  const index = ['fa', 'vi', 'zhHans', 'zhHant'].indexOf(locale)
  const messages = locale === 'ru' ? ru : Object.fromEntries(Object.entries(issueLocales).map(([key, values]) => [key, values[index]]))
  const exact=messages[issue.message]
  if(exact)return exact
  for(const [key,value] of Object.entries(messages))if(value && (key.endsWith(' ')||key.endsWith('#'))&&issue.message.startsWith(key))return value+issue.message.slice(key.length)
  return issue.message
}
export function useIssueText(){
  const {locale}=useI18n()
  return (issue:Issue)=>localizeIssue(issue,locale.value)
}
const hints: Record<string, readonly [string, string, string, string, string, string]> = {
  "include-all": [
    "Include all proxies and providers; core performs final expansion.",
    "Включает прокси и источники; итоговое наполнение выполняет ядро.",
    "همه پراکسی‌ها و منابع را در بر می‌گیرد؛ توسعه نهایی با هسته است.",
    "Bao gồm mọi proxy và nguồn; lõi mở rộng danh sách cuối.",
    "包含所有代理和集合，由核心完成最终展开。",
    "包含所有代理與集合，由核心完成最終展開。"
  ],
  "include-all-proxies": [
    "Include all proxies from the subscription.",
    "Включает все прокси подписки.",
    "همه پراکسی‌های اشتراک را در بر می‌گیرد.",
    "Bao gồm mọi proxy của đăng ký.",
    "包含订阅中的所有代理。",
    "包含訂閱中的所有代理。"
  ],
  "include-all-providers": [
    "Include all configured proxy providers.",
    "Включает все настроенные источники прокси.",
    "همه منابع پراکسی تنظیم‌شده را در بر می‌گیرد.",
    "Bao gồm mọi nguồn proxy đã cấu hình.",
    "包含所有已配置的代理集合。",
    "包含所有已設定的代理集合。"
  ],
  "filter": [
    "S-UI and Mihomo may apply this expression differently; use generated preview.",
    "S-UI и Mihomo могут обрабатывать выражение по-разному; проверяйте итоговую подписку.",
    "ممکن است S-UI و Mihomo این عبارت را متفاوت اعمال کنند؛ پیش‌نمایش خروجی را بررسی کنید.",
    "S-UI và Mihomo có thể áp dụng biểu thức khác nhau; xem bản tạo cuối.",
    "S-UI 和 Mihomo 对表达式的处理可能不同，请查看生成预览。",
    "S-UI 與 Mihomo 對運算式的處理可能不同，請查看產生預覽。"
  ],
  "exclude-filter": [
    "Exclude matching candidates during core group expansion.",
    "Исключает совпадающие варианты при наполнении группы ядром.",
    "هنگام تشکیل گروه، گزینه‌های مطابق را حذف می‌کند.",
    "Loại ứng viên khớp khi lõi mở rộng nhóm.",
    "核心展开组时排除匹配项。",
    "核心展開群組時排除符合項目。"
  ],
  "exclude-type": [
    "Exclude the specified proxy types from dynamic membership.",
    "Исключает заданные типы прокси при динамическом наполнении.",
    "نوع پراکسی تعیین‌شده را از اعضا حذف می‌کند.",
    "Loại các loại proxy đã chọn khỏi thành viên.",
    "从组成员中排除指定代理类型。",
    "從群組成員中排除指定代理類型。"
  ],
  "dialer-proxy": [
    "Route this proxy connection through another policy; avoid dependency cycles.",
    "Соединяет этот прокси через другую политику; избегайте циклических зависимостей.",
    "اتصال پراکسی را از سیاست دیگری عبور می‌دهد؛ از وابستگی دوری پرهیز کنید.",
    "Kết nối proxy qua chính sách khác; tránh vòng lặp phụ thuộc.",
    "通过另一策略连接此代理，请避免依赖循环。",
    "透過另一策略連線此代理，請避免相依循環。"
  ],
  "empty-fallback": [
    "Fallback policy for an empty group, not another proxy group.",
    "Резервная политика для пустой группы, не другая группа прокси.",
    "سیاست جایگزین گروه خالی؛ نباید گروه پراکسی دیگری باشد.",
    "Chính sách dự phòng cho nhóm rỗng; không phải nhóm proxy khác.",
    "空组的回退策略，不能是另一个代理组。",
    "空群組的後備策略，不能是另一個代理群組。"
  ],
  "tolerance": [
    "Delay difference tolerance for url-test, in milliseconds.",
    "Допустимая разница задержки для url-test, в миллисекундах.",
    "اختلاف مجاز تأخیر برای url-test بر حسب میلی‌ثانیه.",
    "Chênh lệch độ trễ chấp nhận cho url-test, tính bằng mili giây.",
    "url-test 允许的延迟差，单位为毫秒。",
    "url-test 允許的延遲差，單位為毫秒。"
  ],
  "respect-rules": [
    "Use routing rules for DNS requests; configure proxy-server-nameserver to avoid dependency loops.",
    "DNS-запросы учитывают правила маршрутизации; задайте proxy-server-nameserver во избежание циклов.",
    "قواعد مسیریابی برای DNS اعمال می‌شوند؛ برای جلوگیری از حلقه proxy-server-nameserver را تنظیم کنید.",
    "Dùng quy tắc định tuyến cho DNS; đặt proxy-server-nameserver để tránh vòng lặp.",
    "DNS 请求遵循路由规则，请配置 proxy-server-nameserver 以避免循环。",
    "DNS 請求遵循路由規則，請設定 proxy-server-nameserver 以避免循環。"
  ],
  "proxy-server-nameserver": [
    "Resolve proxy server hostnames independently from ordinary DNS queries.",
    "Разрешает имена серверов прокси отдельно от обычных DNS-запросов.",
    "نام سرورهای پراکسی را مستقل از DNS عادی حل می‌کند.",
    "Phân giải tên máy chủ proxy độc lập với DNS thông thường.",
    "独立于普通 DNS 请求解析代理服务器域名。",
    "獨立於一般 DNS 請求解析代理伺服器網域。"
  ],
  "fake-ip-filter": [
    "Domain or rule-set exceptions for Fake-IP mode.",
    "Исключения доменов или наборов правил для режима Fake-IP.",
    "استثناهای دامنه یا مجموعه قواعد برای حالت Fake-IP.",
    "Ngoại lệ miền hoặc bộ quy tắc cho chế độ Fake-IP.",
    "Fake-IP 模式的域名或规则集例外。",
    "Fake-IP 模式的網域或規則集例外。"
  ],
  "skip-cert-verify": [
    "Disables certificate verification; weakens TLS security.",
    "Отключает проверку сертификата; снижает безопасность TLS.",
    "اعتبارسنجی گواهی را غیرفعال می‌کند و امنیت TLS را کاهش می‌دهد.",
    "Tắt xác minh chứng chỉ, làm giảm bảo mật TLS.",
    "禁用证书验证会降低 TLS 安全性。",
    "停用憑證驗證會降低 TLS 安全性。"
  ]
}
export function useFieldHint(){
  const {locale}=useI18n()
  return (key:string)=>hints[key]?.[Math.max(0,['en','ru','fa','vi','zhHans','zhHant'].indexOf(locale.value))]??''
}
