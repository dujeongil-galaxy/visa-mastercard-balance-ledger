// 云同步校验：断言前端接入、域名分流、后端配置说明与隐私边界
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log('  OK  ' + name); }
  else { fail++; console.log('  FAIL ' + name); }
}

console.log('== 云同步校验 ==');
// SDK 与配置
check('CDN 引入 workbuddy-cloud-sdk@dev', /workbuddy-cloud-sdk@dev\/lib\/index\.global\.js/.test(html));
check('endpoint 来自 publicConfig（无硬编码 workbuddy.link）', /endpoint:\s*'https:\/\/card-balance-ledger\.app\.workbuddy\.host'/.test(js) && !/endpoint:\s*'https:\/\/[\w-]+\.workbuddy\.link/.test(js));
check('oauthRelayBaseUrl 已配置', /oauthRelayBaseUrl:\s*'https:\/\//.test(js));
check('publishableKey 使用 wbpk_', /publishableKey:\s*'wbpk_/.test(js));
check('只创建一个 cloud 实例', (js.match(/createWorkBuddyCloud\(/g) || []).length === 1);
check('endpoint / oauthRelayBaseUrl / publishableKey 全部传入初始化', /createWorkBuddyCloud\(CLOUD_CONFIG\)/.test(js) && /endpoint:/.test(js) && /oauthRelayBaseUrl:/.test(js) && /publishableKey:/.test(js));

// 登录回调
check('WorkBuddy 登录用 signInWithOAuth provider=workbuddy', /signInWithOAuth\(\{\s*provider:\s*'workbuddy'/.test(js));
check('回调用 handleWorkBuddyCallback', /handleWorkBuddyCallback/.test(js));
check('未误用 handleOAuthCallback / 微信回调', !/handleOAuthCallback|handleWechatWebCallback/.test(js));
check('回调后清理 code/state/provider', /\['code',\s*'state',\s*'provider'\]\.forEach/.test(js));
check('登录后先比对再决定，不再静默覆盖本机',
  /syncDecision\(r\.data\.payload, wbPush, 'WorkBuddy 云端'\)/.test(js)
  && /if \(force === true\) \{\s*\n\s*applyRemote\(r\.data\.payload\)/.test(js));

// 本机/云端冲突必须询问（回归：切换节点曾静默清空本机数据）
check('定义统一合并决策 syncDecision', /function syncDecision\(remotePayload, pushFn, label\)/.test(js));
check('定义冲突询问弹窗 askSyncConflict', /function askSyncConflict\(remote, label\)/.test(js));
check('冲突弹窗提供本机上传/云端下载/暂不处理三个选项',
  /syncUseLocalBtn/.test(js) && /syncUseRemoteBtn/.test(js) && /syncSkipBtn/.test(js)
  && /暂不处理，两边都不改/.test(js));
check('仅两边都有数据且不一致时才弹窗',
  /if \(!hasData\(state\)\)/.test(js) && /if \(!hasData\(remote\)\)/.test(js)
  && /askSyncConflict\(remote, label\)/.test(js));
check('Gist 拉取也走同一套冲突决策', /syncDecision\(obj, gistPush, 'GitHub Gist'\)/.test(js));
check('云端/本机为空时不覆盖有数据的一边',
  /applyRemote\(remote\)/.test(js) && /else if \(hasData\(state\)\)/.test(js));
check('冲突弹窗说明两节点数据不互通', /不会自动跨节点搬运/.test(js));
check('页面有冲突弹窗样式', /\.sync-compare/.test(fs.readFileSync(path.join(root, 'styles.css'), 'utf8')));

// APK 网页壳跨节点迁移桥接
check('定义迁移模式标记 #cardbook-migrate', /isMigrateMode\s*=\s*\/#cardbook-migrate\//.test(js));
check('暴露 __cardbookMigrate 桥接对象', /window\.__cardbookMigrate\s*=/.test(js));
check('桥接导出本机账本 exportLocal', /exportLocal:\s*function/.test(js));
check('桥接下发方向指令 command', /command:\s*function\s*\(direction, payload\)/.test(js));
check('桥接提供 status 供真机验证', /status:\s*function/.test(js));
check('迁移模式跳过自动拉取（WB）', /if \(!isMigrateMode\) wbPull\(\)/.test(js));
check('迁移模式跳过自动拉取（Gist）', /if \(!isMigrateMode\) gistPull\(\)/.test(js));
check('迁移指令排队等云就绪 tryFlushMigrate', /function tryFlushMigrate\(\)/.test(js) && /tryFlushMigrate\(\)/.test(js));
check('上传方向以本机账本覆盖并推送', /migrateApplyLocalAndPush/.test(js) && /localStorage\.setItem\(KEY/.test(js));
check('下载方向强制云端覆盖（force）',
  /migrateForcePull/.test(js) && /pullFn\(true\)/.test(js)
  && /if \(force === true\)/.test(js));
check('迁移执行后清理 hash 标记', /clearMigrateHash\(\)/.test(js));
check('SW 缓存版本已 bump 到 v6', /cardbook-v6/.test(fs.readFileSync(path.join(root, 'sw.js'), 'utf8')));

// 云数据库：owner 隔离，客户端不传 owner_id
check('写入走 rpc save_cardbook', /rpc\('save_cardbook'/.test(js));
check('客户端不传 owner_id', !/owner_id\s*:/.test(js));
check('读取 cardbook_data 表', /from\('cardbook_data'\)/.test(js));
check('未登录只存本机（auth gate）', /if \(!cloud \|\| !wbSession\) return/.test(js));

// Gist 分流
check('域名分流 workbuddy.host / github.io', /workbuddy\.host/.test(js) && /github\.io/.test(js));
check('Gist 私有（public:false）', /public:\s*false/.test(js));
check('Gist Token 只存本机 localStorage', /localStorage\.setItem\(GIST_TOKEN_KEY/.test(js));
check('Gist 401/403 有友好提示', /Token 无效或已过期/.test(js) && /权限不足/.test(js));
check('未启用时本机模式提示', /本机模式|本机/.test(js));

// 同步栏按节点显示（回归：GitHub 版曾误显示 WorkBuddy 登录按钮）
check('定义同步栏可见性切换函数', /function applySyncBarVisibility\(\)/.test(js));
check('分流时调用同步栏切换', /applySyncBarVisibility\(\);\s*\n\s*if \(isWbSite\)/.test(js));
check('WorkBuddy 节点显示 WB 栏、隐藏 Gist 栏',
  /if \(isWbSite\) wbBar\.classList\.remove\('hidden'\)/.test(js)
  && /else wbBar\.classList\.add\('hidden'\)/.test(js)
  && /if \(isGistSite\) gistBar\.classList\.remove\('hidden'\)/.test(js));
check('Gist 节点隐藏 WB 栏、本地模式两栏皆隐藏',
  /else gistBar\.classList\.add\('hidden'\)/.test(js)
  && /applySyncBarVisibility\(\)/.test(js));

// 保存钩子
check('save() 触发 scheduleSync', /function save\(\)[\s\S]*?scheduleSync\(\)/.test(js));
check('同步有防抖，避免频繁写云端', /setTimeout\(function \(\)[\s\S]*?gistPush|wbPush/.test(js) && /clearTimeout\(wbTimer\)/.test(js));

// README 说明
check('README 写明云数据库表与 RLS', /cardbook_data/.test(readme) && /RLS/.test(readme));
check('README 写明 Gist 双端', /私有 Gist/.test(readme));

// Gist Token 明文常显（回归：关闭网页后 token 消失，无法复制到其他设备）
check('Token 输入框明文显示（非 password）',
  /<input type="text" id="gistToken"/.test(html) && !/type="password" id="gistToken"/.test(html));
check('连接成功后保留并回填 Token 到输入框',
  /gistReady = true;\s*\/\/ Token 明文常显[\s\S]*?gistTokenInput\.value = gistToken;/.test(js));
check('初始化时回填本机已存 Token 到输入框',
  /if \(gistTokenInput && gistToken\) gistTokenInput\.value = gistToken;/.test(js));
check('断开连接时清空 Token 输入框',
  /localStorage\.removeItem\(GIST_TOKEN_KEY\)[\s\S]*?gistTokenInput\.value = '';/.test(js));
check('说明文案写明 Token 明文常显可复制', /明文常显/.test(html));
check('SW 缓存升级到 v6（推送新 HTML/JS）',
  /var CACHE = 'cardbook-v6';/.test(fs.readFileSync(path.join(root, 'sw.js'), 'utf8')));

// 跨设备同步：同一个 Token 自动关联已有账本 Gist，不新建空账本
check('定义固定 Gist 描述常量用于匹配', /var GIST_DESC = '卡余额账本/.test(js) && /description: GIST_DESC/.test(js));
check('定义 gistFindExisting 查找已有账本 Gist', /async function gistFindExisting\(\)/.test(js));
check('列出账号 Gists 并按描述匹配', /api\.github\.com\/gists\?per_page=100/.test(js) && /g\.description === GIST_DESC/.test(js));
check('连接时先找已有 Gist：找到则复用 ID 并 pull',
  /var existingId = await gistFindExisting\(\)/.test(js)
  && /if \(existingId\)/.test(js)
  && /gistId = existingId/.test(js)
  && /if \(!isMigrateMode\) gistPull\(\)/.test(js));
check('找不到才新建（首次启用分支仍在）',
  /var res = await gistRequest\('https:\/\/api\.github\.com\/gists', \{ method: 'POST', body: gistBody\(\) \}\)/.test(js));
check('页面文案说明自动找到旧账本', /自动找到你已有的账本/.test(html));

console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
if (fail > 0) process.exit(1);
