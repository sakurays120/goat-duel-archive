# 存档后测试报告

最新结论：补齐本机工具后，完整默认检查 **81/81脚本通过**。下面保留第一轮79/81结果；第二轮明细见文末。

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
