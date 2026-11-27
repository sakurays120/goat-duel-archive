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

网页构建时生成 gzip 旁文件，原始资源字节及 SHA-256 不变。Caddy按浏览器能力直接传输预压缩文件，不在每次请求时压缩；客户端解压后仍执行原有资源校验。

本机验证范围及尚未验证项见 `deployment/goat-admin/CHECKS.md`。构建上下文中没有运行时私密配置；`.env`、证书和服务器原始日志不得上传 GitHub。首次容器构建、真实域名签发和目标云主机完整对局必须由管理员完成并记录，不能把配置可解析等同于云端部署通过。
