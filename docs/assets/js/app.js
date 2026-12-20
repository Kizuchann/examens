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
  var drawer = document.getElementById('nav-drawer');
  var resetDialog = document.getElementById('reset-dialog');
  var menuBtn = document.getElementById('menu-btn');

  var currentCleanup = null;
  var routeToken = 0;
  var drawerCloseTimer = null;
  var storageWarned = false;

  var dates = summary && summary.dates ? summary.dates : {};

  function subjectLabel(code, key) {
    return dates[key] ? code + ' · ' + dates[key] : code;
  }

  var NAV_GROUPS = [
    {
      label: null,
      items: [
        { key: 'overview', href: '#/overview', label: 'Обзор', icon: 'home' }
      ]
    },
    {
      label: subjectLabel('ПМ.03', 'pm03'),
      items: [
        { key: 'theory-pm03', href: '#/theory/pm03', label: 'Теория', icon: 'book', count: summary ? summary.theory.pm03 : null },
        { key: 'pm03', href: '#/pm03', label: 'Задания', icon: 'clipboard', count: summary ? summary.pm03.total : null },
        { key: 'exam-pm03', href: '#/exam/pm03', label: 'Пробные билеты', icon: 'ticket', count: summary ? summary.tickets.pm03 : null }
      ]
    },
    {
      label: subjectLabel('МДК 02.02', 'mdk02'),
      items: [
        { key: 'theory-mdk02', href: '#/theory/mdk02', label: 'Теория', icon: 'book', count: summary ? summary.theory.mdk02 : null },
        { key: 'mdk02', href: '#/mdk02', label: 'Задания', icon: 'code', count: summary ? summary.mdk02.total : null },
        { key: 'exam-mdk02', href: '#/exam/mdk02', label: 'Пробные билеты', icon: 'ticket', count: summary ? summary.tickets.mdk02 : null }
      ]
    },
    {
      label: subjectLabel('МДК 03.02', 'fos'),
      items: [
        { key: 'theory-fos', href: '#/theory/fos', label: 'Теория', icon: 'book', count: summary ? summary.theory.fos : null },
        { key: 'fos-a', href: '#/fos-a', label: 'Тест', icon: 'quiz', count: summary ? summary.fosA.complete : null },
        { key: 'fos-b', href: '#/fos-b', label: 'Открытые вопросы', icon: 'cards', count: summary ? summary.fosB.visible : null },
        { key: 'fos-c', href: '#/fos-c', label: 'Практика', icon: 'terminal', count: summary ? summary.fosC.total : null },
        { key: 'exam-fos', href: '#/exam/fos', label: 'Пробные билеты', icon: 'ticket', count: summary ? summary.tickets.fos : null }
      ]
    },
    {
      label: 'Справка',
      items: [
        { key: 'about', href: '#/about', label: 'Откуда материалы', icon: 'info' }
      ]
    }
  ];

  function buildNavHtml() {
    return NAV_GROUPS.map(function (group) {
      var heading = group.label ? '<p class="nav-group-label">' + esc(group.label) + '</p>' : '';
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

  function setActiveNav(key) {
    document.querySelectorAll('[data-nav]').forEach(function (link) {
      var active = link.getAttribute('data-nav') === key;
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
    if (meta) meta.setAttribute('content', resolved === 'dark' ? '#0d1413' : '#f2f9f7');
    document.querySelectorAll('[data-theme-choice]').forEach(function (button) {
      button.setAttribute('aria-pressed', button.getAttribute('data-theme-choice') === preference ? 'true' : 'false');
    });
  }

  function openDrawer() {
    if (!drawer || drawer.open) return;
    if (drawerCloseTimer) {
      window.clearTimeout(drawerCloseTimer);
      drawerCloseTimer = null;
    }
    drawer.classList.remove('is-closing');
    if (typeof drawer.showModal === 'function') drawer.showModal();
    else drawer.setAttribute('open', '');
    menuBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('drawer-open');
  }

  function closeDrawerNow() {
    if (!drawer) return;
    if (drawerCloseTimer) {
      window.clearTimeout(drawerCloseTimer);
      drawerCloseTimer = null;
    }
    drawer.classList.remove('is-closing');
    if (drawer.open) drawer.close();
    if (typeof drawer.removeAttribute === 'function' && !drawer.open) drawer.removeAttribute('open');
    menuBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('drawer-open');
  }

  function closeDrawerAnimated() {
    if (!drawer || !drawer.open) return;
    if (ui.prefersReducedMotion()) {
      closeDrawerNow();
      return;
    }
    drawer.classList.add('is-closing');
    drawerCloseTimer = window.setTimeout(function () {
      drawerCloseTimer = null;
      closeDrawerNow();
    }, 180);
  }

  function openResetDialog() {
    if (!resetDialog) return;
    closeDrawerNow();
    if (typeof resetDialog.showModal === 'function') {
      resetDialog.returnValue = '';
      resetDialog.showModal();
    } else {
      resetDialog.setAttribute('open', '');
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

  function renderNotFound(route) {
    viewEl.innerHTML =
      '<div class="page">' +
        '<header class="page-head">' +
          '<p class="eyebrow">Ошибка</p>' +
          '<h1>Раздел не найден</h1>' +
          '<p class="lede">Адрес «' + esc(route.name) + '» не соответствует ни одному разделу. Разделы перечислены в меню.</p>' +
        '</header>' +
        '<a class="btn btn-tonal" href="#/overview">' + icon('home') + '<span>На главную</span></a>' +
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
          '<p class="muted">Файлы в <code>assets/data</code> должны лежать рядом с <code>index.html</code>.</p>' +
          '<button type="button" class="btn btn-filled" data-action="route-retry">' + icon('repeat') + '<span>Повторить</span></button>' +
        '</div>' +
      '</div>';
  }

  function finishRender(title, isInitial) {
    ui.announce('Раздел: ' + title);
    if (!isInitial && mainEl && typeof mainEl.focus === 'function') {
      mainEl.focus({ preventScroll: true });
    }
  }

  function renderRoute(isInitial) {
    var token = ++routeToken;
    if (currentCleanup) {
      try {
        currentCleanup();
      } catch (error) {
        currentCleanup = null;
      }
      currentCleanup = null;
    }
    closeDrawerNow();

    var route = parseRoute();
    var view = App.views[route.name];
    var title = view ? view.title : 'Раздел не найден';
    document.title = title + ' · Подготовка к экзаменам';
    appbarTitle.textContent = title;
    var activeNav = view ? view.nav || route.name : '';
    if (view && (route.name === 'exam' || route.name === 'theory')) {
      var subjectPart = route.param ? route.param.split('/')[0] : '';
      activeNav = subjectPart ? (route.name === 'exam' ? 'exam-' : 'theory-') + subjectPart : '';
    }
    setActiveNav(activeNav);

    if (!isInitial) window.scrollTo(0, 0);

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
    if (view.data) {
      viewEl.innerHTML = ui.skeleton();
      ui.loadData(view.data).then(function (data) {
        if (token !== routeToken) return;
        currentCleanup = view.render(viewEl, data, route.param, summary) || null;
        finishRender(title, isInitial);
      }).catch(function (error) {
        if (token !== routeToken) return;
        renderError(view, error);
        finishRender(title, isInitial);
      });
    } else {
      currentCleanup = view.render(viewEl, null, route.param, summary) || null;
      finishRender(title, isInitial);
    }
  }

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
    if (action === 'reset-open') {
      openResetDialog();
    } else if (action === 'route-retry') {
      renderRoute(false);
    } else if (action === 'copy-code') {
      copyCode(actionEl);
    }
  });

  if (menuBtn) {
    menuBtn.addEventListener('click', function () {
      if (drawer && drawer.open) closeDrawerAnimated();
      else openDrawer();
    });
  }

  if (drawer) {
    drawer.addEventListener('cancel', function (event) {
      event.preventDefault();
      closeDrawerAnimated();
    });
    drawer.addEventListener('click', function (event) {
      if (event.target === drawer) {
        closeDrawerAnimated();
        return;
      }
      if (!event.target.closest) return;
      if (event.target.closest('[data-drawer-close]') || event.target.closest('a[href^="#/"]')) {
        closeDrawerNow();
      }
    });
  }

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

  window.addEventListener('hashchange', function () {
    renderRoute(false);
  });

  function init() {
    var navHtml = buildNavHtml();
    var sidebarNav = document.getElementById('sidebar-nav');
    var drawerNav = document.getElementById('drawer-nav');
    if (sidebarNav) sidebarNav.innerHTML = navHtml;
    if (drawerNav) drawerNav.innerHTML = navHtml;

    applyTheme(store.getState().theme);
    store.onUnavailable(showStorageWarning);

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
