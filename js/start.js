/* ================= ПЕРВЫЙ ЭКРАН: выбор языка → карта =================
   Язык спрашиваем только при первом посещении; потом его можно сменить кнопкой с языком вверху.
   Сразу открыть на нужном языке: index.html?lang=ky (или ru, en). */
(function () {
  var BB = window.BB = window.BB || {};
  var $ = function (id) { return document.getElementById(id); };
  var screen = $('langScreen'), title = $('langTitle'), btns = $('langBtns');
  var SUB = { ky: 'Сайт кыргыз тилинде', ru: 'Сайт на русском языке', en: 'Website in English' };
  var started = false, picking = false, titleTimer = null, opener = null;

  /* Карта готова: показываем шапку, метки, кнопки. first — человек пришёл впервые (покажем «Как пользоваться») */
  function start(first) {
    if (started) return;
    started = true;
    document.body.classList.add('app-ready');
    document.dispatchEvent(new CustomEvent('bb:ready', { detail: { first: !!first } }));
  }
  function isOpen() { return !screen.classList.contains('is-hidden') && !screen.classList.contains('is-out'); }

  function show(onPick) {
    picking = false;
    opener = document.activeElement;
    document.documentElement.classList.remove('lang-known');
    btns.innerHTML = '';
    LANGS.forEach(function (L, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.lang = L.code;
      b.className = 'lang__btn' + (L.code === BBI.lang() ? ' is-current' : '');
      b.style.setProperty('--i', i);
      b.innerHTML = '<span class="lang__code">' + L.short + '</span><span><span class="lang__name">' + L.name +
        '</span><span class="lang__sub">' + SUB[L.code] + '</span></span>';
      b.addEventListener('click', function () { pick(L.code, b, onPick); });
      btns.appendChild(b);
    });
    screen.classList.remove('is-hidden', 'is-out');
    screen.setAttribute('aria-hidden', 'false');

    var k = 0;
    title.textContent = LANGS[0].pick; title.lang = LANGS[0].code;
    clearInterval(titleTimer);
    titleTimer = setInterval(function () {                                 // заголовок по очереди на трёх языках
      k = (k + 1) % LANGS.length;
      title.textContent = LANGS[k].pick; title.lang = LANGS[k].code;
      title.classList.remove('is-swap'); void title.offsetWidth; title.classList.add('is-swap');
    }, 2200);
    setTimeout(function () { var cur = btns.querySelector('.is-current') || btns.firstChild; if (cur) cur.focus(); }, 60);
  }
  function hide() {
    clearInterval(titleTimer);
    screen.classList.add('is-out');
    screen.setAttribute('aria-hidden', 'true');
    setTimeout(function () { screen.classList.add('is-hidden'); }, 400);
  }
  function pick(code, btn, onPick) {
    if (picking) return;
    picking = true;
    btn.classList.add('is-picked');
    BBI.set(code);
    setTimeout(function () {
      hide();
      if (onPick) onPick(code);
      else if (opener && opener.focus) opener.focus();
    }, 200);
  }

  BB.chooseLang = function () { show(null); };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && started && isOpen()) { hide(); if (opener && opener.focus) opener.focus(); }
  });

  document.addEventListener('DOMContentLoaded', function () {
    if (document.documentElement.classList.contains('lang-known')) {       // язык уже выбран — сразу карта
      screen.classList.add('is-hidden');
      screen.setAttribute('aria-hidden', 'true');
      start(false);
    } else {
      show(function () { start(true); });
    }
  });
})();
