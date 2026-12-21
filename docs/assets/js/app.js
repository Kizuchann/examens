(function () {
  'use strict';

  var App = window.ExamApp;
  var ui = App.ui;
  var store = App.store;
  var esc = ui.esc;
  var icon = ui.icon;

  var root = document.documentElement;
  var summary = ui.getData('summary') || null;
  var mainEl = document.getElementById('main');
  var viewEl = document.getElementById('view');
  var appbarTitle = document.getElementById('appbar-title');
  var resetDialog = document.getElementById('reset-dialog');
  var menuDialog = document.getElementById('menu-dialog');

  var currentCleanup = null;
  var routeToken = 0;
  var storageWarned = false;
  var scrollMemory = {};
  var lastRenderHash = '';
  var bottomNavEl = document.getElementById('bottom-nav');
  var lastScrollY = window.scrollY || 0;
  var scrollTick = null;
  var touchStartX = 0;
  var touchStartY = 0;
  var touchStartTime = 0;
  var touchActive = false;

  var dates = summary && summary.dates ? summary.dates : {};

  var SUBJECT_META = {
    pm03: { key: 'pm03', code: 'ПМ.03', short: 'ПМ.03', icon: 'clipboard' },
    mdk02: { key: 'mdk02', code: 'МДК 02.02', short: 'МДК 02.02', icon: 'code' },
    fos: { key: 'fos', code: 'МДК 03.02', short: 'МДК 03.02', icon: 'layers' }
  };

  function subjectLabel(code, key) {
    return dates[key] ? code + " · " + ui.examDateShort(dates[key]) : code; // examDate(
  }

  var NAV_GROUPS = [
    {
      label: null,
      items: [
        { key: 'overview', href: '#/overview', label: 'Главная', icon: 'home' },
        { key: 'search', href: '#/search', label: 'Поиск', icon: 'search' }
      ]
    },
    {
      label: subjectLabel('ПМ.03', 'pm03'),
      subject: 'pm03',
      items: [
        { key: 'theory-pm03', href: '#/theory/pm03', label: 'Теория', icon: 'book', count: summary ? summary.theory.pm03 : null },
        { key: 'pm03', href: '#/pm03', label: 'Задания', icon: 'clipboard', count: summary ? summary.pm03.total : null }
      ]
    },
    {
      label: subjectLabel('МДК 02.02', 'mdk02'),
      subject: 'mdk02',
      items: [
        { key: 'theory-mdk02', href: '#/theory/mdk02', label: 'Теория', icon: 'book', count: summary ? summary.theory.mdk02 : null },
        { key: 'mdk02', href: '#/mdk02', label: 'Задания', icon: 'code', count: summary ? summary.mdk02.total : null }
      ]
    },
    {
      label: subjectLabel('МДК 03.02', 'fos'),
      subject: 'fos',
      items: [
        { key: 'theory-fos', href: '#/theory/fos', label: 'Теория', icon: 'book', count: summary ? summary.theory.fos : null },
        { key: 'fos-a', href: '#/fos-a', label: 'Тест', icon: 'quiz', count: summary ? summary.fosA.complete : null },
        { key: 'fos-b', href: '#/fos-b', label: 'Открытые вопросы', icon: 'cards', count: summary ? summary.fosB.visible : null },
        { key: 'fos-c', href: '#/fos-c', label: 'Практика', icon: 'terminal', count: summary ? summary.fosC.total : null }
      ]
    },
    {
      label: 'Справка',
      items: [
        { key: 'about', href: '#/about', label: 'Откуда материалы', icon: 'info' }
      ]
    }
  ];

  var BOTTOM_ITEMS = [
    { key: 'bottom-overview', nav: 'overview', href: '#/overview', label: 'Главная', icon: 'home' },
    { key: 'bottom-pm03', nav: 'subject-pm03', href: '#/subject/pm03', label: 'ПМ.03', icon: 'clipboard' },
    { key: 'bottom-mdk02', nav: 'subject-mdk02', href: '#/subject/mdk02', label: 'МДК 02.02', icon: 'code' },
    { key: 'bottom-fos', nav: 'subject-fos', href: '#/subject/fos', label: 'МДК 03.02', icon: 'layers' },
    { key: 'bottom-search', nav: 'search', href: '#/search', label: 'Поиск', icon: 'search' }
  ];

  function buildNavHtml() {
    return NAV_GROUPS.map(function (group) {
      var heading = '';
      if (group.label) {
        if (group.subject) {
          heading =
            '<a class="nav-group-label nav-group-link" href="#/subject/' + group.subject + '" data-nav="subject-' + group.subject + '">' +
              '<span>' + esc(group.label) + '</span>' +
              '<span class="nav-group-chev" aria-hidden="true">' + icon('chevronRight') + '</span>' +
            '</a>';
        } else {
          heading = '<p class="nav-group-label">' + esc(group.label) + '</p>';
        }
      }
      var items = group.items.map(function (item) {
        var count = item.count != null ? '<span class="nav-count">' + item.count + '</span>' : '';
        return (
          '<a class="nav-item" href="' + item.href + '" data-nav="' + item.key + '">' +
            '<span class="nav-icon" aria-hidden="true">' + icon(item.icon) + '</span>' +
            '<span class="nav-label">' + esc(item.label) + '</span>' +
            count +
          '</a>'
        );
      }).join('');
      return '<div class="nav-group">' + heading + items + '</div>';
    }).join('');
  }

  function buildBottomNavHtml() {
    return BOTTOM_ITEMS.map(function (item) {
      return (
        '<a class="bottom-nav-item" href="' + item.href + '" data-bottom="' + item.nav + '">' +
          '<span class="bottom-nav-icon" aria-hidden="true">' + icon(item.icon) + '</span>' +
          '<span class="bottom-nav-label">' + esc(item.label) + '</span>' +
        '</a>'
      );
    }).join('');
  }

  function subjectFromNav(navKey) {
    if (!navKey) return '';
    if (navKey.indexOf('subject-') === 0) return navKey.slice(8);
    if (navKey.indexOf('theory-') === 0) return navKey.slice(7);
    if (navKey === 'pm03') return 'pm03';
    if (navKey === 'mdk02') return 'mdk02';
    if (navKey.indexOf('fos-') === 0) return 'fos';
    return '';
  }

  function setActiveNav(key) {
    document.querySelectorAll('[data-nav]').forEach(function (link) {
      var active = link.getAttribute('data-nav') === key;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    var subject = subjectFromNav(key);
    var bottomKey = key === 'overview' ? 'overview' : (key === 'search' ? 'search' : (subject ? 'subject-' + subject : ''));
    document.querySelectorAll('[data-bottom]').forEach(function (link) {
      var active = link.getAttribute('data-bottom') === bottomKey;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function applyTheme(preference) {
    var resolved = ui.resolveTheme(preference);
    root.dataset.theme = resolved;
    root.style.colorScheme = resolved;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', resolved === 'dark' ? '#0b0f17' : '#f5f7fb');
    document.querySelectorAll('[data-theme-choice]').forEach(function (button) {
      button.setAttribute('aria-pressed', button.getAttribute('data-theme-choice') === preference ? 'true' : 'false');
    });
  }

  function openResetDialog() {
    if (!resetDialog) return;
    if (typeof resetDialog.showModal === 'function') {
      resetDialog.returnValue = '';
      resetDialog.showModal();
    } else {
      resetDialog.setAttribute('open', '');
    }
  }

  function openMenuDialog() {
    if (!menuDialog) return;
    if (typeof menuDialog.showModal === 'function') {
      menuDialog.returnValue = '';
      menuDialog.showModal();
    } else {
      menuDialog.setAttribute('open', '');
    }
  }

  function closeMenuDialog() {
    if (!menuDialog) return;
    if (typeof menuDialog.close === 'function' && menuDialog.open) {
      menuDialog.close();
    } else {
      menuDialog.removeAttribute('open');
    }
  }

  function copyTextLegacy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '0';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (error) {
      ok = false;
    }
    area.remove();
    return ok;
  }

  function copyCode(button) {
    var block = button.closest('.code-block');
    var code = block ? block.querySelector('code') : null;
    if (!code) return;
    var text = code.textContent;
    var label = button.querySelector('.copy-label');
    var resetButton = function () {
      button.classList.remove('is-copied');
      if (label) label.textContent = 'Копировать';
    };
    var done = function () {
      button.classList.add('is-copied');
      if (label) label.textContent = 'Скопировано';
      ui.toast('Скопировано');
      ui.announce('Код скопирован в буфер обмена');
      window.setTimeout(resetButton, 1800);
    };
    var fail = function () {
      ui.toast('Не удалось скопировать код');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () {
        if (copyTextLegacy(text)) done();
        else fail();
      });
    } else if (copyTextLegacy(text)) {
      done();
    } else {
      fail();
    }
  }

  function showStorageWarning() {
    if (storageWarned) return;
    storageWarned = true;
    ui.toast('Хранилище браузера недоступно: прогресс не сохранится после перезагрузки.');
  }

  function parseRoute() {
    var hash = window.location.hash || '';
    if (hash.charAt(0) === '#') hash = hash.slice(1);
    if (hash.charAt(0) === '/') hash = hash.slice(1);
    if (hash.length > 1 && hash.charAt(hash.length - 1) === '/') hash = hash.slice(0, -1);
    if (!hash) return { name: 'overview', param: '' };
    var parts = hash.split('/');
    var name = parts[0] || 'overview';
    var param = parts.length > 1 ? parts.slice(1).join('/') : '';
    try {
      name = decodeURIComponent(name);
      param = decodeURIComponent(param);
    } catch (error) {
      return { name: name, param: param };
    }
    return { name: name, param: param };
  }

  function resolveNav(route, view) {
    if (!view) return '';
    if (route.name === 'theory' || route.name === 'subject') {
      var part = route.param ? route.param.split('/')[0] : '';
      if (part && SUBJECT_META[part]) {
        return route.name === 'subject' ? 'subject-' + part : 'theory-' + part;
      }
      return '';
    }
    return view.nav || route.name;
  }

  function resolveTitle(route, view) {
    if (!view) return 'Раздел не найден';
    if (route.name === 'subject') {
      var key = route.param ? route.param.split('/')[0] : '';
      if (SUBJECT_META[key]) return SUBJECT_META[key].short;
    }
    if (route.name === 'theory') {
      var part = route.param ? route.param.split('/')[0] : '';
      if (SUBJECT_META[part]) return 'Теория · ' + SUBJECT_META[part].short;
    }
    return view.title;
  }

  function renderNotFound(route) {
    viewEl.innerHTML =
      '<div class="page">' +
        '<header class="page-head">' +
          '<p class="eyebrow">Ошибка</p>' +
          '<h1>Раздел не найден</h1>' +
          '<p class="lede">Адрес «' + esc(route.name) + '» не соответствует ни одному разделу.</p>' +
        '</header>' +
        '<a class="btn btn-filled" href="#/overview">' + icon('home') + '<span>На главную</span></a>' +
      '</div>';
  }

  function renderError(view, error) {
    var message = error && error.message ? error.message : 'Ошибка загрузки данных.';
    viewEl.innerHTML =
      '<div class="page">' +
        '<header class="page-head">' +
          '<p class="eyebrow">' + esc(view ? view.title : 'Ошибка') + '</p>' +
          '<h1>Не удалось загрузить раздел</h1>' +
        '</header>' +
        '<div class="card state-card">' +
          '<span class="state-icon" aria-hidden="true">' + icon('alert') + '</span>' +
          '<h2>Данные недоступны</h2>' +
          '<p>' + esc(message) + '</p>' +
          '<button type="button" class="btn btn-filled" data-action="route-retry">' + icon('repeat') + '<span>Повторить</span></button>' +
        '</div>' +
      '</div>';
  }

  function finishRender(title, isInitial) {
    ui.announce('Раздел: ' + title);
    if (!isInitial && mainEl && typeof mainEl.focus === 'function') {
      mainEl.focus({ preventScroll: true });
    }
    if (document.body.dataset.navDir) {
      window.setTimeout(function () {
        delete document.body.dataset.navDir;
      }, 320);
    }
  }

  var BOTTOM_DESTINATIONS = ['#/overview', '#/subject/pm03', '#/subject/mdk02', '#/subject/fos', '#/search'];

  function bottomIndex() {
    var route = parseRoute();
    if (route.name === 'overview') return 0;
    if (route.name === 'search') return 4;
    if (route.name === 'subject') {
      var key = String(route.param || '').split('/')[0];
      if (key === 'pm03') return 1;
      if (key === 'mdk02') return 2;
      if (key === 'fos') return 3;
    }
    return -1;
  }

  function ignoreSwipe(target) {
    if (!target) return true;
    if (document.querySelector('dialog[open]')) return true;
    if (target === document || target === window || target === document.body) return false;
    if (!target.closest) return true;
    if (target.closest('input, textarea, select, [contenteditable="true"]')) return true;
    if (target.closest('.table-wrap, .code-body, .search-box, .tabs')) return true;
    return false;
  }

  function onTouchStart(event) {
    if (!event.touches || event.touches.length !== 1) return;
    if (ignoreSwipe(event.target)) {
      touchActive = false;
      return;
    }
    var touch = event.touches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
    touchStartTime = Date.now();
    touchActive = true;
  }

  function onTouchEnd(event) {
    if (!touchActive) return;
    touchActive = false;
    if (!event.changedTouches || !event.changedTouches.length) return;
    var touch = event.changedTouches[0];
    var dx = touch.clientX - touchStartX;
    var dy = touch.clientY - touchStartY;
    var dt = Date.now() - touchStartTime;
    if (dt > 700) return;
    if (Math.abs(dx) < 72) return;
    if (Math.abs(dx) < Math.abs(dy) * 1.5) return;
    var idx = bottomIndex();
    if (idx < 0) return;
    if (dx < 0 && idx < BOTTOM_DESTINATIONS.length - 1) {
      if (!ui.prefersReducedMotion()) document.body.dataset.navDir = 'next';
      window.location.hash = BOTTOM_DESTINATIONS[idx + 1];
    } else if (dx > 0 && idx > 0) {
      if (!ui.prefersReducedMotion()) document.body.dataset.navDir = 'prev';
      window.location.hash = BOTTOM_DESTINATIONS[idx - 1];
    }
  }

  function renderRoute(isInitial) {
    if (bottomNavEl) bottomNavEl.classList.remove('is-hidden');
    lastScrollY = window.scrollY || 0;
    var token = ++routeToken;
    if (currentCleanup) {
      try {
        currentCleanup();
      } catch (error) {
        currentCleanup = null;
      }
      currentCleanup = null;
    }

    var route = parseRoute();
    var view = App.views[route.name];
    var title = resolveTitle(route, view);
    document.title = title + ' · Подготовка к экзаменам 09.02.07';
    appbarTitle.textContent = title;
    setActiveNav(resolveNav(route, view));

    var currentHash = window.location.hash || '#/overview';
    var restoreY = null;
    if (!isInitial && lastRenderHash && lastRenderHash !== currentHash) {
      scrollMemory[lastRenderHash] = window.scrollY;
      restoreY = typeof scrollMemory[currentHash] === 'number' ? scrollMemory[currentHash] : 0;
      window.scrollTo(0, 0);
      lastScrollY = 0;
    }
    lastRenderHash = currentHash;

    if (!view) {
      renderNotFound(route);
      finishRender(title, isInitial);
      return;
    }
    if (view.needsSummary && !summary) {
      renderError(view, new Error('Файл assets/data/summary.js не загружен.'));
      finishRender(title, isInitial);
      return;
    }
    if (view.dataList) {
      viewEl.innerHTML = ui.skeleton();
      Promise.all(view.dataList.map(ui.loadData)).then(function (data) {
        if (token !== routeToken) return;
        currentCleanup = view.render(viewEl, data, route.param, summary) || null;
        if (restoreY != null) window.scrollTo(0, restoreY);
        lastScrollY = window.scrollY || 0;
        finishRender(title, isInitial);
      }).catch(function (error) {
        if (token !== routeToken) return;
        renderError(view, error);
        finishRender(title, isInitial);
      });
    } else if (view.data) {
      viewEl.innerHTML = ui.skeleton();
      ui.loadData(view.data).then(function (data) {
        if (token !== routeToken) return;
        currentCleanup = view.render(viewEl, data, route.param, summary) || null;
        if (restoreY != null) window.scrollTo(0, restoreY);
        lastScrollY = window.scrollY || 0;
        finishRender(title, isInitial);
      }).catch(function (error) {
        if (token !== routeToken) return;
        renderError(view, error);
        finishRender(title, isInitial);
      });
    } else {
      currentCleanup = view.render(viewEl, null, route.param, summary) || null;
      if (restoreY != null) window.scrollTo(0, restoreY);
      lastScrollY = window.scrollY || 0;
      finishRender(title, isInitial);
    }
  }

  var RIPPLE_SELECTOR = '.btn, .bottom-nav-item, .nav-item, .task-item, .exam-card, .chip-btn, .theme-btn, .icon-btn, .subject-card-link, .back-link, .pager-link, .mode-card, .quiz-option, .mark-btn, .step-row, .copy-btn, .tab, .toc-link, .search-hit';

  function addRipple(host, event) {
    if (!host || host.disabled || host.getAttribute('aria-disabled') === 'true') return;
    if (ui.prefersReducedMotion()) return;
    var rect = host.getBoundingClientRect();
    var size = Math.max(rect.width, rect.height) * 2;
    var ripple = document.createElement('span');
    ripple.className = 'ripple';
    ripple.style.width = size + 'px';
    ripple.style.height = size + 'px';
    ripple.style.left = (event.clientX - rect.left - size / 2) + 'px';
    ripple.style.top = (event.clientY - rect.top - size / 2) + 'px';
    host.classList.add('ripple-host');
    host.appendChild(ripple);
    window.setTimeout(function () { ripple.remove(); }, 520);
  }

  document.addEventListener('pointerdown', function (event) {
    if (event.button > 0 || !event.target || !event.target.closest) return;
    var host = event.target.closest(RIPPLE_SELECTOR);
    if (host) addRipple(host, event);
  });

  document.addEventListener('click', function (event) {
    if (!event.target || !event.target.closest) return;
    var choice = event.target.closest('[data-theme-choice]');
    if (choice) {
      var preference = choice.getAttribute('data-theme-choice');
      store.setTheme(preference);
      applyTheme(preference);
      ui.announce(preference === 'system' ? 'Тема: как в системе' : (preference === 'light' ? 'Тема: светлая' : 'Тема: тёмная'));
      return;
    }
    var actionEl = event.target.closest('[data-action]');
    if (!actionEl) return;
    var action = actionEl.getAttribute('data-action');
    if (action === 'open-menu') {
      openMenuDialog();
    } else if (action === 'close-menu') {
      closeMenuDialog();
    } else if (action === 'reset-open') {
      if (menuDialog && menuDialog.open) closeMenuDialog();
      openResetDialog();
    } else if (action === 'route-retry') {
      renderRoute(false);
    } else if (action === 'copy-code') {
      copyCode(actionEl);
    } else if (action === 'onboard-done') {
      try { window.localStorage.setItem('onboarded', '1'); } catch (e) {}
      var dlg = document.getElementById('onboarding-dialog');
      if (dlg && dlg.open) dlg.close();
    } else if (action === 'onboard-show') {
      var dlg2 = document.getElementById('onboarding-dialog');
      if (dlg2) { try { dlg2.showModal(); } catch (e) { dlg2.setAttribute('open',''); } }
    } else if (action === 'open-search') {
      if (window.location.hash === '#/search') {
        var searchInput = document.getElementById('site-search');
        if (searchInput) searchInput.focus();
      } else {
        window.location.hash = '#/search';
      }
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.defaultPrevented || event.altKey) return;
    var withModifier = event.ctrlKey || event.metaKey;
    var isSearchKey = (withModifier && (event.key === 'k' || event.key === 'K')) || (!withModifier && event.key === '/');
    if (!isSearchKey) return;
    var target = event.target;
    var typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
    if (typing) return;
    event.preventDefault();
    if (window.location.hash === '#/search') {
      var input = document.getElementById('site-search');
      if (input) input.focus();
    } else {
      window.location.hash = '#/search';
    }
  });

  if (resetDialog) {
    resetDialog.addEventListener('click', function (event) {
      if (event.target === resetDialog) resetDialog.close('cancel');
    });
    resetDialog.addEventListener('close', function () {
      if (resetDialog.returnValue === 'confirm') {
        store.resetProgress();
        ui.toast('Прогресс сброшен');
        renderRoute(false);
      }
    });
  }

  if (window.matchMedia) {
    var darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
    var onSystemThemeChange = function () {
      if (store.getState().theme === 'system') applyTheme('system');
    };
    if (darkQuery.addEventListener) darkQuery.addEventListener('change', onSystemThemeChange);
    else if (darkQuery.addListener) darkQuery.addListener(onSystemThemeChange);
  }

  function maybeShowOnboarding() {
    var done = false;
    try { done = window.localStorage.getItem('onboarded') === '1'; } catch (e) {}
    if (done) return;
    var dlg = document.getElementById('onboarding-dialog');
    if (dlg) { setTimeout(function(){ try { dlg.showModal(); } catch(e){ dlg.setAttribute('open',''); } }, 300); }
  }
  window.addEventListener('hashchange', function () { renderRoute(false); });
  maybeShowOnboarding();
  try { window.localStorage.removeItem('fontScale'); } catch (e) {}
  var deferredInstall = null;
  function showInstallBanner() {
    if (window.localStorage.getItem('install-done') === '1') return;
    var dismissedAt = parseInt(window.localStorage.getItem('install-dismissed-at') || '0', 10) || 0;
    if (dismissedAt && (Date.now() - dismissedAt) < 7 * 24 * 60 * 60 * 1000) return;
    if (document.querySelector('.install-banner')) return;
    var banner = document.createElement('div');
    banner.className = 'install-banner';
    banner.innerHTML = '<span>Установить приложение на телефон</span><button type="button" class="btn btn-filled btn-sm" data-action="install-app">Установить</button><button type="button" class="btn btn-text btn-sm" data-action="dismiss-install">Позже</button>';
    document.body.appendChild(banner);
  }
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferredInstall = event;
    showInstallBanner();
  });
  window.addEventListener('appinstalled', function () {
    try { window.localStorage.setItem('install-done', '1'); } catch (e) {}
    var b = document.querySelector('.install-banner'); if (b) b.remove();
  });
  document.addEventListener('click', function (event) {
    var el = event.target.closest('[data-action]');
    if (!el) return;
    if (el.getAttribute('data-action') === 'install-app' && deferredInstall) {
      deferredInstall.prompt();
      deferredInstall.userChoice.finally(function () { deferredInstall = null; var b = document.querySelector('.install-banner'); if (b) b.remove(); });
    } else if (el.getAttribute('data-action') === 'dismiss-install') {
      try { window.localStorage.setItem('install-dismissed-at', String(Date.now())); } catch (e) {}
      var b = document.querySelector('.install-banner'); if (b) b.remove();
    }
  });


  function init() {
    var sidebarNav = document.getElementById('sidebar-nav');
    var bottomNav = document.getElementById('bottom-nav');
    var menuNav = document.getElementById('menu-nav');
    if (sidebarNav) sidebarNav.innerHTML = buildNavHtml();
    if (bottomNav) bottomNav.innerHTML = buildBottomNavHtml();
    if (menuNav) menuNav.innerHTML = buildNavHtml();

    if (menuNav) {
      menuNav.addEventListener('click', function (event) {
        var link = event.target && event.target.closest ? event.target.closest('a') : null;
        if (link) closeMenuDialog();
      });
    }
    if (menuDialog) {
      menuDialog.addEventListener('click', function (event) {
        if (event.target === menuDialog) closeMenuDialog();
      });
    }

    applyTheme(store.getState().theme);
    store.onUnavailable(showStorageWarning);

    window.addEventListener('scroll', function () {
      if (!bottomNavEl) return;
      if (scrollTick) return;
      scrollTick = window.requestAnimationFrame(function () {
        scrollTick = null;
        var y = window.scrollY || 0;
        var delta = y - lastScrollY;
        if (Math.abs(delta) < 6) return;
        if (delta > 0 && y > 80) {
          bottomNavEl.classList.add('is-hidden');
        } else if (delta < 0) {
          bottomNavEl.classList.remove('is-hidden');
        }
        lastScrollY = y;
      });
    }, { passive: true });

    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchend', onTouchEnd, { passive: true });

    if (!window.location.hash) {
      try {
        window.history.replaceState(null, '', '#/overview');
      } catch (error) {
        renderRoute(true);
        if (!store.isPersistent()) showStorageWarning();
        return;
      }
    }
    renderRoute(true);
    if (!store.isPersistent()) showStorageWarning();
  }

  init();
})();
