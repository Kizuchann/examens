(function () {
  'use strict';

  var App = window.ExamApp = window.ExamApp || {};
  var ui = App.ui;
  var esc = ui.esc;
  var icon = ui.icon;

  App.views = App.views || {};

  var SUBJECTS = { pm03: 'ПМ.03', mdk02: 'МДК 02.02', fos: 'МДК 03.02' };
  var DATA_KEYS = ['theory', 'pm03', 'mdk02', 'fos-a', 'fos-b', 'fos-c'];
  var QUICK = ['транзакция', 'Git', 'рефакторинг', 'тестирование', 'SQL', 'Docker', 'архитектура', 'код-ревью'];
  var LIMIT = 40;

  var index = null;
  var timer = null;

  function stripHtml(html) {
    var box = document.createElement('div');
    box.innerHTML = html || '';
    return (box.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function norm(text) {
    return String(text == null ? '' : text).toLowerCase().replace(/ё/g, 'е');
  }

  var ENDINGS = ['ами', 'ями', 'ого', 'его', 'ому', 'ему', 'ыми', 'ими', 'ов', 'ев', 'ий', 'ый', 'ая', 'ое',
    'ые', 'ых', 'ой', 'ей', 'ем', 'ом', 'ах', 'ях', 'ии', 'ия', 'ию', 'ью', 'а', 'я', 'ы', 'и', 'е', 'у', 'о', 'ь'];

  /* Грубый стеммер: срезает частые окончания, чтобы «транзакции» находило «транзакция». */
  function stem(word) {
    if (word.length < 6) return word;
    for (var i = 0; i < ENDINGS.length; i += 1) {
      var end = ENDINGS[i];
      if (word.slice(-end.length) === end && word.length - end.length >= 4) {
        return word.slice(0, -end.length);
      }
    }
    return word;
  }

  function tokens(query) {
    return norm(query).split(/[^0-9a-zа-я+#.]+/).filter(function (part) {
      return part.length > 1;
    }).map(function (part) {
      return { raw: part, stem: stem(part) };
    });
  }

  function entry(kind, subject, title, plain, href) {
    var clean = String(plain || '').replace(/\s+/g, ' ').trim();
    return {
      kind: kind,
      subject: subject,
      title: title,
      plain: clean,
      href: href,
      titleText: norm(title),
      text: norm(title + ' ' + clean)
    };
  }

  function buildIndex(data) {
    var items = [];
    var theory = data[0];
    Object.keys(SUBJECTS).forEach(function (key) {
      var pack = theory && theory[key];
      if (!pack) return;
      pack.sections.forEach(function (section) {
        items.push(entry('Теория', SUBJECTS[key], section.titlePlain, stripHtml(section.bodyHtml), '#/theory/' + key + '/' + section.num));
      });
    });
    data[1].items.forEach(function (task) {
      items.push(entry('Задание', 'ПМ.03', task.title, stripHtml(task.statementHtml), '#/pm03/' + task.id));
    });
    data[2].items.forEach(function (task) {
      items.push(entry('Задание', 'МДК 02.02', task.title, stripHtml(task.statementHtml), '#/mdk02/' + task.id));
    });
    data[3].questions.forEach(function (question) {
      var options = question.options.map(function (option) { return stripHtml(option.html); }).join(' ');
      items.push(entry('Тест', 'МДК 03.02', 'Вопрос ' + question.id + ': ' + (question.textPlain || 'выбери ответ'), options, '#/fos-a'));
    });
    data[4].items.forEach(function (card) {
      items.push(entry('Открытый вопрос', 'МДК 03.02', card.titlePlain, stripHtml(card.answerHtml), '#/fos-b/' + card.id));
    });
    data[5].items.forEach(function (task) {
      items.push(entry('Практика', 'МДК 03.02', task.titlePlain, stripHtml(task.bodyHtml), '#/fos-c'));
    });
    return items;
  }

  function search(query) {
    var parts = tokens(query);
    if (!parts.length) return { hits: [], parts: parts };
    var hits = [];
    index.forEach(function (item) {
      var score = 0;
      for (var i = 0; i < parts.length; i += 1) {
        var pos = item.text.indexOf(parts[i].stem);
        if (pos === -1) return;
        score += 1;
        if (item.titleText.indexOf(parts[i].stem) !== -1) score += 3;
        if (pos < 40) score += 1;
      }
      hits.push({ item: item, score: score });
    });
    hits.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.item.title.length - b.item.title.length;
    });
    return { hits: hits.slice(0, LIMIT), parts: parts, total: hits.length };
  }

  function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function snippet(plain, parts) {
    if (!plain) return '';
    var lower = norm(plain);
    var pos = -1;
    for (var i = 0; i < parts.length; i += 1) {
      var at = lower.indexOf(parts[i].stem);
      if (at !== -1) { pos = at; break; }
    }
    var start = pos > 48 ? pos - 48 : 0;
    var text = plain.slice(start, start + 190);
    var out = esc(start > 0 ? '…' + text : text);
    parts.forEach(function (part) {
      if (part.stem.length < 3) return;
      out = out.replace(new RegExp(escapeRegExp(part.stem), 'gi'), function (match) {
        return '\u0002' + match + '\u0003';
      });
    });
    return out.replace(/\u0002/g, '<mark>').replace(/\u0003/g, '</mark>');
  }

  function resultHtml(hit, parts) {
    var item = hit.item;
    return (
      '<a class="card search-hit" href="' + esc(item.href) + '">' +
        '<span class="search-hit-kind">' + esc(item.kind) + ' · ' + esc(item.subject) + '</span>' +
        '<span class="search-hit-title">' + esc(item.title) + '</span>' +
        '<span class="search-hit-snippet">' + snippet(item.plain, parts) + '</span>' +
        icon('arrowRight') +
      '</a>'
    );
  }

  App.views.search = {
    title: 'Поиск',
    nav: 'search',
    dataList: DATA_KEYS,
    render: function (root, data, param) {
      if (!index) index = buildIndex(data);

      var query = String(param || '').trim();
      var page = document.createElement('div');
      page.className = 'page';
      page.innerHTML =
        '<header class="page-head">' +
          '<p class="eyebrow">Поиск по всем материалам</p>' +
          '<h1>Что нужно вспомнить?</h1>' +
          '<p class="lede">Ищет по теории, заданиям, тесту, открытым вопросам и практике. Одно слово часто лучше целой фразы.</p>' +
        '</header>' +
        '<div class="search-box search-box-lg">' +
          icon('search') +
          '<input type="search" id="site-search" class="search-input" placeholder="Например: транзакция, Git, индексы" aria-label="Поиск по всем материалам" autocomplete="off">' +
          '<button type="button" class="icon-btn search-clear" data-action="search-clear" aria-label="Очистить поиск" hidden>' + icon('close') + '</button>' +
        '</div>' +
        '<div class="search-hints" data-search-hints></div>' +
        '<p class="result-count" role="status" data-search-status></p>' +
        '<div class="search-results" data-search-results></div>';
      root.replaceChildren(page);

      var input = page.querySelector('#site-search');
      var clearButton = page.querySelector('[data-action="search-clear"]');
      var hintsEl = page.querySelector('[data-search-hints]');
      var statusEl = page.querySelector('[data-search-status]');
      var resultsEl = page.querySelector('[data-search-results]');

      function renderHints() {
        hintsEl.innerHTML = '<span class="search-hint-label">Быстрые темы:</span>' + QUICK.map(function (word) {
          return '<button type="button" class="chip-btn" data-action="search-quick" data-word="' + esc(word) + '">' + esc(word) + '</button>';
        }).join('');
        hintsEl.hidden = false;
      }

      function syncHash(value) {
        var next = '#/search' + (value ? '/' + encodeURIComponent(value) : '');
        if (window.location.hash === next) return;
        try {
          window.history.replaceState(null, '', next);
        } catch (error) {
          /* ignore */
        }
      }

      function run(value, saveHash) {
        var text = value.trim();
        input.value = text;
        clearButton.hidden = !text;
        if (saveHash) syncHash(text);
        if (!text) {
          hintsEl.hidden = false;
          statusEl.textContent = '';
          resultsEl.innerHTML = '';
          return;
        }
        var result = search(text);
        hintsEl.hidden = result.hits.length !== 0;
        if (!result.hits.length) {
          statusEl.textContent = '';
          resultsEl.innerHTML = ui.emptyState(
            'Ничего не найдено',
            'Попробуй одно слово или другую форму: «индекс», «ветка», «тест».',
            '<button type="button" class="btn btn-tonal btn-sm" data-action="search-clear">Очистить запрос</button>'
          );
          return;
        }
        statusEl.textContent = 'Найдено ' + result.total + (result.total > result.hits.length ? ', показаны первые ' + result.hits.length : '');
        resultsEl.innerHTML = result.hits.map(function (hit) {
          return resultHtml(hit, result.parts);
        }).join('');
      }

      function setQuery(value) {
        run(value, true);
      }

      renderHints();
      if (query) run(query, false);

      input.addEventListener('input', function () {
        clearButton.hidden = !input.value;
        if (timer) window.clearTimeout(timer);
        timer = window.setTimeout(function () {
          run(input.value, true);
        }, 140);
      });

      page.addEventListener('click', function (event) {
        var button = event.target.closest('[data-action]');
        if (!button || !page.contains(button)) return;
        if (button.getAttribute('data-action') === 'search-clear') {
          input.value = '';
          setQuery('');
          input.focus();
        } else if (button.getAttribute('data-action') === 'search-quick') {
          input.value = button.getAttribute('data-word');
          setQuery(input.value);
          input.focus();
        }
      });

      if (!query) {
        window.requestAnimationFrame(function () {
          var active = document.activeElement;
          if (!active || active === document.body || active.id === 'main') input.focus({ preventScroll: true });
        });
      }
    }
  };
})();
