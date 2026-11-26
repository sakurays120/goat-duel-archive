# GOAT 网页客户端接入审计

本轮按 V1.1 需求从阶段 0 开始。2026 年 11 月 24 日，本地 GOAT 服务启动、固定资源校验、TCP 真实引擎冒烟及双玩家 WebSocket 入房通过。接入路线为复用网页客户端直连服务端原生 WebSocket，由代理提供 WSS。后续开发已补上独立 GOAT 资源和横屏测试构建，验证边界及三局浏览器证据见 [GOAT 本地开发](goat-local-development.md)；下文保留阶段 0 初始审计的具体范围。M0 与 M1 的正式验收尚未放行。

## 源码基线

| 项目 | 提交 | 本轮用途 |
| --- | --- | --- |
| 301zrg/srvprotiantiweb | `3045853a208bc3ee94c50d6e62197617c74d6462` | 开发主体，本地分支 `fix/goat-m0-audit` |
| DarkNeos/neos-ts | `53f254f8db2887a25c704f32e330d1947fa9b8f1` | 只读上游参考 |
| sakurays120/Nostalgia-duel-server | `a66ce7f90a128e94996aba2672aebb7b831ebfe7`，`goat-rule1` | 本地测试服务端，启动时包含既有未提交修改 |

服务端工作区并非干净发布基线，不能只用 HEAD 代表这次测试的全部内容。未修改、提交或还原服务端源码；实际运行的资源摘要见 [探测记录](goat-m0-evidence/ws-probe.json)。生产部署版本未知，本地结果不证明生产或真机通过。

客户端使用 Node 24.22.2、npm 11.19.1，依赖通过 `npm ci --no-audit --no-fund` 安装。仅在本地分支工作，未推送或触发发布。通过稀疏检出补齐 src、scripts、tests、docs、protocol-source、deployment、agent、resources-staging、runtime、third-party、public 和 neos-assets；原始固定资源未修改。`npm run build:static` 通过资源锁校验、Vite 构建和资源复制，详见 [构建日志](goat-m0-evidence/client-build.txt)。`npx tsc --noEmit` 退出码 0，lint 为 0 错误、11 条既有警告。

## 可复用边界和差异

以下客户端位置均对应上表客户端提交；服务端位置对应上表 HEAD 加既有工作区。

| 位置与符号 | 作用 | 接入判断 |
| --- | --- | --- |
| `src/service/onSocketOpen.ts` 的 `handleSocketOpen` | 连接后发送 PlayerInfo 和 JoinGame | 主体与上游均保留同类入口；保留既有会话恢复边界 |
| `src/api/ocgcore/ocgAdapter/packet.ts` 的 `YgoProPacket`、`YgoProPacketFramer` | 小端长度封包、拆包及粘包 | 已有客户端增量 framer，可复用；不能把一次 WS message 当作一帧 |
| `src/api/ocgcore/ocgAdapter/ctos/ctosJoinGame.ts` 的 `CtosJoinGamePacket` | version、保留字段及 UTF16 房号 | 原样传递 GOAT 房号，客户端 padding 为 0，独立探测为 CC；两种编码均已通过本地入房 |
| `src/api/ocgcore/ocgAdapter/ctos/ctosUpdateDeck.ts` 的 `CtosUpdateDeck` | 主卡及额外合计、副卡数量、32 位卡号 | 复用现有编码，追加 GOAT 合法及违规样本验收 |
| `src/variant/index.ts` 的 `environmentId`、`getEnvironmentFile`、`validateDuelWebSocketUrl` | 固定 1103 资源与 WSS 校验 | 当前阻断点；不能只把 WSS 改到 GOAT 便开放开局 |
| `src/variant/hostInfo.ts` 的 `parseHostInfo` | 服务端规则及禁表 hash | 可复用，但必须验证为 GOAT 资源身份 |
| `src/variant/connection.ts` 的 `connectionStore` | epoch 与连接状态 | 保留，不能因为适配 GOAT 重放旧操作 |
| `src/ui/Shared/DuelBoard/geometry.ts` | 共享区域及卡片几何 | 已有横屏和移动实现，先回归横屏；本轮不改竖屏 |
| 服务端 `src/socket-server/WSYGOProServer.ts` 的 `WSYGOProServer` | 原生 WS、心跳、消息分发及重连 | 本地入口可用，无需先引入 TCP 网关 |
| 服务端 `src/config/index.ts` 的 `config` | 默认 GOAT，原生 WS 端口 | 决斗 WS 为 `YGOPRO_WEBSOCKET_PORT`，与 `WEBSOCKET_PORT` 的管理广播入口不同 |

主体已经包含上游之外的四语资源、会话恢复、换备、共享牌桌、移动 UI 和公开部署配置。对两个固定提交的 src 目录执行 `git diff --no-index --stat`，得到 579 个文件差异、36203 行增加和 24501 行删除；这是源码差异量，不能视为待移植任务量。既有专题中的 SRVPro 测试和生产记录不能继承为 Nostalgia GOAT 验收结果。上游同步应独立进行，本轮不整体覆盖主体代码。

## 协议和能力矩阵

| 项目 | 本轮状态 | 证据和后续条件 |
| --- | --- | --- |
| WS 传输、两玩家入房 | 本地已验证 | `goat_probe.mjs`，席位 0 和 1 |
| YGOPro 版本与封包 | 入房已验证，其余待联机验证 | `0x1362`，uint16LE 长度含命令，UTF16LE 名称和房号；现有客户端 PlayerInfo 与 JoinGame 编码已通过本地双人入房 |
| GOAT 规则身份 | 本地已验证 | HostInfo rule=1、mode=1、duelRule=1、LP=8000；禁表 hash 与资源接口一致 |
| GOAT 卡池 | 本地资源声明与完整性通过 | 1740 个白名单卡号；资源锁及卡池摘要已保存，网页仍是 1103 |
| 核心开局与结束 | TCP 冒烟已验证 | 本地真实 WASM 冒烟通过；不代表 B03 的正常打牌覆盖 |
| Match 与换备 | 服务端冒烟部分验证 | 现有冒烟经过换备；网页实际更换备牌、非法换备及完整 Match 待验证 |
| 心跳与重连 | 服务端局部测试通过 | WS 契约测试包含重连；移动后台、冻结操作及权威状态恢复待验证 |
| 观战 | 服务端冒烟已验证 | 第三席位观战且不抢玩家位置；网页 GOAT 观战未验收 |
| 录像 | 待验证 | 客户端既有 706 Replay Core 不能直接证明 GOAT 历史规则兼容，首期先关闭 GOAT 回放入口 |
| 天梯 | 待验证 | 本地 RANK_ENABLED=false，无数据库写入；不沿用主体 TT 的服务端特有约定 |
| WSS 与证书 | 待验证 | 原生服务为明文 WS；后续测试代理 TLS 终止和浏览器信任 |
| 迁移和竖屏 | 未进入验收 | 按 M1、M2、M3 顺序推进，不继承现有 1103 验收结果 |

## 本地复现

在服务端目录执行 `npm run check:nostalgia-resources`，其内部包含生产构建。再用下列环境启动测试服务，不读取相邻私密配置，不启用数据库或排位：

```sh
USE_REDIS=false RANK_ENABLED=false NOSTALGIA_PROFILE=goat \
YGOPRO_PORT=17706 YGOPRO_WEBSOCKET_PORT=14002 \
HTTP_PORT=17922 WEBSOCKET_PORT=14000 node ./dist/src/index.js
```

在客户端目录运行：

```sh
node --test scripts/test_goat_probe.mjs
node scripts/goat_probe.mjs
npm run check:goat-codec
```

独立探测依赖 Node 24 内置 WebSocket，不依赖服务端私密配置。它读取资源接口，创建唯一的临时普通 GOAT 房间，放入两个测试昵称，再关闭连接；不提交卡组、不匹配排位、不写战绩。默认仅探测本机；指定远端时使用 `node scripts/goat_probe.mjs wss://HOST/PATH https://HOST/api/resources/version`。明文 WS 仅允许 loopback。输出中不保存带凭据的 endpoint。`check:goat-codec` 通过 esbuild 编译并执行现有客户端 PlayerInfo 和 JoinGame 类，仅将 common.ts 所需的 API barrel 定位至真实生成协议模块，避免无关浏览器初始化；不替换编码器。结果见 [客户端编码入房记录](goat-m0-evidence/client-codec-probe.json)。

TCP 真实引擎冒烟在服务端目录执行 `npm run smoke:duel -- 17706`。本轮结果见 [冒烟记录](goat-m0-evidence/server-smoke.txt)。新增逻辑测试已登记到 `scripts/unit-tests.json`，独立探测需要运行中的服务，不纳入无网络单测入口。

## 当前质量和阻断项

客户端新增 3 项逻辑测试通过，并登记到默认入口；既有封包、卡组编码、猜拳映射、连接恢复和 Match 状态专项测试通过。服务端 lint 与资源完整性检查通过；两个 WS 专项套件 9 项测试通过。全量服务端回归为 199 套件中 186 通过、13 失败，1478 项测试中 1452 通过、26 失败。失败涉及旧 1103/1109 预期、GOAT 类型边界及房间等行为，不能统一认定为无害；详情见 [原始回归日志](goat-m0-evidence/server-tests.txt)。这些结果是在本轮修改客户端前后独立运行现有服务端所得，未尝试修复相邻项目的既有改动。

使用本机 Chrome 运行 `npm run test:smoke`，桌面 1280×800 和移动模拟 390×844 的首页、固定房间表单及 1103 示例卡组断言全部通过，桌面四语切换和移动无横向溢出断言通过。截图已检查，原始输出见 [浏览器冒烟](goat-m0-evidence/client-browser-smoke.txt)。脚本打印通过后清理未及时退出，测试进程由本轮手动结束；不将其记为正常退出码通过。此项仅验证现有 1103 基线页面，不表示 GOAT 页面、手机真机或真实联机通过。

| 未知项 | 验证步骤 | 负责人角色 | 失败处置 |
| --- | --- | --- | --- |
| 全新环境复核 | 本地基线已构建通过；在独立机器按固定提交、npm ci、build:static 复核横屏页 | 测试 | 失败时停留 M0，记录依赖和资源差异 |
| GOAT 卡库、卡图和语言绑定 | 对照服务端卡池 ID、禁表、数据库、覆盖脚本版本；列出卡图和语言缺失 | 开发 | 明确缺失资源，禁止 GOAT 开局 |
| 真实客户端编解码覆盖 | 用现有客户端编码入房，逐项验证 UpdateDeck、响应、换备、结果 | 开发和测试 | 保留二进制样本，定位适配缺口 |
| 服务端回归失败 | 在隔离的 GOAT profile 与 2011 profile 分别复现失败，区分基线问题和实际回归 | 服务端开发 | 修复阻断行为后才进入完整联机验收 |
| 测试部署和 WSS | 提供隔离测试实例，核实部署 SHA、日志和 TLS；本地先完成等效测试 | 开发和运维 | 本地继续验证，线上项目保留待验收 |

## 阶段 1 接入方案

优先采用现有 adapter、service 和 store 接原生 YGOPro WS，不重写核心、不新增天梯服务。GOAT 使用独立资源标识和禁表；以服务端 HostInfo 与固定资源清单共同校验。普通测试房使用 `goat#数字`，暂不开放天梯或录像。现有 Match 只能在真实换备验证后放行。

先完成两网页端建房、加入、合法卡组与开局，再按 B01 至 B05 补齐正常决斗操作、结算、非法卡组、换备及断线场景。前序确认后再进入运行时多实例配置与迁移，最后进行竖屏及上线回归。

当前证据倾向需求中的 A 类直连接入，但资源和完整操作兼容尚未验证。M0 剩余审计预估 1 至 2 个工作日；M0 放行后，暂按阶段 1 为 3 至 5、阶段 2 为 2 至 3、阶段 3 为 3 至 5、阶段 4 为 2 至 3 个工作日规划，不含测试等待、生产资源补齐或服务端结构改造。各阶段仍以实际验收证据放行。
