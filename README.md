# iiko MCP — AI assistant for restaurants on iiko and Syrve

[![ci](https://github.com/jecheck-io/iiko-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/jecheck-io/iiko-mcp/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

**English** · [Русский](README.ru.md)

Ask Claude (or any AI assistant that supports MCP) about your restaurant in plain words:

> "What were yesterday's sales by location, and where did the average check drop?"
> "Which dishes push food cost up this month?"
> "Who voided dishes without a write-off last week?"
> "Which products got more expensive from suppliers?"

The server connects to **iikoServer** — the back office behind iikoOffice / iikoChain, sold as **Syrve**
(Syrve Office, Syrve Server) outside the CIS — and **only reads** data: sales, food cost, voids and discounts,
cash shifts, purchases, stock, staff sales and hours, kitchen speed, deliveries and your saved OLAP reports. iiko and Syrve share the same server API.

Free and open source (Apache-2.0; bundled library licences are in `THIRD_PARTY_NOTICES.md`).
Unofficial project, not affiliated with iiko or Syrve. Made by [jeCheck](https://jecheck.io) — standards
control for restaurant chains.

**Fastest way:** in Claude open Settings → Connectors → "Add custom connector" and paste
`https://iiko-mcp.jecheck.io/mcp`. Works in the browser and on your phone, nothing to install.
Step-by-step guide: [jecheck.io/en/iiko-mcp](https://jecheck.io/en/iiko-mcp) · for Syrve:
[jecheck.io/en/syrve-mcp](https://jecheck.io/en/syrve-mcp).

## Tools

| Tool | What it does |
|---|---|
| `restaurant_info` | Server, today's date, locations and stores |
| `sales_summary` | Sales, checks, average check, guests, discounts, cost, food cost; by location, day, hour, waiter, order type |
| `sales_compare` | Compare with the previous period or last year, by location and group |
| `top_dishes` | Best and worst dishes by sales, quantity, profit, food cost |
| `food_cost` | Food cost by group, dish, location; warns about dishes without a cost price |
| `payments` | Sales by payment type |
| `voids_and_discounts` | Voided dishes (who authorised, with or without a reason), discounts by cashier, returned checks |
| `cash_shifts` | Cash shifts: cash, cards, pay-ins/outs, differences, suspicious shifts |
| `purchases` | Purchases by supplier and product, purchase price increases, write-off acts |
| `stock` | Stock by store, negative balances |
| `staff_performance` | Sales by waiter or cashier: average check, dishes per check, discounts, voids per person |
| `busy_hours` | Average hour × weekday heat map: peak and quiet hours for staffing |
| `kitchen_speed` | Guest wait, cooking and serving time, lateness — by location, kitchen, dish, hour (needs a kitchen display) |
| `deliveries` | Delivery and pickup orders: late share, average delay, time on the road, by location, courier, zone |
| `sales_channels` | Dine-in vs takeaway vs delivery vs aggregators, by order type, service mode, section |
| `labor_cost` | Hours from clock-ins, labour cost and labour % of revenue, revenue per labour hour |
| `menu_engineering` | Stars, plowhorses, puzzles and dogs: what to keep, reprice, promote or remove |
| `saved_reports`, `run_saved_report` | Your saved iikoOffice / Syrve Office OLAP reports — run by name for any period |
| `olap_fields`, `olap_report` | Any OLAP report, as in iikoOffice / Syrve Office |

Ready-made prompts: manager's morning report, weekly review by location, monthly food cost review,
loss and abuse check, location comparison. The prompts are in Russian for now; the tools answer in the
language you ask in.

## Install

### Claude in the browser and on the phone — cloud, no install

In claude.ai: **Settings → Connectors → Add custom connector**, URL `https://iiko-mcp.jecheck.io/mcp`.
A sign-in page opens: your iiko / Syrve server address, login and password. After that the connector works
in the browser and in the Claude mobile app.

How it works:
- **No sign-up and no database.** After the sign-in check, the credentials (address, login, SHA1 of the
  password) are encrypted with the service key (AES-256-GCM) and live only inside the token held by the
  AI client. The server keeps nothing. Access tokens live 1 hour, refresh tokens 90 days, each refresh token
  works once.
- **Known clients only.** The sign-in code is sent only to Claude, ChatGPT and apps on your own computer —
  a fake app does not get access even if you type your password on its link.
- **Internet servers only.** The cloud never connects to private networks (SSRF protection, every connection
  is checked by IP). For a server on a restaurant's local network use the local version below.
- **https only** to the server, sign-in rate limits, no redirects followed, no passwords or data in logs.

### Claude Desktop — one click

1. Download `iiko-mcp.mcpb` from [Releases](https://github.com/jecheck-io/iiko-mcp/releases/latest).
2. Double-click the file — Claude Desktop offers to install the extension.
3. Enter the server address (as in iikoOffice / Syrve Office, e.g. `https://my-rest.iiko.it`), login,
   password and time zone.

The password is kept in the system keychain and is sent only to your server. Works with a server on a
private network too.

### Claude Code

```bash
claude mcp add --transport http iiko https://iiko-mcp.jecheck.io/mcp
```

Then run `/mcp`, pick `iiko` and sign in.

### Local server for other MCP clients

Requires Node.js 20+. Not on npm yet — build from source:

```bash
git clone https://github.com/jecheck-io/iiko-mcp.git && cd iiko-mcp
npm ci && npm run build
```

```json
{
  "mcpServers": {
    "iiko": {
      "command": "node",
      "args": ["/path/to/iiko-mcp/dist/stdio.js"],
      "env": {
        "IIKO_URL": "https://my-rest.iiko.it",
        "IIKO_LOGIN": "mcp",
        "IIKO_PASSWORD": "…",
        "IIKO_TIMEZONE": "Europe/Moscow"
      }
    }
  }
}
```

Instead of the password you can pass `IIKO_PASSWORD_SHA1`, the SHA1 hash of the password.

**Local server.** The address may use `http://` and a port, e.g. `http://192.168.1.10:8080`. If the server
uses HTTPS with a self-signed certificate, set `IIKO_ALLOW_SELF_SIGNED=true` (in Claude Desktop — the
"Allow self-signed certificate" checkbox): the connection stays encrypted but the server identity is not
checked, so do this only inside your own network. If the connection fails, the server tells you why:
address not found, connection refused, untrusted certificate, http instead of https.

### Your own cloud (Docker)

```bash
docker build -t iiko-mcp .
docker run -d -p 127.0.0.1:8080:8080 \
  -e BASE_URL=https://iiko-mcp.example.com \
  -e SECRET_KEYS=$(openssl rand -base64 32) \
  -e TRUST_PROXY=true iiko-mcp
```

The service must be reachable over HTTPS on port 443 (nginx or Caddy in front). See
`docker-compose.example.yml`. Inside a restaurant network: `ALLOW_PRIVATE_NETWORKS=true`
(and `ALLOW_HTTP_IIKO=true` if the server has no https). Other MCP clients: `EXTRA_REDIRECT_URIS`.

## The iiko / Syrve user

Create a separate user in iikoOffice / Syrve Office, e.g. "MCP", with rights to view reports and documents
only. Then the assistant cannot change anything even in theory, and its activity is visible in the server log.
For `labor_cost` the user also needs the right to view employee attendance; without it the other tools still work.

## API licence

Every connection to the server API takes one API licence slot. The server signs in only for the time of a
request and signs out after 15 seconds idle so it does not get in the way of other integrations. If all
slots are busy you get a clear message — try again in a minute. If the server has no API licence at all,
ask your iiko / Syrve dealer.

## Security

- **Read-only.** The client calls only allowlisted methods (reports and catalogs); there are no methods
  that change data, and tests check that.
- The password and session token never go into URLs or logs: sign-in is a POST form, the token is a cookie.
  Exception: very old servers that do not accept POST sign-in — for them the server retries the old way (GET),
  and the password hash ends up in the server's access log. iiko turns that way off on 2027-01-30.
- Redirects are not followed: the password cannot be sent to another address.
- No telemetry: nothing is sent anywhere except requests to your server.
- Requests go strictly one at a time, long periods are split by month — as iiko recommends.

Found a vulnerability? See [SECURITY.md](SECURITY.md).

## Privacy and support

- Privacy policy: [PRIVACY.md](PRIVACY.md). In short: no accounts, no database, no analytics; your iiko
  credentials live only inside encrypted tokens kept by your AI app.
- Support: **support@jecheck.io** (subject "iiko-mcp") or [GitHub Issues](https://github.com/jecheck-io/iiko-mcp/issues).

## Development

```bash
npm install
npm test                     # unit tests, no iiko needed
cp .env.example .env.local   # IIKO_URL, IIKO_LOGIN, IIKO_PASSWORD
npx tsx scripts/e2e.ts       # run every tool against your server (read-only)
npm run build && npx @anthropic-ai/mcpb pack . release/iiko-mcp.mcpb
```

---

Want not just to see problems but to fix them — assign tasks to managers, audit locations with checklists,
run schedules and HACCP logs? Take a look at [jeCheck](https://jecheck.io).
