# Security

iiko-mcp handles iiko credentials, so we take reports seriously.

**Please do not open a public issue for a vulnerability.** Write to **support@jecheck.io** with
"iiko-mcp security" in the subject. We answer within 3 working days and will credit you if you wish.

What is in scope:
- the local server (`dist/stdio.js`, the `.mcpb` extension);
- the cloud service at `https://iiko-mcp.jecheck.io` and the Docker image (OAuth, token sealing,
  network guard, rate limits).

Design notes are in the README, section «Безопасность». In short: read-only whitelist of iiko API paths,
no database in the cloud (credentials live only inside AES-256-GCM sealed tokens), redirects only to known
MCP clients, no connections to private networks, no passwords or data in logs.
