# GOAT 运行时配置与迁移候选

GOAT构建新增同目录 `goat-config.json`，启动时先按文档地址读取并校验，再加载应用与规则资源。修改该文件后新打开／刷新的页面使用新配置，无需重新构建；已打开的页面继续使用冻结的原配置与原会话。默认1103构建继续使用原 `duel-config.js`，不请求GOAT配置。

## 配置与构建

完整示例见 [公开配置样例](../config/goat-runtime.example.json)。结构版本为1，带配置修订、默认实例、GOAT环境及资源指纹、中文／英文图源；实例记录标识、名称、环境、协议版本、WSS、资源核对接口、维护状态和功能开关。

```sh
GOAT_RUNTIME_CONFIG_PATH=config/goat-runtime.example.json npm run build:goat
```

若未提供文件，构建从 `VITE_DUEL_WS_URL` 和 `VITE_GOAT_RESOURCE_VERSION_URL` 生成配置。缺失／无效时构建失败，不默认指向某个生产实例。

```sh
npm run check:goat-config -- config/goat-runtime.example.json
```

校验器与浏览器共用实现。资源必须与本构建固定GOAT库／卡池／禁表一致；不支持在此版本直接更换规则资源。协议必须为YGOPRO 4962。WSS必须安全且无凭据、查询和fragment；HTTP资源地址只在loopback本地测试允许，生产使用HTTPS。配置不放密码或令牌。

Match保持开启；可关闭观战；未验证的录像／天梯／练习不能通过配置开启。维护状态阻止入场。无效或无法读取的配置显示明确错误与重试入口，不初始化应用或连接。

## 更新、迁移与回退

1. 保存当前整个构建和当前配置，并记录修订号。
2. 在新实例验证相同协议和资源声明，保留原实例供回退。
3. 向instances增加候选实例，更新selectedInstanceId与revision；使用校验命令确认后替换静态站点配置。
4. 新页面连接候选实例；已开局页面继续原实例，不自动迁移。
5. 出现问题时恢复先前配置，新页面回到原实例；若回退构建，则同时恢复与之匹配的完整静态目录和配置。回退不转移已开局的服务端对局。

本地使用两个独立GOAT进程、各自TCP／WS／HTTP端口及隔离浏览器，已验证新配置真实开局、旧页面不切服、恢复旧配置后回原进程、维护禁止连接及坏配置停止启动。根路径与`/goat-client/`子目录均有记录；GOAT默认使用相对构建base，可用`GOAT_BASE_PATH`覆盖。

运行 `npm run test:goat-runtime-browser`；子目录用 `node scripts/goat_runtime_browser.mjs --subpath`。第二测试进程使用 `GOAT_TEST_PORT_OFFSET=100 node scripts/goat_fixture_server.cjs`；仅为本地隔离测试，不是生产部署。

## 本地候选包

`node scripts/package_goat_candidate.mjs` 校验dist-goat后生成 `.audit-tmp/goat-release/` 下的tar.gz，附文件哈希、来源提交、未提交标记、规则／配置修订与内容指纹。包中不含旧1103资源或未验证的离线Core。生产及真机验证标记保持false。

包是本地测试候选，当前仍包含本机测试地址。包已逐项核对130个文件的长度及哈希。公网发布前必须替换公开配置、验证正式HTTPS/WSS及回退；独立手机测试候选已另行配置临时HTTPS/WSS并发布，步骤及限制见 [手机测试版](goat-mobile-test.md)。
