/* ================= КАРТА, МЕТКИ, ФИЛЬТРЫ, ПОИСК, СПИСОК ================= */
(function () {
  var CITY = window.CITY, C = window.CATEGORIES, G = window.GROUPS, S = window.STATUS, LOC = window.LOCATIONS;
  var BB = window.BB = window.BB || {};
  var t = BBI.t, T = BBI.T;
  var $ = function (id) { return document.getElementById(id); };
  var byId = {}; LOC.forEach(function (l) { byId[l.id] = l; });
  var markers = {}, firstList = true;
  var P = window.PROBLEMS || {};
  var state = { cats: new Set(Object.keys(C)), statuses: new Set(Object.keys(S)), group: null, problem: null, activeId: null, q: '', me: null };
  var isMobile = function () { return window.matchMedia('(max-width: 760px)').matches; };
  var calm = function () { return !!(BB.reduceMotion && BB.reduceMotion()); };   // «Анимация: выключена»

  BB.byId = byId;
  BB.problems = function (loc) { return loc.problems || []; };
  /* Что мешает / что хорошо. У сообщений жителей — из выбранных типов проблем + их текста */
  BB.issues = function (loc) {
    if (!loc.user) return T(loc.issues) || [];
    return BB.problems(loc).map(function (p) { return P[p] ? T(P[p].label) : p; })
      .concat(loc.status !== 'good' && loc.text ? [loc.text] : []);
  };
  BB.good = function (loc) {
    if (!loc.user) return T(loc.good) || [];
    return loc.status === 'good' && loc.text ? [loc.text] : [];
  };
  BB.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  };

  /* ---------- Отзывы: примеры из data.js + новые (в браузере или в облаке) ---------- */
  var KEY = 'bb-comments-v1', saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
  /* Все записи о месте: отзывы и замеры шума (тип 'noise', см. noise.js) */
  BB.allComments = function (loc) {
    return (loc.comments || []).concat(saved[loc.id] || [], (BB.cloud && BB.cloud.comments[loc.id]) || []);
  };
  BB.comments = function (loc) {                                       // только отзывы — без замеров шума
    return BB.allComments(loc).filter(function (c) { return c.type !== 'noise'; });
  };
  BB.addComment = function (loc, c) {
    if (BB.cloud) {                                                    // облако Firebase: отзыв увидят все
      BB.cloud.addComment(loc, c).catch(function (err) { console.warn('Firebase:', err.message); BB.toast(t('cloudError')); });
    } else {
      (saved[loc.id] = saved[loc.id] || []).push(c);
      try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* приватный режим — просто не сохраняем */ }
    }
    updateStats(false);
  };
  /* Пришли новые отзывы или замеры шума — обновляем список (и цвета меток для «чувствительных к шуму») */
  function onNoiseData() {
    updateStats(false);
    if (!document.body.classList.contains('app-ready')) return;
    if (state.group === 'sensory') applyFilters(true); else renderList();
  }
  document.addEventListener('bb:comments', onNoiseData);
  document.addEventListener('bb:noise', onNoiseData);

  /* Статус точки с учётом выбранной группы людей:
     если барьер не мешает выбранной группе — для неё место «доступно».
     Для чувствительных к шуму и свету важнее всего замеры шумомера и проблемы «громко / ярко / людно». */
  /* Проблемы места, которые мешают группе g (по PROBLEMS[…].who в data.js) */
  function probsFor(loc, g) {
    return BB.problems(loc).filter(function (p) { return P[p] && (P[p].who || []).indexOf(g) >= 0; });
  }
  BB.effStatus = function (loc, group) {
    var g = group === undefined ? state.group : group;
    if (!g) return loc.status;
    var listed = (loc.affects || []).indexOf(g) >= 0, probs = probsFor(loc, g);
    if (g === 'sensory') {
      var nz = BB.noiseLevel ? BB.noiseLevel(loc) : null;
      if (nz) probs = probs.filter(function (p) { return p !== 'loud'; });    // шум измерен — верим шумомеру
      var st = nz ? nz.status : 'good';
      if (probs.length) st = worse(st, loc.status === 'good' ? 'mid' : loc.status);   // ярко / людно (и «громко», если не меряли)
      else if (!nz && listed) st = loc.status;
      return st;
    }
    if (!listed && !probs.length) return 'good';                       // этой группе место не мешает
    return probs.length && loc.status === 'good' ? 'mid' : loc.status;
  };
  function worse(a, b) { var r = { good: 0, mid: 1, bad: 2 }; return r[a] >= r[b] ? a : b; }

  /* ---------- Карта ---------- */
  var map = L.map('map', { zoomControl: false }).setView(CITY.center, CITY.zoom);
  L.control.zoom({ position: 'topright' }).addTo(map);
  // Бесплатные тайлы OpenStreetMap; цвет подстраивают CSS-фильтры (style.css, theme.css)
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);
  BB.map = map;
  /* Плавный перелёт — или сразу, если анимация выключена */
  BB.moveTo = function (ll, z) {
    if (calm()) map.setView(ll, z, { animate: false }); else map.flyTo(ll, z, { duration: 1.1 });
  };

  function makeIcon(loc, delay, extra) {
    var st = BB.effStatus(loc);
    var cls = 'pin pin--' + st + (loc.user ? ' pin--user' : '') + (loc._pop ? ' is-pop' : '') +
      (loc.id === state.activeId ? ' is-active' : '') + (extra ? ' ' + extra : '');
    var html = '<div class="' + cls + '" style="--c:' + S[st].color + ';--d:' + (delay || 0) + 's">' +
      '<span class="pin__pulse"></span><span class="pin__body">' + icon(C[loc.category].icon) + '</span>' +
      (loc.user ? '<span class="pin__user">' + icon('user') + '</span>' : '') + '</div>';
    return L.divIcon({ className: 'pin-wrap', html: html, iconSize: [36, 46], iconAnchor: [18, 42], tooltipAnchor: [0, -40] });
  }
  /* Подпись метки для экранного диктора: «Остановка …, недоступно» */
  function labelMarker(m, loc) {
    var el = m && m.getElement();
    if (el) el.setAttribute('aria-label', T(loc.title) + ', ' + T(S[BB.effStatus(loc)].label));
  }

  /* ---------- Поиск ---------- */
  function norm(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е'); }
  function allText(v) {
    if (!v) return '';
    if (Array.isArray(v)) return v.map(allText).join(' ');
    if (typeof v === 'object') return Object.keys(v).map(function (k) { return allText(v[k]); }).join(' ');
    return String(v);
  }
  function haystack(loc) {
    return norm([allText(loc.title), allText(loc.address), allText(C[loc.category] && C[loc.category].label),
      allText(loc.issues), allText(loc.good), loc.text || '', loc.author || '',
      BB.problems(loc).map(function (p) { return P[p] ? allText(P[p].label) : p; }).join(' ')].join(' '));
  }
  function matchQuery(loc) {
    if (!state.q) return true;
    var h = haystack(loc);
    return state.q.split(/\s+/).every(function (w) { return h.indexOf(w) >= 0; });
  }
  function isVisible(loc) {
    return state.cats.has(loc.category) && state.statuses.has(BB.effStatus(loc)) &&
      (!state.problem || BB.problems(loc).indexOf(state.problem) >= 0) && matchQuery(loc);
  }

  function createMarker(loc, delay) {
    var m = markers[loc.id] = L.marker(BB_latlng(loc), { icon: makeIcon(loc, delay), riseOnHover: true });
    m.bindTooltip(BB.esc(T(loc.title)), { direction: 'top', className: 'pin-tip' });
    m.on('click', function () { BB.openPlace(loc.id); });
    m.on('add', function () { labelMarker(m, loc); });
    return m;
  }

  /* Новая точка (сообщение жителя): на карту с анимацией, в список и счётчики */
  BB.addPlace = function (loc) {
    if (byId[loc.id]) return;
    byId[loc.id] = loc;
    if (LOC.indexOf(loc) < 0) LOC.push(loc);
    document.dispatchEvent(new CustomEvent('bb:places'));
    if (!document.body.classList.contains('app-ready') || markers[loc.id]) return; // иначе появится вместе со всеми
    var m = createMarker(loc, 0.1);
    m._bbHidden = !isVisible(loc);
    if (!m._bbHidden) m.addTo(map);
    renderList(); updateStats(false);
  };

  /* Убрать точку (её удалили из облака) */
  BB.removePlace = function (id) {
    var loc = byId[id]; if (!loc) return;
    if (state.activeId === id) BB.closePlace();
    if (markers[id]) { map.removeLayer(markers[id]); delete markers[id]; }
    delete byId[id];
    var i = LOC.indexOf(loc); if (i >= 0) LOC.splice(i, 1);
    renderList(); updateStats(false);
    document.dispatchEvent(new CustomEvent('bb:places'));
  };

  /* Фильтр «показать только места с этой проблемой» (из статистики и бота) */
  BB.setProblem = function (p) {
    state.problem = P[p] ? p : null;
    if (state.problem) { state.cats = new Set(Object.keys(C)); state.statuses = new Set(Object.keys(S)); }
    renderChips(); applyFilters();
    if (!state.problem) return;
    BB.toast(t('showing', { label: T(P[p].label) }));
    var pts = LOC.filter(isVisible).map(BB_latlng);
    if (pts.length) {
      var mob = isMobile(), o = { paddingTopLeft: mob ? [30, 150] : [360, 110], paddingBottomRight: mob ? [30, 120] : [70, 70], maxZoom: 17 };
      if (calm()) map.fitBounds(pts, Object.assign(o, { animate: false })); else map.flyToBounds(pts, Object.assign(o, { duration: 1 }));
    }
  };

  function dropMarkers() {
    var i = 0;
    LOC.forEach(function (loc) {
      var delay = 0.45 + (i++) * 0.11, m = markers[loc.id];
      if (!m) {
        m = createMarker(loc, delay);
      } else {
        m.setIcon(makeIcon(loc, delay));
      }
      m._bbHidden = !isVisible(loc);
      if (m._bbHidden) map.removeLayer(m); else { m.addTo(map); labelMarker(m, loc); }
    });
  }

  function applyFilters(repaint) {
    LOC.forEach(function (loc, i) {
      var m = markers[loc.id]; if (!m) return;
      var vis = isVisible(loc);
      if (vis && (m._bbHidden || repaint)) {
        m._bbHidden = false;
        m.setIcon(makeIcon(loc, i * 0.04, 'is-back'));
        m.addTo(map);
        labelMarker(m, loc);
      } else if (!vis && !m._bbHidden) {
        m._bbHidden = true;
        var pin = m.getElement() && m.getElement().querySelector('.pin');
        if (pin) pin.classList.add('is-hidden');
        setTimeout(function () { if (m._bbHidden) map.removeLayer(m); }, 360);
      }
    });
    renderList();
  }

  /* ---------- Фильтры ---------- */
  function chip(label, pressed, onClick) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.innerHTML = label;
    b.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    b.addEventListener('click', onClick);
    return b;
  }
  function renderChips() {
    var cat = $('catChips'), grp = $('groupChips'), leg = $('legend');
    cat.innerHTML = ''; grp.innerHTML = ''; leg.innerHTML = '';
    if (state.problem) {                                                   // активный фильтр по проблеме — с крестиком
      var pc = chip(icon(P[state.problem].icon) + BB.esc(t('showing', { label: T(P[state.problem].label) })) + icon('x'), true,
        function () { BB.setProblem(null); });
      pc.classList.add('chip--problem');
      cat.appendChild(pc);
    }
    Object.keys(C).forEach(function (k) {
      cat.appendChild(chip(icon(C[k].icon) + BB.esc(T(C[k].label)), state.cats.has(k), function () {
        state.cats.has(k) ? state.cats.delete(k) : state.cats.add(k);
        renderChips(); applyFilters();
      }));
    });
    grp.appendChild(chip(icon('users') + t('all'), !state.group, function () { setGroup(null); }));
    Object.keys(G).forEach(function (k) {
      grp.appendChild(chip(icon(G[k].icon) + BB.esc(T(G[k].label)), state.group === k, function () { setGroup(state.group === k ? null : k); }));
    });
    Object.keys(S).forEach(function (k) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'legend__row';
      b.setAttribute('aria-pressed', state.statuses.has(k) ? 'true' : 'false');
      b.innerHTML = '<span class="dot" style="--c:' + S[k].color + '"></span>' + BB.esc(T(S[k].label));
      b.addEventListener('click', function () {
        state.statuses.has(k) ? state.statuses.delete(k) : state.statuses.add(k);
        renderChips(); applyFilters();
      });
      leg.appendChild(b);
    });
  }
  function setGroup(g) {
    state.group = g;
    renderChips(); applyFilters(true);
    if (g) BB.toast(t('groupToast', { g: T(G[g].label) }));
  }
  BB.setGroup = setGroup;

  /* ---------- Список точек ---------- */
  var ORDER = { bad: 0, mid: 1, good: 2 };
  function distTo(loc) { return state.me ? BB.distance(state.me, BB_latlng(loc)) : 0; }
  function renderList() {
    var ul = $('placeList'), list = LOC.filter(isVisible).sort(function (a, b) {
      return state.me ? distTo(a) - distTo(b) : ORDER[BB.effStatus(a)] - ORDER[BB.effStatus(b)];
    });
    $('listCount').textContent = list.length;
    var emptyMsg = state.q && LOC.length ? t('noFound', { q: state.q }) : t(LOC.length ? 'empty' : 'noPlaces');
    ul.innerHTML = list.length ? '' : '<li class="plist__empty">' + BB.esc(emptyMsg) + '</li>';
    list.forEach(function (loc, i) {
      var st = BB.effStatus(loc), li = document.createElement('li'), n = BB.issues(loc).length;
      var nz = BB.noiseLevel ? BB.noiseLevel(loc) : null;
      li.style.animationDelay = (firstList ? 300 + i * 30 : i * 20) + 'ms';
      li.style.setProperty('--c', S[st].color);
      if (loc.id === state.activeId) li.className = 'is-active';
      li.dataset.id = loc.id;
      li.tabIndex = 0;
      li.setAttribute('role', 'button');
      li.innerHTML = '<span class="plist__icon">' + icon(C[loc.category].icon) + '</span>' +
        '<span class="plist__text"><span class="plist__title">' + BB.esc(T(loc.title)) + '</span>' +
        '<span class="plist__meta"><span class="dot"></span>' +
        BB.esc(T(S[st].label)) + (n ? ' · ' + t('problemsN', { n: n }) : '') +
        (state.me ? ' · <b>' + BB.esc(BB.fmtDist(distTo(loc))) + '</b>' : '') +
        (nz ? ' · <span class="plist__noise" style="--c:' + nz.band.color + '">' + icon('volume') + nz.db + ' ' + BB.esc(t('dbUnit')) + '</span>' : '') +
        (loc.user ? ' · ' + icon('user') : '') + '</span></span>';
      li.addEventListener('click', function () { BB.openPlace(loc.id); });
      li.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); BB.openPlace(loc.id); }
      });
      ul.appendChild(li);
    });
    firstList = false;
  }

  /* Поиск: по названию, адресу, типу места и проблемам — на всех трёх языках */
  var qTimer = null;
  $('findInput').addEventListener('input', function (e) {
    clearTimeout(qTimer);
    var v = norm(e.target.value).trim().replace(/\s+/g, ' ');
    qTimer = setTimeout(function () { if (v !== state.q) { state.q = v; applyFilters(); } }, 150);
  });

  /* «Рядом со мной»: точка «Вы здесь», список — по расстоянию */
  var me = null, meRing = null;
  function setNear(on) {
    var btn = $('nearBtn');
    if (!on) {
      state.me = null; btn.setAttribute('aria-pressed', 'false');
      if (me) { map.removeLayer(me); map.removeLayer(meRing); me = meRing = null; }
      renderList(); return;
    }
    if (!navigator.geolocation) { BB.toast(t('nearFail')); return; }
    btn.classList.add('is-busy');
    navigator.geolocation.getCurrentPosition(function (pos) {
      btn.classList.remove('is-busy');
      var ll = [pos.coords.latitude, pos.coords.longitude];
      state.me = ll; btn.setAttribute('aria-pressed', 'true');
      if (!me) {
        meRing = L.circle(ll, { radius: Math.min(pos.coords.accuracy || 40, 300), color: '#1d4ed8', weight: 1, fillOpacity: 0.08, interactive: false }).addTo(map);
        me = L.marker(ll, { keyboard: false, zIndexOffset: 500,
          icon: L.divIcon({ className: 'me-wrap', html: '<span class="me-dot"></span>', iconSize: [22, 22], iconAnchor: [11, 11] }) }).addTo(map);
        me.bindTooltip(BB.esc(t('youHere')), { direction: 'top', className: 'pin-tip', offset: [0, -10] });
      } else { me.setLatLng(ll); meRing.setLatLng(ll); }
      BB.moveTo(ll, Math.max(map.getZoom(), 16));
      renderList();
      BB.toast(t('nearOn'));
    }, function () { btn.classList.remove('is-busy'); BB.toast(t('nearFail')); },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }
  $('nearBtn').addEventListener('click', function () { setNear(!state.me); });
  BB.myLocation = function () { return state.me; };
  BB.nearMe = function () { setNear(true); };                          // из ИИ-помощника: «что рядом со мной?»

  /* ---------- Открыть / закрыть место ---------- */
  function setActive(id) {
    var prev = state.activeId && markers[state.activeId];
    if (prev && prev.getElement()) { prev.getElement().querySelector('.pin').classList.remove('is-active'); prev.setZIndexOffset(0); }
    state.activeId = id;
    var m = id && markers[id];
    if (m && m.getElement()) { m.getElement().querySelector('.pin').classList.add('is-active'); m.setZIndexOffset(1000); }
    document.querySelectorAll('#placeList li').forEach(function (li) { li.classList.toggle('is-active', li.dataset.id === id); });
  }
  function flyToPlace(loc) {
    var z = Math.max(map.getZoom(), 17), size = map.getSize(), dx = 0, dy = 0;
    if (isMobile()) dy = size.y / 2 - Math.max(150, size.y * 0.2);
    else dx = 50;
    var p = map.project(BB_latlng(loc), z).add([dx, dy]);
    BB.moveTo(map.unproject(p, z), z);
  }
  BB.openPlace = function (id) {
    var loc = byId[id]; if (!loc) return;
    if (!isVisible(loc)) {
      state.cats.add(loc.category); state.statuses.add(BB.effStatus(loc));
      if (!matchQuery(loc)) { state.q = ''; $('findInput').value = ''; }
      renderChips(); applyFilters();
    }
    setActive(id);
    flyToPlace(loc);
    $('side').classList.remove('is-open'); $('sideToggle').setAttribute('aria-expanded', 'false');
    if (BB.renderPanel) BB.renderPanel(loc);
    document.body.classList.add('panel-open');
  };
  BB.closePlace = function () {
    setActive(null);
    document.body.classList.remove('panel-open');
    if (BB.hidePanel) BB.hidePanel();
  };

  /* Ссылка вида ?place=… сразу открывает место (метки из облака приходят чуть позже — ждём их) */
  function openFromLink() {
    var m = location.search.match(/[?&]place=([^&#]+)/); if (!m) return;
    var id = decodeURIComponent(m[1]);
    var tryOpen = function () {
      if (!byId[id]) return;
      document.removeEventListener('bb:places', tryOpen);
      setTimeout(function () { BB.openPlace(id); }, 300);
    };
    if (byId[id]) { tryOpen(); return; }
    document.addEventListener('bb:places', tryOpen);
    setTimeout(function () { document.removeEventListener('bb:places', tryOpen); }, 20000);
  }

  /* ---------- Счётчики ---------- */
  function countUp(el, to, animate) {
    if (!animate || calm()) { el._run = (el._run || 0) + 1; el.textContent = to; return; }
    var t0 = performance.now(), dur = 1400, run = el._run = (el._run || 0) + 1;   // новое число отменяет старую анимацию
    (function step(now) {
      if (el._run !== run) return;
      var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(to * e);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  function updateStats(animate) {
    var issues = 0, comments = 0;
    LOC.forEach(function (l) { issues += BB.issues(l).length; comments += BB.comments(l).length; });
    countUp($('statPoints'), LOC.length, animate);
    countUp($('statIssues'), issues, animate);
    countUp($('statComments'), comments, animate);
  }

  /* ---------- Тост ---------- */
  var toastTimer;
  BB.toast = function (msg) {
    var el = $('toast'); el.textContent = msg; el.classList.add('is-on');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 2800);
  };

  /* ---------- Язык ---------- */
  function applyLang() {
    $('districtName').textContent = T(CITY.district) + ' · ' + T(CITY.name);
    var L = LANGS.filter(function (x) { return x.code === BBI.lang(); })[0];
    $('langCode').textContent = L ? L.short : 'RU';
    LOC.forEach(function (loc) {
      if (!markers[loc.id]) return;
      markers[loc.id].setTooltipContent(BB.esc(T(loc.title)));
      labelMarker(markers[loc.id], loc);
    });
    if (me) me.setTooltipContent(BB.esc(t('youHere')));
    renderChips(); renderList();
    if (state.activeId && BB.renderPanel) BB.renderPanel(byId[state.activeId]);
  }
  document.addEventListener('bb:lang', applyLang);

  /* ---------- Запуск ---------- */
  $('sideToggle').addEventListener('click', function () {
    var open = $('side').classList.toggle('is-open');
    $('sideToggle').setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  $('langBtn').addEventListener('click', function () { if (BB.chooseLang) BB.chooseLang(); });
  document.addEventListener('bb:ready', function () {
    map.invalidateSize();
    firstList = true;
    renderChips(); renderList(); dropMarkers();
    setTimeout(function () { updateStats(true); }, 500);
    openFromLink();
  });
  applyLang();
})();
