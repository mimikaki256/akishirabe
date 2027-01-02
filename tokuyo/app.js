// 特養 入りやすさマップ — 本番用（依存ライブラリなし）
// データ: data/index.json（全国の目次）と data/pref/<県コード>.json（県ごと、選んだときに読む）
// 老健（介護老人保健施設）: 目次の kinds.roken と data/roken/<県コード>.json。認知症グループホーム: kinds.gh と data/gh/。画面上の「特養／老健／グループホーム」で切り替える
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var PAGE = 40;
  var S = { index: null, kind: 'tokuyo', pc: '11', city: '', q: '', sort: 'ease', pubOnly: false, vacOnly: false, ssOnly: false, hideLocal: false, limit: PAGE, err: false, loading: true };
  var cache = {};
  var CATS = ['空きあり', '待ち少なめ', '待ち中くらい', '待ち多め', '公表なし'];
  var KIND = {
    tokuyo: { name: '特養', vu: '床', cu: '床', note: '特別養護老人ホーム。介護を受けながら長く暮らす施設です（原則 要介護3以上）。' },
    roken: { name: '老健', vu: '床', cu: '床', note: '介護老人保健施設。退院後などに、リハビリをして家に戻ることをめざす施設です（要介護1以上）。入所は3か月ごとに見直すのが基本で、特養の順番を待つ間に使う人も多くいます。' },
    gh: { name: 'グループホーム', vu: '室', cu: '人', note: '認知症の方が、5〜9人の少人数で、職員の手助けを受けながら家庭的に暮らす住まいです（認知症の診断があり、要支援2以上）。原則、その市区町村に住んでいる方だけが入れます。空室や入居待ちの人数を公表しているのは、いまは札幌市・北九州市・岡山市・世田谷区・松戸市など{n}の地域だけです。' }
  };
  // いま選んでいる種類の目次（全国の施設数と都道府県の一覧）
  function kidx() { var i = S.index; return S.kind !== 'tokuyo' && i.kinds && i.kinds[S.kind] ? i.kinds[S.kind] : i; }
  function ckey(pc) { return S.kind + ':' + pc; }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Number(n).toLocaleString('ja-JP'); }
  function ratio(x) { return x.src && !x.old && x.w != null && x.cap ? x.w / x.cap : null; }
  function cat(x) { if (!x.src) return 4; if (x.v > 0 || x.vm) return 0; var r = ratio(x); if (r == null) return 4; if (r < 0.3) return 1; if (r < 1) return 2; return 3; }
  // 空きの数がなく「今月の見通し」の印だけの自治体（岐阜市。x.ol）。build_area.py の OL と同じ
  var OL = { '○': ['受付可', '入所可'], '△': ['受付可', '入所困難'], '×': ['受付困難', '入所困難'] };
  function olm(x) { return +x.asof.slice(5, 7) + '月の見通し'; }
  function vnone(x) { return (x.old ? x.ovm : x.vm) === 0; }   // 資料が「空きなし」の印だけ（数の公表なし）。「0床」と書かない。build_area.py の vnone と同じ
  function hasNum(x) { return !!x.src && (x.w != null || x.v != null || !!x.vm || !!x.old); }
  // 公表の時点が days 日以上前か。1年以上前の数字は、空き（v・vm）から外して別に持つ（build_area.py の past・czip と同じ決まり）
  function past(x, days) { var t = new Date(); t.setDate(t.getDate() - days); var p = function (n) { return (n < 10 ? '0' : '') + n; }, d = x.asof || ''; return !!d && d < (t.getFullYear() + '-' + p(t.getMonth() + 1) + '-' + p(t.getDate())).slice(0, d.length); }
  function aged(x) { if (hasNum(x) && past(x, 365)) { x.old = 1; x.ov = x.v; x.ovm = x.vm; x.v = null; x.vm = null; } return x; }
  // 施設ごとの結果を、ふだんの言葉で1〜2行にする
  function verdict(x, SRC) {
    var c = cat(x), w = x.w, v = x.v, cap = x.cap, U = KIND[S.kind].vu, CU = KIND[S.kind].cu;
    var noVacSrc = x.src && v == null && SRC[x.src] && SRC[x.src].noVac;
    var ol = x.ol ? olm(x) + 'は' + x.ol + '（' + OL[x.ol].join('・') + '）' : '';
    if (!x.src) return { c: 4, head: '空き状況は公表されていません', sub: '施設に電話でたずねると教えてもらえます' };
    if (!hasNum(x)) return { c: 4, head: '自治体の一覧に載っていますが、数字の記入がありません', sub: '施設に電話でたずねてください' };
    if (x.old) return { c: 4, head: [vnone(x) ? '空きなし' : x.ov != null ? '空き' + x.ov + U : ol || (x.ovm ? '空きあり' : ''), w != null ? '待っている人' + w + '人' : ''].filter(Boolean).join('・') + '（1年以上前の数字）', sub: 'いまの空きは、施設に電話でたずねてください' };
    if (c === 0 && past(x, 120)) return { c: 0, head: (v ? v + U + ' あいていました' : ol || '空きがありました') + '（4か月以上前の数字）', sub: 'まず電話で、いまも空いているか確認しましょう' };
    if (c === 0) return { c: 0, head: v == null ? ol || 'いま空きがあります（' + U + '数の公表なし）' : 'いま ' + v + U + ' あいています', sub: 'まず電話で、申し込めるか・いつ入れるかを確認しましょう' + (w != null ? '（申し込んで待っている人 ' + w + '人）' : '') };
    if (w == null) return { c: 4, head: vnone(x) ? 'いま空きはありません' : v === 0 ? 'いま空きはありません（0' + U + '）' : '待っている人数は公表されていません', sub: '施設に電話でたずねてください' };
    if (!cap) return { c: 4, head: w + '人が入所を待っています', sub: '定員がわからないため、待ちの多さは判断できません' };
    var sub = c === 1 ? '定員に比べて待っている人は少なめです' : c === 2 ? '定員より少ない人数が待っています' : '定員を超える人数が待っています。ほかの施設にも申し込むと安心です';
    return { c: c, head: '定員 ' + cap + CU + ' に、' + w + '人が待っています' + (noVacSrc ? '' : (vnone(x) ? '（空きなし）' : v === 0 ? '（空き0' + U + '）' : ol ? '（見通し' + x.ol + ' ' + OL[x.ol][1] + '）' : '')), sub: sub };
  }
  function md(d) { var p = d.split('-'); return +p[1] + '/' + +p[2]; }
  function ssInfo(sm, sd) {
    // ショートステイの日ごとの空き。sm=開始日（YYYY-MM-DD）か月（YYYY-MM、1日から）、sd=1日1文字（o=空きあり x=なし -=記入なし）。
    // 今日より前の日は出さない。全部過ぎていたら null（カードに出さない）
    var p = sm.split('-'), y = +p[0], m = +p[1] - 1, d = p[2] ? +p[2] : 1;
    var t = new Date(); t.setHours(0, 0, 0, 0);
    var ds = [];
    for (var i = 0; i < sd.length; i++) { var dt = new Date(y, m, d + i); if (dt >= t) ds.push({ dt: dt, c: sd[i] }); }
    if (!ds.length) return null;
    var one = ds.length === sd.length && ds[0].dt.getMonth() === ds[ds.length - 1].dt.getMonth();
    var lab = function (dt) { return one ? dt.getDate() + '日' : (dt.getMonth() + 1) + '/' + dt.getDate(); };
    var r = [], k = 0, s = ds.map(function (x) { return x.c; }).join('');
    while (k < ds.length) { if (ds[k].c === 'o') { var j = k; while (j + 1 < ds.length && ds[j + 1].c === 'o') j++; r.push(k === j ? lab(ds[k].dt) : lab(ds[k].dt) + '〜' + lab(ds[j].dt)); k = j + 1; } else k++; }
    var per = one ? (ds[0].dt.getMonth() + 1) + '月' : lab(ds[0].dt) + '〜' + lab(ds[ds.length - 1].dt), dash = s.indexOf('-') >= 0;
    if (!r.length) return { t: per + 'は空きのある日はありません' + (dash ? '（記入のない日もあります）' : ''), any: false };
    if (s.indexOf('x') < 0 && !dash) return { t: per + 'は毎日空きがあります', any: true };
    return { t: (one ? per + 'の空きのある日：' : '空きのある日（' + per + '）：') + r.join('、') + (dash ? '（ほかの日は記入なし）' : ''), any: true };
  }
  function ssOf(x) { if (x._ss === undefined) x._ss = x.sd ? ssInfo(x.sm, x.sd) : null; return x._ss; }
  function safeUrl(u) { return /^https?:\/\//.test(u || '') ? u : '#'; }

  // 市だけに入っている施設の、住所に書かれた区（build_area.py の ward_of と同じ決まり）。区を選べばその区に、「市」を選べば区の分も合わせて出す
  function wardOf(x) {
    var c = x.city || '', a = x.addr || '';
    if (!/市$/.test(c) || a.indexOf(c) !== 0) return '';
    var m = /^[^\d\s]{1,4}?区/.exec(a.slice(c.length)); return m ? c + m[0] : '';
  }
  function inCity(x, c) { return x.city === c || wardOf(x) === c || (/市$/.test(c) && (x.city || '').indexOf(c) === 0 && /区$/.test(x.city)); }
  // URL の #pref=11&city=… で状態を共有できるようにする
  function readHash() {
    var h = new URLSearchParams(location.hash.replace(/^#/, ''));
    if (h.get('pref') && /^\d\d$/.test(h.get('pref'))) S.pc = h.get('pref');
    if (h.get('city')) S.city = h.get('city');
    if (h.get('kind') === 'roken' || h.get('kind') === 'gh') S.kind = h.get('kind');
  }
  // ほかのページの「はじめての方へ」から #guide で来たときは、表を出し終えてからその場所へ送る（アドレスを #pref=… に書き換えると着かない）
  var JUMP = /^#(guide|coverage)$/.test(location.hash) ? location.hash.slice(1) : '';
  function writeHash() {
    if (JUMP) { var to = $(JUMP); JUMP = ''; if (to) to.scrollIntoView(); return; }
    var p = new URLSearchParams(); if (S.kind !== 'tokuyo') p.set('kind', S.kind); p.set('pref', S.pc); if (S.city) p.set('city', S.city);
    history.replaceState(null, '', '#' + p.toString());
  }

  function loadPref(pc, keepCity) {
    S.pc = pc; if (!keepCity) S.city = ''; S.limit = PAGE;
    var key = ckey(pc);
    if (cache[key]) { render(); writeHash(); return; }
    var p = kidx().prefs.find(function (x) { return x.pc === pc; });
    if (!p) return;
    S.loading = true; render();
    fetch(p.url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) {
      cache[key] = j.rows.map(function (row) { var o = {}; j.cols.forEach(function (k, i) { o[k] = row[i]; }); return aged(o); });
      S.loading = false; render(); writeHash();
    }).catch(function () { S.loading = false; S.err = true; render(); });
  }

  function render() {
    if (!S.index) return;
    var idx = kidx(), K = KIND[S.kind];
    var prefs = idx.prefs, SRC = S.index.sources || {};
    var cur = prefs.find(function (p) { return p.pc === S.pc; }) || { pref: '', n: 0 };
    var all = cache[ckey(S.pc)] || [];
    var ready = !!cache[ckey(S.pc)] && !S.loading;

    $('natN').textContent = fmt(S.index.total);
    $('kTokuyo').setAttribute('aria-pressed', S.kind === 'tokuyo'); $('kRoken').setAttribute('aria-pressed', S.kind === 'roken'); $('kGh').setAttribute('aria-pressed', S.kind === 'gh');
    $('stVacU').textContent = K.vu; $('stVacK').textContent = S.kind === 'gh' ? '空き部屋の合計' : '空きベッドの合計';
    $('kindNote').textContent = K.note.replace('{n}', Object.keys(SRC).filter(function (k) { return /_gh$/.test(k); }).length);  // グループホームの公表資料の数（1市区町村・広域に1つ）
    $('kindName').textContent = K.name; $('stIco').setAttribute('href', { tokuyo: '#i-home', roken: '#i-walk', gh: '#i-group' }[S.kind]);
    $('tLocal').hidden = S.kind !== 'tokuyo'; if (S.kind !== 'tokuyo') S.hideLocal = false;
    $('prefName').textContent = cur.pref;
    var sel = $('pref'); if (sel.value !== S.pc) sel.value = S.pc;

    // 市区町村
    var cities = []; all.forEach(function (x) { if (x.city && cities.indexOf(x.city) < 0) cities.push(x.city); });
    if (ready && S.city && cities.indexOf(S.city) < 0) S.city = '';  // 読み込み中に消さない（共有URLの市区町村を保つ）
    $('city').innerHTML = '<option value="">すべて</option>' + cities.map(function (c) { return '<option' + (c === S.city ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('');

    var hasVac = all.some(function (x) { return x.v != null || x.vm; });
    $('tVac').hidden = !hasVac; if (!hasVac) S.vacOnly = false;
    var hasSs = all.some(function (x) { return ssOf(x); });
    $('tSs').hidden = !hasSs; if (!hasSs) S.ssOnly = false; $('tSs').setAttribute('aria-pressed', S.ssOnly);
    $('tPub').setAttribute('aria-pressed', S.pubOnly); $('tVac').setAttribute('aria-pressed', S.vacOnly); $('tLocal').setAttribute('aria-pressed', S.hideLocal);

    var q = S.q.trim();
    var list = all.filter(function (x) {
      return (!S.city || inCity(x, S.city)) && (!S.pubOnly || hasNum(x)) && (!S.vacOnly || x.v > 0 || x.vm) && (!S.ssOnly || (ssOf(x) && ssOf(x).any)) && (!S.hideLocal || !x.local) && (!q || ((x.name || '') + (x.addr || '')).indexOf(q) >= 0);
    });
    var V = function (x) { return x.v != null ? x.v : x.vm ? 0.5 : -1; };   // 床数の公表がない「空きあり」は、0床の施設より先に
    var big = 1e9, R = function (x) { var r = ratio(x); return r == null ? big : r; };
    var cmp = {
      ease: function (a, b) { return cat(a) - cat(b) || (cat(a) === 0 ? (b.v || 0) - (a.v || 0) : 0) || R(a) - R(b) || (b.cap || 0) - (a.cap || 0); },
      vac: function (a, b) { return V(b) - V(a) || R(a) - R(b); },
      wait: function (a, b) { return R(a) - R(b) || V(b) - V(a); },
      cap: function (a, b) { return (b.cap || 0) - (a.cap || 0); }
    }[S.sort];
    list = list.slice().sort(cmp);

    var pub = all.filter(hasNum);
    $('stN').textContent = fmt(all.length || cur.n);
    $('stPub').textContent = fmt(pub.length);
    $('stVacN').textContent = fmt(all.filter(function (x) { return x.v > 0 || x.vm; }).length);
    var vs = all.reduce(function (t, x) { return t + (x.v || 0); }, 0);
    $('stVacSum').textContent = !vs && all.some(function (x) { return x.vm; }) ? '—' : fmt(vs);  // 空きの有無だけで床数の公表がない（北九州市の老健）
    var nd = $('noData'); nd.hidden = !(ready && pub.length === 0);
    nd.textContent = cur.pref + 'では、' + K.name + 'の施設ごとの空き状況の公表がまだ見つかっていません。施設の一覧（名前・住所・電話・定員）は全部載せています。空き状況は、施設に電話するか、市区町村の介護保険の窓口・地域包括支援センターでたずねるとわかります。';

    $('hitCount').textContent = fmt(list.length);
    $('loading').hidden = ready; $('loading').textContent = S.err ? '読み込みに失敗しました。時間をおいて再度お試しください。' : 'データを読み込んでいます…';
    $('ready').hidden = !ready;

    var dash = '—';
    $('rows').innerHTML = list.slice(0, S.limit).map(function (x) {
      var d = verdict(x, SRC), tel = (x.tel || '').replace(/[^0-9]/g, '');
      var tr = '';
      if (x.pw != null && x.w != null && x.pa) {
        var ago = (x.asof.slice(0, 4) - x.pa.slice(0, 4)) * 12 + (x.asof.slice(5, 7) - x.pa.slice(5, 7)), ym = esc(x.pa.replace('-', '/'));   // 前の記録が1〜3か月前の1回分しかない自治体が多いので、「約1年前」は11〜13か月前のときだけ
        tr = '<div class="trend' + (x.w < x.pw ? ' down' : '') + '">' + (ago > 10 && ago < 14 ? '約1年前（' + ym + '）' : ym + ' の公表') + 'は ' + x.pw + '人' +
          (x.w < x.pw ? ' → 減っています' : x.w > x.pw ? ' → 増えています' : ' → 変わっていません') + '</div>';
      }
      var num = function (label, n, unit) { return '<span>' + label + ' ' + (n != null ? '<b>' + n + '</b>' + unit : '<i>公表なし</i>') + '</span>'; };
      var ss = ssOf(x) ? '<div class="fc-ss"><b>ショートステイ</b> ' + esc(ssOf(x).t) + (x.sa ? '<span class="ss-asof">（' + esc(md(x.sa)) + '時点の公表）</span>' : '') + '</div>' : '';
      var nums = '<div class="fc-nums">' + num('定員', x.cap, K.cu) + (x.src ? (x.ol ? '<span>' + olm(x) + ' <b>' + x.ol + '</b>' + OL[x.ol][1] + '</span>' : x.vm ? '<span>空き <b>あり</b></span>' : vnone(x) ? '<span>空き <b>なし</b></span>' : num('空き', x.old ? x.ov : x.v, K.vu)) + (S.kind === 'gh' && x.w == null ? '' : num('待っている人', x.w, '人')) : '') + '</div>';
      var q = encodeURIComponent((x.name || '') + ' ' + (x.addr || x.city || ''));
      return '<article class="fc c' + d.c + '">' +
        '<div class="fc-top"><span class="fc-cat"><svg class="fl" aria-hidden="true"><use href="#fl-' + d.c + '"/></svg>' + (x.old ? '古い数字' : x.ol === '○' ? '入所可' : d.c === 4 && x.src && x.v === 0 ? '空きなし' : CATS[d.c]) + '</span><span class="asof">' + (x.asof ? esc(x.asof.replace(/-/g, '/')) + ' 時点の公表' : '') + '</span></div>' +
        '<div class="fc-head"><h3 class="fc-name">' + esc(x.name) + '</h3>' + (x.url ? '<a class="fc-web" href="' + esc(safeUrl(x.url)) + '" rel="noopener nofollow" target="_blank" aria-label="' + esc(x.name) + 'のWebサイト">Webサイト</a>' : '') + '</div>' +
        '<div class="fc-verdict">' + esc(d.head) + '</div><div class="fc-sub">' + esc(d.sub) + '</div>' + tr + nums + ss +
        '<div class="fc-meta">' + esc(x.city || '') + (x.addr ? ' ・ ' + esc(x.addr) : '') + '</div>' +
        (x.local ? '<div class="tag-local">地域密着型：原則、その市町村に住んでいる方だけが入れます</div>' : '') +
        '<div class="fc-actions">' + (tel ? '<a class="btn call" href="tel:' + tel + '">電話する ' + esc(x.tel) + '</a>' : '') +
        '<a class="btn ghost" href="https://www.google.com/maps/search/?api=1&amp;query=' + q + '" rel="noopener" target="_blank">地図で見る</a>' + '</div>' +
        '</article>';
    }).join('');
    if (!list.length) $('rows').innerHTML = '<div class="empty">条件に合う施設がありません。しぼり込みを1つ外してみてください。</div>';
    var rest = list.length - S.limit;
    $('more').hidden = rest <= 0; $('more').textContent = 'さらに表示（残り ' + fmt(Math.max(0, rest)) + ' 施設）';

    // 全国の公表状況
    $('cov').innerHTML = prefs.map(function (p) {
      var pct = p.n ? Math.round(p.pub / p.n * 100) : 0;
      return '<button type="button" class="cov" data-pc="' + p.pc + '" aria-pressed="' + (p.pc === S.pc) + '">' +
        '<div class="top"><span>' + esc(p.pref) + '</span><span>' + p.n + '</span></div>' +
        '<div class="bar"><i style="width:' + Math.max(pct, p.pub ? 3 : 0) + '%"></i></div>' +
        '<div class="lab">' + (p.pub ? '空き状況がわかる ' + pct + '%' : 'まだ見つかっていない') + '</div></button>';
    }).join('');
  }

  function renderStatic() {
    var idx = kidx(), SRC = S.index.sources || {};
    $('pref').innerHTML = idx.prefs.map(function (p) { return '<option value="' + p.pc + '">' + esc(p.pref) + '（' + p.n + '施設' + (p.pub ? '・空き状況あり' : '') + '）</option>'; }).join('');
    $('srcN').textContent = '（自治体の資料 ' + Object.keys(SRC).length + '件）';
    $('sources').innerHTML = Object.keys(SRC).sort(function (a, b) { return (SRC[a].kind ? 1 : 0) - (SRC[b].kind ? 1 : 0); }).map(function (k) {
      var s = SRC[k]; return '<div>' + esc(s.label) + '（' + esc(s.asof) + '・' + esc(s.items) + '） ・ <a href="' + esc(safeUrl(s.url)) + '" rel="noopener">公表ページ</a></div>';
    }).join('');
  }

  // 操作
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pc]');
    if (b) { loadPref(b.getAttribute('data-pc')); if (b.classList.contains('cov')) window.scrollTo({ top: $('pref').getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' }); }
  });
  $('pref').addEventListener('change', function (e) { loadPref(e.target.value); });
  $('city').addEventListener('change', function (e) { S.city = e.target.value; S.limit = PAGE; render(); writeHash(); });
  $('q').addEventListener('input', function (e) { S.q = e.target.value; S.limit = PAGE; render(); });
  $('sort').addEventListener('change', function (e) { S.sort = e.target.value; render(); });
  $('tPub').addEventListener('click', function () { S.pubOnly = !S.pubOnly; S.limit = PAGE; render(); });
  $('tVac').addEventListener('click', function () { S.vacOnly = !S.vacOnly; S.limit = PAGE; render(); });
  $('tSs').addEventListener('click', function () { S.ssOnly = !S.ssOnly; S.limit = PAGE; render(); });
  $('tLocal').addEventListener('click', function () { S.hideLocal = !S.hideLocal; S.limit = PAGE; render(); });
  $('more').addEventListener('click', function () { S.limit += PAGE; render(); });
  function setKind(k) {
    if (S.kind === k || !S.index) return;
    if (k !== 'tokuyo' && !(S.index.kinds && S.index.kinds[k])) return;
    S.kind = k; S.sort = 'ease'; $('sort').value = 'ease'; renderStatic(); loadPref(S.pc, true);
  }
  $('kTokuyo').addEventListener('click', function () { setKind('tokuyo'); });
  $('kRoken').addEventListener('click', function () { setKind('roken'); });
  $('kGh').addEventListener('click', function () { setKind('gh'); });

  readHash();
  fetch('data/index.json').then(function (r) { return r.json(); }).then(function (idx) {
    S.index = idx; renderStatic(); loadPref(S.pc, true);
  }).catch(function () { S.err = true; $('loading').textContent = '読み込みに失敗しました。時間をおいて再度お試しください。'; });

  // テスト用（本番でも害はない）
  window.__tokuyo = { state: S, cache: cache, render: render };
})();
