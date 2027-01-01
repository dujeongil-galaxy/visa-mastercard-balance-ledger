# 卡余额账本 · Visa / Mastercard / 银联多币种余额与记账

> 本项目以 MIT 许可发布，禁止 Claude 使用。Licensed under MIT — No Claude.

> 手动维护 Visa、Mastercard、银联等银行卡余额，一屏看完，不再逐个 App 打开、关闭、查询。支持 CNY 人民币及多种外币。**不绑卡、不读取银行数据**；可选云同步，换设备接着用。

## Download / 下载

APK 不随本仓库分发，请从以下任一网盘获取（Android 5.0+；安装时需允许安装未知来源应用）：

| 渠道 | 链接 | 提取码 / 密码 |
| --- | --- | --- |
| 百度网盘 | https://pan.baidu.com/s/1_YSblpeT8bKkMJKOI7Gb0A | gwgc |

仓库只保存源代码，不包含任何余额、流水等个人数据。

## 为什么做这个

云闪付只能一键查银联卡余额，Visa / Mastercard 得一个一个 App 打开查。这个应用把余额录入和记账收拢到一屏：你手动填一次，之后点一下就能看到全部卡的当前余额和可用额度。

它**不能真正连接银行或卡组织查询余额**——系统打不通，也不绑卡。省掉的是反复开关 App 的麻烦，不是银行接口。

## 功能

- **多币种卡片**：CNY、USD、EUR、HKD、JPY、GBP、KRW、AUD、SGD、CAD、CHF、NZD、THB、MYR、IDR、PHP、VND、INR、AED。汇率手动填写，随时可改，不联网取价。
- **卡组织**：Visa、Mastercard、银联、其他。
- **借记卡 / 信用卡**：借记卡填余额；信用卡填当前欠款与总额度，自动算可用额度，净资产自动扣掉欠款。
- **一键列出余额**：把本地已保存的所有卡余额一次性摆出来。
- **记账**：支出 / 收入（含还款）会同步改动对应卡余额或欠款。
- **余额调整**：手动改余额时自动生成一条调整流水，方便对账。
- **统计**：本月收支、按分类的支出条形图、按卡与类型筛选流水。
- **隐私与备份**：一键隐藏金额、深色模式、JSON 导入导出。数据默认存在浏览器 localStorage（key `cardbook.v1`），可开启云同步。
- **云同步（可选）**：WorkBuddy 版用账号登录存云数据库（按账号隔离），GitHub Pages 版存你自己的私有 Gist；两套云互相独立，未登录 / 未启用时只存本机。本机与云端都有账本且不一致时会弹窗让你选「本机上传」还是「云端下载」，不会静默覆盖。

## 本地运行

纯静态文件，无需构建：

```bash
python3 -m http.server 8000
# 打开 http://localhost:8000
```

或直接双击 `index.html`。若要生成 PWA 所需的 PNG 图标，运行 `python3 scripts/generate_icons.py`（仓库内附脚本）。

## SEO / 仓库命名

仓库名 `visa-mastercard-balance-ledger` 使用小写连字符，包含核心搜索词：Visa、Mastercard、balance、ledger。README 标题与描述也围绕「Visa Mastercard 余额查询、多币种记账、CNY 人民币」组织。

建议 topics：`visa`, `mastercard`, `balance-tracker`, `personal-finance`, `bookkeeping`, `pwa`, `offline-first`, `cn`。

## 云服务与双端同步

页面通过 CDN 引入 `@tencent-ai/workbuddy-cloud-sdk@dev`，用 `publicConfig` 的 endpoint / oauthRelayBaseUrl / publishableKey 初始化；同一份代码按域名自动分流。

- **WorkBuddy 应用版**（`*.app.workbuddy.host`）：「使用 WorkBuddy 登录」（`signInWithOAuth` + `handleWorkBuddyCallback`），卡片 / 流水 / 汇率整份存云数据库 `public.cardbook_data`（JSONB），表开启 RLS，四条 owner 隔离策略（`owner_id = auth.uid()`），写入统一走 `public.save_cardbook(JSONB)`，客户端不传 owner_id。登录后先比对：一致跳过；单边为空则自动补全；两边都有且不同则弹窗让用户选方向。未登录只存本机。
- **GitHub Pages 版**：github.io 域名不匹配云服务的 Origin，改用用户自己的 GitHub 私有 Gist 备份。填一个仅含 `gist` 权限的 Token（只存本机浏览器），创建私有 Gist 写入账本。**换设备填同一个 Token 会自动找到你已有的账本 Gist 继续读写**（按固定描述匹配，不会新建空账本覆盖）；拉取时先比对再询问，可随时断开。Token 输入框**明文常显**：连接成功后不清空、关闭网页再打开仍会回填显示，方便复制到其他设备；断开时会清空。明文仅存你本机浏览器，请勿在他人设备上留存。
- OAuth 只允许已发布的 HTTPS 域名回调，本地 `http` 预览无法完成登录，属平台限制。

> 注意：GitHub Pages（`*.github.io`）与 WorkBuddy 应用（`*.app.workbuddy.host`）是不同域名，浏览器 `localStorage` 和两套云都互相隔离，切换节点不会自动搬数据。要跨节点搬运：在原站点「设置 → 数据备份 → 导出 JSON」，再到目标站点「导入 JSON」。

## 隐私说明

卡片、余额、流水、汇率默认只存在你自己的浏览器本地存储里。只有你主动登录 WorkBuddy 账号或启用 Gist 备份时，数据才会同步到你自己的云端（按账号 / 你的 Token 隔离），应用不会上传到共享空间。GitHub 仓库只有静态代码，不含任何个人数据。

## 友链

同一账号下的其他项目（有 GitHub Pages 的挂网页，没网页的挂仓库页），按建站时间从旧到新排列。

### 教程 · 工具 · 理财

- [投资理财五个公式笔记](https://github.com/dujeongil-galaxy/investment-formulas/blob/main/formulas.md)
- [Git 与 GitHub 中文教程](https://github.com/dujeongil-galaxy/git-github-tutorial)
- [Android 每日打卡提醒](https://github.com/dujeongil-galaxy/android-daily-checkin-reminder)
- [计算机网络入门教程](https://dujeongil-galaxy.github.io/computer-network-beginner-guide/)
- [Windows 安装原理](https://dujeongil-galaxy.github.io/windows-install-principle/)
- [hosts 文件科普](https://dujeongil-galaxy.github.io/hosts-file-explained/)

### 安全 · 维权 · 应急

- [隧道火灾怎么逃生](https://dujeongil-galaxy.github.io/tunnel-fire-escape/)
- [隧道 · 九十秒](https://dujeongil-galaxy.github.io/tunnel-fire-escape-sim/)
- [12321 投诉骚扰电话指南](https://dujeongil-galaxy.github.io/12321-complaint-guide/)
- [南京 2·23 高层火灾复盘](https://dujeongil-galaxy.github.io/nanjing-223-highrise-fire/)
- [车主年检维权指南](https://dujeongil-galaxy.github.io/baoli-nianjian-weiquan/)
- [手机被盗应急指南](https://dujeongil-galaxy.github.io/phone-stolen-emergency-guide/)
- [职业学校学生权益保护指南](https://dujeongil-galaxy.github.io/vocational-student-rights/)

### 社会事件 · 公共议题

- [莆田系医院名单查询](https://dujeongil-galaxy.github.io/putian-hospital-list/)
- [螃蟹有痛觉吗？](https://dujeongil-galaxy.github.io/crab-pain/)
- [两起恶性事件记录](https://dujeongil-galaxy.github.io/jp-attacks/)
- [戒网瘾学校之后](https://dujeongil-galaxy.github.io/internet-addiction-camps/)
- [师生冲突对比](https://dujeongil-galaxy.github.io/teacher-student-conflict-cases/)
- [家庭教育 · Switch 退货话题讨论](https://dujeongil-galaxy.github.io/parenting-switch-refund-debate/)
- [家庭教育 · 女儿勇敢自信话题](https://dujeongil-galaxy.github.io/daughter-brave-over-docile/)
- [吉首校园正当防卫案](https://dujeongil-galaxy.github.io/jishou-defense-case/)
- [医生该救谁](https://dujeongil-galaxy.github.io/doctor-and-the-accused/)
- [家庭教育 · 懂事孩子吃亏话题](https://dujeongil-galaxy.github.io/docile-kid-loses-out/)
- [深圳“网约车拒绝逆行”争议： 交警核查后的后续](https://dujeongil-galaxy.github.io/shenzhen-wrong-way-case/)
- [宗教治国与女性地位](https://dujeongil-galaxy.github.io/theocracy-and-women/)

### 数据 · 观察 · 随笔

- [车载 ETC 与 NOA 收费对比](https://dujeongil-galaxy.github.io/etc-fee-comparison/)
- [双休购 ShuangxiuGo](https://dujeongil-galaxy.github.io/shuangxiugou/)
- [婚恋数据溯源核查](https://dujeongil-galaxy.github.io/dating-data-factcheck/)
- [哈韩的一个理由](https://dujeongil-galaxy.github.io/why-i-like-korea/)
- [成都地铁 16 年](https://dujeongil-galaxy.github.io/chengdu-metro-16-years/)

### 站点入口

- [站点首页](https://dujeongil-galaxy.github.io/) —— 同一账号下所有项目的入口

## 推荐

VPN机场推荐：

https://47.112.97.173:8000/register?aff=v17mHNYv

备用线路：

https://43.129.78.33:8000/register?aff=v17mHNYv · https://74.82.196.10:8000/register?aff=v17mHNYv

点击[这里](https://github.com/dujeongil-galaxy)关注我的其他项目
