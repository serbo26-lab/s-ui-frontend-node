export type Kind = 'string' | 'boolean' | 'number' | 'list' | 'map' | 'null'
export interface Field { key: string; kind: Kind; choices?: string[]; sourceType?: string; itemKind?: Kind; itemSchema?: string; required?: boolean }
export const schema: Record<string, Field[]> = {
  "RawCors": [
    {
      "key": "allow-origins",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "allow-private-network",
      "kind": "boolean",
      "sourceType": "bool"
    }
  ],
  "RawDNS": [
    {
      "key": "enable",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "prefer-h3",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "ipv6",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "ipv6-timeout",
      "kind": "number",
      "sourceType": "uint"
    },
    {
      "key": "use-hosts",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "use-system-hosts",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "respect-rules",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "nameserver",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "fallback",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "fallback-filter",
      "kind": "map",
      "sourceType": "RawFallbackFilter"
    },
    {
      "key": "fallback-lazy-query",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "listen",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "listen-routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "enhanced-mode",
      "kind": "string",
      "sourceType": "C.DNSMode",
      "choices": [
        "fake-ip",
        "redir-host"
      ]
    },
    {
      "key": "fake-ip-range",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "fake-ip-range6",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "fake-ip-filter",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "fake-ip-filter-mode",
      "kind": "string",
      "sourceType": "C.FilterMode",
      "choices": [
        "blacklist",
        "whitelist",
        "rule"
      ]
    },
    {
      "key": "fake-ip-ttl",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "default-nameserver",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "cache-algorithm",
      "kind": "string",
      "sourceType": "string",
      "choices": [
        "lru",
        "arc"
      ]
    },
    {
      "key": "cache-max-size",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "nameserver-policy",
      "kind": "map",
      "sourceType": "*orderedmap.OrderedMap[string, any]"
    },
    {
      "key": "proxy-server-nameserver",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "proxy-server-nameserver-policy",
      "kind": "map",
      "sourceType": "*orderedmap.OrderedMap[string, any]"
    },
    {
      "key": "direct-nameserver",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "direct-nameserver-follow-policy",
      "kind": "boolean",
      "sourceType": "bool"
    }
  ],
  "RawFallbackFilter": [
    {
      "key": "geoip",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "geoip-code",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "ipcidr",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "domain",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "geosite",
      "kind": "list",
      "sourceType": "[]string"
    }
  ],
  "RawClashForAndroid": [
    {
      "key": "append-system-dns",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "ui-subtitle-pattern",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "RawNTP": [
    {
      "key": "enable",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "interval",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "write-to-system",
      "kind": "boolean",
      "sourceType": "bool"
    }
  ],
  "RawTun": [
    {
      "key": "enable",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "device",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "stack",
      "kind": "string",
      "sourceType": "C.TUNStack",
      "choices": [
        "system",
        "gvisor",
        "mixed"
      ]
    },
    {
      "key": "dns-mode",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "dns-hijack",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "auto-route",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "auto-detect-interface",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mtu",
      "kind": "number",
      "sourceType": "uint32"
    },
    {
      "key": "gso",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "gso-max-size",
      "kind": "number",
      "sourceType": "uint32"
    },
    {
      "key": "inet4-address",
      "kind": "list",
      "sourceType": "[]netip.Prefix"
    },
    {
      "key": "inet6-address",
      "kind": "list",
      "sourceType": "[]netip.Prefix"
    },
    {
      "key": "iproute2-table-index",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "iproute2-rule-index",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "auto-redirect",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "auto-redirect-input-mark",
      "kind": "number",
      "sourceType": "uint32"
    },
    {
      "key": "auto-redirect-output-mark",
      "kind": "number",
      "sourceType": "uint32"
    },
    {
      "key": "auto-redirect-iproute2-fallback-rule-index",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "loopback-address",
      "kind": "list",
      "sourceType": "[]netip.Addr"
    },
    {
      "key": "strict-route",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "route-address",
      "kind": "list",
      "sourceType": "[]netip.Prefix"
    },
    {
      "key": "route-address-set",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "route-exclude-address",
      "kind": "list",
      "sourceType": "[]netip.Prefix"
    },
    {
      "key": "route-exclude-address-set",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "include-interface",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "exclude-interface",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "include-uid",
      "kind": "list",
      "sourceType": "[]uint32"
    },
    {
      "key": "include-uid-range",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "exclude-uid",
      "kind": "list",
      "sourceType": "[]uint32"
    },
    {
      "key": "exclude-uid-range",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "exclude-src-port",
      "kind": "list",
      "sourceType": "[]uint16"
    },
    {
      "key": "exclude-src-port-range",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "exclude-dst-port",
      "kind": "list",
      "sourceType": "[]uint16"
    },
    {
      "key": "exclude-dst-port-range",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "include-android-user",
      "kind": "list",
      "sourceType": "[]int"
    },
    {
      "key": "include-package",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "exclude-package",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "include-mac-address",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "exclude-mac-address",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "endpoint-independent-nat",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "udp-timeout",
      "kind": "number",
      "sourceType": "int64"
    },
    {
      "key": "icmp-timeout",
      "kind": "number",
      "sourceType": "int64"
    },
    {
      "key": "disable-icmp-forwarding",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "congestion-controller",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "file-descriptor",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "inet4-route-address",
      "kind": "list",
      "sourceType": "[]netip.Prefix"
    },
    {
      "key": "inet6-route-address",
      "kind": "list",
      "sourceType": "[]netip.Prefix"
    },
    {
      "key": "inet4-route-exclude-address",
      "kind": "list",
      "sourceType": "[]netip.Prefix"
    },
    {
      "key": "inet6-route-exclude-address",
      "kind": "list",
      "sourceType": "[]netip.Prefix"
    },
    {
      "key": "recvmsgx",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "sendmsgx",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "processors-per-channel",
      "kind": "number",
      "sourceType": "int"
    }
  ],
  "RawTuicServer": [
    {
      "key": "enable",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "listen",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "token",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "users",
      "kind": "map",
      "sourceType": "map[string]string"
    },
    {
      "key": "certificate",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "congestion-controller",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "max-idle-time",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "authentication-timeout",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "alpn",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "max-udp-relay-packet-size",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "cwnd",
      "kind": "number",
      "sourceType": "int"
    }
  ],
  "RawIPTables": [
    {
      "key": "enable",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "inbound-interface",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "bypass",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "dns-redirect",
      "kind": "boolean",
      "sourceType": "bool"
    }
  ],
  "RawExperimental": [
    {
      "key": "fingerprints",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "quic-go-disable-gso",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "quic-go-disable-ecn",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "dialer-ip4p-convert",
      "kind": "boolean",
      "sourceType": "bool"
    }
  ],
  "RawProfile": [
    {
      "key": "store-selected",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "store-fake-ip",
      "kind": "boolean",
      "sourceType": "bool"
    }
  ],
  "RawGeoXUrl": [
    {
      "key": "geoip",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "mmdb",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "asn",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "geosite",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "RawSniffer": [
    {
      "key": "enable",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "override-destination",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "sniffing",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "force-domain",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "skip-src-address",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "skip-dst-address",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "skip-domain",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "port-whitelist",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "force-dns-mapping",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "parse-pure-ip",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "sniff",
      "kind": "map",
      "sourceType": "map[string]RawSniffingConfig"
    }
  ],
  "RawSniffingConfig": [
    {
      "key": "ports",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "override-destination",
      "kind": "string",
      "sourceType": "*bool"
    }
  ],
  "RawTLS": [
    {
      "key": "certificate",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "client-auth-type",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "client-auth-cert",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "ech-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "custom-certifactes",
      "kind": "list",
      "sourceType": "[]string"
    }
  ],
  "RawConfig": [
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "socks-port",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "redir-port",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "tproxy-port",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "mixed-port",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ss-config",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "vmess-config",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "inbound-tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "inbound-mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "authentication",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "skip-auth-prefixes",
      "kind": "list",
      "sourceType": "[]netip.Prefix"
    },
    {
      "key": "lan-allowed-ips",
      "kind": "list",
      "sourceType": "[]netip.Prefix"
    },
    {
      "key": "lan-disallowed-ips",
      "kind": "list",
      "sourceType": "[]netip.Prefix"
    },
    {
      "key": "allow-lan",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "bind-address",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "mode",
      "kind": "string",
      "sourceType": "T.TunnelMode",
      "choices": [
        "rule",
        "global",
        "direct"
      ]
    },
    {
      "key": "unified-delay",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "log-level",
      "kind": "string",
      "sourceType": "log.LogLevel",
      "choices": [
        "silent",
        "error",
        "warning",
        "info",
        "debug"
      ]
    },
    {
      "key": "ipv6",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "external-controller",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "external-controller-routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "external-controller-pipe",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "external-controller-unix",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "external-controller-tls",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "external-controller-cors",
      "kind": "map",
      "sourceType": "RawCors"
    },
    {
      "key": "external-ui",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "external-ui-url",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "external-ui-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "external-doh-server",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "secret",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "tunnels",
      "kind": "list",
      "sourceType": "[]LC.Tunnel"
    },
    {
      "key": "geo-auto-update",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "geo-update-interval",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "geodata-mode",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "geodata-loader",
      "kind": "string",
      "sourceType": "string",
      "choices": [
        "standard",
        "memconservative"
      ]
    },
    {
      "key": "geosite-matcher",
      "kind": "string",
      "sourceType": "string",
      "choices": [
        "succinct",
        "mph"
      ]
    },
    {
      "key": "tcp-concurrent",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "find-process-mode",
      "kind": "string",
      "sourceType": "process.FindProcessMode",
      "choices": [
        "always",
        "strict",
        "off"
      ]
    },
    {
      "key": "global-client-fingerprint",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "global-ua",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "etag-support",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "keep-alive-idle",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "keep-alive-interval",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "disable-keep-alive",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "proxy-providers",
      "kind": "map",
      "sourceType": "map[string]map[string]any"
    },
    {
      "key": "rule-providers",
      "kind": "map",
      "sourceType": "map[string]map[string]any"
    },
    {
      "key": "proxies",
      "kind": "list",
      "sourceType": "[]map[string]any",
      "itemKind": "string"
    },
    {
      "key": "proxy-groups",
      "kind": "list",
      "sourceType": "[]map[string]any"
    },
    {
      "key": "rules",
      "kind": "list",
      "sourceType": "[]string"
    },
    {
      "key": "sub-rules",
      "kind": "map",
      "sourceType": "map[string][]string"
    },
    {
      "key": "listeners",
      "kind": "list",
      "sourceType": "[]map[string]any"
    },
    {
      "key": "hosts",
      "kind": "map",
      "sourceType": "map[string]any"
    },
    {
      "key": "dns",
      "kind": "map",
      "sourceType": "RawDNS"
    },
    {
      "key": "ntp",
      "kind": "map",
      "sourceType": "RawNTP"
    },
    {
      "key": "tun",
      "kind": "map",
      "sourceType": "RawTun"
    },
    {
      "key": "tuic-server",
      "kind": "map",
      "sourceType": "RawTuicServer"
    },
    {
      "key": "iptables",
      "kind": "map",
      "sourceType": "RawIPTables"
    },
    {
      "key": "experimental",
      "kind": "map",
      "sourceType": "RawExperimental"
    },
    {
      "key": "profile",
      "kind": "map",
      "sourceType": "RawProfile"
    },
    {
      "key": "geox-url",
      "kind": "map",
      "sourceType": "RawGeoXUrl"
    },
    {
      "key": "sniffer",
      "kind": "map",
      "sourceType": "RawSniffer"
    },
    {
      "key": "tls",
      "kind": "map",
      "sourceType": "RawTLS"
    },
    {
      "key": "clash-for-android",
      "kind": "map",
      "sourceType": "RawClashForAndroid"
    }
  ],
  "Group": [
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "type",
      "kind": "string",
      "sourceType": "string",
      "choices": [
        "select",
        "url-test",
        "fallback",
        "load-balance"
      ]
    },
    {
      "key": "proxies",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "use",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "url",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "interval",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "timeout",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "max-failed-times",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "empty-fallback",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "lazy",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "disable-udp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "filter",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "exclude-filter",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "exclude-type",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "expected-status",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "include-all",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "include-all-proxies",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "include-all-providers",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "hidden",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "icon",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "tolerance",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "strategy",
      "kind": "string",
      "sourceType": "string",
      "choices": [
        "consistent-hashing",
        "round-robin",
        "sticky-sessions"
      ]
    }
  ],
  "RuleProvider": [
    {
      "key": "type",
      "kind": "string",
      "choices": [
        "http",
        "file",
        "inline"
      ],
      "sourceType": "string",
      "required": true
    },
    {
      "key": "behavior",
      "kind": "string",
      "choices": [
        "domain",
        "ipcidr",
        "classical"
      ],
      "sourceType": "string",
      "required": true
    },
    {
      "key": "format",
      "kind": "string",
      "choices": [
        "yaml",
        "text",
        "mrs"
      ],
      "sourceType": "string"
    },
    {
      "key": "url",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "path",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "interval",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "size-limit",
      "kind": "number",
      "sourceType": "int64"
    },
    {
      "key": "payload",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "header",
      "kind": "map",
      "sourceType": "map[string][]string"
    },
    {
      "key": "path-in-bundle",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "ProxyProvider": [
    {
      "key": "type",
      "kind": "string",
      "choices": [
        "http",
        "file",
        "inline"
      ],
      "sourceType": "string",
      "required": true
    },
    {
      "key": "url",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "path",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "interval",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "filter",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "exclude-filter",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "exclude-type",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "health-check",
      "kind": "map",
      "sourceType": "healthCheckSchema"
    },
    {
      "key": "override",
      "kind": "map",
      "sourceType": "overrideSchema"
    },
    {
      "key": "payload",
      "kind": "list",
      "sourceType": "[]map[string]any",
      "itemKind": "map"
    },
    {
      "key": "header",
      "kind": "map",
      "sourceType": "map[string][]string"
    },
    {
      "key": "size-limit",
      "kind": "number",
      "sourceType": "int64"
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "age-secret-key",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "AnyTLSOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int",
      "required": true
    },
    {
      "key": "password",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "alpn",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "sni",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "ech-opts",
      "kind": "map",
      "sourceType": "ECHOptions"
    },
    {
      "key": "shadow-tls-opts",
      "kind": "map",
      "sourceType": "ShadowTLSOptions"
    },
    {
      "key": "restls-opts",
      "kind": "map",
      "sourceType": "RestlsOptions"
    },
    {
      "key": "jls-opts",
      "kind": "map",
      "sourceType": "JLSOptions"
    },
    {
      "key": "client-fingerprint",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "skip-cert-verify",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "name-cert-verify",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "fingerprint",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "certificate",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "udp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "client-metadata",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "idle-session-check-interval",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "idle-session-timeout",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "min-idle-session",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "disable-reuse",
      "kind": "boolean",
      "sourceType": "bool"
    }
  ],
  "BasicOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer"
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "DirectOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    }
  ],
  "DnsOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    }
  ],
  "EasyTierOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "network-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "network-secret",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "hostname",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "ipv4",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "dhcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "peers",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "listeners",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "no-listener",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mapped-listeners",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "exit-nodes",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "proxy-networks",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "instance-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "state-dir",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "udp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "accept-dns",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "enable-exit-node",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "enable-encryption",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "encryption-algorithm",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-mode",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "latency-first",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "disable-p2p",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "enable-kcp-proxy",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "disable-kcp-input",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "enable-quic-proxy",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "disable-quic-input",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mtu",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "tld-dns-zone",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "secure-mode",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "local-private-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "local-public-key",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "ECHOptions": [
    {
      "key": "enable",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "config",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "query-server-name",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "GostRelayOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int",
      "required": true
    },
    {
      "key": "forward",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "udp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "tls",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mux",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "sni",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "username",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "password",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "skip-cert-verify",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "name-cert-verify",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "fingerprint",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "certificate",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "client-fingerprint",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "HttpOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int",
      "required": true
    },
    {
      "key": "username",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "password",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "tls",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "sni",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "skip-cert-verify",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "name-cert-verify",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "fingerprint",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "certificate",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "headers",
      "kind": "map",
      "sourceType": "map[string]string"
    }
  ],
  "HysteriaOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ports",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "protocol",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "obfs-protocol",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "up",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "up-speed",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "down",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "down-speed",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "auth",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "auth-str",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "obfs",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "sni",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "ech-opts",
      "kind": "map",
      "sourceType": "ECHOptions"
    },
    {
      "key": "skip-cert-verify",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "name-cert-verify",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "fingerprint",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "certificate",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "alpn",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "recv-window-conn",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "recv-window",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "disable-mtu-discovery",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "fast-open",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "hop-interval",
      "kind": "number",
      "sourceType": "int"
    }
  ],
  "Hysteria2Option": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ports",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "hop-interval",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "up",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "down",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "password",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "obfs",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "obfs-password",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "obfs-min-packet-size",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "obfs-max-packet-size",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "sni",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "ech-opts",
      "kind": "map",
      "sourceType": "ECHOptions"
    },
    {
      "key": "skip-cert-verify",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "name-cert-verify",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "fingerprint",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "certificate",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "alpn",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "cwnd",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "bbr-profile",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "udp-mtu",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "handshake-timeout",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "realm-opts",
      "kind": "map",
      "sourceType": "Hysteria2RealmOption"
    },
    {
      "key": "initial-stream-receive-window",
      "kind": "number",
      "sourceType": "uint64"
    },
    {
      "key": "max-stream-receive-window",
      "kind": "number",
      "sourceType": "uint64"
    },
    {
      "key": "initial-connection-receive-window",
      "kind": "number",
      "sourceType": "uint64"
    },
    {
      "key": "max-connection-receive-window",
      "kind": "number",
      "sourceType": "uint64"
    }
  ],
  "Hysteria2RealmOption": [
    {
      "key": "enable",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "server-url",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "token",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "realm-id",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "stun-servers",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "sni",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "skip-cert-verify",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "name-cert-verify",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "fingerprint",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "certificate",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "alpn",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    }
  ],
  "JLSOptions": [
    {
      "key": "username",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "password",
      "kind": "string",
      "sourceType": "string",
      "required": true
    }
  ],
  "MasqueOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int",
      "required": true
    },
    {
      "key": "private-key",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "public-key",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "ip",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "ipv6",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "uri",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "sni",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "mtu",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "udp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "handshake-timeout",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "skip-cert-verify",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "name-cert-verify",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "network",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "congestion-controller",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "cwnd",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "bbr-profile",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "ip-stack",
      "kind": "map",
      "sourceType": "IPStackOption"
    },
    {
      "key": "remote-dns-resolve",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "dns",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    }
  ],
  "MieruOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "port-range",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "transport",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "udp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "username",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "password",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "multiplexing",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "handshake-mode",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "traffic-pattern",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "OpenVPNOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int",
      "required": true
    },
    {
      "key": "proto",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "dev",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "cipher",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "data-ciphers",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "data-ciphers-fallback",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "auth",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "comp-lzo",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "ca",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "cert",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "tls-auth",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "key-direction",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "tls-crypt",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "tls-crypt-v2",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "username",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "password",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "peer-info",
      "kind": "map",
      "sourceType": "map[string]string"
    },
    {
      "key": "ping",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ping-restart",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "tran-window",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "handshake-timeout",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "mtu",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "udp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "ip-stack",
      "kind": "map",
      "sourceType": "IPStackOption"
    },
    {
      "key": "remote-dns-resolve",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "dns",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    }
  ],
  "RealityOptions": [
    {
      "key": "public-key",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "short-id",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "support-x25519mlkem768",
      "kind": "boolean",
      "sourceType": "bool"
    }
  ],
  "RejectOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    }
  ],
  "RematchOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "target-rematch-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "target-sub-rule",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "RestlsOptions": [
    {
      "key": "password",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "version-hint",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "restls-script",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "ShadowQuicOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int",
      "required": true
    },
    {
      "key": "username",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "password",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "sni",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "alpn",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "quic-versions",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "udp-over-stream",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "zero-rtt",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "keep-alive-interval",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "congestion-controller",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "up",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "down",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "cwnd",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "bbr-profile",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "recv-window-conn",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "recv-window",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "disable-mtu-discovery",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "max-datagram-frame-size",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "max-open-streams",
      "kind": "number",
      "sourceType": "int"
    }
  ],
  "ShadowSocksOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int",
      "required": true
    },
    {
      "key": "password",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "cipher",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "udp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "plugin",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "plugin-opts",
      "kind": "map",
      "sourceType": "map[string]any"
    },
    {
      "key": "udp-over-tcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "udp-over-tcp-version",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "client-fingerprint",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "ShadowSocksROption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int",
      "required": true
    },
    {
      "key": "password",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "cipher",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "obfs",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "obfs-param",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "protocol",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "protocol-param",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "udp",
      "kind": "boolean",
      "sourceType": "bool"
    }
  ],
  "ShadowTLSOptions": [
    {
      "key": "password",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "version",
      "kind": "number",
      "sourceType": "int"
    }
  ],
  "SingMuxOption": [
    {
      "key": "enabled",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "protocol",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "max-connections",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "min-streams",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "max-streams",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "padding",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "statistic",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "only-tcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "brutal-opts",
      "kind": "map",
      "sourceType": "BrutalOption"
    }
  ],
  "BrutalOption": [
    {
      "key": "enabled",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "up",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "down",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "SnellOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int",
      "required": true
    },
    {
      "key": "psk",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "udp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "version",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "reuse",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mode",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "obfs-opts",
      "kind": "map",
      "sourceType": "map[string]any"
    },
    {
      "key": "client-fingerprint",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "Socks5Option": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int",
      "required": true
    },
    {
      "key": "username",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "password",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "tls",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "udp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "skip-cert-verify",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "name-cert-verify",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "fingerprint",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "certificate",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-key",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "SshOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int",
      "required": true
    },
    {
      "key": "username",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "password",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-key-passphrase",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "host-key",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "host-key-algorithms",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    }
  ],
  "SudokuOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int",
      "required": true
    },
    {
      "key": "key",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "aead-method",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "padding-min",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "padding-max",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "table-type",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "enable-pure-downlink",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "http-mask",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "http-mask-mode",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "http-mask-tls",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "http-mask-host",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "path-root",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "multiplex",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "http-mask-multiplex",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "httpmask",
      "kind": "map",
      "sourceType": "SudokuHTTPMaskOptions"
    },
    {
      "key": "custom-table",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "custom-tables",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    }
  ],
  "SudokuHTTPMaskOptions": [
    {
      "key": "disable",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mode",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "tls",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "host",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "path-root",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "multiplex",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "TailscaleOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "hostname",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "auth-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "control-url",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "state-dir",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "ephemeral",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "udp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "accept-routes",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "exit-node",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "exit-node-allow-lan-access",
      "kind": "boolean",
      "sourceType": "bool"
    }
  ],
  "TLSMirrorOptions": [
    {
      "key": "primary-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "explicit-nonce-ciphersuites",
      "kind": "list",
      "sourceType": "[]uint16",
      "itemKind": "number"
    },
    {
      "key": "defer-instance-derived-write-time",
      "kind": "map",
      "sourceType": "TLSMirrorTimeSpec"
    },
    {
      "key": "transport-layer-padding",
      "kind": "map",
      "sourceType": "TLSMirrorTransportLayerPadding"
    },
    {
      "key": "connection-enrolment",
      "kind": "map",
      "sourceType": "TLSMirrorConnectionEnrolment"
    },
    {
      "key": "embedded-traffic-generator",
      "kind": "map",
      "sourceType": "TLSMirrorTrafficGenerator"
    },
    {
      "key": "sequence-watermarking-enabled",
      "kind": "boolean",
      "sourceType": "bool"
    }
  ],
  "TLSMirrorConnectionEnrolment": [
    {
      "key": "primary-ingress-outbound",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "primary-egress-outbound",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "TLSMirrorTimeSpec": [
    {
      "key": "base-nanoseconds",
      "kind": "number",
      "sourceType": "uint64"
    },
    {
      "key": "uniform-random-multiplier-nanoseconds",
      "kind": "number",
      "sourceType": "uint64"
    }
  ],
  "TLSMirrorTransportLayerPadding": [
    {
      "key": "enabled",
      "kind": "boolean",
      "sourceType": "bool"
    }
  ],
  "TLSMirrorTrafficGenerator": [
    {
      "key": "steps",
      "kind": "list",
      "sourceType": "[]TLSMirrorTrafficStep",
      "itemKind": "map",
      "itemSchema": "TLSMirrorTrafficStep"
    }
  ],
  "TLSMirrorTrafficStep": [
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "host",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "path",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "method",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "headers",
      "kind": "list",
      "sourceType": "[]TLSMirrorTrafficHeader",
      "itemKind": "map",
      "itemSchema": "TLSMirrorTrafficHeader"
    },
    {
      "key": "next-step",
      "kind": "list",
      "sourceType": "[]TLSMirrorTrafficTransferCandidate",
      "itemKind": "map",
      "itemSchema": "TLSMirrorTrafficTransferCandidate"
    },
    {
      "key": "connection-ready",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "connection-recall-exit",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "wait-time",
      "kind": "map",
      "sourceType": "TLSMirrorTimeSpec"
    },
    {
      "key": "h2-do-not-wait-for-download-finish",
      "kind": "boolean",
      "sourceType": "bool"
    }
  ],
  "TLSMirrorTrafficHeader": [
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "value",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "values",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    }
  ],
  "TLSMirrorTrafficTransferCandidate": [
    {
      "key": "weight",
      "kind": "number",
      "sourceType": "int32"
    },
    {
      "key": "goto-location",
      "kind": "number",
      "sourceType": "int"
    }
  ],
  "TrojanOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int",
      "required": true
    },
    {
      "key": "password",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "alpn",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "sni",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "skip-cert-verify",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "name-cert-verify",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "fingerprint",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "certificate",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "udp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "network",
      "kind": "string",
      "sourceType": "string",
      "choices": [
        "tcp",
        "ws",
        "grpc",
        "http",
        "h2"
      ]
    },
    {
      "key": "ech-opts",
      "kind": "map",
      "sourceType": "ECHOptions"
    },
    {
      "key": "shadow-tls-opts",
      "kind": "map",
      "sourceType": "ShadowTLSOptions"
    },
    {
      "key": "restls-opts",
      "kind": "map",
      "sourceType": "RestlsOptions"
    },
    {
      "key": "jls-opts",
      "kind": "map",
      "sourceType": "JLSOptions"
    },
    {
      "key": "reality-opts",
      "kind": "map",
      "sourceType": "RealityOptions"
    },
    {
      "key": "grpc-opts",
      "kind": "map",
      "sourceType": "GrpcOptions"
    },
    {
      "key": "ws-opts",
      "kind": "map",
      "sourceType": "WSOptions"
    },
    {
      "key": "ss-opts",
      "kind": "map",
      "sourceType": "TrojanSSOption"
    },
    {
      "key": "client-fingerprint",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "TrojanSSOption": [
    {
      "key": "enabled",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "method",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "password",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "TrustTunnelOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int",
      "required": true
    },
    {
      "key": "username",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "password",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "alpn",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "sni",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "ech-opts",
      "kind": "map",
      "sourceType": "ECHOptions"
    },
    {
      "key": "client-fingerprint",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "skip-cert-verify",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "name-cert-verify",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "fingerprint",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "certificate",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "udp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "health-check",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "quic",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "congestion-controller",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "cwnd",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "bbr-profile",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "max-connections",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "min-streams",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "max-streams",
      "kind": "number",
      "sourceType": "int"
    }
  ],
  "TuicOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int",
      "required": true
    },
    {
      "key": "token",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "uuid",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "password",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "ip",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "heartbeat-interval",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "alpn",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "reduce-rtt",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "request-timeout",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "udp-relay-mode",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "congestion-controller",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "disable-sni",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "max-udp-relay-packet-size",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "fast-open",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "max-open-streams",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "cwnd",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "bbr-profile",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "skip-cert-verify",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "name-cert-verify",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "fingerprint",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "certificate",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "recv-window-conn",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "recv-window",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "disable-mtu-discovery",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "max-datagram-frame-size",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "sni",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "ech-opts",
      "kind": "map",
      "sourceType": "ECHOptions"
    },
    {
      "key": "udp-over-stream",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "udp-over-stream-version",
      "kind": "number",
      "sourceType": "int"
    }
  ],
  "VlessOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int",
      "required": true
    },
    {
      "key": "uuid",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "flow",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "tls",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "alpn",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "udp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "packet-addr",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "xudp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "packet-encoding",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "encryption",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "network",
      "kind": "string",
      "sourceType": "string",
      "choices": [
        "tcp",
        "ws",
        "grpc",
        "http",
        "h2",
        "xhttp"
      ]
    },
    {
      "key": "ech-opts",
      "kind": "map",
      "sourceType": "ECHOptions"
    },
    {
      "key": "shadow-tls-opts",
      "kind": "map",
      "sourceType": "ShadowTLSOptions"
    },
    {
      "key": "restls-opts",
      "kind": "map",
      "sourceType": "RestlsOptions"
    },
    {
      "key": "jls-opts",
      "kind": "map",
      "sourceType": "JLSOptions"
    },
    {
      "key": "reality-opts",
      "kind": "map",
      "sourceType": "RealityOptions"
    },
    {
      "key": "http-opts",
      "kind": "map",
      "sourceType": "HTTPOptions"
    },
    {
      "key": "h2-opts",
      "kind": "map",
      "sourceType": "HTTP2Options"
    },
    {
      "key": "grpc-opts",
      "kind": "map",
      "sourceType": "GrpcOptions"
    },
    {
      "key": "ws-opts",
      "kind": "map",
      "sourceType": "WSOptions"
    },
    {
      "key": "xhttp-opts",
      "kind": "map",
      "sourceType": "XHTTPOptions"
    },
    {
      "key": "ws-headers",
      "kind": "map",
      "sourceType": "map[string]string"
    },
    {
      "key": "skip-cert-verify",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "name-cert-verify",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "fingerprint",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "certificate",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "servername",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "client-fingerprint",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "XHTTPOptions": [
    {
      "key": "path",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "host",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "mode",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "headers",
      "kind": "map",
      "sourceType": "map[string]string"
    },
    {
      "key": "no-grpc-header",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "x-padding-bytes",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "x-padding-obfs-mode",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "x-padding-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "x-padding-header",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "x-padding-placement",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "x-padding-method",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "uplink-http-method",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "session-placement",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "session-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "session-table",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "session-length",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "seq-placement",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "seq-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "uplink-data-placement",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "uplink-data-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "uplink-chunk-size",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "sc-max-each-post-bytes",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "sc-min-posts-interval-ms",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "reuse-settings",
      "kind": "map",
      "sourceType": "XHTTPReuseSettings"
    },
    {
      "key": "download-settings",
      "kind": "map",
      "sourceType": "XHTTPDownloadSettings"
    }
  ],
  "XHTTPReuseSettings": [
    {
      "key": "max-concurrency",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "max-connections",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "c-max-reuse-times",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "h-max-request-times",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "h-max-reusable-secs",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "h-keep-alive-period",
      "kind": "number",
      "sourceType": "int"
    }
  ],
  "XHTTPDownloadSettings": [
    {
      "key": "path",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "host",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "headers",
      "kind": "map",
      "sourceType": "map[string]string"
    },
    {
      "key": "reuse-settings",
      "kind": "map",
      "sourceType": "XHTTPReuseSettings"
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "tls",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "alpn",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "ech-opts",
      "kind": "map",
      "sourceType": "ECHOptions"
    },
    {
      "key": "shadow-tls-opts",
      "kind": "map",
      "sourceType": "ShadowTLSOptions"
    },
    {
      "key": "restls-opts",
      "kind": "map",
      "sourceType": "RestlsOptions"
    },
    {
      "key": "jls-opts",
      "kind": "map",
      "sourceType": "JLSOptions"
    },
    {
      "key": "reality-opts",
      "kind": "map",
      "sourceType": "RealityOptions"
    },
    {
      "key": "skip-cert-verify",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "name-cert-verify",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "fingerprint",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "certificate",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "servername",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "client-fingerprint",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "VmessOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int",
      "required": true
    },
    {
      "key": "uuid",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "alterId",
      "kind": "number",
      "sourceType": "int",
      "required": true
    },
    {
      "key": "cipher",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "udp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "network",
      "kind": "string",
      "sourceType": "string",
      "choices": [
        "tcp",
        "ws",
        "grpc",
        "http",
        "h2"
      ]
    },
    {
      "key": "tls",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "alpn",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "skip-cert-verify",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "name-cert-verify",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "fingerprint",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "certificate",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "servername",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "ech-opts",
      "kind": "map",
      "sourceType": "ECHOptions"
    },
    {
      "key": "shadow-tls-opts",
      "kind": "map",
      "sourceType": "ShadowTLSOptions"
    },
    {
      "key": "restls-opts",
      "kind": "map",
      "sourceType": "RestlsOptions"
    },
    {
      "key": "jls-opts",
      "kind": "map",
      "sourceType": "JLSOptions"
    },
    {
      "key": "reality-opts",
      "kind": "map",
      "sourceType": "RealityOptions"
    },
    {
      "key": "tlsmirror-opts",
      "kind": "map",
      "sourceType": "TLSMirrorOptions"
    },
    {
      "key": "mekya-opts",
      "kind": "map",
      "sourceType": "MekyaOptions"
    },
    {
      "key": "mkcp-opts",
      "kind": "map",
      "sourceType": "MKCPOptions"
    },
    {
      "key": "http-opts",
      "kind": "map",
      "sourceType": "HTTPOptions"
    },
    {
      "key": "h2-opts",
      "kind": "map",
      "sourceType": "HTTP2Options"
    },
    {
      "key": "grpc-opts",
      "kind": "map",
      "sourceType": "GrpcOptions"
    },
    {
      "key": "ws-opts",
      "kind": "map",
      "sourceType": "WSOptions"
    },
    {
      "key": "packet-addr",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "xudp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "packet-encoding",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "global-padding",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "authenticated-length",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "client-fingerprint",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "MKCPOptions": [
    {
      "key": "mtu",
      "kind": "number",
      "sourceType": "uint32"
    },
    {
      "key": "tti",
      "kind": "number",
      "sourceType": "uint32"
    },
    {
      "key": "uplink-capacity",
      "kind": "number",
      "sourceType": "uint32"
    },
    {
      "key": "downlink-capacity",
      "kind": "number",
      "sourceType": "uint32"
    },
    {
      "key": "congestion",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "write-buffer",
      "kind": "number",
      "sourceType": "uint32"
    },
    {
      "key": "read-buffer",
      "kind": "number",
      "sourceType": "uint32"
    },
    {
      "key": "seed",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "header",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "MekyaOptions": [
    {
      "key": "url",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "h2-pool-size",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "max-write-delay",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "max-request-size",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "polling-interval-initial",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "max-write-size",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "max-write-duration-ms",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "max-simultaneous-write-connection",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "packet-writing-buffer",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "kcp",
      "kind": "map",
      "sourceType": "MKCPOptions"
    }
  ],
  "HTTPOptions": [
    {
      "key": "method",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "path",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "headers",
      "kind": "map",
      "sourceType": "map[string][]string"
    }
  ],
  "HTTP2Options": [
    {
      "key": "host",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "path",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "GrpcOptions": [
    {
      "key": "grpc-service-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "grpc-user-agent",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "ping-interval",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "max-connections",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "min-streams",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "max-streams",
      "kind": "number",
      "sourceType": "int"
    }
  ],
  "WSOptions": [
    {
      "key": "path",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "headers",
      "kind": "map",
      "sourceType": "map[string]string"
    },
    {
      "key": "max-early-data",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "early-data-header-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "v2ray-http-upgrade",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "v2ray-http-upgrade-fast-open",
      "kind": "boolean",
      "sourceType": "bool"
    }
  ],
  "WireGuardOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "public-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "pre-shared-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "reserved",
      "kind": "list",
      "sourceType": "[]uint8",
      "itemKind": "number"
    },
    {
      "key": "allowed-ips",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "ip",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "ipv6",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "private-key",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "workers",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "mtu",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "udp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "persistent-keepalive",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-stack",
      "kind": "map",
      "sourceType": "IPStackOption"
    },
    {
      "key": "amnezia-wg-option",
      "kind": "map",
      "sourceType": "AmneziaWGOption"
    },
    {
      "key": "peers",
      "kind": "list",
      "sourceType": "[]WireGuardPeerOption",
      "itemKind": "map",
      "itemSchema": "WireGuardPeerOption"
    },
    {
      "key": "remote-dns-resolve",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "dns",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "refresh-server-ip-interval",
      "kind": "number",
      "sourceType": "int"
    }
  ],
  "WireGuardPeerOption": [
    {
      "key": "server",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "port",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "public-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "pre-shared-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "reserved",
      "kind": "list",
      "sourceType": "[]uint8",
      "itemKind": "number"
    },
    {
      "key": "allowed-ips",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    }
  ],
  "AmneziaWGOption": [
    {
      "key": "version",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "jc",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "jmin",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "jmax",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "s1",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "s2",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "s3",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "s4",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "h1",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "h2",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "h3",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "h4",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "i1",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "i2",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "i3",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "i4",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "i5",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "j1",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "j2",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "j3",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "itime",
      "kind": "number",
      "sourceType": "int64"
    },
    {
      "key": "header-protection-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "content-padding-addition",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "rekey-after-time",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "rekey-timeout",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "reject-after-time",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "keepalive-timeout",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "max-handshake-attempts",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "random-trailers",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "disable-cookies",
      "kind": "boolean",
      "sourceType": "bool"
    }
  ],
  "IPStackOption": [
    {
      "key": "mode",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "congestion-controller",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "ZeroTierOption": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "C.DNSPrefer",
      "choices": [
        "dual",
        "ipv4",
        "ipv6",
        "ipv4-prefer",
        "ipv6-prefer"
      ]
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "name",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "network",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "state-dir",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "identity-secret",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "planet",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "mtu",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-stack",
      "kind": "map",
      "sourceType": "IPStackOption"
    },
    {
      "key": "physical-mtu",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "udp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "remote-dns-resolve",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "dns",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "low-bandwidth",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "encrypted-hello",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "primary-port",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "secondary-port",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "tcp-fallback-mode",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "tcp-fallback-relay",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "orbit",
      "kind": "list",
      "sourceType": "[]ZeroTierOrbitOption",
      "itemKind": "map",
      "itemSchema": "ZeroTierOrbitOption"
    },
    {
      "key": "remote-trace-target",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "remote-trace-level",
      "kind": "number",
      "sourceType": "uint64"
    }
  ],
  "ZeroTierOrbitOption": [
    {
      "key": "world",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "seed",
      "kind": "string",
      "sourceType": "string",
      "required": true
    }
  ],
  "overrideSchema": [
    {
      "key": "tfo",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "mptcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "udp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "udp-over-tcp",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "up",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "down",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "skip-cert-verify",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "name-cert-verify",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "interface-name",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "routing-mark",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "ip-version",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "additional-prefix",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "additional-suffix",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "proxy-name",
      "kind": "list",
      "sourceType": "[]overrideProxyNameSchema",
      "itemKind": "map",
      "itemSchema": "overrideProxyNameSchema"
    },
    {
      "key": "override-expr",
      "kind": "list",
      "sourceType": "[]OverrideExpr"
    }
  ],
  "overrideProxyNameSchema": [
    {
      "key": "pattern",
      "kind": "string",
      "sourceType": "regexp2.Regexp",
      "required": true
    },
    {
      "key": "target",
      "kind": "string",
      "sourceType": "string",
      "required": true
    }
  ],
  "healthCheckSchema": [
    {
      "key": "enable",
      "kind": "boolean",
      "sourceType": "bool",
      "required": true
    },
    {
      "key": "url",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "interval",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "timeout",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "lazy",
      "kind": "boolean",
      "sourceType": "bool"
    },
    {
      "key": "expected-status",
      "kind": "string",
      "sourceType": "string"
    }
  ],
  "proxyProviderSchema": [
    {
      "key": "type",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "path",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "url",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "interval",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "filter",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "exclude-filter",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "exclude-type",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "dialer-proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "size-limit",
      "kind": "number",
      "sourceType": "int64"
    },
    {
      "key": "payload",
      "kind": "list",
      "sourceType": "[]map[string]any",
      "itemKind": "map"
    },
    {
      "key": "age-secret-key",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "health-check",
      "kind": "map",
      "sourceType": "healthCheckSchema"
    },
    {
      "key": "override",
      "kind": "map",
      "sourceType": "overrideSchema"
    },
    {
      "key": "header",
      "kind": "map",
      "sourceType": "map[string][]string"
    }
  ],
  "ruleProviderSchema": [
    {
      "key": "type",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "behavior",
      "kind": "string",
      "sourceType": "string",
      "required": true
    },
    {
      "key": "path",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "url",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "proxy",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "format",
      "kind": "string",
      "sourceType": "string"
    },
    {
      "key": "interval",
      "kind": "number",
      "sourceType": "int"
    },
    {
      "key": "size-limit",
      "kind": "number",
      "sourceType": "int64"
    },
    {
      "key": "payload",
      "kind": "list",
      "sourceType": "[]string",
      "itemKind": "string"
    },
    {
      "key": "header",
      "kind": "map",
      "sourceType": "map[string][]string"
    },
    {
      "key": "path-in-bundle",
      "kind": "string",
      "sourceType": "string"
    }
  ]
}
export const protocolSchemas: Record<string,string> = {
  "ss": "ShadowSocksOption",
  "ssr": "ShadowSocksROption",
  "socks5": "Socks5Option",
  "http": "HttpOption",
  "vmess": "VmessOption",
  "vless": "VlessOption",
  "snell": "SnellOption",
  "trojan": "TrojanOption",
  "hysteria": "HysteriaOption",
  "hysteria2": "Hysteria2Option",
  "wireguard": "WireGuardOption",
  "tuic": "TuicOption",
  "shadowquic": "ShadowQuicOption",
  "gost-relay": "GostRelayOption",
  "direct": "DirectOption",
  "dns": "DnsOption",
  "reject": "RejectOption",
  "rematch": "RematchOption",
  "ssh": "SshOption",
  "mieru": "MieruOption",
  "anytls": "AnyTLSOption",
  "sudoku": "SudokuOption",
  "masque": "MasqueOption",
  "trusttunnel": "TrustTunnelOption",
  "openvpn": "OpenVPNOption",
  "tailscale": "TailscaleOption",
  "zerotier": "ZeroTierOption",
  "easytier": "EasyTierOption"
}
// Go decoder tags indicate representation, not runtime-required fields.
// Only mark the reviewed common mandatory fields; protocol-specific alternatives
// (e.g. Hysteria ports, WireGuard peers, SSH authentication) remain advisory.
const reviewedRequired: Record<string,string[]> = {
  ss:['server','port','password','cipher'], ssr:['server','port','password','cipher','obfs','protocol'],
  socks5:['server','port'], http:['server','port'],
  vmess:['server','port','uuid'], vless:['server','port','uuid'],
  snell:['server','port','psk'], trojan:['server','port','password'],
  hysteria:['server'], hysteria2:['server'], wireguard:['private-key'],
  anytls:['server','port','password'], ssh:['server','port','username'],
}
export function proxyFields(type:unknown):Field[] {
  const name=String(type)
  const fields=schema[protocolSchemas[name] ?? ""] ?? []
  return [{key:"type",kind:"string",choices:Object.keys(protocolSchemas),required:true}, ...fields.map(f=>({...f,required:f.key==='name'||(reviewedRequired[name]??[]).includes(f.key)}))]
}
