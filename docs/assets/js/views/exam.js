(function () {
  'use strict';

  var App = window.ExamApp = window.ExamApp || {};
  var ui = App.ui;
  var esc = ui.esc;
  var icon = ui.icon;

  App.views = App.views || {};

  var SUBJECTS = [
    { key: 'fos', label: 'МДК 03.02', hint: '3 вопроса теста, 1 открытый вопрос и 1 практическое задание' },
    { key: 'pm03', label: 'ПМ.03', hint: '2 практических задания' },
    { key: 'mdk02', label: 'МДК 02.02', hint: '2 практических задания' }
  ];

  var dataCache = {};
  var sessions = {};

  function subjectInfo(key) {
    for (var i = 0; i < SUBJECTS.length; i += 1) {
      if (SUBJECTS[i].key === key) return SUBJECTS[i];
    }
    return null;
  }

  function truncate(text, max) {
    var value = String(text || '').replace(/\s+/g, ' ').trim();
    if (value.length <= max) return value;
    return value.slice(0, max - 1).trim() + '…';
  }

  function loadSubject(subject) {
    if (dataCache[subject]) return Promise.resolve(dataCache[subject]);
    if (subject === 'fos') {
      return Promise.all([ui.loadData('fos-a'), ui.loadData('fos-b'), ui.loadData('fos-c')]).then(function (result) {
        var map = { tests: {}, opens: {}, practice: {} };
        result[0].questions.forEach(function (question) { map.tests[question.id] = question; });
        result[1].items.forEach(function (item) { map.opens[item.id] = item; });
        result[2].items.forEach(function (item) { map.practice[item.id] = item; });
        dataCache[subject] = map;
        return map;
      });
    }
    var name = subject === 'pm03' ? 'pm03' : 'mdk02';
    return ui.loadData(name).then(function (data) {
      var map = { tasks: {} };
      data.items.forEach(function (item) { map.tasks[item.id] = item; });
      dataCache[subject] = map;
      return map;
    });
  }

  function typeLabel(type) {
    if (type === 'test') return 'Тест';
    if (type === 'open') return 'Открытый вопрос';
    if (type === 'practice') return 'Практика';
    return 'Задание';
  }

  function newSession(ticket) {
    return {
      ticket: ticket,
      answers: ticket.items.map(function () { return { picked: null, text: '', ok: null }; }),
      checked: false
    };
  }

  function getSession(subjectKey, ticket) {
    var key = subjectKey + '/' + ticket.id;
    if (!sessions[key]) sessions[key] = newSession(ticket);
    if (sessions[key].ticket !== ticket) sessions[key] = newSession(ticket);
    return sessions[key];
  }

  function groupsFor(subjectKey, ticket) {
    if (subjectKey !== 'fos') {
      return [{ title: 'Практические задания', indices: ticket.items.map(function (_item, index) { return index; }) }];
    }
    var tests = [];
    var opens = [];
    var practices = [];
    ticket.items.forEach(function (item, index) {
      if (item.type === 'test') tests.push(index);
      else if (item.type === 'open') opens.push(index);
      else practices.push(index);
    });
    var groups = [];
    if (tests.length) groups.push({ title: 'Часть А. Тест', indices: tests });
    if (opens.length) groups.push({ title: 'Часть Б. Открытый вопрос', indices: opens });
    if (practices.length) groups.push({ title: 'Часть В. Практическое задание', indices: practices });
    return groups;
  }

  App.views.exam = {
    title: 'Пробные билеты',
    data: 'tickets',
    render: function (root, ticketsData, param) {
      var parts = String(param || '').split('/').filter(Boolean);
      var subjectKey = parts[0] && subjectInfo(parts[0]) ? parts[0] : null;
      var ticketId = parts[1] ? Number(parts[1]) : null;
      var subject = subjectKey ? subjectInfo(subjectKey) : null;
      var tickets = subjectKey ? ticketsData[subjectKey].tickets : [];

      var page = document.createElement('div');
      page.className = 'page';
      root.replaceChildren(page);

      function renderSubjects() {
        page.innerHTML =
          '<header class="page-head">' +
            '<p class="eyebrow">Пробные билеты</p>' +
            '<h1>Выбери предмет</h1>' +
            '<p class="lede">Билеты собраны из заданий и вопросов этого сайта.</p>' +
          '</header>' +
          '<div class="subject-grid">' +
            SUBJECTS.map(function (item) {
              var count = ticketsData[item.key].tickets.length;
              return (
                '<a class="subject-card subject-card-link accent-' + (item.key === 'fos' ? 'secondary' : (item.key === 'pm03' ? 'primary' : 'tertiary')) + '" href="#/exam/' + item.key + '">' +
                  '<p class="subject-code">' + esc(item.label) + '</p>' +
                  '<h2 class="subject-title">' + count + ' ' + ui.plural(count, 'билет', 'билета', 'билетов') + '</h2>' +
                  '<p class="muted">' + esc(item.hint) + '</p>' +
                '</a>'
              );
            }).join('') +
          '</div>';
      }

      function renderSetup() {
        var randomTicket = tickets[Math.floor(Math.random() * tickets.length)];
        var cardsHtml = tickets.map(function (ticket) {
          return (
            '<a class="ticket-card" href="#/exam/' + subjectKey + '/' + ticket.id + '">' +
              '<span class="ticket-icon" aria-hidden="true">' + icon('ticket') + '</span>' +
              '<span class="ticket-body">' +
                '<span class="ticket-title">Билет ' + ticket.id + '</span>' +
                '<span class="ticket-meta">' + ticket.items.length + ' ' + ui.plural(ticket.items.length, 'задание', 'задания', 'заданий') + '</span>' +
              '</span>' +
              '<span class="ticket-chev" aria-hidden="true">' + icon('chevronRight') + '</span>' +
            '</a>'
          );
        }).join('');

        page.innerHTML =
          '<a class="back-link" href="#/exam">' + icon('arrowLeft') + '<span>Все предметы</span></a>' +
          '<header class="page-head">' +
            '<p class="eyebrow">' + esc(subject.label) + '</p>' +
            '<h1>Пробные билеты</h1>' +
            '<p class="lede">Билеты по предмету «' + esc(subject.label) + '». Все задания идут одним листом, без кнопок «Далее».</p>' +
          '</header>' +
          '<section class="card exam-intro" aria-labelledby="exam-how">' +
            '<h2 id="exam-how">Как проходит билет</h2>' +
            '<ul class="plain-list">' +
              '<li>Листай вниз и отвечай на всё подряд: тест отмечай вариантом, письменные задания пиши в поле или на бумаге.</li>' +
              '<li>Когда ответишь на всё, нажми «Проверить ответы» внизу. До этого правильные ответы не показываются.</li>' +
              '<li>После проверки тест оценивается сам, а письменные ответы ты сравниваешь с ответом под заданием и отмечаешь сам.</li>' +
              '<li>В билете: ' + esc(subject.hint) + '.</li>' +
            '</ul>' +
          '</section>' +
          '<section class="section" aria-labelledby="tickets-title">' +
            '<div class="section-head-row">' +
              '<h2 id="tickets-title">' + tickets.length + ' ' + ui.plural(tickets.length, 'билет', 'билета', 'билетов') + '</h2>' +
              '<a class="btn btn-tonal btn-sm" href="#/exam/' + subjectKey + '/' + randomTicket.id + '">' + icon('play') + '<span>Случайный билет</span></a>' +
            '</div>' +
            '<div class="ticket-grid">' + cardsHtml + '</div>' +
          '</section>';
      }

      function renderReferenceText(item, map) {
        if (item.type === 'open') {
          var open = map.opens[item.id];
          return {
            titleHtml: open ? open.titleHtml : '',
            promptHtml: '',
            referenceHtml: open ? open.answerHtml : '',
            referenceLabel: 'Ответ'
          };
        }
        if (item.type === 'practice') {
          var practice = map.practice[item.id];
          return {
            titleHtml: practice ? practice.titleHtml : '',
            promptHtml: '',
            referenceHtml: practice ? practice.bodyHtml : '',
            referenceLabel: 'Разбор'
          };
        }
        var task = map.tasks[item.id];
        return {
          titleHtml: task ? task.titleHtml : '',
          promptHtml: task ? '<div class="prose exam-statement">' + task.statementHtml + '</div>' : '',
          referenceHtml: task ? task.solutionHtml : '',
          referenceLabel: 'Ответ'
        };
      }

      function renderTestCard(item, index, arrayIndex, answer, map, checked) {
        var question = map.tests[item.id];
        if (!question) return '';
        var optionsHtml = question.options.map(function (option, optionIndex) {
          var cls = 'quiz-option';
          var resultHtml = '';
          if (checked) {
            cls += ' is-answered';
            if (optionIndex === question.correctIndex) {
              cls += ' is-correct';
              resultHtml = '<span class="option-result">' + icon('check') + '<span class="visually-hidden">Верный ответ</span></span>';
            } else if (optionIndex === answer.picked) {
              cls += ' is-wrong';
              resultHtml = '<span class="option-result">' + icon('close') + '<span class="visually-hidden">Выбран неверный ответ</span></span>';
            } else {
              cls += ' is-dimmed';
            }
          } else if (optionIndex === answer.picked) {
            cls += ' is-selected';
          }
          return (
            '<button type="button" class="' + cls + '" data-action="exam-pick" data-item="' + index + '" data-option="' + optionIndex + '"' +
              (checked ? ' disabled' : '') + ' aria-pressed="' + (optionIndex === answer.picked ? 'true' : 'false') + '">' +
              '<span class="option-letter" aria-hidden="true">' + option.letter + '</span>' +
              '<span class="option-text">' + option.html + '</span>' +
              resultHtml +
            '</button>'
          );
        }).join('');

        var feedbackHtml = '';
        if (checked) {
          var ok = answer.picked === question.correctIndex;
          var correctLetter = question.options[question.correctIndex] ? question.options[question.correctIndex].letter : '';
          feedbackHtml =
            '<div class="feedback ' + (ok ? 'is-ok' : 'is-error') + '">' +
              '<div class="feedback-head">' +
                icon(ok ? 'checkCircle' : 'closeCircle') +
                '<strong>' + (ok ? 'Верно' : (answer.picked === null ? 'Нет ответа' : 'Неверно')) + '</strong>' +
                (ok ? '' : '<span class="feedback-correct">Правильный ответ: ' + esc(correctLetter) + '</span>') +
              '</div>' +
              (question.explanationHtml ? '<div class="prose prose-compact">' + question.explanationHtml + '</div>' : '') +
              (question.answerNote ? '<p class="feedback-note">' + esc(question.answerNote) + '</p>' : '') +
            '</div>';
        }

        return (
          '<section class="card exam-task" id="exam-item-' + index + '" aria-label="Вопрос теста ' + arrayIndex + '">' +
            '<div class="quiz-card-head">' +
              '<span class="num-badge">' + arrayIndex + '</span>' +
              '<span class="muted">№ ' + question.id + ' в ФОС</span>' +
            '</div>' +
            '<div class="quiz-question">' + question.textHtml + '</div>' +
            '<div class="quiz-options" role="group" aria-label="Варианты ответа">' + optionsHtml + '</div>' +
            feedbackHtml +
          '</section>'
        );
      }

      function renderWrittenCard(item, index, arrayIndex, answer, map, checked) {
        var ref = renderReferenceText(item, map);
        var referenceBlock = '';
        if (checked) {
          var selfButtons =
            '<div class="self-check">' +
              '<p class="self-check-question">Засчитать твой ответ?</p>' +
              '<div class="self-check-actions">' +
                '<button type="button" class="btn btn-tonal" data-action="exam-self" data-item="' + index + '" data-ok="true" aria-pressed="' + (answer.ok === true ? 'true' : 'false') + '">' + icon('check') + '<span>Ответил верно</span></button>' +
                '<button type="button" class="btn btn-outlined" data-action="exam-self" data-item="' + index + '" data-ok="false" aria-pressed="' + (answer.ok === false ? 'true' : 'false') + '">' + icon('close') + '<span>Не засчитать</span></button>' +
              '</div>' +
            '</div>';
          referenceBlock =
            '<div class="exam-reference">' +
              '<div class="exam-reference-head">' +
                '<span class="chip chip-soft">' + esc(ref.referenceLabel) + '</span>' +
              '</div>' +
              '<div class="prose">' + ref.referenceHtml + '</div>' +
            '</div>' +
            selfButtons;
        }

        return (
          '<section class="card exam-task" id="exam-item-' + index + '" aria-label="' + esc(typeLabel(item.type)) + ' ' + arrayIndex + '">' +
            '<div class="quiz-card-head">' +
              '<span class="num-badge">' + arrayIndex + '</span>' +
              '<span class="muted">' + esc(typeLabel(item.type)) + ' · задание ' + item.id + '</span>' +
            '</div>' +
            '<h2 class="exam-task-title">' + ref.titleHtml + '</h2>' +
            ref.promptHtml +
            '<label class="visually-hidden" for="exam-answer-' + index + '">Твой ответ</label>' +
            '<textarea class="answer-input" id="exam-answer-' + index + '" data-item="' + index + '" rows="5" placeholder="Напиши ответ своими словами…"' + (checked ? ' readonly' : '') + '>' + esc(answer.text) + '</textarea>' +
            referenceBlock +
          '</section>'
        );
      }

      function renderResult(session) {
        var testTotal = 0;
        var testCorrect = 0;
        var writtenTotal = 0;
        var writtenOk = 0;
        session.ticket.items.forEach(function (item, index) {
          var answer = session.answers[index];
          if (item.type === 'test') {
            testTotal += 1;
            var question = dataCache[subjectKey].tests[item.id];
            if (question && answer.picked === question.correctIndex) testCorrect += 1;
          } else {
            writtenTotal += 1;
            if (answer.ok === true) writtenOk += 1;
          }
        });
        var parts = [];
        if (testTotal) {
          parts.push('Тест: верно <strong>' + testCorrect + '</strong> из ' + testTotal);
        }
        if (writtenTotal) {
          parts.push('Письменные: засчитано <strong>' + writtenOk + '</strong> из ' + writtenTotal);
        }
        return (
          '<section class="card quiz-results" id="exam-result" tabindex="-1" aria-label="Результат билета">' +
            '<p class="eyebrow">' + esc(subject.label) + ' · билет № ' + session.ticket.id + ' · результат</p>' +
            '<h2>Проверка ответов</h2>' +
            '<p class="result-score">' + parts.join(' · ') + '</p>' +
            '<p class="muted">' + (writtenTotal ? 'Письменные задания оцениваешь ты сам: сравни свой ответ с ответом под заданием и нажми «Ответил верно» или «Не засчитать».' : 'Тест проверен автоматически. Посмотри разбор ошибок под вопросами.') + '</p>' +
            '<div class="result-actions">' +
              '<button type="button" class="btn btn-filled" data-action="exam-reset">' + icon('repeat') + '<span>Пройти билет ещё раз</span></button>' +
              '<a class="btn btn-tonal" href="#/exam/' + subjectKey + '">' + icon('ticket') + '<span>Другой билет</span></a>' +
              '<a class="btn btn-outlined" href="#/exam">Все предметы</a>' +
            '</div>' +
          '</section>'
        );
      }

      function renderSheet() {
        var map = dataCache[subjectKey];
        var ticket = session.ticket;
        var checked = session.checked;
        var groups = groupsFor(subjectKey, ticket);
        var number = 0;
        var groupsHtml = groups.map(function (group) {
          var cards = group.indices.map(function (index) {
            number += 1;
            var item = ticket.items[index];
            var answer = session.answers[index];
            if (item.type === 'test') return renderTestCard(item, index, number, answer, map, checked);
            return renderWrittenCard(item, index, number, answer, map, checked);
          }).join('');
          return (
            '<section class="exam-part" aria-label="' + esc(group.title) + '">' +
              '<h2 class="exam-part-title">' + esc(group.title) + '</h2>' +
              cards +
            '</section>'
          );
        }).join('');

        page.innerHTML =
          '<a class="back-link" href="#/exam/' + subjectKey + '">' + icon('arrowLeft') + '<span>К выбору билета</span></a>' +
          '<header class="page-head">' +
            '<p class="eyebrow">' + esc(subject.label) + ' · пробный экзамен</p>' +
            '<h1>Билет № ' + ticket.id + '</h1>' +
            '<p class="lede">' + ticket.items.length + ' ' + ui.plural(ticket.items.length, 'задание', 'задания', 'заданий') + ': ' + esc(subject.hint) + '. Всё идёт одним листом сверху вниз, без кнопок «Далее».</p>' +
          '</header>' +
          '<p class="card-note">Сначала ответь на всё: на бумаге или в поле ниже. Потом нажми «Проверить ответы».</p>' +
          (checked ? renderResult(session) : '') +
          groupsHtml +
          '<div class="exam-actions">' +
            (checked
              ? '<button type="button" class="btn btn-filled" data-action="exam-reset">' + icon('repeat') + '<span>Пройти билет ещё раз</span></button>'
              : '<button type="button" class="btn btn-filled" data-action="exam-check">' + icon('check') + '<span>Проверить ответы</span></button>') +
          '</div>';
      }

      function renderTicketView() {
        session = getSession(subjectKey, ticket);
        renderSheet();
      }

      function showLoading() {
        page.innerHTML =
          '<a class="back-link" href="#/exam/' + subjectKey + '">' + icon('arrowLeft') + '<span>К выбору билета</span></a>' +
          '<div class="card state-card">' +
            '<span class="state-icon" aria-hidden="true">' + icon('ticket') + '</span>' +
            '<h2>Загружаем билет…</h2>' +
          '</div>';
      }

      function showLoadError() {
        page.innerHTML =
          '<a class="back-link" href="#/exam/' + subjectKey + '">' + icon('arrowLeft') + '<span>К выбору билета</span></a>' +
          '<div class="card state-card">' +
            '<span class="state-icon" aria-hidden="true">' + icon('alert') + '</span>' +
            '<h2>Не удалось загрузить задания</h2>' +
            '<p>Проверь, что файлы данных лежат рядом с сайтом.</p>' +
          '</div>';
      }

      var session = null;
      var ticket = null;

      page.addEventListener('click', function (event) {
        var button = event.target.closest('[data-action]');
        if (!button || !page.contains(button)) return;
        var action = button.getAttribute('data-action');

        if (action === 'exam-pick') {
          if (!session || session.checked) return;
          var itemIndex = Number(button.getAttribute('data-item'));
          var optionIndex = Number(button.getAttribute('data-option'));
          var item = session.ticket.items[itemIndex];
          if (!item || item.type !== 'test') return;
          var question = dataCache[subjectKey].tests[item.id];
          if (!question || optionIndex < 0 || optionIndex >= question.options.length) return;
          session.answers[itemIndex].picked = optionIndex;
          var card = button.closest('.exam-task');
          if (card) {
            card.querySelectorAll('[data-action="exam-pick"]').forEach(function (node) {
              var active = Number(node.getAttribute('data-option')) === optionIndex;
              node.classList.toggle('is-selected', active);
              node.setAttribute('aria-pressed', active ? 'true' : 'false');
            });
          }
          return;
        }

        if (action === 'exam-check') {
          if (!session || session.checked) return;
          session.checked = true;
          renderSheet();
          var result = page.querySelector('#exam-result');
          if (result) {
            result.scrollIntoView({ behavior: ui.prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
            result.focus && result.focus({ preventScroll: true });
          }
          ui.announce('Ответы проверены.');
          return;
        }

        if (action === 'exam-reset') {
          if (!session) return;
          sessions[subjectKey + '/' + session.ticket.id] = newSession(session.ticket);
          session = sessions[subjectKey + '/' + session.ticket.id];
          renderSheet();
          window.scrollTo(0, 0);
          ui.announce('Билет сброшен.');
          return;
        }

        if (action === 'exam-self') {
          if (!session || !session.checked) return;
          var selfIndex = Number(button.getAttribute('data-item'));
          if (!session.answers[selfIndex]) return;
          session.answers[selfIndex].ok = button.getAttribute('data-ok') === 'true';
          var scrollY = window.scrollY;
          renderSheet();
          window.scrollTo(0, scrollY);
          var targetCard = page.querySelector('#exam-item-' + selfIndex);
          if (targetCard) {
            targetCard.querySelectorAll('[data-action="exam-self"]').forEach(function (node) {
              var active = (node.getAttribute('data-ok') === 'true') === (session.answers[selfIndex].ok === true);
              node.setAttribute('aria-pressed', active ? 'true' : 'false');
            });
          }
          ui.announce(session.answers[selfIndex].ok ? 'Ответ засчитан.' : 'Ответ не засчитан.');
        }
      });

      page.addEventListener('input', function (event) {
        var target = event.target;
        if (!target || !target.getAttribute) return;
        if (target.tagName.toLowerCase() === 'textarea' && target.getAttribute('data-item') !== null && session) {
          var index = Number(target.getAttribute('data-item'));
          if (session.answers[index]) session.answers[index].text = target.value;
        }
      });

      if (!subjectKey) {
        renderSubjects();
        return;
      }
      if (ticketId !== null) {
        ticket = tickets.filter(function (entry) { return entry.id === ticketId; })[0];
        if (!ticket) {
          renderSetup();
          return;
        }
        showLoading();
        loadSubject(subjectKey).then(function () {
          if (!page.isConnected) return;
          renderTicketView();
        }).catch(function () {
          if (page.isConnected) showLoadError();
        });
      } else {
        renderSetup();
      }
    }
  };
})();
