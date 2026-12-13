# EdgeBalancer

**Deploy production load balancers and API gateways on Cloudflare Workers in ~60 seconds. No servers. No config files.**

Live: **[edge.nexoral.in](https://edge.nexoral.in)** — connect Cloudflare → add origins → pick strategy → deploy.

---

## Why EdgeBalancer?

Load balancers today are overkill for most teams:

- `AWS ALB` ~$22/mo even idle, billed hourly
- `Cloudflare Load Balancing` $5/mo + per-request fees
- `Nginx/HAProxy` needs a server, config, and upkeep

If you run 2+ backends — free VMs, Railway, Workers, VPS — you shouldn’t pay more for the balancer than the backends. EdgeBalancer runs the balancer **at Cloudflare’s edge (330+ locations)** inside **your** Cloudflare account. Traffic goes edge → your origins. We never see it.

**Under 100k requests/day: $0** (Cloudflare Workers free tier).

---

## What you get

**7 routing strategies** — round-robin, weighted, IP hash, cookie-sticky, weighted-sticky, failover, geo-steering.

**Edge API gateways** — path routing, rate limiting, JWT auth, RBAC, header transforms, IP CIDR rules, micro-caching, mock routes, canary deployments, traffic shadowing, body shaping, and BFF aggregation.

**Health checks + auto failover** — unhealthy origins are skipped automatically and restored when healthy.

**Edge AI assistant (Pro)** — describe in plain English (“create a failover LB for api.example.com with two origins”) and it builds and manages resources with live streaming, automatic rollback, and Root Cause Analysis.

**Native MCP server** — connect Claude Code, Cursor, Codex, OpenCode, Antigravity, Cline, or Kiro CLI to `https://apiedge.nexoral.in/mcp` (32 tools, OAuth 2.0 + PKCE).

**Visual dashboard** — pause/resume, attach domains, immutable deployment history with rollback, analytics, and cancel in-flight deploys.

**Security by default** — Cloudflare OAuth or AES-256-GCM encrypted API tokens, Google + GitHub sign-in, and optional 2FA (authenticator app + passkeys). Workers live in your account — you own everything.

---

## How it works

1. Connect Cloudflare (one click with OAuth)
2. Add origins and choose a strategy
3. We generate the Worker and deploy to your account
4. Your hostname routes at the edge — 1-3ms overhead

That’s it. No servers to provision.

---

## Use cases

- **API gateway** for REST/GraphQL across multiple backends
- **Failover** for high availability (primary → backup)
- **Geo routing** — EU users → Frankfurt, US → Virginia, Asia → Singapore
- **Sticky sessions** for carts, auth, websockets
- **Cost cut** — replace ALB/LB with Workers

---

## Pricing

| Plan | Price | Load balancers | Health checks | Gateways | AI |
|------|-------|----------------|---------------|----------|----|
| Free | **₹0** | 5 | 2 | 1 | — |
| Trial | **₹0** for 14 days | 10 | 5 | 3 | — |
| Student | **₹49/30 days** | 10 | 5 | 3 | — |
| Pro | **₹299/30 days** | unlimited | unlimited | unlimited | ✓ |

Annual saves 20%: Student **₹470/yr**, Pro **₹2,870/yr**. One-time INR payments via Cashfree — no auto-renewal.

Full comparison → [edge.nexoral.in/pricing](https://edge.nexoral.in/pricing)

**Traffic cost:** 100k req/day = ₹0, 500k ≈ ₹670/mo, 1M ≈ ₹920/mo (Workers paid tier). No idle fee.

---

## Cost vs alternatives

| Traffic | EdgeBalancer | AWS ALB | Cloudflare LB |
|---------|--------------|---------|---------------|
| 10k/day | **₹0** | ~₹1,850/mo | ~₹420/mo |
| 100k/day | **₹0** | ~₹1,850/mo | ~₹420/mo |
| 500k/day | ~₹670/mo | ~₹2,100/mo | ~₹1,090/mo |

---

## Quick start

1. Go to [edge.nexoral.in](https://edge.nexoral.in) → Sign in with Google or GitHub
2. Onboarding → Connect Cloudflare (one-click OAuth or API token with `Workers Scripts:Edit`, `Zone:Read`, `DNS:Edit`)
3. Create a Load Balancer or API Gateway → pick domain, subdomain, origins, and strategy/policies → Deploy
4. Traffic routes directly through your Cloudflare Worker — no traffic passes through EdgeBalancer

Docs: strategies, pricing, and FAQ are on the site.

---

## Links

- Website: [edge.nexoral.in](https://edge.nexoral.in)
- API & MCP Docs: [edge.nexoral.in/developers](https://edge.nexoral.in/developers)
- Pricing: [edge.nexoral.in/pricing](https://edge.nexoral.in/pricing)
- About: [edge.nexoral.in/about](https://edge.nexoral.in/about)
- Contact: [connect@ankan.in](mailto:connect@ankan.in)

---

## License

Proprietary — Built by Ankan Saha · [EdgeBalancer / Nexoral](https://edge.nexoral.in)
