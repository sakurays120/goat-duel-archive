#!/bin/sh
set -eu
: "${GOAT_PUBLIC_ORIGIN:?Set GOAT_PUBLIC_ORIGIN to the actual HTTPS origin}"
case "$GOAT_PUBLIC_ORIGIN" in *[!A-Za-z0-9.:/-]*) echo 'Invalid public origin characters' >&2; exit 1;; esac
printf '%s' "$GOAT_PUBLIC_ORIGIN" | LC_ALL=C grep -Eq '^https://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:[0-9]{1,5})?$' || { echo 'Invalid GOAT_PUBLIC_ORIGIN: use an HTTPS origin without a path' >&2; exit 1; }
GOAT_TLS_MODE=${GOAT_TLS_MODE:-proxy}
case "$GOAT_TLS_MODE" in proxy|standalone) ;; *) echo 'GOAT_TLS_MODE must be proxy or standalone' >&2; exit 1;; esac
GOAT_TRUSTED_PROXY_CIDRS=${GOAT_TRUSTED_PROXY_CIDRS:-127.0.0.1/32}
case "$GOAT_TRUSTED_PROXY_CIDRS" in *[!0-9a-fA-F:./\ ]*) echo 'Invalid proxy CIDR characters' >&2; exit 1;; esac
printf '%s' "$GOAT_TRUSTED_PROXY_CIDRS" | LC_ALL=C grep -Eq '^[0-9a-fA-F:./ ]+$' || { echo 'Invalid trusted proxy CIDRs' >&2; exit 1; }
case " $GOAT_TRUSTED_PROXY_CIDRS " in *" 0.0.0.0/0 "*|*" ::/0 "*) echo 'Do not trust every public address' >&2; exit 1;; esac
if [ "${GOAT_SERVER_LOCK_SHA256+x}" = x ]; then
  case "$GOAT_SERVER_LOCK_SHA256" in
    *[!0-9a-f]*) echo 'Invalid GOAT_SERVER_LOCK_SHA256' >&2; exit 1;;
  esac
  [ "${#GOAT_SERVER_LOCK_SHA256}" -eq 64 ] || {
    echo 'GOAT_SERVER_LOCK_SHA256 must be 64 hex digits' >&2
    exit 1
  }
fi
GOAT_WS_ORIGIN="wss://${GOAT_PUBLIC_ORIGIN#https://}"
export GOAT_WS_ORIGIN GOAT_TRUSTED_PROXY_CIDRS
exec caddy run --config "/etc/caddy/Caddyfile.$GOAT_TLS_MODE" --adapter caddyfile
