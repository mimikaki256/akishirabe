// 学童 空きさがし（依存ライブラリなし）。データ: data/gakudo.json（munis=市区町村、rows=クラブ）
// 探し方は「特養 入りやすさマップ」と同じ順番：地域を選ぶ → しぼり込む → カードの一言で判断 → 確認する
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var PAGE = 40, D = null, S = { key: '', area: '', q: '', sort: 'ease', okOnly: false, knownOnly: false, limit: PAGE };
  var ORD = { many: 0, few: 1, none: 2 };
  var LABEL = { many: '空きがある', few: '空きは少しだけ', none: 'いま空きなし', unk: 'わからない' };
  var AREA_CODE = { saitama: '048' };  // 元の資料に市外局番が書かれていない市区町村（局番−番号だけのとき補う）
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Number(n).toLocaleString('ja-JP'); }
  function d8(s) { return s ? s.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, '$1年$2月$3日').replace(/^(\d{4})-0?(\d+)$/, '$1年$2月') : ''; }
  // Webサイトがわかるクラブはそのページへ、わからないときは行き先がわかる名前のボタンに
  function web(r, m) {
    var t = r.u ? 'Webサイト' : m.muni.slice(-1) + 'のページ';
    return '<a class="fc-web" href="' + esc(safeUrl(r.u || m.page)) + '" target="_blank" rel="noopener' + (r.u ? ' nofollow' : '') + '" aria-label="' + esc(r.u ? r.name + 'のWebサイト' : m.muni + 'のページ') + '">' + t + '</a>';
  }
  function safeUrl(u) { return /^https?:\/\//.test(u || '') ? u : '#'; }
  function lv(r) { return r.lvl || 'unk'; }
  function isOpen(r) { return r.lvl === 'many' || r.lvl === 'few'; }
  function wx(k) { return '<svg class="wx" aria-hidden="true"><use href="#wx-' + k + '"/></svg>'; }
  function cur() { return D.munis.find(function (x) { return x.key === S.key; }) || D.munis[0]; }

  function telOf(r) {
    var m = /(\d{2,4}-)?\d{2,4}-\d{4}$/.exec(r.tel || ''); if (!m) return null;
    var t = m[0]; if (/^\d{3}-\d{4}$/.test(t) && AREA_CODE[r.key]) t = AREA_CODE[r.key] + '-' + t;
    var n = t.replace(/\D/g, ''); return n.length >= 10 ? { show: t, dial: n } : null;
  }
  // 表の記号の意味を、凡例（例「○5人以上 △1〜4人 ×0人（民間も含む）」）から取り出す
  function meaning(sym, legend) {
    var same = function (c) { return c === '〇' ? '○' : c; }, s = same(sym || ''); if (s.length !== 1) return '';
    var hit = legend.replace(/（[^（）]*）/g, '').split(/\s+/).find(function (p) { return same(p.charAt(0)) === s && p.length > 1; });
    return hit ? hit.slice(1) : '';
  }
  // クラブごとの結果を、ふだんの言葉で1〜2行にする
  function verdict(r, m) {
    var k = lv(r), mean = r.vac == null ? meaning(r.sym, m.legend) : '';
    var symNote = r.sym && r.vac == null ? '市区町村の表では「' + r.sym + '」' + (mean ? '（' + mean + '）' : '') + '。' : '';
    if (k === 'unk') return r.sym ? { head: '学年などの条件で変わります', sub: symNote + '入れるかどうかは、市区町村の窓口でたずねてください' } : { head: '空きの記入がありません', sub: '市区町村かクラブにたずねてください' };
    if (k === 'none') return { head: r.wait ? r.wait + '人が順番を待っています' : 'いま空きはありません', sub: symNote + '申し込んで順番を待てるか、市区町村にたずねてみましょう' };
    if (r.sym === '4年○・5年○・6年○') return { head: '4〜6年生は途中から入れます', sub: '1〜3年生の空きは公表されていません。申し込みの締め切りを確認しましょう' };  // 郡山市
    var guess = r.vac == null && !r.sym;  // 定員・在籍・待機の人数から出した目安（船橋市）
    if (k === 'few') return { head: r.vac != null ? '空きは、あと ' + r.vac + '人分です' : guess ? '空きは少しだけの見込みです' : '空きは少しだけあります', sub: symNote + 'うまる前に、早めに確認しましょう' };
    return { head: r.vac != null ? '空きが ' + r.vac + '人分' + (/以上/.test(r.sym || '') ? '以上' : '') + 'あります' : guess ? '定員によゆうがありそうです' : '空きがあります', sub: symNote + '申し込みの締め切りを確認しましょう' };
  }

  function areaLabel(as) {
    var every = function (re) { return as.every(function (a) { return re.test(a); }); };
    return every(/区$/) && !every(/地区$/) ? '区' : every(/(学校|学園)$/) ? '小学校' : every(/(学童|保育室|クラブ)/) ? '種類' : '地域';
  }
  function writeHash() { var p = new URLSearchParams(); p.set('m', S.key); if (S.area) p.set('a', S.area); history.replaceState(null, '', '#' + p.toString()); }

  // 市区町村を選び直したときに、しぼり込みの選択肢を作り直す
  function setMuni(key, area, keepHash) {
    S.key = key; S.q = ''; S.limit = PAGE; $('q').value = '';
    var all = D.rows.filter(function (r) { return r.key === key; }), as = [];
    all.forEach(function (r) { if (r.area && as.indexOf(r.area) < 0) as.push(r.area); });
    S.area = area && as.indexOf(area) >= 0 ? area : '';
    $('areaF').hidden = as.length < 2;
    $('areaL').textContent = areaLabel(as);
    $('area').innerHTML = '<option value="">すべて</option>' + as.map(function (a) { return '<option' + (a === S.area ? ' selected' : '') + '>' + esc(a) + '</option>'; }).join('');
    var has = function (k) { return all.some(function (r) { return r[k] != null; }); };
    var opts = [['ease', '入りやすそうな順（おすすめ）']];
    if (has('vac')) opts.push(['vac', '空きが多い順']);
    if (has('wait')) opts.push(['wait', '待っている子が少ない順']);
    if (has('cap')) opts.push(['cap', '大きいクラブから']);
    opts.push(['orig', '市区町村の表の順']);
    if (!opts.some(function (o) { return o[0] === S.sort; })) S.sort = 'ease';
    $('sort').innerHTML = opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === S.sort ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('');
    var mixed = all.some(function (r) { return !r.lvl; }); $('tKnown').hidden = !mixed; if (!mixed) S.knownOnly = false;
    render(); if (!keepHash) writeHash();
  }

  function render() {
    var m = cur(), all = D.rows.filter(function (r) { return r.key === m.key; });
    $('muni').value = m.key;
    document.querySelectorAll('[data-k]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-k') === m.key); });
    $('about').innerHTML = '<b>' + esc(m.muni) + 'の公表の中身</b>：' + esc(m.legend) + '　<a href="' + esc(safeUrl(m.page)) + '" target="_blank" rel="noopener">市区町村の公表ページ</a>';
    $('asof').textContent = m.muni + '：' + d8(m.asof) + ' 時点の公表';
    $('mName').textContent = m.muni; $('sN').textContent = fmt(all.length);
    [['many', 'sMany'], ['few', 'sFew'], ['none', 'sNone']].forEach(function (p) { $(p[1]).textContent = fmt(all.filter(function (r) { return r.lvl === p[0]; }).length); });
    $('tOk').setAttribute('aria-pressed', S.okOnly); $('tKnown').setAttribute('aria-pressed', S.knownOnly);

    var q = S.q.trim();
    var list = all.filter(function (r) { return (!S.area || r.area === S.area) && (!S.okOnly || isOpen(r)) && (!S.knownOnly || r.lvl) && (!q || (r.name + ' ' + r.area + ' ' + r.addr).indexOf(q) >= 0); });
    var o = function (r) { return r.lvl ? ORD[r.lvl] : 3; }, v = function (r) { return r.vac == null ? -1 : r.vac; }, w = function (r) { return r.wait == null ? 1e9 : r.wait; };
    var cmp = {
      ease: function (a, b) { return o(a) - o(b) || v(b) - v(a) || w(a) - w(b) || a._i - b._i; },
      vac: function (a, b) { return v(b) - v(a) || a._i - b._i; },
      wait: function (a, b) { return w(a) - w(b) || o(a) - o(b) || a._i - b._i; },
      cap: function (a, b) { return (b.cap || 0) - (a.cap || 0) || a._i - b._i; },
      orig: function (a, b) { return a._i - b._i; }
    }[S.sort];
    list.sort(cmp);
    $('hit').textContent = fmt(list.length);
    $('list').innerHTML = list.length ? list.slice(0, S.limit).map(function (r) {
      var k = lv(r), d = verdict(r, m), t = telOf(r), n = [];
      var num = function (label, x, u) { if (x != null) n.push('<span>' + label + ' <b>' + x + '</b>' + u + '</span>'); };
      num('定員', r.cap, '人'); num('空き', r.vac, '人' + (/以上/.test(r.sym || '') ? '以上' : '')); num('通っている子', r.enr, '人'); num('待っている子', r.wait, '人');
      var addr = (r.addr || '').replace(m.muni, ''), place = [m.muni, addr.indexOf(r.area) >= 0 ? '' : r.area, addr];
      var mq = encodeURIComponent(r.name + ' ' + (r.addr || m.muni));
      return '<article class="fc ' + k + '"><div class="fc-top"><span class="fc-wx">' + wx(k) + LABEL[k] + '</span><span class="asof">' + esc(m.asof.replace(/-/g, '/')) + ' 時点</span></div>' +
        '<div class="fc-head"><h3 class="fc-name">' + esc(r.name) + '</h3>' + web(r, m) + '</div>' +
        '<div class="fc-verdict">' + esc(d.head) + '</div><div class="fc-sub">' + esc(d.sub) + '</div>' +
        (n.length ? '<div class="fc-nums">' + n.join('') + '</div>' : '') +
        '<div class="fc-meta">' + place.filter(Boolean).map(esc).join(' ・ ') + '</div>' +
        '<div class="fc-actions">' + (t ? '<a class="btn call" href="tel:' + t.dial + '">電話する ' + esc(t.show) + '</a>' : '') +
        '<a class="btn ghost" href="https://www.google.com/maps/search/?api=1&amp;query=' + mq + '" target="_blank" rel="noopener">地図で見る</a>' + '</div></article>';
    }).join('') : '<div class="empty">条件に合うクラブがありません。しぼり込みを1つ外してみてください。</div>';
    var rest = list.length - S.limit;
    $('more').hidden = rest <= 0; $('more').textContent = 'さらに表示（残り ' + fmt(Math.max(rest, 0)) + ' クラブ）';
  }

  function renderStatic() {
    var ps = []; D.munis.forEach(function (x) { if (ps.indexOf(x.pref) < 0) ps.push(x.pref); });
    $('muni').innerHTML = ps.map(function (p) {
      return '<optgroup label="' + esc(p) + '">' + D.munis.filter(function (x) { return x.pref === p; }).map(function (x) { return '<option value="' + esc(x.key) + '">' + esc(x.muni) + '（' + x.n + 'クラブ）</option>'; }).join('') + '</optgroup>';
    }).join('');
    $('munis').innerHTML = D.munis.map(function (x) { return '<button type="button" class="chip-btn" data-k="' + esc(x.key) + '">' + esc(x.muni) + '（' + x.n + '）</button>'; }).join('');
    $('cov').innerHTML = D.munis.map(function (x) {
      var known = x.many + x.few + x.none, pct = known ? Math.round((x.many + x.few) / known * 100) : 0;
      var ok = known >= x.n / 2;  // 空き状況がわからないクラブが多い市（郡山市など）は割合を出さない
      return '<button type="button" class="cov" data-k="' + esc(x.key) + '"><div class="top"><span>' + esc(x.muni) + '</span><span>' + x.n + '</span></div><div class="bar"><i style="width:' + (ok ? pct : 0) + '%"></i></div><div class="lab">' + esc(x.pref) + ' ・ ' + (ok ? '空きあり ' + pct + '%' : '一部だけ公表') + '</div></button>';
    }).join('');
    $('nMuni').textContent = D.munis.length; $('nClub').textContent = fmt(D.rows.length);
    $('srcN').textContent = '（市区町村の資料 ' + D.munis.length + '件）';
    $('srcs').innerHTML = D.munis.map(function (x) { return '<div>' + esc(x.muni) + '（' + esc(x.pref) + '）：' + esc(d8(x.asof)) + ' 時点・' + esc(x.legend) + ' ・ <a href="' + esc(safeUrl(x.page)) + '" target="_blank" rel="noopener">公表ページ</a></div>'; }).join('');
  }
  function fromHash() { var h = new URLSearchParams(location.hash.slice(1)), k = h.get('m'); return { m: D.munis.some(function (x) { return x.key === k; }) ? k : '', a: h.get('a') || '' }; }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-k]'); if (!b || !D) return;
    setMuni(b.getAttribute('data-k'));
    if (b.classList.contains('cov')) window.scrollTo({ top: $('muni').getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
  });
  $('muni').addEventListener('change', function (e) { setMuni(e.target.value); });
  $('area').addEventListener('change', function (e) { S.area = e.target.value; S.limit = PAGE; render(); writeHash(); });
  $('q').addEventListener('input', function (e) { S.q = e.target.value; S.limit = PAGE; render(); });
  $('sort').addEventListener('change', function (e) { S.sort = e.target.value; render(); });
  $('tOk').addEventListener('click', function () { S.okOnly = !S.okOnly; S.limit = PAGE; render(); });
  $('tKnown').addEventListener('click', function () { S.knownOnly = !S.knownOnly; S.limit = PAGE; render(); });
  $('more').addEventListener('click', function () { S.limit += PAGE; render(); });
  window.addEventListener('hashchange', function () {  // アドレスの市区町村だけを書き換えたとき・戻るボタン
    if (!D) return; var h = fromHash(); if (h.m && (h.m !== S.key || h.a !== S.area)) setMuni(h.m, h.a);
  });
  fetch('data/gakudo.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
    D = d; D.rows.forEach(function (r, i) { r._i = i; });
    renderStatic(); $('loading').hidden = true;
    var h = fromHash(), to = /^#(guide|coverage)$/.test(location.hash) ? $(location.hash.slice(1)) : null;
    setMuni(h.m || D.munis[0].key, h.a, !!to);
    if (to) to.scrollIntoView();
  }).catch(function () { $('loading').hidden = false; $('loading').textContent = '読み込みに失敗しました。時間をおいて再度お試しください。'; });
  window.__gakudo = { S: S, render: render, verdict: verdict, telOf: telOf, data: function () { return D; } };  // テスト用
})();
