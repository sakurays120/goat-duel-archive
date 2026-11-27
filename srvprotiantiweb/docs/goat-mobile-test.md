# GOAT 手机测试版

入口：[GOAT 手机测试版](https://goat-phone-test-sakurays120.vinouslark5.chatgpt.site)。本轮修复发布时读取到该页已是公开访问，保留现有访问范围；本次修复没有更改分享设置。正式站点保持不变。

## 如何开始

1. 在手机与Mac上分别打开测试页，进入联机，使用两个不同的测试昵称。
2. 双方填写同一个房间号，例如`goat#1001`。可先使用随客户端提供的合法GOAT样例卡组测试操作。
3. 双方点击准备，由房主开始。首次建议检查手牌点击、中央菜单、选卡和连锁提示，再测试换备与恢复。

当前对局服务临时运行在开发Mac上，需保持开机联网。关闭启动进程、睡眠、断网或免费通道轮换后，对局连接可能失效；网页地址仍可打开不代表后台在线。这是手机验收候选，不是永久生产部署。

## 实例与隔离

- 使用正常随机发牌；没有载入固定种子测试夹具。
- 只启用GOAT固定规则与1892条卡片元数据／1740卡池，客户端与服务器在启动／入房时核对版本。
- 关闭Redis、账号数据库与排名；不执行数据库迁移。录像、练习与天梯继续关闭，多语言提示暂缓。
- 服务器使用新编译的独立临时目录，不替换相邻服务器项目的`dist`，也不读取它的私有`.env`。进程只接收明确列出的环境变量。
- 所有原生TCP、WS、HTTP及管理监听均约束为`127.0.0.1`。外部网关只允许`/neos`与只读`/api/resources/version`，管理、房间列表、配置文件及其他路径拒绝。
- 当前网页公开可访问；对局连接也是匿名GOAT测试服务，不提供账号身份认证。

## 准备和启动（macOS）

在客户端目录安装依赖，并确认相邻`Nostalgia-duel-server`已安装其锁定依赖，然后运行：

```sh
npm run prepare:goat-mobile
GOAT_MOBILE_FRONTEND_ORIGIN=https://goat-phone-test-sakurays120.vinouslark5.chatgpt.site GOAT_MOBILE_CONNECTOR=tunnl npm run start:goat-mobile
```

准备命令在`.audit-tmp/goat-mobile-server`编译服务器并准备本地Nginx；发现手机测试进程仍在线时拒绝覆盖构建。启动命令生成私有运行目录，启动服务和网关，核对临时HTTPS上的资源声明，构建客户端并同步到相邻`goat-phone-test/dist`。它不自动发布网页；之后必须按Sites既有项目身份发布匹配的静态包。原有对局不会因更新网页配置而自动迁移。

`GOAT_MOBILE_SOURCE_ROOT`可指定编译源码位置，`GOAT_MOBILE_SERVER_ROOT`可指定已编译的独立服务位置，`GOAT_MOBILE_SITE_DIRECTORY`可指定已有Sites项目目录。不要把这些指向正式服务的私有运行目录。

网页使用同源转发，浏览器只连接Site自己的资源及对局路径；固定上游为`tunnl`临时SSH连接。转发仅支持指定路径，不接收自选URL，不向上游转发登录Cookie或服务凭据，并拒绝跨站WebSocket及重定向。静态文件仍由Site托管。

后台使用`tunnl`临时SSH连接，并核对[官方文档](https://tunnl.gg/docs)公布的ED25519主机指纹。不生成用户SSH密钥、不注册外部账户，保留TLS与SSH身份校验。实际探测确认其覆盖调用方XFF，网关仅使用边缘提供的最后一个来源IP；伪造CF头在外部边缘被拒绝。Nginx对伪造头、缺失来源与错误Origin另有负面测试。

服务商文档标称免费通道单次会话最长24小时、空闲2小时可能关闭，但这不是保活保证；本轮一次连接约1小时后被远端关闭。地址在会话期间有效，重新启动后需发布对应新配置。它适用于本轮试玩，不是永久托管。之前的`localhost.run`试验因约15分钟轮换地址被停用；Cloudflare通道因本机网络无法连接7844端口暂未使用。

运行状态写在被忽略的`.audit-tmp/goat-mobile-test/current.json`，其中包含进程号、临时地址、规则及配置修订。原始服务与通道日志只保存在该私有运行目录，可能包含连接令牌或网络数据，不得提交或上传。启动终端按Ctrl+C只停止本次创建的服务；不会停止正式实例。

## 本轮验证与手机待测

2026-11-27：完整默认套件83/83脚本通过，包含新增转发凭据隔离与真实Nginx测试：精确CORS、只读资源路由、错误方法／查询拒绝、管理和私有路径不可达，以及备用通道中伪造CF／前序XFF不改变真实来源的检查。

- 早期localhost.run公网HTTPS资源接口与WSS通过，保留TLS证书校验；本地网页经该旧通道完成三局结算、两次双方实际换牌、非法卡组／换备拒绝及返回联机页。三局以投降推进，不等于自然战斗打完整场BO3。
- 当前同源转发版实际私有页面通过390×844触屏模拟：真实资源加载、双端入房、MR1／8000LP、Core开局和一致胜负。用于自动检查的服务访问凭据只从隐藏stdin传入，只发送到该Site同源请求，并禁止跨域重定向携带；不写入网页、源码或报告。自动测试为私有Site的WebSocket握手加服务授权，二进制游戏数据不改动；尚未验证真实浏览器的所有者登录会话握手。
- 尚未操作真实iPhone／安卓；软键盘、安全区、系统挂起、蜂窝切换、音频及长时间完整比赛需要实机记录。浏览器模拟不作为真机通过。

复测入口：`npm run test:goat-mobile-public`（当前客户端构建须指向公网测试实例）；实际Site回归为`node scripts/goat_mobile_site_browser.mjs`。私有模式需通过隐藏stdin提供Site服务访问凭据，不作为命令行参数；当前公开模式使用`--public-site --native-ws`，不发送服务访问凭据。`--wide-portrait`覆盖1226×1430鼠标操作，`--webkit`覆盖Safari内核，`--guest-first`覆盖非房主先手。前者仅用于允许浏览器直接访问的通道；tunnl直接浏览器请求会被服务商确认页拦截，故本版使用Site同源转发并以实际私有Site回归为准。全部保留证书校验。

证据：[发布结果](goat-m1-evidence/mobile-site-publication.json)、[公网三局](goat-m1-evidence/mobile-public-match-result.json)、[实际私有页面](goat-m1-evidence/mobile-live-site-result.json)、[实际页面截图](goat-m1-evidence/mobile-live-site.png)、[83项检查](goat-m1-evidence/mobile-final-unit.txt)、[网关检查](goat-m1-evidence/mobile-gateway-check.txt)。

## 卡图来源与负载

当前运行配置使用`https://cdn02.moecube.com:444/images/ygopro-images-zh-CN/{卡号}.jpg`，英文采用`ygopro-images-en-US`。浏览器直接请求图片CDN，不经过对局TCP/WS服务或临时转发。卡背、图标来自本站静态包。

已有缓存按图片语言与入口URL去重，最多600张、来源存储超过配额60%时停止写入，最多12个并行下载；组卡只在进入视口附近时加载。本机缓存不等于下载全部1740卡池。既有12张中文代表性样本为400×580，平均约65KiB；这不是全库平均或本轮重新测量。

后续可在静态/CDN构建阶段生成WebP缩略图，场上使用缩略图、详情保留大图。减小分辨率同时降低手机解码内存；只改变压缩格式主要减少传输体积。不要在对局服务器逐次实时转码或批量预加载全卡池，避免增加它的CPU和带宽。实际节省比例须经画质与体积对比后再报告。图片压缩不能修复行动菜单与详情面板的遮挡。

## 宽竖屏操作修复

修复前在1226×1430、后入房者先手时复现：点击可操作手牌会同时打开卡片详情，详情抽屉拦截召唤后的场地点击。GOAT现统一优先显示操作菜单，详情从菜单进入，不再依赖是否被识别为手机。其他环境交互保持原有策略。`MP1`表示主要阶段1，并不需要手动从准备阶段进入。

更新页面时请双方先结束本轮测试，关闭旧页面并重开，用新的房间号联机；刷新不能仅凭昵称恢复原玩家席位。服务端无需重启。

本次修复发布后，公开入口的1226×1430 Chromium鼠标及390×844 WebKit触屏回归通过：非房主先手，双方实际召唤与放置，结束阶段／回合交接，一致胜负；均使用浏览器原生WebSocket且不携带服务授权凭据。WebKit模拟不代替真实iPhone。证据见`goat-m1-evidence/action-menu-wide-result.json`及`action-menu-webkit-result.json`。类型检查与GOAT构建通过。
