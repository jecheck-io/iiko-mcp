#!/usr/bin/env bash
# Installs / updates the iiko-mcp cloud on the jeCheck server. Run: sudo bash /tmp/iiko-deploy/install.sh
# Touches only: docker image iiko-mcp, /opt/iiko-mcp, /var/www/letsencrypt, one new nginx vhost, one new certificate.
set -euo pipefail
SRC=/tmp/iiko-deploy
DOMAIN=iiko-mcp.jecheck.io
CONF=/etc/nginx/vhosts/www-root/$DOMAIN.conf

echo "== image"; docker load -i $SRC/iiko-mcp-0.2.0.tar.gz
install -d -m 755 /opt/iiko-mcp /var/www/letsencrypt
install -m 644 $SRC/compose.yml /opt/iiko-mcp/compose.yml
if [ ! -f /opt/iiko-mcp/.env ]; then
  ( umask 077; echo "SECRET_KEYS=$(openssl rand -base64 32)" > /opt/iiko-mcp/.env )
  echo "== new secret key in /opt/iiko-mcp/.env (keep it; losing it logs everyone out)"
fi
echo "== container"; (cd /opt/iiko-mcp && docker compose up -d)
sleep 3; curl -fsS http://127.0.0.1:8090/healthz; echo

if [ ! -f /etc/letsencrypt/live/$DOMAIN/fullchain.pem ]; then
  echo "== certificate"
  install -m 644 $SRC/nginx-http.conf $CONF
  nginx -t && systemctl reload nginx
  certbot certonly --webroot -w /var/www/letsencrypt -d $DOMAIN --non-interactive --keep-until-expiring --deploy-hook "systemctl reload nginx"
fi
echo "== nginx"
install -m 644 $SRC/nginx-iiko-mcp.jecheck.io.conf $CONF
nginx -t && systemctl reload nginx
echo "== check"; curl -fsS https://$DOMAIN/healthz && echo " OK https://$DOMAIN/mcp"
