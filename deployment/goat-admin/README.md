# GOAT 网页对战平台 · 管理员交接版

本包包含网页客户端、GOAT 服务端源码、固定卡库／禁表／Lua／WASM 核心，以及独立部署配置。管理员在自己的 Linux 云服务器构建运行，不依赖开发者的 Mac、Sites 账号或免费隧道。

当前范围：GOAT 2005.04 TCG、MR1、8000 LP、三局两胜、局间换备、约战及观战。正常随机发牌；不启用账号库、排名、录像与练习，多语言提示暂缓。已有在线恢复仅针对原页面／仍存活的服务进程；刷新不能仅凭昵称恢复席位。游戏状态在内存，重启或升级会结束活跃对局，需安排维护。

## 一键启动（推荐）

已安装 Docker Engine 与 Compose v2、DNS 已配置的 Linux 服务器，在交付根目录执行：

```bash
bash deployment/goat-admin/install.sh https://goat.your-domain.com
# 已有 HTTPS 反代时：
bash deployment/goat-admin/install.sh https://goat.your-domain.com proxy
```

脚本不自动安装 Docker（见 [Docker 官方安装说明](https://docs.docker.com/engine/install/)），不会覆盖已有 `.env`，依次执行文件校验、配置、构建、健康等待及公网准入检查。最终还需真实手机对战验收。proxy 模式需按下文先配置反代与可信来源。失败保留配置，后续用下文手动命令排查和继续。

### 从 GitHub 源码部署

在服务器安装 Docker Engine 与 Compose v2，并把域名指向这台服务器。若由 Caddy 签发证书，请放行 TCP 80 和 443。以下命令从 `main` 部署独立约战服。

```sh
git clone --branch main --single-branch https://github.com/sakurays120/goat-duel-archive.git
cd goat-duel-archive
cp deployment/goat-admin/.env.example deployment/goat-admin/.env
```

将 `deployment/goat-admin/.env` 的 `GOAT_PUBLIC_ORIGIN` 设为自己的 HTTPS 域名，例如 `https://goat.your-domain.com`。可将 `GOAT_RELEASE_TAG` 改为 `git rev-parse --short HEAD` 输出的提交号。Git 检出使用下文的 Compose 命令；一键安装脚本校验的是归档交付包的文件清单。

按「2A」构建启动，然后按「3」验收。iPhone Safari 打开网站，和另一位玩家各填不同昵称、相同的 `goat#1001`，双方准备后由房主开始。如果服务器已有 Nginx 或宝塔 HTTPS 站点，占用了 80 或 443，请按「2B」部署。如果要玩现有天梯，请看文末「接入现有 GOAT 天梯」。

## 1. 准备

- Linux、Docker Engine 与 Docker Compose v2；首次构建需联网拉取固定镜像及 npm 锁定依赖。
- 实际 HTTPS 域名，并把 DNS 指向本机；支持 x86_64／arm64 的构建配置，目标架构镜像仍需管理员实际构建验证。
- 本包不携带密码、私钥、开发日志或服务器私有配置。卡图由浏览器直接从 moecube 图片 CDN 下载；不在对局服务器实时转码。

在解压后的根目录检查完整性，再复制配置：

```sh
sha256sum -c SHA256SUMS
cp deployment/goat-admin/.env.example deployment/goat-admin/.env
```

编辑 `.env`，把 `GOAT_PUBLIC_ORIGIN` 改为真正的网站来源，例如 `https://goat.your-domain.com`，末尾不加斜杠，不带路径。保留本包生成的 `GOAT_RELEASE_TAG`，它区分构建和回滚版本。

## 2A. 独立网站：由本包申请 HTTPS 证书

适用于本机 80／443 端口空闲、域名直达本机的情况。只开放 HTTP／HTTPS；不要另外开放原生决斗、HTTP API 或管理端口。

```sh
docker compose --env-file deployment/goat-admin/.env \
  -f deployment/goat-admin/compose.yaml \
  -f deployment/goat-admin/compose.tls.yaml up -d --build
```

Caddy 为填写的域名申请和续期证书，证书数据保存在命名卷。需要正常的 DNS、80／443 入站及证书服务出站；本地验证不等于真实域名签发通过。原有服务已占用端口时，使用下面的反代模式，避免冲突。

## 2B. 已有网站／HTTPS 反向代理

只运行基础配置：

```sh
docker compose --env-file deployment/goat-admin/.env \
  -f deployment/goat-admin/compose.yaml up -d --build
```

网页入口仅绑定宿主 `127.0.0.1:18080`。管理员把实际 HTTPS 域名的全部路径转发到这里，启用 WebSocket 升级，并覆盖用户自带的 `X-Forwarded-For`。不要把浏览器导向裸 HTTP。

若需保留真实来源 IP，填写 `GOAT_TRUSTED_PROXY_CIDRS` 为该反代到容器的实际来源 CIDR；默认只信任回环，不信任任意转发头。Docker 桥接时这个来源通常不是 `127.0.0.1`，需管理员按自己的网络核实。未配置时可能把多名玩家视为同一个来源，影响限流。不要填写 `0.0.0.0/0`。

若原反代也运行在容器中，`127.0.0.1`指向它自己；管理员需把它接入本项目的`goat-platform_edge`网络并使用网页服务的容器DNS地址（默认`goat-platform-web-1:8080`），或配置其他受限可达地址，不能直接照抄宿主回环示例。对局服务不加入edge网络。

宿主机Nginx的反代位置示例（证书和域名由管理员现有配置负责）：

```nginx
location / {
    proxy_pass http://127.0.0.1:18080;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_read_timeout 3600s;
    proxy_buffering off;
}
```

## 3. 检查后再对玩家开放

在所选模式的命令中使用同一组 `-f` 参数；以下例子为反代模式。独立证书模式须额外加上 `-f deployment/goat-admin/compose.tls.yaml`。

```sh
docker compose --env-file deployment/goat-admin/.env \
  -f deployment/goat-admin/compose.yaml ps

docker compose --env-file deployment/goat-admin/.env \
  -f deployment/goat-admin/compose.yaml --profile tools run --rm verify
```

检查脚本使用正常 TLS 校验，验证实际 HTTPS 资源声明、固定版本、两个独立玩家席位、MR1／TCG／8000LP，以及管理、房间列表、私有路径拒绝。它只验证资源和准入，不代替完整浏览器决斗。

然后用手机 Safari 和另一个浏览器打开自己的域名，使用两个昵称、同一个新房号（例如 `goat#1001`）。双方准备、房主开始，实际完成召唤／选位置、盖放、阶段切换、攻击、连锁、换备及胜负同步。对局中不要刷新。后台挂起、Wi-Fi／蜂窝切换及长时间比赛仍需真机验收。

## 更新、停止与回滚

- 保留旧目录、旧 `.env` 和带版本标签的镜像。更新新包后执行对应模式的 `up -d --build`，再执行健康检查与准入检查。
- 回滚时在旧包目录执行对应模式的 `up -d --no-build`，复用旧版本镜像；代码、卡库、禁表和脚本一起回滚。
- `stop` 可暂停本套服务；不删除证书卷。不要清理旧镜像或卷，直到新版本检查和实际决斗通过。
- 默认项目名 `goat-platform`，不会使用原 Nostalgia 服务的容器名或数据库。管理员仍应核对现有项目和端口再启动。

## 构建、压缩与验证边界

服务端和客户端各使用锁定依赖，基础镜像固定到镜像清单摘要。启动前核对固定 GOAT 资源；服务端没有宿主端口映射，只能从隔离网络经网页网关访问。网关只开放对局与只读资源路径，不转发任意管理 API。

网页构建时生成 gzip 与 Brotli（`.br`，quality 11）旁文件，原始资源字节及 SHA-256 不变。Caddy 路由使用 `precompressed br gzip`，按浏览器能力直接传输预压缩文件，不在每次请求时压缩；客户端解压后仍执行原有资源校验。路由同时为带 hash 的 `/assets/*` 与版本化 `/environment/*` 设置一年 `immutable` 缓存，为首页设置 `no-cache`，配置与清单保持 `no-store`。

本机验证范围及尚未验证项见 `deployment/goat-admin/CHECKS.md`。构建上下文中没有运行时私密配置；`.env`、证书和服务器原始日志不得上传 GitHub。首次容器构建、真实域名签发和目标云主机完整对局必须由管理员完成并记录，不能把配置可解析等同于云端部署通过。

## 不使用 Docker：宝塔／Node.js + Nginx（完整方案）

适合已经安装 Node.js 和 Nginx、希望复用宝塔的管理员。Docker 是可选项，不是必需条件。

### 1. 准备环境和目录

- Linux 上准备 Node.js 24 及其 npm、Nginx、域名和 HTTPS 证书。开发测试使用 24.22.2；24.21.0 可尝试，但尚未单独验收。
- 解压完整交付包到一个新目录，例如 `/www/wwwroot/goat-release-20261127`，不要覆盖原有项目；目录内必须同时有客户端、服务器和 deployment。
- 用专用普通用户执行构建并运行 Node，避免 root；该用户需能写 native 运行目录，Nginx 用户需能读取网页文件并遍历上级目录。构建需要联网下载锁定 npm 依赖。
- **先在云安全组和宿主防火墙禁止公网访问 TCP 17706、14002、17922、14000，只开放网站的 80／443（SSH 按现有管理策略保留）。** 当前后端监听并不只限回环；非 Docker 模式没有容器网络隔离，这一步必须完成。
- 若这些端口已被其他项目占用，先调整本项目启动脚本及 Nginx 上游到同一套未占用端口，不能停止或覆盖原服务。

### 2. 一条命令构建并生成配置

在交付根目录执行，域名换成实际值，最后一个参数填写实际 Node 可执行文件：

```bash
bash deployment/goat-admin/install-native.sh \
  https://goat.your-domain.com \
  /www/server/nodejs/v24.21.0/bin/node
```

脚本依次校验交付文件、安装锁定依赖、构建并核对服务器资源、构建及预压缩网页、生成 `deployment/goat-admin/native/`。不会修改现有 Nginx、安装系统服务或自动开放端口。已有 native 目录会退出，更新请使用新版本目录。

生成的配置和运行文件不要上传 GitHub。`native/config.json` 保存网站来源；`native/runtime/` 保存运行数据；网页位于 `srvprotiantiweb/dist-goat/`。

### 3. 启动 Node 服务（二选一）

**宝塔 Node 项目管理器：** 添加独立项目，解释器使用上面的 Node 路径，工作目录为交付根目录，启动文件为 `deployment/goat-admin/native-server.cjs`，启动参数为 `deployment/goat-admin/native/config.json`。生成的 `native/INSTALL.txt` 会列出完整绝对路径。如果面板仅接受启动命令，可填：

```bash
/www/server/nodejs/v24.21.0/bin/node \
  deployment/goat-admin/native-server.cjs \
  deployment/goat-admin/native/config.json
```

**管理员已有 PM2：** 在交付根目录运行（使用已配置好的 PM2，不由安装脚本全局安装）：

```bash
pm2 start deployment/goat-admin/native/ecosystem.config.cjs
pm2 save
pm2 status
pm2 logs goat-platform --lines 100
```

PM2 开机自启按管理员现有环境配置；仅执行 `pm2 save` 不会自动建立系统启动服务。宝塔和 PM2 不要同时托管同一进程。

本入口固定匿名 GOAT、关闭排名和 Redis，使用独立运行目录，不读取另一个项目的 `.env`。与单独在服务器目录执行 `NOSTALGIA_PROFILE=goat npm run start` 不同，它还固定网页配套的端口、来源和资源，避免与现有项目配置混用。

### 4. 配置 Nginx／宝塔网站

创建实际域名的网站，设置 HTTPS 证书。网站根目录设为交付目录下的 `srvprotiantiweb/dist-goat`。在这个域名的 **HTTPS server 块内**引入生成的 `native/nginx-locations.conf`；其完整路径见 `native/INSTALL.txt`。

先删除／替换该 server 块中冲突的 `root`、`index`、`location /`、伪静态或默认 PHP location，不能把两套 location 直接叠加。不要更改其他域名的 server 块。示例：

```nginx
# 放在已有 listen 443 ssl、server_name 和证书配置的 server 块内部
include /www/wwwroot/goat-release-20261127/deployment/goat-admin/native/nginx-locations.conf;
```

此片段提供 `/neos` 的 WSS 升级、固定资源接口、来源校验和私有路径隔离，不提供证书本身。检查 Nginx 配置成功后再通过宝塔重载；命令行可使用管理员实际 Nginx 路径执行 `nginx -t`，通过后才 reload。HTTP 域名应重定向到 HTTPS。

可选：Nginx 支持 `http_gzip_static_module` 时，在该 server 中启用 `gzip_static on;`，直接发送构建生成的 gzip 文件。模块不可用时不要启用此指令；网站仍可运行，但首屏流量会增加。设置 `/goat-config.json` 为不缓存，避免第三方 CDN 规则覆盖。

### 5. 检查和实战

在交付根目录执行：

```bash
GOAT_PUBLIC_ORIGIN=https://goat.your-domain.com \
  /www/server/nodejs/v24.21.0/bin/node deployment/goat-admin/verify-native.mjs
```

检查固定资源、HTTPS/WSS、两名玩家入场和私有路径拒绝，TLS 校验不会跳过。未通过时先排查域名、证书、反代及端口，不要向玩家开放。再用两个浏览器完成实际召唤、盖放、发动、连锁、攻击、结算和换备；最后测试 iPhone／Android 真机。

### 6. 更新与回滚

保留旧目录、旧 Nginx 配置和旧依赖。新版本在新目录执行构建；安排无人对局的维护窗口后，停止旧 Node 进程，用新目录的配置启动，并把 Nginx 指向新目录。检查通过后再开放。

失败时停止新进程，恢复旧目录的进程配置和 Nginx，检查配置后重载。必须把网页、服务、规则资源一起回滚。重启会结束活跃对局；本方案不承诺无损热更新。日志可能包含玩家信息，不要原样上传仓库。

### 验证边界

原生 Node 与 Nginx 可直接运行，安装脚本提供的是源码构建和配置生成，不会凭空完成宝塔证书与站点管理。开发本机验证不代表管理员 Linux、宝塔版本、实际防火墙、Node 24.21.0、证书或真机已验收；目标环境上线前必须执行上面的检查。

## 接入现有 GOAT 天梯

已有 WSS 时，在网页的 `goat-config.json` 中配置目标实例的 `webSocketUrl`、`resourceVersionUrl` 和 `serverLockSha256`。若跨域，WSS 网关须接受网页的 Origin，资源接口须允许该网页 Origin 读取响应。网页排位房名为 `goat#TT`，玩家名填写正式服的 `昵称$PIN`。

需要反代时，使用 [仅网页的 Compose](compose.ranked-web.yaml)。它通过已有 Docker 网络访问正式服，只启动网页容器。先在有权限的环境读取正式服实际运行的 `GET /api/resources/version`，以 [网页资源清单](../../srvprotiantiweb/src/variant/goat-resources.json) 核对两个 schema 版本均为 1、GOAT 卡池数量和卡号摘要、禁限表 hash 和服务器侧禁限表 SHA‑256。确认后，用响应的 `fixedNostalgia.lock.sha256` 作为该实例的预期值。

| 变量 | 填写内容 |
| --- | --- |
| `GOAT_PUBLIC_ORIGIN` | iPhone 可通过受信任 TLS 访问的私有 HTTPS origin |
| `GOAT_LADDER_NETWORK` | 正式服容器所在的现有 Docker 网络名 |
| `GOAT_WS_UPSTREAM` | 正式服在该网络上的服务名及 YGOPro WebSocket 端口，例如 `nostalgia-duel-server:4002` |
| `GOAT_HTTP_UPSTREAM` | 同一正式服的 HTTP 上游，例如 `nostalgia-duel-server:7922` |
| `GOAT_SERVER_LOCK_SHA256` | 已核对的正式服资源锁摘要 |

在本目录配置这些变量后，运行 `docker compose -f compose.ranked-web.yaml up -d --build`。私有 HTTPS 网关将站点转发到网页宿主机的 `127.0.0.1:18080`（可用 `GOAT_HTTP_PORT` 调整），并透传 WebSocket Upgrade。网页容器分别将 `/neos` 和 `/api/resources/version` 转发到两个上游端口。共享 Docker 网络时无需为 `4002` 添加宿主机端口映射。若网页和天梯分属不同宿主机，使用能通过私网访问天梯的 HTTPS 网关提供这两个路径，并配置网页的三个实例字段。

上线后先检查网页实际读取的 `goat-config.json` 和资源响应，再从网页 Origin 确认 `/neos` 握手返回 101。最后使用获准的测试账号从 iPhone Safari 以 `goat#TT` 入队，核对匹配和结算。
