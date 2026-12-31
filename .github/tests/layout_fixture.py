"""Synthetic, headless layout fixture. No credentials or external requests."""
import json


def populated_layout(base, settings, client, now):
    names = [f"Fixture {i}" + ("-" + "long-name-" * 8 if i % 2 == 0 else "") for i in range(1, 7)]
    domain = "long-" + "a" * 50 + ".example.test"
    ipv6 = "2001:db8:0:1:abcd:9876:1234:5678"
    numbered = list(enumerate(names, 1))
    clients = [dict(client, id=i, name=name, desc="Long description " * i,
                    group="fixture-group-" + "x" * i, createdAt=now, onlineAt=now,
                    volume=107374182400, up=1024, down=2048, ip_control=dict(limit=4, active=2))
               for i, name in numbered]
    nodes = [dict(id=i, name=name, enable=True, address=ipv6,
                  linkaddress=f"node-{i}.example.test", template_id=0, desired_revision=1,
                  applied_revision=1, last_seen=now, assignment_mode="node", agent_protocol=2,
                  template_target_version=1, groups=[], warp_only_groups=[])
             for i, name in numbered]
    inbounds = [dict(id=i, tag=name, type="vless", enable=True, listen=ipv6,
                     listen_port=12345, tls_id=0, users=[]) for i, name in numbered]
    rules = [dict(id=i, stamp="fixture", name=name, enable=i != 2,
                  rule=dict(action="route", outbound=names[0],
                            domain_suffix=[domain, "example.test"])) for i, name in numbered]
    config = dict(log=dict(level="info"), dns=dict(final=names[0]),
                  route=dict(default_domain_resolver=names[0], rule_set=[
                      dict(type="local", tag=name, format="source", path=f"/fixture/rule-{i}.json")
                      for i, name in numbered[:3]]),
                  experimental={}, http_clients=[])
    snapshot = dict(config=config, configStamp="fixture", changeStamp="fixture", time=now, maintenance=True, clients=clients, inbounds=inbounds,
                    subURI="https://sub.example.test/feed/",
                    subDeliveryFormats=["plain", "happ", "clash", "json", "shadowrocket"],
                    subImportFormats=["clash", "happ", "shadowrocket"],
                    outbounds=[dict(id=i, tag=name, type="socks", server=domain, server_port=1080)
                               for i, name in numbered],
                    services=[dict(id=i, tag=name, type="ssm-api", listen=ipv6, listen_port=9000,
                                   servers={}, tls_id=0) for i, name in numbered],
                    tls=[dict(id=i, name=name, server=dict(enabled=True, server_name=domain),
                              client=dict(enabled=True, server_name=domain)) for i, name in numbered],
                    rules=rules,
                    dnsservers=[dict(id=i, stamp="fixture", tag=name, type="https", server=domain)
                                for i, name in numbered],
                    dnsrules=[dict(id=i, stamp="fixture", name=name, enable=i != 2,
                                   rule=dict(action="route", server=names[0], domain_suffix=[domain]))
                              for i, name in numbered[:3]])
    apps = json.dumps({
        "clash": dict(launch="clashmi://install-config?url={encoded}", ios="https://apps.example.test/clash"),
        "happ": dict(launch="happ://add/{url}", ios="https://apps.example.test/happ"),
        "shadowrocket": dict(launch="shadowrocket://add/{url}", ios="https://apps.example.test/rocket"),
    })
    panel_settings = dict(settings, subURI="https://sub.example.test/feed/",
                          subImportEnabled="true", subImportApps=apps, subHappRouting="",
                          subShadowrocket="true", subShadowrocketIP="",
                          subShadowrocketConf="[Rule]\nDOMAIN-SUFFIX,example.test,PROXY\nFINAL,PROXY\n[Proxy Group]\nAuto = select,DIRECT,PROXY\n",
                          subShadowrocketChains='[{"profile_id":1,"inbound_id":1}]',
                          subShadowrocketWarpOnlyChains='[{"profile_id":1,"node_id":2}]',
                          subShadowrocketFilter='{"version":1,"enabled":false,"allow":[]}',
                          subClashExt="mixed-port: 7890\nproxy-groups:\n  - name: Auto\n    type: select\n    proxies: [DIRECT, REJECT]\nrules:\n  - DOMAIN-SUFFIX,example.test,Auto\n  - MATCH,Auto\n")
    policy = dict(source="node.1.1", protocol="vless", transport="ws", tls="none",
                  role="direct", endpoint="192.0.2.1:443", signature="a" * 64)
    return dict(base, **{
        "settings": dict(settings=panel_settings, settingsBase={k: "fixture" for k in panel_settings},
                         subImportDefaults=apps),
        "load": snapshot, "clients": dict(clients=clients), "inbounds": dict(inbounds=inbounds),
        "nodes": dict(nodes=nodes, nodeinbounds=[], nodetemplates=[
            dict(id=i, name=name, config={}, version=1, schema_version=2,
                 kind="inbound", scope="shared", protocol="vless") for i, name in numbered]),
        "node-resources": dict(dnsprofiles=[
            dict(id=i, name=name, provider="cloudflare", auth_type="token", email="",
                 zones=[dict(id=str(i), name=domain)], version=1, secret_configured=False)
            for i, name in numbered], domains=[], certificates=[], dnsrecords=[]),
        "users": [dict(id=i, username=name, lastLogin="2026-01-01 00:00:00 192.0.2.1")
                  for i, name in numbered[:3]],
        "status": dict(cpu=50, mem=dict(current=100, total=1000),
                       dsk=dict(current=200, total=1000), swp=dict(current=0, total=0),
                       net=dict(recv=1234, sent=2345, precv=0, psent=0),
                       dio=dict(read=0, write=0),
                       sys=dict(hostName="host-" + "x" * 60, cpuType="Fixture", cpuCount=128,
                                ipv4=["192.0.2.1"], ipv6=["2001:db8::1"], appVersion="1.7.2", bootTime=now),
                       sbd=dict(running=False, maintenance=True,
                                stats=dict(Alloc=1024, NumGoroutine=10, Uptime=1000))),
        "node-workspace": dict(overrides=[], connections=[], tasks=[]),
        "antiabuse/settings": dict(revision=1, enabled=True, default_limit=4, activity_seconds=60,
                                   transition_seconds=120, trusted_proxies=[], groups=[dict(group="fixture", limit=4)]),
        "antiabuse/groups": ["fixture"],
        "antiabuse/events": [dict(id=1, at=now, client_id=1, client_created_at=now,
                                 code="limit_exceeded", denied=1, active_count=4, limit=4, checking=False)],
        "antiabuse/clients": dict(scope="fixture", enabled=True, clients=[
            dict(client_id=i, client_created_at=now, last_exceeded_at=now, limit_source="client",
                 requested_revision=1, applied_revision=1, limit=4, available=True, active_count=2,
                 checking=False, applied=True, updated_at=now, denied=0) for i, _ in numbered]),
        "shadowrocket/links": dict(count=1, install="https://sub.example.test/feed/install",
                                  servers="https://sub.example.test/feed/fixture-client?format=shadowrocket",
                                  rules="https://sub.example.test/feed/fixture-client/shadowrocket", issues=["warp:chain"]),
        "shadowrocketPreview": dict(count=1, excluded=1, deferred=0,
                                    candidates=[dict(rule=policy, allowed=True)], issues=[], sources=[]),
    })

def with_chain_targets(data, mode):
    """Populate actual eligible WARP profiles and targets, or the sparse case."""
    data["warp/profiles"] = dict(profiles=[
        dict(id=i, tag=f"Fixture {i}", options=dict(
            server="gateway.example.test", port=2408, mtu=1280, udp=True, noise=True))
        for i in range(1, 4)
    ], defaults={}, servers=[])
    if mode == "sparse":
        data["inbounds"]["inbounds"] = data["inbounds"]["inbounds"][:1]
        data["settings"]["settings"]["subShadowrocketWarpOnlyChains"] = "[]"
        protocols = ["hysteria2", "shadowsocks"]
    else:
        data["settings"]["settings"]["subShadowrocketChains"] = (
            '[{"profile_id":1,"inbound_id":1},{"profile_id":1,"node_id":1}]')
        protocols = ["vless"] * 6
    data["nodes"]["nodeinbounds"] = [
        dict(id=i, node_id=i, tag=f"Fixture {i}", type=protocol, enable=True,
             retired=False, options={}, client_tls=None)
        for i, protocol in enumerate(protocols, 1)
    ]
    return data
