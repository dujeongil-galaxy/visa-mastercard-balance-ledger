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
check('登录后以云端为准（applyRemote 覆盖）', /applyRemote\(r\.data\.payload\)/.test(js));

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

console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
if (fail > 0) process.exit(1);
