(function () {
  'use strict';

  var App = window.ExamApp = window.ExamApp || {};
  var ui = App.ui;
  var store = App.store;
  var esc = ui.esc;
  var icon = ui.icon;

  App.views = App.views || {};

  function progressSection() {
    return (
      '<section class="card about-card" aria-labelledby="src-progress">' +
        '<h2 id="src-progress">Прогресс на разных устройствах</h2>' +
        '<p class="about-note">Прогресс хранится в браузере этого устройства. Чтобы перенести его на телефон или другой компьютер, скачай файл здесь и загрузи его там.</p>' +
        '<div class="about-actions">' +
          '<button type="button" class="btn btn-tonal" data-action="progress-export">' + icon('external') + '<span>Скачать прогресс</span></button>' +
          '<button type="button" class="btn btn-outlined" data-action="progress-import">' + icon('arrowRight') + '<span>Загрузить прогресс</span></button>' +
          '<button type="button" class="btn btn-text btn-quiet-danger" data-action="reset-open">Сбросить прогресс</button>' +
          '<input type="file" accept="application/json,.json" data-progress-file hidden>' +
        '</div>' +
        '<p class="about-note">На телефоне добавь сайт на главный экран: меню браузера → «Установить приложение» или «На экран Домой». Сайт откроется как приложение. После первого открытия он работает без интернета.</p>' +
      '</section>'
    );
  }

  function downloadProgress() {
    var text = store.exportProgress();
    var stamp = new Date().toISOString().slice(0, 10);
    var blob = new Blob([text], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'examens-progress-' + stamp + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    ui.toast('Файл прогресса скачан');
    ui.announce('Файл прогресса скачан. Загрузи его на другом устройстве.');
  }

  function readFile(fileInput, done) {
    var file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      done(String(reader.result || ''));
    };
    reader.onerror = function () {
      ui.toast('Не удалось прочитать файл');
    };
    reader.readAsText(file);
  }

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
            '<p class="lede">Даты экзаменов, источники заданий и перенос прогресса.</p>' +
          '</header>' +

          '<div class="about-stack">' +
            '<section class="card about-card" aria-labelledby="src-dates">' +
              '<h2 id="src-dates">Даты экзаменов</h2>' +
              '<div class="table-wrap" tabindex="0" role="group" aria-label="Даты экзаменов">' +
                '<table>' +
                  '<thead><tr><th>Дата и время</th><th>Экзамен</th><th>Что готовить</th></tr></thead>' +
                  '<tbody>' +
                    '<tr><td>' + esc(ui.formatExamDate(dates.pm03) || '22 декабря, 14:00') + '</td><td>ПМ.03 «Ревьюирование программных продуктов»</td><td>' + summary.pm03.total + ' заданий и теория</td></tr>' +
                    '<tr><td>' + esc(ui.formatExamDate(dates.mdk02) || '24 декабря, 09:00') + '</td><td>МДК 02.02 «Инструментальные средства разработки ПО»</td><td>' + summary.mdk02.total + ' заданий и теория</td></tr>' +
                    '<tr><td>' + esc(ui.formatExamDate(dates.fos) || '26 декабря, 14:00') + '</td><td>МДК 03.02</td><td>Теория, вопросы и практика</td></tr>' +
                  '</tbody>' +
                '</table>' +
              '</div>' +
            '</section>' +

            progressSection() +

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

      var page = root.querySelector('.page');
      var fileInput = page.querySelector('[data-progress-file]');

      page.addEventListener('click', function (event) {
        var button = event.target.closest('[data-action]');
        if (!button || !page.contains(button)) return;
        var action = button.getAttribute('data-action');
        if (action === 'progress-export') {
          downloadProgress();
        } else if (action === 'progress-import') {
          if (fileInput) fileInput.click();
        }
      });

      if (fileInput) {
        fileInput.addEventListener('change', function () {
          readFile(fileInput, function (text) {
            var result = store.importProgress(text);
            if (!result.ok) {
              ui.toast(result.error);
              return;
            }
            ui.toast('Прогресс загружен');
            window.setTimeout(function () { window.location.reload(); }, 700);
          });
        });
      }
    }
  };
})();
