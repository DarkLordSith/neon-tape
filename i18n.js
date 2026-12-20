// Словари интерфейса (RU/EN). Подключается до app.js; какой язык включить, решает app.js (prefs.lang).
// Ключи в ru и en должны совпадать. Параметры подставляются на место {имя}.
// Строки с <b> выводятся через innerHTML — в них только наш текст и числа.
(() => {
  const DICTIONARIES = {
    ru: {
      'app.title': 'Неоновая кассета',
      'lang.label': 'Язык интерфейса',

      'cassette.label': 'Кассета',
      'cassette.button': '⏏\uFE0E КАССЕТА',
      'cassette.change': 'Сменить кассету (E)',
      'shelf.label': 'Выбор кассеты',
      'shelf.item': 'Кассета SIDE {badge}: {sub}',
      'shelf.prev': 'Предыдущая кассета (←)',
      'shelf.next': 'Следующая кассета (→)',
      'shelf.insert': 'Вставить',
      'shelf.cancel': 'Отмена',

      'lcd.shiftTitle': 'Смена 8 часов, деление — 30 минут',
      'lcd.h0': '0ч',
      'lcd.h2': '2ч',
      'lcd.h4': '4ч',
      'lcd.h6': '6ч',
      'lcd.h8': '8ч',
      'lcd.focus': 'ФОКУС',
      'lcd.pauses': 'ПАУЗЫ',
      'lcd.breaks': 'ПЕРЕРЫВЫ',
      'lcd.pausesValue': '{count} · {minutes}м',

      'keys.prev': 'Предыдущий трек',
      'keys.next': 'Следующий трек',
      'keys.play': 'Играть',
      'keys.pause': 'Пауза',
      'keys.callLabel': 'Созвон: заглушить музыку (M)',
      'keys.callTitle': 'Созвон: музыка молчит, смена идёт (M)',
      'keys.call': 'Созвон',
      'keys.break': 'ПЕРЕРЫВ',
      'keys.endBreak': 'ЗАКОНЧИТЬ',

      'sound.button': 'Звук',
      'sound.open': 'Настройки звука',
      'sound.close': 'Закрыть настройки звука',
      'sound.title': 'Звук',
      'sound.density': 'Плотность',
      'sound.energy': 'Энергия',
      'sound.drums': 'Ударные',
      'sound.drumsOn': 'ВКЛ',
      'sound.drumsOff': 'ВЫКЛ',
      'sound.drumsNone': 'НЕТ УДАРНЫХ',
      'sound.eq': 'Эквалайзер',
      'sound.eqLow': 'Низ · 120 Гц',
      'sound.eqMid': 'Середина · 1 кГц',
      'sound.eqHigh': 'Верх · 5 кГц',
      'sound.warm': 'ТЁПЛЫЙ',
      'sound.clear': 'ЯСНЫЙ',
      'sound.flat': 'ПЛОСКО',
      'sound.organic': 'Органичность',
      'sound.organicNote': 'Живее и мягче: небольшие неточности игры, акустические тембры. 0% — звук без изменений.',
      'sound.reset': 'Сбросить',
      'unit.db': '{value} дБ',
      'unit.minutes': '{minutes} мин',
      'unit.hoursMinutes': '{hours} ч {minutes} мин',

      'rhythm.label': 'Ритм фокуса: блок/перерыв, минуты',
      'rhythm.info': 'Блок {focus} мин · перерыв {short} мин · каждый {every}-й {long} мин',
      'reset.button': 'Новая смена',
      'reset.confirm': 'Точно? Жми ещё раз',

      'hint.shelf': 'Выбери кассету: <b>←/→</b> и <b>Enter</b> (на телефоне — свайп и тап). <b>Esc</b> — оставить текущую. Таймер смены идёт.',
      'hint.resume': 'Смена на паузе: отработано <b>{time}</b>. Жми PLAY, чтобы продолжить.',
      'hint.start': 'Нажми <b>PLAY</b>, чтобы начать смену. Кассету меняет кнопка <b>⏏\uFE0E КАССЕТА</b>. Музыка генерируется прямо в браузере, без интернета.',
      'hint.ready': 'Перерыв засчитан. Жми <b>PLAY</b>, когда будешь готов.',
      'hint.done': 'Смена закрыта. Завтра начнётся новая автоматически.',
      'hint.break': 'Перерыв: осталось <b>{time}</b>. Отойди от экрана, музыка подождёт.',
      'hint.shortPauses': '<b>{count} коротких пауз</b> за один блок. Фокус рвётся: лучше честный перерыв на 10 минут, чем дёргаться.',
      'hint.pausedLong': 'Пауза {time} — засчитаю как перерыв, когда вернёшься.',
      'hint.paused': 'Пауза {time}. После 5 минут она засчитается как перерыв.',
      'hint.call': '<b>Созвон:</b> музыка на паузе, смена идёт. Выключить — <b>M</b> или ☎. {tail}',
      'hint.callLeft': 'До перерыва {time}.',
      'hint.callOverdue': 'Перерыв просрочен.',
      'hint.playing': 'До перерыва <b>{block}</b>. До конца смены {shift}.',
      'hint.overdue': 'Перерыв просрочен. Глазам и спине он нужнее, чем кажется.',

      'alert.startBreak': 'Начать перерыв',
      'alert.snooze': 'Ещё 10 минут',
      'alert.flow': 'В потоке',
      'alert.breakDue': 'Ты в фокусе {focus}. Время на перерыв {minutes} минут: встань, разомнись, посмотри в окно.',
      'alert.breakDueCeiling': 'Больше двух часов без перерыва: отложить можно только на 10 минут.',
      'alert.shiftDone': 'Восемь часов отработано. Смена закрыта, выключай кассету.',
      'alert.newShift': 'Новая смена',
      'alert.breakEnded': 'Перерыв окончен. Новый блок фокуса — {minutes} минут.',
      'alert.continue': '▶ Продолжить',
      'alert.stretched': 'Блоки у тебя часто растягиваются',
      'alert.early': 'Перерывы ты берёшь раньше напоминания',
      'alert.suggest': '{reason}. Похоже, тебе подходит {target}. Переключить?',
      'alert.suggestYes': 'Да, {target}',
      'alert.suggestNo': 'Оставить {current}',

      'notify.breakTitle': 'Пора сделать перерыв',
      'notify.breakBody': '{minutes} минут: встань, пройдись, посмотри вдаль.',
      'notify.endTitle': 'Перерыв окончен',
      'notify.endBody': 'Возвращайся к работе.',
    },

    en: {
      'app.title': 'Neon Tape',
      'lang.label': 'Interface language',

      'cassette.label': 'Cassette',
      'cassette.button': '⏏\uFE0E TAPE',
      'cassette.change': 'Change cassette (E)',
      'shelf.label': 'Choose a cassette',
      'shelf.item': 'Cassette SIDE {badge}: {sub}',
      'shelf.prev': 'Previous cassette (←)',
      'shelf.next': 'Next cassette (→)',
      'shelf.insert': 'Insert',
      'shelf.cancel': 'Cancel',

      'lcd.shiftTitle': '8-hour shift, one tick is 30 minutes',
      'lcd.h0': '0h',
      'lcd.h2': '2h',
      'lcd.h4': '4h',
      'lcd.h6': '6h',
      'lcd.h8': '8h',
      'lcd.focus': 'FOCUS',
      'lcd.pauses': 'PAUSES',
      'lcd.breaks': 'BREAKS',
      'lcd.pausesValue': '{count} · {minutes}m',

      'keys.prev': 'Previous track',
      'keys.next': 'Next track',
      'keys.play': 'Play',
      'keys.pause': 'Pause',
      'keys.callLabel': 'Call: mute the music (M)',
      'keys.callTitle': 'Call: music is muted, the shift goes on (M)',
      'keys.call': 'Call',
      'keys.break': 'BREAK',
      'keys.endBreak': 'END BREAK',

      'sound.button': 'Sound',
      'sound.open': 'Sound settings',
      'sound.close': 'Close sound settings',
      'sound.title': 'Sound',
      'sound.density': 'Density',
      'sound.energy': 'Energy',
      'sound.drums': 'Drums',
      'sound.drumsOn': 'ON',
      'sound.drumsOff': 'OFF',
      'sound.drumsNone': 'NO DRUMS',
      'sound.eq': 'Equalizer',
      'sound.eqLow': 'Low · 120 Hz',
      'sound.eqMid': 'Mid · 1 kHz',
      'sound.eqHigh': 'High · 5 kHz',
      'sound.warm': 'WARM',
      'sound.clear': 'BRIGHT',
      'sound.flat': 'FLAT',
      'sound.organic': 'Organic feel',
      'sound.organicNote': 'Livelier and softer: slight timing imperfections, acoustic tones. 0% leaves the sound unchanged.',
      'sound.reset': 'Reset',
      'unit.db': '{value} dB',
      'unit.minutes': '{minutes} min',
      'unit.hoursMinutes': '{hours} h {minutes} min',

      'rhythm.label': 'Focus rhythm: block/break, minutes',
      'rhythm.info': 'Block {focus} min · break {short} min · every {every}th {long} min',
      'reset.button': 'New shift',
      'reset.confirm': 'Sure? Tap again',

      'hint.shelf': 'Pick a cassette: <b>←/→</b> and <b>Enter</b> (on a phone, swipe and tap). <b>Esc</b> keeps the current one. The shift timer is running.',
      'hint.resume': 'Shift on hold: <b>{time}</b> done. Press PLAY to continue.',
      'hint.start': 'Press <b>PLAY</b> to start your shift. The <b>⏏\uFE0E TAPE</b> button changes the cassette. Music is generated right in the browser, no internet needed.',
      'hint.ready': 'Break counted. Press <b>PLAY</b> when you are ready.',
      'hint.done': 'Shift complete. A new one starts automatically tomorrow.',
      'hint.break': 'Break: <b>{time}</b> left. Step away from the screen, the music will wait.',
      'hint.shortPauses': '<b>{count} short pauses</b> in one block. Your focus keeps breaking: a real 10-minute break beats fidgeting.',
      'hint.pausedLong': 'Paused {time}. It will count as a break when you come back.',
      'hint.paused': 'Paused {time}. After 5 minutes it counts as a break.',
      'hint.call': '<b>Call:</b> music is paused, the shift goes on. Turn off with <b>M</b> or ☎. {tail}',
      'hint.callLeft': 'Break in {time}.',
      'hint.callOverdue': 'Break is overdue.',
      'hint.playing': 'Break in <b>{block}</b>. Shift ends in {shift}.',
      'hint.overdue': 'Break is overdue. Your eyes and back need it more than you think.',

      'alert.startBreak': 'Start break',
      'alert.snooze': '10 more minutes',
      'alert.flow': 'In the flow',
      'alert.breakDue': 'You have been focused for {focus}. Time for a {minutes}-minute break: stand up, stretch, look out the window.',
      'alert.breakDueCeiling': 'Over two hours without a break: you can only postpone by 10 minutes.',
      'alert.shiftDone': 'Eight hours done. The shift is closed, you can stop the tape.',
      'alert.newShift': 'New shift',
      'alert.breakEnded': 'Break is over. New focus block: {minutes} minutes.',
      'alert.continue': '▶ Continue',
      'alert.stretched': 'Your blocks often run long',
      'alert.early': 'You tend to take breaks before the reminder',
      'alert.suggest': '{reason}. {target} looks like a better fit. Switch?',
      'alert.suggestYes': 'Yes, {target}',
      'alert.suggestNo': 'Keep {current}',

      'notify.breakTitle': 'Time for a break',
      'notify.breakBody': '{minutes} minutes: stand up, walk around, look into the distance.',
      'notify.endTitle': 'Break is over',
      'notify.endBody': 'Back to work.',
    },
  };

  const DEFAULT_LANG = 'ru';
  let lang = DEFAULT_LANG;

  const isSupported = value => Object.prototype.hasOwnProperty.call(DICTIONARIES, value);

  // Сохранённый выбор, а без него (или с неизвестным значением) — по языку браузера.
  function pickLang(saved) {
    if (isSupported(saved)) return saved;
    return String(navigator.language || '').toLowerCase().startsWith('ru') ? 'ru' : 'en';
  }

  function t(key, params = {}) {
    const text = DICTIONARIES[lang][key] ?? DICTIONARIES[DEFAULT_LANG][key] ?? key;
    return text.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match));
  }

  // Атрибут разметки → что в элементе переводим. data-i18n ставим только на элементы без вложенных тегов.
  const STATIC_TARGETS = {
    'data-i18n': (node, text) => { node.textContent = text; },
    'data-i18n-aria-label': (node, text) => node.setAttribute('aria-label', text),
    'data-i18n-title': (node, text) => node.setAttribute('title', text),
  };

  function applyStatic() {
    Object.entries(STATIC_TARGETS).forEach(([attribute, apply]) => {
      document.querySelectorAll(`[${attribute}]`).forEach(node => apply(node, t(node.getAttribute(attribute))));
    });
  }

  function setLang(value) {
    lang = isSupported(value) ? value : DEFAULT_LANG;
    document.documentElement.lang = lang;
    applyStatic();
  }

  window.NeonI18n = { t, setLang, pickLang, getLang: () => lang };
})();
