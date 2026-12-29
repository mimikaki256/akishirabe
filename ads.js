// 広告（PR）の枠。ads.json の、ページの種類（data-ad）に広告が1件もないあいだは、何も表示しない
// 広告の画像・文字・計測用の画像は、広告会社（A8.net・バリューコマース）のコードのとおりに出す。大きさや文字を変えるのは規約で禁止されている
(function () {
  'use strict';
  var box = document.getElementById('pr'), me = document.currentScript.src, A = null, done = false;
  if (!box) return;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ok = function (u) { return /^https:\/\/(\w+\.)*(a8\.net|valuecommerce\.com)\//.test(u || ''); };
  // パソコンはバナー（pic）とボタン（文字の広告）、スマホはボタンだけ（2026-12-29 ユーザーの決定）。スマホではバナーを読み込まない
  var wide = window.matchMedia('(min-width: 800px)');
  var count = function (u) { return ok(u) ? '<img class="count" border="0" width="1" height="1" src="' + esc(u) + '" alt="">' : ''; };
  function item(x) {
    var p = x.pic, rel = '" rel="sponsored nofollow noopener" target="_blank"';
    return '<li>' + (wide.matches && p && ok(p.url) && ok(p.img) ? '<a href="' + esc(p.url) + rel + ' class="pic" aria-label="' + esc(x.name) + '（広告）"><img border="0" width="' + (+p.w) + '" height="' + (+p.h) + '" alt="" src="' + esc(p.img) + '"></a>' + count(p.count) : '') +
      '<a href="' + esc(x.url) + rel + '>' + esc(x.text) + '</a>' + count(x.count) +
      '<span><b>' + esc(x.name) + '</b>' + esc(x.note) + '</span></li>';
  }
  function show() {
    // 規約で商用の利用を断っている自治体（off）を選んでいるあいだは、広告を出さない
    var m = new URLSearchParams(location.hash.slice(1)).get('m');
    if ((A.off || []).indexOf(m) >= 0) { box.hidden = true; return; }
    if (!done) {
      box.innerHTML = '<span class="pr-label">PR</span><h2>' + esc(A.title) + '</h2><p>以下は広告です。掲載の有無や順番は、このページの並びや目安には影響しません。' + esc(A.note) + '<a href="' + esc(new URL('about.html#ads', me).href) + '">広告について</a></p><ul>' + A.items.map(item).join('') + '</ul>';
      done = true;
    }
    box.hidden = false;
  }
  // data-in="list" の枠は、結果の一覧（#list）の3件目の後に1行ぶん入れる（2026-12-22 ユーザー指示「目立たなすぎず、出しすぎず」）。
  // 一覧は絞り込みのたびに描き直されるので、そのたびに入れ直す。3件以下なら、もとの場所（一覧の後）に置く
  function place() {
    var list = box.getAttribute('data-in') && document.getElementById(box.getAttribute('data-in'));
    if (!list || !window.MutationObserver) return;
    var home = document.createComment('pr'); box.parentNode.insertBefore(home, box);
    var put = function () {
      var c = [].filter.call(list.children, function (e) { return e !== box; });
      if (c.length > 3) {
        if (box.parentNode !== list || box.previousElementSibling !== c[2]) { box.classList.add('in-list'); list.insertBefore(box, c[3]); }
      } else if (box.parentNode === list || box.previousSibling !== home) { box.classList.remove('in-list'); home.parentNode.insertBefore(box, home.nextSibling); }
    };
    new MutationObserver(put).observe(list, { childList: true });
    put();
  }
  fetch(new URL('ads.json', me)).then(function (r) { return r.json(); }).then(function (d) {
    A = d[box.getAttribute('data-ad')];
    if (!A) return;
    A.items = A.items.filter(function (x) { return ok(x.url) && x.text; });
    if (!A.items.length) return;
    show();
    place();
    document.addEventListener('change', function () { setTimeout(show, 0); });
    window.addEventListener('hashchange', show);
    wide.addEventListener('change', function () { done = false; show(); });
  }).catch(function () {});
})();
