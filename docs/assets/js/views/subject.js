(function () {
  'use strict';

  var App = window.ExamApp = window.ExamApp || {};
  var ui = App.ui;
  var store = App.store;
  var progress = App.progress;
  var esc = ui.esc;
  var icon = ui.icon;

  App.views = App.views || {};

  var SUBJECTS = {
    pm03: {
      code: 'ПМ.03',
      accent: 'pm03',
      icon: 'clipboard',
      title: 'Ревьюирование программных продуктов',
      kind: 'Квалификационный экзамен',
      intro: 'Теория по темам и 30 практических заданий с короткими ответами.',
      tips: [
        'Сначала прочитай теорию: в ней определения и правила, которые спрашивают в заданиях.',
        'В каждом задании напиши свой ответ, потом открой готовый и сравни.',
        'Ответ должен быть коротким: 4–8 пунктов, чтобы его можно было записать в бланк.'
      ]
    },
    mdk02: {
      code: 'МДК 02.02',
      accent: 'mdk02',
      icon: 'code',
      title: 'Инструментальные средства разработки ПО',
      kind: 'Дифференцированный зачёт',
      intro: 'Теория по темам и 28 практических заданий с короткими ответами.',
      tips: [
        'Пройди теорию по порядку разделов: так проще запомнить термины.',
        'Разбери задания: сначала ответь сам, затем сверься с готовым ответом.',
        'Обрати внимание на команды Git, Docker, SQL и структуру ответа.'
      ]
    },
    fos: {
      code: 'МДК 03.02',
      accent: 'fos',
      icon: 'layers',
      title: 'ФОС МДК 03.02',
      kind: 'Контрольная работа',
      intro: 'Теория, тест, открытые вопросы и практика с разборами.',
      tips: [
        'Начни с теории: 7 коротких разделов.',
        'Пройди тест: правильный ответ виден сразу после выбора варианта.',
        'Открытые вопросы отвечай своими словами, потом сверяй с готовым ответом и отмечай «Знаю» или «Повторить».',
        'В конце разбери практические задания.'
      ]
    }
  };

  function stepRow(step, index) {
    var done = step.total > 0 && step.done >= step.total;
    var percent = step.total ? (step.done / step.total) * 100 : 0;
    return (
      '<a class="step-row card' + (done ? ' is-done' : '') + '" href="' + step.href + '">' +
        '<span class="step-num" aria-hidden="true">' + (done ? icon('check') : (index + 1)) + '</span>' +
        '<span class="step-body">' +
          '<span class="step-head">' +
            '<span class="step-title">' + esc(step.label) + '</span>' +
            '<span class="step-count">' + step.done + ' / ' + step.total + '</span>' +
          '</span>' +
          '<span class="step-desc">' + esc(step.desc) + '</span>' +
          ui.bar(percent, step.label + ': ' + step.done + ' из ' + step.total) +
        '</span>' +
        '<span class="step-chev" aria-hidden="true">' + icon('chevronRight') + '</span>' +
      '</a>'
    );
  }

  App.views.subject = {
    title: 'Экзамен',
    needsSummary: true,
    render: function (root, _data, param, summary) {
      var key = String(param || '').split('/')[0];
      var info = SUBJECTS[key];
      if (!info) {
        root.innerHTML =
          '<div class="page">' +
            '<header class="page-head">' +
              '<p class="eyebrow">Ошибка</p>' +
              '<h1>Экзамен не найден</h1>' +
            '</header>' +
            '<a class="btn btn-filled" href="#/overview">' + icon('arrowLeft') + '<span>На главную</span></a>' +
          '</div>';
        return;
      }

      var state = store.getState();
      var prog = progress.subject(key, summary, state);
      var rawDate = summary.dates ? summary.dates[key] : ''; // examDate(
      var year = parseInt(String(summary.updated || '').slice(0, 4), 10) || new Date().getFullYear();
      var dateInfo = ui.examCountdown(rawDate, year);

      var dateLine = '';
      if (dateInfo) {
        dateLine = 'Экзамен ' + dateInfo.dateText + (dateInfo.text ? ' · ' + dateInfo.text : '');
      }

      root.innerHTML =
        '<div class="page">' +
          '<a class="back-link" href="#/overview">' + icon('arrowLeft') + '<span>Главная</span></a>' +
          '<header class="subject-hero card accent-' + info.accent + '">' +
            '<div class="subject-hero-body">' +
              '<p class="eyebrow">' + esc(info.code) + ' · ' + esc(info.kind) + '</p>' +
              '<h1>' + esc(info.title) + '</h1>' +
              '<p class="lede">' + esc(info.intro) + '</p>' +
              (dateLine ? '<p class="subject-date-line">' + icon('calendar') + '<span>' + esc(dateLine) + '</span></p>' : '') +
            '</div>' +
            '<div class="subject-hero-ring">' +
              ui.ring(prog.percent, 'Готовность: ' + Math.round(prog.percent) + '%') +
              '<p class="subject-hero-done"><strong>' + prog.done + '</strong> из ' + prog.total + '</p>' +
            '</div>' +
          '</header>' +

          '<section class="section" aria-labelledby="steps-title">' +
            '<div class="section-head-row">' +
              '<h2 id="steps-title">Материалы по порядку</h2>' +
              '<p class="section-note">' + prog.steps.length + ' ' + ui.plural(prog.steps.length, 'раздел', 'раздела', 'разделов') + '</p>' +
            '</div>' +
            '<div class="step-list">' + prog.steps.map(stepRow).join('') + '</div>' +
          '</section>' +

          '<section class="card how-card" aria-labelledby="tips-title">' +
            '<span class="how-icon" aria-hidden="true">' + icon('info') + '</span>' +
            '<div class="how-copy">' +
              '<h2 id="tips-title">Как готовиться к этому экзамену</h2>' +
              '<ul class="plain-list">' + info.tips.map(function (tip) { return '<li>' + esc(tip) + '</li>'; }).join('') + '</ul>' +
            '</div>' +
          '</section>' +
        '</div>';
    }
  };
})();
