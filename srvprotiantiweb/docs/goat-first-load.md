# GOAT 手机站首屏与延迟加载

## 目标

首页先显示可点击的文案、入口按钮和声明，不再等待完整客户端。卡库、WASM 和完整 React 应用在首帧之后加载。

## 首屏内容

- `scripts/goat_landing.mjs` 生成静态首页 HTML、内联 CSS 和小段内联脚本；`vite.config.ts` 只在 `VITE_RULE_ENVIRONMENT=goat` 构建时注入 `index.html`。
- 当前壳总计约 13.7 KB 原始字节、约 6.1 KB gzip。只有文档请求，没有额外图片、字体、样式或脚本请求；favicon 改为内联 SVG data URI。
- 首页文案、四个入口按钮、致谢、版权声明和装饰卡背均由 HTML/CSS 直接绘制。装饰卡背为纯 CSS 近似图，React 应用挂载后由原有真实卡背替换。
- 内联脚本支持中文、English、日本語、한국어，沿用 `lang` 链接参数、`localStorage.language` 和浏览器语言顺序；语言切换在完整应用加载前可用。齿轮按钮会记录打开设置的意图，Layout 挂载后派发原有的 `neos:open-settings` 事件。

## 启动顺序

1. 浏览器解析 HTML 并立即绘制 `#goat-landing`。
2. `src/bootstrap.ts` 在首帧（requestAnimationFrame + setTimeout）后才并行读取 `goat-config.json` 并动态导入 `main`。配置仍是 `no-store`，保留原有结构、资源版本和端点校验。
3. 用户提前点击按钮时，壳立即显示“正在加载完整客户端…”状态、把目标 hash 写入地址栏；bootstrap 复用同一个启动 Promise，完成配置后应用直接进入目标路由。
4. `src/main.tsx` 挂载在壳下方；`Layout` 组件挂载或错误边界显示时移除静态壳。

## 资源归属

- Layout 根 loader：GOAT 只 `initDeck()`（IndexedDB 本地卡组）和 `setCssProperties()`。1103 构建保持原有全量 loader。
- `initGoatRuntimeResources()`（`src/ui/Layout/utils.ts`）：共享幂等 Promise，执行 `initDeck / initSqlite / initForbidden / initI18N`。这是完整客户端资源。
- 首页 Layout 挂载 250 毫秒后空闲触发上述初始化；进入 `/match` 时表单先渲染，同时触发后台初始化；`/build`、`/import` 的路由 loader 立即等待该 Promise；`connectSrvpro` 在真正连接前也会等待。
- 卡库与 WASM、strings、禁表的单次超时分别放宽到 60、45、45 秒，避免慢链路后台下载在 20 秒时被提前中止并重下。
- 资源失败仍由原 `ErrorBoundary` 展示，校验失败会阻止进入房间；继续使用原 `main[data-ready="true"]` 表示 SQLite 卡库就绪。

## 验证记录

- `npx tsc --noEmit` 通过；修改的 TypeScript 文件 ESLint 0 错误（仅保留既有的 valtio 警告）。
- `npm run build:goat` 通过；构建后的 `dist-goat/index.html` 为 16.4 KB 原始字节、约 6.3 KB gzip，入口模块 `index-*.js` 为 7.2 KB / 3.8 KB gzip，`main-*.js` 仍为约 2.70 MB / 757 KB gzip，但已不阻塞首页。
- `node scripts/test_goat_landing.mjs` 检查零子资源、四语文案、脚本语法和体积预算。
- 本机 Chromium 390×844：正常网络下首页静态壳在应用主包返回前可见；拦截 `main-*.js` 时语言切换、编辑卡组按钮排队、齿轮打开设置、直接 `#/match` 先显示表单均通过；损坏卡库在首页与直接 `#/build` 都显示原资源校验错误且静态壳被移除。
- CDP 限速模拟 60 KB/s、350 ms RTT、清缓存：静态壳首次可见约 0.5 秒（模拟器未完整模拟 Funnel/TLS 多次握手），约 14.9 秒后台挂载 React 首页，约 47.9 秒卡库与 WASM 后台就绪。
- 2026-12-20 发布到手机站后，本机无头 Chromium 390×844、新配置、清缓存访问正式 Funnel：HTML 以 gzip 6,489 字节返回并包含静态壳；静态首页约 2.3 秒可见且无阻塞子资源，约 13.6 秒 React 首页挂载，约 30.0 秒 `data-ready=true` 卡库与 WASM 后台就绪。与改造前同链路约 31.4 秒才出现 `#root` 首屏内容相比，首屏可见时间降到 3 秒内；真实手机、蜂窝网络、点击后的完整对局仍待真机验收。

## 发布注意

- 只有 GOAT 构建注入此壳；1103 默认构建不受影响。
- 照常执行 `npm run build:goat` 和 `node scripts/precompress_goat_assets.mjs dist-goat`，确保 `index.html.gz` 与新 hash 的入口/主包一并上传。卡库和 WASM 内容未改变，原 SHA 校验保持。
- 若要让首页稳定小于 3 秒，仍需把静态入口从 Tailscale Funnel 移到普通 HTTPS/CDN；本次在 Funnel 上实测约 2.3 秒，仍受冷连接握手波动影响。
