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
  'Domain condition is covered by earlier rule #':'Доменное условие перекрывается более ранним правилом №',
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
const hints:Record<string,[string,string]> = {
  'include-all':['Include all proxies and providers; core performs final expansion.','Включает прокси и источники; итоговое наполнение выполняет ядро.'],
  'include-all-proxies':['Include all proxies from the subscription.','Включает все прокси подписки.'],
  'include-all-providers':['Include all configured proxy providers.','Включает все настроенные источники прокси.'],
  'filter':['S-UI and Mihomo may apply this expression differently; use generated preview.','S-UI и Mihomo могут обрабатывать выражение по-разному; проверяйте итоговую подписку.'],
  'exclude-filter':['Exclude matching candidates during core group expansion.','Исключает совпадающие варианты при наполнении группы ядром.'],
  'exclude-type':['Exclude the specified proxy types from dynamic membership.','Исключает заданные типы прокси при динамическом наполнении.'],
  'dialer-proxy':['Route this proxy connection through another policy; avoid dependency cycles.','Соединяет этот прокси через другую политику; избегайте циклических зависимостей.'],
  'empty-fallback':['Fallback policy for an empty group, not another proxy group.','Резервная политика для пустой группы, не другая группа прокси.'],
  'tolerance':['Delay difference tolerance for url-test, in milliseconds.','Допустимая разница задержки для url-test, в миллисекундах.'],
  'respect-rules':['Use routing rules for DNS requests; configure proxy-server-nameserver to avoid dependency loops.','DNS-запросы учитывают правила маршрутизации; задайте proxy-server-nameserver во избежание циклов.'],
  'proxy-server-nameserver':['Resolve proxy server hostnames independently from ordinary DNS queries.','Разрешает имена серверов прокси отдельно от обычных DNS-запросов.'],
  'fake-ip-filter':['Domain or rule-set exceptions for Fake-IP mode.','Исключения доменов или наборов правил для режима Fake-IP.'],
  'skip-cert-verify':['Disables certificate verification; weakens TLS security.','Отключает проверку сертификата; снижает безопасность TLS.'],
}
export function useFieldHint(){
  const {locale}=useI18n()
  return (key:string)=>hints[key]?.[locale.value==='ru'?1:0]??''
}
