# GOAT 网页决斗平台

在电脑和手机浏览器中进行 GOAT 2005.04 对战。客户端与配套裁定服务器一起交付，可由管理员在自己的 Linux 云服务器构建运行，不依赖开发电脑或临时隧道。

## 界面预览

以下为本地真实双浏览器测试截图，玩家名称是测试数据。

<p><img src="srvprotiantiweb/docs/goat-m1-evidence/compact-ui/webkit-390.png" width="300" alt="390px 手机界面：阶段、Auto、日志和更多"><img src="srvprotiantiweb/docs/goat-m1-evidence/compact-ui/chromium-320.png" width="246" alt="320px 小屏界面"></p>

## 当前功能

- GOAT 固定卡池与禁限表校验，TCG／MR1／8000 LP，建房约战、三局两胜、换备和观战。
- 手机竖屏大手牌，中央阶段／Auto／日志／更多四个入口，点卡后按需查看详情。
- 默认自动选择合法放置位置，可在设置关闭；连锁、对象、祭品及表示形式继续由玩家决定。
- 底部卡片列表、对战日志及同一页面断线恢复。
- 外置服务器配置，预压缩卡库与网页资源。卡图由浏览器直接请求外部 CDN。

录像、天梯、离线练习暂不开放；多语言提示暂缓。刷新不能仅凭昵称恢复席位；服务重启会结束内存中的对局。

## 选择安装方式

- **已有宝塔／Node.js／Nginx：无需 Docker。** 在项目根目录执行：

```bash
bash deployment/goat-admin/install-native.sh https://goat.your-domain.com /www/server/nodejs/v24.21.0/bin/node
```

此命令完成构建和配置生成；随后在宝塔托管 Node、配置 HTTPS 网站并引入生成的 Nginx 片段。完整步骤、端口隔离、PM2 替代和回滚见本文末尾「不使用 Docker」。Node 24.21.0 尚未专项验证，开发测试版本为 24.22.2。

- **希望容器化隔离：** 使用下面的 Docker 安装方式。

## 一键安装（Docker）

**前提：Linux 服务器已安装 Docker Engine 和 Docker Compose v2；域名 DNS 指向服务器。** Docker 安装入口：[官方安装说明](https://docs.docker.com/engine/install/)。管理员需要具备运行 Docker 的权限。首次构建会下载镜像和依赖。

将整个交付 ZIP 解压，或克隆此私有仓库（账号需有访问权限），进入项目根目录运行下面一条命令；把域名改为自己的真实域名：

```bash
bash deployment/goat-admin/install.sh https://goat.your-domain.com
```

脚本核对交付文件、生成私有 `.env`、构建并启动服务、等待容器健康，然后检查实际 HTTPS／WSS 与固定资源。独立模式由 Caddy 自动申请和续期证书，需要 80/TCP、443/TCP（可选 443/UDP）可达且端口未被其他服务占用；不要开放内部对战或管理端口。

如果管理员已有 HTTPS 反向代理，则使用：

```bash
bash deployment/goat-admin/install.sh https://goat.your-domain.com proxy
```

反代模式还需管理员把域名反代到宿主 `127.0.0.1:18080`，允许 WebSocket，并按实际网络配置可信代理来源；在反代配置完成前，脚本最后的公网检查可能失败。容器内反代的地址不同，详见[完整安装与运维说明](deployment/goat-admin/README.md)。

已有 `.env` 时脚本会退出，避免覆盖现有配置或误重启对局。更新、停止、日志、回滚和手动安装均见[管理员说明](deployment/goat-admin/README.md)。不要上传 `.env`、证书、玩家数据或原始日志。

## 验收状态

89/89 逻辑测试、构建和类型检查通过；本地 Chromium 320×568 与 WebKit 390×844 经真实 Core 验证双端操作、自动／手动选位及回合交接。已有单局自然战斗结算、三局换备与恢复测试。

**这是待部署验收的开发候选。** 本机没有 Docker Engine，尚未完成 Linux 镜像实际构建、云主机证书签发、生产验收或 iPhone／Android 真机验收。一键脚本的流程测试不等于真实云部署成功。

## 开发与归档

- [本地开发](srvprotiantiweb/docs/goat-local-development.md) · [验收清单](srvprotiantiweb/docs/goat-acceptance.md) · [本次 UI 验收](srvprotiantiweb/docs/goat-compact-ui.md)
- `srvprotiantiweb/` 为客户端，`Nostalgia-duel-server/` 为配套服务和固定资源；许可证保留在各组件目录。
- `ARCHIVE_MANIFEST.json` 记录源码 SHA256；`SHA256SUMS` 用于完整性交叉检查。
- 初始存档标签 `archive-2026-11-26` 保留；本仓库没有自动部署。旧临时手机演示服务已离线。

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
