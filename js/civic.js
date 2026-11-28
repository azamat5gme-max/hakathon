/* ================= ДЛЯ ГОРОДА: обращение в мэрию, адрес по карте, открытые данные, отчёт для печати =================
   - Обращение: готовое письмо о барьере (кыргызча / русский / English) — копировать, отправить, распечатать.
   - Адрес меток жителей узнаём по координатам через OpenStreetMap (Nominatim), не чаще раза в секунду, с кэшем.
   - «Статистика» → таблица Excel (CSV), GeoJSON для ГИС, отчёт со списком «исправить в первую очередь». */
(function () {
  var BB = window.BB, esc = BB.esc, t = BBI.t, T = BBI.T;
  var C = window.CATEGORIES, G = window.GROUPS, S = window.STATUS, P = window.PROBLEMS, LOC = window.LOCATIONS, CITY = window.CITY;

  /* ---------- Адрес по координатам ---------- */
  var GEO_KEY = 'bb-geo-v1', geo = {}, inflight = {}, nextAt = 0;
  try { geo = JSON.parse(localStorage.getItem(GEO_KEY) || '{}') || {}; } catch (e) { geo = {}; }
  function gkey(ll, l) { return (+ll[0]).toFixed(5) + ',' + (+ll[1]).toFixed(5) + ',' + (l || BBI.lang()); }
  function fmtAddr(d) {
    var a = d.address || {}, street = a.road || a.pedestrian || a.footway || a.square || '';
    if (street) return street + (a.house_number ? ', ' + a.house_number : '');
    return String(d.display_name || '').split(',').slice(0, 2).join(',').trim();
  }
  BB.geoCached = function (ll, l) { return geo[gkey(ll, l)] || ''; };
  BB.geocode = function (ll, l) {
    l = l || BBI.lang();
    var k = gkey(ll, l);
    if (geo[k]) return Promise.resolve(geo[k]);
    if (inflight[k]) return inflight[k];
    var wait = Math.max(0, nextAt - Date.now()); nextAt = Date.now() + wait + 1100;   // правило Nominatim: 1 запрос в секунду
    return (inflight[k] = new Promise(function (r) { setTimeout(r, wait); })
      .then(function () {
        return fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&lat=' +
          (+ll[0]).toFixed(6) + '&lon=' + (+ll[1]).toFixed(6) + '&accept-language=' + l);
      })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (d) {
        delete inflight[k];
        var a = d ? fmtAddr(d) : '';
        if (a) { geo[k] = a; try { localStorage.setItem(GEO_KEY, JSON.stringify(geo)); } catch (e) { /* ок */ } }
        return a;
      })
      .catch(function () { delete inflight[k]; return ''; }));
  };

  /* ---------- Общие помощники ---------- */
  function dateLong(d, l) {
    var dt = d instanceof Date ? d : new Date(String(d).length === 10 ? d + 'T12:00:00' : d);
    if (isNaN(dt)) return String(d || '');
    if (l === 'ky') return dt.getFullYear() + '-ж. ' + dt.getDate() + '-' + window.I18N.ky.months[dt.getMonth()];
    try { return dt.toLocaleDateString(l === 'en' ? 'en-GB' : 'ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }); }
    catch (e) { return dt.toISOString().slice(0, 10); }
  }
  function issuesIn(loc, l) {
    if (!loc.user) return BBI.TL(loc.issues, l) || [];
    return BB.problems(loc).map(function (p) { return P[p] ? BBI.TL(P[p].label, l) : p; }).concat(loc.status !== 'good' && loc.text ? [loc.text] : []);
  }
  function whoIn(loc, l) { return (loc.affects || []).map(function (g) { return BBI.TL(G[g].label, l); }).join(', '); }
  function addrIn(loc, l) { return BBI.TL(loc.address, l) || BB.geoCached(BB_latlng(loc), l) || BB.geoCached(BB_latlng(loc)); }
  function ll6(loc) { var ll = BB_latlng(loc); return (+ll[0]).toFixed(6) + ', ' + (+ll[1]).toFixed(6); }
  function noiseOf(loc) { return BB.noiseLevel ? BB.noiseLevel(loc) : null; }       // замеры шумомера (noise.js)

  /* Насколько срочно исправлять: тяжесть × сколько групп людей затронуто + подтверждения, отзывы, фото */
  BB.priority = function (loc) {
    var sev = { bad: 3, mid: 2, good: 0 }[loc.status] || 0;
    if (!sev && !BB.issues(loc).length) return 0;
    return sev * (1 + 0.5 * (loc.affects || []).length) + 0.5 * (loc.confirms || []).length +
      0.25 * BB.comments(loc).length + (loc.photo ? 0.5 : 0) + (sev ? 0 : 1);
  };
  function ranked() {
    return LOC.map(function (l) { return { loc: l, p: BB.priority(l) }; })
      .filter(function (x) { return x.p > 0; })
      .sort(function (a, b) { return b.p - a.p; });
  }

  /* ---------- Обращение в мэрию ---------- */
  var ap = { loc: null, lang: 'ru', to: '', from: '', edited: false };
  function letter() {
    var loc = ap.loc, l = ap.lang, tl = function (k, v) { return BBI.tl(k, l, v); }, TL = function (v) { return BBI.TL(v, l); };
    var issues = issuesIn(loc, l), who = whoIn(loc, l), blank = '____________________';
    return [
      tl('apL_to') + ': ' + (ap.to || tl('apToDefault')),
      tl('apL_from') + ': ' + (ap.from || blank),
      tl('apL_date') + ': ' + dateLong(new Date(), l),
      '',
      tl('apL_head'),
      tl('apL_sub'),
      '',
      tl('apL_ask'),
      '',
      tl('apL_place') + ': ' + TL(loc.title) + ' (' + TL(C[loc.category].label) + ')',
      tl('apL_addr') + ': ' + (addrIn(loc, l) || tl('apL_noAddr')),
      tl('apL_coords') + ': ' + ll6(loc),
      issues.length ? tl('apL_problems') + ': ' + issues.join('; ') : null,
      who ? tl('apL_who') + ': ' + who : null,
      loc.user ? tl('apL_checkedUser', { d: dateLong(loc.checked, l), n: (loc.confirms || []).length }) : tl('apL_checkedVol', { d: dateLong(loc.checked, l) }),
      tl('apL_link') + ': ' + BB.placeUrl(loc),
      '',
      tl('apL_law'),
      '',
      tl('apL_reply'),
      '',
      tl('apL_sign'),
      ap.from || blank
    ].filter(function (x) { return x !== null; }).join('\n');
  }
  function mailHref() {
    var subj = BBI.tl('apTitle', ap.lang) + ': ' + BBI.TL(ap.loc.title, ap.lang);
    var body = document.getElementById('apText') ? document.getElementById('apText').value : letter();
    return 'mailto:?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(body);
  }
  function refreshLetter() {
    var ta = document.getElementById('apText');
    if (ta && !ap.edited) ta.value = letter();
    var m = document.getElementById('apMail'); if (m) m.href = mailHref();
  }
  var apDlg = BB.dialog({
    cls: 'ap-dlg',
    render: function (el) {
      el.innerHTML = BB.closeBtn() + '<h2>' + icon('file-text') + esc(t('apTitle')) + '</h2>' +
        '<p class="ap-intro">' + esc(t('apIntro')) + '</p>' +
        '<div class="ap-fields">' +
          '<label><span>' + esc(t('apTo')) + '</span><input id="apTo" maxlength="120" value="' + esc(ap.to || BBI.tl('apToDefault', ap.lang)) + '"></label>' +
          '<label><span>' + esc(t('apFrom')) + '</span><input id="apFrom" maxlength="120" autocomplete="name" placeholder="' + esc(t('apFromPh')) + '" value="' + esc(ap.from) + '"></label>' +
        '</div>' +
        '<fieldset class="seg"><legend>' + icon('language') + esc(t('apLang')) + '</legend><div class="seg__btns">' +
          LANGS.map(function (L) {
            return '<button type="button" data-aplang="' + L.code + '" lang="' + L.code + '" aria-pressed="' + (L.code === ap.lang) + '">' + esc(L.name) + '</button>';
          }).join('') + '</div></fieldset>' +
        '<textarea id="apText" class="ap-text" rows="14" aria-label="' + esc(t('apTitle')) + '" spellcheck="false"></textarea>' +
        '<div class="ap-btns">' +
          '<button type="button" class="btn-primary" data-ap="copy">' + icon('copy') + esc(t('apCopy')) + '</button>' +
          (navigator.share ? '<button type="button" class="btn-ghost" data-ap="share">' + icon('share') + esc(t('apShare')) + '</button>' : '') +
          '<a class="btn-ghost" id="apMail" href="#" data-ap="mail">' + icon('mail') + esc(t('apEmail')) + '</a>' +
          '<button type="button" class="btn-ghost" data-ap="print">' + icon('printer') + esc(t('apPrint')) + '</button>' +
        '</div>' +
        '<p class="ap-where">' + icon('info-circle') + '<span>' + esc(t('apWhere')) + '</span></p>';
      document.getElementById('apText').value = ap.edited && ap.text ? ap.text : letter();
      document.getElementById('apMail').href = mailHref();
    },
    onClick: function (e) {
      var lb = e.target.closest('[data-aplang]');
      if (lb) {
        var keepTo = ap.to && ap.to !== BBI.tl('apToDefault', ap.lang);
        ap.lang = lb.getAttribute('data-aplang');
        if (!keepTo) ap.to = '';
        ap.edited = false;
        apDlg.render();
        if (!addrIn(ap.loc, ap.lang)) BB.geocode(BB_latlng(ap.loc), ap.lang).then(function (a) { if (a) refreshLetter(); });
        return;
      }
      var b = e.target.closest('[data-ap]'); if (!b) return;
      var text = document.getElementById('apText').value, act = b.getAttribute('data-ap');
      if (act === 'copy') {
        BB.copy(text).then(function () { BB.toast(t('apCopied')); }, function () {   // не вышло — выделяем текст, можно скопировать вручную
          var ta = document.getElementById('apText'); ta.focus(); ta.select();
        });
      }
      else if (act === 'share') navigator.share({ title: BBI.tl('apTitle', ap.lang), text: text }).catch(function () { /* закрыли */ });
      else if (act === 'mail') b.href = mailHref();
      else if (act === 'print') BB.print('<div class="pr-letter">' + esc(text) + '</div>', 'is-letter');
    }
  });
  document.addEventListener('input', function (e) {
    if (!apDlg.isOpen()) return;
    var id = e.target.id;
    if (id === 'apTo') { ap.to = e.target.value.trim(); refreshLetter(); }
    else if (id === 'apFrom') { ap.from = e.target.value.trim(); refreshLetter(); }
    else if (id === 'apText') { ap.edited = true; ap.text = e.target.value; var m = document.getElementById('apMail'); if (m) m.href = mailHref(); }
  });
  BB.appeal = function (loc) {
    var name = '';
    try { name = localStorage.getItem('bb-name') || ''; } catch (e) { /* ок */ }
    ap = { loc: loc, lang: BBI.lang(), to: '', from: ap.from || name, edited: false };
    apDlg.open();
    if (!addrIn(loc, ap.lang)) BB.geocode(BB_latlng(loc), ap.lang).then(function (a) { if (a && apDlg.isOpen() && ap.loc === loc) refreshLetter(); });
  };

  /* ---------- Открытые данные: таблица (CSV для Excel) и GeoJSON ---------- */
  function stamp() { return new Date().toISOString().slice(0, 10); }
  function csv() {
    var l = BBI.lang(), sep = l === 'en' ? ',' : ';';
    var q = function (v) { v = String(v == null ? '' : v); return /[";,\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var rows = LOC.map(function (loc) {
      var ll = BB_latlng(loc);
      return [loc.id, BBI.TL(loc.title, l), addrIn(loc, l), (+ll[0]).toFixed(6), (+ll[1]).toFixed(6),
        BBI.TL(C[loc.category].label, l), BBI.TL(S[loc.status].label, l), issuesIn(loc, l).join('; '), whoIn(loc, l),
        (loc.confirms || []).length, BB.comments(loc).length, BBI.tl(loc.user ? 'srcUser' : 'srcVol', l), loc.checked || '',
        BBI.tl(loc.photo ? 'yes' : 'no', l), BB.placeUrl(loc), noiseOf(loc) ? noiseOf(loc).db : ''];
    });
    return '﻿' + [BBI.tl('csvHead', l)].concat(rows).map(function (r) { return r.map(q).join(sep); }).join('\r\n');
  }
  function geojson() {
    return JSON.stringify({
      type: 'FeatureCollection',
      features: LOC.map(function (loc) {
        var ll = BB_latlng(loc);
        return {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [+(+ll[1]).toFixed(6), +(+ll[0]).toFixed(6)] },
          properties: {
            id: loc.id, title_ky: BBI.TL(loc.title, 'ky'), title_ru: BBI.TL(loc.title, 'ru'), title_en: BBI.TL(loc.title, 'en'),
            address: addrIn(loc, 'ru'), category: loc.category, status: loc.status, priority: Math.round(BB.priority(loc) * 10) / 10,
            problems: BB.problems(loc), problems_ru: issuesIn(loc, 'ru'), affects: loc.affects || [],
            confirmations: (loc.confirms || []).length, reviews: BB.comments(loc).length,
            source: loc.user ? 'resident' : 'volunteer', checked: loc.checked || '', has_photo: !!loc.photo, url: BB.placeUrl(loc),
            noise_db: noiseOf(loc) ? noiseOf(loc).db : null, noise_measurements: noiseOf(loc) ? noiseOf(loc).n : 0,
            sudden_noises: noiseOf(loc) ? noiseOf(loc).sudden : false
          }
        };
      })
    }, null, 1);
  }

  /* ---------- Отчёт для печати / PDF ---------- */
  function reportHTML() {
    var s = BB.stats(), list = ranked(), l = BBI.lang();
    var tr = function (cells) { return '<tr>' + cells.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; };
    return '<div class="rp">' +
      '<header class="rp__head"><div class="rp__brand">' + icon('map-2') + '<b>Infranalysis</b></div>' +
        '<h1>' + esc(t('rpTitle')) + ' — ' + esc(T(CITY.name)) + '</h1>' +
        '<p>' + esc(t('rpDate', { d: dateLong(new Date(), l) })) + '</p>' +
        '<p>' + esc(t('rpTotals', { n: s.total, b: s.barriers, u: s.users })) + '</p></header>' +
      '<div class="rp__cols"><section><h2>' + esc(t('byProblem')) + '</h2><table class="rp__t"><tbody>' +
        s.rows.filter(function (r) { return r.n; }).map(function (r) { return tr([esc(T(P[r.key].label)), '<b>' + r.n + '</b>']); }).join('') +
      '</tbody></table></section><section><h2>' + esc(t('byGroup')) + '</h2><table class="rp__t"><tbody>' +
        Object.keys(G).map(function (g) { return tr([esc(T(G[g].label)), '<b>' + s.groups[g] + '</b>']); }).join('') +
      '</tbody></table></section></div>' +
      '<h2>' + esc(t('rpList')) + '</h2>' +
      '<table class="rp__t rp__list"><thead><tr>' + t('rpCols').map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        list.map(function (x, i) {
          var loc = x.loc;
          return tr([String(i + 1), '<b>' + esc(T(loc.title)) + '</b><br><small>' + esc(T(C[loc.category].label)) + '</small>',
            esc(addrIn(loc, l) || '—') + '<br><small>' + ll6(loc) + '</small>', esc(T(S[loc.status].label)),
            esc(issuesIn(loc, l).join('; ')), esc(whoIn(loc, l)), String((loc.confirms || []).length)]);
        }).join('') +
      '</tbody></table>' +
      '<p class="rp__foot">' + esc(t('rpFoot')) + ' ' + esc(location.href.split(/[?#]/)[0]) + '</p></div>';
  }

  /* ---------- Раздел в «Статистике»: исправить в первую очередь + выгрузка ---------- */
  BB.cityHTML = function () {
    var top = ranked().slice(0, 5);
    return (top.length ? '<div class="ptitle">' + icon('flag') + esc(t('prioTitle')) + '</div><p class="spanel__hint">' + esc(t('prioHint')) + '</p>' +
      '<ol class="prio">' + top.map(function (x) {
        return '<li><button type="button" class="prio__item" data-open="' + esc(x.loc.id) + '">' +
          '<span class="prio__dot" style="--c:' + S[x.loc.status].color + '"></span>' +
          '<span class="prio__name">' + esc(T(x.loc.title)) + '</span>' +
          '<span class="prio__meta">' + esc(T(S[x.loc.status].label)) + ' · ' + esc(t('problemsN', { n: BB.issues(x.loc).length })) + '</span>' +
          icon('chevron-right') + '</button></li>';
      }).join('') + '</ol>' : '') +
      '<div class="ptitle">' + icon('building-community') + esc(t('forCity')) + '</div><p class="spanel__hint">' + esc(t('forCityHint')) + '</p>' +
      '<div class="city-btns">' +
        '<button type="button" class="btn-ghost" data-city="csv">' + icon('file-spreadsheet') + esc(t('exCsv')) + '</button>' +
        '<button type="button" class="btn-ghost" data-city="geo">' + icon('database') + esc(t('exGeo')) + '</button>' +
        '<button type="button" class="btn-ghost" data-city="print">' + icon('printer') + esc(t('exPrint')) + '</button>' +
      '</div>';
  };
  /* Адреса меток жителей (у них только координаты) — узнаём заранее, когда открыта «Статистика» */
  var prefetching = null;
  function prefetchAddresses() {
    if (prefetching) return prefetching;
    var list = LOC.filter(function (l) { return !addrIn(l, BBI.lang()); }).slice(0, 12);
    prefetching = Promise.all(list.map(function (l) { return BB.geocode(BB_latlng(l)); }))
      .then(function () { prefetching = null; }, function () { prefetching = null; });
    return prefetching;
  }
  document.getElementById('statsBtn').addEventListener('click', prefetchAddresses);

  document.addEventListener('click', function (e) {
    var o = e.target.closest('[data-open]');
    if (o && o.closest('.spanel')) {
      if (BB.closeStats) BB.closeStats();
      BB.openPlace(o.getAttribute('data-open'));
      return;
    }
    var b = e.target.closest('[data-city]'); if (!b || b.disabled) return;
    if (!LOC.length) { BB.toast(t('exEmpty')); return; }
    var act = b.getAttribute('data-city');
    b.disabled = true;                                                      // ждём адреса не дольше 5 секунд
    Promise.race([prefetchAddresses(), new Promise(function (r) { setTimeout(r, 5000); })]).then(function () {
      b.disabled = false;
      if (act === 'csv') { BB.download('infranalysis-' + stamp() + '.csv', csv(), 'text/csv;charset=utf-8'); BB.toast(t('exDone')); }
      else if (act === 'geo') { BB.download('infranalysis-' + stamp() + '.geojson', geojson(), 'application/geo+json'); BB.toast(t('exDone')); }
      else if (act === 'print') BB.print(reportHTML(), 'is-report');
    });
  });
  BB.cityData = { csv: csv, geojson: geojson, reportHTML: reportHTML, letter: function (loc, l) { var old = ap; ap = { loc: loc, lang: l || 'ru', to: '', from: '' }; var s = letter(); ap = old; return s; } };
})();
