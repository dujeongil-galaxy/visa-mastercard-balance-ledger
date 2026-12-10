(function () {
  'use strict';

  var KEY = 'cardbook.v1';
  var CURRENCIES = [
    'CNY', 'USD', 'EUR', 'HKD', 'JPY', 'GBP', 'KRW', 'AUD', 'SGD',
    'CAD', 'CHF', 'NZD', 'THB', 'MYR', 'IDR', 'PHP', 'VND', 'INR', 'AED'
  ];
  var SYMBOL = {
    CNY: '¥', USD: '$', EUR: '€', HKD: 'HK$', JPY: '¥', GBP: '£', KRW: '₩',
    AUD: 'A$', SGD: 'S$', CAD: 'C$', CHF: 'CHF ', NZD: 'NZ$', THB: '฿',
    MYR: 'RM', IDR: 'Rp', PHP: '₱', VND: '₫', INR: '₹', AED: 'AED '
  };
  var CATS_EXPENSE = ['餐饮', '购物', '交通', '居家', '娱乐', '医疗', '旅行', '学习', '其他'];
  var CATS_INCOME = ['工资', '退款', '理财', '报销', '其他'];
  var NETWORK_LABEL = { visa: 'VISA', mastercard: 'Mastercard', unionpay: '银联', other: '其他' };
  var NETWORK_BADGE = { visa: 'VISA', mastercard: 'MC', unionpay: '银联', other: 'CARD' };

  function defaults() {
    return {
      cards: [],
      txs: [],
      rates: {
        CNY: 1, USD: 7.2, EUR: 7.8, HKD: 0.92, JPY: 0.048, GBP: 9.3,
        KRW: 0.0052, AUD: 4.7, SGD: 5.4, CAD: 5.2, CHF: 8.4, NZD: 4.3,
        THB: 0.21, MYR: 1.65, IDR: 0.00045, PHP: 0.125, VND: 0.00028,
        INR: 0.085, AED: 1.96
      },
      privacy: false,
      theme: 'light'
    };
  }

  function normalize(parsed) {
    var base = defaults();
    if (!parsed || typeof parsed !== 'object') return base;
    base.cards = Array.isArray(parsed.cards) ? parsed.cards : [];
    base.txs = Array.isArray(parsed.txs) ? parsed.txs : [];
    base.privacy = !!parsed.privacy;
    base.theme = parsed.theme === 'dark' ? 'dark' : 'light';
    if (parsed.rates && typeof parsed.rates === 'object') {
      Object.keys(parsed.rates).forEach(function (k) {
        var v = Number(parsed.rates[k]);
        if (isFinite(v) && v >= 0) base.rates[k] = v;
      });
    }
    return base;
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return defaults();
      return normalize(JSON.parse(raw));
    } catch (e) {
      return defaults();
    }
  }

  var state = load();

  var scheduleSync = function () {}; // 云模块加载后覆盖为本机/云端同步调度

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      toast('保存失败：浏览器存储不可用或已满');
    }
    scheduleSync();
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function num(n) {
    var v = Number(n);
    if (!isFinite(v)) v = 0;
    return v.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function signNum(n, cur) {
    var s = SYMBOL[cur] || '';
    var v = Number(n) || 0;
    return (v < 0 ? '-' : '') + s + num(Math.abs(v));
  }

  function money(n, cur) {
    if (state.privacy) return (SYMBOL[cur] || '') + ' ****';
    return signNum(n, cur);
  }

  function cny(n) {
    if (state.privacy) return '¥ ****';
    return '¥' + num(n);
  }

  function toCNY(amount, cur) {
    return (Number(amount) || 0) * (Number(state.rates[cur]) || (cur === 'CNY' ? 1 : 0));
  }

  function netWorth() {
    return state.cards.reduce(function (sum, c) {
      var v = toCNY(Number(c.balance) || 0, c.currency);
      return sum + (c.kind === 'credit' ? -v : v);
    }, 0);
  }

  function localDate(d) {
    var x = d || new Date();
    var p = function (n) { return String(n).padStart(2, '0'); };
    return x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate());
  }

  function localStamp(d) {
    var x = d || new Date();
    var p = function (n) { return String(n).padStart(2, '0'); };
    return localDate(x) + ' ' + p(x.getHours()) + ':' + p(x.getMinutes());
  }

  function monthStats() {
    var prefix = localDate().slice(0, 7);
    var expense = 0, income = 0;
    state.txs.forEach(function (t) {
      if (String(t.date || '').slice(0, 7) !== prefix) return;
      var card = state.cards.find(function (c) { return c.id === t.cardId; });
      var v = toCNY(t.amount, card ? card.currency : 'CNY');
      if (t.type === 'expense') expense += v;
      if (t.type === 'income') income += v;
    });
    return { expense: expense, income: income };
  }

  function cardName(id) {
    var c = state.cards.find(function (x) { return x.id === id; });
    return c ? c.name : '已删除的卡片';
  }

  function cardCurrency(id) {
    var c = state.cards.find(function (x) { return x.id === id; });
    return c ? c.currency : 'CNY';
  }

  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  function cardHtml(c) {
    var net = c.network || 'other';
    var isCredit = c.kind === 'credit';
    var balLabel = isCredit ? '当前欠款' : '当前余额';
    var foot;
    if (isCredit) {
      var limit = Number(c.limit) || 0;
      var avail = Math.max(0, limit - (Number(c.balance) || 0));
      foot = '可用额度 ' + money(avail, c.currency) + ' / 额度 ' + money(limit, c.currency);
    } else {
      foot = '折合 ' + cny(toCNY(c.balance, c.currency));
    }
    var time = c.updatedAt ? ' · 更新于 ' + esc(c.updatedAt) : '';
    return '<article class="bank-card">' +
      '<div class="bank-card-main" data-act="balance" data-id="' + esc(c.id) + '">' +
        '<div class="network ' + esc(net) + '">' + esc(NETWORK_BADGE[net] || 'CARD') + '</div>' +
        '<div class="card-info">' +
          '<div class="card-title">' + esc(c.name) + '<span class="tag">' + (isCredit ? '信用卡' : '借记卡') + '</span></div>' +
          '<div class="card-sub">尾号 ' + esc(c.last4 || '----') + ' · ' + esc(c.currency) + time + '</div>' +
        '</div>' +
        '<div class="card-balance"><b class="num">' + money(c.balance, c.currency) + '</b><span>' + balLabel + '</span></div>' +
      '</div>' +
      '<div class="card-foot"><span>' + foot + '</span><span class="card-actions">' +
        '<button class="mini-btn" data-act="tx" data-id="' + esc(c.id) + '">记账</button>' +
        '<button class="mini-btn" data-act="edit" data-id="' + esc(c.id) + '">编辑</button>' +
      '</span></div>' +
    '</article>';
  }

  function txHtml(t) {
    var isExpense = t.type === 'expense';
    var isIncome = t.type === 'income';
    var cur = cardCurrency(t.cardId);
    var cls = isExpense ? 'expense' : (isIncome ? 'income' : 'adjust');
    var icon = isExpense ? '−' : (isIncome ? '+' : '↻');
    var prefix = isExpense ? '-' : (isIncome ? '+' : ((Number(t.delta) || 0) < 0 ? '-' : ''));
    var amountText = prefix + (SYMBOL[cur] || '') + num(t.amount);
    var dateText = String(t.date || '').replace('T', ' ').slice(0, 16);
    var note = t.note ? ' · ' + t.note : '';
    return '<div class="tx-row" data-act="tx-detail" data-id="' + esc(t.id) + '">' +
      '<div class="tx-icon ' + cls + '">' + icon + '</div>' +
      '<div class="tx-body">' +
        '<div class="tx-title">' + esc(t.category || (cls === 'adjust' ? '余额调整' : '未分类')) + '</div>' +
        '<div class="tx-meta">' + esc(cardName(t.cardId)) + ' · ' + esc(dateText) + esc(note) + '</div>' +
      '</div>' +
      '<div class="tx-amount ' + cls + '">' + (state.privacy ? '****' : esc(amountText)) + '</div>' +
    '</div>';
  }

  function empty(text) {
    return '<div class="empty">' + text + '</div>';
  }

  function renderHome() {
    var s = monthStats();
    document.getElementById('totalAssets').textContent = cny(netWorth());
    document.getElementById('monthExpense').textContent = cny(s.expense);
    document.getElementById('monthIncome').textContent = cny(s.income);
    document.getElementById('cardCount').textContent = state.cards.length + ' 张';
    document.getElementById('homeCards').innerHTML = state.cards.length
      ? state.cards.slice(0, 4).map(cardHtml).join('')
      : empty('还没有卡片。去「卡片」添加一张 Visa / Mastercard，把余额填进去。');
    document.getElementById('homeRecords').innerHTML = state.txs.length
      ? state.txs.slice(0, 5).map(txHtml).join('')
      : empty('还没有流水。点右下角「＋」记一笔，或直接更新卡片余额。');
  }

  function renderCards() {
    var totalDebt = state.cards.reduce(function (a, c) {
      return a + (c.kind === 'credit' ? toCNY(c.balance, c.currency) : 0);
    }, 0);
    var totalAvail = state.cards.reduce(function (a, c) {
      return a + (c.kind === 'credit'
        ? Math.max(0, toCNY((Number(c.limit) || 0) - (Number(c.balance) || 0), c.currency))
        : 0);
    }, 0);
    document.getElementById('cardSummary').innerHTML =
      '<div class="item"><span>卡片总数</span><b>' + state.cards.length + '</b></div>' +
      '<div class="item"><span>信用卡欠款</span><b>' + cny(totalDebt) + '</b></div>' +
      '<div class="item"><span>可用额度合计</span><b>' + cny(totalAvail) + '</b></div>';
    document.getElementById('allCards').innerHTML = state.cards.length
      ? state.cards.map(cardHtml).join('')
      : empty('点右上角「添加卡片」，先建一张卡。');
  }

  function renderRecords() {
    var cardFilter = document.getElementById('filterCard').value;
    var typeFilter = document.getElementById('filterType').value;
    var list = state.txs.filter(function (t) {
      if (cardFilter && cardFilter !== 'all' && t.cardId !== cardFilter) return false;
      if (typeFilter && typeFilter !== 'all' && t.type !== typeFilter) return false;
      return true;
    }).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });

    document.getElementById('recordCount').textContent = list.length + ' 笔';
    document.getElementById('allRecords').innerHTML = list.length
      ? list.map(txHtml).join('')
      : empty('没有符合条件的流水。');

    var s = monthStats();
    document.getElementById('recordSummary').innerHTML =
      '<div class="item"><span>本月支出</span><b>' + cny(s.expense) + '</b></div>' +
      '<div class="item"><span>本月收入</span><b>' + cny(s.income) + '</b></div>' +
      '<div class="item"><span>本月结余</span><b>' + cny(s.income - s.expense) + '</b></div>';

    var prefix = localDate().slice(0, 7);
    var groups = {};
    state.txs.forEach(function (t) {
      if (t.type !== 'expense' || String(t.date || '').slice(0, 7) !== prefix) return;
      var k = t.category || '其他';
      groups[k] = (groups[k] || 0) + toCNY(t.amount, cardCurrency(t.cardId));
    });
    var entries = Object.keys(groups).map(function (k) { return { k: k, v: groups[k] }; })
      .sort(function (a, b) { return b.v - a.v; }).slice(0, 6);
    var max = entries.length ? entries[0].v : 1;
    var colors = ['#1c4ed8', '#7f56d9', '#079455', '#f79009', '#e21836', '#667085'];
    document.getElementById('categoryChart').innerHTML = entries.length
      ? entries.map(function (e, i) {
          return '<div class="chart-row"><span>' + esc(e.k) + '</span>' +
            '<div class="chart-track"><div class="chart-fill" style="width:' + (max ? Math.max(3, e.v / max * 100) : 0) + '%;background:' + colors[i % colors.length] + '"></div></div>' +
            '<b>' + cny(e.v) + '</b></div>';
        }).join('')
      : empty('本月还没有支出记录。');
  }

  function renderSettings() {
    document.getElementById('rateList').innerHTML = CURRENCIES.concat(
      Object.keys(state.rates).filter(function (k) { return CURRENCIES.indexOf(k) < 0; })
    ).map(function (cur) {
      return '<div class="rate-item"><label>1 ' + esc(cur) + ' = ? CNY</label>' +
        '<input type="number" step="0.0001" min="0" data-rate="' + esc(cur) + '" value="' + esc(state.rates[cur]) + '"></div>';
    }).join('');
    document.getElementById('privacySwitch').checked = state.privacy;
    document.getElementById('themeSwitch').checked = state.theme === 'dark';
    document.getElementById('privacyIcon').textContent = state.privacy ? '◌' : '◉';
    document.documentElement.setAttribute('data-theme', state.theme);
  }

  function fillCardSelect(selectId, selected) {
    var sel = document.getElementById(selectId);
    if (!sel) return;
    sel.innerHTML = state.cards.map(function (c) {
      return '<option value="' + esc(c.id) + '"' + (c.id === selected ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    }).join('');
  }

  function render() {
    var cardSel = document.getElementById('filterCard');
    var prev = cardSel.value;
    var options = '<option value="all">全部卡片</option>' + state.cards.map(function (c) {
      return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>';
    }).join('');
    cardSel.innerHTML = options;
    cardSel.value = state.cards.some(function (c) { return c.id === prev; }) ? prev : 'all';
    renderHome();
    renderCards();
    renderRecords();
    renderSettings();
  }

  function openSheet(html) {
    var root = document.getElementById('modalRoot');
    root.innerHTML = '<div class="modal-backdrop" data-act="backdrop"><div class="modal-sheet">' + html + '</div></div>';
    document.body.style.overflow = 'hidden';
  }

  function closeSheet() {
    document.getElementById('modalRoot').innerHTML = '';
    document.body.style.overflow = '';
  }

  function sheetHead(title, subtitle) {
    return '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">' +
      '<div><h3>' + esc(title) + '</h3><p class="subtitle">' + subtitle + '</p></div>' +
      '<button class="mini-btn" data-act="close">关闭</button></div>';
  }

  function optionsHtml(values, selected, labels) {
    return values.map(function (v) {
      return '<option value="' + esc(v) + '"' + (v === selected ? ' selected' : '') + '>' +
        esc(labels ? labels[v] : v) + '</option>';
    }).join('');
  }

  function openCardSheet(id) {
    var c = id ? state.cards.find(function (x) { return x.id === id; }) : null;
    var d = c || { name: '', network: 'visa', kind: 'debit', last4: '', currency: 'USD', balance: 0, limit: 0 };
    openSheet(
      sheetHead(c ? '编辑卡片' : '添加卡片', '不绑卡、不联网，只录入你自己的卡信息。') +
      '<div class="form-row"><label>卡片名称 / 银行</label><input id="f-name" type="text" maxlength="40" value="' + esc(d.name) + '" placeholder="例如：招行 Visa 卡"></div>' +
      '<div class="form-grid">' +
        '<div class="form-row"><label>卡组织</label><select id="f-network">' + optionsHtml(['visa', 'mastercard', 'unionpay', 'other'], d.network, NETWORK_LABEL) + '</select></div>' +
        '<div class="form-row"><label>卡类型</label><select id="f-kind"><option value="debit"' + (d.kind !== 'credit' ? ' selected' : '') + '>借记卡</option><option value="credit"' + (d.kind === 'credit' ? ' selected' : '') + '>信用卡</option></select></div>' +
      '</div>' +
      '<div class="form-grid">' +
        '<div class="form-row"><label>卡号末四位</label><input id="f-last4" type="text" maxlength="4" inputmode="numeric" value="' + esc(d.last4) + '" placeholder="1234"></div>' +
        '<div class="form-row"><label>币种</label><select id="f-currency">' + optionsHtml(CURRENCIES, d.currency) + '</select></div>' +
      '</div>' +
      '<div class="form-grid">' +
        '<div class="form-row"><label id="f-balance-label">' + (d.kind === 'credit' ? '当前欠款' : '当前余额') + '</label><input id="f-balance" type="number" step="0.01" value="' + esc(Number(d.balance) || 0) + '"></div>' +
        '<div class="form-row" id="f-limit-wrap" style="' + (d.kind === 'credit' ? '' : 'display:none') + '"><label>信用额度</label><input id="f-limit" type="number" step="0.01" value="' + esc(Number(d.limit) || 0) + '"></div>' +
      '</div>' +
      (c ? '<button class="delete-link" data-act="delete-card" data-id="' + esc(c.id) + '">删除这张卡</button>' : '') +
      '<div class="modal-actions"><button class="btn btn-outline" data-act="close">取消</button>' +
      '<button class="btn btn-primary" data-act="save-card" data-id="' + esc(c ? c.id : '') + '">保存卡片</button></div>'
    );
    var kindSel = document.getElementById('f-kind');
    kindSel.addEventListener('change', function () {
      var isCredit = kindSel.value === 'credit';
      document.getElementById('f-limit-wrap').style.display = isCredit ? '' : 'none';
      document.getElementById('f-balance-label').textContent = isCredit ? '当前欠款' : '当前余额';
    });
  }

  function openBalanceSheet(id) {
    var c = id ? state.cards.find(function (x) { return x.id === id; }) : null;
    if (!c && state.cards.length === 1) c = state.cards[0];
    if (!c) {
      if (!state.cards.length) { toast('先添加一张卡片'); openCardSheet(''); return; }
      openSheet(sheetHead('更新余额', '选择要更新的卡片。') +
        state.cards.map(function (x) {
          return '<button class="btn btn-outline btn-block" style="margin-bottom:8px" data-act="balance" data-id="' + esc(x.id) + '">' + esc(x.name) + ' · ' + money(x.balance, x.currency) + '</button>';
        }).join('') +
        '<div class="modal-actions"><button class="btn btn-primary" data-act="close">返回</button></div>');
      return;
    }
    var isCredit = c.kind === 'credit';
    openSheet(
      sheetHead('更新余额 · ' + c.name, (isCredit ? '填当前欠款；可用额度 = 总额度 − 欠款。' : '填卡里现在的余额。') + ' 差额会自动生成一条「余额调整」流水。') +
      '<div class="delta-box">当前' + (isCredit ? '欠款' : '余额') + '：<b>' + money(c.balance, c.currency) + '</b>' +
        (isCredit ? '　可用额度：<b>' + money(Math.max(0, (Number(c.limit) || 0) - (Number(c.balance) || 0)), c.currency) + '</b>' : '') + '</div>' +
      '<div class="form-row" style="margin-top:14px"><label>新的' + (isCredit ? '欠款' : '余额') + '（' + esc(c.currency) + '）</label>' +
        '<input id="f-newbalance" type="number" step="0.01" value="' + esc(Number(c.balance) || 0) + '"></div>' +
      '<div class="form-row"><label>备注（可选）</label><input id="f-balnote" type="text" maxlength="40" placeholder="例如：刚查完 App"></div>' +
      '<div class="delta-box" id="deltaPreview">差额：—</div>' +
      '<div class="modal-actions"><button class="btn btn-outline" data-act="close">取消</button>' +
      '<button class="btn btn-primary" data-act="save-balance" data-id="' + esc(c.id) + '">保存余额</button></div>'
    );
    var input = document.getElementById('f-newbalance');
    var preview = document.getElementById('deltaPreview');
    function updatePreview() {
      var diff = (Number(input.value) || 0) - (Number(c.balance) || 0);
      preview.innerHTML = '差额：<b>' + signNum(diff, c.currency) + '</b>' +
        (isCredit ? '（欠款增加会减少净资产）' : '（会自动记一笔余额调整）');
    }
    input.addEventListener('input', updatePreview);
    updatePreview();
  }

  var txType = 'expense';
  var txCategory = '餐饮';

  function openTxSheet(cardId) {
    if (!state.cards.length) { toast('先添加一张卡片'); openCardSheet(''); return; }
    txType = 'expense';
    txCategory = '餐饮';
    var selected = cardId && state.cards.some(function (c) { return c.id === cardId; }) ? cardId : state.cards[0].id;
    openSheet(
      sheetHead('记一笔', '记账会同步改动对应卡片的余额 / 欠款。') +
      '<div class="filter-row" style="margin-bottom:14px">' +
        '<button class="btn btn-outline" id="seg-expense" data-act="tx-type" data-type="expense" style="flex:1">支出</button>' +
        '<button class="btn btn-outline" id="seg-income" data-act="tx-type" data-type="income" style="flex:1">收入 / 还款</button>' +
      '</div>' +
      '<div class="form-row"><label>卡片</label><select id="f-txcard">' + state.cards.map(function (c) {
        return '<option value="' + esc(c.id) + '"' + (c.id === selected ? ' selected' : '') + '>' + esc(c.name) + ' · ' + esc(c.currency) + '</option>';
      }).join('') + '</select></div>' +
      '<div class="form-grid">' +
        '<div class="form-row"><label>金额</label><input id="f-txamount" type="number" step="0.01" min="0" placeholder="0.00"></div>' +
        '<div class="form-row"><label>日期</label><input id="f-txdate" type="date" value="' + localDate() + '"></div>' +
      '</div>' +
      '<div class="form-row"><label>分类</label><div id="catChips" style="display:flex;flex-wrap:wrap;gap:6px"></div></div>' +
      '<div class="form-row"><label>备注（可选）</label><input id="f-txnote" type="text" maxlength="60" placeholder="花在哪儿了"></div>' +
      '<div class="modal-actions"><button class="btn btn-outline" data-act="close">取消</button>' +
      '<button class="btn btn-primary" data-act="save-tx">保存流水</button></div>'
    );
    renderChips();
    syncSeg();
  }

  function renderChips() {
    var cats = txType === 'expense' ? CATS_EXPENSE : CATS_INCOME;
    if (cats.indexOf(txCategory) < 0) txCategory = cats[0];
    document.getElementById('catChips').innerHTML = cats.map(function (cat) {
      return '<button class="mini-btn" data-act="tx-cat" data-cat="' + esc(cat) + '" style="' +
        (cat === txCategory ? 'color:#fff;background:var(--brand);border-color:var(--brand)' : '') + '">' + esc(cat) + '</button>';
    }).join('');
  }

  function syncSeg() {
    ['expense', 'income'].forEach(function (t) {
      var btn = document.getElementById('seg-' + t);
      if (!btn) return;
      var on = t === txType;
      btn.className = 'btn ' + (on ? 'btn-primary' : 'btn-outline');
    });
    renderChips();
  }

  function openTxDetail(id) {
    var t = state.txs.find(function (x) { return x.id === id; });
    if (!t) return;
    var cur = cardCurrency(t.cardId);
    openSheet(
      sheetHead('流水详情', '记录时间：' + esc(String(t.date || '').replace('T', ' ').slice(0, 16))) +
      '<div class="delta-box">' +
        '<div>卡片：<b>' + esc(cardName(t.cardId)) + '</b></div>' +
        '<div>分类：<b>' + esc(t.category || '其他') + '</b></div>' +
        '<div>金额：<b>' + signNum(t.amount, cur) + '</b></div>' +
        '<div>操作后余额 / 欠款：<b>' + (t.balanceAfter == null ? '—' : signNum(t.balanceAfter, cur)) + '</b></div>' +
        (t.note ? '<div>备注：<b>' + esc(t.note) + '</b></div>' : '') +
      '</div>' +
      '<div class="modal-actions"><button class="btn btn-outline" data-act="close">关闭</button>' +
      '<button class="btn btn-danger" data-act="delete-tx" data-id="' + esc(t.id) + '">删除这条流水</button></div>'
    );
  }

  function switchView(tab) {
    ['home', 'cards', 'records', 'settings'].forEach(function (v) {
      document.getElementById('view-' + v).classList.toggle('hidden', v !== tab);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.nav-item'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === tab);
    });
    window.scrollTo(0, 0);
  }

  function exportData() {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '卡余额账本-' + localDate() + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast('已导出备份文件');
  }

  document.addEventListener('click', function (e) {
    var tab = e.target.closest('[data-tab]');
    if (tab) { switchView(tab.getAttribute('data-tab')); return; }
    var go = e.target.closest('[data-go]');
    if (go) { switchView(go.getAttribute('data-go')); return; }

    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act');
    var id = el.getAttribute('data-id');

    if (act === 'backdrop') {
      if (e.target === el) closeSheet();
      return;
    }
    if (act === 'close') { closeSheet(); return; }

    if (act === 'refresh') {
      render();
      toast('已列出本地保存的 ' + state.cards.length + ' 张卡余额（离线手动数据）');
      return;
    }
    if (act === 'privacy') {
      state.privacy = !state.privacy; save(); render();
      toast(state.privacy ? '金额已隐藏' : '金额已显示');
      return;
    }
    if (act === 'add-card') { openCardSheet(''); return; }
    if (act === 'edit') { openCardSheet(id); return; }
    if (act === 'balance') { openBalanceSheet(id); return; }
    if (act === 'tx') { openTxSheet(id); return; }
    if (act === 'tx-detail') { openTxDetail(id); return; }
    if (act === 'quick-balance') { openBalanceSheet(''); return; }
    if (act === 'add-tx') { openTxSheet(''); return; }
    if (act === 'fab') { openTxSheet(''); return; }

    if (act === 'tx-type') {
      txType = el.getAttribute('data-type');
      syncSeg();
      return;
    }
    if (act === 'tx-cat') {
      txCategory = el.getAttribute('data-cat');
      renderChips();
      return;
    }

    if (act === 'save-card') {
      var name = document.getElementById('f-name').value.trim();
      if (!name) { toast('请填写卡片名称'); return; }
      var network = document.getElementById('f-network').value;
      var kind = document.getElementById('f-kind').value;
      var last4 = document.getElementById('f-last4').value.replace(/\D/g, '').slice(0, 4);
      var currency = document.getElementById('f-currency').value;
      var balance = Number(document.getElementById('f-balance').value) || 0;
      var limit = Number(document.getElementById('f-limit').value) || 0;
      var old = id ? state.cards.find(function (c) { return c.id === id; }) : null;
      if (old) {
        var changed = Number(old.balance) !== balance;
        old.name = name; old.network = network; old.kind = kind; old.last4 = last4;
        old.currency = currency; old.balance = balance; old.limit = limit;
        if (changed) old.updatedAt = localStamp();
      } else {
        state.cards.push({
          id: uid(), name: name, network: network, kind: kind, last4: last4,
          currency: currency, balance: balance, limit: limit, updatedAt: localStamp()
        });
      }
      save(); render(); closeSheet(); toast(old ? '卡片已更新' : '卡片已添加');
      return;
    }

    if (act === 'save-balance') {
      var c = state.cards.find(function (x) { return x.id === id; });
      if (!c) { toast('卡片不存在'); return; }
      var newBal = Number(document.getElementById('f-newbalance').value);
      if (!isFinite(newBal) || newBal < 0) { toast('请输入不小于 0 的金额'); return; }
      var note = document.getElementById('f-balnote').value.trim();
      var diff = newBal - (Number(c.balance) || 0);
      c.balance = newBal;
      c.updatedAt = localStamp();
      if (Math.abs(diff) > 0.00001) {
        state.txs.push({
          id: uid(), date: localStamp(), cardId: c.id, type: 'adjust',
          amount: Math.abs(diff), delta: diff, category: '余额调整', note: note, balanceAfter: newBal
        });
      }
      save(); render(); closeSheet(); toast('余额已更新');
      return;
    }

    if (act === 'save-tx') {
      var cardId = document.getElementById('f-txcard').value;
      var card = state.cards.find(function (x) { return x.id === cardId; });
      if (!card) { toast('请选择卡片'); return; }
      var amount = Number(document.getElementById('f-txamount').value);
      if (!isFinite(amount) || amount <= 0) { toast('请输入大于 0 的金额'); return; }
      var date = document.getElementById('f-txdate').value || localDate();
      var noteTx = document.getElementById('f-txnote').value.trim();
      var before = Number(card.balance) || 0;
      var dir = card.kind === 'credit' ? 1 : -1;
      var after = Math.max(0, before + dir * (txType === 'expense' ? amount : -amount));
      if (Math.abs(after - (before + dir * (txType === 'expense' ? amount : -amount))) > 0.00001) {
        toast('余额已到 0，超出部分未计入');
      }
      card.balance = after;
      card.updatedAt = localStamp();
      state.txs.push({
        id: uid(), date: date, cardId: cardId, type: txType,
        amount: amount, category: txCategory, note: noteTx, balanceAfter: after
      });
      save(); render(); closeSheet(); toast(txType === 'expense' ? '支出已记录' : '收入已记录');
      return;
    }

    if (act === 'delete-card') {
      if (!window.confirm('删除这张卡？相关流水会保留，但显示为「已删除的卡片」。')) return;
      state.cards = state.cards.filter(function (c) { return c.id !== id; });
      save(); render(); closeSheet(); toast('卡片已删除');
      return;
    }

    if (act === 'delete-tx') {
      if (!window.confirm('删除这条流水？注意：卡片余额不会自动回滚，可手动更新余额。')) return;
      state.txs = state.txs.filter(function (t) { return t.id !== id; });
      save(); render(); closeSheet(); toast('流水已删除');
      return;
    }

    if (act === 'export') { exportData(); return; }
    if (act === 'import') { document.getElementById('importFile').click(); return; }
    if (act === 'reset') {
      if (!window.confirm('清空所有卡片、流水和汇率设置？此操作不可撤销，建议先导出备份。')) return;
      state = defaults(); save(); render(); toast('已清空所有数据');
    }
  });

  document.getElementById('refreshBtn').addEventListener('click', function () {
    render();
    toast('已列出本地保存的 ' + state.cards.length + ' 张卡余额（离线手动数据）');
  });
  document.getElementById('quickBalanceBtn').addEventListener('click', function () { openBalanceSheet(''); });
  document.getElementById('addCardBtn').addEventListener('click', function () { openCardSheet(''); });
  document.getElementById('addTxBtn').addEventListener('click', function () { openTxSheet(''); });
  document.getElementById('fab').addEventListener('click', function () { openTxSheet(''); });
  document.getElementById('privacyBtn').addEventListener('click', function () {
    state.privacy = !state.privacy; save(); render();
    toast(state.privacy ? '金额已隐藏' : '金额已显示');
  });

  document.getElementById('filterCard').addEventListener('change', renderRecords);
  document.getElementById('filterType').addEventListener('change', renderRecords);

  document.getElementById('privacySwitch').addEventListener('change', function (e) {
    state.privacy = e.target.checked; save(); render();
  });
  document.getElementById('themeSwitch').addEventListener('change', function (e) {
    state.theme = e.target.checked ? 'dark' : 'light'; save(); render();
  });

  document.getElementById('rateList').addEventListener('change', function (e) {
    var cur = e.target.getAttribute('data-rate');
    if (!cur) return;
    var v = Number(e.target.value);
    if (!isFinite(v) || v < 0) { toast('汇率必须是非负数字'); renderSettings(); return; }
    state.rates[cur] = v; save(); render(); toast('汇率已更新');
  });

  document.getElementById('importFile').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        if (!data || !Array.isArray(data.cards) || !Array.isArray(data.txs)) throw new Error('格式不对');
        state.cards = data.cards;
        state.txs = data.txs;
        if (data.rates && typeof data.rates === 'object') state.rates = Object.assign(defaults().rates, data.rates);
        state.privacy = !!data.privacy;
        state.theme = data.theme === 'dark' ? 'dark' : 'light';
        save(); render(); toast('备份已导入');
      } catch (err) {
        toast('导入失败：不是有效的备份文件');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  });

  /* ==================== 云同步模块 ====================
   * WorkBuddy 域名：WorkBuddy 账号登录 + 云数据库（按账号隔离）
   * github.io 域名：用户自己的 GitHub 私有 Gist（Origin 不匹配云服务）
   * file:// / 其它：本机模式，仅 localStorage
   * ==================================================== */
  var CLOUD_CONFIG = {
    endpoint: 'https://card-balance-ledger.app.workbuddy.host',
    oauthRelayBaseUrl: 'https://www.workbuddy.cn/v2/as/genie-baas/oauth',
    publishableKey: 'wbpk_70ipPpAGUbVENIPbi835D0_HaF2oyYRnbm5BCB1XkAKhmIXnVXEm5Zh'
  };
  var cloud = null;
  var isWbSite = /(^|\.)workbuddy\.host$/i.test(location.hostname);
  var isGistSite = /github\.io$/i.test(location.hostname);

  var syncStateEl = document.getElementById('syncState');
  var wbBar = document.getElementById('wbSyncBar');
  var gistBar = document.getElementById('gistSyncBar');
  var wbLoginBtn = document.getElementById('wbLoginBtn');
  var wbLogoutBtn = document.getElementById('wbLogoutBtn');
  var gistTokenInput = document.getElementById('gistToken');
  var gistConnectBtn = document.getElementById('gistConnectBtn');
  var gistDisconnectBtn = document.getElementById('gistDisconnectBtn');

  function setSync(html) { if (syncStateEl) syncStateEl.innerHTML = html; }

  /* ---------- APK 网页壳 · 跨节点迁移模式 ----------
   * 壳切换数据源时给目标 URL 加 #cardbook-migrate：本页跳过自动拉取，
   * 等壳通过 window.__cardbookMigrate 下达方向指令，避免旧账本被静默覆盖。
   * 普通浏览器打开（无该 hash）时下面全部逻辑都不激活。
   */
  var isMigrateMode = /#cardbook-migrate/.test(location.hash);
  var pendingMigratePush = false;
  var pendingForcePull = false;

  try {
    if (isWbSite && window.WorkBuddyCloud && WorkBuddyCloud.createWorkBuddyCloud) {
      cloud = WorkBuddyCloud.createWorkBuddyCloud(CLOUD_CONFIG);
    }
  } catch (e) { cloud = null; }

  /* ---------- 云端 <-> 本机状态合并 ---------- */
  // 真正落盘时才覆盖本机；所有拉取路径都必须先过 syncDecision
  function applyRemote(payload) {
    var incoming = normalize(payload);
    var changed = JSON.stringify(incoming) !== JSON.stringify(state);
    state = incoming;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    render();
    return changed;
  }

  function hasData(s) {
    return !!(s && ((s.cards && s.cards.length) || (s.txs && s.txs.length)));
  }
  function dataBrief(s) {
    return (s && s.cards ? s.cards.length : 0) + ' 张卡 / ' + (s && s.txs ? s.txs.length : 0) + ' 笔记录';
  }
  function sameData(a, b) {
    return JSON.stringify(normalize(a)) === JSON.stringify(normalize(b));
  }

  // 两边都有账本且不一致时，绝不擅自覆盖，务必让用户选方向
  function askSyncConflict(remote, label) {
    return new Promise(function (resolve) {
      var html = sheetHead('本机与云端数据不一致',
        '两边都有账本，但内容不同。请选择以哪一边为准；<b>被覆盖的一边不会自动恢复</b>，建议先在原站点导出 JSON 备份。') +
        '<div class="sync-compare">' +
          '<div class="sync-side"><b>本机</b><span>' + esc(dataBrief(state)) + '</span></div>' +
          '<span class="sync-vs">VS</span>' +
          '<div class="sync-side"><b>' + esc(label) + '</b><span>' + esc(dataBrief(remote)) + '</span></div>' +
        '</div>' +
        '<p class="muted small">GitHub 版与 WorkBuddy 版是两套独立的云，数据不会自动跨节点搬运。需要搬运：在原站点「导出 JSON」，到本站「设置 → 数据备份 → 导入 JSON」。</p>' +
        '<div class="modal-actions" style="flex-wrap:wrap">' +
          '<button class="btn btn-outline" id="syncSkipBtn" style="flex:1 1 100%">暂不处理，两边都不改</button>' +
          '<button class="btn btn-outline" id="syncUseLocalBtn">本机覆盖云端（上传）</button>' +
          '<button class="btn btn-primary" id="syncUseRemoteBtn">云端覆盖本机（下载）</button>' +
        '</div>';
      openSheet(html);
      var root = document.getElementById('modalRoot');
      var done = false;
      function finish(choice) {
        if (done) return;
        done = true;
        root.removeEventListener('click', onClick);
        closeSheet();
        resolve(choice);
      }
      function onClick(e) {
        if (e.target.closest('#syncUseLocalBtn')) finish('local');
        else if (e.target.closest('#syncUseRemoteBtn')) finish('remote');
        else if (e.target.closest('#syncSkipBtn')) finish('skip');
        else if (e.target.closest('[data-act="close"]')) finish('skip');
        else if (e.target.classList && e.target.classList.contains('modal-backdrop')) finish('skip');
      }
      root.addEventListener('click', onClick);
    });
  }

  // 迁移模式专用：壳已替用户选好方向，这里按指令执行，不再弹第二次窗
  function migrateApplyLocalAndPush(jsonStr, pushFn, label) {
    var parsed;
    try { parsed = JSON.parse(jsonStr); } catch (e) { return false; }
    // 用当前页面的 normalize 规则收纳迁移过来的账本，杜绝脏字段
    state = normalize(parsed);
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    render();
    setSync('<b>迁移完成：</b>已用另一节点的本机账本覆盖本机，正在同步到' + esc(label) + '…');
    if (pushFn) pushFn();
    return true;
  }

  function migrateForcePull(pullFn, label) {
    setSync('<b>迁移中：</b>正在从' + esc(label) + '下载账本覆盖本机…');
    if (pullFn) pullFn(true); // force：跳过 syncDecision，云端为准
  }

  // 读到云端数据后的统一决策：一致则跳过；一边为空则自动补全（不会丢数据）；
  // 两边都有且不同 -> 弹窗询问，绝不静默覆盖。
  function syncDecision(remotePayload, pushFn, label) {
    var remote = normalize(remotePayload);
    if (sameData(remote, state)) {
      setSync('<b>已同步：</b>本机与' + esc(label) + '内容一致，无需处理。');
      return Promise.resolve('same');
    }
    if (!hasData(state)) {
      applyRemote(remote);
      setSync('<b>已同步：</b>本机原本没有账本，已从' + esc(label) + '读取 ' + esc(dataBrief(state)) + '。');
      return Promise.resolve('remote');
    }
    if (!hasData(remote)) {
      setSync('<b>正在同步：</b>' + esc(label) + '还没有账本，正在上传本机 ' + esc(dataBrief(state)) + '…');
      pushFn();
      return Promise.resolve('local');
    }
    setSync('<b style="color:var(--red)">需要你决定：</b>本机与' + esc(label) + '数据不一致，请在弹窗选择同步方向。');
    return askSyncConflict(remote, label).then(function (choice) {
      if (choice === 'local') {
        pushFn();
      } else if (choice === 'remote') {
        applyRemote(remote);
        setSync('<b>已同步：</b>已用' + esc(label) + '的数据覆盖本机（' + esc(dataBrief(state)) + '）。');
      } else {
        setSync('<b>已跳过：</b>两边数据都没有改动，可导出备份后再处理。');
      }
      return choice;
    });
  }

  /* ---------- WorkBuddy 账号登录 + 云数据库 ---------- */
  var wbSession = null;
  var wbTimer = null;
  var wbPushing = false;

  function wbPush() {
    if (!cloud || !wbSession || wbPushing) return;
    wbPushing = true;
    setSync('<b>正在同步：</b>保存到云端…');
    try {
      var res = cloud.database.rpc('save_cardbook', { p_payload: state });
      Promise.resolve(res).then(function (r) {
        if (r && r.error) throw new Error(r.error.message || '同步失败');
        setSync('<b>已同步：</b>数据已存到你的 WorkBuddy 账号，换设备登录自动读取。');
      }).catch(function (err) {
        setSync('<b style="color:var(--red)">同步失败：</b>' + (err && err.message ? err.message : '网络错误') + '，数据仍在本机。');
      }).then(function () { wbPushing = false; });
    } catch (e) {
      wbPushing = false;
      setSync('<b style="color:var(--red)">同步失败：</b>网络错误，数据仍在本机。');
    }
  }

  function wbPull(force) {
    if (!cloud || !wbSession) return;
    setSync('<b>正在同步：</b>读取云端数据…');
    try {
      var res = cloud.database.from('cardbook_data').select('payload').maybeSingle();
      Promise.resolve(res).then(function (r) {
        if (r && r.error) throw new Error(r.error.message || '读取失败');
        if (r && r.data && r.data.payload && Object.keys(r.data.payload).length) {
          if (force === true) {
            applyRemote(r.data.payload);
            setSync('<b>迁移完成：</b>已用 WorkBuddy 云端账本覆盖本机。');
          } else {
            syncDecision(r.data.payload, wbPush, 'WorkBuddy 云端');
          }
        } else if (force === true) {
          // 迁移指定云端覆盖，但云端为空：保留本机并推上去，绝不把本机清空
          setSync('<b>迁移结果：</b>云端暂无账本，已保留本机数据并上传。');
          wbPush();
        } else if (hasData(state)) {
          // 云端还没有数据：把本机现有数据推上去（本机有数据才推，避免空账本覆盖）
          setSync('<b>正在同步：</b>云端还没有账本，正在上传本机 ' + esc(dataBrief(state)) + '…');
          wbPush();
        } else {
          setSync('本机与云端都还没有账本，添加卡片或记一笔后会自动保存。');
        }
      }).catch(function (err) {
        setSync('<b style="color:var(--red)">读取失败：</b>' + (err && err.message ? err.message : '网络错误') + '，先使用本机数据。');
      });
    } catch (e) {
      setSync('<b style="color:var(--red)">读取失败：</b>网络错误，先使用本机数据。');
    }
  }

  function wbApplySession(session) {
    wbSession = session || null;
    if (wbSession) {
      if (wbLoginBtn) wbLoginBtn.classList.add('hidden');
      if (wbLogoutBtn) wbLogoutBtn.classList.remove('hidden');
      if (!isMigrateMode) wbPull();
      tryFlushMigrate();
    } else {
      if (wbLoginBtn) wbLoginBtn.classList.remove('hidden');
      if (wbLogoutBtn) wbLogoutBtn.classList.add('hidden');
      if (!isMigrateMode) setSync('未登录：数据只存这台设备。登录后可跨设备同步。');
    }
  }

  async function wbRestoreAuth() {
    if (!cloud) { setSync('云服务暂不可用，当前为本机模式。'); return; }
    var url = new URL(location.href);
    if (isMigrateMode) {
      // 迁移模式：等壳的指令，不在加载时自行拉取覆盖
      setSync('<b>切换中：</b>等待数据源切换的同步指令…');
      var r0 = await cloud.auth.getSession();
      wbApplySession(!r0.error ? r0.data : null);
      return;
    }
    if (!url.searchParams.has('code') && !url.searchParams.has('error')) {
      var r = await cloud.auth.getSession();
      wbApplySession(!r.error ? r.data : null);
      return;
    }

    var provider = url.searchParams.get('provider');
    if (provider !== 'workbuddy') {
      setSync('<b style="color:var(--red)">登录回调无效：</b>请重新登录。');
      return;
    }
    var handler = cloud.auth.handleWorkBuddyCallback;
    if (typeof handler !== 'function') {
      setSync('<b style="color:var(--red)">登录组件版本不匹配：</b>请刷新重试。');
      return;
    }
    var res = await handler.call(cloud.auth);
    if (res.error) {
      setSync('<b style="color:var(--red)">登录失败：</b>' + res.error.message + '，请重试。');
      return;
    }
    if (res.data) {
      ['code', 'state', 'provider'].forEach(function (k) { url.searchParams.delete(k); });
      history.replaceState(null, '', url.pathname + url.search + url.hash);
      wbApplySession(res.data);
      toast('登录成功，正在同步云端数据');
    }
  }

  if (wbLoginBtn) wbLoginBtn.addEventListener('click', async function () {
    if (!cloud) { toast('云服务暂不可用'); return; }
    wbLoginBtn.disabled = true;
    var back = new URL(location.href);
    back.pathname = '/';
    ['code', 'state', 'provider'].forEach(function (k) { back.searchParams.delete(k); });
    try {
      var r = await cloud.auth.signInWithOAuth({ provider: 'workbuddy', redirectTo: back.toString() });
      if (r.error) {
        setSync('<b style="color:var(--red)">登录失败：</b>' + r.error.message + '，请重试。');
      } else if (r.data && r.data.url) {
        location.assign(r.data.url);
        return;
      }
    } catch (e) {
      setSync('<b style="color:var(--red)">登录失败：</b>网络错误，请重试。');
    } finally { wbLoginBtn.disabled = false; }
  });

  if (wbLogoutBtn) wbLogoutBtn.addEventListener('click', async function () {
    if (cloud) {
      try { await cloud.auth.signOut(); } catch (e) {}
    }
    wbApplySession(null);
    toast('已退出登录，数据仍保留在本机');
  });

  /* ---------- GitHub 私有 Gist 备份 ---------- */
  var GIST_TOKEN_KEY = 'cardbook.gh_token';
  var GIST_ID_KEY = 'cardbook.gh_gist_id';
  var GIST_FILE = 'cardbook.json';
  var GIST_DESC = '卡余额账本 · 多币种余额与记账云备份';
  var gistToken = '', gistId = '', gistReady = false, gistPushing = false;

  function gistHeaders() {
    return {
      'Authorization': 'Bearer ' + gistToken,
      'Accept': 'application/vnd.github+json',
      'Content-Type': 'application/json'
    };
  }
  function gistBody() {
    var files = {};
    files[GIST_FILE] = { content: JSON.stringify(state) };
    return JSON.stringify({ description: GIST_DESC, public: false, files: files });
  }
  async function gistRequest(url, opts) {
    var r = await fetch(url, Object.assign({ headers: gistHeaders() }, opts || {}));
    if (!r.ok) {
      var msg = r.status === 401 ? 'Token 无效或已过期'
        : (r.status === 403 ? 'Token 权限不足或请求超限'
        : ('请求失败（' + r.status + '）'));
      throw new Error(msg);
    }
    return r;
  }
  // 跨设备同步：换设备填同一个 Token 时，先找到账号下已有的账本 Gist 并复用其 ID，
  // 而不是新建一个空 Gist 把新设备的数据顶上去。Gist 列表按描述匹配（本应用固定描述）。
  async function gistFindExisting() {
    var res = await gistRequest('https://api.github.com/gists?per_page=100');
    var list = await res.json();
    if (!Array.isArray(list)) return '';
    var hit = list.find(function (g) { return g && g.description === GIST_DESC && g.files && g.files[GIST_FILE]; });
    return hit ? hit.id : '';
  }
  async function gistPush() {
    if (!gistReady || gistPushing) return;
    gistPushing = true;
    setSync('<b>正在备份：</b>写入 GitHub Gist…');
    try {
      var url = gistId ? 'https://api.github.com/gists/' + gistId : 'https://api.github.com/gists';
      var res = await gistRequest(url, { method: gistId ? 'PATCH' : 'POST', body: gistBody() });
      var data = await res.json();
      gistId = data.id;
      try { localStorage.setItem(GIST_ID_KEY, gistId); } catch (e) {}
      gistReady = true;
      setSync('<b>已备份：</b>已存到你的私有 Gist，换设备填同一个 Token 自动读取。');
    } catch (e) {
      setSync('<b style="color:var(--red)">备份失败：</b>' + e.message + '，数据仍在本机。');
    } finally { gistPushing = false; }
  }
  async function gistPull(force) {
    if (!gistReady || !gistId) return;
    setSync('<b>正在同步：</b>读取 Gist 数据…');
    try {
      var res = await gistRequest('https://api.github.com/gists/' + gistId);
      var data = await res.json();
      var f = data.files && data.files[GIST_FILE];
      if (f && f.content) {
        var obj = JSON.parse(f.content);
        if (obj && Array.isArray(obj.cards) && Array.isArray(obj.txs)) {
          if (force === true) {
            applyRemote(obj);
            setSync('<b>迁移完成：</b>已用 GitHub Gist 云端账本覆盖本机。');
            return;
          }
          syncDecision(obj, gistPush, 'GitHub Gist');
          return;
        }
      }
      if (force === true) {
        setSync('<b>迁移结果：</b>Gist 里暂无账本，已保留本机数据并上传。');
        gistPush();
        return;
      }
      setSync('<b>已连接：</b>Gist 里还没有账本数据，本机改动会自动备份。');
    } catch (e) {
      setSync('<b style="color:var(--red)">读取失败：</b>' + e.message + '，先使用本机数据。');
    }
  }

  if (gistConnectBtn) gistConnectBtn.addEventListener('click', async function () {
    var t = (gistTokenInput.value || '').trim();
    if (!t) { setSync('<b style="color:var(--red)">请先填写 Token。</b>'); return; }
    gistConnectBtn.disabled = true;
    gistToken = t; gistId = '';
    try { localStorage.setItem(GIST_TOKEN_KEY, gistToken); } catch (e) {}
    try {
      // 跨设备：先看这个 Token 名下有没有已有的账本 Gist
      var existingId = await gistFindExisting();
      if (existingId) {
        gistId = existingId;
        try { localStorage.setItem(GIST_ID_KEY, gistId); } catch (e) {}
        gistReady = true;
        // Token 明文常显：保留输入框内容，方便复制到其他设备
        if (gistTokenInput) gistTokenInput.value = gistToken;
        if (gistDisconnectBtn) gistDisconnectBtn.classList.remove('hidden');
        if (gistConnectBtn)       gistConnectBtn.textContent = '重新备份';
        setSync('<b>已连接：</b>找到你已有的账本 Gist，正在读取云端数据…');
        if (!isMigrateMode) gistPull();
        tryFlushMigrate();
      } else {
        // 首次启用：新建私有 Gist 并备份当前账本
        var res = await gistRequest('https://api.github.com/gists', { method: 'POST', body: gistBody() });
        var data = await res.json();
        gistId = data.id;
        try { localStorage.setItem(GIST_ID_KEY, gistId); } catch (e) {}
        gistReady = true;
        if (gistTokenInput) gistTokenInput.value = gistToken;
        if (gistDisconnectBtn) gistDisconnectBtn.classList.remove('hidden');
        if (gistConnectBtn)       gistConnectBtn.textContent = '重新备份';
        setSync('<b>已启用：</b>已创建私有 Gist 并备份当前账本。');
        tryFlushMigrate();
      }
    } catch (e) {
      setSync('<b style="color:var(--red)">启用失败：</b>' + e.message + '。');
    } finally { gistConnectBtn.disabled = false; }
  });

  if (gistDisconnectBtn) gistDisconnectBtn.addEventListener('click', function () {
    gistReady = false; gistToken = ''; gistId = '';
    try { localStorage.removeItem(GIST_TOKEN_KEY); localStorage.removeItem(GIST_ID_KEY); } catch (e) {}
    if (gistTokenInput) gistTokenInput.value = '';
    if (gistConnectBtn) gistConnectBtn.textContent = '启用云备份';
    gistDisconnectBtn.classList.add('hidden');
    setSync('已断开，数据只存这台设备。');
  });

  function gistInit() {
    try {
      gistToken = localStorage.getItem(GIST_TOKEN_KEY) || '';
      gistId = localStorage.getItem(GIST_ID_KEY) || '';
    } catch (e) { gistToken = ''; gistId = ''; }
    // 明文回填：关掉网页再打开，输入框仍显示已保存的 Token
    if (gistTokenInput && gistToken) gistTokenInput.value = gistToken;
    if (gistToken && gistId) {
      gistReady = true;
      if (gistDisconnectBtn) gistDisconnectBtn.classList.remove('hidden');
      if (gistConnectBtn) gistConnectBtn.textContent = '重新备份';
      if (!isMigrateMode) gistPull();
      tryFlushMigrate();
    } else if (!isMigrateMode) {
      setSync('未启用：数据只存这台设备。填 Token 可备份到自己的私有 Gist。');
    }
  }

  /* ---------- APK 网页壳 · 迁移桥接（只在 #cardbook-migrate 下生效） ---------- */
  var pendingMigrateCmd = null; // { direction:'upload'|'download', payload:'...' }

  function cloudReadyInfo() {
    if (isWbSite) return { ok: !!wbSession, hint: '请先使用 WorkBuddy 登录，再完成切换同步。' };
    if (isGistSite) return { ok: !!(gistReady && gistId), hint: '请先启用 Gist 云备份，再完成切换同步。' };
    return { ok: false, hint: '当前为单机版，无需跨节点同步。' };
  }

  function clearMigrateHash() {
    try {
      var u = new URL(location.href);
      u.hash = '';
      history.replaceState(null, '', u.pathname + u.search);
    } catch (e) {}
  }

  function tryFlushMigrate() {
    if (!isMigrateMode || !pendingMigrateCmd) return;
    var info = cloudReadyInfo();
    if (!info.ok) {
      setSync('<b>等待登录：</b>' + esc(info.hint));
      return;
    }
    var cmd = pendingMigrateCmd;
    pendingMigrateCmd = null;
    clearMigrateHash();
    if (cmd.direction === 'upload') {
      migrateApplyLocalAndPush(cmd.payload, isWbSite ? wbPush : gistPush,
        isWbSite ? 'WorkBuddy 云端' : 'GitHub Gist');
    } else if (cmd.direction === 'download') {
      migrateForcePull(isWbSite ? wbPull : gistPull,
        isWbSite ? 'WorkBuddy 云端' : 'GitHub Gist');
    }
  }

  window.__cardbookMigrate = {
    // 壳切换前调用：导出当前节点本机账本 JSON 字符串
    exportLocal: function () { return JSON.stringify(state); },
    // 壳在目标页加载后调用：下达迁移指令；云未就绪时排队，等登录/启用后再执行
    command: function (direction, payload) {
      if (!isMigrateMode) return false;
      pendingMigrateCmd = { direction: direction, payload: payload || '' };
      tryFlushMigrate();
      return true;
    },
    // 供壳/真机验证观察状态
    status: function () {
      return JSON.stringify({
        migrate: isMigrateMode, pending: !!pendingMigrateCmd,
        cloudReady: cloudReadyInfo().ok, cards: state.cards.length, txs: state.txs.length
      });
    }
  };

  /* ---------- 域名分流 + 保存调度 ---------- */
  // 按节点显示对应同步控件；本地模式两栏都藏，避免 GitHub 版误显示 WorkBuddy 登录按钮（或反之）
  function applySyncBarVisibility() {
    if (wbBar) {
      if (isWbSite) wbBar.classList.remove('hidden');
      else wbBar.classList.add('hidden');
    }
    if (gistBar) {
      if (isGistSite) gistBar.classList.remove('hidden');
      else gistBar.classList.add('hidden');
    }
  }
  applySyncBarVisibility();

  if (isWbSite) {
    wbRestoreAuth();
  } else if (isGistSite) {
    gistInit();
  } else {
    setSync('本机模式：数据只存这台设备的浏览器里。云同步在已发布的网络版可用。');
  }

  scheduleSync = function () {
    clearTimeout(wbTimer);
    wbTimer = setTimeout(function () {
      if (isWbSite && wbSession) wbPush();
      else if (isGistSite && gistReady) gistPush();
    }, 600);
  };

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* 离线不是必需 */ });
    });
  }

  render();
})();
