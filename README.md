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

## 一键安装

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
