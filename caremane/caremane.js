// ケアマネ 空きさがし（依存ライブラリなし）。データ: data/caremane.json（munis=市区町、rows=事業所。空の項目は省いてある）
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var PAGE = 40, D = null, S = { key: '', q: '', sort: 'ease', okOnly: false, supOnly: false, limit: PAGE };
  var ORD = { many: 0, few: 1, none: 3 };  // 2 は「電話で確認」。手いっぱいの所より先に並べる
  var LABEL = { many: '受け付け中', few: '少しだけ・相談', none: 'いまは手いっぱい', unk: '電話で確認' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Number(n).toLocaleString('ja-JP'); }
  function d8(s) { return s ? s.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, '$1年$2月$3日').replace(/^(\d{4})-0?(\d+)$/, '$1年$2月') : ''; }
  // Webサイトがわかる事業所はそのページへ、わからないときは行き先がわかる名前のボタンに
  function web(r, m) {
    var t = r.u ? 'Webサイト' : m.muni.slice(-1) + 'のページ';
    return '<a class="fc-web" href="' + esc(safeUrl(r.u || m.page)) + '" target="_blank" rel="noopener' + (r.u ? ' nofollow' : '') + '" aria-label="' + esc(r.u ? r.name + 'のWebサイト' : m.muni + 'のページ') + '">' + t + '</a>';
  }
  function safeUrl(u) { return /^https?:\/\//.test(u || '') ? u : '#'; }
  function lv(r) { return r.lvl || 'unk'; }
  function isOpen(r) { return r.lvl === 'many' || r.lvl === 'few'; }
  function canSup(r) { return r.sup === 'many' || r.sup === 'few' || /要支援/.test(r.note || ''); }
  function wx(k) { return '<svg class="wx" aria-hidden="true"><use href="#wx-' + k + '"/></svg>'; }
  function cur() { return D.munis.find(function (x) { return x.key === S.key; }) || D.munis[0]; }
  function rowsOf(key) { return D.rows.filter(function (r) { return r.key === key; }); }

  // 表の記号の意味を、凡例（例「○4〜19件 △多少」）から取り出す
  function meaning(sym, legend) {
    if (!sym || sym.length !== 1) return '';
    var hit = legend.replace(/（[^（）]*）/g, '').split(/\s+/).find(function (p) { return p.charAt(0) === sym && p.length > 1; });
    return hit ? hit.slice(1) : '';
  }
  function verdict(r, m) {
    var k = lv(r), mean = meaning(r.sym, m.legend);
    var sub = r.vac == null && r.sym && r.sym !== '直接問い合わせ' ? '市区町の表では「' + r.sym + '」' + (mean ? '（' + mean + '）' : '') + '。' : '';
    if (r.note === '休止中') return { head: 'いまはお休みしています', sub: '' };
    if (k === 'unk') return { head: r.sym === '直接問い合わせ' ? '空きは事業所に直接たずねてください' : sub ? '空きは電話で確かめてください' : '空きの数が公表されていません', sub: sub };
    if (k === 'none') return { head: 'いま新しい受け付けはありません', sub: sub + '急ぎでなければ、空く時期を聞いてみましょう' };
    if (r.vac != null) return { head: 'あと ' + r.vac + '人 受けられます', sub: k === 'few' ? 'うまる前に、早めに電話しましょう' : '新しくお願いできそうです' };
    return { head: k === 'many' ? '新しくお願いできそうです' : '少しだけなら受けられそうです', sub: sub + (k === 'few' ? 'まずは相談してみましょう' : '') };
  }

  function setMuni(key, keepHash) {
    S.key = key; S.q = ''; S.limit = PAGE; $('q').value = '';
    var all = rowsOf(key), has = function (k) { return all.some(function (r) { return r[k] != null; }); };
    var opts = [['ease', '頼めそうな順（おすすめ）']];
    if (has('vac')) opts.push(['vac', '受けられる人数が多い順']);
    if (has('cm')) opts.push(['cm', 'ケアマネの人数が多い順']);
    opts.push(['orig', '市区町の表の順']);
    if (!opts.some(function (o) { return o[0] === S.sort; })) S.sort = 'ease';
    $('sort').innerHTML = opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === S.sort ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('');
    var sup = all.some(canSup); $('tSup').hidden = !sup; if (!sup) S.supOnly = false;
    render(); if (!keepHash) history.replaceState(null, '', '#m=' + encodeURIComponent(key));
  }

  function render() {
    var m = cur(), all = rowsOf(m.key), q = S.q.trim();
    $('muni').value = m.key;
    document.querySelectorAll('[data-k]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-k') === m.key); });
    $('about').innerHTML = '<b>' + esc(m.muni) + 'の公表の中身</b>：' + esc(m.legend) + '　<a href="' + esc(safeUrl(m.page)) + '" target="_blank" rel="noopener">市区町の公表ページ</a>';
    $('asof').textContent = m.muni + '：' + d8(m.asof) + ' 時点の公表';
    $('mName').textContent = m.muni; $('sN').textContent = fmt(all.length);
    [['many', 'sMany'], ['few', 'sFew'], ['none', 'sNone']].forEach(function (p) { $(p[1]).textContent = fmt(all.filter(function (r) { return r.lvl === p[0]; }).length); });
    $('tOk').setAttribute('aria-pressed', S.okOnly); $('tSup').setAttribute('aria-pressed', S.supOnly);
    var list = all.filter(function (r) { return (!S.okOnly || isOpen(r)) && (!S.supOnly || canSup(r)) && (!q || (r.name + ' ' + (r.addr || '')).indexOf(q) >= 0); });
    var o = function (r) { return r.lvl ? ORD[r.lvl] : 2; }, v = function (r) { return r.vac == null ? -1 : r.vac; };
    list.sort({
      ease: function (a, b) { return o(a) - o(b) || v(b) - v(a) || a._i - b._i; },
      vac: function (a, b) { return v(b) - v(a) || a._i - b._i; },
      cm: function (a, b) { return (b.cm || 0) - (a.cm || 0) || a._i - b._i; },
      orig: function (a, b) { return a._i - b._i; }
    }[S.sort]);
    $('hit').textContent = fmt(list.length);
    $('list').innerHTML = list.length ? list.slice(0, S.limit).map(function (r) {
      var k = lv(r), d = verdict(r, m), n = [], t = [];
      if (r.vac != null) n.push('<span>受けられる人数 <b>' + r.vac + '</b>人</span>');
      if (r.cm != null) n.push('<span>ケアマネジャー <b>' + r.cm + '</b>人</span>');
      if (r.sup) t.push('要支援の方：' + { many: '受けられる', few: '相談', none: 'いまは難しい' }[r.sup]);
      if (r.note && r.note !== '休止中') t.push(r.note);
      var addr = r.addr || '', full = addr.indexOf(m.muni) === 0 || /[市区町村]/.test(addr.slice(0, 5)) ? addr : m.muni + addr;
      return '<article class="fc ' + k + '"><div class="fc-top"><span class="fc-wx">' + wx(k) + LABEL[k] + '</span><span class="asof">' + esc((r.asof || m.asof).replace(/-/g, '/')) + ' 時点</span></div>' +
        '<div class="fc-head"><h3 class="fc-name">' + esc(r.name) + '</h3>' + web(r, m) + '</div>' +
        '<div class="fc-verdict">' + esc(d.head) + '</div>' + (d.sub ? '<div class="fc-sub">' + esc(d.sub) + '</div>' : '') +
        (n.length ? '<div class="fc-nums">' + n.join('') + '</div>' : '') +
        (t.length ? '<div class="fc-tags">' + t.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div>' : '') +
        '<div class="fc-meta">' + esc(full) + '</div>' +
        '<div class="fc-actions">' + (r.tel ? '<a class="btn call" href="tel:' + r.tel.replace(/\D/g, '') + '">電話する ' + esc(r.tel) + '</a>' : '') +
        '<a class="btn ghost" href="https://www.google.com/maps/search/?api=1&amp;query=' + encodeURIComponent(r.name + ' ' + full) + '" target="_blank" rel="noopener">地図で見る</a></div></article>';
    }).join('') : '<div class="empty">条件に合う事業所がありません。しぼり込みを1つ外してみてください。</div>';
    var rest = list.length - S.limit;
    $('more').hidden = rest <= 0; $('more').textContent = 'さらに表示（残り ' + fmt(Math.max(rest, 0)) + ' 事業所）';
  }

  function renderStatic() {
    var ps = []; D.munis.forEach(function (x) { if (ps.indexOf(x.pref) < 0) ps.push(x.pref); });
    $('muni').innerHTML = ps.map(function (p) {
      return '<optgroup label="' + esc(p) + '">' + D.munis.filter(function (x) { return x.pref === p; }).map(function (x) { return '<option value="' + esc(x.key) + '">' + esc(x.muni) + '（' + x.n + '事業所）</option>'; }).join('') + '</optgroup>';
    }).join('');
    $('cov').innerHTML = D.munis.map(function (x) {
      var pct = Math.round((x.many + x.few) / x.n * 100);
      return '<button type="button" class="cov" data-k="' + esc(x.key) + '"><div class="top"><span>' + esc(x.muni) + '</span><span>' + x.n + '</span></div><div class="bar"><i style="width:' + pct + '%"></i></div><div class="lab">' + esc(x.pref) + ' ・ 頼めそう ' + pct + '%</div></button>';
    }).join('');
    $('nMuni').textContent = D.munis.length; $('nClub').textContent = fmt(D.rows.length);
    $('srcN').textContent = '（市区町の資料 ' + D.munis.length + '件）';
    $('srcs').innerHTML = D.munis.map(function (x) { return '<div>' + esc(x.muni) + '（' + esc(x.pref) + '）：' + esc(d8(x.asof)) + ' 時点・' + esc(x.legend) + ' ・ <a href="' + esc(safeUrl(x.page)) + '" target="_blank" rel="noopener">公表ページ</a></div>'; }).join('');
  }
  function fromHash() { var k = new URLSearchParams(location.hash.slice(1)).get('m'); return D.munis.some(function (x) { return x.key === k; }) ? k : ''; }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-k]'); if (!b || !D) return;
    setMuni(b.getAttribute('data-k'));
    window.scrollTo({ top: $('muni').getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
  });
  $('muni').addEventListener('change', function (e) { setMuni(e.target.value); });
  $('q').addEventListener('input', function (e) { S.q = e.target.value; S.limit = PAGE; render(); });
  $('sort').addEventListener('change', function (e) { S.sort = e.target.value; render(); });
  $('tOk').addEventListener('click', function () { S.okOnly = !S.okOnly; S.limit = PAGE; render(); });
  $('tSup').addEventListener('click', function () { S.supOnly = !S.supOnly; S.limit = PAGE; render(); });
  $('more').addEventListener('click', function () { S.limit += PAGE; render(); });
  window.addEventListener('hashchange', function () { if (!D) return; var k = fromHash(); if (k && k !== S.key) setMuni(k); });
  fetch('data/caremane.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
    D = d; D.rows.forEach(function (r, i) { r._i = i; });
    renderStatic(); $('loading').hidden = true;
    var to = /^#(guide|coverage)$/.test(location.hash) ? $(location.hash.slice(1)) : null;
    setMuni(fromHash() || D.munis.slice().sort(function (a, b) { return b.n - a.n; })[0].key, !!to);
    if (to) to.scrollIntoView();
  }).catch(function () { $('loading').hidden = false; $('loading').textContent = '読み込みに失敗しました。時間をおいて再度お試しください。'; });
  window.__caremane = { S: S, render: render, verdict: verdict, data: function () { return D; } };  // テスト用
})();
