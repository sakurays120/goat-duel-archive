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

## 管理员独立部署交接

当前交付为管理员自行构建运行的GOAT平台候选，不再依赖开发Mac或免费隧道。直接从仓库根目录按[管理员说明](deployment/goat-admin/README.md)设置实际HTTPS域名，选择独立证书或现有反代模式构建；无需先运行打包脚本。`SHA256SUMS`核对交付文件，`GOAT_RELEASE_TAG`区分本次镜像版本。

本地88/88检查、类型与构建、原生Caddy和Chromium／WebKit双端召唤、放置及回合交接通过；网页构建预压缩、GOAT首屏不再依赖外部字体站。Docker Engine在本机不可用，目标Linux镜像首次构建、真实域名证书及云端／真机验收仍需管理员完成。临时演示通道已离线，不把旧站点当作常驻入口。

可重新生成便于转交的ZIP：进入`srvprotiantiweb`安装锁定依赖后运行`npm run package:goat-admin`，详见[交接与边界](srvprotiantiweb/docs/goat-admin-handoff.md)。打包不会包含操作者的`.env`、私钥或未列入源清单的运行数据。
