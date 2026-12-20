(function () {
  'use strict';

  var App = window.ExamApp = window.ExamApp || {};
  var ui = App.ui;
  var store = App.store;
  var progress = App.progress;
  var esc = ui.esc;
  var icon = ui.icon;

  App.views = App.views || {};

  var EXAMS = [
    {
      key: 'pm03',
      code: 'ПМ.03',
      accent: 'pm03',
      icon: 'clipboard',
      title: 'Ревьюирование программных продуктов',
      meta: 'Квалификационный экзамен · теория и практические задания',
      cta: 'Открыть экзамен'
    },
    {
      key: 'mdk02',
      code: 'МДК 02.02',
      accent: 'mdk02',
      icon: 'code',
      title: 'Инструментальные средства разработки ПО',
      meta: 'Дифференцированный зачёт · теория и практические задания',
      cta: 'Открыть экзамен'
    },
    {
      key: 'fos',
      code: 'МДК 03.02',
      accent: 'fos',
      icon: 'layers',
      title: 'ФОС МДК 03.02',
      meta: 'Теория · тест · открытые вопросы · практика',
      cta: 'Открыть экзамен'
    }
  ];

  function countdownBadge(examKey, summary) {
    var raw = summary.dates ? summary.dates[examKey] : '';
    var year = parseInt(String(summary.updated || '').slice(0, 4), 10) || new Date().getFullYear();
    var info = ui.examCountdown(raw, year);
    if (!info) return '';
    return (
      '<span class="chip chip-date">' + icon('calendar') +
        '<span>' + esc(info.dateText) + '</span>' +
      '</span>'
    );
  }

  function stepMini(step) {
    var done = step.done >= step.total && step.total > 0;
    return (
      '<span class="exam-step' + (done ? ' is-done' : '') + '">' +
        '<span class="exam-step-icon" aria-hidden="true">' + icon(done ? 'checkCircle' : step.icon) + '</span>' +
        '<span class="exam-step-label">' + esc(step.label) + '</span>' +
        '<span class="exam-step-count">' + step.done + ' / ' + step.total + '</span>' +
      '</span>'
    );
  }

  function nextRoute(summary, state) {
    for (var i = 0; i < EXAMS.length; i += 1) {
      var info = progress.subject(EXAMS[i].key, summary, state);
      if (info.done < info.total) {
        for (var j = 0; j < info.steps.length; j += 1) {
          if (info.steps[j].done < info.steps[j].total) return info.steps[j].href;
        }
        return '#/subject/' + EXAMS[i].key;
      }
    }
    return '#/subject/pm03';
  }

  App.views.overview = {
    title: 'Главная',
    nav: 'overview',
    needsSummary: true,
    render: function (root, _data, _param, summary) {
      var state = store.getState();

      var totals = { done: 0, total: 0 };
      var cards = EXAMS.map(function (exam) {
        var info = progress.subject(exam.key, summary, state);
        totals.done += info.done;
        totals.total += info.total;
        return (
          '<a class="exam-card accent-' + exam.accent + '" href="#/subject/' + exam.key + '">' +
            '<div class="exam-card-top">' +
              '<span class="exam-code">' + icon(exam.icon) + '<span>' + esc(exam.code) + '</span></span>' +
              countdownBadge(exam.key, summary) +
            '</div>' +
            '<div class="exam-card-body">' +
              '<h2 class="exam-title">' + esc(exam.title) + '</h2>' +
              '<p class="exam-meta">' + esc(exam.meta) + '</p>' +
            '</div>' +
            '<div class="exam-steps">' + info.steps.map(stepMini).join('') + '</div>' +
            '<div class="exam-card-foot">' +
              '<div class="exam-progress">' +
                '<div class="exam-progress-copy">' +
                  '<span>Готовность</span>' +
                  '<strong>' + Math.round(info.percent) + '%</strong>' +
                '</div>' +
                ui.bar(info.percent, exam.code + ': ' + info.done + ' из ' + info.total) +
              '</div>' +
              '<span class="exam-arrow" aria-hidden="true">' + icon('arrowRight') + '</span>' +
            '</div>' +
          '</a>'
        );
      }).join('');

      var overall = totals.total ? (totals.done / totals.total) * 100 : 0;
      var allDone = totals.total > 0 && totals.done >= totals.total;

      root.innerHTML =
        '<div class="page overview-page">' +
          '<header class="hero">' +
            '<div class="hero-copy">' +
              '<p class="eyebrow">09.02.07 · 22–26 декабря</p>' +
              '<h1>Готовимся к экзаменам</h1>' +
              '<p class="lede">Три экзамена и все материалы в одном месте: короткая теория, задания, тест, открытые вопросы и практика. Прогресс сохраняется в браузере.</p>' +
              '<div class="hero-actions">' +
                '<a class="btn btn-filled btn-lg" href="' + nextRoute(summary, state) + '">' +
                  icon(allDone ? 'repeat' : 'play') +
                  '<span>' + (allDone ? 'Повторить материал' : 'Продолжить подготовку') + '</span>' +
                  icon('arrowRight') +
                '</a>' +
              '</div>' +
            '</div>' +
            '<div class="hero-progress card">' +
              ui.ring(overall, 'Общий прогресс: ' + Math.round(overall) + '%') +
              '<div class="hero-progress-copy">' +
                '<p class="hero-progress-title">Общий прогресс</p>' +
                '<p class="hero-progress-count"><strong>' + totals.done + '</strong> из ' + totals.total + '</p>' +
                '<p class="hero-progress-note">Верные ответы теста, задания, карточки «Знаю» и изученная теория.</p>' +
              '</div>' +
            '</div>' +
          '</header>' +

          '<section class="section" aria-labelledby="exams-title">' +
            '<div class="section-head-row">' +
              '<h2 id="exams-title">Экзамены по порядку</h2>' +
              '<p class="section-note">Сначала тот, что ближе по дате</p>' +
            '</div>' +
            '<div class="exam-cards">' + cards + '</div>' +
          '</section>' +

          '<section class="card how-card" aria-labelledby="how-title">' +
            '<span class="how-icon" aria-hidden="true">' + icon('target') + '</span>' +
            '<div class="how-copy">' +
              '<h2 id="how-title">Как готовиться</h2>' +
              '<ol class="guide-steps">' +
                '<li>Прочитай <strong>теорию</strong> экзамена и отмечай изученные разделы.</li>' +
                '<li>Разбери <strong>задания и вопросы</strong>: пиши короткий ответ, затем открывай готовый и сравнивай.</li>' +
                '<li>Ошибочные вопросы прогоняй ещё раз, пока не останется ошибок.</li>' +
              '</ol>' +
            '</div>' +
          '</section>' +
        '</div>';
    }
  };
})();
