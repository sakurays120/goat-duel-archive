# GOAT 网页决斗开发存档

原始工作目录快照保存在 `archive-2026-11-26` 标签，包含当时未提交的开发改动；`main` 另包含后续测试环境修复及报告。它是私有源码存档，没有配置自动部署。

- `srvprotiantiweb/`：网页客户端、GOAT固定资源、测试脚本和已有验收记录。
- `Nostalgia-duel-server/`：配套服务器源码及固定规则资源，保留快照时已有的开发改动。
- `ARCHIVE_MANIFEST.json`：原仓库基线、工作区改动清单及每个文件的SHA256。

未包含原仓库Git历史、node_modules、编译输出、本机私有配置、密码、证书和临时测试目录。各组件的许可证保留在各自目录内。

## 开发与测试

客户端步骤见 [本地开发说明](srvprotiantiweb/docs/goat-local-development.md)，验收边界见 [验收清单](srvprotiantiweb/docs/goat-acceptance.md)。先在各组件目录安装锁定依赖；运行GOAT浏览器测试还需要构建服务器、启动隔离测试实例及准备本机测试证书。不得将本地回环地址当成公网服务地址。

当前实现包括固定GOAT资源校验、大手牌与中央操作栏、排序、连锁、战斗、三局换备、原页面断线恢复和观战。多语言提示暂缓；尚未做GOAT真机或生产验收。刷新后仅凭昵称不能恢复玩家席位。三局流程测试使用投降推进，自然战斗胜负为独立单局验证。

此存档不会修改或推送原项目的发布分支。后续测试记录另存于本仓库根目录。

本次存档完成后的新一轮结果见 [测试报告](TEST_REPORT.md)。固定源码快照保留在标签 `archive-2026-11-26`。

手机验收入口：[GOAT 手机测试版](https://goat-phone-test-sakurays120.vinouslark5.chatgpt.site)，操作和临时服务限制见[手机测试说明](srvprotiantiweb/docs/goat-mobile-test.md)。
