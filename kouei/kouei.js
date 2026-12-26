// 公営住宅 倍率くらべ（依存ライブラリなし）。データ: data/kouei.json
//   munis … 自治体（rounds は新しい順）／ cats … [申込区分, 申し込める人のビット] ／ who … ビットの順番
//   rows … 住宅。it = [募集の回, 申込区分, 戸数, 応募者数, 間取り, エレベーター(1/0/-1), 建設年度, 階]（後ろの空の項目は省いてある）
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var PAGE = 40, D = null, M = {}, S = { key: '', who: '', q: '', sort: 'low', low: false, ev: false, limit: PAGE };
  var LV = ['1倍以下', '1〜5倍', '5〜20倍', '20倍をこえる'];
  var WHO = { single: '1人で申し込める', family: '家族・2人以上', child: '子育て・若い夫婦', senior: '高齢の方向け', wheel: '車いすの方向け' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Number(n).toLocaleString('ja-JP'); }
  // 団地ごとのページがある自治体はそのページへ、ないときは募集案内のページへ
  function web(h, m) {
    var t = !h.u ? '募集案内' : /\.pdf$/i.test(h.u) ? '団地の案内' : 'Webサイト';
    return '<a class="fc-web" href="' + esc(safeUrl(h.u || m.apply || m.page)) + '" target="_blank" rel="noopener" aria-label="' + esc(h.u ? h.nm + 'の' + t : m.muni + 'の' + m.kind + 'の募集案内') + '">' + t + '</a>';
  }
  function safeUrl(u) { return /^https?:\/\//.test(u || '') ? u : '#'; }
  function rat(i) { return i[3] / i[2]; }
  function lv(r) { return r <= 1 ? 0 : r <= 5 ? 1 : r <= 20 ? 2 : 3; }
  function r1(x) { return x > 0 && x < 0.1 ? '0.1' : x >= 100 ? fmt(Math.round(x)) : String(Math.round(x * 10) / 10); }
  function wn(k) { return '<svg class="wx" aria-hidden="true"><use href="#wn-' + k + '"/></svg>'; }
  function sum(a, f) { return a.reduce(function (s, x) { return s + f(x); }, 0); }
  function months(ym) { return +ym.slice(0, 4) * 12 + +ym.slice(5); }
  function bit(w) { return 1 << D.who.indexOf(w); }

  // 倍率を、話し言葉にする
  function verdict(i, only) {
    var r = rat(i), n = i[2], a = i[3];
    if (a === 0) return '応募がありませんでした';
    if (r < 1) return '応募した人数が、募集の戸数より少なめでした';
    if (r === 1) return '募集の戸数と、応募した人数が同じでした';
    if (r < 1.5) return only ? '倍率は ' + r1(r) + '倍でした' : fmt(a) + '人が申し込んで、' + fmt(n) + '人が当たる倍率でした';
    return 'およそ ' + fmt(Math.round(r)) + '人に1人 が当たる倍率でした';
  }
  function result(n, a, only, cnt) {
    if (only) return cnt > 1 ? n + '戸・平均 ' + r1(a / n) + '倍' : a === 0 ? '1戸・応募なし' : '1戸・' + r1(a) + '倍';
    return fmt(n) + '戸に' + fmt(a) + '人' + (a === 0 ? '' : '（' + r1(a / n) + '倍）');
  }

  // 条件に合う住宅。それぞれ、条件に合う区分があったいちばん新しい回の結果を使う
  function pick() {
    var b = S.who ? bit(S.who) : 0, q = S.q.trim(), out = [], unk = 0;
    D.rows.forEach(function (h) {
      if (S.key && h.k !== S.key) return;
      if (q && (h.nm + ' ' + (h.wd || '') + ' ' + M[h.k].muni).indexOf(q) < 0) return;
      var it = h.it.filter(function (i) { return (!b || D.cats[i[1]][1] & b) && (!S.ev || i[5] === 1); });
      if (!it.length) { if (b && h.it.every(function (i) { return !D.cats[i[1]][1]; })) unk++; return; }
      var rd = it[0][0], now = it.filter(function (i) { return i[0] === rd; });   // it は新しい回・低い倍率の順
      if (S.low && rat(now[0]) > 1) return;
      out.push({ h: h, it: it, now: now, best: now[0], ym: M[h.k].rounds[rd].ym, n: sum(now, function (i) { return i[2]; }), a: sum(now, function (i) { return i[3]; }) });
    });
    out.unk = unk;
    return out;
  }

  function line(i) {
    var c = D.cats[i[1]][0], t = [];
    if (i[4]) t.push(i[4]);
    if (i[7]) t.push(i[7] + '階');
    if (i[5] === 1) t.push('エレベーターあり'); else if (i[5] === 0) t.push('エレベーターなし');
    if (c) t.push(c);
    return t.join('・') || '区分の記載なし';
  }
  function lines(a, only) { return '<ul class="lines">' + a.map(function (i) { return '<li><span>' + esc(line(i)) + '</span><b>' + esc(result(i[2], i[3], only, 1)) + '</b></li>'; }).join('') + '</ul>'; }

  function card(x) {
    var h = x.h, m = M[h.k], b = x.best, k = lv(rat(b)), only = !!m.only, rd = m.rounds[b[0]];
    var place = [m.muni === m.pref ? m.pref : m.pref + m.muni, h.wd].filter(Boolean).join(' ') + 'の' + m.kind, free = /住宅は選べない/.test(h.nm);
    var old = {}, ord = [];
    x.it.forEach(function (i) { if (i[0] === b[0]) return; if (!old[i[0]]) { old[i[0]] = [0, 0, 0]; ord.push(i[0]); } old[i[0]][0] += i[2]; old[i[0]][1] += i[3]; old[i[0]][2]++; });
    var year = b[6] ? '<span>建設 ' + esc(/^\d+$/.test(b[6]) ? b[6] + '年度' : b[6].replace(/~/g, '〜') + '年度') + '</span>' : '';
    return '<article class="fc l' + k + '"><div class="fc-top"><span class="fc-wx">' + wn(k) + LV[k] + '</span><span class="asof">' + esc(rd.label) + '</span></div>' +
      '<div class="fc-head"><h3 class="fc-name">' + esc(h.nm) + '</h3>' + web(h, m) + '</div>' +
      '<div class="fc-place">' + esc(place) + '</div>' +
      '<div class="fc-verdict">' + esc(verdict(b, only)) + '</div>' +
      (x.now.length > 1 ? '<div class="fc-sub">いちばん倍率が低かった区分（下の1行目）の結果です</div>' : '') +
      lines(x.now.slice(0, 3), only) +
      (x.now.length > 3 ? '<details><summary>同じ回のほかの区分（' + (x.now.length - 3) + '件）</summary>' + lines(x.now.slice(3), only) + '</details>' : '') +
      (ord.length ? '<details><summary>前の募集の結果（' + ord.length + '回分）</summary><ul class="lines">' + ord.map(function (o) { return '<li><span>' + esc(m.rounds[o].label) + '</span><b>' + esc(result(old[o][0], old[o][1], only, old[o][2])) + '</b></li>'; }).join('') + '</ul></details>' : '') +
      (year ? '<div class="fc-meta">' + year + '</div>' : '') +
      (free ? '' : '<div class="fc-actions"><a class="btn ghost" href="https://www.google.com/maps/search/?api=1&amp;query=' + encodeURIComponent(m.pref + ' ' + (h.wd || (m.muni === m.pref ? '' : m.muni)) + ' ' + h.nm + ' ' + m.kind.replace(/[（・].*/, '')) + '" target="_blank" rel="noopener">地図で見る</a></div>') + '</article>';
  }

  function render() {
    var m = M[S.key], list = pick();
    $('muni').value = S.key; $('who').value = S.who; $('sort').value = S.sort;
    $('tLow').setAttribute('aria-pressed', S.low); $('tEv').setAttribute('aria-pressed', S.ev);
    document.querySelectorAll('[data-k]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-k') === S.key); });
    $('about').innerHTML = m ? '<b>' + esc(m.muni) + 'の' + esc(m.kind) + '</b>：' + m.rounds.length + '回分の結果（' + esc(m.rounds[m.rounds.length - 1].label) + '〜' + esc(m.rounds[0].label) + '）。' + esc(m.note) + '　<a href="' + esc(safeUrl(m.page)) + '" target="_blank" rel="noopener">公表ページ</a>'
      : '<b>すべての地域</b>：多くの自治体では、その地域に住んでいる方か働いている方だけが申し込めます。まず、ご自分の地域を選ぶのがおすすめです。';
    $('asof').textContent = m ? m.muni + '：最新は' + m.rounds[0].label : '住宅ごとに、いちばん新しい回の結果';
    $('sN').textContent = fmt(list.length);
    $('sLow').textContent = fmt(list.filter(function (x) { return rat(x.best) <= 1; }).length);
    var n = sum(list, function (x) { return x.n; }), mx = list.reduce(function (s, x) { return Math.max(s, rat(x.now[x.now.length - 1])); }, 0);
    $('sAvg').textContent = n ? r1(sum(list, function (x) { return x.a; }) / n) : '—';
    $('sMax').textContent = list.length ? r1(mx) : '—';
    $('unkNote').hidden = !list.unk;
    $('unkNote').textContent = list.unk ? 'このほかに、だれが申し込めるか資料に書かれていない住宅が ' + fmt(list.unk) + ' か所あります（「申し込む人」を「指定しない」にすると出ます）。' : '';
    var by = function (a, b) { return a.h._i - b.h._i; }, nw = function (a, b) { return a.ym < b.ym ? 1 : a.ym > b.ym ? -1 : 0; };
    list.sort({
      low: function (a, b) { return rat(a.best) - rat(b.best) || nw(a, b) || b.best[2] - a.best[2] || by(a, b); },
      new: function (a, b) { return nw(a, b) || rat(a.best) - rat(b.best) || by(a, b); },
      many: function (a, b) { return b.n - a.n || by(a, b); }
    }[S.sort]);
    $('hit').textContent = fmt(list.length);
    $('list').innerHTML = list.length ? list.slice(0, S.limit).map(card).join('') : '<div class="empty">条件に合う住宅がありません。しぼり込みを1つ外してみてください。</div>';
    var rest = list.length - S.limit;
    $('more').hidden = rest <= 0; $('more').textContent = 'さらに表示（残り ' + fmt(Math.max(rest, 0)) + ' か所）';
    var h = new URLSearchParams(); if (S.key) h.set('m', S.key); if (S.who) h.set('who', S.who);
    if (!/^#(guide|coverage)$/.test(location.hash)) history.replaceState(null, '', h.toString() ? '#' + h : location.pathname);
  }

  // 自治体ごとの、最近1年（いちばん新しい回から12か月）の倍率
  function yearly(key) {
    var m = M[key], lim = months(m.rounds[0].ym) - 12, t = { all: [0, 0], single: [0, 0], family: [0, 0], low: 0 };
    D.rows.forEach(function (h) {
      if (h.k !== key) return;
      h.it.forEach(function (i) {
        if (months(m.rounds[i[0]].ym) <= lim) return;
        var c = D.cats[i[1]][1];
        t.all[0] += i[2]; t.all[1] += i[3]; if (rat(i) <= 1) t.low += i[2];
        if (c & bit('single')) { t.single[0] += i[2]; t.single[1] += i[3]; }
        if (c & (bit('family') | bit('child')) && !(c & bit('single'))) { t.family[0] += i[2]; t.family[1] += i[3]; }
      });
    });
    return t;
  }
  function renderStatic() {
    var ps = []; D.munis.forEach(function (x) { if (ps.indexOf(x.pref) < 0) ps.push(x.pref); });
    var cnt = {}; D.rows.forEach(function (h) { cnt[h.k] = (cnt[h.k] || 0) + 1; });
    $('muni').innerHTML = '<option value="">すべての地域（' + fmt(D.rows.length) + 'か所）</option>' + ps.map(function (p) {
      return '<optgroup label="' + esc(p) + '">' + D.munis.filter(function (x) { return x.pref === p; }).map(function (x) { return '<option value="' + esc(x.key) + '">' + esc(x.muni + 'の' + x.kind) + '（' + fmt(cnt[x.key]) + 'か所）</option>'; }).join('') + '</optgroup>';
    }).join('');
    $('cov').innerHTML = D.munis.map(function (x) {
      var t = yearly(x.key), p = Math.round(t.low / t.all[0] * 100), f = function (a) { return a[0] ? r1(a[1] / a[0]) + '倍' : '—'; };
      var two = t.single[0] || t.family[0] ? '<div><span>1人で申し込める</span><b>' + f(t.single) + '</b></div><div><span>2人以上だけ</span><b>' + f(t.family) + '</b></div>' : '<div><span>全体</span><b>' + f(t.all) + '</b></div><div><span>1人・家族の区別は公表なし</span></div>';
      return '<button type="button" class="cov" data-k="' + esc(x.key) + '"><div class="top"><span>' + esc(x.muni) + '</span><span>' + esc(x.kind) + '</span></div><div class="two">' + two + '</div><div class="bar"><i style="width:' + p + '%"></i></div><div class="lab">1倍以下の戸数 ' + p + '% ・ ' + esc(x.rounds[0].label.replace('の募集', '')) + 'まで</div></button>';
    }).join('');
    $('nMuni').textContent = D.munis.length; $('nHouse').textContent = fmt(D.rows.length);
    $('srcN').textContent = '（' + D.munis.length + '自治体）';
    $('srcs').innerHTML = D.munis.map(function (x) { return '<div>' + esc(x.muni) + 'の' + esc(x.kind) + '：' + x.rounds.map(function (r) { return esc(r.label.replace('の募集', '')); }).join('、') + '。' + esc(x.note) + ' <a href="' + esc(safeUrl(x.page)) + '" target="_blank" rel="noopener">' + (x.src ? esc(x.src) + ' <img src="kanagawa.png" width="88" height="31" alt="" style="vertical-align:middle">' : '公表ページ') + '</a></div>'; }).join('');
  }
  function fromHash() { var h = new URLSearchParams(location.hash.slice(1)), k = h.get('m'), w = h.get('who'); S.key = M[k] ? k : ''; S.who = WHO[w] ? w : ''; S.q = h.get('q') || ''; $('q').value = S.q; }
  function change(f) { return function (e) { f(e); S.limit = PAGE; render(); }; }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-k]'); if (!b || !D) return;
    S.key = b.getAttribute('data-k'); S.limit = PAGE; render();
    window.scrollTo({ top: $('muni').getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
  });
  $('muni').addEventListener('change', change(function (e) { S.key = e.target.value; }));
  $('who').addEventListener('change', change(function (e) { S.who = e.target.value; }));
  $('q').addEventListener('input', change(function (e) { S.q = e.target.value; }));
  $('sort').addEventListener('change', change(function (e) { S.sort = e.target.value; }));
  $('tLow').addEventListener('click', change(function () { S.low = !S.low; }));
  $('tEv').addEventListener('click', change(function () { S.ev = !S.ev; }));
  $('more').addEventListener('click', function () { S.limit += PAGE; render(); });
  window.addEventListener('hashchange', function () { if (!D || /^#(guide|coverage)$/.test(location.hash)) return; fromHash(); render(); });
  fetch('data/kouei.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
    D = d; D.munis.forEach(function (m) { M[m.key] = m; }); D.rows.forEach(function (h, i) { h._i = i; });
    renderStatic(); $('loading').hidden = true;
    var to = /^#(guide|coverage)$/.test(location.hash) ? $(location.hash.slice(1)) : null;
    if (!to) fromHash();
    render(); if (to) to.scrollIntoView();
  }).catch(function () { $('loading').hidden = false; $('loading').textContent = '読み込みに失敗しました。時間をおいて再度お試しください。'; });
  window.__kouei = { S: S, render: render, pick: pick, verdict: verdict, data: function () { return D; } };  // テスト用
})();
