(function () {
  'use strict';

  var App = window.ExamApp = window.ExamApp || {};
  var root = document.documentElement;
  var STORAGE_KEY = root.dataset.storageKey || 'exam-prep-site-v1';
  var THEMES = ['system', 'light', 'dark'];
  var QUIZ_MODES = ['all', 'random', 'mistakes'];
  var CARD_MARKS = ['know', 'review'];
  var THEORY_ID_RE = /^(fos-t[1-7]|pm03-t(?:10|[1-9])|mdk02-t(?:1[01]|[1-9]))$/;

  function isTheoryId(key) {
    return THEORY_ID_RE.test(key);
  }

  var available = true;
  var unavailableListeners = [];

  function emptyState() {
    return {
      version: 1,
      theme: 'light',
      themeExplicit: false,
      quiz: { answers: {}, session: null },
      cards: {},
      practice: {},
      theory: {},
      tasks: { pm03: {}, mdk02: {} },
      drafts: {},
      notes: {}
    };
  }

  function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function isIntegerInRange(value, min, max) {
    return typeof value === 'number' && isFinite(value) && Math.floor(value) === value && value >= min && value <= max;
  }

  function sanitizeSession(raw) {
    if (!isObject(raw)) return null;
    if (QUIZ_MODES.indexOf(raw.mode) === -1) return null;
    if (!Array.isArray(raw.ids) || raw.ids.length === 0 || raw.ids.length > 30) return null;
    var ids = [];
    var seen = {};
    for (var i = 0; i < raw.ids.length; i += 1) {
      var id = raw.ids[i];
      if (!isIntegerInRange(id, 1, 80) || seen[id]) return null;
      seen[id] = true;
      ids.push(id);
    }
    var index = isIntegerInRange(raw.index, 0, ids.length) ? raw.index : 0;
    var picks = {};
    if (isObject(raw.picks)) {
      Object.keys(raw.picks).forEach(function (key) {
        var numeric = Number(key);
        var value = raw.picks[key];
        if (!seen[numeric] || !isIntegerInRange(value, 0, 3)) return;
        picks[String(numeric)] = value;
      });
    }
    var checked = raw.checked === true || raw.done === true;
    return {
      mode: raw.mode,
      ids: ids,
      index: index,
      picks: picks,
      done: checked,
      checked: checked,
      startedAt: typeof raw.startedAt === 'number' && isFinite(raw.startedAt) ? raw.startedAt : 0
    };
  }

  function sanitizeState(raw) {
    var clean = emptyState();
    if (!isObject(raw)) return clean;

    if (THEMES.indexOf(raw.theme) !== -1) {
      var explicit = raw.themeExplicit === true;
      clean.theme = raw.theme === 'system' && !explicit ? 'light' : raw.theme;
      clean.themeExplicit = explicit;
    }

    var quiz = isObject(raw.quiz) ? raw.quiz : {};
    if (isObject(quiz.answers)) {
      Object.keys(quiz.answers).forEach(function (key) {
        if (!/^\d+$/.test(key)) return;
        var entry = quiz.answers[key];
        if (!isObject(entry)) return;
        if (!isIntegerInRange(entry.chosen, 0, 3) || typeof entry.ok !== 'boolean') return;
        clean.quiz.answers[key] = {
          chosen: entry.chosen,
          ok: entry.ok,
          ts: typeof entry.ts === 'number' && isFinite(entry.ts) ? entry.ts : 0
        };
      });
    }
    clean.quiz.session = sanitizeSession(quiz.session);

    if (isObject(raw.cards)) {
      Object.keys(raw.cards).forEach(function (key) {
        var id = Number(key);
        if (!/^\d+$/.test(key) || !isIntegerInRange(id, 1, 60)) return;
        if (CARD_MARKS.indexOf(raw.cards[key]) === -1) return;
        clean.cards[String(id)] = raw.cards[key];
      });
    }

    if (isObject(raw.practice)) {
      Object.keys(raw.practice).forEach(function (key) {
        var id = Number(key);
        if (!/^\d+$/.test(key) || !isIntegerInRange(id, 1, 8)) return;
        if (raw.practice[key] === true) clean.practice[String(id)] = true;
      });
    }

    if (isObject(raw.theory)) {
      Object.keys(raw.theory).forEach(function (key) {
        if (!isTheoryId(key)) return;
        if (raw.theory[key] === true) clean.theory[key] = true;
      });
    }

    var tasks = isObject(raw.tasks) ? raw.tasks : {};
    if (isObject(tasks.pm03)) {
      Object.keys(tasks.pm03).forEach(function (key) {
        var id = Number(key);
        if (!/^\d+$/.test(key) || !isIntegerInRange(id, 1, 30)) return;
        if (tasks.pm03[key] === true) clean.tasks.pm03[String(id)] = true;
      });
    }
    if (isObject(tasks.mdk02)) {
      Object.keys(tasks.mdk02).forEach(function (key) {
        var id = Number(key);
        if (!/^\d+$/.test(key) || !isIntegerInRange(id, 1, 29) || id === 11) return;
        if (tasks.mdk02[key] === true) clean.tasks.mdk02[String(id)] = true;
      });
    }

    if (isObject(raw.notes)) {
      Object.keys(raw.notes).forEach(function (key) {
        if (!/^(card:\d{1,2}|task:(pm03|mdk02):\d{1,2}|practice:\d)$/.test(key)) return;
        var note = raw.notes[key];
        if (typeof note !== 'string') return;
        note = note.slice(0, 2000);
        if (note) clean.notes[key] = note;
      });
    }

    if (isObject(raw.drafts)) {
      Object.keys(raw.drafts).forEach(function (key) {
        if (!/^(pm03|mdk02|fos-b|fos-c):\d+$/.test(key)) return;
        var value = raw.drafts[key];
        if (typeof value !== 'string') return;
        value = value.slice(0, 4000);
        if (value) clean.drafts[key] = value;
      });
    }

    return clean;
  }

  function loadState() {
    var rawText;
    try {
      rawText = window.localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      available = false;
      return emptyState();
    }
    if (!rawText) return emptyState();
    try {
      return sanitizeState(JSON.parse(rawText));
    } catch (error) {
      return emptyState();
    }
  }

  function notifyUnavailable() {
    unavailableListeners.forEach(function (listener) {
      listener();
    });
  }

  function persist() {
    if (!available) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      available = false;
      notifyUnavailable();
    }
  }

  var state = loadState();

  function getState() {
    return state;
  }

  function isPersistent() {
    return available;
  }

  function onUnavailable(listener) {
    if (typeof listener === 'function') unavailableListeners.push(listener);
  }

  function setTheme(preference) {
    if (THEMES.indexOf(preference) === -1) return;
    state.theme = preference;
    state.themeExplicit = true;
    persist();
  }

  function recordAnswer(questionId, chosen, ok) {
    state.quiz.answers[String(questionId)] = {
      chosen: chosen,
      ok: ok === true,
      ts: Date.now()
    };
    persist();
  }

  function setQuizSession(session) {
    state.quiz.session = session ? sanitizeSession(session) : null;
    persist();
  }

  function setCardMark(cardId, mark) {
    var key = String(cardId);
    if (mark === null) {
      delete state.cards[key];
    } else if (CARD_MARKS.indexOf(mark) !== -1) {
      state.cards[key] = mark;
    } else {
      return;
    }
    persist();
  }

  function setSolved(taskId, solved) {
    var key = String(taskId);
    if (solved) state.practice[key] = true;
    else delete state.practice[key];
    persist();
  }

  function setTheoryRead(sectionId, read) {
    if (!isTheoryId(sectionId)) return;
    if (read) state.theory[sectionId] = true;
    else delete state.theory[sectionId];
    persist();
  }

  function setTaskDone(kind, taskId, done) {
    if (kind !== 'pm03' && kind !== 'mdk02') return;
    var key = String(taskId);
    if (done) state.tasks[kind][key] = true;
    else delete state.tasks[kind][key];
    persist();
  }

  function setDraft(key, text) {
    if (!/^(pm03|mdk02|fos-b|fos-c):\d+$/.test(key)) return;
    var value = typeof text === 'string' ? text.slice(0, 4000) : '';
    if (value) state.drafts[key] = value;
    else delete state.drafts[key];
    persist();
  }

  function exportProgress() {
    return JSON.stringify({
      app: 'examens-09-02-07',
      savedAt: new Date().toISOString(),
      state: state
    }, null, 2);
  }

  function importProgress(text) {
    var parsed;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      return { ok: false, error: 'Файл не читается: это не JSON.' };
    }
    var raw = isObject(parsed) && isObject(parsed.state) ? parsed.state : parsed;
    if (!isObject(raw)) return { ok: false, error: 'В файле нет данных прогресса.' };
    state = sanitizeState(raw);
    persist();
    return { ok: true };
  }

  function getNote(key) {
    return state.notes && typeof state.notes[key] === 'string' ? state.notes[key] : '';
  }

  function setNote(key, text) {
    if (!/^(card:\d{1,2}|task:(pm03|mdk02):\d{1,2}|practice:\d)$/.test(key)) return;
    var value = typeof text === 'string' ? text.slice(0, 2000) : '';
    if (value.trim()) state.notes[key] = value;
    else delete state.notes[key];
    persist();
  }

  function resetProgress() {
    var theme = state.theme;
    var explicit = state.themeExplicit;
    state = emptyState();
    state.theme = theme;
    state.themeExplicit = explicit;
    persist();
  }

  function countTrue(map) {
    if (!isObject(map)) return 0;
    return Object.keys(map).filter(function (key) {
      return map[key] === true;
    }).length;
  }

  function countKnow(map) {
    if (!isObject(map)) return 0;
    return Object.keys(map).filter(function (key) {
      return map[key] === 'know';
    }).length;
  }

  function countPrefix(map, prefix) {
    if (!isObject(map)) return 0;
    return Object.keys(map).filter(function (key) {
      return map[key] === true && key.indexOf(prefix) === 0;
    }).length;
  }

  function countQuizOk() {
    if (!isObject(state.quiz.answers)) return 0;
    return Object.keys(state.quiz.answers).filter(function (key) {
      var entry = state.quiz.answers[key];
      return entry && entry.ok === true;
    }).length;
  }

  function subjectProgress(subjectKey, summary, currentState) {
    var st = currentState || state;
    var s = summary || {};
    var steps = [];
    if (subjectKey === 'pm03') {
      steps = [
        {
          key: 'theory', label: 'Теория', icon: 'book', href: '#/theory/pm03',
          desc: 'Короткие конспекты по темам заданий',
          done: Math.min(countPrefix(st.theory, 'pm03-t'), s.theory ? s.theory.pm03 : 0),
          total: s.theory ? s.theory.pm03 : 0
        },
        {
          key: 'tasks', label: 'Задания', icon: 'clipboard', href: '#/pm03',
          desc: 'Практические задания с короткими ответами для бланка',
          done: Math.min(countTrue(st.tasks && st.tasks.pm03), s.pm03 ? s.pm03.total : 0),
          total: s.pm03 ? s.pm03.total : 0
        }
      ];
    } else if (subjectKey === 'mdk02') {
      steps = [
        {
          key: 'theory', label: 'Теория', icon: 'book', href: '#/theory/mdk02',
          desc: 'Короткие конспекты по темам заданий',
          done: Math.min(countPrefix(st.theory, 'mdk02-t'), s.theory ? s.theory.mdk02 : 0),
          total: s.theory ? s.theory.mdk02 : 0
        },
        {
          key: 'tasks', label: 'Задания', icon: 'code', href: '#/mdk02',
          desc: 'Практические задания с короткими ответами для бланка',
          done: Math.min(countTrue(st.tasks && st.tasks.mdk02), s.mdk02 ? s.mdk02.total : 0),
          total: s.mdk02 ? s.mdk02.total : 0
        }
      ];
    } else if (subjectKey === 'fos') {
      steps = [
        {
          key: 'theory', label: 'Теория', icon: 'book', href: '#/theory/fos',
          desc: '7 коротких разделов по темам ФОС',
          done: Math.min(countPrefix(st.theory, 'fos-t'), s.theory ? s.theory.fos : 0),
          total: s.theory ? s.theory.fos : 0
        },
        {
          key: 'test', label: 'Тест', icon: 'quiz', href: '#/fos-a',
          desc: 'Вопросы с выбором ответа · проверка сразу',
          done: Math.min(countQuizOk(), s.fosA ? s.fosA.complete : 0),
          total: s.fosA ? s.fosA.complete : 0
        },
        {
          key: 'cards', label: 'Открытые вопросы', icon: 'cards', href: '#/fos-b',
          desc: 'Вопросы с готовыми ответами · отметки «Знаю» и «Повторить»',
          done: Math.min(countKnow(st.cards), s.fosB ? s.fosB.visible : 0),
          total: s.fosB ? s.fosB.visible : 0
        },
        {
          key: 'practice', label: 'Практика', icon: 'terminal', href: '#/fos-c',
          desc: 'Практические задания с разборами',
          done: Math.min(countTrue(st.practice), s.fosC ? s.fosC.total : 0),
          total: s.fosC ? s.fosC.total : 0
        }
      ];
    }
    var done = 0;
    var total = 0;
    steps.forEach(function (step) {
      done += step.done;
      total += step.total;
    });
    return {
      steps: steps,
      done: done,
      total: total,
      percent: total ? (done / total) * 100 : 0
    };
  }

  App.progress = {
    subject: subjectProgress
  };

  App.store = {
    getState: getState,
    isPersistent: isPersistent,
    onUnavailable: onUnavailable,
    setTheme: setTheme,
    recordAnswer: recordAnswer,
    setQuizSession: setQuizSession,
    setCardMark: setCardMark,
    setSolved: setSolved,
    setTheoryRead: setTheoryRead,
    setTaskDone: setTaskDone,
    setDraft: setDraft,
    getNote: getNote,
    setNote: setNote,
    exportProgress: exportProgress,
    importProgress: importProgress,
    resetProgress: resetProgress
  };
})();
