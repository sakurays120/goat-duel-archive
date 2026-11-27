# 存档后测试报告

最新结论：私有手机测试页已发布，完整默认检查 **82/82脚本通过**，实际发布页双端入房／Core开局及临时公网三局换备通过。下面保留此前79/81及81/81记录，第三轮见文末。

测试日期：2026-11-27（北京时间）。测试源码对应存档 `78a113c682a78d42e23ba090f5112635639ffb31`，固定标签 `archive-2026-11-26`。客户端和服务器7,983个源码／资源文件与存档逐字节校验一致。源码存档排除了依赖、编译输出、私有配置、证书和临时数据；存档仓库为私有，未配置部署。

| 检查 | 本轮结果 |
| --- | --- |
| 客户端逻辑检查 `npm run test:unit` | 79/81脚本通过，2项环境失败保留，见下文 |
| 类型检查 `npx tsc --noEmit` | 通过 |
| 代码检查 `npm run lint` | 0错误，11条既有警告 |
| Chrome手机触摸390×844，三局比赛 | B／A／B胜，双方各两次实际换牌，非法卡组／换备拒绝，最终双方返回联机页，各局G编号正确 |
| WebKit触摸320×568 | 五卡排序、目标重置、连锁、战斗、重连、排序后实际抽牌通过；中央栏单排、洗切手牌原生响应8单次提交通过 |
| 待选目标期间辅助操作 | 记录、设置、双端聊天收发、旋转、模拟键盘和草稿重开不误提交原选择 |

## 未通过项

- `scripts/test_public_operator_config.mjs`：本机没有名为`python`的命令，2个Python打包子用例报`spawnSync python ENOENT`；独立复核其余5个子用例通过。未跳过或改写这些测试。
- `scripts/test_tunnel_gateway.mjs`：缺少测试所指定的Windows `nginx.exe`。尚未在对应环境完成该测试，不能按通过处理。

## 证据与边界

- [逻辑检查](test-evidence/2026-11-27/unit-tests.txt)
- [手机三局结果](test-evidence/2026-11-27/mobile-match.json)
- [小屏WebKit结果](test-evidence/2026-11-27/small-webkit.json)
- [代码检查](test-evidence/2026-11-27/lint.txt)

本轮使用本地隔离GOAT实例和浏览器触屏模拟；服务器运行现有测试构建，未执行服务器全量单元测试或证明所有服务器源码改动已验收。三局流程用投降推进；独立自然战斗胜负的既有证据见客户端文档，本轮没有把三局流程称为自然打完整场BO3。软键盘为测试事件模拟，尚未做iPhone／安卓真机、公网部署、蜂窝网络切换或系统挂起验收。多语言提示继续暂缓。

## 第二轮：补齐本机工具后

2026-11-27：Mac已有Python 3.9.6，公开配置测试改为调用Python 3，支持`PYTHON_EXECUTABLE`覆盖。准备脚本从官方来源下载固定Nginx 1.30.8及PCRE2 10.49源码，按固定SHA256验证并在项目临时目录编译；没有更改系统Python、安装全局服务或开启公网端口。

- 公开配置检查7/7通过，包含真实Python打包配置解析、CLI覆盖及错误输入拒绝。
- 真实Nginx网关检查通过：IPv4／IPv6、伪造XFF覆盖、二进制WebSocket往返、缺失／混合IP、错误Origin及额外路径拒绝。
- 默认本地Nginx和显式PATH覆盖均通过；重复准备工具按二进制摘要复用。
- 完整检查81/81脚本通过，无跳过或删除此前失败项来修改结果。既有Windows专属脚本在非Windows下的条件退出逻辑保留，本轮不证明Windows PowerShell、公开隧道或真机通过。

[完整结果](test-evidence/2026-11-27/unit-tests-native-tools.txt)、[公开配置](test-evidence/2026-11-27/public-config-native-tools.txt)、[网关](test-evidence/2026-11-27/gateway-native-tools.txt)、[工具版本与来源摘要](test-evidence/2026-11-27/native-tool-versions.json)。准备与重跑步骤见[测试说明](srvprotiantiweb/docs/testing.md#本机测试工具macoslinux)。原始快照标签保持不变，main包含本轮测试环境修复及更新后的文件校验清单。

## 第三轮：手机测试版已发布

入口：[GOAT 手机测试版](https://goat-phone-test-sakurays120.vinouslark5.chatgpt.site)，所有者私有。网页独立部署，正式站保持不变；对局服务临时运行在开发Mac，正常随机发牌，关闭账号库、排名与Redis，所有原生服务只监听loopback。Cloudflare隧道在本机网络无法连接边缘端口，备用加密SSH通道经主机指纹核对及实际来源头探测后使用。

- 新增只读资源路由／来源／私有路径隔离与备用通道来源头测试后，完整默认套件82/82通过。
- 原生HTTPS/WSS证书校验开启，本地手机布局网页经公网通道完成B／A／B三局结算、双方两次实际换牌、非法卡组／换备拒绝及返回联机页。公网模式不再依赖本地自签证书。
- 实际已发布的私有Site页面通过390×844触屏模拟：资源加载、双端入房、MR1／8000LP、Core开局与一致胜负。自动检查的服务访问凭据仅在内存中使用，限定Site同源且禁止跨域重定向携带。
- 新编译的服务器写入独立临时目录，不替换相邻服务器项目的构建或私有配置。保护检查确认：活跃测试实例存在时，准备命令拒绝覆盖其编译目录。

[启动、限制与手机操作说明](srvprotiantiweb/docs/goat-mobile-test.md)、[原生发布结果](srvprotiantiweb/docs/goat-m1-evidence/mobile-site-publication.json)、[公网三局](srvprotiantiweb/docs/goat-m1-evidence/mobile-public-match-result.json)、[实际私有页面](srvprotiantiweb/docs/goat-m1-evidence/mobile-live-site-result.json)、[82项检查](srvprotiantiweb/docs/goat-m1-evidence/mobile-final-unit.txt)。

临时服务依赖Mac保持开机联网，免费连接地址可能轮换，不能作为永久生产实例。真机触控、软键盘、系统挂起及蜂窝切换仍待用户实测；三局流程用投降推进，不代表自然打完整场BO3。原始快照标签继续保持不变。

## 手机连接修复与当前验证

原localhost.run免费地址约15分钟轮换，已停用。tunnl直接浏览器访问会被服务商确认页拦截，故当前版本改为Site同源转发：静态资源仍托管于Site，仅固定的只读资源及WebSocket路径转发到临时对局通道；不转发访客Cookie、Site服务凭据或自选目标，拒绝跨站WS与重定向。

- 当前部署为`appgdep_6b08ec445f4c8191ab7c6f493a0aa74a`，源码`5a872919b9193cf4d7c5539ef202fc397906968f`，同一所有者私有入口。
- 当前转发版实际私有页面：390×844、双端入房、真实Core开局、投降后双方一致胜负，TLS校验开启，未使用固定发牌种子。
- 私有Site自动化使用仅限同源的授权WebSocket桥接，二进制游戏帧不改动；浏览器所有者登录会话握手及真机仍待验证。旧三局测试证据已标记为旧通道历史回归，不当作新通道三局通过。
- 新增转发凭据与输入检查、两种SSH网关来源检查后，默认83/83脚本通过；复现打包检查通过。

免费对局通道最长单次24小时，Mac需保持开机联网，重新启动后需要更新并发布配置；它是本轮手机试玩环境，不是永久服务。
