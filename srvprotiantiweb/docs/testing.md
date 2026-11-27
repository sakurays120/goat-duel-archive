# 测试分类与入口

更新：2026-11-27。按依赖分类，默认入口只放能在干净检出里稳定运行的测试。仓库在 GitHub 上暂无 CI；Cloudflare 构建只校验资源并编译，不运行这些测试。

| 入口 | 范围 | 环境要求 |
| --- | --- | --- |
| `npm run test:goat-resources` | GOAT 卡池、文本完整性、禁限数量及异画、错误版本拒绝和局间 hash=0 的会话边界 | Node 与现有依赖；已纳入 `test:unit` |
| `npm run test:goat-browser` | 本地真实 GOAT 的 WSS、非法卡拒绝、通常召唤／盖放、三局结算、真实换备、非法换备和卡库损坏拒绝 | 先构建 GOAT、启动隔离服务和准备短期证书，见 [GOAT 本地开发](goat-local-development.md)；不纳入离线单测 |
| `npm run test:goat-probe` | GOAT HostInfo 固定样本、资源结构和环境错误拒绝；已登记到 `test:unit` | Node 24，不需要浏览器或网络 |
| `npm run check:goat` | GOAT 资源接口、协议版本、双玩家 WS 入房和规则身份；不代表完整决斗通过 | 运行中的本地 GOAT 服务；参数、启动步骤及证据见 [GOAT 接入审计](goat-m0-audit.md) |
| `npm run check:goat-codec` | 用现有客户端 PlayerInfo 和 JoinGame 编码重复双玩家 GOAT 入房探测 | `npm ci` 后和运行中的 GOAT 服务；与独立探测互证，不纳入离线单测 |
| `npm run test:unit` | [scripts/unit-tests.json](../scripts/unit-tests.json) 列出的逻辑测试及本地真实网关检查，逐个独立进程运行，最后汇总失败项 | `npm ci`、Python 3与Nginx；准备工具后不需要浏览器或公网连接，见下文 |
| 各 `test:*` 专项脚本 | 单个模块的逻辑测试或界面回归，见 `package.json` | 视脚本而定 |
| `node scripts/<名称>_ui.mjs`（约 60 个） | 浏览器界面回归，Playwright 驱动 Chromium/WebKit；部分支持 `--built` 用构建产物验证 | 需要 `npx playwright install` 的浏览器；带 `--built` 时先 `npm run build` |
| `npm run build:cloudflare` | 公开配置校验、环境还原、录像资源校验与 Vite 构建；不运行类型检查或逻辑测试 | 正式构建显式设置有效 `VITE_DUEL_WS_URL`；预览构建按 [分支配置](cloudflare-ci.md#固定测试入口与-wss) 读取正式站公开 WSS |
| `npx tsc --noEmit` | 独立 TypeScript 类型检查；Vite 构建不会执行此项 | `npm ci` 后运行 |
| `node scripts/test_replay_revision_generator.mjs`（已在 `test:unit` 中） | 在临时目录执行真实生成 CLI：分界／索引／残缺目录拒绝、既有 ID 字节和修改时间不变、失败时不写候选资源 | Node 和现有依赖；不使用真实服务器快照，不更新已发布资源 |
| `npm run test:chat-input-ui` | 准备页、对局、换备聊天的手机／iPad 横竖屏输入；模拟键盘缩小可见区域和视口上移，检查长草稿、发送对齐、输入法与旋转保留 | 先 `node scripts/restore_environment_assets.mjs`；本地 Edge，截图写入 `.audit-tmp/`，不等于 iOS 真机键盘验收 |
| `node scripts/test_replay_revisions.mjs`（已在 `test:unit` 中） | 录像规则环境：选环境边界、环境表规则、真实差异包合并后等于服务器摘要、16 种坏包拒绝、profile／差异包篡改、合并树完整播放 | `npm ci` 之后即可，不需要构建 |
| `npm run test:replay-environment-ui` | 录像页规则版本：四种语言的自动选择、按时间推测、判断不了用最新；手动指定、重新加载、列表标记、恢复自动；加载中来回切换；手选环境不存在报错；网站环境列表过时或读不到的提示；手机和 iPad 横竖屏 | 先 `npm run build:static` 并 `node scripts/serve_dist.mjs`（127.0.0.1:4173）；子路径和相对路径部署：用 PowerShell 设 `VITE_BASE_PATH`（`/sub/` 或 `./`）构建、`STATIC_BASE_PATH` 起服务、`SMOKE_URL` 指向对应地址再跑。Git Bash 会把 `/sub/` 改写成本机路径，不要在 Git Bash 里设这些变量 |
| `node scripts/attack_arrow_ui.mjs` | 本地真实攻击消息驱动的四模式箭头：双方攻击、先后攻／观战／录像视角、直接攻击玩家落点、结束与取消清理；桌面和手机视口 | 先 `node scripts/restore_environment_assets.mjs`；脚本自启本地 Vite，使用 Edge；不连接正式服，截图写入 `.audit-tmp/attack-arrows/` |
| `npm run test:card-fallback-name-ui` | 卡图加载失败时卡片显示卡名：桌面可读（屏幕上 9～13px）；卡号未知的暗牌不显示卡名；手机缩小后的场地上隐藏；连续切换四语后卡名立即更新，包括 `YgoCard` 内层 memo；正常卡图覆盖占位文字，不显示暗牌的缓存身份 | 先 `npm run build:static` 并 `node scripts/serve_dist.mjs`（127.0.0.1:4173）；本地 Edge |
| `npm run test:quick-commands` | 隔离的本地 SRVPro 和真实 Core：四语 `/tip`、`/roomname` 回复与解锁、连续相同回复都要显示、回复只给发送者，以及对局双方和观战 | 本机 ygopro、Python 和 Edge；不连接正式服，服务器配置是测试默认值，不代表正式服开关 |

维护规则：

- 新的逻辑测试能在干净检出里稳定通过时，加入 `unit-tests.json`；依赖构建产物、浏览器或网络的放到专项脚本里，并在这里写明要求。
- `unit-tests.json` 的 `knownFailing` 记录检查时已失败、暂不纳入默认入口的测试和原因。修好后移回 `tests`，不要为了让入口通过而删掉测试。
- 界面脚本的截图和报告写到被忽略的 `.audit-tmp/`。本地合成场面不能代替真实手机、正式服完整对局或生产验收。

## 2026-11-01 修复的三项

首次整理时这三项已经失败。原因都是源码改了、测试没跟上，功能本身没有问题；修复后已移回 `test:unit`：

| 测试 | 原因 | 修复 |
| --- | --- | --- |
| `scripts/test_duel_animation.mjs` | 直接 `import` 含 `enum` 的 `src/infra/eventbus.ts`，Node 的类型剥离不支持；专项脚本带 `--experimental-transform-types` 才能跑 | 先用 esbuild 编译再导入，普通 `node` 也能运行。依赖 `--expose-gc` 的那一项在 `test:unit` 中会跳过，在 `test:duel-animation` 中照常运行 |
| `scripts/test_language_hints.mjs` | 10-11 起 `errorMsg.ts` 引入 `@/stores` 的 `SideStage` 和 `sideStore`；后来 `@/api` 又多了 `DESCRIPTION_LIMIT`、`getStrings` | 补上这些替身和模拟的 `sideStore`，并断言"副卡组被拒后回到更换中" |
| `scripts/test_online_audio.mjs` | 10-31 联机音效改为共用一个、由触摸解锁的 AudioContext：从 `window.AudioContext` 创建，静音时停止正在播放的音源，不再关闭上下文；首次加载超过 600 ms 会被跳过 | `window` 替身补上 `AudioContext` 和监听方法，音源替身补上 `stop`、`disconnect`；先预热一次，再按共享上下文改写断言（停止正在播放的、静音期间不新建上下文、迟到的下载不播放、音量实时生效） |

教训：改动源码的导入、全局对象或行为时，要同时运行对应测试；测试替身必须跟着源码一起改。

GOAT 阶段1新增 `test:goat-interactions` / `test:goat-sorting`，需固定种子本地实例，参见 [本地开发](goat-local-development.md)。重连令牌、交互卡组及在线排序检查已纳入默认逻辑套件。

`npm run test:goat-side-recovery`：真实GOAT局间断线恢复，检查未提交草稿、已提交等待、无旧操作重发及第二局开始；使用与交互测试相同的隔离本地实例和构建。规则继承及阶段完成条件已补入现有默认逻辑测试。

GOAT补充入口：`audit:goat-images` 为联网逐卡HEAD检查（不属于默认逻辑套件）；`test:goat-missing-art` 与 `test:goat-refresh-observer` 需GOAT本地实例及构建，分别屏蔽卡图验证排序与对局、测试观战／刷新及恢复失败。`test_spectator_session.mjs` 已加入默认逻辑清单。

GOAT配置与手机候选：`test:goat-runtime`纳入默认逻辑清单；`test:goat-runtime-browser`需要第二独立测试进程（端口偏移100），`--subpath`验证子目录。`audit:goat-image-samples`下载少量图片用于本地解码及目视核对，非默认联网测试。`test:goat-portrait`运行390×844触屏；完整排序使用`node scripts/goat_interactions_browser.mjs --portrait --sort`，同时检查目标期间旋转和布局边界。

`test:online-life-points`纳入默认逻辑套件，编译实际在线HP处理器，验证超量伤害／恰好致死归零、完整伤害记录和回复。`test:goat-natural-win`用真实双浏览器攻击归零，验证自然胜负而非投降。

`node scripts/goat_feature_gates_browser.mjs` 验证实例禁用观战以及直接访问未开放的practice/replays/replay-import/entry均不能建立对战连接或下载离线Core。

小屏新增 `test:goat-small-mobile` 与 `test:goat-webkit-mobile`。使用真实GOAT服务器，视口／键盘为测试模拟；报告区分browserEngine、browserVersion与simulatedKeyboard，不作为真机验收。参数 `--size=宽x高`、`--keyboard-height=高度`、`--keyboard-offset=偏移` 调整场景。

参考图布局：`scripts/test_goat_portrait_geometry.mjs`加入默认逻辑清单，涵盖手牌大小、四排边界、1–15张重叠手牌、守备及观战翻转；旧`test_board_geometry.mjs`继续核对1200组旧几何不变。浏览器同时解码隐藏手牌及牌堆的卡背图片，防止相对CSS路径回归。

手机完整比赛入口：`npm run test:goat-match-mobile` 使用390×844触摸事件，检查三局结算、双方各两次真实换牌、非法换备及确认按钮完整可见；比赛以投降推进，报告单独标记自然战斗BO3未验收。`npm run test:goat-side-mobile` 检查换备草稿旋转、未提交／已提交／先后手阶段恢复，可加 `--webkit` 切换引擎。它们依赖隔离本地GOAT实例，并非真机或生产验收。

## 本机测试工具（macOS／Linux）

先运行 `python3 scripts/prepare_native_test_tools.py`，再运行 `npm run test:unit`。准备脚本需要C编译器、make和首次联网下载；macOS可使用已有的Xcode命令行工具。脚本从[Nginx官网](https://nginx.org/en/download.html)及[PCRE2官方发布](https://github.com/PCRE2Project/pcre2/releases/tag/pcre2-10.49)取得固定版本源码，核对SHA256后编译，仅写入被忽略的`.audit-tmp/tools/`。Nginx不注册系统服务；网关测试只临时监听本机随机端口，结束后关闭。

公开配置测试在macOS／Linux默认调用`python3`，Windows默认调用`python`；可用`PYTHON_EXECUTABLE`指定解释器。网关优先使用`NGINX_EXECUTABLE`，其次使用本项目准备的Nginx，再查找PATH中的`nginx`。Windows保留原有`.audit-tmp/tools/nginx-1.30.5/nginx.exe`约定。

准备脚本重复执行会按安装记录核对二进制摘要，匹配时直接复用；下载、源码、编译日志和工具记录不进入源码存档。专项复测：`node scripts/test_public_operator_config.mjs`、`node scripts/test_tunnel_gateway.mjs`。后者使用真实Nginx检查IPv4／IPv6、伪造XFF覆盖、二进制WebSocket往返、缺失／混合来源IP、错误Origin及额外路径拒绝。默认不启动公开隧道，`--public`需另行准备Cloudflared及网络。

本机复核（2026-11-27）：公开配置7/7通过；真实Nginx网关在自动发现与显式PATH覆盖两种情况下均通过；工具重复准备按二进制摘要复用。完整默认套件81/81脚本通过。Windows PowerShell专属分支在macOS未执行；本记录不等于Windows启动器或公网隧道验收。

手机发布候选：`scripts/test_goat_mobile_gateway.mjs`加入默认套件（现82个脚本），使用真实Nginx检查只读资源路由、Origin、私有路径隔离及备用SSH连接的来源头处理；`npm run test:goat-mobile-public`与`goat_mobile_site_browser.mjs`使用真实公网及发布页面，不属于离线默认检查。启动、凭据处理与真机边界见[手机测试版](goat-mobile-test.md)。

2026-11-27 手机测试更新：已弃用约15分钟轮换地址的localhost.run，改为tunnl会话通道与Site同源转发；当前私有页面双端开局和一致结算通过，默认83/83检查通过。自动化使用仅限Site的授权WebSocket桥接，真实手机与浏览器所有者会话握手待实测。启动和最长24小时限制见`docs/goat-mobile-test.md`。

## GOAT 管理员交接候选

`npm run test:unit`现包含89项脚本，新增资源预压缩、打包清单边界、启动输入与GOAT字体隔离检查。`npm run test:goat-admin-browser`在本机的独立GOAT服务前运行原生Caddy网关，覆盖资源摘要／gzip／Origin／私有路径和真实Core双端操作；加`-- --webkit`复测Safari内核。需要先准备原生Caddy 2.11.9测试工具及独立服务端构建，并确保测试端口空闲；见[管理员交接](goat-admin-handoff.md)。本机无Docker Engine，容器实际构建及真实域名证书尚不在通过范围内。

GOAT 紧凑手机界面使用同一原生管理员网关脚本检查四个中央控件、无动作卡片的显式详情入口、两列牌堆、底部日志展开、默认自动选位／关闭后手动选位和回合交接。`node scripts/goat_admin_browser.mjs --size=320x568` 检查窄屏，`--webkit` 检查 WebKit，`--wide-portrait` 检查宽竖屏。合法选位与连接隔离边界由 `scripts/test_goat_auto_place.mjs` 覆盖并加入默认测试。验收范围见 [紧凑界面](goat-compact-ui.md)。
