(function () {
  'use strict';

  var App = window.ExamApp = window.ExamApp || {};
  var ui = App.ui;
  var store = App.store;
  var esc = ui.esc;
  var icon = ui.icon;

  App.views = App.views || {};

  var aState = { tab: 'quiz', mode: 'all' };

  function shuffle(list) {
    var array = list.slice();
    for (var i = array.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = array[i];
      array[i] = array[j];
      array[j] = tmp;
    }
    return array;
  }

  function modeLabel(mode) {
    if (mode === 'random') return '10 случайных';
    if (mode === 'mistakes') return 'Только ошибки';
    return 'Все вопросы';
  }

  function pageHead(eyebrow, title, lede) {
    return (
      '<header class="page-head">' +
        '<p class="eyebrow">' + esc(eyebrow) + '</p>' +
        '<h1>' + esc(title) + '</h1>' +
        '<p class="lede">' + esc(lede) + '</p>' +
      '</header>'
    );
  }

  /* ---------- Часть A: тест и список вопросов ---------- */

  function renderFosA(root, data) {
    var page = document.createElement('div');
    page.className = 'page';
    page.innerHTML =
      pageHead(
        'МДК 03.02',
        'Тест',
        '21 вопрос с выбором ответа. Все вопросы идут одним листом: выбери варианты и нажми «Проверить ответы» внизу.'
      ) +
      '<div class="tabs" role="tablist" aria-label="Тест A">' +
        '<button type="button" class="tab" role="tab" id="a-tab-quiz" data-action="a-tab" data-tab="quiz" aria-controls="a-panel" aria-selected="true" tabindex="0">' +
          icon('quiz') + '<span>Тренажёр</span><span class="tab-count">' + data.quizIds.length + '</span>' +
        '</button>' +
        '<button type="button" class="tab" role="tab" id="a-tab-all" data-action="a-tab" data-tab="all" aria-controls="a-panel" aria-selected="false" tabindex="-1">' +
          icon('layers') + '<span>Все вопросы</span><span class="tab-count">' + data.questions.length + '</span>' +
        '</button>' +
      '</div>' +
      '<div id="a-panel" class="tab-panel" role="tabpanel" aria-labelledby="a-tab-quiz"></div>';
    root.replaceChildren(page);
    var panel = page.querySelector('#a-panel');

    var byId = {};
    data.questions.forEach(function (question) {
      byId[question.id] = question;
    });

    function mistakesIds() {
      var answers = store.getState().quiz.answers;
      return data.quizIds.filter(function (id) {
        var entry = answers[String(id)];
        return entry && entry.ok === false;
      });
    }

    function validSession(session) {
      if (!session || session.checked) return !!session;
      return session.ids.every(function (id) {
        return byId[id] && typeof byId[id].correctIndex === 'number';
      });
    }

    function selectTab(tab, moveFocus) {
      aState.tab = tab;
      var tabs = page.querySelectorAll('.tab');
      Array.prototype.forEach.call(tabs, function (button) {
        var selected = button.getAttribute('data-tab') === tab;
        button.setAttribute('aria-selected', selected ? 'true' : 'false');
        button.setAttribute('tabindex', selected ? '0' : '-1');
        if (selected) panel.setAttribute('aria-labelledby', button.id);
      });
      renderPanel();
      if (moveFocus) {
        var active = page.querySelector('.tab[data-tab="' + tab + '"]');
        if (active) active.focus();
      }
    }

    function renderPanel() {
      if (aState.tab === 'quiz') {
        renderQuiz();
      } else {
        renderAllQuestions();
      }
    }

    /* --- Тренажёр: все вопросы одним листом --- */

    function startQuiz(mode) {
      var ids;
      if (mode === 'all') ids = data.quizIds.slice();
      else if (mode === 'random') ids = shuffle(data.quizIds).slice(0, 10);
      else if (mode === 'mistakes') ids = mistakesIds();
      else return;
      if (!ids.length) {
        ui.toast('Нет вопросов для этого режима');
        return;
      }
      aState.mode = mode;
      store.setQuizSession({
        mode: mode,
        ids: ids,
        picks: {},
        checked: false
      });
      renderQuiz();
      window.scrollTo(0, 0);
    }

    function renderQuizSetup() {
      var answers = store.getState().quiz.answers;
      var answeredCount = 0;
      var correctCount = 0;
      data.quizIds.forEach(function (id) {
        var entry = answers[String(id)];
        if (entry) {
          answeredCount += 1;
          if (entry.ok) correctCount += 1;
        }
      });
      var mistakes = mistakesIds();
      var selected = aState.mode;
      if (selected === 'mistakes' && !mistakes.length) selected = 'all';
      if (selected !== 'all' && selected !== 'random' && selected !== 'mistakes') selected = 'all';
      aState.mode = selected;

      var history = answeredCount
        ? '<p class="quiz-history">Отвечено вопросов: <strong>' + answeredCount + '</strong> из ' + data.quizIds.length +
          ' · верных: <strong>' + correctCount + '</strong> · ошибок: <strong>' + mistakes.length + '</strong></p>'
        : '<p class="quiz-history muted">Ответы сохраняются в прогрессе: ошибки можно повторить отдельным режимом.</p>';

      panel.innerHTML =
        '<section class="card quiz-setup" aria-label="Запуск теста">' +
          '<h2>Выбери режим</h2>' +
          '<p class="muted">Вопросы идут одним листом сверху вниз. Отмечай ответы, потом нажми «Проверить ответы» внизу.</p>' +
          history +
          '<fieldset class="mode-fieldset">' +
            '<legend class="visually-hidden">Режим теста</legend>' +
            '<div class="mode-list">' +
              '<label class="mode-option">' +
                '<input type="radio" name="quiz-mode" value="all"' + (selected === 'all' ? ' checked' : '') + '>' +
                '<span class="mode-body"><span class="mode-title">Все вопросы</span><span class="mode-desc">' + data.quizIds.length + ' вопросов с вариантами ответа</span></span>' +
              '</label>' +
              '<label class="mode-option">' +
                '<input type="radio" name="quiz-mode" value="random"' + (selected === 'random' ? ' checked' : '') + '>' +
                '<span class="mode-body"><span class="mode-title">10 случайных</span><span class="mode-desc">Случайные вопросы из ' + data.quizIds.length + '</span></span>' +
              '</label>' +
              '<label class="mode-option' + (mistakes.length ? '' : ' is-disabled') + '">' +
                '<input type="radio" name="quiz-mode" value="mistakes"' + (selected === 'mistakes' ? ' checked' : '') + (mistakes.length ? '' : ' disabled') + '>' +
                '<span class="mode-body"><span class="mode-title">Только ошибки</span><span class="mode-desc">' +
                  (mistakes.length
                    ? 'Вопросы, где последний ответ был неверным: ' + mistakes.length
                    : 'Ошибок нет — сначала пройди тест') +
                '</span></span>' +
              '</label>' +
            '</div>' +
          '</fieldset>' +
          '<div class="quiz-setup-foot">' +
            '<button type="button" class="btn btn-filled" data-action="quiz-start">' + icon('play') + '<span>Начать тест</span></button>' +
          '</div>' +
        '</section>';
    }

    function questionCard(question, arrayIndex, pick, checked) {
      var optionsHtml = question.options.map(function (option, index) {
        var cls = 'quiz-option';
        var resultHtml = '';
        if (checked) {
          cls += ' is-answered';
          if (index === question.correctIndex) {
            cls += ' is-correct';
            resultHtml = '<span class="option-result">' + icon('check') + '<span class="visually-hidden">Верный ответ</span></span>';
          } else if (index === pick) {
            cls += ' is-wrong';
            resultHtml = '<span class="option-result">' + icon('close') + '<span class="visually-hidden">Выбран неверный ответ</span></span>';
          } else {
            cls += ' is-dimmed';
          }
        } else if (index === pick) {
          cls += ' is-selected';
        }
        return (
          '<button type="button" class="' + cls + '" data-action="quiz-pick" data-qid="' + question.id + '" data-index="' + index + '"' +
            (checked ? ' disabled' : '') + ' aria-pressed="' + (index === pick ? 'true' : 'false') + '">' +
            '<span class="option-letter" aria-hidden="true">' + option.letter + '</span>' +
            '<span class="option-text">' + option.html + '</span>' +
            resultHtml +
          '</button>'
        );
      }).join('');

      var feedbackHtml = '';
      if (checked) {
        var ok = pick === question.correctIndex;
        var correctLetter = question.options[question.correctIndex] ? question.options[question.correctIndex].letter : '';
        feedbackHtml =
          '<div class="feedback ' + (ok ? 'is-ok' : 'is-error') + '">' +
            '<div class="feedback-head">' +
              icon(ok ? 'checkCircle' : 'closeCircle') +
              '<strong>' + (ok ? 'Верно' : 'Неверно') + '</strong>' +
              (ok ? '' : '<span class="feedback-correct">Правильный ответ: ' + esc(correctLetter) + '</span>') +
            '</div>' +
            (question.explanationHtml ? '<div class="prose prose-compact">' + question.explanationHtml + '</div>' : '') +
            (question.answerNote ? '<p class="feedback-note">' + esc(question.answerNote) + '</p>' : '') +
          '</div>';
      }

      return (
        '<section class="card exam-task" data-question-card="' + question.id + '" aria-label="Вопрос ' + arrayIndex + '">' +
          '<div class="quiz-card-head">' +
            '<span class="num-badge">' + arrayIndex + '</span>' +
            '<span class="muted">№ ' + question.id + ' в тесте</span>' +
          '</div>' +
          '<div class="quiz-question">' + question.textHtml + '</div>' +
          '<div class="quiz-options" role="group" aria-label="Варианты ответа">' + optionsHtml + '</div>' +
          feedbackHtml +
        '</section>'
      );
    }

    function renderQuiz() {
      var session = store.getState().quiz.session;
      if (!session) {
        renderQuizSetup();
        return;
      }
      if (!validSession(session)) {
        store.setQuizSession(null);
        renderQuizSetup();
        return;
      }
      var checked = session.checked === true;
      var answeredCount = session.ids.filter(function (id) {
        return typeof session.picks[String(id)] === 'number';
      }).length;
      var correct = 0;
      session.ids.forEach(function (id) {
        var question = byId[id];
        if (question && session.picks[String(id)] === question.correctIndex) correct += 1;
      });

      var cardsHtml = session.ids.map(function (id, index) {
        return questionCard(byId[id], index + 1, session.picks[String(id)], checked);
      }).join('');

      var summaryHtml = '';
      if (checked) {
        summaryHtml =
          '<section class="card quiz-results" id="quiz-result" tabindex="-1" aria-label="Результат теста">' +
            '<p class="eyebrow">Тест A · ' + esc(modeLabel(session.mode)) + '</p>' +
            '<h2>Результат</h2>' +
            '<p class="result-score">Верно <strong>' + correct + '</strong> из ' + session.ids.length + ' <span class="muted">(' + Math.round(session.ids.length ? (correct / session.ids.length) * 100 : 0) + '%)</span></p>' +
            '<p class="muted">' + (correct === session.ids.length ? 'Ошибок нет.' : 'Разбор ошибок — под каждым вопросом ниже.') + '</p>' +
            '<div class="result-actions">' +
              '<button type="button" class="btn btn-filled" data-action="quiz-restart">' + icon('repeat') + '<span>Пройти ещё раз</span></button>' +
              (mistakesIds().length ? '<button type="button" class="btn btn-tonal" data-action="quiz-mistakes">' + icon('repeat') + '<span>Повторить ошибки (' + mistakesIds().length + ')</span></button>' : '') +
              '<button type="button" class="btn btn-outlined" data-action="quiz-exit">К выбору режима</button>' +
            '</div>' +
          '</section>';
      }

      panel.innerHTML =
        '<div class="quiz-top">' +
          '<button type="button" class="btn btn-text btn-sm" data-action="quiz-exit">' + icon('arrowLeft') + '<span>К режимам</span></button>' +
          '<div class="quiz-progress-meta">' +
            '<span>' + esc(modeLabel(session.mode)) + ' · вопросов: ' + session.ids.length + '</span>' +
            '<span class="muted" data-quiz-status>' + (checked ? 'Проверено' : 'Отвечено ' + answeredCount + ' из ' + session.ids.length) + '</span>' +
          '</div>' +
        '</div>' +
        summaryHtml +
        cardsHtml +
        '<div class="exam-actions">' +
          (checked
            ? '<button type="button" class="btn btn-filled" data-action="quiz-restart">' + icon('repeat') + '<span>Пройти ещё раз</span></button>'
            : '<button type="button" class="btn btn-filled" data-action="quiz-check">' + icon('check') + '<span>Проверить ответы</span></button>') +
        '</div>';

      if (checked) {
        var result = panel.querySelector('#quiz-result');
        if (result) result.focus && result.focus();
      }
    }

    function checkQuiz() {
      var session = store.getState().quiz.session;
      if (!session || session.checked) return;
      var unanswered = session.ids.filter(function (id) {
        return typeof session.picks[String(id)] !== 'number';
      }).length;
      if (unanswered) {
        ui.toast('Осталось ответить на вопросов: ' + unanswered);
        return;
      }
      session.checked = true;
      session.ids.forEach(function (id) {
        var question = byId[id];
        var pick = session.picks[String(id)];
        if (question && typeof pick === 'number') {
          store.recordAnswer(id, pick, pick === question.correctIndex);
        }
      });
      store.setQuizSession(session);
      renderQuiz();
      var result = panel.querySelector('#quiz-result');
      if (result && typeof result.scrollIntoView === 'function') {
        result.scrollIntoView({ behavior: ui.prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      }
      ui.announce('Ответы проверены.');
    }

    /* --- Список всех видимых вопросов --- */

    function renderAllQuestions() {
      var list = data.questions;

      var cards = list.map(function (question) {
        var summaryText = question.textPlain;
        var answerChip = question.answerLabel
          ? '<span class="answer-chip">' + esc(question.answerLabel) + '</span>'
          : '<span class="answer-chip is-none">нет ответа</span>';
        var noteHtml = question.noteHtml ? '<div class="q-note">' + question.noteHtml + '</div>' : '';
        var optionsHtml = '';
        if (question.options.length) {
          optionsHtml =
            '<ul class="q-options">' +
              question.options.map(function (option) {
                var isCorrect = question.answerLabel && option.letter === question.answerLabel;
                return (
                  '<li class="q-option' + (isCorrect ? ' is-correct' : '') + (option.missing ? ' is-missing' : '') + '">' +
                    '<span class="option-letter" aria-hidden="true">' + option.letter + '</span>' +
                    '<span class="option-text">' + option.html + '</span>' +
                    (isCorrect ? '<span class="q-correct-mark">' + icon('check') + '<span>верный ответ</span></span>' : '') +
                  '</li>'
                );
              }).join('') +
            '</ul>';
        }
        var answerLine =
          '<p class="q-answer-line">' +
            '<span class="q-answer-label">Ответ</span> ' +
            (question.answerLabel
              ? '<strong class="q-answer-value">' + esc(question.answerLabel) + '</strong>'
              : '<span class="muted">не указан</span>') +
            (question.answerNote ? ' <span class="muted">' + esc(question.answerNote) + '</span>' : '') +
          '</p>';
        return (
          '<details class="q-card' + (question.complete ? '' : ' is-partial') + '">' +
            '<summary class="q-summary">' +
              '<span class="num-badge">' + question.id + '</span>' +
              '<span class="q-title">' + esc(summaryText) + '</span>' +
              answerChip +
              '<span class="q-chev" aria-hidden="true">' + icon('chevronRight') + '</span>' +
            '</summary>' +
            '<div class="q-body">' +
              (question.textHtml ? '<div class="q-text">' + question.textHtml + '</div>' : '') +
              noteHtml +
              optionsHtml +
              '<div class="q-answer">' + answerLine +
                (question.explanationHtml ? '<div class="prose prose-compact">' + question.explanationHtml + '</div>' : '') +
              '</div>' +
            '</div>' +
          '</details>'
        );
      }).join('');

      panel.innerHTML =
        '<p class="result-count" role="status">Вопросов: ' + list.length + '</p>' +
        '<div class="q-list">' + cards + '</div>';
    }

    /* --- События --- */

    page.addEventListener('click', function (event) {
      var button = event.target.closest('[data-action]');
      if (!button || !page.contains(button)) return;
      var action = button.getAttribute('data-action');
      if (action === 'a-tab') {
        selectTab(button.getAttribute('data-tab'), false);
      } else if (action === 'quiz-start') {
        var checkedMode = panel.querySelector('input[name="quiz-mode"]:checked');
        startQuiz(checkedMode ? checkedMode.value : 'all');
      } else if (action === 'quiz-exit') {
        store.setQuizSession(null);
        renderQuizSetup();
      } else if (action === 'quiz-pick') {
        var session = store.getState().quiz.session;
        if (!session || session.checked) return;
        var qid = Number(button.getAttribute('data-qid'));
        var pick = Number(button.getAttribute('data-index'));
        var question = byId[qid];
        if (!question || pick < 0 || pick >= question.options.length) return;
        if (session.ids.indexOf(qid) === -1) return;
        session.picks[String(qid)] = pick;
        store.setQuizSession(session);
        var card = button.closest('[data-question-card]');
        if (card) {
          card.querySelectorAll('[data-action="quiz-pick"]').forEach(function (node) {
            var active = Number(node.getAttribute('data-index')) === pick;
            node.classList.toggle('is-selected', active);
            node.setAttribute('aria-pressed', active ? 'true' : 'false');
          });
        }
        var statusNode = panel.querySelector('[data-quiz-status]');
        if (statusNode) {
          var answered = session.ids.filter(function (id) {
            return typeof session.picks[String(id)] === 'number';
          }).length;
          statusNode.textContent = 'Отвечено ' + answered + ' из ' + session.ids.length;
        }
      } else if (action === 'quiz-check') {
        checkQuiz();
      } else if (action === 'quiz-restart') {
        var current = store.getState().quiz.session;
        startQuiz(current ? current.mode : 'all');
      } else if (action === 'quiz-mistakes') {
        startQuiz('mistakes');
      }
    });

    page.addEventListener('change', function (event) {
      var target = event.target;
      if (target && target.name === 'quiz-mode') {
        aState.mode = target.value;
      }
    });

    page.addEventListener('keydown', function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var tab = target.closest('.tab');
      if (!tab) return;
      var tabs = Array.prototype.slice.call(page.querySelectorAll('.tab'));
      var index = tabs.indexOf(tab);
      var next = -1;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      if (next >= 0) {
        event.preventDefault();
        selectTab(tabs[next].getAttribute('data-tab'), true);
      }
    });

    selectTab(aState.tab);
  }

  App.views['fos-a'] = {
    title: 'Тест',
    nav: 'fos-a',
    data: 'fos-a',
    render: renderFosA
  };
})();
