(function () {
  'use strict';

  var App = window.ExamApp = window.ExamApp || {};
  var ui = App.ui;
  var store = App.store;
  var esc = ui.esc;
  var icon = ui.icon;

  App.views = App.views || {};

  var listState = {
    pm03: { query: '', filter: 'all' },
    mdk02: { query: '', filter: 'all' }
  };

  function makeView(config) {
    function taskDone(taskId) {
      return store.getState().tasks[config.kind][String(taskId)] === true;
    }

    function renderList(root, items, state) {
      var doneCount = items.filter(function (item) { return taskDone(item.id); }).length;
      var page = document.createElement('div');
      page.className = 'page';
      page.innerHTML =
        '<header class="page-head">' +
          '<p class="eyebrow">' + esc(config.eyebrow) + '</p>' +
          '<h1>' + esc(config.heading) + '</h1>' +
          '<p class="lede">' + esc(config.lede) + '</p>' +
        '</header>' +
        '<section class="card progress-strip" aria-label="Прогресс по заданиям">' +
          '<div class="progress-strip-copy"><span class="progress-strip-label">Разобрано</span><strong class="progress-strip-value">' + doneCount + ' из ' + items.length + '</strong></div>' +
          ui.bar(items.length ? (doneCount / items.length) * 100 : 0, 'Разобрано заданий: ' + doneCount + ' из ' + items.length) +
        '</section>' +
        '<div class="toolbar">' +
          '<div class="search-box">' +
            icon('search') +
            '<input type="search" id="task-search" class="search-input" placeholder="Поиск по заданиям" aria-label="Поиск по заданиям" autocomplete="off">' +
            '<button type="button" class="icon-btn search-clear" data-action="task-clear" aria-label="Очистить поиск" hidden>' + icon('close') + '</button>' +
          '</div>' +
          '<div class="filter-chips" role="group" aria-label="Фильтр по готовности">' +
            '<button type="button" class="chip-btn" data-action="task-filter" data-filter="all" aria-pressed="' + (state.filter === 'all' ? 'true' : 'false') + '">Все<span class="chip-btn-count">' + items.length + '</span></button>' +
            '<button type="button" class="chip-btn" data-action="task-filter" data-filter="todo" aria-pressed="' + (state.filter === 'todo' ? 'true' : 'false') + '">Не разобрано<span class="chip-btn-count">' + (items.length - doneCount) + '</span></button>' +
            '<button type="button" class="chip-btn" data-action="task-filter" data-filter="done" aria-pressed="' + (state.filter === 'done' ? 'true' : 'false') + '">Разобрано<span class="chip-btn-count">' + doneCount + '</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="task-tools">' +
          '<p class="muted task-source">' + esc(config.source) + '</p>' +
          '<button type="button" class="btn btn-outlined btn-sm" data-action="task-random">' + icon('repeat') + '<span>Случайное задание</span></button>' +
        '</div>' +
        '<p class="result-count" role="status" data-task-result></p>' +
        '<ol class="task-list" data-task-list>' +
          items.map(function (item) {
            var done = taskDone(item.id);
            return (
              '<li class="task-item' + (done ? ' is-done' : '') + '" data-task-id="' + item.id + '">' +
                '<a class="task-row" href="#/' + config.kind + '/' + item.id + '">' +
                  '<span class="num-badge" aria-hidden="true">' + item.id + '</span>' +
                  '<span class="task-row-title">' + item.titleHtml + '</span>' +
                  '<span class="task-row-state' + (done ? ' is-done' : '') + '">' +
                    (done ? icon('check') + '<span class="task-row-state-text">разобрано</span>' : icon('chevronRight')) +
                  '</span>' +
                '</a>' +
              '</li>'
            );
          }).join('') +
        '</ol>' +
        '<div data-task-empty hidden>' +
          ui.emptyState('Ничего не найдено', 'Подходящих заданий нет. Измени запрос или сбрось фильтр.', '<button type="button" class="btn btn-tonal btn-sm" data-action="task-reset">Сбросить фильтр</button>') +
        '</div>';
      root.replaceChildren(page);

      var listEl = page.querySelector('[data-task-list]');
      var rows = Array.prototype.slice.call(listEl.children);
      var searchInput = page.querySelector('#task-search');
      var clearButton = page.querySelector('[data-action="task-clear"]');
      var emptyEl = page.querySelector('[data-task-empty]');
      var resultEl = page.querySelector('[data-task-result]');

      searchInput.value = state.query;

      function matches(item) {
        var done = taskDone(item.id);
        if (state.filter === 'done' && !done) return false;
        if (state.filter === 'todo' && done) return false;
        var query = state.query.toLowerCase().replace(/ё/g, 'е').trim();
        if (query && item.search.indexOf(query) === -1) return false;
        return true;
      }

      function applyFilters() {
        var visible = 0;
        rows.forEach(function (row, index) {
          var show = matches(items[index]);
          row.hidden = !show;
          if (show) visible += 1;
        });
        listEl.hidden = visible === 0;
        emptyEl.hidden = visible !== 0;
        resultEl.textContent = 'Показано ' + visible + ' из ' + items.length;
        clearButton.hidden = !searchInput.value;
      }

      function syncChips() {
        page.querySelectorAll('[data-action="task-filter"]').forEach(function (chip) {
          chip.setAttribute('aria-pressed', chip.getAttribute('data-filter') === state.filter ? 'true' : 'false');
        });
      }

      page.addEventListener('click', function (event) {
        var button = event.target.closest('[data-action]');
        if (!button || !page.contains(button)) return;
        var action = button.getAttribute('data-action');
        if (action === 'task-clear') {
          searchInput.value = '';
          state.query = '';
          applyFilters();
          searchInput.focus();
        } else if (action === 'task-filter') {
          state.filter = button.getAttribute('data-filter');
          syncChips();
          applyFilters();
        } else if (action === 'task-reset') {
          state.query = '';
          state.filter = 'all';
          searchInput.value = '';
          syncChips();
          applyFilters();
          searchInput.focus();
        } else if (action === 'task-random') {
          var pool = items.filter(function (item) { return !taskDone(item.id); });
          if (!pool.length) pool = items;
          if (!pool.length) return;
          var pick = pool[Math.floor(Math.random() * pool.length)];
          window.location.hash = '#/' + config.kind + '/' + pick.id;
        }
      });

      searchInput.addEventListener('input', function () {
        state.query = searchInput.value;
        applyFilters();
      });

      syncChips();
      applyFilters();
    }

    function renderDetail(root, items, item) {
      var index = items.indexOf(item);
      var prev = index > 0 ? items[index - 1] : null;
      var next = index < items.length - 1 ? items[index + 1] : null;
      var done = taskDone(item.id);
      var draftKey = config.kind + ':' + item.id;
      var draft = store.getState().drafts[draftKey] || '';
      var page = document.createElement('div');
      page.className = 'page';
      page.innerHTML =
        '<a class="back-link" href="#/' + config.kind + '">' + icon('arrowLeft') + '<span>Все задания · ' + esc(config.title) + '</span></a>' +
        '<header class="page-head task-detail-head">' +
          '<p class="eyebrow">' + esc(config.title) + ' · задание ' + item.id + ' из ' + items.length + '</p>' +
          '<h1>' + item.titleHtml + '</h1>' +
          '<div class="task-detail-actions">' +
            '<button type="button" class="btn btn-tonal done-btn' + (done ? ' is-done' : '') + '" data-action="task-done" aria-pressed="' + (done ? 'true' : 'false') + '">' +
              icon('check') + '<span class="done-label">' + (done ? 'Разобрано' : 'Отметить разобранным') + '</span>' +
            '</button>' +
            '<button type="button" class="btn btn-outlined btn-sm" data-action="task-share" aria-label="Скопировать ссылку">' + icon('external') + '<span>Поделиться</span></button>' +
          '</div>' +
        '</header>' +
        '<section class="card task-section" aria-labelledby="task-statement-title">' +
          '<h2 id="task-statement-title">Условие</h2>' +
          '<p class="muted task-source">' + esc(config.source) + '</p>' +
          '<div class="prose">' + item.statementHtml + '</div>' +
        '</section>' +
        '<section class="card attempt-card" aria-labelledby="task-attempt-title">' +
          '<h2 id="task-attempt-title">Твой ответ</h2>' +
          '<p class="attempt-hint">Напиши ответ своими словами или командами. Черновик сохранится в браузере. Потом открой решение и сравни.</p>' +
          '<textarea class="answer-input" id="task-answer" rows="5" placeholder="Твой ответ…" aria-label="Твой ответ">' + esc(draft) + '</textarea>' +
          '<p class="draft-status" data-draft-status aria-live="polite">' + (draft ? 'Черновик сохранён' : '') + '</p>' +
          '<div class="attempt-actions">' +
            '<button type="button" class="btn btn-filled" data-action="task-reveal" aria-expanded="false" aria-controls="task-solution">' +
              icon('eye') + '<span class="reveal-label">Показать ответ</span>' +
            '</button>' +
          '</div>' +
        '</section>' +
        '<section class="card task-section task-solution" id="task-solution" aria-labelledby="task-solution-title" tabindex="-1" hidden>' +
          '<div class="section-head-row">' +
            '<h2 id="task-solution-title">Ответ</h2>' +
            '<button type="button" class="btn btn-tonal btn-sm done-btn' + (done ? ' is-done' : '') + '" data-action="task-done" aria-pressed="' + (done ? 'true' : 'false') + '">' +
              icon('check') + '<span class="done-label">' + (done ? 'Разобрано' : 'Отметить разобранным') + '</span>' +
            '</button>' +
          '</div>' +
          '<div class="prose">' + item.solutionHtml + '</div>' +
          ui.noteField('task:' + config.kind + ':' + item.id) +
        '</section>' +
        '<nav class="pager" aria-label="Соседние задания">' +
          (prev
            ? '<a class="pager-link pager-prev" href="#/' + config.kind + '/' + prev.id + '">' + icon('arrowLeft') +
              '<span class="pager-text"><span class="pager-caption">Задание ' + prev.id + '</span><span class="pager-title">' + prev.titleHtml + '</span></span></a>'
            : '<span class="pager-spacer"></span>') +
          (next
            ? '<a class="pager-link pager-next" href="#/' + config.kind + '/' + next.id + '">' +
              '<span class="pager-text"><span class="pager-caption">Задание ' + next.id + '</span><span class="pager-title">' + next.titleHtml + '</span></span>' + icon('arrowRight') + '</a>'
            : '') +
        '</nav>';
      root.replaceChildren(page);
      ui.initNotes(page);

      page.addEventListener('click', function (event) {
        var doneButton = event.target.closest('[data-action="task-done"]');
        if (!doneButton || !page.contains(doneButton)) return;
        var current = taskDone(item.id);
        var nextState = !current;
        store.setTaskDone(config.kind, item.id, nextState);
        page.querySelectorAll('[data-action="task-done"]').forEach(function (button) {
          button.classList.toggle('is-done', nextState);
          button.setAttribute('aria-pressed', nextState ? 'true' : 'false');
          var label = button.querySelector('.done-label');
          if (label) label.textContent = nextState ? 'Разобрано' : 'Отметить разобранным';
        });
        ui.announce('Задание ' + item.id + ': ' + (nextState ? 'отмечено как разобранное' : 'отметка снята'));
      });

      var shareBtn = page.querySelector('[data-action="task-share"]');
      if (shareBtn) {
        shareBtn.addEventListener('click', function () {
          var url = window.location.href;
          if (navigator.share) {
            navigator.share({ title: item.titleHtml || ('Задание ' + item.id), url: url }).catch(function () {});
          } else if (navigator.clipboard) {
            navigator.clipboard.writeText(url).then(function () { ui.toast('Ссылка скопирована'); });
          }
        });
      }

      var answerInput = page.querySelector('#task-answer');
      var draftStatus = page.querySelector('[data-draft-status]');
      var draftTimer = null;
      function saveDraft() {
        if (draftTimer) {
          window.clearTimeout(draftTimer);
          draftTimer = null;
        }
        store.setDraft(draftKey, answerInput.value);
        if (draftStatus) draftStatus.textContent = answerInput.value.trim() ? 'Черновик сохранён' : '';
      }
      answerInput.addEventListener('input', function () {
        if (draftTimer) window.clearTimeout(draftTimer);
        draftTimer = window.setTimeout(saveDraft, 400);
      });
      answerInput.addEventListener('blur', saveDraft);

      var revealButton = page.querySelector('[data-action="task-reveal"]');
      var solution = page.querySelector('#task-solution');
      revealButton.addEventListener('click', function () {
        var shown = !solution.hidden;
        solution.hidden = shown;
        revealButton.setAttribute('aria-expanded', shown ? 'false' : 'true');
        var label = revealButton.querySelector('.reveal-label');
        if (label) label.textContent = shown ? 'Показать ответ' : 'Скрыть ответ';
        if (!shown) {
          window.requestAnimationFrame(function () {
            solution.scrollIntoView({ behavior: ui.prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
            solution.focus({ preventScroll: true });
          });
        }
      });

      return function cleanupDraft() {
        if (draftTimer) saveDraft();
      };
    }

    return {
      title: config.title,
      nav: config.kind,
      data: config.data,
      render: function (root, data, param) {
        var items = data.items;
        var itemsById = {};
        items.forEach(function (item) {
          itemsById[item.id] = item;
        });
        if (param) {
          var item = itemsById[Number(param)];
          if (!item) {
            root.innerHTML =
              '<div class="page">' +
                '<header class="page-head">' +
                  '<p class="eyebrow">' + esc(config.eyebrow) + '</p>' +
                  '<h1>Задание не найдено</h1>' +
                  '<p class="lede">В разделе «' + esc(config.title) + '» нет задания с номером ' + esc(param) + '.</p>' +
                '</header>' +
                '<a class="btn btn-tonal" href="#/' + config.kind + '">' + icon('arrowLeft') + '<span>Ко всем заданиям</span></a>' +
              '</div>';
            return;
          }
          return renderDetail(root, items, item);
        }
        renderList(root, items, listState[config.kind]);
      }
    };
  }

  App.views.pm03 = makeView({
    kind: 'pm03',
    data: 'pm03',
    title: 'ПМ.03',
    eyebrow: 'ПМ.03',
    heading: 'ПМ.03 · Ревьюирование программных продуктов',
    lede: '30 заданий. Прочитай условие, напиши свой ответ, затем открой ответ и отметь задание разобранным.',
    source: 'Условия — из файла PM03.docx.'
  });

  App.views.mdk02 = makeView({
    kind: 'mdk02',
    data: 'mdk02',
    title: 'МДК 02.02',
    eyebrow: 'МДК 02.02',
    heading: 'МДК 02.02 · Инструментальные средства разработки ПО',
    lede: '28 заданий. Прочитай условие, напиши свой ответ, затем открой ответ и отметь задание разобранным.',
    source: 'Условия — из файла MDK_02_02.docx.'
  });
})();
