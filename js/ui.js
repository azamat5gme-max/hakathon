/* ================= ОБЩЕЕ: окна (диалоги), копирование, скачивание файлов, расстояния, печать ================= */
(function () {
  var BB = window.BB = window.BB || {};
  var esc = BB.esc || function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  };
  BB.esc = BB.esc || esc;

  /* Окно поверх карты (на телефоне — снизу). opts: { cls, render(el), onClick(e), onClose() }.
     Фокус уходит в окно, Tab не выходит за его пределы, Esc и клик по фону закрывают. */
  BB.dialog = function (opts) {
    var box = null, inner = null, opener = null;
    function build() {
      box = document.createElement('div');
      box.className = 'spanel' + (opts.cls ? ' ' + opts.cls : '');
      box.innerHTML = '<div class="spanel__backdrop"></div><section class="spanel__box" role="dialog" aria-modal="true" tabindex="-1"></section>';
      (document.getElementById('app') || document.body).appendChild(box);
      inner = box.querySelector('.spanel__box');
      box.addEventListener('click', function (e) {
        if (e.target.closest('.spanel__close') || e.target.classList.contains('spanel__backdrop')) { d.close(); return; }
        if (opts.onClick) opts.onClick(e);
      });
      box.addEventListener('keydown', function (e) {
        if (e.key !== 'Tab') return;
        var f = [].filter.call(inner.querySelectorAll('button, a[href], input, textarea, select'), function (el) {
          return !el.disabled && el.offsetParent !== null;
        });
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1], a = document.activeElement;
        if (e.shiftKey && (a === first || a === inner)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
      });
    }
    var d = {
      isOpen: function () { return !!box && box.classList.contains('is-open'); },
      el: function () { if (!box) build(); return inner; },
      render: function () {
        if (!box) build();
        var top = inner.scrollTop;
        opts.render(inner);
        var h = inner.querySelector('h2');
        if (h) { h.id = h.id || 'dlg-' + Math.random().toString(36).slice(2, 8); inner.setAttribute('aria-labelledby', h.id); }
        inner.scrollTop = top;
      },
      refresh: function () { if (d.isOpen()) d.render(); },
      open: function () {
        if (!box) build();
        if (!d.isOpen()) opener = document.activeElement;
        d.render();
        inner.scrollTop = 0;
        box.classList.remove('is-open'); void box.offsetWidth; box.classList.add('is-open');
        setTimeout(function () { inner.focus({ preventScroll: true }); }, 30);
      },
      close: function () {
        if (!d.isOpen()) return;
        box.classList.remove('is-open');
        if (opts.onClose) opts.onClose();
        if (opener && opener.focus && document.body.contains(opener)) opener.focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && d.isOpen()) { d.close(); e.stopImmediatePropagation(); }   // Esc закрывает только окно, не карточку под ним
    });
    return d;
  };
  BB.closeBtn = function () {
    return '<button class="spanel__close" type="button" aria-label="' + esc(BBI.t('close')) + '">' + icon('x') + '</button>';
  };

  /* Скопировать текст в буфер обмена */
  BB.copy = function (text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { if (document.execCommand('copy')) resolve(); else reject(new Error('copy')); } catch (e) { reject(e); }
      ta.remove();
    });
  };

  /* Сохранить файл на устройство */
  BB.download = function (name, text, type) {
    var url = URL.createObjectURL(new Blob([text], { type: type || 'text/plain;charset=utf-8' }));
    var a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  };

  /* Расстояние между двумя точками [широта, долгота] в метрах и его подпись: «350 м», «1,2 км» */
  BB.distance = function (a, b) {
    var k = Math.cos(a[0] * Math.PI / 180), dy = (a[0] - b[0]) * 111320, dx = (a[1] - b[1]) * 111320 * k;
    return Math.sqrt(dx * dx + dy * dy);
  };
  BB.fmtDist = function (m) {
    if (m < 1000) return Math.max(10, Math.round(m / 10) * 10) + ' ' + BBI.t('unitM');
    var km = (m / 1000).toFixed(m < 10000 ? 1 : 0);
    return (BBI.lang() === 'en' ? km : km.replace('.', ',')) + ' ' + BBI.t('unitKm');
  };

  /* Пешеходный маршрут до места в Google Картах */
  BB.routeUrl = function (loc) {
    var ll = BB_latlng(loc);
    return 'https://www.google.com/maps/dir/?api=1&destination=' + (+ll[0]).toFixed(6) + ',' + (+ll[1]).toFixed(6) + '&travelmode=walking';
  };

  /* Ссылка, которая сразу открывает это место на карте */
  BB.placeUrl = function (loc) { return location.href.split(/[?#]/)[0] + '?place=' + encodeURIComponent(loc.id); };

  /* Печать: кладём содержимое в #printArea и открываем окно печати (там же — «Сохранить как PDF») */
  BB.print = function (html, cls) {
    var area = document.getElementById('printArea');
    area.className = 'print-area' + (cls ? ' ' + cls : '');
    area.innerHTML = html;
    document.body.classList.add('printing');
    var done = function () {
      window.removeEventListener('afterprint', done);
      document.body.classList.remove('printing'); area.innerHTML = '';
    };
    window.addEventListener('afterprint', done);
    setTimeout(function () { window.print(); }, 60);
  };
})();
