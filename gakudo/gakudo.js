(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var PAGE = 40, D = null, S = { key: '', q: '', sort: 'ease', okOnly: false, limit: PAGE };
  var LV = { many: { t: '空きがあります', c: 'many', o: 0 }, few: { t: '空きは少しだけ', c: 'few', o: 1 }, none: { t: 'いま空きはありません', c: 'none', o: 2 } };
  var UNS = { t: '空きの数は公表されていません', c: '', o: 3 };
  var UNK = { t: '空きの記入がありません', c: '', o: 3 };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Number(n).toLocaleString('ja-JP'); }
  function d8(s) { return s ? s.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, '$1年$2月$3日').replace(/^(\d{4})-0?(\d+)$/, '$1年$2月') : ''; }
  function safeUrl(u) { return /^https?:\/\//.test(u || '') ? u : '#'; }

  function render() {
    var m = D.munis.find(function (x) { return x.key === S.key; }) || D.munis[0];
    $('munis').innerHTML = D.munis.map(function (x) {
      return '<button type="button" class="chip" data-k="' + x.key + '" aria-pressed="' + (x.key === m.key) + '">' + esc(x.muni) + '（' + x.n + '）</button>';
    }).join('');
    $('about').innerHTML = '<b>' + esc(m.muni) + '</b>：' + esc(d8(m.asof)) + ' 時点の公表。表の中身は「' + esc(m.legend) + '」。 <a href="' + esc(safeUrl(m.page)) + '" target="_blank" rel="noopener">市区町村の公表ページ</a>';
    var all = D.rows.filter(function (r) { return r.key === m.key; });
    $('mName').textContent = m.muni;
    $('sN').textContent = fmt(all.length);
    ['many', 'few', 'none'].forEach(function (k) { $('s' + k.charAt(0).toUpperCase() + k.slice(1)).textContent = fmt(all.filter(function (r) { return r.lvl === k; }).length); });
    var q = S.q.trim();
    var list = all.map(function (r, i) { r._i = i; return r; }).filter(function (r) {
      return (!S.okOnly || r.lvl === 'many' || r.lvl === 'few') && (!q || (r.name + r.area + r.addr).indexOf(q) >= 0);
    });
    if (S.sort === 'ease') list.sort(function (a, b) { return (LV[a.lvl] || UNK).o - (LV[b.lvl] || UNK).o || (b.vac == null ? -1 : b.vac) - (a.vac == null ? -1 : a.vac) || a._i - b._i; });
    $('hit').textContent = fmt(list.length);
    $('list').innerHTML = list.length ? list.slice(0, S.limit).map(function (r) {
      var L = LV[r.lvl] || (r.sym ? UNS : UNK), tel = (r.tel || '').replace(/[^0-9]/g, ''), n = [];
      if (r.vac != null) n.push('空き <b>' + r.vac + '</b>人' + (r.sym && /以上/.test(r.sym) ? '以上' : ''));
      else if (r.sym) n.push('表の記号 <b>' + esc(r.sym) + '</b>');
      if (r.cap != null) n.push('定員 <b>' + r.cap + '</b>人');
      if (r.enr != null) n.push('在籍 <b>' + r.enr + '</b>人');
      if (r.wait != null) n.push('待っている子 <b>' + r.wait + '</b>人');
      var mq = encodeURIComponent(r.name + ' ' + (r.addr || m.muni));
      return '<article class="fc ' + L.c + '"><span class="st ' + L.c + '">' + L.t + '</span>' +
        '<h3>' + esc(r.name) + '</h3>' +
        (n.length ? '<div class="nums">' + n.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div>' : '') +
        '<div class="meta">' + esc(m.muni) + (r.area ? ' ・ ' + esc(r.area) : '') + (r.addr ? ' ・ ' + esc(r.addr.replace(m.muni, '')) : '') + '</div>' +
        '<div class="acts">' + (tel.length >= 10 ? '<a class="btn call" href="tel:' + tel + '">電話する ' + esc(r.tel) + '</a>' : '') +
        '<a class="btn" href="https://www.google.com/maps/search/?api=1&amp;query=' + mq + '" target="_blank" rel="noopener">地図で見る</a></div></article>';
    }).join('') : '<div class="empty">条件に合うクラブがありません。</div>';
    var rest = list.length - S.limit;
    $('more').hidden = rest <= 0; $('more').textContent = 'さらに表示（残り ' + fmt(Math.max(rest, 0)) + ' か所）';
    history.replaceState(null, '', '#m=' + m.key);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-k]'); if (b) { S.key = b.getAttribute('data-k'); S.limit = PAGE; S.q = ''; $('q').value = ''; render(); }
  });
  $('q').addEventListener('input', function (e) { S.q = e.target.value; S.limit = PAGE; render(); });
  $('sort').addEventListener('change', function (e) { S.sort = e.target.value; render(); });
  $('tOk').addEventListener('click', function () { S.okOnly = !S.okOnly; this.setAttribute('aria-pressed', S.okOnly); S.limit = PAGE; render(); });
  $('more').addEventListener('click', function () { S.limit += PAGE; render(); });
  fetch('data/gakudo.json').then(function (r) { return r.json(); }).then(function (d) {
    D = d;
    var h = new URLSearchParams(location.hash.slice(1)).get('m');
    S.key = D.munis.some(function (x) { return x.key === h; }) ? h : D.munis[0].key;
    $('nMuni').textContent = D.munis.length; $('nClub').textContent = fmt(D.rows.length);
    $('srcN').textContent = '（市区町村の資料 ' + D.munis.length + '件）';
    $('srcs').innerHTML = D.munis.map(function (x) { return '<li>' + esc(x.muni) + '（' + esc(x.pref) + '）：' + esc(d8(x.asof)) + ' 時点・' + esc(x.legend) + ' ・ <a href="' + esc(safeUrl(x.page)) + '" target="_blank" rel="noopener">公表ページ</a></li>'; }).join('');
    render();
  }).catch(function () { $('list').innerHTML = '<div class="empty">読み込みに失敗しました。</div>'; });
  window.addEventListener('hashchange', function () {  // アドレスの市区町村だけを書き換えたとき・戻るボタン
    var h = new URLSearchParams(location.hash.slice(1)).get('m');
    if (D && h !== S.key && D.munis.some(function (x) { return x.key === h; })) { S.key = h; S.limit = PAGE; S.q = ''; $('q').value = ''; render(); }
  });
  window.__gakudo = { S: S, render: render };
})();
