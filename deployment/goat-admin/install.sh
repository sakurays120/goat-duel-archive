#!/usr/bin/env bash
set -euo pipefail
# Run from any directory; source checkout/ZIP must be complete.
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$root"
mode="${2:-standalone}"
origin="${1:-}"
if [[ ! "$origin" =~ ^https://[a-zA-Z0-9]([a-zA-Z0-9.-]*[a-zA-Z0-9])?$ ]] || [[ "$origin" == *example.com* ]]; then
  echo '用法: bash deployment/goat-admin/install.sh https://实际域名 [standalone|proxy]' >&2; exit 2
fi
case "$mode" in standalone|proxy) ;; *) echo '模式必须为 standalone 或 proxy' >&2; exit 2;; esac
command -v docker >/dev/null || { echo '请先安装 Docker Engine 和 Compose v2：https://docs.docker.com/engine/install/'; exit 1; }
docker compose version >/dev/null
docker info >/dev/null
if [[ -f SHA256SUMS ]]; then sha256sum -c SHA256SUMS >/dev/null; fi
config=deployment/goat-admin/.env
if [[ -e "$config" ]]; then
  echo "已有 $config；为避免覆盖配置或中断现有对局，请按 README 的更新流程操作。" >&2; exit 1
fi
umask 077
cp deployment/goat-admin/.env.example "$config"
# Origin has already been restricted to DNS hostname characters.
sed "s|^GOAT_PUBLIC_ORIGIN=.*|GOAT_PUBLIC_ORIGIN=$origin|" "$config" > "$config.tmp"
mv "$config.tmp" "$config"
args=(--env-file "$config" -f deployment/goat-admin/compose.yaml)
if [[ "$mode" == standalone ]]; then args+=(-f deployment/goat-admin/compose.tls.yaml); fi
if ! docker compose "${args[@]}" up -d --build --wait --wait-timeout 180; then
  echo '启动失败；保留配置供排查。检查 docker compose 日志，勿直接删除证书卷。' >&2; exit 1
fi
echo "服务已启动。网站：$origin"
echo '正在检查公网 HTTPS/WSS 和资源，DNS或反代尚未就绪时可能失败。'
if ! docker compose "${args[@]}" --profile tools run --rm verify; then
  echo '服务已启动，但公网准入检查未通过。请核对 DNS、证书、80/443 或现有反代，暂不要向玩家开放。' >&2; exit 1
fi
echo '准入检查通过。请继续双浏览器和手机实战验收。'
