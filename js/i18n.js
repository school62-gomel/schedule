/* Тексты интерфейса и названия дней/месяцев. */
(function () {
  'use strict';

  const strings = {
    ru: {
      brand: 'Расписание',
      tabBells: 'Расписание звонков',
      tabBellsShort: 'Звонки',
      tabLessons: 'Расписание уроков',
      tabLessonsShort: 'Уроки',
      pageTitleLessons: 'Расписание уроков — Средняя школа № 62',
      pageTitleBells: 'Расписание звонков — Средняя школа № 62',

      menu: 'Меню',
      menuTitle: 'Меню',
      menuAria: 'Открыть меню',
      closeMenu: 'Закрыть меню',
      backToSchool: 'Вернуться на сайт школы',
      backToSchoolShort: 'На сайт школы',

      menuSections: 'Разделы',
      theme: 'Тема',
      themeLight: 'Светлая',
      themeDark: 'Тёмная',
      themeAria: 'Цветовая тема',
      language: 'Язык',
      langRu: 'Русский',
      langBe: 'Беларуская',
      langAria: 'Язык сайта',
      menuSchool: 'Ссылки школы',
      menuTeachers: 'Для педагогов',
      menuTeachersNote: 'Эти ссылки в первую очередь для учителей',
      linkMissing: 'ссылка не указана',
      openExternal: 'Открыть в новой вкладке',
      skipToContent: 'Перейти к содержанию',

      classWord: 'класс',
      classLabel: 'Класс',
      classesJunior: '1–4 классы',
      classesSenior: '5–11 классы',
      selectClassAria: 'Выберите класс',
      dayLabel: 'День недели',
      dayPickerAria: 'Выберите день недели',
      bellToggleAria: 'Выберите вариант расписания звонков',

      today: 'Сегодня',
      now: 'Сейчас',
      statusNow: 'Сейчас идёт',
      statusNext: 'Следующий урок',
      statusBreak: 'Перерыв',
      statusDone: 'На сегодня уроки закончились',
      statusNoLessons: 'На сегодня уроков нет',
      untilBell: 'до звонка',
      inTime: 'через',
      minutesShort: 'мин',
      hoursShort: 'ч',
      daysShort: 'д',
      lessThanMinute: '<1 минуты',
      lessThanMinuteShort: '<1 мин',
      minutesForms: ['минута', 'минуты', 'минут'],

      lessonStartsIn: 'До начала урока',
      lessonNow: 'Урок идёт сейчас',
      lessonFinished: 'Урок завершён',
      lessonWillStart: 'Урок начнётся',
      lessonWord: 'урок',
      lessonsForms: ['урок', 'урока', 'уроков'],
      cabinet: 'каб.',
      groupShort: 'гр.',

      bellsTitle: 'Расписание звонков',
      bellsLead: 'Две смены и перемены между уроками. В четверг звонки сдвинуты.',
      lessonsTitle: 'Расписание уроков',
      gym: 'Утренняя гимнастика',
      breakWord: 'Перерыв',
      breakNow: 'Сейчас перерыв',
      todayOtherBell: 'Сегодня действует другое расписание звонков',
      todayThisBell: 'Сегодня действует это расписание',
      noSchoolToday: 'Сегодня занятий нет — расписание показано для справки',
      bellTodayMark: 'сегодня',

      emptyTitle: 'На этот день уроков нет',
      emptyText: 'Выберите другой день или класс.',

      loading: 'Загружаем расписание…',
      errorTitle: 'Не удалось загрузить расписание',
      errorText: 'Не удалось загрузить данные расписания.',
      errorHint: 'Проверьте, что рядом с index.html есть папка data с файлом data.js.',
      close: 'Закрыть',
      footerData: 'Данные: расписание школы',
      schoolSite: 'Сайт школы'
    },

    be: {
      brand: 'Расклад',
      tabBells: 'Расклад званкоў',
      tabBellsShort: 'Званкі',
      tabLessons: 'Расклад урокаў',
      tabLessonsShort: 'Урокі',
      pageTitleLessons: 'Расклад урокаў — Сярэдняя школа № 62',
      pageTitleBells: 'Расклад званкоў — Сярэдняя школа № 62',

      menu: 'Меню',
      menuTitle: 'Меню',
      menuAria: 'Адкрыць меню',
      closeMenu: 'Закрыць меню',
      backToSchool: 'Вярнуцца на сайт школы',
      backToSchoolShort: 'На сайт школы',

      menuSections: 'Раздзелы',
      theme: 'Тэма',
      themeLight: 'Светлая',
      themeDark: 'Цёмная',
      themeAria: 'Колеравая тэма',
      language: 'Мова',
      langRu: 'Руская',
      langBe: 'Беларуская',
      langAria: 'Мова сайта',
      menuSchool: 'Спасылкі школы',
      menuTeachers: 'Для настаўнікаў',
      menuTeachersNote: 'Гэтыя спасылкі ў першую чаргу для настаўнікаў',
      linkMissing: 'спасылка не паказана',
      openExternal: 'Адкрыць у новай укладцы',
      skipToContent: 'Перайсці да змесціва',

      classWord: 'клас',
      classLabel: 'Клас',
      classesJunior: '1–4 класы',
      classesSenior: '5–11 класы',
      selectClassAria: 'Выберыце клас',
      dayLabel: 'Дзень тыдня',
      dayPickerAria: 'Выберыце дзень тыдня',
      bellToggleAria: 'Выберыце варыянт раскладу званкоў',

      today: 'Сёння',
      now: 'Зараз',
      statusNow: 'Зараз ідзе',
      statusNext: 'Наступны ўрок',
      statusBreak: 'Перапынак',
      statusDone: 'На сёння ўрокі скончыліся',
      statusNoLessons: 'На сёння ўрокаў няма',
      untilBell: 'да званка',
      inTime: 'праз',
      minutesShort: 'хв',
      hoursShort: 'г',
      daysShort: 'д',
      lessThanMinute: '<1 хвіліны',
      lessThanMinuteShort: '<1 хв',
      minutesForms: ['хвіліна', 'хвіліны', 'хвілін'],

      lessonStartsIn: 'Да пачатку ўрока',
      lessonNow: 'Урок ідзе зараз',
      lessonFinished: 'Урок скончаны',
      lessonWillStart: 'Урок пачнецца',
      lessonWord: 'урок',
      lessonsForms: ['урок', 'урокі', 'урокаў'],
      cabinet: 'каб.',
      groupShort: 'гр.',

      bellsTitle: 'Расклад званкоў',
      bellsLead: 'Дзве змены і перапынкі паміж урокамі. У чацвер званкі зсунутыя.',
      lessonsTitle: 'Расклад урокаў',
      gym: 'Ранішняя гімнастыка',
      breakWord: 'Перапынак',
      breakNow: 'Зараз перапынак',
      todayOtherBell: 'Сёння дзейнічае іншы расклад званкоў',
      todayThisBell: 'Сёння дзейнічае гэты расклад',
      noSchoolToday: 'Сёння заняткаў няма — расклад паказаны для даведкі',
      bellTodayMark: 'сёння',

      emptyTitle: 'На гэты дзень урокаў няма',
      emptyText: 'Выберыце іншы дзень або клас.',

      loading: 'Загружаем расклад…',
      errorTitle: 'Не атрымалася загрузіць расклад',
      errorText: 'Не атрымалася загрузіць даныя раскладу.',
      errorHint: 'Праверце, што побач з index.html ёсць папка data з файлам data.js.',
      close: 'Закрыць',
      footerData: 'Даныя: расклад школы',
      schoolSite: 'Сайт школы'
    }
  };

  const months = {
    ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
    be: ['студзеня', 'лютага', 'сакавіка', 'красавіка', 'мая', 'чэрвеня', 'ліпеня', 'жніўня', 'верасня', 'кастрычніка', 'лістапада', 'снежня']
  };

  const days = {
    ru: {
      mon: 'Понедельник', tue: 'Вторник', wed: 'Среда',
      thu: 'Четверг', fri: 'Пятница', sat: 'Суббота', sun: 'Воскресенье'
    },
    be: {
      mon: 'Панядзелак', tue: 'Аўторак', wed: 'Серада',
      thu: 'Чацвер', fri: 'Пятніца', sat: 'Субота', sun: 'Нядзеля'
    }
  };

  const daysShort = {
    ru: { mon: 'Пн', tue: 'Вт', wed: 'Ср', thu: 'Чт', fri: 'Пт', sat: 'Сб', sun: 'Вс' },
    be: { mon: 'Пн', tue: 'Аў', wed: 'Ср', thu: 'Чц', fri: 'Пт', sat: 'Сб', sun: 'Нд' }
  };

  function plural(count, forms) {
    const abs = Math.abs(count) % 100;
    const last = abs % 10;
    if (abs > 10 && abs < 20) return forms[2];
    if (last === 1) return forms[0];
    if (last >= 2 && last <= 4) return forms[1];
    return forms[2];
  }

  window.I18N = { strings: strings, months: months, days: days, daysShort: daysShort, plural: plural };
})();
