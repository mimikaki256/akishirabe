// 広告（PR）の枠。ads.json の、ページの種類（data-ad）に広告が1件もないあいだは、何も表示しない
// 広告の画像・文字・計測用の画像は、広告会社（A8.net）のコードのとおりに出す。大きさや文字を変えるのは規約で禁止されている
(function () {
  'use strict';
  var box = document.getElementById('pr'), me = document.currentScript.src, A = null, done = false;
  if (!box) return;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ok = function (u) { return /^https:\/\/(\w+\.)*a8\.net\//.test(u || ''); };
  function item(x) {
    var pic = ok(x.img), a = '<a href="' + esc(x.url) + '" rel="sponsored nofollow noopener" target="_blank"' + (pic ? ' class="pic" aria-label="' + esc(x.name) + '（広告）"' : '') + '>';
    return '<li>' + a + (pic ? '<img border="0" width="' + (+x.w) + '" height="' + (+x.h) + '" alt="" src="' + esc(x.img) + '">' : esc(x.text)) + '</a>' +
      (ok(x.count) ? '<img class="count" border="0" width="1" height="1" src="' + esc(x.count) + '" alt="">' : '') +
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
  fetch(new URL('ads.json', me)).then(function (r) { return r.json(); }).then(function (d) {
    A = d[box.getAttribute('data-ad')];
    if (!A) return;
    A.items = A.items.filter(function (x) { return ok(x.url); });
    if (!A.items.length) return;
    show();
    document.addEventListener('change', function () { setTimeout(show, 0); });
    window.addEventListener('hashchange', show);
  }).catch(function () {});
})();
