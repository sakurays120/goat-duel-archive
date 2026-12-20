# GOAT web

在电脑和手机浏览器中进行 GOAT 2005.04 对战。客户端与配套裁定服务器一起交付，可由管理员在自己的 Linux 云服务器构建运行，不依赖开发电脑或临时隧道。

## 界面预览

以下为本地真实双浏览器测试截图，玩家名称是测试数据。

<p><img src="srvprotiantiweb/docs/goat-m1-evidence/ui2/deck-menu.png" width="250" alt="长按卡片打开菜单"><img src="srvprotiantiweb/docs/goat-m1-evidence/ui2/attack-arrow.png" width="250" alt="拖动攻击箭头"><img src="srvprotiantiweb/docs/goat-m1-evidence/ui2/chain.png" width="250" alt="连锁与 LP 支付预览"></p>

## 当前功能

- GOAT 固定卡池与禁限表校验，TCG／MR1／8000 LP，建房约战、三局两胜、换备和观战。
- 手机竖屏大手牌，中央阶段／Auto／日志／更多四个入口，支持 200 毫秒拖牌滑选和边缘吸附。
- 竖屏阶段键上滑一格选择下一个可用阶段，有两个目标时继续上滑一格可选橙色 EP。滑回原位取消，松手后确认才切换。轻点菜单选择阶段也需要确认。
- 拖牌确认后优先使用指定卡位。普通点击操作可自动选择合法位置，也可在设置关闭自动放置。
- 战斗阶段支持跟手攻击箭头、100 毫秒 ATK／Dir. ATK 滑选，以及服务端校验后的目标提交。
- 底部卡片列表、对战日志及同一页面断线恢复。
- 外置服务器配置，预压缩卡库与网页资源。卡图由浏览器直接请求外部 CDN。

网页已增加现有 GOAT 天梯的接入入口，需配置对应实例并使用正式服的「昵称$PIN」身份。独立匿名安装模式关闭排名。录像、离线练习和多语言提示仍待完善。接入说明见[管理员文档](deployment/goat-admin/README.md#接入现有-goat-天梯)。刷新不能仅凭昵称恢复席位；服务重启会结束内存中的对局。

## 手机快速上手

1. **准备卡组**。进入「卡组」→「卡组管理」，可直接使用内置的 `goat-sample-Control`（主卡 40、额外 11、备卡 15），也可以新建或打开自己的卡组。在「编辑卡组」轻点卡片查看详情，长按约 **400 毫秒**打开移动、添加或删除菜单。上下滚动会取消长按。需要调整顺序时，开启「拖动排序」并拖动手柄。
2. **添加和保存**。切换「主」「额外」「备」查看各区，点底部「添加卡片」进入搜索。底部统计显示主卡组的怪兽、魔法和陷阱数量，短屏可能隐藏统计。编辑完成后点「保存」。
3. **开始对局**。进入「联机」，创建或加入房间，选择已保存的卡组并准备。进入对局后，顶部显示双方昵称、LP、手牌数和计时。当前计时剩余 30 秒时变橙，10 秒时变红。LP 旁的红色数字表示扣减，绿色表示恢复。
4. **切换阶段**。在中央阶段键上滑一格，松手后确认。滚轮从上到下为 MP1、BP、MP2、EP，灰色阶段不可选。有两个可选阶段时继续上滑一格可选橙色 EP（结束阶段）。滑回原位可取消，也可以轻点阶段键从菜单选择。
5. **响应连锁**。只有一张可选卡时，轻点卡图查看详情，点「发动」或「不连锁」完成选择。多张候选卡可横向滑动，选中所需卡片后点「发动」。例如《神之宣告》单卡确认框显示支付前后的 LP。发动后若再次弹出确认框，请按新的连锁机会选择。

《替罪羊》结算时，系统按卡位编号从小到大自动放置四只羊衍生物，无需逐个点选。其他卡片沿用各自的选位规则。

## 手机拖牌与攻击

在自己的主阶段，按住可操作的手牌向上拖。可用格显示绿色边框，被吸附的目标格填绿。手指接近格边约 14 CSS 像素，或悬浮卡牌中心进入目标格时，即可命中该格。停留 **200 毫秒**后出现菜单，继续用同一根手指滑到选项，按钮高亮后松手确认。切换目标格会重新计时。

菜单默认没有选中项。在选项外松手、提前松手或系统取消触控时，取消这次拖放。滑选期间卡牌预览停在目标格，确认后等待服务端结果。服务端继续校验动作、素材和放置位置的合法性。

| 标签 | 操作 |
| --- | --- |
| NS | 攻击表示通常召唤 |
| SET | 怪兽里侧守备盖放，或魔法／陷阱盖放 |
| SS/ATK | 表侧攻击表示特殊召唤 |
| SS/DEF | 表侧守备表示特殊召唤 |
| EFFECT | 发动效果 |
| ATK | 攻击拖中的对方怪兽 |
| Dir. ATK | 条件允许时直接攻击对方玩家 |

魔法卡同时有两个操作时，按 **EFFECT、SET** 排列。特殊召唤需要素材或手续时，选择表示形式后继续完成服务端要求的选择。例如《混沌战士－开辟的使者－》需要从自己墓地各选择一只可除外的光属性和暗属性怪兽。

战斗阶段按住自己的可攻击怪兽，拉出跟手箭头指向对方怪兽，目标高亮后松手即可提交普通攻击。怪兽在滑选期间留在原格，箭头显示在中央工具栏上方。允许直接攻击时，可拉向对方空怪兽格、魔法陷阱格或越过魔陷区，目标高亮后松手即可直接攻击。指向怪兽且允许直接攻击时，停留 **100 毫秒**后菜单同时显示 ATK 和 Dir. ATK，滑到所需选项后松手。客户端用服务端返回的候选核对目标身份，再提交攻击对象。连锁和战斗结算沿用对局流程。

手机竖屏的 Auto、日志、更多按钮等大，中央工具栏与两侧除外区保留间距。拖牌菜单按钮至少 52 × 52 CSS 像素，靠近屏幕边缘时调整位置，并沿用工具栏的配色与圆角。

## Safari 背景与操作恢复

GOAT 初始 HTML 提供场地色 #fff8e8 和浅色主题声明，对局页面在顶部、底部安全区提供同色背景。iPhone Safari 状态栏和地址栏的最终着色仍需真机复核，已有用户截图显示黑边尚未完全解决。

正常卡牌动画沿用现有时长和效果。有明确播放时长的动画若没有返回完成通知，会在「动画时长＋200 毫秒」后应用最终状态，等待下限为 350 毫秒，让后续消息继续处理。其他动画使用原有兜底期限。网络往返、对方连锁和服务端结算也会影响手牌重新可操作的时间，连续操作的实际改善仍待真机确认。

## 当前发布

2026 年 12 月 20 日版包含 GOAT web UI 2.0 大厅、房间、卡组编辑器、棋盘、连锁确认与阶段选择。手机站已通过 Tailscale Funnel 开放小规模公网内测，无需安装 Tailscale。[打开手机站](https://goat-mobile.tail0f1f91.ts.net/)

本次更新把 GOAT 手机站首页改为无外部依赖的内联静态壳：首屏只请求约 16 KB 的 HTML（Brotli 约 5.1 KB / gzip 约 6.5 KB），标题、语言选择、进入联机、编辑卡组、致谢与版权声明立即可见可点，不再等待完整客户端。完整客户端改为按需拆分加载，并继续做传输压缩和缓存：

- **Brotli 预压缩**：`main.js` 从旧 gzip 755 KB 降到 Brotli 约 261 KB（gzip 325 KB）；`cards.cdb` 从 gzip 1,095 KB 降到 Brotli 648 KB；`sql-wasm.wasm` 从 gzip 303 KB 降到 Brotli 263 KB。Caddy 按 `Accept-Encoding` 协商 Brotli／gzip，原始文件与 SHA-256 不变。
- **拆分主包**：`main.js` 从 2.70 MB / 755 KB gzip 降到约 0.96 MB / 326 KB gzip；protobuf 对局协议移到独立的按需 chunk（约 558 KB / 74 KB Brotli），只在对局相关路径加载。SQLite/sql.js、回放捕获、Dnd/Spring 等不再进入首页主包，设置弹窗也改为首次点击时懒加载。
- **首页装饰图**：React 首页的卡背扇形与静态壳一致改为纯 CSS 绘制，不再请求 222 KB 的 `card_back.jpg`。
- **长缓存**：带 hash 的 `/assets/*` 与版本化 `/environment/*` 返回一年 `immutable`，`/neos-assets/*` 缓存 7 天；`index.html` 保持 `no-cache`，配置与清单保持 `no-store`，客户端资源读取优先复用有效缓存。
- **卡面亮度修复**：恢复所有正面卡牌的原始亮度，只有开启“己方里侧卡预览”时该预览层才应用 `brightness(.84)` 调暗。

完整 React 主包在首帧后后台加载；卡库、WASM、禁限表和 strings 只在应用挂载后后台加载，或在进入联机／组卡时按需等待。加载期间按钮会显示进度并记住目标页面，卡库与 WASM 的单次超时放宽到 60 秒。第二轮优化上线后在同一 Funnel 链路、清缓存实测：静态首页约 2.1 秒可见，React 首页约 4.8 秒后台挂载，卡库与 WASM 约 16.2 秒后台就绪。实现与验证见 [GOAT 首屏与延迟加载](srvprotiantiweb/docs/goat-first-load.md)。

本仓库采用手动发布。仅更新网页时，先构建并预压缩资源，上传带提交号的版本目录，校验摘要，再将新资源加入现有静态目录，最后原子替换首页。保留旧资源和旧首页用于回滚，沿用部署实例的 goat-config.json。最近静态更新已检查 HTTPS 首页（含新的静态首屏与压缩入口）、入口资源、资源接口及 WSS 的 101 握手，并核对网页容器启动时间。

涉及服务端或规则资源的更新，按下文安装与回滚流程安排维护窗口。私密配置、证书、账号资料和原始对局日志保存在部署环境。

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

既有验收记录覆盖真实 Core 双端操作、自然战斗结算、三局换备与断线恢复。最近的定向验证包括：

- Chromium 390px、320px 触控布局中的连续滑选、边缘吸附、取消、目标卡位和拖拽攻击结算。
- WebKit 竖屏中的排序、连锁、旋转、模拟键盘、聊天与恢复。
- 魔法卡菜单顺序 EFFECT／SET，以及开辟的使者的攻击／守备特殊召唤与墓地素材选择。
- 攻击箭头保持怪兽原位、显示在中央工具栏上方。真实 Core 对局验证取对象攻击、双选项菜单，以及越过魔陷区直接攻击后对方怪兽仍留在场上。
- 动画生命周期 10 项测试、客户端类型检查、修改文件 lint 和 GOAT 构建。

本地 WebKit 测试覆盖网页行为。iPhone 系统栏着色、连续手势、移动网络切换和长局体验仍需真机验收。全量 lint 曾记录 4 项既有格式错误，最近修改采用定向检查。历史测试总数属于对应验收轮次，本轮未重跑全部套件。

手机站已完成本次首屏静态更新及线上接口检查；真实手机、蜂窝网络和持续对局仍待真机验收。下方通用 Docker／原生安装步骤在其他管理员环境的首次构建、证书签发和完整对局，仍需按目标环境验收。

## 开发与归档

项目名称为 **GOAT web**，GitHub 仓库为 [sakurays120/goat-duel-archive](https://github.com/sakurays120/goat-duel-archive)。

- [本地开发](srvprotiantiweb/docs/goat-local-development.md) · [验收清单](srvprotiantiweb/docs/goat-acceptance.md) · [本次 UI 验收](srvprotiantiweb/docs/goat-compact-ui.md)
- `srvprotiantiweb/` 为客户端，`Nostalgia-duel-server/` 为配套服务和固定资源；许可证保留在各组件目录。
- `ARCHIVE_MANIFEST.json` 记录初始交付源码 SHA256；`SHA256SUMS` 用于初始交付完整性交叉检查。后续源码变更以 Git 提交为准，重新制作交付包时需重新生成摘要。
- 初始存档标签 `archive-2026-11-26` 保留；本仓库没有自动部署。旧临时手机演示服务已离线。

## 使用宝塔／Node.js + Nginx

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
