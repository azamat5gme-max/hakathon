/* ================= КАРТОЧКА МЕСТА + ОТЗЫВЫ ЖИТЕЛЕЙ =================
   Кнопки карточки: озвучить, поделиться, маршрут, обращение в мэрию; ниже — удобные места рядом. */
(function () {
  var C = window.CATEGORIES, G = window.GROUPS, S = window.STATUS, CT = window.COMMENT_TYPES, P = window.PROBLEMS;
  var BB = window.BB, esc = BB.esc, t = BBI.t, T = BBI.T;
  var panel = document.getElementById('panel'), content = document.getElementById('panelContent');
  var current = null, n = 0;

  function colorFor(name) {
    var h = 0; for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
    return 'hsl(' + h + ' 80% 72%)';
  }
  function fmtDate(d) {
    var dt = new Date(String(d).length === 10 ? d + 'T12:00:00' : d);
    if (isNaN(dt)) return String(d);
    var months = BBI.raw('months');                 // для кыргызского — свои названия месяцев: «10-ноябрь»
    if (Array.isArray(months)) return dt.getDate() + '-' + months[dt.getMonth()];
    try { return dt.toLocaleDateString(t('dateLocale'), { day: 'numeric', month: 'long' }); }
    catch (e) { return dt.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }); }
  }
  BB.fmtDate = fmtDate;
  function blk(html) { return '<div class="rv" style="--i:' + (n++) + '">' + html + '</div>'; }
  var CT_ICON = { experience: 'message', change: 'refresh', problem: 'alert-triangle' };
  var ST_ICON = { bad: 'circle-x', mid: 'alert-triangle', good: 'circle-check' };
  function li(s) { return '<li>' + icon('circle-x') + '<span>' + esc(s) + '</span></li>'; }
  function liOk(s) { return '<li>' + icon('circle-check') + '<span>' + esc(s) + '</span></li>'; }

  function commentHTML(c, isNew) {
    var type = CT[c.type] ? c.type : 'experience';
    return '<div class="cmt' + (isNew ? ' is-new' : '') + '">' +
      '<div class="cmt__head"><span class="ava" style="--c:' + colorFor(c.name) + '" aria-hidden="true">' + esc(c.name.charAt(0).toUpperCase()) + '</span>' +
      '<span class="cmt__name">' + esc(c.name) + '</span><span class="cmt__date">' + esc(fmtDate(c.date)) + '</span></div>' +
      '<span class="cmt__type cmt__type--' + type + '">' + icon(CT_ICON[type]) + esc(T(CT[type])) + '</span>' +
      '<div class="cmt__text">' + esc(c.text) + '</div></div>';
  }

  function formHTML() {
    var savedName = '';
    try { savedName = localStorage.getItem('bb-name') || ''; } catch (e) { /* нет доступа — не страшно */ }
    var types = Object.keys(CT).map(function (k, i) {
      return '<label><input type="radio" name="ctype" value="' + k + '"' + (i === 0 ? ' checked' : '') + '><span>' + icon(CT_ICON[k]) + esc(T(CT[k])) + '</span></label>';
    }).join('');
    return '<form class="cform" id="cform">' +
      '<input id="cName" maxlength="40" autocomplete="name" placeholder="' + esc(t('yourName')) + '" aria-label="' + esc(t('yourName')) + '" value="' + esc(savedName) + '" required>' +
      '<div class="ctypes" role="radiogroup">' + types + '</div>' +
      '<div class="mic-wrap"><textarea id="cText" maxlength="600" placeholder="' + esc(t('reviewPh')) + '" aria-label="' + esc(t('reviewPh')) + '" required></textarea>' +
        (BB.micBtn ? BB.micBtn('cText') : '') + '</div>' +
      '<button type="submit">' + icon('send') + esc(t('sendReview')) + '</button>' +
      '<div class="cform__note">' + esc(t(BB.cloud ? 'cNoteCloud' : 'demoNote')) + '</div>' +
      '</form>';
  }

  /* ---------- Кнопки карточки ---------- */
  function routeUrl(ll) {
    return 'https://www.google.com/maps/dir/?api=1&destination=' + ll[0].toFixed(6) + ',' + ll[1].toFixed(6) + '&travelmode=walking';
  }
  function actionsHTML(loc, ll, hasIssues) {
    var a = '';
    if (BB.canSpeak) a += '<button type="button" class="pact" data-act="listen" aria-pressed="false">' + icon('volume') + '<span>' + esc(t('listen')) + '</span></button>';
    a += '<button type="button" class="pact" data-act="share">' + icon('share') + '<span>' + esc(t('share')) + '</span></button>';
    a += '<a class="pact" href="' + routeUrl(ll) + '" target="_blank" rel="noopener">' + icon('walk') + '<span>' + esc(t('routeBtn')) + '</span></a>';
    if (loc.status !== 'good' || hasIssues) {
      a += '<button type="button" class="pact pact--main" data-act="appeal">' + icon('file-text') + '<span>' + esc(t('appealBtn')) + '</span></button>';
    }
    return '<div class="pacts">' + a + '</div>';
  }
  /* Удобные места рядом (до 1,5 км) — если здесь барьер */
  function nearbyHTML(loc) {
    if (BB.effStatus(loc) === 'good') return '';
    var here = BB_latlng(loc);
    var list = window.LOCATIONS.filter(function (l) { return l !== loc && BB.effStatus(l) === 'good'; })
      .map(function (l) { return { l: l, d: BB.distance(here, BB_latlng(l)) }; })
      .filter(function (x) { return x.d <= 1500; })
      .sort(function (a, b) { return a.d - b.d; }).slice(0, 3);
    if (!list.length) return '';
    return blk('<div class="ptitle">' + esc(t('nearbyTitle')) + '</div><div class="nearby">' + list.map(function (x) {
      return '<button type="button" class="nearby__item" data-go="' + esc(x.l.id) + '">' +
        '<span class="nearby__icon">' + icon(C[x.l.category].icon) + '</span>' +
        '<span class="nearby__name">' + esc(T(x.l.title)) + '</span><span class="nearby__dist">' + esc(BB.fmtDist(x.d)) + '</span>' +
        icon('chevron-right') + '</button>';
    }).join('') + '</div>');
  }

  /* Уровень шума по замерам жителей + кнопка «Измерить шум здесь» (noise.js) */
  function noiseHTML(loc) {
    if (!BB.noiseLevel) return '';
    var nz = BB.noiseLevel(loc);
    return blk('<div class="ptitle">' + esc(t('noiseTitle')) + '</div>' +
      (nz ? '<div class="nz-sum" style="--c:' + nz.band.color + '">' + icon('volume') + '<b>' + nz.db + ' ' + esc(t('dbUnit')) + '</b>' +
            '<span>' + esc(t(nz.band.key)) + '</span><small>' + esc(t('noiseN', { n: nz.n })) + (nz.sudden ? ' · ' + esc(t('noiseSudden')) : '') + '</small></div>' +
            (nz.status !== 'good' ? '<p class="nz-tip">' + icon('bulb') + '<span>' + esc(t('noiseTip')) + '</span></p>' : '')
          : '<p class="nz-none">' + esc(t('noiseNone')) + '</p>') +
      (BB.canMeasure ? '<button type="button" class="pact" data-act="noise">' + icon('ear') + '<span>' + esc(t('noiseMeasureHere')) + '</span></button>' : ''));
  }

  /* Текст для озвучки — на заданном языке (если нет кыргызского голоса, читаем по-русски) */
  function speechText(loc, l) {
    var TL = function (v) { return BBI.TL(v, l); }, tl = function (k) { return BBI.tl(k, l); };
    var st = BB.effStatus(loc), parts = [TL(loc.title), TL(S[st].label)];
    var addr = TL(loc.address) || (BB.geoCached && BB.geoCached(BB_latlng(loc)));
    if (addr) parts.push(addr);
    var issues = loc.user
      ? BB.problems(loc).map(function (p) { return P[p] ? TL(P[p].label) : p; }).concat(loc.status !== 'good' && loc.text ? [loc.text] : [])
      : (TL(loc.issues) || []);
    var good = loc.user ? (loc.status === 'good' && loc.text ? [loc.text] : []) : (TL(loc.good) || []);
    if (issues.length) parts.push(tl('wrong') + ': ' + issues.join('; '));
    if (good.length) parts.push(tl('goodTitle') + ': ' + good.join('; '));
    if (loc.affects.length) parts.push(tl('barrierFor') + ': ' + loc.affects.map(function (g) { return TL(G[g].label); }).join(', '));
    if (loc.tip) parts.push(tl('tip') + ': ' + TL(loc.tip));
    var nz = BB.noiseLevel ? BB.noiseLevel(loc) : null;
    if (nz) parts.push(tl('noiseTitle') + ': ' + nz.db + ' ' + tl('dbSpoken') + ', ' + tl(nz.band.key));
    return parts.join('. ');
  }
  function setListen(on) {
    var b = content.querySelector('[data-act="listen"]'); if (!b) return;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.innerHTML = icon(on ? 'player-stop' : 'volume') + '<span>' + esc(t(on ? 'listenStop' : 'listen')) + '</span>';
  }
  function share(loc) {
    var url = BB.placeUrl(loc), title = T(loc.title);
    if (navigator.share) {
      navigator.share({ title: title + ' — Infranalysis', text: title + ' — ' + T(S[loc.status].label), url: url }).catch(function () { /* закрыли */ });
      return;
    }
    BB.copy(url).then(function () { BB.toast(t('linkCopied')); }, function () { window.prompt(t('share'), url); });
  }

  BB.renderPanel = function (loc) {
    var sameCard = current === loc;
    var draft = sameCard && document.getElementById('cText') ? document.getElementById('cText').value : '';
    if (!sameCard && BB.stopSpeak) BB.stopSpeak();
    if (!sameCard) document.dispatchEvent(new CustomEvent('bb:open', { detail: { id: loc.id } }));   // ИИ-помощник помнит открытое место
    current = loc; n = 0;
    var st = loc.status, color = S[st].color, ll = BB_latlng(loc), comments = BB.comments(loc);
    var lat = ll[0].toFixed(6), lng = ll[1].toFixed(6), title = T(loc.title), issues = BB.issues(loc), good = BB.good(loc);
    var addr = T(loc.address), cached = !addr && BB.geoCached ? BB.geoCached(ll) : '';
    var photo = loc.photo
      ? '<img src="' + esc(loc.photo) + '" alt="' + esc(title) + '">'
      : '<div class="ph__placeholder" style="--c:' + color + '"><div><div class="ph__big">' + icon(C[loc.category].icon) + '</div>' +
        '<div class="ph__hint">' + icon('camera') + esc(t('photoSoon')) + '</div></div></div>';
    var affects = loc.affects.length
      ? loc.affects.map(function (g) { return '<span>' + icon(G[g].icon) + esc(T(G[g].label)) + '</span>'; }).join('')
      : '<span>' + icon('circle-check') + esc(t('accessibleAll')) + '</span>';

    content.innerHTML =
      '<div class="ph" style="--c:' + color + '">' + photo +
        '<span class="ph__status" style="--c:' + color + '">' + icon(ST_ICON[st]) + esc(T(S[st].label)) + '</span></div>' +
      '<div class="pbody">' +
        blk('<h2 id="placeTitle">' + esc(title) + '</h2><div class="addr"><span>' + icon('map-pin') +
          '<span class="addr__text" id="placeAddr">' + esc(addr || cached || (lat + ', ' + lng)) + '</span></span>' +
          '<a href="https://www.openstreetmap.org/?mlat=' + lat + '&mlon=' + lng + '#map=18/' + lat + '/' + lng + '" target="_blank" rel="noopener">' +
          esc(t('openMaps')) + icon('external-link') + '</a></div>' + actionsHTML(loc, ll, issues.length > 0)) +
        blk('<div class="tags">' + (loc.user ? '<span class="tag tag--user">' + icon('user') + esc(t('userBadge')) + '</span>' : '') +
          '<span class="tag">' + icon(C[loc.category].icon) + esc(T(C[loc.category].label)) + '</span>' +
          '<span class="tag">' + icon('calendar') + esc(t('checked', { d: fmtDate(loc.checked) })) + '</span>' +
          (loc.user ? '<span class="tag">' + esc(t('reportedBy', { name: loc.author || t('anon') })) + '</span>' : '') +
          (loc.user && loc.review === 'approved' ? '<span class="tag tag--ok">' + icon('shield-check') + esc(t('approvedBy', { n: (loc.confirms || []).length })) +
            ' · ' + esc(t(loc.ai && loc.ai.by === 'ai' ? 'aiBy' : 'rulesBy')) + '</span>' : '') + '</div>') +
        (issues.length ? blk('<div class="ptitle">' + esc(t('wrong')) + '</div><ul class="issues">' + issues.map(li).join('') + '</ul>') : '') +
        (good.length ? blk('<div class="ptitle">' + esc(t('goodTitle')) + '</div><ul class="issues issues--ok">' + good.map(liOk).join('') + '</ul>') : '') +
        blk('<div class="ptitle">' + esc(t('barrierFor')) + '</div><div class="affects">' + affects + '</div>') +
        noiseHTML(loc) +
        (loc.tip ? blk('<div class="ptitle">' + esc(t('tip')) + '</div><div class="tip">' + icon('bulb') + '<span>' + esc(T(loc.tip)) + '</span></div>') : '') +
        nearbyHTML(loc) +
        blk('<div class="ptitle">' + esc(t('reviews')) + ' · <span id="cmtCount">' + comments.length + '</span></div>' +
          '<div class="cmts" id="cmtList">' + (comments.length
            ? comments.map(function (c) { return commentHTML(c); }).join('')
            : '<div class="cmt-empty">' + esc(t('noReviews')) + '</div>') + '</div>' + formHTML()) +
      '</div>';

    panel.setAttribute('aria-labelledby', 'placeTitle');
    shownNoise = noiseCount(loc);
    if (draft) document.getElementById('cText').value = draft;
    if (!sameCard) content.scrollTop = 0;
    panel.classList.add('is-open');
    panel.setAttribute('aria-hidden', 'false');

    if (!addr && !cached && BB.geocode) {                                   // у метки жителя нет адреса — узнаём по карте
      BB.geocode(ll).then(function (a) {
        var el = document.getElementById('placeAddr');
        if (a && el && current === loc) el.textContent = a;
      });
    }
  };

  BB.hidePanel = function () {
    if (BB.stopSpeak) BB.stopSpeak();
    current = null;
    panel.classList.remove('is-open');
    panel.setAttribute('aria-hidden', 'true');
  };

  /* Нажатия на кнопки карточки */
  content.addEventListener('click', function (e) {
    if (!current) return;
    var go = e.target.closest('[data-go]');
    if (go) { BB.openPlace(go.getAttribute('data-go')); return; }
    var b = e.target.closest('[data-act]'); if (!b) return;
    var act = b.getAttribute('data-act'), loc = current;
    if (act === 'listen') {
      if (b.getAttribute('aria-pressed') === 'true') { BB.stopSpeak(); setListen(false); return; }
      setListen(true);
      BB.speak(function (l) { return speechText(loc, l); }, function () { if (current === loc) setListen(false); });
    } else if (act === 'share') share(loc);
    else if (act === 'appeal' && BB.appeal) BB.appeal(loc);
    else if (act === 'noise' && BB.openNoise) BB.openNoise(loc);
  });

  content.addEventListener('submit', function (e) {
    if (e.target.id !== 'cform' || !current) return;
    e.preventDefault();
    var nameEl = document.getElementById('cName'), textEl = document.getElementById('cText');
    var typeEl = e.target.querySelector('input[name="ctype"]:checked');
    var name = nameEl.value.trim(), text = textEl.value.trim();
    if (!name || !text) { BB.toast(t('fillForm')); return; }

    var c = { name: name, type: typeEl ? typeEl.value : 'experience', text: text, date: new Date().toISOString().slice(0, 10) };
    BB.addComment(current, c);
    try { localStorage.setItem('bb-name', name); } catch (err) { /* ок */ }

    var list = document.getElementById('cmtList'), empty = list.querySelector('.cmt-empty');
    if (empty) empty.remove();
    list.insertAdjacentHTML('beforeend', commentHTML(c, true));
    document.getElementById('cmtCount').textContent = BB.comments(current).length;
    textEl.value = '';
    list.lastElementChild.scrollIntoView({ behavior: BB.reduceMotion && BB.reduceMotion() ? 'auto' : 'smooth', block: 'center' });
    BB.toast(t('thanksToast'));
    document.dispatchEvent(new CustomEvent('bb:action', { detail: { type: 'comment', id: current.id } }));
  });

  /* Новые отзывы и замеры шума (с других устройств или только что сохранённые) — обновляем открытую карточку */
  var noiseCount = function (loc) { return BB.noiseSamples ? BB.noiseSamples(loc).length : 0; }, shownNoise = -1;
  document.addEventListener('bb:noise', function (e) {
    if (current && e.detail && e.detail.id === current.id) BB.renderPanel(current);
  });
  document.addEventListener('bb:comments', function () {
    var list = document.getElementById('cmtList');
    if (!current || !list) return;
    if (noiseCount(current) !== shownNoise) { BB.renderPanel(current); return; }
    var cs = BB.comments(current);
    if (list.querySelectorAll('.cmt').length === cs.length) return;
    list.innerHTML = cs.length ? cs.map(function (c) { return commentHTML(c); }).join('') : '<div class="cmt-empty">' + esc(t('noReviews')) + '</div>';
    document.getElementById('cmtCount').textContent = cs.length;
  });
  document.addEventListener('bb:lang', function () { if (BB.stopSpeak) BB.stopSpeak(); });

  document.getElementById('panelClose').addEventListener('click', function () { BB.closePlace(); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !current || !document.body.classList.contains('app-ready')) return;
    if (document.querySelector('.spanel.is-open')) return;                 // сначала закрывается открытое окно
    BB.closePlace();
  });
  BB.map.on('click', function () { if (current) BB.closePlace(); });
})();
