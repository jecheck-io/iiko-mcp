# Privacy policy — iiko MCP (by jeCheck)

Last updated: 2026-12-14

iiko MCP is an open-source, read-only connector between AI assistants (Claude, ChatGPT and other MCP
clients) and a restaurant's iikoServer / Syrve Server. It is made by jeCheck (https://jecheck.io).
It is an unofficial project and is not affiliated with iiko or Syrve.

This policy covers the hosted service at `https://iiko-mcp.jecheck.io` and the local extension
(`iiko-mcp.mcpb`). The source code is public, so every statement below can be checked in this repository.

## What we collect and keep

**No accounts and no database.** The hosted service has no user accounts and no database. We do not
store your iiko login, your password or your restaurant data on our servers.

**Your iiko credentials.** When you connect, you enter your iikoServer address, login and password on our
sign-in page. The service keeps the password only as the hash iikoServer expects and encrypts the
address, login and hash (AES-256-GCM) into the OAuth tokens it issues to your AI app. The tokens are
kept by your AI app (for example, Claude), not by us. On a request the service decrypts the token in
memory, signs in to *your* iikoServer and runs the read-only request; after 15 seconds without requests
it signs out and drops the session. Access tokens live 1 hour, refresh tokens 90 days.

**Restaurant data.** Reports (sales, food cost, staff hours and so on) go from your iikoServer through
the service to your AI app. The service does not save them.

**Technical logs.** To keep the service running we log the request method and path (without query
strings), the response status and duration, the error type if any, and on sign-in a short one-way hash of
your iikoServer host name and the name of the AI app. Logs never contain passwords, tokens or report
data. They stay on our server, are rotated automatically (at most about 30 MB in total) and are deleted
when the service is updated.

**IP addresses.** Your IP address is used only in memory to limit the rate of requests and is not
written to logs. Traffic passes through Cloudflare, which processes IP addresses as our network
provider.

**No analytics, no advertising, no selling of data.** The connector has no tracking, and we never sell
or share your data with anyone.

## The local extension (.mcpb)

The local extension runs on your computer. Your login and password are stored by your AI app on your
computer (Claude Desktop keeps fields marked as sensitive in the system keychain) and are sent only to
your iikoServer. Nothing is sent to jeCheck.

## Your AI provider

What you ask and what the connector returns is processed by the AI app you use (for example, Anthropic
for Claude or OpenAI for ChatGPT) under that provider's own privacy policy.

## Your control

- Disconnect the connector in your AI app at any time; the app deletes its tokens.
- Change the password of the iiko user, and every token issued earlier stops working at once.
- We recommend a separate iiko user with read-only rights for the connector (see README).

## Contact

Questions about privacy or a security issue: **support@jecheck.io** (subject "iiko-mcp").
Bugs and feature requests: https://github.com/jecheck-io/iiko-mcp/issues

We will update this policy if the service changes; the date at the top shows the latest version.
