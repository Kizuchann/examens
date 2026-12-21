(function () {
  'use strict';

  var App = window.ExamApp = window.ExamApp || {};
  var ui = App.ui;
  var store = App.store;
  var esc = ui.esc;
  var icon = ui.icon;

  App.views = App.views || {};

  var bState = { query: '', filter: 'all' };

  function pageHead(eyebrow, title, lede) {
    return (
      '<header class="page-head">' +
        '<p class="eyebrow">' + esc(eyebrow) + '</p>' +
        '<h1>' + esc(title) + '</h1>' +
        '<p class="lede">' + esc(lede) + '</p>' +
      '</header>'
    );
  }

  /* ---------- Часть B: карточки ---------- */

  function renderFosB(root, data, param) {
    var focusId = /^\d+$/.test(String(param || '')) ? Number(param) : null;
    if (focusId !== null && !data.items.some(function (item) { return item.id === focusId; })) focusId = null;
    if (param === 'review') {
      var hasReview = data.items.some(function (item) {
        return store.getState().cards[String(item.id)] === 'review';
      });
      bState.filter = hasReview ? 'review' : 'all';
      bState.query = '';
    }
    var page = document.createElement('div');
    page.className = 'page';
    page.innerHTML =
      pageHead(
        'МДК 03.02',
        'Открытые вопросы (с ответами)',
        'Вопрос без вариантов ответа: сначала ответь своими словами, потом открой готовый ответ и отметь «Знаю» или «Повторить».'
      ) +
      '<section class="card progress-strip" aria-label="Прогресс по карточкам">' +
        '<div class="progress-strip-copy"><span class="progress-strip-label">Знаю</span><strong class="progress-strip-value" data-b-summary>0 из ' + data.items.length + '</strong></div>' +
        '<div data-b-bar></div>' +
      '</section>' +
      (focusId === null
        ? '<div class="toolbar">' +
            '<div class="search-box">' +
              icon('search') +
              '<input type="search" id="b-search" class="search-input" placeholder="Поиск по вопросам и ответам" aria-label="Поиск по вопросам и ответам" autocomplete="off">' +
              '<button type="button" class="icon-btn search-clear" data-action="b-clear" aria-label="Очистить поиск" style="display:none">' + icon('close') + '</button>' +
            '</div>' +
            '<div class="filter-chips" role="group" aria-label="Фильтр по отметкам">' +
              '<button type="button" class="chip-btn" data-action="b-filter" data-filter="all" aria-pressed="true">Все<span class="chip-btn-count" data-b-chip-count="all">' + data.items.length + '</span></button>' +
              '<button type="button" class="chip-btn" data-action="b-filter" data-filter="review" aria-pressed="false">Повторить<span class="chip-btn-count" data-b-chip-count="review">0</span></button>' +
              '<button type="button" class="chip-btn" data-action="b-filter" data-filter="know" aria-pressed="false">Знаю<span class="chip-btn-count" data-b-chip-count="know">0</span></button>' +
              '<button type="button" class="chip-btn" data-action="b-filter" data-filter="none" aria-pressed="false">Без отметки<span class="chip-btn-count" data-b-chip-count="none">' + data.items.length + '</span></button>' +
            '</div>' +
          '</div>' +
          '<p class="result-count" role="status" data-b-result>Показано ' + data.items.length + ' из ' + data.items.length + '</p>'
        : '<a class="back-link" href="#/fos-b">' + icon('arrowLeft') + '<span>Все вопросы с ответами</span></a>') +
      '<div class="cards-grid" data-b-list>' +
        data.items.map(function (item) {
          var draftKey = 'fos-b:' + item.id;
          var draftVal = (store.getState().drafts && store.getState().drafts[draftKey]) || '';
          return (
            '<article class="card b-card" data-card-id="' + item.id + '">' +
              '<div class="b-head">' +
                '<span class="num-badge">' + item.id + '</span>' +
              '</div>' +
              '<h3 class="b-title">' + item.titleHtml + '</h3>' +
              '<div class="b-attempt">' +
                '<label class="b-answer-label" for="b-draft-' + item.id + '">Твой ответ</label>' +
                '<textarea id="b-draft-' + item.id + '" class="answer-input" rows="3" placeholder="Напиши свой ответ…" data-b-draft="' + item.id + '">' + esc(draftVal) + '</textarea>' +
              '</div>' +
              '<div class="b-answer">' +
                '<div class="b-answer-label">Эталон</div>' +
                '<div class="prose prose-compact">' + item.answerHtml + '</div>' +
              '</div>' +
              '<div class="b-foot">' +
                '<div class="mark-group" role="group" aria-label="Отметка для вопроса ' + item.id + '">' +
                  '<button type="button" class="mark-btn mark-know" data-action="b-mark" data-mark="know" aria-pressed="false">' + icon('check') + '<span>Знаю</span></button>' +
                  '<button type="button" class="mark-btn mark-review" data-action="b-mark" data-mark="review" aria-pressed="false">' + icon('repeat') + '<span>Повторить</span></button>' +
                '</div>' +
              '</div>' +
            '</article>'
          );
        }).join('') +
      '</div>' +
      '<div data-b-empty style="display:none">' +
        ui.emptyState('Ничего не найдено', 'Подходящих вопросов нет. Измените запрос или сбросьте фильтр.', '<button type="button" class="btn btn-tonal btn-sm" data-action="b-reset">Сбросить фильтр</button>') +
      '</div>';
    root.replaceChildren(page);
    ui.initNotes(page);

    // черновики ответов B
    page.querySelectorAll('[data-b-draft]').forEach(function (ta) {
      var id = ta.getAttribute('data-b-draft');
      var key = 'fos-b:' + id;
      var saved = store.getState().drafts && store.getState().drafts[key];
      if (saved && !ta.value) ta.value = saved;
      var timer = null;
      var save = function () {
        store.setDraft(key, ta.value);
      };
      ta.addEventListener('input', function () {
        window.clearTimeout(timer);
        timer = window.setTimeout(save, 450);
      });
      ta.addEventListener('blur', save);
    });

    var listEl = page.querySelector('[data-b-list]');
    var cards = Array.prototype.slice.call(listEl.querySelectorAll('.b-card'));
    var searchInput = page.querySelector('#b-search');
    var clearButton = page.querySelector('[data-action="b-clear"]');
    var emptyEl = page.querySelector('[data-b-empty]');
    var resultEl = page.querySelector('[data-b-result]');
    var barHost = page.querySelector('[data-b-bar]');
    var summaryEl = page.querySelector('[data-b-summary]');

    if (focusId !== null) {
      bState.query = '';
      bState.filter = 'all';
    }
    if (bState.query && searchInput) searchInput.value = bState.query;

    function countMarks() {
      var state = store.getState();
      var counts = { know: 0, review: 0, none: 0 };
      data.items.forEach(function (item) {
        var mark = state.cards[String(item.id)];
        if (mark === 'know') counts.know += 1;
        else if (mark === 'review') counts.review += 1;
        else counts.none += 1;
      });
      return counts;
    }

    function updateSummary() {
      var counts = countMarks();
      var total = data.items.length;
      summaryEl.textContent = counts.know + ' из ' + total;
      barHost.innerHTML = ui.bar(total ? (counts.know / total) * 100 : 0, 'Отмечено «Знаю»: ' + counts.know + ' из ' + total);
      page.querySelectorAll('[data-b-chip-count]').forEach(function (node) {
        node.textContent = counts[node.getAttribute('data-b-chip-count')];
      });
    }

    function matches(item) {
      if (focusId !== null && item.id !== focusId) return false;
      var mark = store.getState().cards[String(item.id)] || null;
      if (bState.filter === 'know' && mark !== 'know') return false;
      if (bState.filter === 'review' && mark !== 'review') return false;
      if (bState.filter === 'none' && mark !== null) return false;
      var query = bState.query.toLowerCase().replace(/ё/g, 'е').trim();
      if (query && item.search.indexOf(query) === -1) return false;
      return true;
    }

    function applyFilters() {
      var visible = 0;
      cards.forEach(function (card, index) {
        var show = matches(data.items[index]);
        card.style.display = show ? '' : 'none';
        if (show) visible += 1;
      });
      listEl.style.display = visible === 0 ? 'none' : '';
      emptyEl.style.display = visible !== 0 ? 'none' : '';
      if (resultEl) resultEl.textContent = 'Показано ' + visible + ' из ' + data.items.length;
      if (clearButton && searchInput) clearButton.style.display = searchInput.value ? '' : 'none';
    }

    function syncChips() {
      page.querySelectorAll('[data-action="b-filter"]').forEach(function (chip) {
        chip.setAttribute('aria-pressed', chip.getAttribute('data-filter') === bState.filter ? 'true' : 'false');
      });
    }

    function syncCardButtons(card, id) {
      var mark = store.getState().cards[String(id)] || null;
      card.querySelectorAll('[data-action="b-mark"]').forEach(function (button) {
        button.setAttribute('aria-pressed', button.getAttribute('data-mark') === mark ? 'true' : 'false');
      });
    }

    page.addEventListener('click', function (event) {
      var button = event.target.closest('[data-action]');
      if (!button || !page.contains(button)) return;
      var action = button.getAttribute('data-action');
      if (action === 'b-toggle') {
        var card = button.closest('.b-card');
        var body = card.querySelector('.b-answer');
        var expanded = button.getAttribute('aria-expanded') === 'true';
        var nextExpanded = !expanded;
        button.setAttribute('aria-expanded', nextExpanded ? 'true' : 'false');
        button.classList.toggle('is-open', nextExpanded);
        body.style.display = nextExpanded ? '' : 'none';
        var label = button.querySelector('.b-toggle-label');
        if (label) label.textContent = nextExpanded ? 'Скрыть ответ' : 'Показать ответ';
      } else if (action === 'b-mark') {
        var targetCard = button.closest('.b-card');
        var id = Number(targetCard.getAttribute('data-card-id'));
        var mark = button.getAttribute('data-mark');
        var current = store.getState().cards[String(id)] || null;
        var next = current === mark ? null : mark;
        store.setCardMark(id, next);
        syncCardButtons(targetCard, id);
        updateSummary();
        applyFilters();
        var markLabel = next === 'know' ? 'Знаю' : (next === 'review' ? 'Повторить' : null);
        ui.announce('Вопрос ' + id + ': ' + (markLabel ? 'отмечено «' + markLabel + '»' : 'отметка снята'));
      } else if (action === 'b-filter') {
        bState.filter = button.getAttribute('data-filter');
        syncChips();
        applyFilters();
      } else if (action === 'b-clear') {
        if (searchInput) {
          searchInput.value = '';
          bState.query = '';
          applyFilters();
          searchInput.focus();
        }
      } else if (action === 'b-reset') {
        bState.query = '';
        bState.filter = 'all';
        if (searchInput) {
          searchInput.value = '';
          syncChips();
          applyFilters();
          searchInput.focus();
        }
      }
    });

    if (searchInput) {
      searchInput.addEventListener('input', function () {
        bState.query = searchInput.value;
        if (clearButton) clearButton.style.display = searchInput.value ? '' : 'none';
        applyFilters();
      });
    }

    syncChips();
    cards.forEach(function (card) {
      syncCardButtons(card, Number(card.getAttribute('data-card-id')));
    });
    updateSummary();
    applyFilters();
  }

  /* ---------- Часть C: практические задания ---------- */

  function renderFosC(root, data) {
    var state = store.getState();
    var solvedCount = data.items.filter(function (item) { return state.practice[String(item.id)] === true; }).length;

    var cardsHtml = data.items.map(function (item) {
      var solved = state.practice[String(item.id)] === true;
      var draftKey = 'fos-c:' + item.id;
      var draftVal = (store.getState().drafts && store.getState().drafts[draftKey]) || '';
      return (
        '<article class="card c-card" data-task-id="' + item.id + '">' +
          '<div class="c-head">' +
            '<div class="c-badges">' +
              '<span class="num-badge">C' + item.id + '</span>' +
            '</div>' +
            '<h2 class="c-title">' + item.titleHtml + '</h2>' +
          '</div>' +
          '<div class="c-statement prose">' + (item.statementHtml || '') + '</div>' +
          '<div class="attempt-card">' +
            '<label class="b-answer-label" for="c-draft-' + item.id + '">Твой ответ</label>' +
            '<textarea id="c-draft-' + item.id + '" class="answer-input" rows="4" placeholder="Твоё решение…" aria-label="Твоё решение" data-c-draft="' + item.id + '">' + esc(draftVal) + '</textarea>' +
          '</div>' +
          '<div class="c-body" id="c-body-' + item.id + '">' +
            '<div class="b-answer-label">Эталон</div>' +
            '<div class="prose">' + (item.solutionHtml || item.bodyHtml) + '</div>' +
          '</div>' +
          '<div class="c-actions">' +
            '<button type="button" class="btn btn-tonal btn-sm solved-btn' + (solved ? ' is-solved' : '') + '" data-action="c-solved" aria-pressed="' + (solved ? 'true' : 'false') + '">' +
              icon('check') + '<span class="c-solved-label">' + (solved ? 'Разобрано' : 'Отметить разобранным') + '</span>' +
            '</button>' +
          '</div>' +
        '</article>'
      );
    }).join('');

    var page = document.createElement('div');
    page.className = 'page';
    page.innerHTML =
      pageHead(
        'МДК 03.02',
        'Практика',
        '8 практических заданий с разборами. Сначала попробуй выполнить сам, затем открой решение и отметь задание разобранным.'
      ) +
      '<section class="card progress-strip" aria-label="Прогресс по практике C">' +
        '<div class="progress-strip-copy"><span class="progress-strip-label">Разобрано</span><strong class="progress-strip-value" data-c-summary>' + solvedCount + ' из ' + data.items.length + '</strong></div>' +
        '<div data-c-bar>' + ui.bar(data.items.length ? (solvedCount / data.items.length) * 100 : 0, 'Разобрано заданий: ' + solvedCount + ' из ' + data.items.length) + '</div>' +
      '</section>' +
      '<div class="c-list">' + cardsHtml + '</div>';
    root.replaceChildren(page);
    ui.initNotes(page);

    page.querySelectorAll('[data-c-draft]').forEach(function (ta) {
      var id = ta.getAttribute('data-c-draft');
      var key = 'fos-c:' + id;
      var saved = store.getState().drafts && store.getState().drafts[key];
      if (saved && !ta.value) ta.value = saved;
      var timer = null;
      var save = function () { store.setDraft(key, ta.value); };
      ta.addEventListener('input', function () { window.clearTimeout(timer); timer = window.setTimeout(save, 450); });
      ta.addEventListener('blur', save);
    });

    var summaryEl = page.querySelector('[data-c-summary]');
    var barHost = page.querySelector('[data-c-bar]');

    function updateProgress() {
      var current = store.getState();
      var solved = data.items.filter(function (item) { return current.practice[String(item.id)] === true; }).length;
      summaryEl.textContent = solved + ' из ' + data.items.length;
      barHost.innerHTML = ui.bar(data.items.length ? (solved / data.items.length) * 100 : 0, 'Разобрано заданий: ' + solved + ' из ' + data.items.length);
    }

    page.addEventListener('click', function (event) {
      var button = event.target.closest('[data-action]');
      if (!button || !page.contains(button)) return;
      var action = button.getAttribute('data-action');
      var card = button.closest('.c-card');
      if (!card) return;
      var id = Number(card.getAttribute('data-task-id'));
      if (action === 'c-toggle') {
        var body = card.querySelector('.c-body');
        var expanded = button.getAttribute('aria-expanded') === 'true';
        var nextExpanded = !expanded;
        button.setAttribute('aria-expanded', nextExpanded ? 'true' : 'false');
        button.classList.toggle('is-open', nextExpanded);
        body.style.display = nextExpanded ? '' : 'none';
        var label = button.querySelector('.c-toggle-label');
        if (label) label.textContent = nextExpanded ? 'Скрыть решение' : 'Показать решение';
      } else if (action === 'c-solved') {
        var current = store.getState().practice[String(id)] === true;
        var next = !current;
        store.setSolved(id, next);
        button.setAttribute('aria-pressed', next ? 'true' : 'false');
        button.classList.toggle('is-solved', next);
        var solvedLabel = button.querySelector('.c-solved-label');
        if (solvedLabel) solvedLabel.textContent = next ? 'Разобрано' : 'Отметить разобранным';
        updateProgress();
        ui.announce('Задание C' + id + ': ' + (next ? 'отмечено как разобранное' : 'отметка снята'));
      }
    });
  }

  App.views['fos-b'] = {
    title: 'Открытые вопросы',
    nav: 'fos-b',
    data: 'fos-b',
    render: function (root, data, param) {
      renderFosB(root, data, param);
    }
  };

  App.views['fos-c'] = {
    title: 'Практика',
    nav: 'fos-c',
    data: 'fos-c',
    render: renderFosC
  };
})();
