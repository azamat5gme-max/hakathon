/* ================= «О ПРОЕКТЕ»: как пользоваться, для городских служб, доступность, личные данные =================
   При первом посещении (после выбора языка) окно открывается само — как короткое приветствие. */
(function () {
  var BB = window.BB, esc = BB.esc, t = BBI.t, T = BBI.T, G = window.GROUPS;
  var CODE_URL = 'https://github.com/azamat5gme-max/hakathon';
  var welcome = false;

  function step(n, ic, key) {
    return '<li class="ab-step"><span class="ab-step__n" aria-hidden="true">' + icon(ic) + '</span><span><b>' + n + '.</b> ' + esc(t(key)) + '</span></li>';
  }
  function sec(ic, title, key) {
    return '<section class="ab-sec"><h3>' + icon(ic) + esc(t(title)) + '</h3><p>' + esc(t(key)) + '</p></section>';
  }
  var dlg = BB.dialog({
    cls: 'ab-dlg',
    render: function (el) {
      el.innerHTML = BB.closeBtn() +
        '<h2>' + icon(welcome ? 'map-2' : 'info-circle') + esc(t(welcome ? 'abWelcome' : 'abTitle')) + '</h2>' +
        '<p class="ab-lead">' + esc(t('abLead')) + '</p>' +
        '<h3 class="ab-h">' + esc(t('abHowTitle')) + '</h3>' +
        '<ol class="ab-steps">' + step(1, 'search', 'abStep1') + step(2, 'map-pin-plus', 'abStep2') +
          step(3, 'users', 'abStep3') + step(4, 'file-text', 'abStep4') + step(5, 'ear', 'abStep5') + '</ol>' +
        (welcome ? '' :
          '<h3 class="ab-h">' + esc(t('abWhoTitle')) + '</h3><ul class="ab-who">' + Object.keys(G).map(function (g) {
            return '<li><span class="ab-who__i" aria-hidden="true">' + icon(G[g].icon) + '</span><span><b>' + esc(T(G[g].label)) + '</b> — ' +
              esc(t('gh_' + g)) + '</span></li>';
          }).join('') + '</ul>' +
          sec('building-community', 'forCity', 'abCity') +
          sec('accessible', 'abA11yTitle', 'abA11y') +
          sec('ear', 'abNoiseTitle', 'abNoise') +
          sec('shield-lock', 'abPrivTitle', 'abPriv') +
          sec('database', 'abDataTitle', 'abData') +
          '<p class="ab-code"><a href="' + CODE_URL + '" target="_blank" rel="noopener">' + icon('external-link') + esc(t('abCode')) + '</a></p>') +
        '<div class="ab-foot">' +
          (welcome ? '<button type="button" class="btn-ghost" data-ab="a11y">' + icon('accessible') + esc(t('a11yTitle')) + '</button>' : '') +
          '<button type="button" class="btn-primary" data-ab="start">' + icon('check') + esc(t(welcome ? 'abStart' : 'close')) + '</button>' +
        '</div>';
    },
    onClick: function (e) {
      var b = e.target.closest('[data-ab]'); if (!b) return;
      var act = b.getAttribute('data-ab');
      dlg.close();
      if (act === 'a11y' && BB.openA11y) setTimeout(BB.openA11y, 50);
    },
    onClose: function () { welcome = false; }
  });

  BB.openAbout = function () { welcome = false; dlg.open(); };
  document.getElementById('aboutBtn').addEventListener('click', BB.openAbout);
  document.addEventListener('bb:lang', dlg.refresh);
  document.addEventListener('bb:ready', function (e) {
    if (e.detail && e.detail.first) setTimeout(function () { welcome = true; dlg.open(); }, 500);
  });
})();
