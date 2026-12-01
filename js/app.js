/* Логика сайта: загрузка данных, маршруты, темы, язык и расписание. */
(function () {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const DAY_ORDER = ['mon', 'tue', 'wed', 'thu', 'fri'];
  const SHIFT_BY_NUMBER = { 1: 'first', 2: 'second' };
  const STORAGE = {
    theme: 'school62:theme',
    lang: 'school62:lang',
    classId: 'school62:class',
    day: 'school62:day'
  };
  const ROUTES = { lessons: '#/lessons', bells: '#/bells' };

  const state = {
    route: 'lessons',
    lang: 'ru',
    theme: 'light',
    classId: null,
    day: 'mon',
    bellsVariant: 'regular',
    loaded: false,
    data: null,
    menuOpen: false,
    menuTrigger: null,
    modal: null,
    errorKind: null,
    loaderHidden: false
  };

  const dom = {};
  let liveTimer = null;

  /* ---------- Утилиты ---------- */

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function icon(id, className) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', className || 'icon');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', '#i-' + id);
    svg.append(use);
    return svg;
  }

  function safeStorageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (error) {
      /* Приватный режим или запрет хранилища — просто работаем без сохранения. */
    }
  }

  function t(key) {
    const dict = I18N.strings[state.lang] || I18N.strings.ru;
    const value = dict[key];
    return value !== undefined ? value : (I18N.strings.ru[key] !== undefined ? I18N.strings.ru[key] : key);
  }

  function loc(value) {
    if (!value) return '';
    if (typeof value === 'string') return value;
    return value[state.lang] || value.ru || value.be || '';
  }

  function plural(count, forms) {
    return I18N.plural(count, forms);
  }

  function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function isSameDay(left, right) {
    return left.getFullYear() === right.getFullYear()
      && left.getMonth() === right.getMonth()
      && left.getDate() === right.getDate();
  }

  function todayKey() {
    return ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date().getDay()];
  }

  function isSchoolDay(key) {
    return DAY_ORDER.indexOf(key) !== -1;
  }

  function getWeekDates() {
    const now = new Date();
    const weekday = now.getDay();
    const monday = startOfDay(now);

    if (weekday === 6) {
      monday.setDate(monday.getDate() + 2);
    } else if (weekday === 0) {
      monday.setDate(monday.getDate() + 1);
    } else {
      monday.setDate(monday.getDate() + (1 - weekday));
    }

    const dates = {};
    DAY_ORDER.forEach(function (day, index) {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      dates[day] = date;
    });
    return dates;
  }

  function atDate(date, time) {
    if (!time) return null;
    const parts = time.split(':');
    return new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      Number(parts[0]),
      Number(parts[1]),
      0,
      0
    );
  }

  function timeToMinutes(time) {
    if (!time) return null;
    const parts = time.split(':');
    return Number(parts[0]) * 60 + Number(parts[1]);
  }

  function formatDate(date) {
    if (!date) return '';
    return date.getDate() + ' ' + I18N.months[state.lang][date.getMonth()];
  }

  function formatShortDuration(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return t('lessThanMinuteShort');
    if (ms < 60000) return t('lessThanMinuteShort');
    const totalMinutes = Math.ceil(ms / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (!hours) return minutes + ' ' + t('minutesShort');
    return hours + ' ' + t('hoursShort') + (minutes ? ' ' + minutes + ' ' + t('minutesShort') : '');
  }

  function formatCountdown(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return t('lessThanMinute');
    if (ms < 60000) return t('lessThanMinute');
    const totalMinutes = Math.ceil(ms / 60000);
    const days = Math.floor(totalMinutes / 1440);
    const hours = Math.floor((totalMinutes % 1440) / 60);
    const minutes = totalMinutes % 60;
    const parts = [];

    if (days) parts.push(days + ' ' + t('daysShort'));
    if (hours) parts.push(hours + ' ' + t('hoursShort'));
    if (minutes || parts.length === 0) parts.push(minutes + ' ' + t('minutesShort'));
    return parts.join(' ');
  }

  function normalizedSubjectName(subject) {
    const meta = state.data && state.data.subjects ? state.data.subjects[subject.key] : null;
    return loc(meta) || subject.key;
  }

  function subjectNames(lesson) {
    return lesson.subjects.map(function (subject) {
      return normalizedSubjectName(subject);
    }).join(' / ');
  }

  function subjectSummary(lesson) {
    const names = subjectNames(lesson);
    const rooms = [];
    lesson.subjects.forEach(function (subject) {
      (subject.rooms || []).forEach(function (room) {
        if (rooms.indexOf(room) === -1) rooms.push(room);
      });
    });
    if (!rooms.length) return names;
    return names + ' · ' + t('cabinet') + ' ' + rooms.join(', ');
  }

  function fillSubjectLines(container, lesson) {
    container.replaceChildren();
    lesson.subjects.forEach(function (subject) {
      const meta = state.data.subjects[subject.key] || { ru: subject.key, be: subject.key, hue: 214 };
      const line = el('span', 'lesson__subject');
      const dot = el('span', 'lesson__dot');
      dot.style.setProperty('--dot', meta.hue);
      dot.setAttribute('aria-hidden', 'true');
      line.append(dot);
      line.append(el('span', 'lesson__name', loc(meta) || subject.key));

      if (subject.group) {
        line.append(el('span', 'lesson__group', t('groupShort') + ' ' + subject.group));
      }
      if (subject.rooms && subject.rooms.length) {
        line.append(el('span', 'lesson__room', t('cabinet') + ' ' + subject.rooms.join(', ')));
      }
      container.append(line);
    });
  }

  function getBellVariant(day) {
    return day === 'thu' ? 'thursday' : 'regular';
  }

  function getShift(day, shiftNumber) {
    if (!state.data) return null;
    const variant = state.data.bells[getBellVariant(day)];
    if (!variant) return null;
    const shiftId = SHIFT_BY_NUMBER[shiftNumber] || 'first';
    return variant.shifts.find(function (shift) {
      return shift.id === shiftId;
    }) || variant.shifts[0] || null;
  }

  function getLessonTimes(shift, number) {
    if (!shift) return null;
    return shift.lessons.find(function (item) {
      return item.n === number;
    }) || null;
  }

  /* ---------- Тема, язык, статические тексты ---------- */

  function applyTheme(theme, persist) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = state.theme;
    document.documentElement.style.colorScheme = state.theme;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', state.theme === 'dark' ? '#0d1320' : '#f7f1e7');

    document.querySelectorAll('[data-theme-set]').forEach(function (button) {
      const active = button.dataset.themeSet === state.theme;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    if (persist) safeStorageSet(STORAGE.theme, state.theme);
  }

  function applyStaticText() {
    const dict = I18N.strings[state.lang] || I18N.strings.ru;
    document.documentElement.lang = state.lang;

    document.querySelectorAll('[data-i18n]').forEach(function (node) {
      const key = node.getAttribute('data-i18n');
      if (typeof dict[key] === 'string') node.textContent = dict[key];
    });

    document.querySelectorAll('[data-i18n-aria]').forEach(function (node) {
      const key = node.getAttribute('data-i18n-aria');
      if (typeof dict[key] === 'string') node.setAttribute('aria-label', dict[key]);
    });

    document.querySelectorAll('[data-lang-set]').forEach(function (button) {
      const active = button.dataset.langSet === state.lang;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function setLanguage(lang) {
    state.lang = lang === 'be' ? 'be' : 'ru';
    safeStorageSet(STORAGE.lang, state.lang);
    applyStaticText();
    updateDocumentTitle();

    if (state.loaded) {
      renderSiteChrome();
      renderClassSelect();
      renderMenuLinks();
      renderActiveView();
      updateModal();
    }

    if (state.errorKind) renderError();
  }

  function updateDocumentTitle() {
    document.title = t(state.route === 'bells' ? 'pageTitleBells' : 'pageTitleLessons');
  }

  /* ---------- Маршруты ---------- */

  function routeFromHash() {
    return window.location.hash === ROUTES.bells ? 'bells' : 'lessons';
  }

  function normalizeHash() {
    if (window.location.hash !== ROUTES.lessons && window.location.hash !== ROUTES.bells) {
      try {
        window.history.replaceState(null, '', ROUTES.lessons);
      } catch (error) {
        window.location.hash = ROUTES.lessons;
      }
    }
  }

  function updateActiveNav() {
    document.querySelectorAll('[data-route]').forEach(function (link) {
      const active = link.dataset.route === state.route;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    document.querySelectorAll('[data-route-link]').forEach(function (link) {
      const active = link.dataset.routeLink === state.route;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function applyRoute(options) {
    const settings = options || {};
    updateActiveNav();

    dom.viewLessons.hidden = !(state.loaded && state.route === 'lessons');
    dom.viewBells.hidden = !(state.loaded && state.route === 'bells');
    updateDocumentTitle();

    if (state.loaded) renderActiveView();
    if (settings.closeMenu !== false) closeMenu(false);
  }

  function handleHashChange() {
    normalizeHash();
    const next = routeFromHash();
    const changed = next !== state.route;
    state.route = next;

    if (changed) {
      closeModal(false);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    applyRoute();
  }

  function renderActiveView() {
    if (!state.loaded) return;
    if (state.route === 'bells') renderBells();
    else renderLessons();
  }

  /* ---------- Загрузка данных и ошибки ---------- */

  function validateData(schedule, subjects, bells, site) {
    if (!schedule || !Array.isArray(schedule.classes) || !schedule.lessons || !Array.isArray(schedule.days)) {
      throw new Error('Некорректный data/schedule.json');
    }
    if (!subjects || typeof subjects !== 'object') {
      throw new Error('Некорректный data/subjects.json');
    }
    if (!bells || !bells.regular || !bells.thursday
      || !Array.isArray(bells.regular.shifts) || !Array.isArray(bells.thursday.shifts)) {
      throw new Error('Некорректный data/bells.json');
    }
    if (!site || !site.school || !site.short || !Array.isArray(site.links)) {
      throw new Error('Некорректный data/site.json');
    }
  }

  function loadData() {
    try {
      const bundle = window.SCHOOL62_DATA;
      if (!bundle) {
        throw new Error('Не найден data/data.js');
      }

      validateData(bundle.schedule, bundle.subjects, bundle.bells, bundle.site);
      state.data = {
        schedule: bundle.schedule,
        subjects: bundle.subjects,
        bells: bundle.bells,
        site: bundle.site
      };
      state.loaded = true;
      state.errorKind = null;
      chooseSelections();

      hideError();
      renderSiteChrome();
      renderClassSelect();
      renderMenuLinks();
      renderDayPicker();
      applyRoute({ closeMenu: false });

      hideLoader();
      startClock();
    } catch (error) {
      console.error('Не удалось загрузить расписание:', error);
      showError(error);
    }
  }

  function chooseSelections() {
    const data = state.data;
    const classes = data.schedule.classes;

    if (!classes.some(function (item) { return item.id === state.classId; })) {
      const fallback = classes.find(function (item) { return item.id === '6Б'; }) || classes[0];
      state.classId = fallback ? fallback.id : null;
      if (state.classId) safeStorageSet(STORAGE.classId, state.classId);
    }

    if (data.schedule.days.indexOf(state.day) === -1) {
      state.day = isSchoolDay(todayKey()) && data.schedule.days.indexOf(todayKey()) !== -1
        ? todayKey()
        : (data.schedule.days[0] || 'mon');
      safeStorageSet(STORAGE.day, state.day);
    }

    if (!data.bells[state.bellsVariant]) {
      state.bellsVariant = todayKey() === 'thu' ? 'thursday' : 'regular';
    }
  }

  function showError(error) {
    state.loaded = false;
    state.errorKind = 'generic';
    if (error) console.error(error.message || error);
    dom.viewLessons.hidden = true;
    dom.viewBells.hidden = true;
    renderError();
    dom.error.hidden = false;
    hideLoader();
  }

  function renderError() {
    if (!state.errorKind) return;
    dom.errorMessage.textContent = t('errorText');
    dom.errorHint.textContent = t('errorHint');
    dom.errorHint.hidden = false;
  }

  function hideError() {
    state.errorKind = null;
    dom.error.hidden = true;
  }

  function hideLoader() {
    if (state.loaderHidden) return;
    state.loaderHidden = true;
    dom.loader.classList.add('is-hidden');
    window.setTimeout(function () {
      dom.loader.hidden = true;
    }, 240);
  }

  function startClock() {
    if (liveTimer) window.clearInterval(liveTimer);
    liveTimer = window.setInterval(function () {
      if (!state.loaded || document.hidden) return;
      renderActiveView();
      updateModal();
    }, 15000);
  }

  /* ---------- Общие элементы страницы ---------- */

  function renderSiteChrome() {
    if (!state.data) return;
    const site = state.data.site;
    const year = new Date().getFullYear();
    const schoolShort = loc(site.short);

    if (dom.brandSub) {
      dom.brandSub.textContent = schoolShort + ' · ' + loc(site.city);
    }
    dom.schoolLink.href = site.site;
    dom.footerSchoolLink.href = site.site;
    dom.footerCopy.textContent = '© ' + year + ' ' + schoolShort + ' · ' + loc(site.city);

    const period = (state.data.schedule.period && loc(state.data.schedule.period))
      || (site.period && loc(site.period))
      || '';
    dom.periodNote.textContent = period;
    dom.bellsPeriod.textContent = period;
  }

  function menuLeadIcon(link) {
    if (link.id === 'duty') return 'clock';
    if (link.group === 'teachers') return 'calendar';
    return 'school';
  }

  function createMenuLink(link) {
    const label = loc(link.label);
    if (!link.url) {
      const item = el('span', 'menu-link is-disabled');
      item.setAttribute('aria-disabled', 'true');
      item.title = t('linkMissing');
      item.append(icon(menuLeadIcon(link), 'icon menu-link__lead'));
      item.append(el('span', 'menu-link__label', label));
      item.append(el('span', 'menu-link__missing', t('linkMissing')));
      return item;
    }

    const item = el('a', 'menu-link');
    item.href = link.url;
    item.target = '_blank';
    item.rel = 'noopener noreferrer';
    item.title = t('openExternal');
    item.append(icon(menuLeadIcon(link), 'icon menu-link__lead'));
    item.append(el('span', 'menu-link__label', label));
    item.append(icon('external', 'icon menu-link__ext'));
    return item;
  }

  function renderMenuLinks() {
    if (!state.data) return;
    const scrollTop = dom.menuPanel.scrollTop;
    const school = [];
    const teachers = [];
    state.data.site.links.forEach(function (link) {
      const node = createMenuLink(link);
      if (link.group === 'teachers') teachers.push(node);
      else school.push(node);
    });
    dom.menuLinksSchool.replaceChildren.apply(dom.menuLinksSchool, school);
    dom.menuLinksTeachers.replaceChildren.apply(dom.menuLinksTeachers, teachers);
    dom.menuPanel.scrollTop = scrollTop;
  }

  /* ---------- Выбор класса и дня ---------- */

  function renderClassSelect() {
    if (!state.data) return;
    const classes = state.data.schedule.classes;
    const fragment = document.createDocumentFragment();
    const groups = [
      { label: t('classesJunior'), items: classes.filter(function (item) { return item.grade <= 4; }) },
      { label: t('classesSenior'), items: classes.filter(function (item) { return item.grade >= 5; }) }
    ];

    groups.forEach(function (group) {
      if (!group.items.length) return;
      const optgroup = document.createElement('optgroup');
      optgroup.label = group.label;
      group.items.forEach(function (item) {
        const option = document.createElement('option');
        option.value = item.id;
        option.textContent = item.id;
        optgroup.append(option);
      });
      fragment.append(optgroup);
    });

    dom.classSelect.replaceChildren(fragment);
    dom.classSelect.value = state.classId || '';
  }

  function renderDayPicker() {
    if (!state.data) return;
    const dates = getWeekDates();
    const now = new Date();
    const fragment = document.createDocumentFragment();

    state.data.schedule.days.forEach(function (day) {
      const date = dates[day];
      if (!date) return;
      const button = el('button', 'day-chip');
      button.type = 'button';
      button.dataset.day = day;
      const active = day === state.day;
      const today = isSameDay(date, now);
      button.classList.toggle('is-active', active);
      button.classList.toggle('is-today', today);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
      button.setAttribute(
        'aria-label',
        (I18N.days[state.lang][day] || day) + ', ' + formatDate(date)
      );
      button.append(el('span', 'day-chip__name', I18N.daysShort[state.lang][day] || day));
      button.append(el('span', 'day-chip__num', String(date.getDate())));
      fragment.append(button);
    });

    dom.dayPicker.replaceChildren(fragment);
  }

  function selectDay(day) {
    if (day === state.day) return;
    state.day = day;
    safeStorageSet(STORAGE.day, day);
    closeModal(false);
    renderDayPicker();
    renderLessons();
  }

  function selectClass(classId) {
    if (!state.data || classId === state.classId) return;
    state.classId = classId;
    safeStorageSet(STORAGE.classId, classId);
    closeModal(false);
    renderLessons();
  }

  /* ---------- Уроки ---------- */

  function lessonStatusFor(times, date, now) {
    if (!times) return 'none';
    const start = atDate(date, times.start);
    const end = atDate(date, times.end);
    if (!start || !end) return 'none';
    if (now >= end) return 'past';
    if (now >= start) return 'current';
    return 'future';
  }

  function renderLessons() {
    if (!state.loaded) return;

    const schedule = state.data.schedule;
    const classInfo = schedule.classes.find(function (item) { return item.id === state.classId; });
    if (!classInfo) return;

    const shift = getShift(state.day, classInfo.shift);
    const lessons = (schedule.lessons[classInfo.id] && schedule.lessons[classInfo.id][state.day]) || [];
    const dates = getWeekDates();
    const selectedDate = dates[state.day] || startOfDay(new Date());
    const now = new Date();
    const isToday = isSameDay(selectedDate, now);
    const shiftTitle = shift ? loc(shift.title) : '';
    const shiftNote = shift ? loc(shift.note) : '';

    dom.lessonEyebrow.textContent = classInfo.id + ' ' + t('classWord')
      + (shiftTitle ? ' · ' + shiftTitle : '');
    dom.dayTitle.textContent = I18N.days[state.lang][state.day] || state.day;
    dom.dayDate.textContent = formatDate(selectedDate);
    dom.todayChip.hidden = !isToday;
    dom.shiftHint.textContent = shiftTitle + (shiftNote ? ' · ' + shiftNote : '');
    dom.shiftBadge.textContent = shiftTitle;

    const count = lessons.length;
    dom.lessonCount.textContent = count + ' ' + plural(count, t('lessonsForms'));
    dom.lessonsList.hidden = count === 0;
    dom.lessonsEmpty.hidden = count !== 0;

    const activeElement = document.activeElement;
    const focusedLesson = activeElement && dom.lessonsList.contains(activeElement)
      ? activeElement.closest('.lesson')
      : null;
    const focusedNumber = focusedLesson ? focusedLesson.dataset.n : null;

    const fragment = document.createDocumentFragment();
    lessons.slice().sort(function (a, b) { return a.n - b.n; }).forEach(function (lesson) {
      const times = getLessonTimes(shift, lesson.n);
      const status = lessonStatusFor(times, selectedDate, now);
      const hues = lesson.subjects.map(function (subject) {
        const meta = state.data.subjects[subject.key];
        return meta && Number.isFinite(meta.hue) ? meta.hue : 214;
      });
      const hue = hues[0] !== undefined ? hues[0] : 214;
      const hue2 = hues[1] !== undefined ? hues[1] : hue;

      const item = el('li', 'lesson');
      item.dataset.status = status;
      item.dataset.n = String(lesson.n);
      item.style.setProperty('--h', hue);
      item.style.setProperty('--h2', hue2);

      const button = el('button', 'lesson__btn');
      button.type = 'button';
      if (status !== 'future' || !times) button.disabled = true;

      button.append(el('span', 'lesson__num', String(lesson.n)));

      const time = el('span', 'lesson__time');
      if (times) {
        time.append(el('b', '', times.start));
        time.append(el('span', '', times.end));
      } else {
        time.append(el('b', '', '—'));
      }
      button.append(time);

      const subjects = el('span', 'lesson__subjects');
      fillSubjectLines(subjects, lesson);
      button.append(subjects);

      if (status === 'current') {
        const aside = el('span', 'lesson__aside');
        aside.append(el('span', 'lesson__state', t('now')));
        button.append(aside);
      } else if (status === 'future') {
        const aside = el('span', 'lesson__aside');
        const hint = el('span', 'lesson__hint');
        hint.append(icon('clock'));
        aside.append(hint);
        button.append(aside);
        if (times) {
          button.addEventListener('click', function () {
            openLessonModal({
              lesson: lesson,
              times: times,
              date: selectedDate,
              dayKey: state.day,
              classInfo: classInfo
            });
          });
        }
      }

      item.append(button);
      fragment.append(item);
    });

    dom.lessonsList.replaceChildren(fragment);

    if (isToday) renderLessonStatus(lessons, shift, selectedDate, now);
    else {
      dom.lessonStatus.hidden = true;
      dom.lessonStatus.removeAttribute('data-tone');
    }

    if (focusedNumber) {
      const restored = dom.lessonsList.querySelector(
        '.lesson[data-n="' + focusedNumber + '"] .lesson__btn:not(:disabled)'
      );
      if (restored) restored.focus({ preventScroll: true });
    }
  }

  function renderLessonStatus(lessons, shift, date, now) {
    if (!lessons.length) {
      setStatus('done', t('today'), t('statusNoLessons'), '');
      return;
    }

    const timed = lessons.map(function (lesson) {
      const times = getLessonTimes(shift, lesson.n);
      return {
        lesson: lesson,
        times: times,
        start: times ? atDate(date, times.start) : null,
        end: times ? atDate(date, times.end) : null
      };
    }).filter(function (item) {
      return item.start && item.end;
    }).sort(function (a, b) {
      return a.start - b.start;
    });

    if (!timed.length) {
      setStatus('done', t('today'), t('statusNoLessons'), '');
      return;
    }

    const current = timed.find(function (item) {
      return now >= item.start && now < item.end;
    });

    if (current) {
      setStatus(
        'live',
        t('statusNow'),
        subjectSummary(current.lesson),
        t('untilBell') + ' ' + formatShortDuration(current.end - now)
      );
      return;
    }

    const next = timed.find(function (item) {
      return item.start > now;
    });

    if (next) {
      const afterLesson = timed.some(function (item) {
        return item.end <= now;
      });
      setStatus(
        'next',
        afterLesson ? t('statusBreak') : t('statusNext'),
        afterLesson
          ? t('statusNext') + ': ' + subjectSummary(next.lesson)
          : subjectSummary(next.lesson),
        (afterLesson ? t('untilBell') : t('inTime')) + ' ' + formatShortDuration(next.start - now)
      );
      return;
    }

    setStatus('done', t('today'), t('statusDone'), '');
  }

  function setStatus(tone, label, main, extra) {
    dom.lessonStatus.hidden = false;
    dom.lessonStatus.dataset.tone = tone;
    dom.statusLabel.textContent = label;
    dom.statusMain.textContent = main;
    dom.statusExtra.textContent = extra || '';
  }

  /* ---------- Модальное окно с обратным отсчётом ---------- */

  function openLessonModal(context) {
    closeMenu(false);
    state.modal = {
      lesson: context.lesson,
      times: context.times,
      date: context.date,
      dayKey: context.dayKey,
      classInfo: context.classInfo,
      trigger: document.activeElement
    };
    dom.modal.hidden = false;
    document.body.classList.add('modal-open');
    updateModal();
    dom.countdownClose.focus({ preventScroll: true });
  }

  function closeModal(restoreFocus) {
    if (!state.modal) return;
    const context = state.modal;
    state.modal = null;
    dom.modal.hidden = true;
    document.body.classList.remove('modal-open');

    if (restoreFocus !== false) {
      let target = context.trigger;
      if (!target || !target.isConnected) {
        target = dom.lessonsList.querySelector(
          '.lesson[data-n="' + context.lesson.n + '"] .lesson__btn:not(:disabled)'
        );
      }
      if (target && target.isConnected) target.focus({ preventScroll: true });
    }
  }

  function updateModal() {
    if (!state.modal || dom.modal.hidden) return;
    const context = state.modal;
    const now = new Date();
    const start = atDate(context.date, context.times.start);
    const end = atDate(context.date, context.times.end);

    dom.countdownSubject.replaceChildren();
    fillSubjectLines(dom.countdownSubject, context.lesson);

    const meta = [];
    if (context.classInfo) meta.push(context.classInfo.id + ' ' + t('classWord'));
    meta.push((I18N.days[state.lang][context.dayKey] || '') + ', ' + formatDate(context.date));
    meta.push(context.lesson.n + ' ' + t('lessonWord'));
    meta.push(context.times.start + '–' + context.times.end);
    dom.countdownMeta.textContent = meta.filter(Boolean).join(' · ');

    if (now < start) {
      dom.countdownTitle.textContent = t('lessonStartsIn');
      dom.countdownValue.textContent = formatCountdown(start - now);
      return;
    }

    if (now < end) {
      dom.countdownTitle.textContent = t('lessonNow');
      dom.countdownValue.textContent = formatCountdown(end - now);
      return;
    }

    dom.countdownTitle.textContent = t('lessonFinished');
    dom.countdownValue.textContent = '—';
  }

  /* ---------- Звонки ---------- */

  function renderBells() {
    if (!state.loaded) return;

    const bells = state.data.bells;
    const actualToday = todayKey();
    const schoolToday = isSchoolDay(actualToday);
    const todayVariant = schoolToday ? getBellVariant(actualToday) : null;
    const variant = bells[state.bellsVariant] || bells.regular;
    const live = Boolean(todayVariant && state.bellsVariant === todayVariant);
    const now = new Date();

    const focusedVariant = dom.bellToggle.contains(document.activeElement)
      ? document.activeElement.dataset.bellsVariant
      : null;

    const toggleFragment = document.createDocumentFragment();
    ['regular', 'thursday'].forEach(function (key) {
      const button = el('button', 'segmented__btn');
      button.type = 'button';
      button.dataset.bellsVariant = key;
      const active = key === state.bellsVariant;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');

      if (todayVariant === key) {
        const dot = el('span', 'bell-toggle__dot');
        dot.setAttribute('aria-hidden', 'true');
        button.append(dot);
      }
      button.append(el('span', '', loc(bells[key].label) || key));
      toggleFragment.append(button);
    });
    dom.bellToggle.replaceChildren(toggleFragment);

    if (focusedVariant) {
      const restored = dom.bellToggle.querySelector('[data-bells-variant="' + focusedVariant + '"]');
      if (restored) restored.focus({ preventScroll: true });
    }

    dom.bellNote.hidden = false;
    if (!schoolToday) {
      dom.bellNote.textContent = t('noSchoolToday');
    } else if (live) {
      dom.bellNote.textContent = t('todayThisBell');
    } else {
      dom.bellNote.textContent = t('todayOtherBell');
    }

    const shiftsFragment = document.createDocumentFragment();
    variant.shifts.forEach(function (shift) {
      const card = el('article', 'shift');
      card.dataset.shift = shift.id;

      const head = el('div', 'shift__head');
      const titleWrap = el('div');
      const title = el('h2', 'shift__title', loc(shift.title));
      const note = el('p', 'shift__note', loc(shift.note));
      titleWrap.append(title, note);
      const count = el(
        'span',
        'shift__count',
        shift.lessons.length + ' ' + plural(shift.lessons.length, t('lessonsForms'))
      );
      head.append(titleWrap, count);
      card.append(head);

      if (shift.gym) {
        const gym = el('div', 'gym');
        gym.dataset.status = 'future';
        if (live) {
          const gymStart = atDate(now, shift.gym.start);
          const gymEnd = atDate(now, shift.gym.end);
          if (now >= gymEnd) gym.dataset.status = 'past';
          else if (now >= gymStart) gym.dataset.status = 'current';
        }
        gym.append(icon('bell', 'icon gym__icon'));
        gym.append(el('span', '', t('gym')));
        gym.append(el('span', 'gym__time', shift.gym.start + '–' + shift.gym.end));
        if (gym.dataset.status === 'current') {
          gym.append(el('span', 'gym__state', t('now')));
        }
        card.append(gym);
      }

      const list = el('ul', 'bell-list');
      shift.lessons.forEach(function (item, index) {
        const row = el('li', 'bell');
        row.dataset.status = 'future';

        if (live) {
          const start = atDate(now, item.start);
          const end = atDate(now, item.end);
          if (now >= end) row.dataset.status = 'past';
          else if (now >= start) row.dataset.status = 'current';
        }
        row.classList.toggle('is-past', row.dataset.status === 'past');
        row.classList.toggle('is-current', row.dataset.status === 'current');

        row.append(el('span', 'bell__num', String(item.n)));
        const time = el('span', 'bell__time');
        time.append(document.createTextNode(item.start));
        time.append(el('span', '', '–'));
        time.append(document.createTextNode(item.end));
        row.append(time);
        if (row.dataset.status === 'current') {
          row.append(el('span', 'bell__state', t('now')));
        }
        list.append(row);

        const next = shift.lessons[index + 1];
        if (!next) return;
        const gap = timeToMinutes(next.start) - timeToMinutes(item.end);
        if (!gap || gap <= 0) return;

        const breakRow = el('li', 'bell-break');
        breakRow.dataset.status = 'future';
        if (live) {
          const breakStart = atDate(now, item.end);
          const breakEnd = atDate(now, next.start);
          if (now >= breakEnd) breakRow.dataset.status = 'past';
          else if (now >= breakStart) breakRow.dataset.status = 'current';
        }
        breakRow.classList.toggle('is-past', breakRow.dataset.status === 'past');
        breakRow.classList.toggle('is-current', breakRow.dataset.status === 'current');
        breakRow.append(el('span', '', t('breakWord') + ' ' + gap + ' ' + plural(gap, t('minutesForms'))));
        if (breakRow.dataset.status === 'current') {
          const breakEnd = atDate(now, next.start);
          breakRow.append(
            el('span', 'bell-break__now', t('untilBell') + ' ' + formatShortDuration(breakEnd - now))
          );
        }
        list.append(breakRow);
      });

      card.append(list);
      shiftsFragment.append(card);
    });

    dom.shifts.replaceChildren(shiftsFragment);
  }

  /* ---------- Меню ---------- */

  function openMenu() {
    if (state.menuOpen) return;
    state.menuOpen = true;
    state.menuTrigger = document.activeElement;
    dom.menuPanel.hidden = false;
    dom.menuBackdrop.hidden = false;
    dom.menuButton.setAttribute('aria-expanded', 'true');
    document.body.classList.add('menu-open');
    dom.menuClose.focus({ preventScroll: true });
  }

  function closeMenu(restoreFocus) {
    if (!state.menuOpen) return;
    state.menuOpen = false;
    dom.menuPanel.hidden = true;
    dom.menuBackdrop.hidden = true;
    dom.menuButton.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('menu-open');
    if (restoreFocus && state.menuTrigger && state.menuTrigger.isConnected) {
      state.menuTrigger.focus({ preventScroll: true });
    }
    state.menuTrigger = null;
  }

  function getFocusable(container) {
    return Array.prototype.slice.call(container.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(function (node) {
      return !node.hidden && node.offsetParent !== null;
    });
  }

  function trapFocus(event) {
    if (event.key !== 'Tab') return;

    let container = null;
    if (state.modal) container = dom.modal.querySelector('.modal__dialog');
    else if (state.menuOpen) container = dom.menuPanel;
    if (!container) return;

    const focusable = getFocusable(container);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey) {
      if (document.activeElement === first || !container.contains(document.activeElement)) {
        event.preventDefault();
        last.focus();
      }
    } else if (document.activeElement === last || !container.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
    }
  }

  function handleKeydown(event) {
    if (event.key === 'Escape') {
      if (state.modal) {
        event.preventDefault();
        closeModal(true);
        return;
      }
      if (state.menuOpen) {
        event.preventDefault();
        closeMenu(true);
        return;
      }
    }
    trapFocus(event);
  }

  /* ---------- Инициализация ---------- */

  function cacheDom() {
    [
      'brand-sub', 'school-link', 'menu-button', 'menu-panel', 'menu-close', 'menu-backdrop',
      'menu-links-school', 'menu-links-teachers', 'footer-copy', 'footer-school-link',
      'error', 'error-message', 'error-hint', 'loader', 'view-lessons', 'view-bells',
      'lesson-eyebrow', 'day-title', 'day-date', 'today-chip', 'lesson-status', 'status-label',
      'status-main', 'status-extra', 'class-select', 'shift-hint', 'day-picker', 'period-note',
      'lesson-count', 'shift-badge', 'lessons-list', 'lessons-empty', 'bells-period',
      'bell-toggle', 'bell-note', 'shifts', 'countdown-modal', 'modal-backdrop',
      'countdown-close', 'countdown-title', 'countdown-value', 'countdown-subject', 'countdown-meta'
    ].forEach(function (id) {
      const key = id.replace(/-([a-z])/g, function (_, letter) { return letter.toUpperCase(); });
      dom[key] = document.getElementById(id);
    });

    dom.modal = dom.countdownModal;
  }

  function initState() {
    const storedLang = safeStorageGet(STORAGE.lang);
    const storedTheme = safeStorageGet(STORAGE.theme);
    const storedClass = safeStorageGet(STORAGE.classId);
    const storedDay = safeStorageGet(STORAGE.day);

    state.lang = storedLang === 'be' ? 'be' : 'ru';
    state.theme = storedTheme === 'dark' ? 'dark' : 'light';
    state.classId = storedClass || null;
    state.day = DAY_ORDER.indexOf(storedDay) !== -1
      ? storedDay
      : (isSchoolDay(todayKey()) ? todayKey() : 'mon');
    state.bellsVariant = todayKey() === 'thu' ? 'thursday' : 'regular';

    normalizeHash();
    state.route = routeFromHash();
  }

  function bindEvents() {
    window.addEventListener('hashchange', handleHashChange);

    dom.classSelect.addEventListener('change', function () {
      selectClass(dom.classSelect.value);
    });

    dom.dayPicker.addEventListener('click', function (event) {
      const button = event.target.closest('[data-day]');
      if (button) selectDay(button.dataset.day);
    });

    dom.bellToggle.addEventListener('click', function (event) {
      const button = event.target.closest('[data-bells-variant]');
      if (!button) return;
      state.bellsVariant = button.dataset.bellsVariant;
      renderBells();
    });

    document.querySelectorAll('[data-theme-set]').forEach(function (button) {
      button.addEventListener('click', function () {
        applyTheme(button.dataset.themeSet, true);
      });
    });

    document.querySelectorAll('[data-lang-set]').forEach(function (button) {
      button.addEventListener('click', function () {
        setLanguage(button.dataset.langSet);
      });
    });

    dom.menuButton.addEventListener('click', function () {
      if (state.menuOpen) closeMenu(true);
      else openMenu();
    });
    dom.menuClose.addEventListener('click', function () {
      closeMenu(true);
    });
    dom.menuBackdrop.addEventListener('click', function () {
      closeMenu(false);
    });

    dom.countdownClose.addEventListener('click', function () {
      closeModal(true);
    });
    dom.modalBackdrop.addEventListener('click', function () {
      closeModal(true);
    });

    document.addEventListener('click', function (event) {
      if (state.menuOpen && !event.target.closest('.menu-wrap') && !event.target.closest('#menu-backdrop')) {
        closeMenu(false);
      }
      if (event.target.closest('#menu-panel a')) closeMenu(false);
    });

    document.addEventListener('keydown', handleKeydown);

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && state.loaded) {
        renderActiveView();
        updateModal();
      }
    });
  }

  function init() {
    cacheDom();
    initState();
    applyTheme(state.theme, false);
    applyStaticText();
    bindEvents();
    applyRoute({ closeMenu: false });
    loadData();
  }

  init();
})();
