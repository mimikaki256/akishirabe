// 家事支援の補助くらべ。data/kaji.json（scripts/kaji_build.py が作る）を読み、子どもの年齢で使えるかと、2時間の自己負担を出して並べる
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fmt = function (n) { return Math.round(n).toLocaleString('ja-JP'); };
  var TOPS = /^https:\/\/www\.(city\.fukuoka\.lg\.jp|nishi\.or\.jp)\/./;   // 規約により、リンク先を市のトップページにする市（scripts/toplink.py と同じ）
  var safe = function (u) { u = u || ''; var t = TOPS.exec(u); return t ? 'https://www.' + t[1] + '/' : /^https?:\/\//.test(u) ? u : '#'; };
  var AGE = ['妊娠中', '0歳', '1歳', '2歳', '3歳〜小学校に入る前', '小学1年生', '小学2〜6年生'];
  var LABEL = { ok: '使えます', cond: '条件つきで使えます', no: '対象外です' }, O = { ok: 0, cond: 1, no: 2 };
  var DAY = ['平日だけ', '土曜も', '土日も'], HOME = ['', '家にいるときだけ', '家にいるときだけ（在宅の仕事中は不可）'];
  var CHG = '<p class="fc-note chg">公式ページの内容が変わったようです。申し込む前に公式ページで確かめてください。</p>';
  var D = null, S = { m: '', a: 1, p: 3500, pf: '', ok: true, sun: false, all: false };

  function key(m) { return m.pref + m.nm; }
  function dday(s) { var p = s.split('-'); return +p[0] + '年' + +p[1] + '月' + +p[2] + '日'; }
  function wx(c) { return '<svg class="wx" aria-hidden="true"><use href="#st-' + c + '"/></svg>'; }

  // この年齢で使えるか。ok=使える  cond=条件つき  no=対象外
  function judge(m) {
    for (var i = 0; i < m.b.length; i++) if (S.a >= m.b[i][0] && S.a <= m.b[i][1]) return { c: m.b[i][3] ? 'cond' : 'ok', cap: m.b[i][2], why: m.b[i][3] };
    return { c: 'no' };
  }
  // 2時間頼んだときの自己負担
  function cost(m) {
    var f = m.f, all = S.p * 2;
    if (!f) return m.c != null ? m.c : m.so;
    if (f.t === 'hour') return Math.max(0, all - f.v * 2);
    if (f.t === 'half') return Math.ceil(all / 2);
    var t = Math.min(all, f.cu); return all - t + t * f.pay;   // ticket：券を安く買って使う
  }
  function yen(m) { return (m.lo != null ? fmt(m.lo) + '〜' : '') + fmt(cost(m)); }
  function range(m) { var a = m.b[0][0], z = m.b[m.b.length - 1][1]; return a === z ? AGE[a] : AGE[a].replace(/〜.*$/, '') + '〜' + (z === 6 ? '小学6年生' : AGE[z].replace(/^.*〜/, '')); }

  function rows(m, j) {
    var r = [['対象', range(m)]];
    if (j.cap) r.push(['使える量', j.cap]);
    r.push(['使える日', m.d != null ? DAY[m.d] : '公式ページで確認']);
    if (m.t) r.push(['時間', m.t]);
    if (m.h) r.push(['保護者', HOME[m.h]]);
    return '<ul class="fc-list">' + r.map(function (x) { return '<li><span>' + x[0] + '</span><b>' + esc(x[1]) + '</b></li>'; }).join('') + '</ul>';
  }
  function tel(m) { return '<a class="btn ghost" href="tel:' + m.tel.replace(/\D/g, '') + '">電話で聞く ' + esc(m.tel) + '</a>'; }

  function ansCard(r) {
    var m = r.m, j = r.j, can = j.c !== 'no';
    var h = '<div class="card ans ' + j.c + '"><div class="ans-head">' + wx(j.c) + '<h2>' + esc(m.nm) + '「' + esc(m.sv) + '」は、' + AGE[S.a] + 'なら' + LABEL[j.c] + '</h2></div>';
    if (j.why) h += '<p class="ans-why"><b>使える条件：</b>' + esc(j.why) + '</p>';
    if (m.chg) h += CHG;
    if (can) {
      h += m.big ? '<p class="big">' + esc(m.big) + '</p>' : '<div class="yen two"><div class="hot"><span>2時間の負担</span><b>' + yen(m) + '</b><small>円</small></div><div><span>補助がないと</span><b>' + fmt(S.p * 2) + '</b><small>円</small></div></div>';
      if (m.cn) h += '<p class="ans-why">' + esc(m.cn) + '。</p>';
      h += rows(m, j) + (m.note ? '<p class="ans-why">' + esc(m.note) + '</p>' : '');
    } else h += '<p class="ans-why">対象は「' + esc(range(m)) + '」です。</p>';
    return h + '<div class="ans-btns"><a class="btn ' + (can ? 'call' : 'ghost') + '" href="' + esc(safe(m.url)) + '" rel="noopener" target="_blank">公式ページで申し込み方を見る</a>' +
      (can ? m.tel ? tel(m) : '' : '<a class="btn call" href="#way">ほかの頼み先を見る</a>') + '</div><p class="fine">' + dday(m.ck) + 'に公式ページを確認しました。</p></div>';
  }
  function answer() {
    if (!S.m) { $('ans').innerHTML = ''; return; }
    if (S.m === '-') {
      $('ans').innerHTML = '<div class="card ans"><div class="ans-head"><h2>制度がまだ見つかっていない地域です</h2></div><p class="ans-why">ないと決まったわけではありません。市区町村の子育ての窓口に「家事を手伝ってもらえる制度はありますか」と聞いてみてください。「産前産後ヘルパー」「子育て世帯訪問支援」という名前のことが多いです。</p><div class="ans-btns"><a class="btn call" href="#way">ほかの頼み先を見る</a></div></div>'; return;
    }
    var rs = D.list.filter(function (m) { return key(m) === S.m; }).map(function (m) { return { m: m, j: judge(m) }; }).sort(function (a, b) { return O[a.j.c] - O[b.j.c] || cost(a.m) - cost(b.m); });
    var hit = rs.filter(function (r) { return r.j.c !== 'no'; });
    $('ans').innerHTML = (hit.length ? hit : rs).map(ansCard).join('');
  }

  function card(r) {
    var m = r.m, j = r.j;
    return '<article class="fc ' + j.c + '"><div class="fc-top"><span class="fc-wx">' + wx(j.c) + LABEL[j.c] + '</span><span class="asof">' + dday(m.ck).replace(/^\d+年/, '') + '確認</span></div>' +
      '<div class="fc-head"><h3 class="fc-name">' + esc(m.nm) + '</h3><a class="fc-web" href="' + esc(safe(m.url)) + '" rel="noopener" target="_blank" aria-label="' + esc(m.nm + ' ' + m.sv) + 'の公式ページ">公式ページ</a></div><div class="fc-sub">' + esc(m.pref) + '・' + esc(m.sv) + '</div>' +
      (j.why ? '<p class="fc-note"><b>使える条件：</b>' + esc(j.why) + '</p>' : '') +
      '<p class="price">' + (m.big ? '<b class="txt">' + esc(m.big) + '</b>' : '<span>2時間の負担</span><b>' + yen(m) + '<small> 円</small></b>') + '</p>' + (m.cn ? '<p class="fc-note" style="margin-top:2px">' + esc(m.cn) + '</p>' : '') +
      rows(m, j) + (m.note ? '<p class="fc-note">' + esc(m.note) + '</p>' : '') + (m.chg ? CHG : '') + (m.tel ? '<div class="fc-actions">' + tel(m) + '</div>' : '') + '</article>';
  }

  function render() {
    var n = { ok: 0, cond: 0, no: 0 };
    var xs = D.list.map(function (m, i) { var j = judge(m); n[j.c]++; return { m: m, j: j, i: i, c: cost(m) }; });
    xs.sort(function (a, b) { return O[a.j.c] - O[b.j.c] || a.c - b.c || a.i - b.i; });
    xs = xs.filter(function (r) { return (!S.ok || r.j.c !== 'no') && (!S.sun || r.m.d === 2) && (!S.pf || r.m.pref === S.pf); });
    $('sOk').textContent = n.ok; $('sCond').textContent = n.cond; $('sNo').textContent = n.no; $('hit').textContent = xs.length; $('cond').textContent = 'いちばん下の子が「' + AGE[S.a] + '」の場合';
    $('tOk').setAttribute('aria-pressed', S.ok); $('tSun').setAttribute('aria-pressed', S.sun);
    var top = S.all || xs.length <= 14 ? xs : xs.slice(0, 12);
    $('list').innerHTML = top.length ? top.map(card).join('') : '<div class="empty">あてはまる制度が、まだ見つかっていません。<br>しぼり込みを外すか、<a href="#way">ほかの頼み先</a>をご覧ください。</div>';
    $('more').hidden = top.length === xs.length; $('more').textContent = 'ほかの' + (xs.length - top.length) + '制度も見る';
    answer();
    var h = new URLSearchParams(); if (S.m) h.set('m', S.m); if (S.a !== 1) h.set('a', S.a);
    history.replaceState(null, '', h.toString() ? '#' + h : location.pathname + location.search);
  }
  // 年齢ごとに、使える制度の数を棒で見せる
  function ages() {
    var keep = S.a, N = D.list.length;
    $('ageL').innerHTML = AGE.map(function (t, i) {
      S.a = i; var n = { ok: 0, cond: 0, no: 0 }; D.list.forEach(function (m) { n[judge(m).c]++; });
      return '<li><b>' + t + '</b><i aria-hidden="true"><em style="width:' + n.ok / N * 100 + '%"></em><u style="width:' + n.cond / N * 100 + '%"></u></i><span>' + n.ok + '制度・条件つき' + n.cond + '</span></li>';
    }).join('');
    S.a = keep;
  }
  function readHash() {
    var h = new URLSearchParams(location.hash.slice(1)), a = h.get('a'), m = h.get('m');
    S.m = m === '-' || D.list.some(function (x) { return key(x) === m; }) ? m : ''; S.a = /^[0-6]$/.test(a || '') ? +a : 1;
    $('muni').value = S.m; $('age').value = S.a;
  }
  function on(id, ev, f) { $(id).addEventListener(ev, function () { f(this); render(); }); }

  fetch('data/kaji.json').then(function (r) { return r.json(); }).then(function (d) {
    var ps = [], seen = {}; D = d;
    d.list.forEach(function (m) { if (ps.indexOf(m.pref) < 0) ps.push(m.pref); });
    $('muni').innerHTML = '<option value="">選んでください</option>' + ps.map(function (p) {
      return '<optgroup label="' + p + '">' + d.list.filter(function (m) { if (m.pref !== p || seen[key(m)]) return false; seen[key(m)] = 1; return true; }).map(function (m) { return '<option value="' + esc(key(m)) + '">' + esc(m.nm) + '</option>'; }).join('') + '</optgroup>';
    }).join('') + '<option value="-">ここにない市区町村</option>';
    $('pref').innerHTML = '<option value="">すべて</option>' + ps.map(function (p) { return '<option>' + p + '</option>'; }).join('');
    $('age').innerHTML = AGE.map(function (t, i) { return '<option value="' + i + '">' + t + '</option>'; }).join('');
    $('nMuni').textContent = Object.keys(seen).length; $('nAll').textContent = d.list.length; $('loading').hidden = true; $('asof').textContent = dday(d.asof);
    $('srcs').innerHTML = '<ul>' + d.list.map(function (m) { return '<li>' + esc(m.nm + ' ' + m.sv) + ' <a href="' + esc(safe(m.url)) + '" rel="noopener" target="_blank">公式ページ</a></li>'; }).join('') + '</ul>'; $('srcN').textContent = '（' + d.list.length + '件）';
    readHash(); ages();
    on('muni', 'change', function (e) { S.m = e.value; }); on('age', 'change', function (e) { S.a = +e.value; S.all = false; }); on('pref', 'change', function (e) { S.pf = e.value; S.all = false; });
    on('price', 'input', function (e) { S.p = Math.min(20000, Math.max(0, Math.round(+e.value) || 0)); });
    on('tOk', 'click', function () { S.ok = !S.ok; S.all = false; }); on('tSun', 'click', function () { S.sun = !S.sun; S.all = false; }); on('more', 'click', function () { S.all = true; });
    window.addEventListener('hashchange', function () { if (location.hash && location.hash.indexOf('=') < 0) return; readHash(); render(); });   // #way などの飛び先は無視
    render();
  }).catch(function () { $('loading').textContent = '読み込みに失敗しました。時間をおいて再度お試しください。'; });
})();
