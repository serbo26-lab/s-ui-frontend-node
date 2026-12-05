// Technical keys and user-defined names remain unchanged.
export const issueLocales: Record<string, readonly [string, string, string, string]> = {
  "Expected a sequence": [
    "فهرست لازم است",
    "Cần một danh sách",
    "应为列表",
    "應為清單"
  ],
  "Expected a mapping": [
    "نگاشت لازم است",
    "Cần một đối tượng",
    "应为映射",
    "應為對應表"
  ],
  "Missing group name": [
    "نام گروه وارد نشده",
    "Thiếu tên nhóm",
    "缺少组名",
    "缺少群組名稱"
  ],
  "Duplicate group name: ": [
    "نام گروه تکراری: ",
    "Tên nhóm trùng: ",
    "组名重复：",
    "群組名稱重複："
  ],
  "Missing group type": [
    "نوع گروه وارد نشده",
    "Thiếu loại nhóm",
    "缺少组类型",
    "缺少群組類型"
  ],
  "Group type not covered by this catalog": [
    "نوع گروه در این فهرست نیست",
    "Loại nhóm không có trong danh mục",
    "此目录未涵盖该组类型",
    "此目錄未涵蓋該群組類型"
  ],
  "S-UI merges this name with a default group; existing default fields take priority": [
    "S-UI این نام را با گروه پیش‌فرض ادغام می‌کند؛ فیلدهای پیش‌فرض اولویت دارند",
    "S-UI gộp tên này với nhóm mặc định; trường mặc định được ưu tiên",
    "S-UI 会与同名默认组合并，已有默认字段优先",
    "S-UI 會與同名預設群組合併，既有預設欄位優先"
  ],
  "No explicit or dynamic group members": [
    "عضو یا منبع پویا برای گروه تعیین نشده",
    "Chưa có thành viên hay nguồn động",
    "未设置显式或动态组成员",
    "未設定明確或動態群組成員"
  ],
  "Unknown proxy provider: ": [
    "منبع پراکسی ناشناخته: ",
    "Nhà cung cấp proxy không rõ: ",
    "未知代理集合：",
    "未知代理集合："
  ],
  "Member may be generated for a client: ": [
    "ممکن است عضو برای کاربر تولید شود: ",
    "Thành viên có thể được tạo cho khách hàng: ",
    "此成员可能由客户端配置生成：",
    "此成員可能由用戶端設定產生："
  ],
  "Empty fallback cannot be a proxy group": [
    "جایگزین گروه خالی نباید یک گروه پراکسی باشد",
    "Dự phòng nhóm rỗng không được là nhóm proxy",
    "空组回退不能是代理组",
    "空群組後備不能是代理群組"
  ],
  "Relay was removed in the cataloged Mihomo revision; use dialer-proxy": [
    "Relay در نسخه Mihomo این فهرست حذف شده؛ از dialer-proxy استفاده کنید",
    "Relay đã bị xóa trong phiên bản Mihomo này; dùng dialer-proxy",
    "此 Mihomo 版本已移除 Relay，请使用 dialer-proxy",
    "此 Mihomo 版本已移除 Relay，請使用 dialer-proxy"
  ],
  "Group dependency cycle: ": [
    "وابستگی دوری گروه: ",
    "Vòng lặp phụ thuộc nhóm: ",
    "组依赖循环：",
    "群組相依循環："
  ],
  "Missing or unknown provider type": [
    "نوع منبع تعیین نشده یا ناشناخته است",
    "Thiếu hoặc không rõ loại nguồn",
    "缺少或未知集合类型",
    "缺少或未知集合類型"
  ],
  "HTTP provider requires URL": [
    "منبع HTTP به URL نیاز دارد",
    "Nguồn HTTP cần URL",
    "HTTP 集合需要 URL",
    "HTTP 集合需要 URL"
  ],
  "File provider requires path": [
    "منبع فایل به مسیر نیاز دارد",
    "Nguồn tệp cần đường dẫn",
    "文件集合需要路径",
    "檔案集合需要路徑"
  ],
  "MRS does not support classical behavior": [
    "MRS از behavior: classical پشتیبانی نمی‌کند",
    "MRS không hỗ trợ behavior: classical",
    "MRS 不支持 classical 行为",
    "MRS 不支援 classical 行為"
  ],
  "Rule must be a string": [
    "قاعده باید رشته باشد",
    "Quy tắc phải là chuỗi",
    "规则必须是字符串",
    "規則必須是字串"
  ],
  "Rule needs raw/core validation": [
    "قاعده باید در YAML یا با هسته بررسی شود",
    "Quy tắc cần kiểm tra bằng YAML hoặc lõi",
    "规则需要原始编辑或核心验证",
    "規則需要原始編輯或核心驗證"
  ],
  "Rule follows MATCH and can be unreachable": [
    "قاعده پس از MATCH است و ممکن است اجرا نشود",
    "Quy tắc sau MATCH có thể không được xét",
    "规则位于 MATCH 之后，可能无法触达",
    "規則位於 MATCH 之後，可能無法觸及"
  ],
  "Duplicate rule": [
    "قاعده تکراری",
    "Quy tắc trùng",
    "规则重复",
    "規則重複"
  ],
  "Unknown rule provider: ": [
    "منبع قواعد ناشناخته: ",
    "Nhà cung cấp quy tắc không rõ: ",
    "未知规则集合：",
    "未知規則集合："
  ],
  "Unknown sub-rule: ": [
    "زیرقاعده ناشناخته: ",
    "Quy tắc phụ không rõ: ",
    "未知子规则：",
    "未知子規則："
  ],
  "Target may be generated for a client: ": [
    "ممکن است مقصد برای کاربر تولید شود: ",
    "Đích có thể được tạo cho khách hàng: ",
    "此目标可能由客户端配置生成：",
    "此目標可能由用戶端設定產生："
  ],
  "Platform limitation: check Clash Mi, especially iOS": [
    "محدودیت پلتفرم: Clash Mi، به‌ویژه iOS را بررسی کنید",
    "Giới hạn nền tảng: kiểm tra Clash Mi, nhất là iOS",
    "平台限制：请检查 Clash Mi，尤其是 iOS",
    "平台限制：請檢查 Clash Mi，尤其是 iOS"
  ],
  "Sub-rule dependency cycle: ": [
    "وابستگی دوری زیرقاعده: ",
    "Vòng lặp quy tắc phụ: ",
    "子规则依赖循环：",
    "子規則相依循環："
  ],
  "respect-rules should have proxy-server-nameserver to avoid DNS dependency loops": [
    "برای جلوگیری از حلقه DNS، respect-rules به proxy-server-nameserver نیاز دارد",
    "Đặt proxy-server-nameserver cho respect-rules để tránh vòng lặp DNS",
    "为 respect-rules 配置 proxy-server-nameserver 以避免 DNS 循环",
    "請為 respect-rules 設定 proxy-server-nameserver 以避免 DNS 循環"
  ],
  "Clash Mi overrides may replace or prepend subscription settings, groups and rules": [
    "تنظیمات Clash Mi ممکن است تنظیمات، گروه‌ها و قواعد اشتراک را جایگزین یا تکمیل کنند",
    "Ghi đè Clash Mi có thể thay thế hoặc thêm cài đặt, nhóm và quy tắc đăng ký",
    "Clash Mi 覆写可能替换或前置订阅设置、组和规则",
    "Clash Mi 覆寫可能取代或前置訂閱設定、群組與規則"
  ],
  "Name is required": [
    "نام لازم است",
    "Cần tên",
    "需要名称",
    "需要名稱"
  ],
  "Comma or line break may make rule references ambiguous": [
    "ویرگول یا خط جدید ممکن است ارجاع قواعد را مبهم کند",
    "Dấu phẩy hay xuống dòng có thể làm tham chiếu mơ hồ",
    "逗号或换行可能使规则引用产生歧义",
    "逗號或換行可能使規則引用產生歧義"
  ],
  "Duplicate proxy or group name: ": [
    "نام پراکسی یا گروه تکراری: ",
    "Tên proxy hoặc nhóm trùng: ",
    "代理或组名称重复：",
    "代理或群組名稱重複："
  ],
  "Name conflicts with built-in policy: ": [
    "نام با سیاست داخلی تداخل دارد: ",
    "Tên trùng với chính sách tích hợp: ",
    "名称与内置策略冲突：",
    "名稱與內建策略衝突："
  ],
  "Unknown proxy protocol for cataloged Mihomo": [
    "پروتکل در فهرست این نسخه Mihomo نیست",
    "Giao thức không có trong danh mục Mihomo",
    "协议未包含在此 Mihomo 目录中",
    "協定未包含在此 Mihomo 目錄中"
  ],
  "Missing required proxy field": [
    "فیلد ضروری پراکسی تعیین نشده",
    "Thiếu trường proxy bắt buộc",
    "缺少必需的代理字段",
    "缺少必要的代理欄位"
  ],
  "Proxy port must be 1–65535": [
    "پورت پراکسی باید بین 1 و 65535 باشد",
    "Cổng proxy phải từ 1 đến 65535",
    "代理端口必须为 1–65535",
    "代理連接埠必須為 1–65535"
  ],
  "TLS certificate verification disabled": [
    "اعتبارسنجی گواهی TLS غیرفعال است",
    "Đã tắt xác minh chứng chỉ TLS",
    "已禁用 TLS 证书验证",
    "已停用 TLS 憑證驗證"
  ],
  "max-streams conflicts with max-connections/min-streams": [
    "max-streams با max-connections یا min-streams تداخل دارد",
    "max-streams xung đột với max-connections hoặc min-streams",
    "max-streams 与 max-connections/min-streams 冲突",
    "max-streams 與 max-connections/min-streams 衝突"
  ],
  "Expected a non-negative integer": [
    "عدد صحیح نامنفی لازم است",
    "Cần số nguyên không âm",
    "应为非负整数",
    "應為非負整數"
  ],
  "Unknown balancing strategy": [
    "روش توزیع بار ناشناخته است",
    "Chiến lược cân bằng không rõ",
    "未知负载均衡策略",
    "未知負載平衡策略"
  ],
  "Dialer dependency cycle: ": [
    "وابستگی دوری dialer-proxy: ",
    "Vòng lặp dialer-proxy: ",
    "dialer-proxy 依赖循环：",
    "dialer-proxy 相依循環："
  ],
  "Inline provider requires payload sequence": [
    "منبع داخلی به فهرست payload نیاز دارد",
    "Nguồn nội tuyến cần danh sách payload",
    "内联集合需要 payload 列表",
    "內嵌集合需要 payload 清單"
  ],
  "Unknown rule provider behavior": [
    "behavior منبع قواعد ناشناخته است",
    "Không rõ behavior của nguồn quy tắc",
    "未知规则集合行为",
    "未知規則集合行為"
  ],
  "Unknown provider format": [
    "قالب منبع ناشناخته است",
    "Định dạng nguồn không rõ",
    "未知集合格式",
    "未知集合格式"
  ],
  "NOT requires exactly one condition": [
    "NOT دقیقاً به یک شرط نیاز دارد",
    "NOT cần đúng một điều kiện",
    "NOT 必须恰好包含一个条件",
    "NOT 必須恰好包含一個條件"
  ],
  "AND normally requires multiple conditions": [
    "AND معمولاً به چند شرط نیاز دارد",
    "AND thường cần nhiều điều kiện",
    "AND 通常需要多个条件",
    "AND 通常需要多個條件"
  ],
  "OR normally requires multiple conditions": [
    "OR معمولاً به چند شرط نیاز دارد",
    "OR thường cần nhiều điều kiện",
    "OR 通常需要多个条件",
    "OR 通常需要多個條件"
  ],
  "Unknown nested rule provider: ": [
    "منبع قاعده تو‌در‌تو ناشناخته: ",
    "Nguồn quy tắc lồng không rõ: ",
    "未知嵌套规则集合：",
    "未知巢狀規則集合："
  ],
  "Same condition already appears at #": [
    "شرط مشابه پیش‌تر در قاعده شماره ",
    "Điều kiện đã xuất hiện ở quy tắc #",
    "相同条件已出现在规则 #",
    "相同條件已出現在規則 #"
  ],
  "NETWORK expects tcp or udp": [
    "NETWORK باید tcp یا udp باشد",
    "NETWORK phải là tcp hoặc udp",
    "NETWORK 应为 tcp 或 udp",
    "NETWORK 應為 tcp 或 udp"
  ],
  "No primary DNS servers configured": [
    "سرور DNS اصلی تنظیم نشده",
    "Chưa đặt máy chủ DNS chính",
    "未配置主 DNS 服务器",
    "未設定主要 DNS 伺服器"
  ],
  "Expected a CIDR range": [
    "محدوده CIDR لازم است",
    "Cần dải CIDR",
    "应为 CIDR 范围",
    "應為 CIDR 範圍"
  ],
  "Unknown DNS rule provider: ": [
    "منبع قواعد DNS ناشناخته: ",
    "Nguồn quy tắc DNS không rõ: ",
    "未知 DNS 规则集合：",
    "未知 DNS 規則集合："
  ],
  "Port must be 0–65535": [
    "پورت باید بین 0 و 65535 باشد",
    "Cổng phải từ 0 đến 65535",
    "端口必须为 0–65535",
    "連接埠必須為 0–65535"
  ],
  "Domain condition is covered by earlier rule #": [
    "شرط دامنه توسط قاعده قبلی پوشش داده شده، شماره ",
    "Điều kiện miền bị quy tắc trước bao phủ, số #",
    "域名条件已被先前规则覆盖 #",
    "網域條件已被先前規則涵蓋 #"
  ],
  "Clash Mi iOS: ASN rules may be ignored by the studied fork": [
    "ممکن است قواعد ASN در نسخه Clash Mi iOS نادیده گرفته شوند",
    "Quy tắc ASN có thể bị bỏ qua trong Clash Mi iOS",
    "Clash Mi iOS 中可能忽略 ASN 规则",
    "Clash Mi iOS 中可能忽略 ASN 規則"
  ],
  "No known reference found; check raw rules and client overrides": [
    "ارجاع شناخته‌شده یافت نشد؛ قواعد خام و تنظیمات کلاینت را بررسی کنید",
    "Chưa thấy tham chiếu đã biết; kiểm tra quy tắc gốc và ghi đè ứng dụng",
    "未找到已知引用，请检查原始规则和客户端覆写",
    "未找到已知引用，請檢查原始規則與用戶端覆寫"
  ]
}
