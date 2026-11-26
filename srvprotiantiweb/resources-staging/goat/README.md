# GOAT 网页资源来源

这些输入来自同一工作区 Nostalgia-duel-server 的 GOAT 固定资源，开发基线为 `a66ce7f90a128e94996aba2672aebb7b831ebfe7` 加已有工作区改动。文件指纹和服务端资源锁摘要固定在 `src/variant/goat-resources.json`。正常构建只使用本仓库输入，不访问相邻服务端或外部网络。

- `cards.cdb` 逐字节复制服务端 `nostalgia-resources/ygopro/formats/goat/cards.cdb`，含 1892 条元数据，保持 datas 和中文 texts 不变。
- `source-lflist.conf` 是服务端原始双禁表文件；服务端锁中的 LFList SHA256 对应它。
- `lflist.conf` 是同一服务端 `readGoatLfList` 的实际运行输出，只含 `2005.4.1 W/O Exarion` 段及完整白名单。其 SHA256 与原始双禁表不同；协议禁表 hash 仍为 `2979475014`。
- 白名单含 1740 个卡号，1718 行数量大于 0；152 个衍生物只提供元数据，不进入白名单。异画卡仍按原卡限制判断，因此白名单某行的正数量不能单独证明异画可入组。
- 四语 `strings.conf` 复用已固定的通用界面字符串。GOAT 卡片文本目前始终使用服务端中文，切换界面语言不会切换至 1103 卡片译文。

`npm run check:goat-resources` 校验全部源文件摘要、数据库完整性、白名单唯一性、卡池摘要、卡片文本和排除项后，才写入被忽略的 `public/environment/goat-200504-v1/`。不改写 1103 原件。资源更新需要新 revision、来源核对和相应测试，不能只修改摘要绕过校验。

在线流程由服务端运行 GOAT Core 与 Lua；本目录不向浏览器提供决斗核心。GOAT 构建关闭未验收的本地练习和录像播放。
