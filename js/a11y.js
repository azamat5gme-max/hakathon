/* ================= УДОБСТВО: размер текста, контраст, тема, анимация, язык + озвучка и голосовой ввод =================
   Настройки хранятся в браузере (bb-a11y) и применяются ещё в <head>, чтобы страница не «прыгала». */
(function () {
  var BB = window.BB = window.BB || {};
  var t = BBI.t, root = document.documentElement, KEY = 'bb-a11y';
  var LOCALE = { ru: 'ru-RU', ky: 'ky-KG', en: 'en-GB' };
  var s = {
    text: root.getAttribute('data-text') || 'm',
    contrast: root.getAttribute('data-contrast') || 'normal',
    motion: root.getAttribute('data-motion') || 'on'
  };
  function save() {
    root.setAttribute('data-text', s.text); root.setAttribute('data-contrast', s.contrast); root.setAttribute('data-motion', s.motion);
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ок */ }
    document.dispatchEvent(new CustomEvent('bb:a11y'));
  }
  var rm = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  /* Без анимации: выбрано на сайте или включено в настройках телефона/компьютера */
  BB.reduceMotion = function () { return s.motion === 'off' || !!(rm && rm.matches); };

  /* ---------- Окно «Удобство» ---------- */
  function seg(name, title, ic, opts, cur) {
    return '<fieldset class="seg"><legend>' + icon(ic) + BB.esc(t(title)) + '</legend><div class="seg__btns">' +
      opts.map(function (o) {
        return '<button type="button" data-set="' + name + '" data-val="' + o[0] + '" aria-pressed="' + (o[0] === cur) + '"' +
          (name === 'text' ? ' class="seg--' + o[0] + '"' : '') + (name === 'lang' ? ' lang="' + o[0] + '"' : '') + '>' +
          BB.esc(o[2] || t(o[1])) + '</button>';
      }).join('') + '</div></fieldset>';
  }
  var dlg = BB.dialog({
    cls: 'a11y-dlg',
    render: function (el) {
      el.innerHTML = BB.closeBtn() + '<h2>' + icon('accessible') + BB.esc(t('a11yTitle')) + '</h2>' +
        seg('text', 'a11yText', 'text-size', [['m', 'a11yTextM'], ['l', 'a11yTextL'], ['xl', 'a11yTextXL']], s.text) +
        seg('contrast', 'a11yContrast', 'contrast', [['normal', 'a11yContrastN'], ['high', 'a11yContrastH']], s.contrast) +
        seg('theme', 'a11yTheme', 'sun', [['auto', 'th_auto'], ['light', 'th_light'], ['dark', 'th_dark']], root.getAttribute('data-theme') || 'auto') +
        seg('motion', 'a11yMotion', 'sparkles', [['on', 'a11yMotionOn'], ['off', 'a11yMotionOff']], s.motion) +
        seg('lang', 'a11yLang', 'language', LANGS.map(function (L) { return [L.code, '', L.name]; }), BBI.lang()) +
        '<p class="a11y-note">' + icon('keyboard') + '<span>' + BB.esc(t('a11yNote')) + '</span></p>' +
        '<div class="a11y-foot">' +
        (BB.openNoise ? '<button type="button" class="btn-ghost" data-a11y="noise">' + icon('ear') + BB.esc(t('noiseFab')) + '</button>' : '') +
        '<button type="button" class="btn-ghost" data-a11y="reset">' + icon('refresh') + BB.esc(t('a11yReset')) + '</button>' +
        '<button type="button" class="btn-ghost" data-a11y="about">' + icon('help-circle') + BB.esc(t('a11yAbout')) + '</button></div>';
    },
    onClick: function (e) {
      var b = e.target.closest('[data-set]');
      if (b) {
        var k = b.getAttribute('data-set'), v = b.getAttribute('data-val');
        if (k === 'theme') BB.setTheme(v);
        else if (k === 'lang') BBI.set(v);
        else { s[k] = v; save(); }
        dlg.render();
        var again = dlg.el().querySelector('[data-set="' + k + '"][data-val="' + v + '"]');
        if (again) again.focus();
        return;
      }
      var a = e.target.closest('[data-a11y]');
      if (!a) return;
      var what = a.getAttribute('data-a11y');
      if (what === 'reset') {
        s = { text: 'm', contrast: 'normal', motion: 'on' }; save(); BB.setTheme('auto'); dlg.render();
      } else if (what === 'noise') { dlg.close(); BB.openNoise(null); }
      else { dlg.close(); if (BB.openAbout) BB.openAbout(); }
    }
  });
  BB.openA11y = dlg.open;
  document.getElementById('a11yBtn').addEventListener('click', dlg.open);
  document.addEventListener('bb:lang', dlg.refresh);

  /* «Перейти к поиску»: на телефоне раскрываем панель со списком */
  document.getElementById('skipLink').addEventListener('click', function (e) {
    e.preventDefault();
    var side = document.getElementById('side'), tog = document.getElementById('sideToggle');
    side.classList.add('is-open'); if (tog) tog.setAttribute('aria-expanded', 'true');
    setTimeout(function () { document.getElementById('findInput').focus(); }, 30);
  });

  /* ---------- Озвучка: читаем карточку места вслух ---------- */
  var synth = window.speechSynthesis;
  BB.canSpeak = !!(synth && window.SpeechSynthesisUtterance);
  function voiceFor(l) {
    return (synth.getVoices() || []).filter(function (v) {
      return v.lang && v.lang.toLowerCase().replace('_', '-').indexOf(l) === 0;
    })[0] || null;
  }
  if (BB.canSpeak) { try { synth.getVoices(); } catch (e) { /* список голосов загрузится позже */ } }
  /* textFor(язык) → текст. Если кыргызского голоса нет — читаем русский вариант. onEnd — когда закончили */
  BB.speak = function (textFor, onEnd) {
    if (!BB.canSpeak) return;
    synth.cancel();
    var l = BBI.lang(), v = voiceFor(l), ended = false;
    if (!v && l === 'ky') { l = 'ru'; v = voiceFor('ru'); BB.toast(t('listenRu')); }
    var u = new SpeechSynthesisUtterance(textFor(l));
    u.lang = LOCALE[l]; if (v) u.voice = v; u.rate = 0.95;
    var end = function () { if (!ended) { ended = true; if (onEnd) onEnd(); } };
    u.onend = end; u.onerror = end;
    synth.speak(u);
    setTimeout(function () { if (!synth.speaking && !synth.pending) end(); }, 1500);   // голосов нет — не «зависаем»
  };
  BB.stopSpeak = function () { if (BB.canSpeak) synth.cancel(); };

  /* ---------- Голосовой ввод: кнопка с микрофоном у поля ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null, recBtn = null;
  BB.canListen = !!SR;
  function setMic(b, on) { if (b) { b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); } }
  function listen(field, btn) {
    if (rec) { var same = recBtn === btn; try { rec.stop(); } catch (e) { /* ок */ } if (same) return; }
    var r = rec = new SR(); recBtn = btn;
    r.lang = LOCALE[BBI.lang()]; r.interimResults = true; r.continuous = false;
    var base = field.value ? field.value.replace(/\s*$/, ' ') : '', max = field.maxLength > 0 ? field.maxLength : 1000;
    r.onresult = function (e) {
      var txt = '';
      for (var i = 0; i < e.results.length; i++) txt += e.results[i][0].transcript;
      field.value = (base + txt).slice(0, max);
      field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    r.onerror = function (e) { if (e.error !== 'no-speech' && e.error !== 'aborted') BB.toast(t('micFail')); };
    r.onend = function () { setMic(btn, false); if (rec === r) { rec = null; recBtn = null; } };
    try { r.start(); setMic(btn, true); BB.toast(t('micOn')); } catch (err) { rec = null; recBtn = null; BB.toast(t('micFail')); }
  }
  /* Кнопка для полей, которые рисуются из кода: BB.micBtn('cText') */
  BB.micBtn = function (fieldId) {
    if (!BB.canListen) return '';
    var lbl = BB.esc(t('micStart'));
    return '<button type="button" class="mic" data-mic="' + fieldId + '" aria-pressed="false" aria-label="' + lbl + '" title="' + lbl + '">' +
      icon('microphone') + '</button>';
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mic]'); if (!b || !BB.canListen) return;
    e.preventDefault();
    var f = document.getElementById(b.getAttribute('data-mic'));
    if (f) listen(f, b);
  });
  document.querySelectorAll('[data-mic]').forEach(function (b) { b.hidden = !BB.canListen; });
})();
