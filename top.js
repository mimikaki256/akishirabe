// トップページ（困りごと総合商社）
(function () {
  'use strict';
  // 以前はここが特養マップだった。#pref=11 などの付いた古いリンクは、新しい場所へ送る
  var old = function () { if (!/^#(kind|pref|city)=/.test(location.hash)) return false; location.replace('tokuyo/' + location.hash); return true; };
  if (old()) return;
  window.addEventListener('hashchange', old);
  var fmt = function (n) { return Number(n).toLocaleString('ja-JP'); };
  var sum = function (ps) { return ps.reduce(function (t, p) { return t + (p.pub || 0); }, 0); };
  fetch('tokuyo/data/index.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (x) {
    document.getElementById('nAll').textContent = fmt(x.total);
    document.getElementById('nPub').textContent = fmt(sum(x.prefs) + sum(x.kinds.roken.prefs) + sum(x.kinds.gh.prefs));
  }).catch(function () {});
  fetch('gakudo/data/gakudo.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (x) {
    document.getElementById('nMuni').textContent = fmt(x.munis.length); document.getElementById('nClub').textContent = fmt(x.rows.length);
  }).catch(function () {});
  fetch('kaji/data/kaji.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (x) {
    var seen = {}; x.list.forEach(function (m) { seen[m.pref + m.nm] = 1; });
    document.getElementById('jMuni').textContent = fmt(Object.keys(seen).length); document.getElementById('jRow').textContent = fmt(x.list.length);
  }).catch(function () {});
  [['caremane/data/caremane.json', 'cMuni', 'cRow'], ['kouei/data/kouei.json', 'kMuni', 'kRow']].forEach(function (t) {
    fetch(t[0]).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (x) {
      document.getElementById(t[1]).textContent = fmt(x.munis.length); document.getElementById(t[2]).textContent = fmt(x.rows.length);
    }).catch(function () {});
  });
})();
