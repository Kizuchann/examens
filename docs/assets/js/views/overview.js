(function () {
  'use strict';

  var App = window.ExamApp = window.ExamApp || {};
  var ui = App.ui;
  var store = App.store;

  App.views = App.views || {};

  var MONTHS = {
    'января': 0, 'февраля': 1, 'марта': 2, 'апреля': 3, 'мая': 4, 'июня': 5,
    'июля': 6, 'августа': 7, 'сентября': 8, 'октября': 9, 'ноября': 10, 'декабря': 11
  };

  function parseExamDate(text, year) {
    var match = /^(\d{1,2})\s+([а-яё]+)(?:,\s*(\d{1,2}):(\d{2}))?$/i.exec((text || '').trim());
    if (!match) return null;
    var month = MONTHS[match[2].toLowerCase()];
    if (month == null) return null;
    return new Date(year, month, Number(match[1]), match[3] ? Number(match[3]) : 0, match[4] ? Number(match[4]) : 0);
  }

  function countdownText(target) {
    if (!target) return '';
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var targetDay = new Date(target.getFullYear(), target.getMonth(), target.getDate());
    var days = Math.round((targetDay - today) / 86400000);
    if (days < 0 || (days === 0 && target.getTime() < now.getTime())) return 'экзамен прошёл';
    if (days === 0) return 'сегодня';
    if (days === 1) return 'завтра';
    return 'через ' + days + ' ' + ui.plural(days, 'день', 'дня', 'дней');
  }

  function countState(map, check) {
    if (!map || typeof map !== 'object') return 0;
    return Object.keys(map).filter(function (key) {
      return check(map[key]);
    }).length;
  }

  function renderSchedule(summary) {
    var dates = summary.dates || {};
    var year = parseInt(String(summary.updated || '').slice(0, 4), 10) || new Date().getFullYear();
    var exams = [
      {
        key: 'pm03',
        code: 'ПМ.03',
        icon: 'clipboard',
        accent: 'primary',
        title: 'Ревьюирование программных продуктов',
        meta: summary.pm03.total + ' практических заданий · квалификационный экзамен',
        cta: 'К заданиям',
        href: '#/pm03'
      },
      {
        key: 'mdk02',
        code: 'МДК 02.02',
        icon: 'code',
        accent: 'tertiary',
        title: 'Инструментальные средства разработки ПО',
        meta: summary.mdk02.total + ' заданий · дифференцированный зачёт',
        cta: 'К заданиям',
        href: '#/mdk02'
      },
      {
        key: 'fos',
        code: 'МДК 03.02',
        icon: 'layers',
        accent: 'secondary',
        title: 'ФОС МДК 03.02',
        meta: 'Тест A · карточки B · практика C · теория',
        cta: 'Открыть ФОС',
        href: '#/fos-a'
      }
    ];
    return exams.map(function (exam) {
      var raw = dates[exam.key] || '';
      var target = parseExamDate(raw, year);
      var day = target ? String(target.getDate()) : '';
      var month = target ? raw.split(',')[0].trim().split(/\s+/).slice(1).join(' ') : '';
      var time = target ? ('0' + target.getHours()).slice(-2) + ':' + ('0' + target.getMinutes()).slice(-2) : '';
      var countdown = countdownText(target);
      return (
        '<article class="exam-card accent-' + exam.accent + '">' +
          '<div class="exam-date">' +
            '<span class="exam-day">' + ui.esc(day) + '</span>' +
            '<span class="exam-month">' + ui.esc(month) + '</span>' +
          '</div>' +
          '<div class="exam-body">' +
            '<p class="exam-code">' + ui.icon(exam.icon) + '<span>' + ui.esc(exam.code + (time ? ' · ' + time : '')) + '</span></p>' +
            '<h3 class="exam-title">' + ui.esc(exam.title) + '</h3>' +
            '<p class="exam-meta">' + ui.esc(exam.meta) + '</p>' +
            '<div class="exam-foot">' +
              (countdown ? '<span class="chip chip-accent">' + ui.icon('clock') + '<span>' + ui.esc(countdown) + '</span></span>' : '') +
              '<a class="btn btn-tonal btn-sm" href="' + exam.href + '"><span>' + ui.esc(exam.cta) + '</span>' + ui.icon('arrowRight') + '</a>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  function buildProgress(summary, state) {
    var quizDone = countState(state.quiz && state.quiz.answers, function (entry) {
      return entry && entry.ok === true;
    });
    var cardsDone = countState(state.cards, function (mark) {
      return mark === 'know';
    });
    var practiceDone = countState(state.practice, function (mark) {
      return mark === true;
    });
    var theoryDone = countState(state.theory, function (mark) {
      return mark === true;
    });
    var pm03Done = countState(state.tasks && state.tasks.pm03, function (mark) {
      return mark === true;
    });
    var mdk02Done = countState(state.tasks && state.tasks.mdk02, function (mark) {
      return mark === true;
    });

    var rows = [
      { label: 'Тест A', icon: 'quiz', href: '#/fos-a', done: quizDone, total: summary.fosA.complete },
      { label: 'Карточки B', icon: 'cards', href: '#/fos-b', done: cardsDone, total: summary.fosB.visible },
      { label: 'Практика C', icon: 'terminal', href: '#/fos-c', done: practiceDone, total: summary.fosC.total },
      { label: 'Теория', icon: 'book', href: '#/theory', done: theoryDone, total: summary.theory.total },
      { label: 'ПМ.03', icon: 'clipboard', href: '#/pm03', done: pm03Done, total: summary.pm03.total },
      { label: 'МДК 02.02', icon: 'code', href: '#/mdk02', done: mdk02Done, total: summary.mdk02.total }
    ];

    var totalDone = 0;
    var totalSteps = 0;
    var rowsHtml = rows.map(function (row) {
      var total = Number(row.total) || 0;
      var done = Math.min(Number(row.done) || 0, total);
      totalDone += done;
      totalSteps += total;
      var percent = total ? (done / total) * 100 : 0;
      return (
        '<a class="breakdown-row" href="' + row.href + '">' +
          '<span class="breakdown-icon">' + ui.icon(row.icon) + '</span>' +
          '<span class="breakdown-main">' +
            '<span class="breakdown-top">' +
              '<span class="breakdown-label">' + ui.esc(row.label) + '</span>' +
              '<span class="breakdown-count">' + done + ' / ' + total + '</span>' +
            '</span>' +
            ui.bar(percent, row.label + ': ' + done + ' из ' + total) +
          '</span>' +
          '<span class="breakdown-chev">' + ui.icon('chevronRight') + '</span>' +
        '</a>'
      );
    }).join('');

    var overall = totalSteps ? (totalDone / totalSteps) * 100 : 0;
    return {
      rowsHtml: rowsHtml,
      totalDone: totalDone,
      totalSteps: totalSteps,
      overall: overall
    };
  }

  App.views.overview = {
    title: 'Обзор',
    nav: 'overview',
    needsSummary: true,
    render: function (root, _data, _param, summary) {
      var state = store.getState();
      var progress = buildProgress(summary, state);
      var practicalTotal = summary.pm03.total + summary.mdk02.total;
      root.innerHTML =
        '<div class="page">' +
          '<header class="page-head">' +
            '<p class="eyebrow">09.02.07 · 22–26 декабря</p>' +
            '<h1>Подготовка к экзаменам</h1>' +
            '<p class="lede">Три экзаменационных дня, ' + practicalTotal + ' практических заданий и материалы ФОС МДК 03.02: тест, карточки, разборы и теория. Прогресс сохраняется в браузере.</p>' +
          '</header>' +
          '<section class="section" aria-labelledby="schedule-title">' +
            '<h2 id="schedule-title">Расписание</h2>' +
            '<div class="exam-grid">' + renderSchedule(summary) + '</div>' +
          '</section>' +
          '<div class="overview-grid">' +
            '<section class="card progress-panel" aria-labelledby="progress-title">' +
              '<h2 id="progress-title">Общий прогресс</h2>' +
              '<div class="progress-panel-body">' +
                ui.ring(progress.overall, 'Общий прогресс: ' + Math.round(progress.overall) + '%') +
                '<div class="progress-copy">' +
                  '<p class="progress-big"><strong>' + progress.totalDone + '</strong> из ' + progress.totalSteps + ' ' + ui.plural(progress.totalSteps, 'шага', 'шагов', 'шагов') + '</p>' +
                  '<p class="progress-note">Шаги — верные ответы теста, карточки «Знаю», разобранные задания и изученные разделы теории.</p>' +
                '</div>' +
              '</div>' +
            '</section>' +
            '<section class="card breakdown-panel" aria-labelledby="breakdown-title">' +
              '<h2 id="breakdown-title">По разделам</h2>' +
              '<div class="breakdown">' + progress.rowsHtml + '</div>' +
            '</section>' +
          '</div>' +
        '</div>';
    }
  };
})();
