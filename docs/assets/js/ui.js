(function () {
  'use strict';

  var App = window.ExamApp = window.ExamApp || {};

  var ICONS = {
    home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>',
    quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.2a2.6 2.6 0 1 1 3.7 2.4c-.9.4-1.3 1-1.3 1.9"/><path d="M12 17h.01"/>',
    cards: '<rect x="3" y="6" width="13" height="13" rx="2.5"/><path d="M8 3h10a2.5 2.5 0 0 1 2.5 2.5V16"/>',
    terminal: '<path d="M4 17l6-5-6-5"/><path d="M12 19h8"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19a2 2 0 0 1 2-2h13"/>',
    clipboard: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4h6v3H9z"/><path d="M9 11h6M9 15h4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.6 2.6L16 9.5"/>',
    repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
    chevronRight: '<path d="M9 6l6 6-6 6"/>',
    chevronLeft: '<path d="M15 6l-6 6 6 6"/>',
    arrowLeft: '<path d="M19 12H5"/><path d="M11 18l-6-6 6-6"/>',
    arrowRight: '<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>',
    alert: '<path d="M12 3l9.5 17h-19z"/><path d="M12 9v5"/><path d="M12 17h.01"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    closeCircle: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    external: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    play: '<path d="M8 5v14l11-7z"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    code: '<path d="M8 7l-5 5 5 5"/><path d="M16 7l5 5-5 5"/><path d="M13.5 5l-3 14"/>',
    ticket: '<path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3.5a2.5 2.5 0 0 0 0-5z"/><path d="M9 9.5h6M9 13h4"/>',
    pen: '<path d="M4 20l4.2-1L19 8.2 15.8 5 5 15.8z"/><path d="M13.8 7l3.2 3.2"/>',
    eye: '<path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    calendar: '<rect x="4" y="5" width="16" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M4 10h16"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>'
  };

  var MONTHS = {
    'января': 0, 'февраля': 1, 'марта': 2, 'апреля': 3, 'мая': 4, 'июня': 5,
    'июля': 6, 'августа': 7, 'сентября': 8, 'октября': 9, 'ноября': 10, 'декабря': 11
  };

  function parseExamDate(text, year) {
    var t = String(text || '').trim();
    if (/^\d{4}-/.test(t)) {
      var iso = new Date(t);
      if (!isNaN(iso.getTime())) return iso;
    }
    var match = /^(\d{1,2})\s+([а-яё]+)(?:,\s*(\d{1,2}):(\d{2}))?$/i.exec(t);
    if (!match) return null;
    var month = MONTHS[match[2].toLowerCase()];
    if (month == null) return null;
    return new Date(year, month, Number(match[1]), match[3] ? Number(match[3]) : 0, match[4] ? Number(match[4]) : 0);
  }

  var MONTH_NAMES_GEN = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
  function formatExamDate(text) {
    var t = String(text || '').trim();
    if (!t) return '';
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(t);
    if (m) {
      var mi = Number(m[2]) - 1;
      return Number(m[3]) + ' ' + (MONTH_NAMES_GEN[mi] || m[2]) + ', ' + m[4] + ':' + m[5];
    }
    return t;
  }

  function examDate(iso) {
    return formatExamDate(iso);
  }

  function examDateShort(iso) {
    var t = String(iso || '').trim();
    if (!t) return '';
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
    if (m) {
      var MONTHS_SHORT = ['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'];
      return Number(m[3]) + ' ' + MONTHS_SHORT[Number(m[2]) - 1];
    }
    return t;
  }

  function examCountdown(text, year) {
    var target = parseExamDate(text, year);
    if (!target) return null;
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var targetDay = new Date(target.getFullYear(), target.getMonth(), target.getDate());
    var days = Math.round((targetDay - today) / 86400000);
    var kind = 'future';
    var label = '';
    if (days < 0 || (days === 0 && target.getTime() < now.getTime())) {
      kind = 'past';
      label = 'экзамен прошёл';
    } else if (days === 0) {
      label = 'сегодня';
    } else if (days === 1) {
      label = 'завтра';
    } else {
      label = 'через ' + days + ' ' + plural(days, 'день', 'дня', 'дней');
    }
    return {
      target: target,
      kind: kind,
      text: label,
      dateText: formatExamDate(text),
      day: String(target.getDate()),
      month: String(text || '').split(',')[0].trim().split(/\s+/).slice(1).join(' '),
      time: ('0' + target.getHours()).slice(-2) + ':' + ('0' + target.getMinutes()).slice(-2)
    };
  }

  var RING_CIRCUMFERENCE = 2 * Math.PI * 42;
  var dataPromises = {};
  var toastTimer = null;
  var announceTimer = null;

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function icon(name, extraClass) {
    var body = ICONS[name] || '';
    var className = 'icon' + (extraClass ? ' ' + extraClass : '');
    return '<svg viewBox="0 0 24 24" class="' + className + '" aria-hidden="true" focusable="false">' + body + '</svg>';
  }

  function clampPercent(value) {
    if (typeof value !== 'number' || !isFinite(value)) return 0;
    return Math.max(0, Math.min(100, Math.round(value)));
  }

  function ring(percent, label) {
    var value = clampPercent(percent);
    var offset = RING_CIRCUMFERENCE * (1 - value / 100);
    return (
      '<div class="ring-wrap" role="img" aria-label="' + esc(label) + '">' +
        '<svg class="ring" viewBox="0 0 96 96" aria-hidden="true" focusable="false">' +
          '<circle class="ring-track" cx="48" cy="48" r="42"></circle>' +
          '<circle class="ring-value" cx="48" cy="48" r="42" style="stroke-dashoffset:' + offset.toFixed(2) + '"></circle>' +
        '</svg>' +
        '<span class="ring-num" aria-hidden="true">' + value + '%</span>' +
      '</div>'
    );
  }

  function bar(percent, label) {
    var value = clampPercent(percent);
    return (
      '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + value + '" aria-label="' + esc(label) + '">' +
        '<span class="progress-fill" style="transform:scaleX(' + (value / 100).toFixed(3) + ')"></span>' +
      '</div>'
    );
  }

  function plural(count, one, few, many) {
    var mod10 = count % 10;
    var mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
  }

  function getData(name) {
    var store = window.__EXAM_DATA__ || {};
    return store[name];
  }

  function loadData(name) {
    if (getData(name)) return Promise.resolve(getData(name));
    if (dataPromises[name]) return dataPromises[name];
    dataPromises[name] = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = 'assets/data/' + name + '.js?v=22';
      script.async = true;
      script.onload = function () {
        if (getData(name)) {
          resolve(getData(name));
        } else {
          delete dataPromises[name];
          reject(new Error('Файл данных загружен, но не содержит раздел «' + name + '».'));
        }
      };
      script.onerror = function () {
        delete dataPromises[name];
        script.remove();
        reject(new Error('Не удалось загрузить файл assets/data/' + name + '.js.'));
      };
      document.head.appendChild(script);
    });
    return dataPromises[name];
  }

  function toast(message) {
    var host = document.getElementById('toasts');
    if (!host) return;
    host.textContent = '';
    var node = document.createElement('div');
    node.className = 'toast';
    node.textContent = message;
    host.appendChild(node);
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      host.textContent = '';
      toastTimer = null;
    }, 2800);
  }

  function announce(message) {
    var region = document.getElementById('live');
    if (!region) return;
    region.textContent = '';
    if (announceTimer) window.clearTimeout(announceTimer);
    announceTimer = window.setTimeout(function () {
      region.textContent = message;
      announceTimer = null;
    }, 40);
  }

  function resolvesDark(preference) {
    if (preference === 'dark') return true;
    if (preference === 'light') return false;
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  function resolveTheme(preference) {
    return resolvesDark(preference) ? 'dark' : 'light';
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function skeleton() {
    return (
      '<div class="page" aria-busy="true">' +
        '<p class="visually-hidden" role="status">Загрузка данных…</p>' +
        '<div class="skeleton-head" aria-hidden="true">' +
          '<span class="skeleton-line skeleton-line-sm"></span>' +
          '<span class="skeleton-line skeleton-line-lg"></span>' +
          '<span class="skeleton-line skeleton-line-md"></span>' +
        '</div>' +
        '<div class="skeleton-grid" aria-hidden="true">' +
          '<div class="skeleton-card"></div>' +
          '<div class="skeleton-card"></div>' +
          '<div class="skeleton-card"></div>' +
        '</div>' +
      '</div>'
    );
  }

  function emptyState(title, text, actionHtml) {
    return (
      '<div class="empty-state">' +
        '<span class="empty-icon" aria-hidden="true">' + icon('search') + '</span>' +
        '<h3>' + esc(title) + '</h3>' +
        '<p>' + esc(text) + '</p>' +
        (actionHtml || '') +
      '</div>'
    );
  }

  function noteField(key, placeholder) {
    var id = 'note-' + String(key).replace(/[^a-z0-9]+/gi, '-');
    return (
      '<div class="note-box">' +
        '<label class="note-label" for="' + id + '">Моя заметка</label>' +
        '<textarea id="' + id + '" class="note-input" data-note="' + esc(key) + '" rows="3" maxlength="2000" placeholder="' +
          esc(placeholder || 'Своими словами: что запомнить, где ошибся, что спросить') + '"></textarea>' +
        '<p class="note-status" data-note-status aria-live="polite"></p>' +
      '</div>'
    );
  }

  function initNotes(root) {
    var store = App.store;
    if (!store || !root) return;
    var timers = new WeakMap();
    root.querySelectorAll('[data-note]').forEach(function (input) {
      var key = input.getAttribute('data-note');
      var status = input.parentNode.querySelector('[data-note-status]');
      var saved = store.getNote ? store.getNote(key) : '';
      if (saved) input.value = saved;
      var sync = function (message) {
        if (!status) return;
        status.textContent = message || '';
        if (!message) return;
        window.clearTimeout(timers.get(input));
        timers.set(input, window.setTimeout(function () {
          if (status.textContent === message) status.textContent = '';
        }, 2200));
      };
      var save = function () {
        if (!store.setNote) return;
        store.setNote(key, input.value);
        sync(input.value.trim() ? 'Заметка сохранена' : 'Заметка удалена');
      };
      input.addEventListener('input', function () {
        window.clearTimeout(timers.get(input));
        timers.set(input, window.setTimeout(save, 450));
      });
      input.addEventListener('blur', save);
    });
  }

  function readButton(read) {
    return (
      '<button type="button" class="read-chip' + (read ? ' is-read' : '') + '" data-action="t-read" aria-pressed="' + (read ? 'true' : 'false') + '" aria-label="' + (read ? 'Изучено' : 'Отметить изученным') + '" title="' + (read ? 'Изучено' : 'Отметить изученным') + '">' +
        icon('checkCircle') +
      '</button>'
    );
  }

  App.ui = {
    esc: esc,
    noteField: noteField,
    initNotes: initNotes,
    icon: icon,
    ring: ring,
    bar: bar,
    plural: plural,
    clampPercent: clampPercent,
    getData: getData,
    loadData: loadData,
    toast: toast,
    announce: announce,
    resolveTheme: resolveTheme,
    examCountdown: examCountdown,
    formatExamDate: formatExamDate,
    examDate: examDate,
    examDateShort: examDateShort,
    prefersReducedMotion: prefersReducedMotion,
    skeleton: skeleton,
    emptyState: emptyState,
    readButton: readButton
  };
})();
