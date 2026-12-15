## 2026-12-15 · e985d85 · 修复线上 Pages 仍是旧版（同步 gh-pages 部署分支）

- 根因：本站 GitHub Pages 由 `gh-pages` 分支提供（传统 Pages，`pages-build-deployment` 走配置分支），而友链分类改动 `ad2ad1f` 只推到了 `main`，`gh-pages` 仍是 12-10 的 9.5KB 旧版——源码、记账、CI 全绿但线上不生效。
- 修法：把 `main` 的静态资产 `index.html`（含 21 卡四分类友链区）同步到 `gh-pages`（其余 app.js / styles.css / sw.js / 图标已与 main 逐字节一致），保留 `.nojekyll`，提交 `e985d85` 并推送 gh-pages。
- 线上验证：新 URL 返回 18KB 新版，`fl-cat` 分类标记 16 处、友链卡 21 张，四分类导航与卡片均已生效；旧 URL 命中 CDN 缓存，用唯一 query 绕过确认。

## 2026-12-15 · ad2ad1f · 友链区套用根仓库分类模板

- 站长统一模板：把本站友链区从旧平铺网格换成根仓库的四分类卡片模板——教程·工具·理财 / 安全·维权·应急 / 社会事件·公共议题 / 数据·观察·随笔，左侧 sticky 分类导航（手机端横排），组内按加入时间从旧到新。
- 本站不推本站：剔除指向本站自身的友链卡片，分类计数与导航计数相应减 1；"查看源码"按钮仍指向本站仓库。
- 本站原无友链区，本次新增分类友链卡片区（剔除自身链接）。
- 全量校验通过（friendlinks / friend-cards / i18n / readme-i18n）。

## 2026-12-11 · 跨设备同步：同一个 Token 自动关联已有账本 Gist

- 根因：连接按钮原来是 `gistId=''` 直接 POST 新建 Gist，换设备填同一个 Token 会新建一份空账本、把新设备数据顶上去，读不到旧账本——README「填同一 Token 自动读取」兑现不了。
- 修复：抽固定描述常量 GIST_DESC；新增 gistFindExisting()，填 Token 后先 `GET /gists?per_page=100` 按描述找已有账本 Gist，找到则复用其 ID 并 gistPull 读取（仍走冲突比对），找不到才 POST 新建。迁移模式不改自动拉取行为。
- SW v5→v6；校验脚本 54→60 项全绿；README/index 文案改为「自动找到已有账本继续读写，不新建空账本」。

## 2026-12-11 · Gist Token 输入框明文常显

- 根因：输入框原为 type=password，连接成功后代码主动清空 value，gistInit 从 localStorage 读回 token 却没回填，导致关闭网页后 Token 消失、无法跨设备复制。
- 改 type=text 明文显示；连接成功后保留并回填 Token；gistInit 从本机回填；断开时清空。文案说明明文常显可复制、仅存本机。
- SW 缓存 v4→v5；校验脚本扩到 54 项全绿。

## 2026-12-11 · APK 切换数据源时询问账本同步方向（网页桥接）

- app.js 暴露 `window.__cardbookMigrate` 桥接（exportLocal / command / status），仅在 URL 带 `#cardbook-migrate` 时生效；平时不影响普通浏览器。
- WB / Gist 拉取支持 force 参数：迁移模式下跳过自动拉取，等壳下发指令后再按用户选择执行（上传=本机账本覆盖并推送；下载=云端强制覆盖本机；keep=不动）。云未就绪时指令排队，登录/启用后自动执行。
- SW 缓存 v3→v4；校验脚本扩到 48 项全绿。配套 APK 壳升 1.1（versionCode 2），切换时先读账本再弹三选一。

## 2026-12-11 · 云同步冲突改为询问用户，不再静默清空本机

- 根因：GitHub Pages 与 WorkBuddy 应用是不同域名，localStorage 与云端各自隔离；拉取时 applyRemote 无条件用云端覆盖本机，切换节点就像"数据被清空"。
- 新增 syncDecision 统一决策：内容一致跳过；单边为空则自动补全（不丢数据）；两边都有且不一致则弹窗让用户选「本机覆盖云端（上传）」/「云端覆盖本机（下载）」/「暂不处理」。
- WorkBuddy 与 Gist 两条拉取路径都走同一套决策；云端为空时不再拿空账本推送覆盖。
- 弹窗说明两节点数据不互通，跨节点搬运走 JSON 导出/导入；README 同步改写；SW 缓存 v2→v3；校验脚本扩到 36 项全绿。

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
