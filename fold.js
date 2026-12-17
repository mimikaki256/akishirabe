// 長い一覧（data-fold）は先頭6件だけを出し、残りはボタンで開く（隠すのは style.css）
(function () {
  'use strict';
  document.querySelectorAll('[data-fold]').forEach(function (box) {
    var b = document.createElement('button');
    function show() {
      var open = box.classList.contains('open');
      b.textContent = open ? '一覧をたたむ' : 'すべて見る（' + box.children.length + '）';
      b.setAttribute('aria-expanded', open); b.hidden = box.children.length <= 6;
    }
    b.type = 'button'; b.className = 'more fold-more'; box.after(b);
    b.addEventListener('click', function () { if (!box.classList.toggle('open')) b.scrollIntoView({ block: 'center' }); show(); });
    new MutationObserver(show).observe(box, { childList: true }); show();
  });
})();
