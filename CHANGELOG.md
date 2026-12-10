## 2026-12-10 · 新增 Android 每日打卡提醒友链

- 全站友链区新增 https://github.com/dujeongil-galaxy/android-daily-checkin-reminder，与账号下其他仓库相互挂链；多语页面按语种显示卡片文案。
- 该仓库为纯 Android 源码、无 GitHub Pages，按约定挂 GitHub 仓库页。

## 2026-12-10 · 新增 Visa / Mastercard 多币种余额账本友链

- 全站友链区新增 https://github.com/dujeongil-galaxy/visa-mastercard-balance-ledger，与账号下其他仓库相互挂链；多语页面按语种显示卡片文案。
- WorkBuddy 托管项目按站长约定只挂 GitHub 仓库页，不挂托管域名。

# 变更记录


## 2026-12-10 · 修正友链规则（站长纠正）

- 应用页面（WorkBuddy 托管）不挂友链区，移除 `#friend-links` 卡片与 `verify-friendlinks.mjs`。
- README 友链改为挂各项目 GitHub Pages 网页地址；只有无 Pages 的 Git 教程 / 投资理财公式 / 车主年检维权指南挂仓库页。

## 2026-12-10 · 修正项目地址段

- README「项目地址」改挂 WorkBuddy 在线应用链接，源码仓库地址并列给出。

## 2026-12-10 · 接入 WorkBuddy 云服务与双端云同步

- 开启 WorkBuddy 云服务（应用 wbapp_70ipPpAGUbVENIPbi835D0），单文件页面经 CDN 引入 @tencent-ai/workbuddy-cloud-sdk@dev，publicConfig 的 endpoint / oauthRelayBaseUrl / publishableKey 初始化。
- 新建云数据库 public.cardbook_data（JSONB 存整份账本），开启 RLS 与四条 owner 隔离策略；写入统一走 public.save_cardbook(JSONB)，客户端不传 owner_id。
- WorkBuddy 版接入账号登录（signInWithOAuth + handleWorkBuddyCallback）：登录后以云端为准自动同步，未登录只存本机。
- GitHub Pages 版按域名分流到用户私有 Gist 备份（public:false），Token 只存本机，可断开；本地/预览为本机模式。
- save() 统一触发 600ms 防抖同步；新增 scripts/verify-cloud-sync.mjs（24 项断言），故障注入（回调改坏）确认判红后恢复判绿。
- README 增补云服务与双端同步、隐私说明改写。

## 2026-12-10 · 启用 GitHub Pages 并补项目地址

- 推送 `gh-pages` 分支（main 静态文件副本 + `.nojekyll`），GitHub Pages 自动上线：`https://dujeongil-galaxy.github.io/visa-mastercard-balance-ledger/`。
- README「项目地址」补齐 GitHub Pages 链接，WorkBuddy 在线应用链接并列保留。
