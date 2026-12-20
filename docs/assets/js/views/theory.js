(function () {
  'use strict';

  var App = window.ExamApp = window.ExamApp || {};
  var ui = App.ui;
  var store = App.store;
  var esc = ui.esc;
  var icon = ui.icon;

  App.views = App.views || {};

  var SUBJECTS = [
    {
      key: 'pm03',
      code: 'ПМ.03',
      title: 'Ревьюирование программных продуктов',
      hint: 'Ревью, Git, статический анализ, метрики, отладка, обратное проектирование, защита программ и анализ вредоносного кода.',
      accent: 'primary'
    },
    {
      key: 'mdk02',
      code: 'МДК 02.02',
      title: 'Инструментальные средства разработки ПО',
      hint: 'Архитектура модулей, Git и LFS, Docker, REST и ошибки, Spring Boot, SQL, RabbitMQ, Saga, тесты, CI/CD.',
      accent: 'tertiary'
    },
    {
      key: 'fos',
      code: 'МДК 03.02',
      title: 'Теория по ФОС',
      hint: 'Метрики и измерения, корректность и тестирование, анализ кода, отладка, защита программ, анализ вредоносного кода.',
      accent: 'secondary'
    }
  ];

  function subjectInfo(key) {
    for (var i = 0; i < SUBJECTS.length; i += 1) {
      if (SUBJECTS[i].key === key) return SUBJECTS[i];
    }
    return null;
  }

  function renderChooser(page, data, summary) {
    var cards = SUBJECTS.map(function (item) {
      var sections = data[item.key] ? data[item.key].sections.length : 0;
      var date = summary && summary.dates ? summary.dates[item.key] : '';
      return (
        '<a class="subject-card subject-card-link accent-' + item.accent + '" href="#/theory/' + item.key + '">' +
          '<p class="subject-code">' + esc(item.code) + '</p>' +
          '<h2 class="subject-title">' + esc(item.title) + '</h2>' +
          (date ? '<p class="subject-date">Экзамен: ' + esc(date) + '</p>' : '') +
          '<p class="muted">' + esc(item.hint) + '</p>' +
          '<p class="subject-link-count">' + sections + ' ' + ui.plural(sections, 'раздел', 'раздела', 'разделов') + '</p>' +
        '</a>'
      );
    }).join('');

    page.innerHTML =
      '<header class="page-head">' +
        '<p class="eyebrow">Теория</p>' +
        '<h1>Теория по предметам</h1>' +
        '<p class="lede">У каждого экзамена своя теория. Выбери предмет.</p>' +
      '</header>' +
      '<div class="subject-grid">' + cards + '</div>';
  }

  function renderSubject(page, data, subjectKey, subject, param, summary) {
    var items = data.sections;
    var state = store.getState();
    var readCount = items.filter(function (section) { return state.theory[section.id] === true; }).length;
    var targetNum = param ? Number(param) : null;
    if (!targetNum || !items.some(function (section) { return section.num === targetNum; })) targetNum = null;
    var date = summary && summary.dates ? summary.dates[subjectKey] : '';
    var subjectIndex = -1;
    for (var si = 0; si < SUBJECTS.length; si += 1) {
      if (SUBJECTS[si].key === subjectKey) subjectIndex = si;
    }
    var nextSubject = subjectIndex >= 0 && subjectIndex < SUBJECTS.length - 1 ? SUBJECTS[subjectIndex + 1] : null;

    function displayTitle(section) {
      return section.titlePlain.replace(/^\d+\.\s*/, '');
    }

    var tocHtml = items.map(function (section) {
      var active = section.num === targetNum;
      return (
        '<a class="toc-link' + (active ? ' is-active' : '') + '" href="#/theory/' + subjectKey + '/' + section.num + '" data-toc-num="' + section.num + '"' +
          (active ? ' aria-current="location"' : '') + '>' +
          '<span class="toc-num">' + section.num + '</span>' +
          '<span class="toc-text">' + esc(displayTitle(section)) + '</span>' +
        '</a>'
      );
    }).join('');

    function readButton(read) {
      return (
        '<button type="button" class="btn btn-tonal btn-sm read-btn' + (read ? ' is-read' : '') + '" data-action="t-read" aria-pressed="' + (read ? 'true' : 'false') + '">' +
          icon('check') + '<span class="read-label">' + (read ? 'Изучено' : 'Отметить изученным') + '</span>' +
        '</button>'
      );
    }

    var sectionsHtml = items.map(function (section, index) {
      var read = state.theory[section.id] === true;
      var target = section.num === targetNum;
      var nextSection = items[index + 1] || null;
    var isLast = index === items.length - 1;
      return (
        '<section class="card theory-section' + (target ? ' is-target' : '') + '" id="theory-' + section.num + '" data-num="' + section.num + '" tabindex="-1">' +
          '<div class="section-head">' +
            '<div class="section-head-copy">' +
              '<span class="num-badge" aria-hidden="true">' + section.num + '</span>' +
              '<h2>' + esc(displayTitle(section)) + '</h2>' +
            '</div>' +
            readButton(read) +
          '</div>' +
          '<div class="prose">' + section.bodyHtml + '</div>' +
          '<div class="section-foot">' +
            readButton(read) +
            (nextSection
              ? '<a class="section-next" href="#/theory/' + subjectKey + '/' + nextSection.num + '" data-section-next="' + nextSection.num + '">' +
                  '<span>Следующий раздел</span>' + icon('arrowRight') +
                '</a>'
              : (nextSubject
                  ? '<a class="section-next" href="#/theory/' + nextSubject.key + '" data-next-subject="' + nextSubject.key + '">' +
                      '<span>Следующий предмет: ' + esc(nextSubject.code) + '</span>' + icon('arrowRight') +
                    '</a>'
                  : '<a class="section-next" href="#/theory">' +
                      '<span>К выбору предметов</span>' + icon('arrowRight') +
                    '</a>')) +
          '</div>' +
        '</section>'
      );
    }).join('');

    page.innerHTML =
      '<a class="back-link" href="#/theory">' + icon('arrowLeft') + '<span>Все предметы</span></a>' +
      '<header class="page-head">' +
        '<p class="eyebrow">' + esc(subject.code) + (date ? ' · экзамен ' + esc(date) : '') + '</p>' +
        '<h1>' + esc(subject.title) + '</h1>' +
        '<p class="lede">' + items.length + ' ' + ui.plural(items.length, 'раздел', 'раздела', 'разделов') + ' теории. Коротко и по делу: определения, формулы, примеры.</p>' +
      '</header>' +
      '<section class="card progress-strip" aria-label="Прогресс по теории">' +
        '<div class="progress-strip-copy"><span class="progress-strip-label">Изучено</span><strong class="progress-strip-value" data-t-summary>' + readCount + ' из ' + items.length + '</strong></div>' +
        '<div data-t-bar>' + ui.bar(items.length ? (readCount / items.length) * 100 : 0, 'Изучено разделов: ' + readCount + ' из ' + items.length) + '</div>' +
      '</section>' +
      '<details class="toc-mobile card">' +
        '<summary class="toc-mobile-summary">' +
          icon('list') +
          '<span class="toc-mobile-title">Содержание</span>' +
          '<span class="toc-mobile-meta">' + readCount + ' из ' + items.length + '</span>' +
          icon('chevronRight', 'chev') +
        '</summary>' +
        '<div class="toc-mobile-list">' + tocHtml + '</div>' +
      '</details>' +
      '<div class="theory-layout">' +
        '<nav class="toc" aria-label="Содержание курса">' + tocHtml + '</nav>' +
        '<div class="theory-sections">' + sectionsHtml + '</div>' +
      '</div>';

    var summaryEl = page.querySelector('[data-t-summary]');
    var barHost = page.querySelector('[data-t-bar]');
    var mobileMeta = page.querySelector('.toc-mobile-meta');

    function updateProgress() {
      var current = store.getState();
      var read = items.filter(function (section) { return current.theory[section.id] === true; }).length;
      summaryEl.textContent = read + ' из ' + items.length;
      if (mobileMeta) mobileMeta.textContent = read + ' из ' + items.length;
      barHost.innerHTML = ui.bar(items.length ? (read / items.length) * 100 : 0, 'Изучено разделов: ' + read + ' из ' + items.length);
    }

    page.addEventListener('click', function (event) {
      var button = event.target.closest('[data-action="t-read"]');
      if (!button || !page.contains(button)) return;
      var section = button.closest('.theory-section');
      if (!section) return;
      var num = Number(section.getAttribute('data-num'));
      var item = items.filter(function (entry) { return entry.num === num; })[0];
      if (!item) return;
      var next = store.getState().theory[item.id] !== true;
      store.setTheoryRead(item.id, next);
      section.querySelectorAll('[data-action="t-read"]').forEach(function (readBtn) {
        readBtn.setAttribute('aria-pressed', next ? 'true' : 'false');
        readBtn.classList.toggle('is-read', next);
        var label = readBtn.querySelector('.read-label');
        if (label) label.textContent = next ? 'Изучено' : 'Отметить изученным';
      });
      updateProgress();
      ui.announce('Раздел ' + num + ': ' + (next ? 'отмечен как изученный' : 'отметка снята'));
    });

    page.addEventListener('click', function (event) {
      var tocLink = event.target.closest('.toc-link');
      if (tocLink && page.contains(tocLink)) {
        event.preventDefault();
        var num = Number(tocLink.getAttribute('data-toc-num'));
        var target = page.querySelector('#theory-' + num);
        if (target) {
          target.scrollIntoView({ behavior: ui.prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
          target.focus({ preventScroll: true });
          try { history.replaceState(null, '', '#/theory/' + subjectKey + '/' + num); } catch (error) {}
        }
        return;
      }
      var nextLink = event.target.closest('.section-next');
      if (nextLink && page.contains(nextLink)) {
        var href = nextLink.getAttribute('href') || '';
        var match = href.match(/^#\/theory\/([^/]+)\/(\d+)$/);
        if (match && match[1] === subjectKey) {
          event.preventDefault();
          var nextNum = Number(match[2]);
          var nextTarget = page.querySelector('#theory-' + nextNum);
          if (nextTarget) {
            nextTarget.scrollIntoView({ behavior: ui.prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
            nextTarget.focus({ preventScroll: true });
            try { history.replaceState(null, '', href); } catch (error) {}
          }
          return;
        }
      }
    });

    if (targetNum) {
      var targetEl = page.querySelector('#theory-' + targetNum);
      if (targetEl) {
        window.requestAnimationFrame(function () {
          targetEl.scrollIntoView({ behavior: ui.prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
          targetEl.focus({ preventScroll: true });
        });
      }
    }

    /* Подсветка пункта содержания при прокрутке */
    var tocLinks = Array.prototype.slice.call(page.querySelectorAll('[data-toc-num]'));
    var sectionEls = Array.prototype.slice.call(page.querySelectorAll('.theory-section'));
    var spyTick = null;

    function syncTocActive(num) {
      tocLinks.forEach(function (link) {
        var isActive = Number(link.getAttribute('data-toc-num')) === num;
        link.classList.toggle('is-active', isActive);
        if (isActive) {
          link.setAttribute('aria-current', 'location');
          if (window.matchMedia && window.matchMedia('(min-width: 901px)').matches) {
            var nav = link.parentNode;
            if (nav && nav.scrollHeight > nav.clientHeight) {
              var linkTop = link.offsetTop - nav.offsetTop;
              if (linkTop < nav.scrollTop || linkTop + link.offsetHeight > nav.scrollTop + nav.clientHeight) {
                nav.scrollTop = linkTop - nav.clientHeight / 3;
              }
            }
          }
        } else {
          link.removeAttribute('aria-current');
        }
      });
    }

    function onSpyScroll() {
      if (spyTick) return;
      spyTick = window.requestAnimationFrame(function () {
        spyTick = null;
        if (!sectionEls.length) return;
        var line = 130;
        var current = Number(sectionEls[0].getAttribute('data-num'));
        sectionEls.forEach(function (section) {
          if (section.getBoundingClientRect().top - line <= 0) {
            current = Number(section.getAttribute('data-num'));
          }
        });
        var doc = document.documentElement;
        if (window.innerHeight + window.scrollY >= doc.scrollHeight - 8) {
          current = Number(sectionEls[sectionEls.length - 1].getAttribute('data-num'));
        }
        syncTocActive(current);
      });
    }

    window.addEventListener('scroll', onSpyScroll, { passive: true });
    window.addEventListener('resize', onSpyScroll);
    onSpyScroll();

    return function () {
      window.removeEventListener('scroll', onSpyScroll);
      window.removeEventListener('resize', onSpyScroll);
      if (spyTick) window.cancelAnimationFrame(spyTick);
      spyTick = null;
    };
  }

  App.views.theory = {
    title: 'Теория',
    data: 'theory',
    render: function (root, data, param, summary) {
      var parts = String(param || '').split('/').filter(Boolean);
      var subjectKey = parts[0] && subjectInfo(parts[0]) && data[parts[0]] ? parts[0] : null;
      var subject = subjectKey ? subjectInfo(subjectKey) : null;
      var page = document.createElement('div');
      page.className = 'page';
      root.replaceChildren(page);

      if (!subjectKey) {
        renderChooser(page, data, summary);
        return;
      }
      return renderSubject(page, data[subjectKey], subjectKey, subject, parts[1] || '', summary);
    }
  };
})();
