// シッター補助くらべ。東京は区市ごと、ほかの府県は制度ごとに出す。data/sitter.json（scripts/sitter_build.py が作る）を読み、条件に合うかと自己負担を計算して並べる
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fmt = function (n) { return Math.round(n).toLocaleString('ja-JP'); };
  var TOPS = /^https:\/\/www\.(city\.fukuoka\.lg\.jp|nishi\.or\.jp)\/./;   // 規約により、リンク先を市のトップページにする市（scripts/toplink.py と同じ）
  var safe = function (u) { u = u || ''; var t = TOPS.exec(u); return t ? 'https://www.' + t[1] + '/' : /^https?:\/\//.test(u) ? u : '#'; };
  var D = null, S = { pf: '東京都', m: '', a: 0, w: '', s: '', p: 3000, h: 8, t: 4, ok: false, sm: '', all: false, more: false };
  var SH = null;
  var PREF = '北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県'.split(' ');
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
        '<li>' + (/市$/.test(m.nm) ? '市' : '区') + 'に申請します。2026年度分の最後の締め切りは<b>' + dday(m.dl) + '</b>。期間ごとに早い締め切りを決めている所もあります。</li></ol>' +
        '<div class="ans-btns"><a class="btn call" href="' + esc(safe(m.url)) + '" rel="noopener" target="_blank">' + esc(m.nm) + 'の公式ページ</a><a class="btn ghost" href="#shops">頼める事業者を見る</a></div>' +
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

  // 東京都のほか：1回（S.t 時間）使ったときの補助の額
  function once(f) {
    var p = S.p, t = S.t, all = p * t, s;
    if (f.t === 'flat') return Math.max(0, all - f.v * t);
    if (f.t === 'fix') s = all > f.over ? f.v : 0;
    else s = t * (f.t === 'half' ? Math.min(p / 2, f.ch || 1e9) : f.t === 'hour' ? Math.min(p, f.v) : Math.min(Math.max(0, p - f.v), f.cap));
    return Math.floor(Math.min(s, f.cu || 1e9, f.cy || 1e9));
  }
  function judgeZ(z) {
    for (var i = 0; i < z.r.length; i++) if (S.a >= z.r[i][0] && S.a <= z.r[i][1]) return z.r[i][2] ? { c: 'cond', why: z.r[i][2] } : { c: 'ok' };
    return { c: 'no' };
  }
  function cardZ(r) {
    var z = r.z, j = r.j, all = S.p * S.t, big = '';
    if (j.c !== 'no') big = z.f ? '<div class="yen two"><div class="hot"><span>1回' + S.t + '時間の負担</span><b>' + fmt(all - r.sub) + '</b><small>円</small></div><div><span>補助がないと</span><b>' + fmt(all) + '</b><small>円</small></div></div>' : '<p class="big">' + esc(z.big) + '</p>';
    return '<article class="fc ' + j.c + '"><div class="fc-top"><span class="fc-wx">' + wx(j.c) + LABEL[j.c] + '</span><span class="asof">' + dday(z.ck).replace(/^\d+年/, '') + '確認</span></div>' +
      '<div class="fc-head"><h3 class="fc-name">' + esc(z.nm) + '</h3><a class="fc-web" href="' + esc(safe(z.url)) + '" rel="noopener" target="_blank" aria-label="' + esc(z.nm) + 'の公式ページ">公式ページ</a></div><div class="fc-tags"><span>' + esc(z.kind) + '</span></div>' +
      (j.why ? '<p class="fc-note">使える条件：' + esc(j.why) + '</p>' : '') + big + '<ul class="fc-list">' + z.rows.map(function (x) { return '<li><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></li>'; }).join('') + '</ul>' +
      (z.note ? '<p class="fc-note">' + esc(z.note) + '</p>' : '') + (z.more ? '<p class="fc-note links">' + z.more.map(function (x) { return '<a href="' + esc(safe(x[1])) + '" rel="noopener" target="_blank">' + esc(x[0]) + '</a>'; }).join('') + '</p>' : '') +
      (z.chg ? '<p class="fc-note chg">公式ページの内容が変わったようです。公式ページで確かめてください。</p>' : '') + '<div class="fc-actions"><a class="btn ghost" href="tel:' + z.tel.replace(/\D/g, '') + '">電話で聞く ' + esc(z.tel) + '</a></div></article>';
  }
  function mine() {
    var O = { ok: 0, cond: 1, no: 2 }, xs = D.zen.filter(function (z) { return z.pref === S.pf; }).map(function (z, i) { return { z: z, j: judgeZ(z), i: i, sub: z.f ? once(z.f) : 0 }; });
    xs.sort(function (a, b) { return O[a.j.c] - O[b.j.c] || b.sub - a.sub || a.i - b.i; });
    $('mineT').textContent = S.pf + 'の補助'; $('mineC').textContent = xs.length ? AGE[S.a] + '・1時間' + fmt(S.p) + '円を1回' + S.t + '時間の場合' : '';
    $('mineL').innerHTML = xs.length ? '<div class="cards">' + xs.map(cardZ).join('') + '</div><p class="q-sub">対象になる事業者は、制度ごとに決まっています。使ったら、領収書と利用の明細をもらってください。ここにない市町村にも、制度があるかもしれません。</p>'
      : '<div class="card"><h3 class="none">' + esc(S.pf) + 'では、補助がまだ見つかっていません</h3><p class="ans-why">自治体の公式ページを' + dday(D.zasof) + 'に調べた範囲です。ないと決まったわけではないので、市区町村の子育ての窓口に「ベビーシッター代の補助はありますか」と聞いてみてください。</p><p class="ans-why">国の制度なら、' + esc(S.pf) + 'でも使えることがあります。</p><div class="ans-btns"><a class="btn call" href="#other">国の制度を見る</a></div></div>';
  }
  function zenList() {
    $('zenL').innerHTML = PREF.filter(function (p) { return D.zen.some(function (z) { return z.pref === p; }); }).map(function (p) {
      return '<li><button type="button" class="chip-btn" data-p="' + p + '" aria-pressed="' + (S.pf === p) + '">' + p + '</button><span>' + D.zen.filter(function (z) { return z.pref === p; }).map(function (z) { return esc(z.nm) + (/制度$/.test(z.kind) ? '' : '<small>（' + esc(z.kind) + '）</small>'); }).join('、') + '</span></li>';
    }).join('');
  }

  // 頼める事業者。個人のシッターは人数だけ（氏名と連絡先は県の一覧にある）
  function shops() {
    if (!SH) return;
    var g = SH.prefs[S.pf], xs = g ? g.list : [], ind = g ? g.ind : [], ms = [], n = '';
    xs.concat(ind).forEach(function (s) { (s.m || []).forEach(function (m) { if (ms.indexOf(m) < 0) ms.push(m); }); });
    if (ms.indexOf(S.sm) < 0) S.sm = '';
    $('shopBox').hidden = ms.length < 2;
    $('shopM').innerHTML = '<option value="">すべて</option>' + ms.map(function (m) { return '<option' + (m === S.sm ? ' selected' : '') + '>' + esc(m) + '</option>'; }).join('');
    var hit = function (s) { return !S.sm || (s.m || []).indexOf(S.sm) >= 0; };
    xs = xs.filter(hit); ind = ind.filter(hit);
    var top = S.all || xs.length <= 10 ? xs : xs.slice(0, 8);
    $('shopC').textContent = g ? (xs.length ? xs.length + '事業者' : '') + (xs.length && ind.length ? '・' : '') + (ind.length ? '個人 ' + ind.length + '人' : '') + '（' + dday(g.ck).replace(/^\d+年/, '') + '確認）' : '';
    $('shopL').innerHTML = top.map(function (s) {
      var t = (s.p ? ['<span class="hot">1時間 ' + fmt(s.p) + '円</span>'] : []).concat((s.tags || []).map(function (x) { return '<span>' + esc(x) + '</span>'; }));
      var m = s.m && ms.length > 1 ? (s.m.length === ms.length ? '県内すべての市町村' : s.m.length > 6 ? s.m.slice(0, 5).join('・') + ' ほか' + (s.m.length - 5) + '市町村' : s.m.join('・')) : '';
      return '<li class="card"><h3>' + esc(s.n) + '</h3>' + (t.length ? '<div class="fc-tags">' + t.join('') + '</div>' : '') + (m ? '<p>来てくれる所：' + esc(m) + '</p>' : '') + (s.note ? '<p>' + esc(s.note) + '</p>' : '') +
        '<div class="go">' + (s.tel ? '<a class="btn ghost" href="tel:' + s.tel.replace(/\D/g, '') + '">' + esc(s.tel) + '</a>' : '') + (s.url ? '<a class="btn call" href="' + esc(safe(s.url)) + '" rel="noopener" target="_blank" aria-label="' + esc(s.n) + (s.doc ? 'の紹介（県の資料）' : 'のWebサイト') + '">' + (s.doc ? '紹介と連絡先（県）' : 'Webサイト') + '</a>' : '') +
        (!s.tel && !s.url ? '<a class="btn ghost" href="https://www.pref.fukui.lg.jp/doc/kodomo/sumizumi_shimachi.html" rel="noopener" target="_blank">市町の窓口で聞く</a>' : '') + '</div></li>';
    }).join('');
    $('shopMore').hidden = top.length === xs.length; $('shopMore').textContent = 'ほかの' + (xs.length - top.length) + '事業者も見る';
    if (ind.length) {
      var c = {}, ps = ind.filter(function (s) { return s.p; }).map(function (s) { return s.p; }), one = ind.every(function (s) { return s.m.length === 1; });
      ind.forEach(function (s) { c[s.m[0]] = (c[s.m[0]] || 0) + 1; });
      n += '<div class="card ind"><h3>個人のシッターが' + ind.length + '人います</h3><p>' + (one && !S.sm ? Object.keys(c).map(function (k) { return esc(k) + ' ' + c[k] + '人'; }).join('、') + '。' : '') + (ps.length ? '1時間' + fmt(Math.min.apply(null, ps)) + '〜' + fmt(Math.max.apply(null, ps)) + '円です。' : '') +
        '名前と連絡先は、県の一覧で見られます。</p><div class="go"><a class="btn call" href="' + esc(safe(g.url)) + '" rel="noopener" target="_blank">県の一覧を見る（PDF）</a></div></div>';
    }
    if (g && !xs.length && !ind.length) n += '<p class="q-sub">' + esc(S.sm) + 'に来てくれる事業者は、一覧にありません。</p>';
    if (g) n += '<p class="q-sub">出典：<a href="' + esc(safe(g.page)) + '" rel="noopener" target="_blank">' + esc(g.src) + '</a>。並びは一覧の順で、おすすめの順ではありません。</p>';
    if (S.pf !== '東京都') {
      var mo = SH.more[S.pf] || [];
      n += '<div class="card ind"><h3>' + (g ? 'ほかの市町村にお住まいの方' : esc(S.pf) + 'の一覧は、まだ載せていません') + '</h3><p>次の公式の一覧からも探せます。</p><ul>' + mo.map(function (x) { return '<li><a href="' + esc(safe(x[1])) + '" rel="noopener" target="_blank">' + esc(x[0]) + 'に届け出のあるシッター</a></li>'; }).join('') +
        '<li><a href="https://bs-ticket.jp/babysitter2026/handling_company_list/" rel="noopener" target="_blank">国の割引券が使える事業者（全国）</a></li></ul></div>';
    }
    $('shopN').innerHTML = n;
  }

  function render() {
    shops();
    var tk = S.pf === '東京都';
    document.querySelectorAll('.tk').forEach(function (e) { e.hidden = !tk; }); document.querySelectorAll('.zk').forEach(function (e) { e.hidden = tk; });
    $('mine').hidden = tk; zenList();
    if (tk) tokyo(); else { $('sitBox').hidden = true; $('ans').hidden = true; mine(); }
    var h = new URLSearchParams(); if (!tk) h.set('p', S.pf); if (tk && S.m) h.set('m', S.m); if (S.a) h.set('a', S.a); if (tk && S.w) h.set('w', S.w); if (tk && S.a && S.s) h.set('s', S.s);
    history.replaceState(null, '', h.toString() ? '#' + h : location.pathname + location.search);
  }
  function tokyo() {
    var O = { ok: 0, cond: 1, no: 2 }, n = { ok: 0, cond: 0, no: 0 };
    var xs = D.munis.map(function (m, i) { var j = judge(m); n[j.c]++; return { m: m, j: j, i: i, sub: year(m).sub }; });
    xs.sort(function (a, b) { return O[a.j.c] - O[b.j.c] || b.sub - a.sub || b.m.g[1] - a.m.g[1] || a.i - b.i; });
    if (S.ok) xs = xs.filter(function (r) { return r.j.c !== 'no'; });
    $('sitBox').hidden = S.a === 0; $('tOk').setAttribute('aria-pressed', S.ok);
    $('sOk').textContent = n.ok; $('sCond').textContent = n.cond; $('sNo').textContent = n.no; $('hit').textContent = xs.length;
    $('cond').textContent = AGE[S.a] + (S.w ? '・' + WHO[S.w] : '') + (S.a && S.s ? '・' + { sick: '病気のとき', gaku: '学童に入れなかったとき' }[S.s] : '') + '・1時間' + fmt(S.p) + '円・月' + S.h + '時間の場合';
    var top = S.more || xs.length <= 14 ? xs : xs.slice(0, 12);
    $('list').innerHTML = top.map(card).join('');
    $('more').hidden = top.length === xs.length; $('more').textContent = 'ほかの' + (xs.length - top.length) + '区市も見る';
    answer();
  }
  function readHash() {
    var h = new URLSearchParams(location.hash.slice(1)), a = +h.get('a');
    S.pf = PREF.indexOf(h.get('p')) >= 0 ? h.get('p') : '東京都';
    S.m = D.munis.some(function (m) { return m.nm === h.get('m'); }) ? h.get('m') : ''; S.a = a >= 1 && a <= 6 ? Math.floor(a) : 0;
    S.w = WHO[h.get('w')] ? h.get('w') : ''; S.s = /^(sick|gaku)$/.test(h.get('s')) ? h.get('s') : '';
    $('pref').value = S.pf; $('muni').value = S.m; $('age').value = S.a; $('who').value = S.w; $('sit').value = S.s;
  }
  function on(id, ev, f) { $(id).addEventListener(ev, function () { f(this); render(); }); }

  fetch('data/sitter.json').then(function (r) { return r.json(); }).then(function (d) {
    D = d;
    $('pref').innerHTML = PREF.map(function (p) { return '<option>' + p + '</option>'; }).join('');
    $('muni').innerHTML = '<option value="">選んでください</option>' + d.munis.map(function (m) { return '<option>' + esc(m.nm) + '</option>'; }).join('');
    $('age').innerHTML = AGE.map(function (t, i) { return '<option value="' + i + '">' + t + '</option>'; }).join('');
    $('nMuni').textContent = d.munis.length; $('loading').hidden = true; $('zasof').textContent = dday(d.zasof);
    $('nPref').textContent = PREF.filter(function (p) { return d.zen.some(function (z) { return z.pref === p; }); }).length;
    $('srcs').innerHTML = '<ul>' + d.munis.map(function (m) { return '<li>' + esc(m.nm) + ' <a href="' + esc(safe(m.url)) + '" rel="noopener" target="_blank">公式ページ</a></li>'; }).join('') + '<li>東京都福祉局 <a href="' + esc(safe(d.tokyo)) + '" rel="noopener" target="_blank">ベビーシッター利用支援事業（一時預かり利用支援）</a></li>' + d.zen.map(function (z) { return '<li>' + esc((z.nm.indexOf(z.pref) ? z.pref : '') + z.nm) + ' <a href="' + esc(safe(z.url)) + '" rel="noopener" target="_blank">公式ページ</a></li>'; }).join('') + '</ul>';
    $('srcN').textContent = '（' + (d.munis.length + 1 + d.zen.length) + '件）';
    readHash();
    on('pref', 'change', function (e) { S.pf = e.value; S.all = false; }); on('shopM', 'change', function (e) { S.sm = e.value; }); on('shopMore', 'click', function () { S.all = true; }); on('once', 'input', function (e) { S.t = Math.min(24, Math.max(1, Math.round(+e.value) || 1)); });
    $('zenL').addEventListener('click', function (ev) { var b = ev.target.closest('[data-p]'); if (!b) return; S.pf = b.dataset.p; S.all = false; $('pref').value = S.pf; render(); $('mine').scrollIntoView({ block: 'start' }); });
    on('muni', 'change', function (e) { S.m = e.value; }); on('age', 'change', function (e) { S.a = +e.value; }); on('who', 'change', function (e) { S.w = e.value; }); on('sit', 'change', function (e) { S.s = e.value; });
    on('price', 'input', function (e) { S.p = Math.min(20000, Math.max(0, Math.round(+e.value) || 0)); }); on('hours', 'input', function (e) { S.h = Math.min(200, Math.max(1, Math.round(+e.value) || 1)); });
    on('tOk', 'click', function () { S.ok = !S.ok; S.more = false; }); on('more', 'click', function () { S.more = true; });
    window.addEventListener('hashchange', function () { if (location.hash && location.hash.indexOf('=') < 0) return; readHash(); render(); });   // #guide などの飛び先は無視
    render();
    fetch('data/shops.json').then(function (r) { return r.json(); }).then(function (s) { SH = s; shops(); }).catch(function () { $('shops').hidden = true; });
    fetch('../gakudo/data/gakudo.json').then(function (r) { return r.json(); }).then(function (g) { g.munis.forEach(function (m) { if (m.pref === '東京都') GAKUDO[m.muni] = m.key; }); answer(); }).catch(function () {});
  }).catch(function () { $('loading').textContent = '読み込みに失敗しました。時間をおいて再度お試しください。'; });
})();
