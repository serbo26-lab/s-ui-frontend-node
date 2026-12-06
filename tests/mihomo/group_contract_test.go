package outboundgroup

import (
	"testing"

	"github.com/metacubex/mihomo/adapter"
	"github.com/metacubex/mihomo/adapter/outbound"
	C "github.com/metacubex/mihomo/constant"
	P "github.com/metacubex/mihomo/constant/provider"
)

func TestConstructorGroupContract(t *testing.T) {
	proxies := map[string]C.Proxy{
		"DIRECT": adapter.NewProxy(outbound.NewDirect()),
		"REJECT": adapter.NewProxy(outbound.NewReject()),
		"COMPATIBLE": adapter.NewProxy(outbound.NewCompatible()),
	}
	providers := map[string]P.ProxyProvider{}
	base := map[string]any{"name": "Base", "type": "select", "proxies": []string{"DIRECT"}}
	group, err := ParseProxyGroup(base, proxies, providers, nil, nil)
	if err != nil { t.Fatal(err) }
	proxies["Base"] = adapter.NewProxy(group)
	cases := []struct { name string; extra map[string]any; valid bool }{
		{"manual actions and group", map[string]any{"proxies": []string{"DIRECT", "Base", "REJECT"}}, true},
		{"automatic action allowed", map[string]any{"type": "url-test", "proxies": []string{"DIRECT"}, "interval": 0}, true},
		{"empty fallback action", map[string]any{"empty-fallback": "REJECT"}, true},
		{"empty fallback group", map[string]any{"empty-fallback": "Base"}, false},
		{"selector default", map[string]any{"default-selected": "REJECT"}, true},
		{"removed relay", map[string]any{"type": "relay"}, false},
		{"load balance user hash", map[string]any{"type": "load-balance", "strategy": "consistent-hashing", "hash-key": "in-user"}, true},
		{"round robin hash conflict", map[string]any{"type": "load-balance", "strategy": "round-robin", "hash-key": "in-user"}, false},
		{"unknown hash", map[string]any{"type": "load-balance", "hash-key": "unknown"}, false},
		{"status ranges", map[string]any{"expected-status": "200/204/301-302"}, true},
		{"invalid status", map[string]any{"expected-status": "not-status"}, false},
		{"unknown provider", map[string]any{"use": []string{"missing"}}, false},
	}
	for _, tc := range cases { t.Run(tc.name, func(t *testing.T) {
		value := map[string]any{"name": tc.name, "type": "select", "proxies": []string{"DIRECT", "REJECT"}, "url": "http://127.0.0.1:9", "interval": 0}
		for key, item := range tc.extra { value[key] = item }
		_, err := ParseProxyGroup(value, proxies, providers, nil, nil)
		if (err == nil) != tc.valid { t.Fatalf("valid=%v, error=%v", tc.valid, err) }
	}) }
}
