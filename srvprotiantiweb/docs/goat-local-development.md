# GOAT 横屏客户端本地开发

当前已有独立的 GOAT 测试构建。两个真实 Chrome 浏览器通过本地 WSS 完成普通房入场、卡组提交、猜拳、真实 MR1 开局、通常召唤、怪兽盖放、结束阶段，以及三局比赛和两次实际换牌。该构建尚未完成需求中的全部 B01 至 B05，不能作为生产发布验收。

## 已实现与验证

| 项目 | 本轮结果 |
| --- | --- |
| GOAT 独立资源 | 服务端中文 CDB、运行时白名单、通用四语 strings 与独立 revision；所有文件指纹固定 |
| 资源校验 | 卡库、strings、禁表在消费前检查 SHA256；被修改的 CDB 在浏览器加载时被拒绝 |
| 服务端版本核对 | 连接前读取资源 API，核对 schema、锁、卡池及禁表摘要；入房再次检查 MR1、TCG、Match、8000 LP、起始手牌和抽卡数量 |
| 房间与卡组 | 使用 `goat#数字`；GOAT 卡组存储与原 1103 库分开；附带 40 主卡和 15 备牌的基础测试卡组 |
| 禁限显示 | 支持首行直接为禁表标题和白名单语义；异画卡优先使用原卡限制，白名单外卡号按禁止处理 |
| 正常操作 | 浏览器实测通常召唤、选择区域、怪兽盖放、结束阶段；双方场面由真实服务端消息驱动 |
| 比赛与换备 | 连续三局，双方结果一致；两次实际交换主卡和备牌；16 张备牌的提交被前端阻止 |
| 非法卡组 | 在测试客户端提交字节中注入 Exarion Universe，服务端拒绝并显示禁限原因，玩家保持未准备；随后合法卡组成功准备 |
| 原生换备列表切换 | 服务端在 MSG_WIN 后发送 JOIN_GAME(hash=0)、DUEL_START、CHANGE_SIDE；仅在同连接已验证 GOAT 且上一局已结束时接受 hash=0，下一局 Core START 后撤销例外 |
| 可选功能 | GOAT 构建不进入旧 706 Replay Core、离线练习、天梯和官网账号交接流程；路由也会拒绝对应操作 |

测试使用临时自签名证书和隔离 Chrome 的证书忽略选项；未安装根证书，不证明公网 TLS 证书通过。资源 API 使用本机 HTTP。生产仍需 HTTPS、受信任 WSS 与等效测试环境。

## 构建

项目目录下运行 `npm ci`。原有 `npm run build:static` 保持 1103 构建；GOAT 使用独立命令和输出目录：

```sh
VITE_DUEL_WS_URL=wss://game.example.com/duel \
VITE_GOAT_RESOURCE_VERSION_URL=https://game.example.com/api/resources/version \
npm run build:goat
```

输出为 `dist-goat/`。两个地址是部署者提供的公开端点，不放密钥。现已实现运行时配置候选：部署后可更新同目录goat-config.json，详见 [配置与迁移](goat-runtime-configuration.md)。现有页面保持原会话，新页面使用新配置。GOAT 构建不包含原 1103 环境或未经 GOAT 验证的 706 回放资源。

卡片文本统一为中文，界面仍可四语切换。当前 GOAT 提示有部分中文，用户已明确暂缓多语言提示；卡图地址覆盖及缺图回归见下文。

## 本地浏览器回归

在相邻服务端目录先构建并按 [审计中的本地复现](goat-m0-audit.md#本地复现) 启动 GOAT：TCP 17706、WS 14002、HTTP 17922，关闭排位及 Redis。不要读取或覆盖生产私密配置。

客户端目录下准备一次短期测试证书，构建后运行回归：

```sh
mkdir -p .audit-tmp/goat-local-cert
openssl req -x509 -newkey rsa:2048 -nodes \
  -keyout .audit-tmp/goat-local-cert/key.pem \
  -out .audit-tmp/goat-local-cert/cert.pem -days 1 -subj /CN=localhost

VITE_DUEL_WS_URL=wss://127.0.0.1:14402 \
VITE_GOAT_RESOURCE_VERSION_URL=http://127.0.0.1:17922/api/resources/version \
npm run build:goat

npm run test:goat-browser
```

脚本仅在 loopback 上临时建立 TLS 转发和静态站点，运行两个隔离浏览器，完成后关闭。截图和报告写到 `.audit-tmp/goat-browser/`。Mac 可使用已安装的 Chrome；其他环境可用 `PLAYWRIGHT_BROWSER_EXECUTABLE` 指定测试浏览器。示例命令采用本机 shell 语法，未验证 Windows 启动脚本。

无浏览器资源及规则测试运行 `npm run test:goat-resources`，独立协议探测继续使用 `npm run check:goat` 与 `npm run check:goat-codec`。

## 证据及剩余验收

浏览器结果见 [结构化记录](goat-m1-evidence/browser-result.json) 和 [运行日志](goat-m1-evidence/browser-smoke.txt)。客户端类型检查通过，lint 无错误；原 1103 静态构建通过。全量逻辑套件中的本机环境缺项需按 [回归记录](goat-m1-evidence/unit-tests.txt) 核对，不能写成全绿。

当前 `test:unit` 为 78/80 脚本通过，新增重连令牌、交互卡组、在线排序及观战意图隔离检查。`test_public_operator_config.mjs` 依赖名为 `python` 的可执行文件，本机返回 `spawnSync python ENOENT`；`test_tunnel_gateway.mjs` 依赖未安装的 `.audit-tmp/tools/nginx-1.30.5/nginx.exe`。未删除或跳过这些用例，也未为它们更改系统环境。GOAT 独立 loopback TLS 转发已由真实浏览器测试验证，但不替代旧 Nginx 网关集成测试。

剩余重点为卡图内容逐一核对、多语言提示及真机。刷新后的玩家席位恢复不支持；观战和失败重试的本地验证见下文。目标选择、连锁、战斗、排序及对局中恢复的新增证据见下文。当前示例卡组用于协议及交互验证，不代表竞技构筑。网页截图中的实际操作来自测试实例；生产、迁移、竖屏改造和发布回滚均未验收。

现有服务端全量测试的 26 项失败仍记录在 M0 证据中。本轮没有修改相邻服务端，也没有把这些失败标记为已修复。M0 和 M1 的正式复核放行仍需按需求约定完成。

## 2026-11-25 阶段1交互回归

真实双浏览器已验证装备目标选择及草稿重置、神之宣告连锁与4000 LP支付、战斗破坏与1500伤害同步，以及对局中断开传输后恢复场面/LP且不重发旧响应。此前剩余清单中的这些项目已有新增证据，但阶段1整体尚未放行。

`node scripts/goat_fixture_server.cjs` 在相邻服务端已构建模块中注入固定种子，仅用于本地测试，不修改服务端源码。端口与上文一致，不能与其他实例同时启动。准备上文证书及GOAT构建后运行 `npm run test:goat-interactions`；`npm run test:goat-sorting` 增加眼球大王真实排序。输出位于 `.audit-tmp/goat-interactions/` 和 `.audit-tmp/goat-sorting/`；非零退出的场景不可算作通过。

恢复使用原生0xfd令牌协议，只在内存中保留令牌，成功确认后仍等待权威场面完成，不重传旧G1卡组。当前页面中的对局及换备恢复已验证；刷新和观战恢复尚未验收。

在线排序已修正为“原始卡片索引到目标位置”映射；独立测试覆盖三项及五项非自逆排列和非法索引。完整排序已由真实浏览器通过，见 [排序记录](goat-m1-evidence/sorting-result.json)。

补充：断线恢复后继续结束双方回合，下一次权威抽牌已在真实浏览器通过。五卡排序窗口发现按钮超出屏幕，已增加列表内部滚动，修复后完整复测通过。

眼球大王五卡排序已通过：键盘调整、重置不发送响应、提交正确原生映射，且对局断线恢复后下一次抽牌与界面所选第一张一致。

最终GOAT构建重跑原三局浏览器回归通过：两次实际换备、双方结果一致、非法卡组与16张副卡组拒绝；胜负仍使用投降触发，不代表三局全部自然打完。见 [本轮回归](goat-m1-evidence/stage1-browser-result.json)。

## 换备及选先后阶段恢复验收

`npm run test:goat-side-recovery` 使用相同的GOAT构建、loopback端口、测试证书和本地实例。两个真实Chrome已通过以下完整流程：第一局投降触发换备，修改合法卡组，未提交时断线后保留草稿；提交后再次断线仍等待、不重复上传；选择先后攻的一方及等待的一方分别重连，选择后双方进入第二局并正常抽牌。

修复包括：原生确认成功后才继承已验证的局间禁表许可，以及已提交阶段等待服务端最后令牌轮换帧确认完成。正在对局时仍等待权威场面，不以轮换帧提前完成恢复。

证据：[修复前失败](goat-m1-evidence/side-recovery-before-fix.txt)、[修复后记录](goat-m1-evidence/side-recovery-result.json)、[运行日志](goat-m1-evidence/side-recovery-smoke.txt)。这些是本地当前页面恢复测试；未验证刷新、观战、生产、手机真实网络切换或系统回收。

本次修复后的对局内目标／连锁／战斗／主动断线与下一次抽牌回归再次通过，详见 [对局回归日志](goat-m1-evidence/side-recovery-active-regression.txt)。类型检查通过，lint零错误（11个已有警告），GOAT及默认1103构建通过；全量逻辑75/77，剩余仍为前文两项工具缺失。

## 卡图地址覆盖与缺图处理

`npm run audit:goat-images` 从固定GOAT数据库取全部1892个编号，对正式配置中的中文、英文两套图源逐张HEAD并跟随跳转。本次3784个请求全部返回成功的图片类型响应，包含全部1740个卡池编号；日文和韩文沿用中文图源，不重复探测。见 [完整逐卡记录](goat-m1-evidence/image-availability.json)。

此记录仅说明检查时地址可用，不证明全部图片已解码、画面与卡名逐一匹配、图源永久可用或真机完整显示。未下载或打包远端卡图。

场上及组卡卡片已有卡名兜底；排序弹窗已改用相同卡片组件，缺图时仍能辨认卡名。`npm run test:goat-missing-art` 屏蔽外部卡图并使用真实眼球大王排序，验证重置、提交、链、战斗、重连及实际抽牌顺序。

## 刷新、观战与恢复失败边界

服务端 `findReconnectingPlayer` 明确拒绝匿名WebSocket仅按昵称接管玩家席位。GOAT恢复令牌只存在当前页面内存；刷新或关闭页面后不能凭昵称恢复原玩家席位。页面返回保留输入的联机表单，不自动准备或上传卡组。再次连接已开始房间时，服务端可能分配观战身份；新增四语入场提示及只读身份说明，不把它算成玩家恢复成功。不改变服务端身份验证，也不把令牌写入URL或持久化存储。

已修复首次恢复失败后点击重试丢失原凭据的问题：整个恢复窗口保留同一冻结会话的令牌及验证来源，按服务端轮换更新，不从最后一次失败连接推断原身份。

观战者在换备时重新入场可能只收到DUEL_START和WAITING_SIDE，没有MSG_START或前局历史；此时直接进入只读决斗等待页，不停在准备房，不显示玩家操作，也不补造未收到的历史。

`npm run test:goat-refresh-observer` 测试缺图操作、晚加入观战及隐私、观战自动重连、原生恢复被拒后手动重试、局间重新观战、下一局继续观看，以及玩家刷新后的明确只读边界。刷新后的玩家席位恢复仍不支持；真实手机系统回收与网络切换、生产环境未验收。

缺图排序完整回归已通过：[结构化记录](goat-m1-evidence/missing-art-result.json)、[运行日志](goat-m1-evidence/missing-art-smoke.txt)。本轮76/78逻辑脚本通过，另外两项仍为此前的python与Windows Nginx工具缺失；未跳过用例。类型检查、零错误lint及GOAT／1103构建通过。

刷新／观战完整回归已通过：[结构化记录](goat-m1-evidence/refresh-observer-result.json)、[运行日志](goat-m1-evidence/refresh-observer-smoke.txt)。包含换备时重新观战后继续看到第二局，并验证双方手牌均隐藏。玩家刷新后仅凭昵称加入仍为明确的只读观战，不计为玩家席位恢复。

## 当前开发候选

用户暂缓多语言提示，继续卡图核对、验收清单、配置候选和手机适配。需求B01–B05逐项证据与限制见 [验收清单](goat-acceptance.md)，不将开发候选视为正式M1/M2/M3放行。

- 图片：12个编号／24张中英文样本均解码成功；目视核对蓝宝石龙、神之宣告、恶魔之吻、眼球大王、恶魔之斧、突进、替罪羊、宇宙人马兽、两色羊衍生物及血腥魔兽人原画／异画。样本卡名、画面、衍生物颜色及异画关联一致；不声称全库逐卡人工核对。详见 [样本记录](goat-m1-evidence/image-content-samples.json)。
- 配置：独立两进程真实GOAT开局，新页面按运行时配置迁移，原页面不切服，恢复旧配置回原实例，维护禁止连接及坏配置停止启动；根路径和子目录通过。见 [配置记录](goat-m1-evidence/runtime-migration-result.json)。
- 竖屏：390×844触屏实战，GOAT对手LP置顶、己方LP在手牌与操作栏之间、双方手牌数量及排序44px上下移按钮；排序、目标、连锁、战斗、重连及排序后抽牌通过。目标未提交时横竖屏切换不重发指令；LP／牌场／工具栏及局数标识的边界检查通过。见 [竖屏记录](goat-m1-evidence/portrait-sort-result.json)。这是浏览器触屏模拟，不代替真机或完整M3设计验收。
- 桌面：三局及两次实际换备再次通过；新增两张强欲之壶与39张主卡的服务端拒绝和网页反馈验证。

资源、图片、配置和手机候选均未发布。生产HTTPS/WSS、设备机型／系统记录、软键盘、弱网、网络切换及回退的公网等效环境仍待验收。

## 自然胜负结算补充

`npm run test:goat-natural-win` 在真实Core的同一局中完成前述连锁／战斗／恢复，再通过两次直接攻击将对方LP降到0，双方分别显示胜利／败北。该测试发现并修复客户端过量伤害把LP显示为负数的问题；历史仍记录完整伤害。见 [自然胜负记录](goat-m1-evidence/natural-win-result.json)、[运行日志](goat-m1-evidence/natural-win-smoke.txt) 和 [LP处理器检查](goat-m1-evidence/life-points-unit.txt)。

当前全量逻辑78/80，两个既有工具缺项仍保留失败；类型、lint和两种构建通过。多语言提示继续按用户要求暂缓。

## 最终候选复核

修复LP归零显示后，再次完成子目录下两个独立进程的配置迁移／回退、390×844触屏完整排序及旋转、恢复后的实际抽牌。观战开关关闭时清晰拒绝且无对战连接；直接访问practice／replays／replay-import／entry均被拒绝，没有离线Core下载。见 [最终配置](goat-m1-evidence/runtime-final-migration-result.json)、[最终竖屏](goat-m1-evidence/portrait-final-result.json)、[功能关闭](goat-m1-evidence/feature-gates-result.json)。

本地候选包已生成并验证130个文件的长度与SHA256，见 [包信息](goat-m1-evidence/candidate-package.json) 和 [包校验](goat-m1-evidence/candidate-package-verification.txt)。包包含本机测试地址，尚未部署，不代表公网或真机通过。

## 小屏与WebKit验收补充

本轮在Chrome的320×480与320×568触屏、WebKit的320×568触屏完成真实双端GOAT对局。增加模拟键盘及偏移、组合输入Enter、草稿关闭重开与横竖屏切换检查，待处理目标请求及原连接保持不变；后续连锁、战斗、断线恢复与排序抽牌继续通过。

见 [Chrome结果](goat-m1-evidence/small-keyboard-chromium-result.json)、[WebKit结果](goat-m1-evidence/small-keyboard-webkit-result.json) 及 [手机说明](mobile-ui.md#goat-小屏与模拟软键盘回归)。本轮扩充浏览器回归入口，未修改对局协议或规则资源，也未发布。多语言提示继续暂缓；真实键盘、手机机型、安全区、前后台及网络切换仍需真机记录。

## 用户参考图布局候选

按用户示意替换旧的上下LP候选：双方LP并排在顶端，四排场地纵向铺开，阶段在中间，底部手牌约125px高并按数量重叠。横屏及1103默认棋盘仍使用原几何。卡背路径改为按document.baseURI解析的绝对资源URL，避免相对CSS URL落到assets目录。

本轮新增纯几何回归覆盖1–15张手牌、边界、守备卡和观战翻转，既有1200组几何样本保持一致。真实对局验证见新参考布局证据；这仍不是手机真机验收。

参考图布局最终复核：Chrome390×844及WebKit320×568（含模拟键盘、旋转）均完成真实排序、连锁、战斗、重连与实际抽牌；默认几何1200例通过。逻辑79/81，仍是此前两个本机工具缺项；类型、零错误lint及GOAT／1103构建通过。见 [Chrome](goat-m1-evidence/reference-layout-chrome-result.json)、[WebKit](goat-m1-evidence/reference-layout-webkit-result.json)、[截图](goat-m1-evidence/reference-portrait.png)、[候选包](goat-m1-evidence/reference-layout-package.json)。未做真机或生产发布。

中央按钮布局：按用户圈选将原底部六个按钮移至双方场地之间、阶段信息下方；底部空间用于手牌。中央留出独立空间，除外区向上错开，避免320px窄屏遮挡。证据见 `goat-m1-evidence/center-controls-*`。

## 中央操作体验与比赛流程补充

修复靠右手牌菜单对齐时宽度取整导致的文字反复换行；GOAT竖屏洗切手牌收进阶段菜单，保持中央栏六个按钮。真实原生响应8单次提交、待选目标期间记录／设置／双端聊天、自然战斗LP归零、320px WebKit排序及模拟键盘均通过。WebKit390×844换备旋转、未提交草稿、已提交等待、先后手恢复和下一局通过；观战／刷新限制再次复核。

证据：[自然胜负及交互](goat-m1-evidence/usability-natural-win-result.json)、[小屏WebKit](goat-m1-evidence/usability-small-webkit-result.json)、[换备恢复](goat-m1-evidence/usability-side-webkit-result.json)、[观战](goat-m1-evidence/usability-observer-result.json)、[界面](goat-m1-evidence/usability-portrait.png)。报告中的触屏与键盘是浏览器模拟，尚未发布或做真机验收。

最终手机比赛复核：三局胜方依次B／A／B，双方共四次换牌均接受，各局G编号正确，最终双方返回联机页且没有第三次换备。三局采用投降推进；自然战斗验收为独立单局，不能合称自然打完整场BO3。见 [手机比赛结果](goat-m1-evidence/usability-mobile-match-result.json)。类型、零错误lint、默认与GOAT构建及1200组原几何回归通过；lint保留11个既有警告。
