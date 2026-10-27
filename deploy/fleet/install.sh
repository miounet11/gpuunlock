#!/usr/bin/env bash
# Install the fleet dashboard on the host.
#
#   ./deploy/fleet/install.sh            # from a checkout
#   DEPLOY_HOST=... ./deploy/fleet/install.sh
#
# Idempotent: re-running installs the same files and restarts only fleet-dashboard. It never
# touches the site processes, so a dashboard fix cannot take a site down.
#
# Requires nginx basic auth, because the dashboard reads every site's traffic and a few of those
# logs include client IPs. The htpasswd file is created only if missing: overwriting it would
# silently reset a password the operator already changed.
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
HOST="${DEPLOY_HOST:?Set DEPLOY_HOST, e.g. DEPLOY_HOST=203.0.113.10 ./deploy/fleet/install.sh}"
PORT="${DEPLOY_PORT:-22}"
USER_="${DEPLOY_USER:-root}"
REMOTE=/opt/fleet
# The dashboard is served under this site's vhost, which already has DNS and a certificate.
PUBLIC_HOST="${FLEET_PUBLIC_HOST:-gpuunlock.com}"

SSH=(ssh -o BatchMode=yes -o ConnectTimeout=20 -p "$PORT" "$USER_@$HOST")

echo "==> syncing dashboard to $REMOTE"
ssh -o BatchMode=yes -o ConnectTimeout=20 -p "$PORT" "$USER_@$HOST" "mkdir -p $REMOTE"
rsync -az -e "ssh -o BatchMode=yes -o ConnectTimeout=20 -p $PORT" \
  --exclude node_modules \
  "$DIR/server.mjs" "$DIR/start.mjs" "$DIR/ecosystem.config.cjs" "$DIR/nginx-snippet.conf" "$DIR/fleet-env.example" \
  "$USER_@$HOST:$REMOTE/"

echo "==> installing nginx mount under $PUBLIC_HOST/_fleet/"
# Mounted as a path in the existing gpuunlock.com vhost, not as its own hostname: there is no
# DNS record for a subdomain and no certificate for one. The vhost includes this snippet by
# name, so writing the file and reloading is the whole install.
#
# The previous version piped `nginx -t && reload` and printed "nginx ok" regardless, because
# `&&` short-circuiting left the last statement's status at 0 — it reported success on a failed
# test. Its 443 block then named a certificate that did not exist, so nginx refused to reload.
"${SSH[@]}" "set -e
  command -v htpasswd >/dev/null 2>&1 || DEBIAN_FRONTEND=noninteractive apt-get install -y -qq apache2-utils >/dev/null
  if [ ! -f /etc/nginx/fleet.htpasswd ]; then
    echo 'htpasswd missing; create it with: htpasswd -c /etc/nginx/fleet.htpasswd <user>' >&2
    exit 1
  fi
  # 644, not 640: nginx workers run as www-data and only the owner (root) may read a 640 file.
  # A 640 file made auth_basic fail with 500 on every request while `nginx -t` still passed.
  chmod 644 /etc/nginx/fleet.htpasswd
  if [ ! -f $REMOTE/nginx-snippet.conf ]; then
    echo 'nginx-snippet.conf missing from $REMOTE' >&2
    exit 1
  fi
  if ! grep -q 'gpuunlock-fleet.conf' /etc/nginx/sites-available/gpuunlock.conf; then
    echo 'the gpuunlock.com vhost does not include gpuunlock-fleet.conf yet;' >&2
    echo 'run site/deploy/nginx-install.sh first (a site deploy does this)' >&2
    exit 1
  fi
  install -m 0644 $REMOTE/nginx-snippet.conf /etc/nginx/snippets/gpuunlock-fleet.conf
  if ! nginx -t; then
    echo 'nginx rejected the fleet snippet' >&2
    exit 1
  fi
  systemctl reload nginx
  echo '    nginx ok'"

echo "==> starting fleet-dashboard"
"${SSH[@]}" "set -e
  cd $REMOTE
  if pm2 describe fleet-dashboard >/dev/null 2>&1; then
    pm2 restart fleet-dashboard --update-env >/dev/null
  else
    pm2 start $REMOTE/ecosystem.config.cjs >/dev/null
  fi
  pm2 save >/dev/null
  sleep 2
  printf '    local :8099 -> '
  curl -sk -o /dev/null -w '%{http_code}\n' --max-time 8 http://127.0.0.1:8099/health || echo 000"

echo "==> deploy done"
echo "    open https://$PUBLIC_HOST/_fleet/ (basic auth from /etc/nginx/fleet.htpasswd)"
