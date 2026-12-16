// シッター補助くらべ。data/sitter.json（scripts/sitter_build.py が作る）を読み、条件に合うかと自己負担を計算して並べる
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fmt = function (n) { return Math.round(n).toLocaleString('ja-JP'); };
  var safe = function (u) { return /^https?:\/\//.test(u || '') ? u : '#'; };
  var D = null, S = { m: '', a: 0, w: '', s: '', p: 3000, h: 8, ok: false };
  var AGE = ['小学校に入る前', '小学1年生', '小学2年生', '小学3年生', '小学4年生', '小学5年生', '小学6年生'];
  var LABEL = { ok: '使えます', cond: '条件つきで使えます', no: '対象外です' };
  var WHO = { m: 'ふたご以上', d: '障害のある子', s: 'ひとり親' };
  var GAKUDO = {};   // 学童 空きさがしに載っている区市 { 区市名: key }

  var gr = function (n) { return n === 0 ? '小学校に入る前' : '小' + n; };
  function range(m) { return m.g[1] === 0 ? '小学校に入る前の子' : m.g[0] === 0 ? '小' + m.g[1] + 'まで' : '小' + m.g[0] + '〜小' + m.g[1]; }

  // 条件に合うか。ok=そのまま使える  cond=あてはまれば使える  no=対象外
  function judge(m) {
    var a = S.a;
    if (a >= m.g[0] && a <= m.g[1]) return { c: 'ok' };
    if (S.w === 'd' && m.dis && a >= m.g[0] && a <= m.dis) return { c: 'ok', why: '障害のある子は小' + m.dis + 'まで使えます。' };
    var xs = (m.x || []).filter(function (x) { return a >= x[0] && a <= x[1]; });
    for (var i = 0; i < xs.length; i++) {
      if (xs[i][2] === 'fam' ? S.w : S.s === xs[i][2]) return { c: 'ok', why: '小学生は「' + xs[i][3] + '」に使えます。' };
    }
    if (xs.length) return { c: 'cond', why: 'この学年で使えるのは「' + xs.map(function (x) { return x[3]; }).join('」「') + '」だけです。' };
    return { c: 'no', why: '使えるのは' + range(m) + (m.g[1] === 0 ? '（0〜5歳児クラス）' : '') + 'です。' };
  }
  // 1年度に使える時間。小学生では、288時間になる人がせまい区がある（h2e）
  function cap(m) { return S.w && (S.a > 0 && m.h2e != null ? m.h2e : m.h2).indexOf(S.w) >= 0 ? 288 : 144; }

  // 1年分を月ごとに数える。日中の利用・補助は1時間単位
  function year(m) {
    var left = cap(m), full = m.full || 0, mh = m.mh ? m.mh[S.w && m.h2.indexOf(S.w) >= 0 ? 1 : 0] : 1e9, H = S.h, out = { m1: 0, sub: 0, months: 0 };
    for (var i = 0; i < 12; i++) {
      var s = Math.min(Math.floor(H), mh, left), f = Math.min(s, full), sub = f * S.p + (s - f) * Math.min(S.p, D.day);
      left -= s; full -= f; out.sub += sub;
      if (!i) out.m1 = S.p * H - sub;
      if (s > 0) out.months++;
    }
    out.full = m.full ? Math.floor(m.full / H) : 0;
    return out;
  }
  function dday(s) { var p = s.split('-'); return +p[0] + '年' + +p[1] + '月' + +p[2] + '日'; }
  function wx(c) { return '<svg class="wx" aria-hidden="true"><use href="#st-' + c + '"/></svg>'; }

  function answer() {
    var m = D.munis.filter(function (x) { return x.nm === S.m; })[0], e = $('ans');
    if (!m) { e.hidden = true; return; }
    var j = judge(m), y = year(m), can = j.c !== 'no', C = cap(m);
    e.hidden = false; e.className = 'card ans ' + j.c;
    var h = '<div class="ans-head">' + wx(j.c) + '<h2>' + esc(m.nm) + 'の' + AGE[S.a] + (S.a ? '' : 'の子') + 'は、' + LABEL[j.c] + '</h2></div>' + (j.why ? '<p class="ans-why">' + esc(j.why) + '</p>' : '');
    if (m.chg) h += '<p class="fc-note chg">公式ページの内容が変わったようです。使う前に公式ページで確かめてください。</p>';
    if (can) {
      h += '<div class="yen"><div class="hot"><span>' + (y.full ? '最初の' + y.full + 'か月の負担' : '1か月の負担') + '</span><b>' + fmt(y.m1) + '</b><small>円</small></div><div><span>補助がないと</span><b>' + fmt(S.p * S.h) + '</b><small>円</small></div><div><span>1年の補助</span><b>' + fmt(y.sub) + '</b><small>円</small></div></div>';
      var t = '1人につき年度' + C + '時間まで。' + (y.months >= 12 ? '月' + S.h + '時間なら、1年続けて使えます。' : '月' + S.h + '時間なら、約' + y.months + 'か月で使い切ります。') +
        (m.win ? '使える時間は' + m.win + '。' : '') + (m.note ? m.note + (/。$/.test(m.note) ? '' : '。') : '');
      h += '<p class="ans-why">' + esc(t) + '</p><ol class="do-list">' + (m.pre ? '<li><b>先に' + (/市$/.test(m.nm) ? '市' : '区') + 'へ登録</b>してから使います。</li>' : '') +
        '<li><b>東京都の認定事業者</b>に、「東京都のベビーシッター利用支援事業（一時預かり）を使いたい」と伝えて契約します。伝えないと、対象外になることがあります。</li>' +
        '<li>料金はいったん全額払い、<b>領収書</b>と<b>ベビーシッター要件証明書</b>をもらいます。</li>' +
        '<li>' + (/市$/.test(m.nm) ? '市' : '区') + 'に申請します。今年度分の最後の締め切りは<b>' + dday(m.dl) + '</b>。期間ごとに早い締め切りを決めている所もあります。</li></ol>' +
        '<div class="ans-btns"><a class="btn call" href="' + esc(safe(m.url)) + '" rel="noopener" target="_blank">' + esc(m.nm) + 'の公式ページ</a><a class="btn ghost" href="' + esc(safe(D.list)) + '" rel="noopener" target="_blank">認定事業者の一覧（東京都）</a></div>' +
        '<p class="fine">日中（7時〜22時）に使い、子ども1人にシッター1人の場合の計算です。夜は1時間' + fmt(D.night) + '円まで補助。入会金・交通費・キャンセル料・家事の手伝いなどは補助に入りません。' + dday(m.ck) + 'に公式ページを確認しました。</p>';
    } else {
      h += '<div class="ans-btns"><a class="btn ghost" href="' + esc(safe(m.url)) + '" rel="noopener" target="_blank">' + esc(m.nm) + 'の公式ページ</a></div>';
    }
    if (S.a > 0 && GAKUDO[m.nm]) h += '<p class="ans-why">放課後の預け先なら、<a href="../gakudo/#m=' + esc(GAKUDO[m.nm]) + '">' + esc(m.nm) + 'の学童の空き</a>も調べられます。</p>';
    e.innerHTML = h;
  }

  function card(r) {
    var m = r.m, tags = [];
    if (m.full) tags.push('<span class="hot">最初の' + m.full + '時間は全額補助</span>');
    if (m.win) tags.push('<span>' + esc(m.win) + '</span>');
    if (m.mh) tags.push('<span>月' + m.mh[0] + '時間まで</span>');
    if (m.start) tags.push('<span>' + dday(m.start).replace(/^\d+年|\d+日$/g, '') + '分から</span>');
    if (m.pre) tags.push('<span>事前登録が必要</span>');
    var li = ['<li><span>だれでも</span><b>' + esc(range(m)) + '</b></li>'];
    (m.x || []).forEach(function (x) { li.push('<li><span>' + gr(x[0]) + '〜' + gr(x[1]) + '</span><b>' + esc(x[3]) + '</b></li>'); });
    if (m.dis && m.dis > m.g[1]) li.push('<li><span>障害のある子</span><b>小' + m.dis + 'まで</b></li>');
    li.push('<li><span>年度の上限</span><b>144時間（' + m.h2.split('').map(function (k) { return WHO[k]; }).join('・') + 'は288時間）</b></li>');
    li.push('<li><span>最後の締め切り</span><b>' + dday(m.dl) + '</b></li>');
    return '<article class="fc ' + r.j.c + '"><div class="fc-top"><span class="fc-wx">' + wx(r.j.c) + LABEL[r.j.c] + '</span><span class="asof">' + dday(m.ck).replace(/^\d+年/, '') + '確認</span></div>' +
      '<div class="fc-head"><h3 class="fc-name">' + esc(m.nm) + '</h3><a class="fc-web" href="' + esc(safe(m.url)) + '" rel="noopener" target="_blank" aria-label="' + esc(m.nm) + 'の公式ページ">公式ページ</a></div>' +
      (r.j.why ? '<div class="fc-sub">' + esc(r.j.why) + '</div>' : '') + (tags.length ? '<div class="fc-tags">' + tags.join('') + '</div>' : '') + '<ul class="fc-list">' + li.join('') + '</ul>' +
      (m.note && !m.full ? '<p class="fc-note">' + esc(m.note) + '</p>' : '') + (m.chg ? '<p class="fc-note chg">公式ページの内容が変わったようです。公式ページで確かめてください。</p>' : '') +
      '<div class="fc-actions"><a class="btn ghost" href="tel:' + m.tel.replace(/\D/g, '') + '">電話で聞く ' + esc(m.tel) + '</a></div></article>';
  }

  function render() {
    var O = { ok: 0, cond: 1, no: 2 }, n = { ok: 0, cond: 0, no: 0 };
    var xs = D.munis.map(function (m, i) { var j = judge(m); n[j.c]++; return { m: m, j: j, i: i, sub: year(m).sub }; });
    xs.sort(function (a, b) { return O[a.j.c] - O[b.j.c] || b.sub - a.sub || b.m.g[1] - a.m.g[1] || a.i - b.i; });
    if (S.ok) xs = xs.filter(function (r) { return r.j.c !== 'no'; });
    $('sitBox').hidden = S.a === 0; $('tOk').setAttribute('aria-pressed', S.ok);
    $('sOk').textContent = n.ok; $('sCond').textContent = n.cond; $('sNo').textContent = n.no; $('hit').textContent = xs.length;
    $('cond').textContent = AGE[S.a] + (S.w ? '・' + WHO[S.w] : '') + (S.a && S.s ? '・' + { sick: '病気のとき', gaku: '学童に入れなかったとき' }[S.s] : '') + '・1時間' + fmt(S.p) + '円・月' + S.h + '時間の場合';
    $('list').innerHTML = xs.map(card).join('');
    answer();
    var h = new URLSearchParams(); if (S.m) h.set('m', S.m); if (S.a) h.set('a', S.a); if (S.w) h.set('w', S.w); if (S.a && S.s) h.set('s', S.s);
    history.replaceState(null, '', h.toString() ? '#' + h : location.pathname + location.search);
  }
  function readHash() {
    var h = new URLSearchParams(location.hash.slice(1)), a = +h.get('a');
    S.m = D.munis.some(function (m) { return m.nm === h.get('m'); }) ? h.get('m') : ''; S.a = a >= 1 && a <= 6 ? Math.floor(a) : 0;
    S.w = WHO[h.get('w')] ? h.get('w') : ''; S.s = /^(sick|gaku)$/.test(h.get('s')) ? h.get('s') : '';
    $('muni').value = S.m; $('age').value = S.a; $('who').value = S.w; $('sit').value = S.s;
  }
  function on(id, ev, f) { $(id).addEventListener(ev, function () { f(this); render(); }); }

  fetch('data/sitter.json').then(function (r) { return r.json(); }).then(function (d) {
    D = d;
    $('muni').innerHTML = '<option value="">選んでください</option>' + d.munis.map(function (m) { return '<option>' + esc(m.nm) + '</option>'; }).join('');
    $('age').innerHTML = AGE.map(function (t, i) { return '<option value="' + i + '">' + t + '</option>'; }).join('');
    $('nMuni').textContent = d.munis.length; $('loading').hidden = true;
    $('srcs').innerHTML = '<ul>' + d.munis.map(function (m) { return '<li>' + esc(m.nm) + ' <a href="' + esc(safe(m.url)) + '" rel="noopener" target="_blank">公式ページ</a></li>'; }).join('') + '<li>東京都福祉局 <a href="' + esc(safe(d.tokyo)) + '" rel="noopener" target="_blank">ベビーシッター利用支援事業（一時預かり利用支援）</a></li></ul>';
    $('srcN').textContent = '（' + (d.munis.length + 1) + '件）';
    readHash();
    on('muni', 'change', function (e) { S.m = e.value; }); on('age', 'change', function (e) { S.a = +e.value; }); on('who', 'change', function (e) { S.w = e.value; }); on('sit', 'change', function (e) { S.s = e.value; });
    on('price', 'input', function (e) { S.p = Math.min(20000, Math.max(0, Math.round(+e.value) || 0)); }); on('hours', 'input', function (e) { S.h = Math.min(200, Math.max(1, Math.round(+e.value) || 1)); });
    on('tOk', 'click', function () { S.ok = !S.ok; });
    window.addEventListener('hashchange', function () { if (location.hash && location.hash.indexOf('=') < 0) return; readHash(); render(); });   // #guide などの飛び先は無視
    render();
    fetch('../gakudo/data/gakudo.json').then(function (r) { return r.json(); }).then(function (g) { g.munis.forEach(function (m) { if (m.pref === '東京都') GAKUDO[m.muni] = m.key; }); answer(); }).catch(function () {});
    fetch('ads.json').then(function (r) { return r.ok ? r.json() : { items: [] }; }).then(function (a) {
      if (!a.items || !a.items.length) return;
      $('prList').innerHTML = a.items.map(function (t) { return '<li><a href="' + esc(safe(t.url)) + '" rel="sponsored noopener">' + esc(t.label) + '</a>' + (t.note ? ' — ' + esc(t.note) : '') + '</li>'; }).join(''); $('pr').hidden = false;
    }).catch(function () {});
  }).catch(function () { $('loading').textContent = '読み込みに失敗しました。時間をおいて再度お試しください。'; });
})();
