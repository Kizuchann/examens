(function () {
  'use strict';

  var App = window.ExamApp = window.ExamApp || {};
  var ui = App.ui;

  App.views = App.views || {};

  App.views.about = {
    title: 'Откуда материалы',
    nav: 'about',
    needsSummary: true,
    render: function (root, _data, _param, summary) {
      var dates = summary.dates || {};
      root.innerHTML =
        '<div class="page">' +
          '<header class="page-head">' +
            '<p class="eyebrow">Справка</p>' +
            '<h1>Откуда материалы</h1>' +
            '<p class="lede">Даты экзаменов и источники заданий, вопросов и теории.</p>' +
          '</header>' +

          '<div class="about-stack">' +
            '<section class="card about-card" aria-labelledby="src-dates">' +
              '<h2 id="src-dates">Даты экзаменов</h2>' +
              '<div class="table-wrap" tabindex="0" role="group" aria-label="Даты экзаменов">' +
                '<table>' +
                  '<thead><tr><th>Дата и время</th><th>Экзамен</th><th>Что готовить</th></tr></thead>' +
                  '<tbody>' +
                    '<tr><td>' + ui.esc(dates.pm03 || '22 декабря, 14:00') + '</td><td>ПМ.03 «Ревьюирование программных продуктов»</td><td>' + summary.pm03.total + ' заданий и теория</td></tr>' +
                    '<tr><td>' + ui.esc(dates.mdk02 || '24 декабря, 09:00') + '</td><td>МДК 02.02 «Инструментальные средства разработки ПО»</td><td>' + summary.mdk02.total + ' заданий и теория</td></tr>' +
                    '<tr><td>' + ui.esc(dates.fos || '26 декабря, 14:00') + '</td><td>МДК 03.02</td><td>Теория, вопросы и практика</td></tr>' +
                  '</tbody>' +
                '</table>' +
              '</div>' +
            '</section>' +

            '<section class="card about-card" aria-labelledby="src-pm03">' +
              '<h2 id="src-pm03">ПМ.03</h2>' +
              '<ul class="plain-list">' +
                '<li><strong>Задания.</strong> ' + summary.pm03.total + ' заданий из файла PM03.docx.</li>' +
                '<li><strong>Теория.</strong> ' + summary.theory.pm03 + ' разделов по темам заданий.</li>' +
              '</ul>' +
            '</section>' +

            '<section class="card about-card" aria-labelledby="src-mdk02">' +
              '<h2 id="src-mdk02">МДК 02.02</h2>' +
              '<ul class="plain-list">' +
                '<li><strong>Задания.</strong> ' + summary.mdk02.total + ' заданий из файла MDK_02_02.docx. Номера 1–10 и 12–29, задания 11 в файле нет.</li>' +
                '<li><strong>Теория.</strong> ' + summary.theory.mdk02 + ' разделов по темам заданий.</li>' +
              '</ul>' +
            '</section>' +

            '<section class="card about-card" aria-labelledby="src-fos">' +
              '<h2 id="src-fos">МДК 03.02</h2>' +
              '<ul class="plain-list">' +
                '<li><strong>Вопросы.</strong> ' + summary.fosA.complete + ' вопрос теста, ' + summary.fosB.visible + ' открытых вопросов, ' + summary.fosC.total + ' практических задания.</li>' +
                '<li><strong>Теория.</strong> ' + summary.theory.fos + ' разделов по темам ФОС.</li>' +
              '</ul>' +
            '</section>' +
          '</div>' +
        '</div>';
    }
  };
})();
