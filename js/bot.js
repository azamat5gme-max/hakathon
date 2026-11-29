/* ================= ИИ-ПОМОЩНИК =================
   1) Claude — когда доступен сервер с ключом: свой (node server.js) или адрес из js/ai-config.js.
      ИИ получает то, что сейчас на карте (метки волонтёров и жителей, отзывы, шум), и отвечает по этим данным:
      текст + места для кнопок «на карту» + одно действие (шумомер, маршрут, обращение…).
   2) Помощник по карте — без сервера: понимает вопросы на кыргызском, русском и английском,
      помнит, о каком месте шла речь, прощает опечатки и предлагает кнопки-действия. */
(function () {
  var BB = window.BB, LOC = window.LOCATIONS, C = window.CATEGORIES, S = window.STATUS, P = window.PROBLEMS, G = window.GROUPS;
  var t = BBI.t, T = BBI.T;
  var $ = function (id) { return document.getElementById(id); };
  var bot = $('bot'), fab = $('botFab'), msgs = $('botMsgs'), form = $('botForm'), input = $('botInput'), statusEl = $('botStatus');
  var API = String(window.AI_ENDPOINT || '').replace(/\/+$/, '');
  var history = [], aiMode = false, greeted = false, busy = false;
  var ctx = { group: null, place: null };                               // кто идёт и о каком месте говорили
  var isMobile = function () { return window.matchMedia('(max-width: 760px)').matches; };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var lc = function (s) { return s ? s.charAt(0).toLowerCase() + s.slice(1) : ''; };
  var who = function (g) { return BBI.raw('who')[g || 'all']; };
  var submitBtn = function () { return form.querySelector('button[type="submit"]'); };

  /* ---------- Кнопки-действия в ответах ---------- */
  var ACTIONS = {
    noise:  { icon: 'ear', label: 'noiseFab', run: function (loc) { if (BB.openNoise) BB.openNoise(loc || null); } },
    report: { icon: 'map-pin-plus', label: 'reportBtn', run: function () { if (isMobile()) close(); $('reportFab').click(); } },
    appeal: { icon: 'file-text', label: 'appealBtn', need: true, run: function (loc) { if (BB.appeal) BB.appeal(loc); } },
    route:  { icon: 'walk', label: 'routeBtn', need: true, run: function (loc) { window.open(BB.routeUrl(loc), '_blank', 'noopener'); } },
    near:   { icon: 'current-location', label: 'nearBtn', run: function () { if (isMobile()) close(); if (BB.nearMe) BB.nearMe(); } },
    a11y:   { icon: 'accessible', label: 'a11yTitle', run: function () { if (BB.openA11y) BB.openA11y(); } },
    stats:  { icon: 'chart-bar', label: 'statsBtn', run: function () { if (BB.openStats) BB.openStats(); } },
    about:  { icon: 'info-circle', label: 'aboutBtn', run: function () { if (BB.openAbout) BB.openAbout(); } }
  };

  /* ---------- Окно чата ---------- */
  function welcome() { say('bot', t('welcome'), null, [{ id: 'near' }, { id: 'noise' }]); }
  function open() {
    bot.classList.add('is-open'); bot.setAttribute('aria-hidden', 'false'); document.body.classList.add('bot-open');
    if (!greeted) { greeted = true; setTimeout(welcome, 350); }
    if (!isMobile()) setTimeout(function () { input.focus(); }, 400);
  }
  function close() { bot.classList.remove('is-open'); bot.setAttribute('aria-hidden', 'true'); document.body.classList.remove('bot-open'); }

  function fmt(text) { return BB.esc(text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  function say(who_, text, placeIds, actions) {
    var el = document.createElement('div');
    el.className = 'msg msg--' + who_;
    el.innerHTML = fmt(text);
    if (placeIds && placeIds.length) {
      var wrap = document.createElement('div');
      wrap.className = 'msg__places';
      placeIds.slice(0, 6).forEach(function (id, i) {
        var loc = BB.byId[id]; if (!loc) return;
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'msg__place';
        b.style.setProperty('--c', S[BB.effStatus(loc, ctx.group)].color);
        b.style.setProperty('--i', i);
        b.innerHTML = icon(C[loc.category].icon) + BB.esc(T(loc.title));
        b.addEventListener('click', function () { if (isMobile()) close(); BB.openPlace(id); });
        wrap.appendChild(b);
      });
      el.appendChild(wrap);
    }
    var acts = (actions || []).filter(function (a) {
      var sp = ACTIONS[a.id]; return sp && (!sp.need || (a.place && BB.byId[a.place]));
    }).slice(0, 3);
    if (acts.length) {
      var aw = document.createElement('div');
      aw.className = 'msg__acts';
      acts.forEach(function (a) {
        var sp = ACTIONS[a.id], b = document.createElement('button');
        b.type = 'button'; b.className = 'msg__act';
        b.innerHTML = icon(sp.icon) + BB.esc(t(sp.label));
        b.addEventListener('click', function () { sp.run(a.place ? BB.byId[a.place] : null); });
        aw.appendChild(b);
      });
      el.appendChild(aw);
    }
    msgs.appendChild(el);
    msgs.scrollTop = msgs.scrollHeight;
  }
  function typing() {
    var el = document.createElement('div');
    el.className = 'msg msg--bot typing';
    el.innerHTML = '<span></span><span></span><span></span>';
    msgs.appendChild(el); msgs.scrollTop = msgs.scrollHeight;
    return el;
  }
  function setStatus() { statusEl.textContent = aiMode ? t('botAi') : t('botLocal'); }
  function renderQuick() {
    var box = $('botQuick'); box.innerHTML = '';
    BBI.raw('quick').forEach(function (q) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = q;
      b.addEventListener('click', function () { send(q); });
      box.appendChild(b);
    });
  }

  /* ---------- Отправка ---------- */
  async function send(text) {
    text = (text || '').trim();
    if (!text || busy) return;
    busy = true; submitBtn().disabled = true;
    say('user', text); input.value = '';
    history.push({ role: 'user', content: text });

    var g = detectGroup(norm(text));
    if (g && g !== ctx.group && BB.setGroup) BB.setGroup(g);           // бот перекрашивает карту под человека
    if (g) ctx.group = g;

    var dots = typing(), t0 = Date.now(), answer;
    if (aiMode) {
      try {
        answer = await askAI();
      } catch (e) {
        answer = localAnswer(text);
        answer.text = t(e.message === 'rate' ? 'botBusy' : 'offlineNote') + '\n\n' + answer.text;
        if (e.message !== 'rate') { aiMode = false; setStatus(); }
      }
    } else {
      answer = localAnswer(text);
      await wait(Math.max(0, 600 - (Date.now() - t0)));
    }
    dots.remove();
    say('bot', answer.text, answer.places, answer.actions);
    if (answer.places && answer.places.length === 1) ctx.place = answer.places[0];
    history.push({ role: 'assistant', content: answer.text });
    busy = false; submitBtn().disabled = false;
  }

  /* ---------- Claude: что сейчас на карте — коротко, самые нужные для вопроса места ---------- */
  function allText(v) {
    if (!v) return '';
    if (Array.isArray(v)) return v.map(allText).join(' ');
    if (typeof v === 'object') return Object.keys(v).map(function (k) { return allText(v[k]); }).join(' ');
    return String(v);
  }
  function compact(l) {
    var ll = BB_latlng(l), nz = BB.noiseLevel ? BB.noiseLevel(l) : null;
    return {
      id: l.id, title: T(l.title), category: l.category, status: l.status, problems: BB.problems(l), affects: l.affects || [],
      address: T(l.address) || (BB.geoCached ? BB.geoCached(ll) : '') || '', lat: +(+ll[0]).toFixed(5), lng: +(+ll[1]).toFixed(5),
      text: l.user ? (l.text || '') : [].concat(T(l.issues) || []).join('; '), good: [].concat(T(l.good) || []).join('; '),
      tip: T(l.tip) || '', noise_db: nz ? nz.db : null, sudden_noise: !!(nz && nz.sudden),
      reviews: BB.comments(l).slice(-3).map(function (c) { return String(c.text || '').slice(0, 200); }),
      resident: !!l.user, confirms: (l.confirms || []).length, date: l.checked || ''
    };
  }
  function mapContext(q) {
    var me = BB.myLocation ? BB.myLocation() : null, qw = words(q);
    var ranked = LOC.map(function (l) {
      var sc = 0, hay = norm(allText(l.title) + ' ' + allText(l.address));
      qw.forEach(function (w) { if (hay.indexOf(w.slice(0, 5)) >= 0) sc += 3; });
      if (l.id === ctx.place) sc += 6;
      if (me) sc += Math.max(0, 3 - BB.distance(me, BB_latlng(l)) / 500);
      if (BB.priority) sc += BB.priority(l) / 10;
      return { l: l, sc: sc };
    }).sort(function (a, b) { return b.sc - a.sc; }).slice(0, 80);
    return {
      total: LOC.length, group: ctx.group || '', focus: ctx.place || '',
      me: me ? [+(+me[0]).toFixed(5), +(+me[1]).toFixed(5)] : null,
      places: ranked.map(function (x) { return compact(x.l); })
    };
  }
  async function askAI() {
    var h = history.slice(-11);
    while (h.length && h[0].role !== 'user') h.shift();
    var r = await fetch(API + '/api/chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: h, lang: BBI.lang(), context: mapContext(h[h.length - 1].content) })
    });
    if (r.status === 429) throw new Error('rate');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    var d = await r.json();
    var ids = (d.place_ids || []).filter(function (id) { return BB.byId[id]; });
    if (!ids.length) ids = placesIn(d.reply);
    if (d.group && G[d.group] && d.group !== ctx.group && BB.setGroup) { BB.setGroup(d.group); ctx.group = d.group; }
    var target = BB.byId[d.action_place_id] ? d.action_place_id : (ids[0] || ctx.place);
    return { text: d.reply || t('fallback'), places: ids, actions: d.action && ACTIONS[d.action] ? [{ id: d.action, place: target }] : [] };
  }
  /* Какие места упомянул ИИ (на любом из языков) — если он не вернул их id */
  function placesIn(text) {
    var low = String(text || '').toLowerCase(), ids = [];
    LOC.forEach(function (l) {
      var titles = typeof l.title === 'object' ? Object.keys(l.title).map(function (k) { return l.title[k]; }) : [l.title];
      var keys = [];
      titles.forEach(function (ti) { keys.push(ti, (ti.match(/[«“][^»”]+[»”]/) || [])[0], ti.split(' — ')[0]); });
      if (keys.some(function (k) { return k && k.length >= 5 && low.indexOf(k.toLowerCase()) >= 0; })) ids.push(l.id);
    });
    return ids;
  }

  /* ================= Помощник по карте (без сервера) ================= */
  function norm(s) { return String(s).toLowerCase().replace(/ё/g, 'е'); }
  function detectGroup(s) {
    if (/(незряч|слеп|слабовид|не вижу|плохо вижу|зрени|брайл|сокур|көзү көрбө|көзү начар|көрбөйм|blind|low vision|visually impaired|braille)/.test(s)) return 'blind';
    if (/(глух|слабослыш|не слышу|плохо слышу|по слуху|слуховой аппарат|сурдо|жестов|дүлөй|кулагы укпа|начар угам|deaf|hard of hearing|hearing aid|sign language)/.test(s)) return 'deaf';
    if (/(ментальн|умственн|интеллект|синдром дауна|особенност(ями|и) развития|акыл-эс|cognitive|intellectual|learning disab|down syndrome)/.test(s)) return 'cognitive';
    if (/(инвалид|колясочн|на коляске|на кресле|не хожу|майып|арабача|wheelchair|disabled|can'?t walk|♿)/.test(s)) return 'wheelchair';
    if (/(детск|ребен|малыш|младен|мама|мамы|маме|мамоч|коляск|бала араба|балдар араба|наристе|(^|\s)апа|(^|\s)эне|stroller|pram|baby|child|kids?\b|mom|mother|parent|👶)/.test(s)) return 'stroller';
    if (/(пожил|бабуш|дедуш|пенсион|старик|старушк|трость|ходунк|тяжело ходить|улгайган|карыя|(^|\s)кары|чоң эне|чоң ата|таяк|elderly|senior|old (man|woman|people|person)|grand(ma|pa|mother|father)|cane|walker|🧓)/.test(s)) return 'elderly';
    if (/(шум|громк|тишин|(^|\s)тих|аутизм|аутист|птср|контуз|сенсор|ызы|катуу үн|тынч|noise|noisy|loud|quiet|autis|ptsd|sensory)/.test(s)) return 'sensory';
    return null;
  }
  function detectCat(s) {
    if (/(остановк|автобус|маршрутк|транспорт|троллейбус|аялдама|bus|stop\b|transport)/.test(s)) return 'bus';
    if (/(парк|двор|площадк|погулять|гулять|прогул|сквер|короо|аянтча|сейил|park|yard|playground|walk)/.test(s)) return 'park';
    if (/(администрац|госуслуг|гос\.? ?здан|поликлиник|больниц|врач|документ|справк|паспорт|мамлекеттик|акимчилик|оорукана|дарыгер|government|admin|clinic|hospital|doctor|public services)/.test(s)) return 'gov';
    if (/(магазин|тц|торгов|аптек|почт|переход|кафе|покупк|дүкөн|соода|дарыкана|өтмөк|shop|store|mall|pharmac|post office|underpass|cafe)/.test(s)) return 'public';
    return null;
  }
  var STOPWORDS = ['остановка', 'центральный', 'центр', 'вход', 'примерной', 'детская', 'дворе', 'районная', 'отделение', 'место', 'места',
    'аялдамасы', 'борбордук', 'кирүү', 'мисал', 'көчөсүнөн', 'короодогу', 'райондук', 'жанындагы', 'бөлүмү', 'жители', 'жителя', 'сообщение',
    'stop', 'central', 'entrance', 'example', 'courtyard', 'district', 'place', 'resident', 'report'];
  function words(s) {
    return norm(s).replace(/[^a-zа-яөүң0-9 ]/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 4; });
  }
  function placeWords(l) {
    return words(allText(l.title) + ' ' + allText(l.address)).filter(function (w) { return STOPWORDS.indexOf(w) < 0; });
  }
  /* Расстояние Левенштейна — чтобы находить места и с опечатками («кинотеатор» → «кинотеатр») */
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    var prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  function similar(a, b) {
    var i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
    if (i >= 4 || (i >= 3 && a.length <= 5 && b.length <= 5)) return true;
    return a.length >= 5 && b.length >= 5 && lev(a, b) <= (Math.min(a.length, b.length) >= 8 ? 2 : 1);
  }
  function matchPlace(s, cat) {
    var q = words(s), scored = LOC.map(function (l) {
      var keys = placeWords(l);
      var sc = q.filter(function (w) { return keys.some(function (k) { return similar(w, k); }); }).length;
      return { l: l, s: sc + (sc && l.category === cat ? 0.5 : 0) };
    }).sort(function (a, b) { return b.s - a.s; });
    if (!scored.length || !scored[0].s || (scored[1] && scored[1].s === scored[0].s)) return null;
    return scored[0].l;
  }
  function dist(a, b) { return BB.distance(BB_latlng(a), BB_latlng(b)); }
  function nearestGood(loc, group) {
    var best = null;
    LOC.forEach(function (l) {
      if (l === loc || BB.effStatus(l, group || null) !== 'good') return;
      var d = dist(loc, l), score = d * (l.category === loc.category ? 1 : 1.6);
      if (!best || score < best.score) best = { loc: l, d: Math.round(d / 10) * 10, score: score };
    });
    return best;
  }

  /* Рассказ о месте: статус для этой группы, адрес, что мешает, шум, отзывы, альтернатива рядом */
  function describe(loc, group) {
    var st = BB.effStatus(loc, group || null), ids = [loc.id], issues = BB.issues(loc), good = BB.good(loc);
    var vars = { title: T(loc.title), status: lc(T(S[st].label)), who: who(group) };
    var lines = [t(group ? 'placeLineWho' : 'placeLine', vars)];
    var addr = T(loc.address) || (BB.geoCached ? BB.geoCached(BB_latlng(loc)) : '');
    if (addr) lines.push(t('botAddr', { a: addr }));
    if (st !== 'good' && issues.length) lines.push(t('wrongLine', { list: issues.map(lc).join('; ') }));
    if (st === 'good' && good.length) lines.push(t('goodLine', { list: good.map(lc).join(', ') }));
    if (loc.tip) lines.push(T(loc.tip));
    var nz = BB.noiseLevel ? BB.noiseLevel(loc) : null;
    if (nz) lines.push(t('botNoiseLine', { db: nz.db, label: lc(t(nz.band.key)) }));
    var cs = BB.comments(loc);
    if (cs.length) lines.push(t('botReviews', { n: cs.length, last: String(cs[cs.length - 1].text || '').slice(0, 120) }));
    if (st !== 'good') {
      var alt = nearestGood(loc, group);
      if (alt) { lines.push(t('altLine', { title: T(alt.loc.title), d: alt.d })); ids.push(alt.loc.id); }
    }
    return { text: lines.join('\n'), places: ids };
  }
  /* Вопрос про конкретное место: шум там? есть пандус? — или просто рассказ + маршрут и обращение */
  function placeAnswer(loc, group, s, prob) {
    if (RX.noise.test(s) && !prob) {
      var nz = BB.noiseLevel ? BB.noiseLevel(loc) : null;
      if (nz) return { text: t('botNoisePlace', { title: T(loc.title), db: nz.db, label: lc(t(nz.band.key)) }) + (nz.sudden ? '\n' + t('nzSudden') + '.' : ''), places: [loc.id] };
      return { text: t('botNoiseUnknown', { title: T(loc.title) }), places: [loc.id], actions: [{ id: 'noise', place: loc.id }] };
    }
    if (prob) {
      var has = BB.problems(loc).indexOf(prob) >= 0, label = lc(T(P[prob].label));
      return { text: t(has ? 'botHasProblem' : 'botNoProblem', { title: T(loc.title), label: label }), places: [loc.id],
        actions: has ? [{ id: 'appeal', place: loc.id }, { id: 'route', place: loc.id }] : [{ id: 'route', place: loc.id }] };
    }
    var d = describe(loc, group);
    d.actions = [{ id: 'route', place: loc.id }];
    if (loc.status !== 'good' || BB.issues(loc).length) d.actions.push({ id: 'appeal', place: loc.id });
    return d;
  }

  function listGood(group, cat) {
    var pool = LOC.filter(function (l) { return !cat || l.category === cat; });
    var good = pool.filter(function (l) { return BB.effStatus(l, group || null) === 'good'; });
    var mid = pool.filter(function (l) { return BB.effStatus(l, group || null) === 'mid'; });
    var lines = [], ids = [];
    if (good.length) {
      lines.push(t('goodHead', { who: who(group) }));
      good.slice(0, 4).forEach(function (l) {
        var g = BB.good(l);
        lines.push('• **' + T(l.title) + '**' + (g[0] ? ' — ' + lc(g[0]) : '')); ids.push(l.id);
      });
    } else {
      lines.push(t('noGood', { who: who(group) }));
    }
    if (mid.length) {
      lines.push('', t('midHead'));
      mid.slice(0, 3).forEach(function (l) { lines.push('• **' + T(l.title) + '** — ' + (T(l.tip) || lc(BB.issues(l)[0]))); ids.push(l.id); });
    }
    lines.push('', group ? t('recolored', { who: who(group) }) : t('askWho'));
    return { text: lines.join('\n'), places: ids, actions: [{ id: 'near' }] };
  }
  function listBad(group, cat) {
    var rank = function (l) { return BB.effStatus(l, group || null) === 'bad' ? 0 : 1; };
    var pool = LOC.filter(function (l) { return (!cat || l.category === cat) && BB.effStatus(l, group || null) !== 'good'; })
      .sort(function (a, b) { return rank(a) - rank(b); });
    if (!pool.length) return { text: t('noBad'), places: [] };
    var lines = [t('badHead', { who: who(group) })], ids = [];
    pool.slice(0, 4).forEach(function (l) { lines.push('• **' + T(l.title) + '** — ' + lc(BB.issues(l)[0] || '')); ids.push(l.id); });
    var alt = nearestGood(pool[0], group);
    if (alt) { lines.push('', t('instead', { a: T(pool[0].title), b: T(alt.loc.title), d: alt.d })); ids.push(alt.loc.id); }
    return { text: lines.join('\n'), places: ids, actions: [{ id: 'appeal', place: pool[0].id }] };
  }
  /* «Что рядом со мной?» — по геолокации (если человек уже разрешил) */
  function nearAnswer(group, cat) {
    var me = BB.myLocation ? BB.myLocation() : null;
    if (!me) return { text: t('botNear'), actions: [{ id: 'near' }] };
    var list = LOC.filter(function (l) { return !cat || l.category === cat; })
      .map(function (l) { return { l: l, d: BB.distance(me, BB_latlng(l)) }; })
      .sort(function (a, b) { return a.d - b.d; }).slice(0, 5);
    if (!list.length) return { text: t('noPlaces') };
    var lines = [t('botNearHead', { who: who(group) })];
    list.forEach(function (x) {
      lines.push('• **' + T(x.l.title) + '** — ' + BB.fmtDist(x.d) + ', ' + lc(T(S[BB.effStatus(x.l, group || null)].label)));
    });
    return { text: lines.join('\n'), places: list.map(function (x) { return x.l.id; }) };
  }
  function appealAnswer(loc) {
    loc = loc || (ctx.place && BB.byId[ctx.place]);
    if (loc) return { text: t('botAppeal', { title: T(loc.title) }), places: [loc.id], actions: [{ id: 'appeal', place: loc.id }] };
    var top = LOC.filter(function (l) { return BB.priority && BB.priority(l) > 0; })
      .sort(function (a, b) { return BB.priority(b) - BB.priority(a); }).slice(0, 4).map(function (l) { return l.id; });
    return { text: t('botAppealAsk'), places: top };
  }
  function routeAnswer(loc) {
    loc = loc || (ctx.place && BB.byId[ctx.place]);
    if (!loc) return { text: t('botRouteAsk') };
    var alt = BB.effStatus(loc, ctx.group) !== 'good' ? nearestGood(loc, ctx.group) : null;
    return {
      text: t('botRoute', { title: T(loc.title) }) + (alt ? '\n' + t('altLine', { title: T(alt.loc.title), d: alt.d }) : ''),
      places: [loc.id].concat(alt ? [alt.loc.id] : []), actions: [{ id: 'route', place: loc.id }]
    };
  }
  /* Где тихо / где шумно — по замерам шумомера */
  function noiseAnswer() {
    var list = LOC.map(function (l) { return { l: l, nz: BB.noiseLevel ? BB.noiseLevel(l) : null }; })
      .filter(function (x) { return x.nz; }).sort(function (a, b) { return a.nz.db - b.nz.db; });
    if (!list.length) return { text: t('botNoiseNone'), actions: [{ id: 'noise' }] };
    var line = function (x) { return '• **' + T(x.l.title) + '** — ' + x.nz.db + ' ' + t('dbUnit') + ' (' + lc(t(x.nz.band.key)) + ')'; };
    var quiet = list.slice(0, 3), ids = quiet.map(function (x) { return x.l.id; });
    var lines = [t('botNoiseHead')].concat(quiet.map(line));
    var loud = list.slice().reverse().filter(function (x) { return x.nz.status !== 'good' && ids.indexOf(x.l.id) < 0; }).slice(0, 3);
    if (loud.length) { lines.push('', t('botNoiseLoud')); loud.forEach(function (x) { lines.push(line(x)); ids.push(x.l.id); }); }
    return { text: lines.join('\n'), places: ids, actions: [{ id: 'noise' }] };
  }

  /* ---------- Статистика сообщений по типам проблем ---------- */
  var PROB_RX = [
    ['noElevator', /(лифт|elevator|(^|\s)lift)/],
    ['noTactile', /(тактил|tactile)/],
    ['noSoundSignal', /(звуковой|звукового|без звука|светофор|traffic light|audible|үн сигнал)/],
    ['noBraille', /(брайл|braille)/],
    ['noVisualInfo', /(табло|display|voice.only|announcement)/],
    ['noSignLanguage', /(сурдо|жестов|sign language)/],
    ['noToilet', /(туалет|даараткан|toilet|restroom)/],
    ['noParking', /(парковк|parking|унаа токто)/],
    ['confusingSigns', /(указател|пиктограм|signage|pictogram)/],
    ['lowContrast', /(контрастн\S* размет|стеклянн|contrast marking|glass door)/],
    ['steepRamp', /(крут|тик пандус|steep)/],
    ['noRamp', /(пандус|подъ[её]м|съезд|ramp|көтөргүч)/],
    ['highCurb', /(бордюр|curb|kerb)/],
    ['stairsOnly', /(лестниц|ступен|тепкич|stair|steps)/],
    ['narrow', /(узк|калитк|(^|\s)тар\s|narrow|эшик|door)/],
    ['badSurface', /((^|\s)ям|покрыти|асфальт|гравий|чуңкур|pothole|surface|gravel)/],
    ['noHandrail', /(поруч|тутка|handrail|railing)/],
    ['noBench', /(скамей|лавочк|навес|отургуч|күнкалкан|bench|shelter)/],
    ['noLight', /(освещ|темн|жарык начар|lighting|dark)/],
    ['blocked', /(заставл|загорож|перекрыт|тосул|blocked)/]
  ];
  function detectProblem(s) {
    for (var i = 0; i < PROB_RX.length; i++) if (P[PROB_RX[i][0]] && PROB_RX[i][1].test(s)) return PROB_RX[i][0];
    return null;
  }
  function statsAnswer(prob) {
    var st = BB.stats();
    if (prob) {
      var r = st.rows.filter(function (x) { return x.key === prob; })[0], label = T(P[prob].label);
      if (!r || !r.n) return { text: t('botStatNone', { label: label }), actions: [{ id: 'report' }] };
      if (BB.setProblem) BB.setProblem(prob);
      return { text: t('botStatOne', { icon: '', label: label, n: r.n, v: r.v, u: r.u }).trim() + '\n' + t('botStatMore'), places: r.ids, actions: [{ id: 'stats' }] };
    }
    var top = st.rows.filter(function (x) { return x.n; }).slice(0, 5);
    if (!top.length) return { text: t('noPlaces'), actions: [{ id: 'report' }] };
    var lines = [t('botStatHead', { n: st.barriers, u: st.users })];
    top.forEach(function (x) { lines.push('• ' + T(P[x.key].label) + ' — ' + x.n); });
    return { text: lines.join('\n'), actions: [{ id: 'stats' }] };
  }

  /* ---------- Что человек хочет (на трёх языках) ---------- */
  var RX = {
    greet: /^(привет|здравств|салам|саламатсыз|добр(ый|ое|ого)|hello|hi\b|hey\b)/,
    thanks: /(спасибо|благодар|рахмат|ыракмат|thank)/,
    can: /(что ты (умеешь|можешь)|что умеешь|что можешь|чем (ты )?можешь помочь|твои возможност|what can you do|how can you help|what do you do|эмне кыла аласың|эмне жасай аласың|кандай жардам)/,
    meter: /(шумомер|измер\S* (шум|громк|уровень шума)|децибел|decibel|noise meter|measure (the )?noise|ызы-чуу\S* өлч|өлчөгүч)/,
    noise: /(шум|громк|тишин|(^|\s)тих|ызы|катуу үн|тынч|noise|noisy|loud|quiet)/,
    report: /(сообщить о|сообщить про|добавить (метк|точк|мест|барьер)|отметить|поставить метк|report a|add a (pin|place)|mark a|how (do|can) i report|белги кой|белгиле|кабарла)/,
    review: /(отзыв|коммент|пикир|калтыр|review|comment|feedback)/,
    stats: /(сколько|статист|количеств|канча|how many|statistic|stats|count|number of)/,
    complaint: /(жалоб|сообщен|репорт|reports|complain|билдирүү|арыз)/,
    appeal: /(обращени|в мэри|мэрию|мэрия|акимиат|администрац\S* район|пожаловат|appeal|complain to|letter to|write to the city|city hall|кайрылуу|мэрияга|арыз жаз)/,
    route: /(добрат|доехат|дойти|как пройти|маршрут|дорог[ау] до|route|directions|how (do i|to|can i) get|get there|кантип барам|кантип жетем|жол көрсөт|барып жет)/,
    nearMe: /(рядом со мной|около меня|возле меня|поблизости|недалеко от меня|рядом|near me|nearby|around me|close to me|жанымда|менин жанымда|жакын жерде)/,
    verify: /(как провер|проверя|проверк|подтвержд|модерац|почему не видно|не появ|verify|verif|confirm|moderat|ырастоо|текшер)/,
    privacy: /(личн\S* данн|персональн|приватн|конфиденц|кто видит|privacy|personal data|who can see|жеке маалымат|купуя)/,
    a11y: /(крупн\S* (текст|шрифт|букв)|текст\S* (крупн|покрупн|больше)|покрупнее|увелич\S* (текст|шрифт|букв)|шрифт|контраст|темн\S* (тем|режим)|ночн\S* режим|bigger text|text bigger|large text|larger text|font size|contrast|dark (mode|theme)|ири арип|текстти чоңойт|чоңураак|караңгы тема)/,
    exportData: /(скачать (данн|таблиц|отч)|экспорт|выгруз|excel|csv|geojson|отч[её]т для|export|download (the )?data|маалыматты жүкт)/,
    install: /(установ|приложени|главн\S* экран|install|(^|\s)app(\s|$)|home screen|колдонмо|орнот)/,
    rights: /(закон|конвенц|ратифиц|права (людей|инвалид|человек)|мои права|наши права|(^|\s)права(\s|$|\?)|(^|\s)law(\s|$|\?)|rights|convention|мыйзам|укук)/,
    about: /(что (это|за сайт)|о проекте|зачем|кто вы|кто ты|кто сделал|бул эмне|долбоор|кимсиң|what is this|about (the )?project|who are you|who made)/,
    there: /(^|\s)(там|туда|оттуда|это место|этом месте|этого места|этому месту|there|that place|this place|ал жер|ошол жер|ал жерде|ошол жерде|ал жерге|ошол жерге)(\s|$|\?|,|\.|!)/,
    bad: /(обойти|избега|опасн|плох|барьер|нельзя|недоступн|трудн|худш|айланып|көйгөй|кыйын|жаман|avoid|problem|bad|danger|barrier|inaccessible|difficult|worst)/,
    good: /(куда|где|можно|доступн|удобн|посовет|сходить|пойти|кайда|кайсы|ыңгайлуу|жеткиликтүү|барса|where|which|can i|accessible|comfortable|recommend|go\b|visit)/
  };

  function localAnswer(raw) {
    var s = norm(raw), cat = detectCat(s), group = detectGroup(s) || ctx.group, prob = detectProblem(s);
    var place = matchPlace(s, cat), there = RX.there.test(s);
    if (!place && there && ctx.place && BB.byId[ctx.place]) place = BB.byId[ctx.place];
    if (place) ctx.place = place.id;

    if (RX.greet.test(s) && s.split(/\s+/).length <= 4) return { text: t('greet'), actions: [{ id: 'near' }] };
    if (RX.can.test(s) || /^(помощь|помоги|help|жардам)[?!. ]*$/.test(s.trim())) return { text: t('botCan'), actions: [{ id: 'near' }, { id: 'noise' }, { id: 'a11y' }] };
    if (RX.meter.test(s)) return { text: t('botNoiseMeter'), actions: [{ id: 'noise', place: place && place.id }] };
    if (RX.stats.test(s) || (prob && RX.complaint.test(s) && !RX.appeal.test(s))) return statsAnswer(prob);
    if (RX.appeal.test(s)) return appealAnswer(place);
    if (RX.route.test(s)) return routeAnswer(place);
    if (RX.nearMe.test(s) && !place) return nearAnswer(group, cat);
    if (RX.report.test(s)) return { text: t('howtoPin'), actions: [{ id: 'report' }] };
    if (RX.exportData.test(s)) return { text: t('botExport'), actions: [{ id: 'stats' }] };
    if (RX.a11y.test(s)) return { text: t('botA11y'), actions: [{ id: 'a11y' }] };
    if (RX.install.test(s)) return { text: t('botInstall') };
    if (RX.verify.test(s)) return { text: t('botVerify') };
    if (RX.privacy.test(s)) return { text: t('botPrivacy') };
    if (RX.rights.test(s)) return { text: t('botRights'), places: place ? [place.id] : [], actions: place ? [{ id: 'appeal', place: place.id }] : [] };
    if (RX.review.test(s) && !place) return { text: t('howto') };
    if (RX.about.test(s)) return { text: t('about'), actions: [{ id: 'about' }] };
    if (RX.thanks.test(s)) return { text: t('thanks') };
    if (place) return placeAnswer(place, group, s, prob);
    if (there) return { text: t('botWhichPlace') };
    if (RX.noise.test(s)) return noiseAnswer();
    if (RX.bad.test(s)) return listBad(group, cat);
    if (group || cat || RX.good.test(s)) return listGood(group, cat);
    return { text: t('fallback'), actions: [{ id: 'about' }] };
  }
  BB.botAnswer = localAnswer;                                           // для проверки: BB.botAnswer('где тихо?')

  /* ---------- Запуск ---------- */
  fab.addEventListener('click', open);
  $('botClose').addEventListener('click', close);
  form.addEventListener('submit', function (e) { e.preventDefault(); send(input.value); });
  document.addEventListener('bb:open', function (e) { if (e.detail && BB.byId[e.detail.id]) ctx.place = e.detail.id; });
  document.addEventListener('bb:lang', function () {
    setStatus(); renderQuick();
    if (greeted && !history.length) { msgs.innerHTML = ''; welcome(); }   // приветствие — на новом языке
  });

  renderQuick();
  setStatus();
  if (API || location.protocol.indexOf('http') === 0) {
    fetch(API + '/api/health').then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { aiMode = !!(d && d.ai); setStatus(); })
      .catch(function () { aiMode = false; setStatus(); });
  }
})();
