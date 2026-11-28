/* ================= ШУМОМЕР: громкость вокруг в децибелах + уровень шума у мест =================
   Микрофон → Web Audio → среднеквадратичная громкость → примерные дБ (как у обычного шумомера, ±5–10 дБ).
   Звук НЕ записывается и никуда не отправляется — считаем только громкость, прямо на устройстве.
   Замер можно сохранить для места (запись типа 'noise' рядом с отзывами): его увидят все,
   а фильтр «Чувствительные к шуму и свету» покажет тихие и шумные места. */
(function () {
  var BB = window.BB, esc = BB.esc, t = BBI.t, T = BBI.T;
  var AC = window.AudioContext || window.webkitAudioContext;
  BB.canMeasure = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && AC && window.isSecureContext !== false);
  var DURATION = 10000, OFFSET = 94, CAL_KEY = 'bb-noise-cal';
  var cal = 0;
  try { cal = Math.max(-20, Math.min(20, parseInt(localStorage.getItem(CAL_KEY), 10) || 0)); } catch (e) { cal = 0; }

  /* Громкость: до 45 дБ — очень тихо, 45–65 — спокойно, 65–80 — громко, от 80 — очень громко */
  var BANDS = [
    { max: 45, key: 'nzB0', desc: 'nzD0', ex: 'nzEx0', status: 'good', color: '#16a34a' },
    { max: 65, key: 'nzB1', desc: 'nzD1', ex: 'nzEx1', status: 'good', color: '#65a30d' },
    { max: 80, key: 'nzB2', desc: 'nzD2', ex: 'nzEx2', status: 'mid', color: '#d97706' },
    { max: Infinity, key: 'nzB3', desc: 'nzD3', ex: 'nzEx3', status: 'bad', color: '#dc2626' }
  ];
  BB.noiseBand = function (db) { for (var i = 0; i < BANDS.length; i++) if (db < BANDS[i].max) return BANDS[i]; return BANDS[3]; };
  function num(v) { var n = typeof v === 'string' ? parseFloat(v) : v; return typeof n === 'number' && isFinite(n) ? n : null; }
  function isSudden(db, peak) { return peak - db >= 15 && peak >= 70; }   // резкие хлопки, сигналы, крики

  /* Все замеры места: записи 'noise' и поле noise у самой точки (волонтёры, метка «шумное место») */
  BB.noiseSamples = function (loc) {
    var list = (BB.allComments ? BB.allComments(loc) : []).filter(function (c) { return c.type === 'noise' && num(c.db) !== null; })
      .map(function (c) { var d = num(c.db), p = num(c.peak); return { db: d, peak: p === null ? d : p }; });
    var own = num(loc.noise);
    if (own !== null) { var op = num(loc.noisePeak); list.push({ db: own, peak: op === null ? own : op }); }
    return list;
  };
  /* Итог по месту: медиана замеров (один случайный замер не испортит картину) */
  BB.noiseLevel = function (loc) {
    var s = BB.noiseSamples(loc); if (!s.length) return null;
    var dbs = s.map(function (x) { return x.db; }).sort(function (a, b) { return a - b; }), m = Math.floor(dbs.length / 2);
    var med = dbs.length % 2 ? dbs[m] : (dbs[m - 1] + dbs[m]) / 2;
    var sudden = s.filter(function (x) { return isSudden(x.db, x.peak); }).length * 2 >= s.length;
    var band = BB.noiseBand(med), status = band.status;
    if (sudden && status === 'good') status = 'mid';
    return { db: Math.round(med), n: s.length, sudden: sudden, band: band, status: status };
  };

  /* ---------- Измерение ---------- */
  var st = { phase: 'idle', place: null, res: null, saved: false, err: '', calOpen: false };
  var run = null;
  function clampDb(v) { return Math.max(20, Math.min(130, v)); }
  function result() {
    if (!st.res) return null;
    var db = Math.round(clampDb(st.res.leq + cal)), peak = Math.round(clampDb(st.res.peak + cal));
    return { db: db, peak: Math.max(db, peak), sudden: isSudden(db, peak) };
  }
  function stopMeasure() {
    if (!run) return;
    clearInterval(run.timer);
    try { run.stream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) { /* ок */ }
    try { run.ctx.close(); } catch (e) { /* ок */ }
    run = null;
  }
  function fail(key) { stopMeasure(); st.phase = 'error'; st.err = key; dlg.render(); }
  function startMeasure() {
    if (!BB.canMeasure) { fail('nzNoSupport'); return; }
    stopMeasure();
    var ctx;
    try { ctx = new AC(); } catch (e) { fail('nzNoSupport'); return; }
    if (ctx.resume) ctx.resume();
    st.phase = 'measuring'; st.res = null; st.saved = false; dlg.render();
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false })
      .then(function (stream) {
        if (st.phase !== 'measuring' || !dlg.isOpen()) {                 // окно успели закрыть
          stream.getTracks().forEach(function (tr) { tr.stop(); }); try { ctx.close(); } catch (e) { /* ок */ } return;
        }
        if (ctx.resume) ctx.resume();
        var src = ctx.createMediaStreamSource(stream), hp = ctx.createBiquadFilter(), an = ctx.createAnalyser();
        hp.type = 'highpass'; hp.frequency.value = 100; hp.Q.value = 0.707;   // убираем гул ветра и стук по телефону
        an.fftSize = 2048; an.smoothingTimeConstant = 0;
        src.connect(hp); hp.connect(an);
        var buf = new Float32Array(an.fftSize);
        var r = run = { ctx: ctx, stream: stream, t0: Date.now(), level: null, sumE: 0, n: 0, peak: -Infinity };
        r.timer = setInterval(function () {
          an.getFloatTimeDomainData(buf);
          var sum = 0;
          for (var i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
          var raw = 20 * Math.log10(Math.max(Math.sqrt(sum / buf.length), 1e-7)) + OFFSET;
          r.level = r.level === null ? raw : r.level * 0.6 + raw * 0.4;      // «быстрая» шкала, как у шумомера
          r.sumE += Math.pow(10, raw / 10); r.n++;
          r.peak = Math.max(r.peak, raw);
          paint(clampDb(r.level + cal), clampDb(r.peak + cal), Math.max(0, Math.ceil((DURATION - (Date.now() - r.t0)) / 1000)));
          if (Date.now() - r.t0 >= DURATION) finish();
        }, 100);
      })
      .catch(function (err) {
        try { ctx.close(); } catch (e) { /* ок */ }
        fail(err && err.name === 'TypeError' ? 'nzNoSupport' : 'nzDenied');
      });
  }
  function finish() {
    if (!run) return;
    st.res = { leq: 10 * Math.log10(run.sumE / Math.max(1, run.n)), peak: run.peak };   // средний уровень (по энергии) и пик
    stopMeasure();
    st.phase = 'done'; dlg.render();
    var r = result(); BB.toast(r.db + ' ' + t('dbUnit') + ' — ' + t(BB.noiseBand(r.db).key));
  }

  /* Живые цифры и шкала (обновляются 10 раз в секунду, без перерисовки окна) */
  function pct(db) { return Math.max(0, Math.min(100, (db - 30) / 80 * 100)); }
  function paint(level, peak, left) {
    var b = BB.noiseBand(level), v = document.getElementById('nzVal');
    if (!v) return;
    v.textContent = Math.round(level);
    document.getElementById('nzBig').style.setProperty('--c', b.color);
    document.getElementById('nzBand').textContent = t(b.key);
    document.getElementById('nzFill').style.setProperty('--p', pct(level) + '%');
    document.getElementById('nzMark').style.left = pct(peak) + '%';
    var m = document.getElementById('nzMeter');
    m.setAttribute('aria-valuenow', Math.round(level)); m.setAttribute('aria-valuetext', Math.round(level) + ' ' + t('dbUnit') + ', ' + t(b.key));
    var p = document.getElementById('nzProg'); if (p && left !== undefined) p.textContent = t('nzListening', { s: left });
  }

  /* ---------- Окно шумомера ---------- */
  function big(v, band) {
    return '<div class="nz-big" id="nzBig" style="--c:' + (band ? band.color : 'var(--muted)') + '"><b id="nzVal">' + v + '</b><span>' + esc(t('dbUnit')) + '</span></div>' +
      '<div class="nz-band" id="nzBand">' + (band ? esc(t(band.key)) : '&nbsp;') + '</div>';
  }
  function bar() {
    return '<div class="nz-meter" id="nzMeter" role="meter" aria-valuemin="30" aria-valuemax="110" aria-valuenow="30">' +
      '<div class="nz-meter__track"><span class="nz-meter__fill" id="nzFill"></span><span class="nz-meter__mark" id="nzMark"></span></div>' +
      '<div class="nz-meter__ticks" aria-hidden="true"><span style="left:0">30</span><span style="left:' + pct(45) + '%">45</span>' +
      '<span style="left:' + pct(65) + '%">65</span><span style="left:' + pct(80) + '%">80</span><span style="left:100%">110</span></div></div>';
  }
  function legend(active) {
    return '<div class="nz-legend"><div class="ptitle">' + esc(t('nzScale')) + '</div><ul>' + BANDS.map(function (b, i) {
      var range = i === 0 ? '< 45' : i === BANDS.length - 1 ? '80+' : BANDS[i - 1].max + '–' + b.max;
      return '<li class="' + (b === active ? 'is-on' : '') + '" style="--c:' + b.color + '"><span class="nz-dot"></span>' +
        '<b>' + range + ' ' + esc(t('dbUnit')) + '</b><span>' + esc(t(b.key)) + ' — ' + esc(t(b.ex)) + '</span></li>';
    }).join('') + '</ul></div>';
  }
  function calHTML() {
    var v = (cal > 0 ? '+' : '') + cal + ' ' + esc(t('dbUnit'));
    return '<details class="nz-cal"' + (st.calOpen ? ' open' : '') + '><summary>' + esc(t('nzCal')) + ': <span id="nzCalVal">' + v + '</span></summary>' +
      '<p>' + esc(t('nzCalHint')) + '</p><div class="nz-cal__row">' +
      '<button type="button" class="btn-ghost" data-nz="cal-" aria-label="−1 ' + esc(t('dbUnit')) + '">−</button>' +
      '<button type="button" class="btn-ghost" data-nz="cal+" aria-label="+1 ' + esc(t('dbUnit')) + '">+</button></div></details>';
  }
  var dlg = BB.dialog({
    cls: 'nz-dlg',
    render: function (el) {
      var p = st.place, r = result(), band = r ? BB.noiseBand(r.db) : null, dbU = esc(t('dbUnit'));
      var html = BB.closeBtn() + '<h2>' + icon('ear') + esc(t('noiseFab')) + '</h2>' +
        (p ? '<p class="nz-place">' + icon('map-pin') + '<span>' + esc(t('nzFor', { name: T(p.title) })) + '</span></p>' : '');
      if (st.phase === 'idle') {
        html += '<p class="nz-intro">' + esc(t('nzIntro')) + '</p>' +
          '<p class="nz-priv">' + icon('lock') + '<span>' + esc(t('nzPrivacy')) + '</span></p>' +
          '<button type="button" class="btn-primary nz-go" data-nz="start">' + icon('microphone') + esc(t('nzStart')) + '</button>';
      } else if (st.phase === 'measuring') {
        html += big('—', null) + bar() + '<p class="nz-prog" id="nzProg">' + esc(t('nzListening', { s: Math.round(DURATION / 1000) })) + '</p>' +
          '<button type="button" class="btn-ghost nz-go" data-nz="stop">' + icon('player-stop') + esc(t('nzStop')) + '</button>';
      } else if (st.phase === 'done' && r) {
        var report = !p && (band.status !== 'good' || r.sudden);
        html += big(r.db, band) + bar() + '<p class="nz-desc">' + esc(t(band.desc)) + '</p>' +
          '<p class="nz-stats">' + esc(t('nzAvg')) + ': <b>' + r.db + ' ' + dbU + '</b> · ' + esc(t('nzPeak')) + ': <b>' + r.peak + ' ' + dbU + '</b></p>' +
          (r.sudden ? '<p class="nz-warn">' + icon('alert-triangle') + '<span>' + esc(t('nzSudden')) + '</span></p>' : '') +
          '<div class="nz-actions">' +
            (p ? (st.saved ? '<p class="nz-ok">' + icon('circle-check') + '<span>' + esc(t('nzSaved')) + '</span></p>'
                           : '<button type="button" class="btn-primary nz-go" data-nz="save">' + icon('check') + esc(t('nzSave')) + '</button>') : '') +
            (report ? '<button type="button" class="btn-primary nz-go" data-nz="report">' + icon('map-pin-plus') + esc(t('nzReport')) + '</button>' : '') +
            '<button type="button" class="btn-ghost nz-go" data-nz="start">' + icon('refresh') + esc(t('nzAgain')) + '</button>' +
          '</div>';
      } else {
        html += '<p class="nz-err">' + icon('alert-triangle') + '<span>' + esc(t(st.err || 'nzNoSupport')) + '</span></p>' +
          (BB.canMeasure ? '<button type="button" class="btn-primary nz-go" data-nz="start">' + icon('refresh') + esc(t('nzAgain')) + '</button>' : '');
      }
      html += '<p class="nz-note">' + esc(t('nzNote')) + '</p>' + legend(band) + calHTML();
      el.innerHTML = html;
      if (st.phase === 'done' && r) paint(r.db, r.peak);
      var a = document.activeElement;
      if (!a || a === document.body) { var f = el.querySelector('.nz-go'); if (f) f.focus({ preventScroll: true }); }
    },
    onClick: function (e) {
      var b = e.target.closest('[data-nz]'); if (!b) return;
      var act = b.getAttribute('data-nz');
      if (act === 'start') startMeasure();
      else if (act === 'stop') { if (run && run.n >= 10) finish(); else { stopMeasure(); st.phase = 'idle'; dlg.render(); } }
      else if (act === 'save') save();
      else if (act === 'report') { var r = result(); dlg.close(); if (BB.reportNoise) BB.reportNoise(r); }
      else if (act === 'cal-' || act === 'cal+') {
        cal = Math.max(-20, Math.min(20, cal + (act === 'cal+' ? 1 : -1)));
        try { localStorage.setItem(CAL_KEY, String(cal)); } catch (err) { /* ок */ }
        st.calOpen = true;
        if (st.phase === 'measuring') document.getElementById('nzCalVal').textContent = (cal > 0 ? '+' : '') + cal + ' ' + t('dbUnit');
        else { dlg.render(); var again = dlg.el().querySelector('[data-nz="' + act + '"]'); if (again) again.focus(); }
      }
    },
    onClose: function () { stopMeasure(); if (st.phase === 'measuring') st.phase = 'idle'; }
  });

  /* Сохранить замер для места — увидят все (с облаком) */
  function save() {
    var r = result(), p = st.place; if (!r || !p || st.saved) return;
    var name = '';
    try { name = localStorage.getItem('bb-name') || ''; } catch (e) { /* ок */ }
    BB.addComment(p, {
      name: name || t('anon'), type: 'noise', date: new Date().toISOString().slice(0, 10), db: r.db, peak: r.peak,
      text: r.db + ' ' + t('dbUnit') + ' — ' + t(BB.noiseBand(r.db).key) + (r.sudden ? '; ' + t('noiseSudden') : '')
    });
    st.saved = true; dlg.render();
    BB.toast(t('nzSaved'));
    document.dispatchEvent(new CustomEvent('bb:noise', { detail: { id: p.id } }));
    document.dispatchEvent(new CustomEvent('bb:action', { detail: { type: 'noise', id: p.id } }));
  }

  /* Открыть шумомер (для места или просто «где я сейчас»). Если микрофон уже разрешён — сразу меряем */
  BB.openNoise = function (place) {
    stopMeasure();
    st = { phase: 'idle', place: place || null, res: null, saved: false, err: '', calOpen: false };
    dlg.open();
    if (BB.canMeasure && navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'microphone' }).then(function (perm) {
        if (perm.state === 'granted' && st.phase === 'idle' && dlg.isOpen()) startMeasure();
      }).catch(function () { /* браузер не знает такого разрешения — ждём кнопку */ });
    }
  };
  document.getElementById('noiseFab').addEventListener('click', function () { BB.openNoise(null); });
  document.addEventListener('bb:lang', function () { if (dlg.isOpen() && st.phase !== 'measuring') dlg.render(); });
})();
