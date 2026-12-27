// 新しいジャンルのページ: 一覧のしぼり込み（名前・空き・年齢・曜日）と、表の並べ替え。JS が動かないときは、元の一覧がそのまま見える
(function () {
  'use strict';
  var main = document.querySelector('main');
  if (!main) return;
  var norm = function (s) { return s.normalize('NFKC').toLowerCase().replace(/[\u30a1-\u30f6]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 96); }).replace(/\s+/g, ''); };
  var all = function (el, q) { return Array.prototype.slice.call(el.querySelectorAll(q)); };
  function make(tag, cls, text) { var x = document.createElement(tag); if (cls) x.className = cls; if (text) x.textContent = text; return x; }

  function bar(before, label, hint) {
    var b = make('div', 'g-tool'), l = make('label', 'g-find'), i = make('input'), n = make('p', 'g-count');
    l.appendChild(make('span', '', label)); i.type = 'search'; i.placeholder = hint; i.autocomplete = 'off'; l.appendChild(i);
    n.setAttribute('role', 'status'); b.appendChild(l); b.appendChild(n); before.parentNode.insertBefore(b, before);
    return { box: b, input: i, count: n };
  }
  function chips(box, before, name, items, pick) {         // 1つだけ選ぶボタンの並び
    var g = make('div', 'g-chips'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', name); g.appendChild(make('span', '', name));
    var bs = items.map(function (t, k) {
      var b = make('button', '', t); b.type = 'button'; b.setAttribute('aria-pressed', k === 0);
      b.addEventListener('click', function () { bs.forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); pick(k); });
      g.appendChild(b); return b;
    });
    box.insertBefore(g, before);
    return bs;
  }

  /* 施設のカード */
  var CARD = '.hk-card, .hd-card, .sk-card, .bj-card';
  var cards = all(main, CARD).map(function (el) {
    var ages = all(el, '.hk-ages td').map(function (d) { return d.classList.contains('ok'); });
    var days = all(el, '.hd-wk > span').map(function (d) { return d.matches('.s-o, .s-t, .s-l'); });
    var st = el.querySelector('.sk-st'), free = null;
    if (el.matches('.many, .few')) free = true; else if (el.matches('.none')) free = false;
    else if (days.length && !st) free = days.indexOf(true) >= 0;
    else if (st && st.matches('.sk-ok, .sk-few')) free = true; else if (st && st.matches('.sk-ng')) free = false;
    return { el: el, text: norm(el.textContent), free: free, pick: ages.length === 6 ? ages : days.length === 7 ? days : null };
  });
  if (cards.length >= 10) {
    var kids = Array.prototype.slice.call(main.children), blocks = [], h2 = null, h3 = null;
    kids.forEach(function (k) {                            // 見出しから次の見出しまでを1組にする
      if (k.matches('.site-footer, .sky, .g-jump, .g-stats')) return;
      if (k.tagName === 'H2') { h2 = { els: [], cards: [] }; h3 = null; blocks.push(h2); }
      if (k.tagName === 'H3') { h3 = { els: [], cards: [] }; blocks.push(h3); }
      var inside = cards.filter(function (c) { return k.contains(c.el); });
      if (h3) h3.els.push(k); else if (h2) h2.els.push(k);
      if (h2) h2.cards = h2.cards.concat(inside);
      if (h3) h3.cards = h3.cards.concat(inside);
    });
    var first = kids.filter(function (k) { return k.contains(cards[0].el); })[0], at = first;
    while (at.previousElementSibling && !/^H[23]$/.test(at.tagName) && !at.previousElementSibling.matches('.sky, .g-jump, .g-stats')) at = at.previousElementSibling;
    if (!/^H[23]$/.test(at.tagName)) at = first;
    if (at.tagName === 'H3' && at.previousElementSibling) { var p = at; while (p && p.tagName !== 'H2') p = p.previousElementSibling; at = p || at; }
    var ui = bar(at, '施設をさがす', '名前・住所の一部'), only = false, nth = 0;
    var mixed = cards.some(function (c) { return c.free === true; }) && cards.some(function (c) { return c.free === false; });
    var lists = all(main, '.hk-list, .hd-list, .sk-list, .bj-list');
    var run = function () {
      var q = norm(ui.input.value), n = 0;
      cards.forEach(function (c) {
        c.on = (!q || c.text.indexOf(q) >= 0) && (!only || c.free === true) && (!nth || (c.pick && c.pick[nth - 1]));
        c.el.hidden = !c.on; if (c.on) n++;
      });
      var busy = q || only || nth;
      kids.forEach(function (k) { if (k.dataset.g) { k.hidden = false; delete k.dataset.g; } });
      lists.forEach(function (l) { l.hidden = !!busy && !l.querySelector('li:not([hidden])'); });
      if (busy) kids.forEach(function (k) {               // たたんだ一覧も、当てはまる施設がなければ隠す
        if (k.tagName === 'DETAILS' && k.querySelector(CARD) && !k.querySelector('li:not([hidden])')) { k.hidden = true; k.dataset.g = '1'; }
      });
      if (busy) blocks.forEach(function (b) {
        if (b.cards.length && !b.cards.some(function (c) { return c.on; })) b.els.forEach(function (k) { k.hidden = true; k.dataset.g = '1'; });
      });
      if (busy) all(main, 'details').forEach(function (d) { if (d.querySelector('.bj-card:not([hidden]), .hk-card:not([hidden]), .sk-card:not([hidden]), .hd-card:not([hidden])')) d.open = true; });
      ui.count.textContent = busy ? (n ? n + 'か所が当てはまります' : '当てはまる施設がありません。条件をゆるめてください') : '';
    };
    ui.input.addEventListener('input', run);
    if (mixed) chips(ui.box, ui.count, '空き', ['すべて', '空きありだけ'], function (k) { only = k === 1; run(); });
    var some = cards.filter(function (c) { return c.pick; });
    if (some.length > cards.length / 2) {
      if (some[0].pick.length === 6) chips(ui.box, ui.count, '空きのある年齢', ['指定なし', '0歳', '1歳', '2歳', '3歳', '4歳', '5歳'], function (k) { nth = k; run(); });
      else chips(ui.box, ui.count, '空きのある曜日', ['指定なし', '月', '火', '水', '木', '金', '土', '日'], function (k) { nth = k; run(); });
    }
  }

  /* 市をくらべる表 */
  all(main, 'table.fs, table.zj').forEach(function (t) {
    var body = t.tBodies[0], rows = body ? Array.prototype.slice.call(body.rows) : [];
    if (rows.length < 7) return;
    var head = all(t, 'thead th').map(function (h) { return h.textContent; });
    var zj = t.classList.contains('zj'), nm = rows[0].cells[0].firstChild.textContent, ct = zj && nm.match(/（(.+)）$/);
    if (zj ? rows.length < 30 : !/^(市|区|都)/.test(head[0] || '')) return;   // 先着順の部屋の表は、長いもの（30行から）だけ
    var ui = bar(t.parentNode, (ct ? '市区町村か' : '') + head[0].replace('・', 'か') + 'の名前でさがす', '例: ' + (ct ? ct[1] : nm));
    var run = function () {
      var q = norm(ui.input.value), n = 0;
      rows.forEach(function (r) { r.hidden = !!q && norm(r.cells[0].textContent).indexOf(q) < 0; if (!r.hidden) n++; });
      ui.count.textContent = !q ? '' : n ? n + '件が当てはまります' : zj ? 'この表にはありません' : 'この表にはまだない市です。市区町村の窓口にたずねてください';
    };
    ui.input.addEventListener('input', run);
    if (t.hasAttribute('data-cols')) {                    // 職種を1つ選ぶと、その列を高い順に並べて目立たせる（スマホはその列だけにする）
      var pick = chips(ui.box, ui.count, '職種をえらぶ（高い順）', ['すべて'].concat(head.slice(1)), function (o) {
        var val = function (r) { var m = r.cells[o].textContent.match(/^([\d,]+)円/); return m ? +m[1].replace(/,/g, '') : -1; };
        var list = rows.slice(); if (o) list.sort(function (a, b) { return val(b) - val(a); });
        list.forEach(function (r) { body.appendChild(r); });
        t.classList.toggle('one', o > 0);
        rows.concat(Array.prototype.slice.call(t.tHead.rows)).forEach(function (r) { all(r, 'th, td').forEach(function (c, i) { c.classList.toggle('on', o > 0 && i === o); }); });
      });
      if (window.matchMedia('(max-width: 600px)').matches) pick[1].click();
      return;
    }
    for (var k = 1; k < head.length; k++) {                // 全部の行が「金額か無料」で始まる最初の列だけ並べ替えられる
      var v = rows.map(function (r) {
        var x = r.cells[k] ? r.cells[k].textContent.trim() : '', m = x.match(/^(?:上限\s*)?([\d,]+)円(?!\/|／|〜|～)/);
        return /^無料/.test(x) ? 0 : m ? +m[1].replace(/,/g, '') : NaN;
      });
      if (head[k] === '平均の所得') v = rows.map(function (r) { return parseFloat(r.cells[k].textContent.replace(/,/g, '')); });
      if (v.some(isNaN) || Math.min.apply(null, v) === Math.max.apply(null, v)) continue;
      var get = /支給|助成|出す|上限|所得/.test(head[k]);
      (function (v) {
        chips(ui.box, ui.count, head[k] + 'の順', ['もとの順'].concat(head[k] === '平均の所得' ? ['高い順', '低い順'] : [get ? '多い順' : '安い順', get ? '少ない順' : '高い順']), function (o) {
          var idx = rows.map(function (_, i) { return i; }), s = (o === 1) === get ? -1 : 1;
          if (o) idx.sort(function (a, b) { return s * (v[a] - v[b]) || a - b; });
          idx.forEach(function (i) { body.appendChild(rows[i]); });
        });
      })(v);
      break;
    }
  });
})();
