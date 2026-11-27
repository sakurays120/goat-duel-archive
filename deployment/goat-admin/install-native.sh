#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$root"
origin="${1:-}"
node_bin="${2:-$(command -v node || true)}"
if [[ ! "$origin" =~ ^https://[a-zA-Z0-9]([a-zA-Z0-9.-]*[a-zA-Z0-9])?$ ]]; then echo '用法: bash deployment/goat-admin/install-native.sh https://域名 /绝对路径/node' >&2; exit 2; fi
[[ "$node_bin" == /* && -x "$node_bin" ]] || { echo '请指定可执行的 Node.js 绝对路径'; exit 2; }
export PATH="$(dirname "$node_bin"):$PATH"
"$node_bin" -e 'if (Number(process.versions.node.split(".")[0]) !== 24) throw Error("Use Node.js 24; tested version 24.22.2")'
command -v npm >/dev/null
[[ ! -d deployment/goat-admin/native ]] || { echo '已有 native 配置目录。更新请使用新版本解压目录，保留旧目录用于回滚。'; exit 1; }
if [[ -f SHA256SUMS ]]; then sha256sum -c SHA256SUMS >/dev/null; fi
# Install locked build dependencies in both components; no global packages.
(cd Nostalgia-duel-server && HUSKY=0 npm ci && NOSTALGIA_PROFILE=goat npm run check:nostalgia-resources)
(cd srvprotiantiweb && HUSKY=0 npm ci && VITE_DUEL_WS_URL="${origin/https:/wss:}/neos" VITE_GOAT_RESOURCE_VERSION_URL="$origin/api/resources/version" npm run build:goat && node scripts/precompress_goat_assets.mjs dist-goat)
umask 077
"$node_bin" deployment/goat-admin/prepare-native.mjs "$origin" "$node_bin"
echo '构建完成，尚未修改 Nginx、系统服务或防火墙。下一步见 native/INSTALL.txt 和 README。'
