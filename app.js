(() => {
  /* ================= Конфигурация ================= */

  const MINUTE_MS = 60_000;
  const HOUR_MS = 60 * MINUTE_MS;

  const SHIFT_DURATION_MS = 8 * HOUR_MS;      // длительность смены
  const LONG_PAUSE_MS = 5 * MINUTE_MS;        // пауза такой длины засчитывается как перерыв
  const SNOOZE_MS = 10 * MINUTE_MS;           // «Ещё 10 минут»
  const FLOW_SNOOZE_MS = 25 * MINUTE_MS;      // «В потоке»: откладывает напоминание дольше
  const FLOW_CEILING_MS = 2 * HOUR_MS;        // дольше 2 часов подряд без перерыва «В потоке» недоступно
  const LONG_BREAK_EVERY = 4;                 // каждый 4-й перерыв — длинный

  // Ритм фокуса: блок работы, короткий и длинный перерыв (минуты). По умолчанию 50/10.
  const RHYTHMS = [
    { id: '25-5', focusMin: 25, shortBreakMin: 5, longBreakMin: 10 },
    { id: '50-10', focusMin: 50, shortBreakMin: 10, longBreakMin: 20 },
    { id: '75-15', focusMin: 75, shortBreakMin: 15, longBreakMin: 30 },
    { id: '90-20', focusMin: 90, shortBreakMin: 20, longBreakMin: 40 },
  ];
  const DEFAULT_RHYTHM_ID = '50-10';

  // Предложение ритма (8.3). Для проверки поставь RHYTHM_SUGGEST_MIN_DAYS = 1.
  const RHYTHM_SUGGEST_MIN_DAYS = 3;          // сколько последних дней с данными анализируем
  const RHYTHM_STRETCH_THRESHOLD_MS = 20 * MINUTE_MS;  // блок в среднем растягивается на столько и больше
  const RHYTHM_EARLY_MARGIN_MS = 5 * MINUTE_MS;        // перерыв раньше напоминания минимум на столько — «ранний»
  const RHYTHM_EARLY_SHARE = .5;              // доля ранних блоков для предложения короче
  const RHYTHM_MIN_BLOCK_MS = 10 * MINUTE_MS; // блоки короче в историю не пишем
  const RHYTHM_MIN_EARLY_BLOCKS = 3;
  const RHYTHM_SUGGEST_COOLDOWN_MS = 7 * 24 * HOUR_MS;   // предложение не чаще раза в неделю
  const RHYTHM_DECLINE_MEMORY_MS = 30 * 24 * HOUR_MS;    // отказ от этого же ритма помним
  const RHYTHM_HISTORY_DAYS = 14;

  const STORAGE_KEY = 'neon-tape-v1';
  const STEPS_PER_BAR = 16;

  const CHORD_INTERVALS = {
    maj7: [0, 4, 7, 11, 14],
    min7: [0, 3, 7, 10, 14],
    dom7: [0, 4, 7, 10, 14],
  };
  const SCALE_INTERVALS = {
    maj: [0, 2, 4, 7, 9],
    min: [0, 3, 5, 7, 10],
  };

  // Степень аккорда (в полутонах от тоники) и его качество для каждого такта прогрессии.
  const RAW_TRACKS = [
    {
      name: 'NEON RAIN',
      bpm: 72,
      rootNote: 50,
      keyLabel: 'D MAJ',
      scaleMode: 'maj',
      swingAmount: .18,
      chordProgression: [[0, 'maj7'], [9, 'min7'], [2, 'min7'], [7, 'dom7']],
      kickSteps: [0, 7, 10],
      bassSteps: [0, 7, 10],
      leadDensity: .16,
    },
    {
      name: 'CHROME DISTRICT',
      bpm: 80,
      rootNote: 57,
      keyLabel: 'A MIN',
      scaleMode: 'min',
      swingAmount: .12,
      chordProgression: [[0, 'min7'], [5, 'min7'], [8, 'maj7'], [7, 'dom7']],
      kickSteps: [0, 6, 10],
      bassSteps: [0, 6, 10, 14],
      leadDensity: .12,
    },
    {
      name: 'NIGHT MARKET',
      bpm: 68,
      rootNote: 53,
      keyLabel: 'F MAJ',
      scaleMode: 'maj',
      swingAmount: .22,
      chordProgression: [[0, 'maj7'], [2, 'min7'], [4, 'min7'], [5, 'maj7']],
      kickSteps: [0, 10],
      bassSteps: [0, 10],
      leadDensity: .2,
    },
    {
      name: 'SYNTH SPRAWL',
      bpm: 76,
      rootNote: 52,
      keyLabel: 'E MIN',
      scaleMode: 'min',
      swingAmount: .15,
      chordProgression: [[0, 'min7'], [3, 'maj7'], [10, 'dom7'], [5, 'min7']],
      kickSteps: [0, 3, 8, 11],
      bassSteps: [0, 3, 8, 11],
      leadDensity: .14,
    },
    {
      name: 'LOW BATTERY',
      bpm: 70,
      rootNote: 48,
      keyLabel: 'C MAJ',
      scaleMode: 'maj',
      swingAmount: .2,
      chordProgression: [[5, 'maj7'], [4, 'min7'], [2, 'min7'], [0, 'maj7']],
      kickSteps: [0, 7, 9],
      bassSteps: [0, 7, 9],
      leadDensity: .18,
    },
    {
      name: 'AFTER HOURS',
      bpm: 74,
      rootNote: 55,
      keyLabel: 'G MIN',
      scaleMode: 'min',
      swingAmount: .16,
      chordProgression: [[0, 'min7'], [8, 'maj7'], [3, 'maj7'], [7, 'min7']],
      kickSteps: [0, 10, 13],
      bassSteps: [0, 10, 13],
      leadDensity: .15,
    },
  ];

  // Дополняем трек расчётными полями: длина такта, количество тактов/шагов, длительность в секундах.
  function withDerivedTiming(track) {
    const barDurationSeconds = 240 / track.bpm;
    const barCount = Math.max(32, Math.round(200 / barDurationSeconds / 4) * 4);
    return {
      ...track,
      barCount,
      stepCount: barCount * STEPS_PER_BAR,
      lengthSeconds: barCount * barDurationSeconds,
    };
  }


  /*
   * SIDE B: 8/16-битный индастриал. Все риффы и мотивы — собственные.
   * Нотные массивы — по 1/16-шагу; число — полутоны от тоники такта, null — пауза.
   *   bars  — тоника каждого такта (полутоны от rootNote), цикл из 8 тактов
   *   riff  — «чугги» палм-мьюта на 16 шагов такта (0 — тоника, 1 — b2, 6 — b5, 10 — b7)
   *   arp   — арпеджио, индекс = шаг такта по модулю длины
   *   lead  — мотив на 2 такта (32 шага), звучит на 3-й и 4-й секции из 8 тактов
   */
  const CHIP_BARS = {
    drop:   [0, 0, 0, 0, 1, 1, -2, -2],
    climb:  [0, 0, -4, -4, -2, -2, 0, 0],
    steps:  [0, 0, 3, 3, 5, 5, -2, -2],
    rocker: [0, 1, 0, 1, 0, -2, -4, -2],
  };
  const CHIP_RIFFS = {
    a: [0, 0, null, 0, null, 0, 0, null, 0, 0, null, 0, 3, null, 1, null],
    b: [0, null, 0, null, 0, 0, null, 6, 0, null, 0, null, 0, 0, 10, null],
    c: [0, 0, 0, null, 0, 0, 0, null, 0, 0, 0, null, 1, 1, null, 6],
    d: [0, null, null, 0, null, null, 0, null, 0, null, null, 0, null, 10, null, 6],
  };
  const CHIP_ARPS = {
    a: [0, 3, 7, 3, 12, 7, 3, 7],
    b: [0, 7, 12, 7, 3, 10, 7, 3],
    c: [0, 1, 7, 1, 0, 6, 7, 6],
  };
  const CHIP_LEADS = {
    a: [7, null, null, 7, 8, null, 7, null, 3, null, null, 0, null, null, null, null,
        7, null, null, 7, 10, null, 8, null, 7, null, 5, null, 3, null, null, null],
    b: [12, null, 10, null, 8, null, 7, null, null, null, 3, null, 7, null, null, null,
        12, null, 10, null, 8, null, 10, null, 8, null, 7, null, null, null, null, null],
    c: [0, null, 3, null, 7, null, 3, null, 8, null, 7, null, 3, null, 0, null,
        0, null, 3, null, 7, null, 12, null, 10, null, 8, null, 7, null, null, null],
  };

  const CHIP_RAW_TRACKS = [
    { name: 'STAHLWERK',     bpm: 112, rootNote: 40, keyLabel: 'E PHR', bars: CHIP_BARS.drop,   riff: CHIP_RIFFS.a, arp: CHIP_ARPS.a, lead: CHIP_LEADS.a, kickSteps: [0, 4, 8, 12], swingAmount: 0 },
    { name: 'NEONFABRIK',    bpm: 120, rootNote: 43, keyLabel: 'G MIN', bars: CHIP_BARS.climb,  riff: CHIP_RIFFS.b, arp: CHIP_ARPS.b, lead: CHIP_LEADS.b, kickSteps: [0, 4, 8, 12], swingAmount: 0 },
    { name: 'KALTE SCHICHT', bpm: 104, rootNote: 38, keyLabel: 'D PHR', bars: CHIP_BARS.steps,  riff: CHIP_RIFFS.d, arp: CHIP_ARPS.c, lead: CHIP_LEADS.c, kickSteps: [0, 4, 8, 12], swingAmount: 0 },
    { name: 'ROSTSTAUB',     bpm: 116, rootNote: 45, keyLabel: 'A MIN', bars: CHIP_BARS.rocker, riff: CHIP_RIFFS.c, arp: CHIP_ARPS.a, lead: CHIP_LEADS.b, kickSteps: [0, 4, 8, 12], swingAmount: 0 },
    { name: 'FUNKENFLUG',    bpm: 108, rootNote: 41, keyLabel: 'F PHR', bars: CHIP_BARS.climb,  riff: CHIP_RIFFS.a, arp: CHIP_ARPS.b, lead: CHIP_LEADS.c, kickSteps: [0, 4, 8, 12], swingAmount: 0 },
  ];

  /* ---------- SIDE C · AMBIENT: движок lofi без ударных, длинные пэды, редкие ноты ---------- */
  const AMBIENT_RAW_TRACKS = [
    { name: 'SLOW HORIZON',   bpm: 62, rootNote: 50, keyLabel: 'D MAJ', scaleMode: 'maj', swingAmount: 0, chordProgression: [[0, 'maj7'], [5, 'maj7'], [9, 'min7'], [7, 'dom7']], chordBars: 2, padAttack: .9, drums: false, bassSteps: [0], bassLengthSteps: 14, leadDensity: .05 },
    { name: 'GLASS FIELD',    bpm: 66, rootNote: 53, keyLabel: 'F MAJ', scaleMode: 'maj', swingAmount: 0, chordProgression: [[0, 'maj7'], [9, 'min7'], [2, 'min7'], [7, 'dom7']], chordBars: 2, padAttack: 1.1, drums: false, bassSteps: [0], bassLengthSteps: 14, leadDensity: .04 },
    { name: 'TIDAL DRIFT',    bpm: 60, rootNote: 48, keyLabel: 'C MAJ', scaleMode: 'maj', swingAmount: 0, chordProgression: [[0, 'maj7'], [4, 'min7'], [5, 'maj7'], [2, 'min7']], chordBars: 2, padAttack: 1.2, drums: false, bassSteps: [0], bassLengthSteps: 14, leadDensity: .06 },
    { name: 'MOONLIT STATIC', bpm: 64, rootNote: 57, keyLabel: 'A MIN', scaleMode: 'min', swingAmount: 0, chordProgression: [[0, 'min7'], [8, 'maj7'], [5, 'maj7'], [7, 'min7']], chordBars: 2, padAttack: 1, drums: false, bassSteps: [0], bassLengthSteps: 14, leadDensity: .05 },
    { name: 'QUIET ORBIT',    bpm: 70, rootNote: 55, keyLabel: 'G MIN', scaleMode: 'min', swingAmount: 0, chordProgression: [[0, 'min7'], [5, 'min7'], [8, 'maj7'], [3, 'maj7']], chordBars: 2, padAttack: .8, drums: false, bassSteps: [0], bassLengthSteps: 14, leadDensity: .05 },
  ];

  /* ---------- SIDE D · ARCADE: светлый мажорный чиптюн на движке chip (те же pulse/triangle/noise) ----------
   * Все аккорды тактов мажорные, поэтому мотивы строятся от мажорной пентатоники корня такта. */
  const ARCADE_BARS = {
    rise:   [0, 0, 5, 5, 7, 7, 0, 0],
    lift:   [0, 0, -2, -2, 5, 5, 7, 7],
    bounce: [0, 5, 0, 7, 0, 5, 7, 0],
  };
  const ARCADE_RIFFS = {
    a: [0, null, 12, null, 7, null, 12, null, 0, null, 12, null, 7, null, 12, 4],
    b: [0, 12, null, 12, 0, 12, null, 7, 0, 12, null, 12, 7, null, 12, null],
    c: [0, null, 7, null, 12, null, 7, null, 4, null, 7, null, 12, null, 16, null],
  };
  const ARCADE_ARPS = {
    a: [0, 4, 7, 12, 7, 4, 7, 12],
    b: [0, 7, 4, 12, 7, 16, 12, 7],
    c: [12, 7, 4, 0, 4, 7, 12, 16],
  };
  const ARCADE_LEADS = {
    a: [12, null, 16, null, 19, null, 16, null, 14, null, null, null, 12, null, null, null,
        12, null, 16, null, 19, null, 21, null, 19, null, 16, null, null, null, null, null],
    b: [7, null, 12, null, 16, null, 19, null, 21, null, 19, null, 16, null, 12, null,
        14, null, 16, null, 19, null, 16, null, 14, null, 12, null, null, null, null, null],
    c: [19, null, null, 19, 21, null, 19, null, 16, null, 12, null, 16, null, null, null,
        19, null, null, 19, 24, null, 21, null, 19, null, 16, null, 12, null, null, null],
  };
  const ARCADE_STYLE = {
    padIntervals: [12, 16, 19],
    riffDuty: .5,
    riffLevel: .06,
    arpDuty: .25,
    arpLevel: .028,
    bassSteps: [0, 3, 6, 8, 11, 14],
    bassLength: 2,
    metal: false,
    swingAmount: 0,
  };
  const ARCADE_RAW_TRACKS = [
    { name: 'PIXEL SUNRISE', bpm: 128, rootNote: 36, keyLabel: 'C MAJ', bars: ARCADE_BARS.rise,   riff: ARCADE_RIFFS.a, arp: ARCADE_ARPS.a, lead: ARCADE_LEADS.a, kickSteps: [0, 8],        ...ARCADE_STYLE },
    { name: 'COIN RUSH',     bpm: 140, rootNote: 43, keyLabel: 'G MAJ', bars: ARCADE_BARS.lift,   riff: ARCADE_RIFFS.b, arp: ARCADE_ARPS.b, lead: ARCADE_LEADS.c, kickSteps: [0, 4, 8, 12], ...ARCADE_STYLE },
    { name: 'LEVEL UP',      bpm: 132, rootNote: 41, keyLabel: 'F MAJ', bars: ARCADE_BARS.bounce, riff: ARCADE_RIFFS.c, arp: ARCADE_ARPS.c, lead: ARCADE_LEADS.b, kickSteps: [0, 6, 8],     ...ARCADE_STYLE },
    { name: 'BONUS STAGE',   bpm: 124, rootNote: 38, keyLabel: 'D MAJ', bars: ARCADE_BARS.rise,   riff: ARCADE_RIFFS.b, arp: ARCADE_ARPS.a, lead: ARCADE_LEADS.b, kickSteps: [0, 8, 10],    ...ARCADE_STYLE },
    { name: 'HIGH SCORE',    bpm: 136, rootNote: 45, keyLabel: 'A MAJ', bars: ARCADE_BARS.lift,   riff: ARCADE_RIFFS.a, arp: ARCADE_ARPS.b, lead: ARCADE_LEADS.a, kickSteps: [0, 6, 8, 14], ...ARCADE_STYLE },
  ];

  /* ---------- SIDE E · SYNTHWAVE: пилообразные тембры, арпеджио, гейтед-ударные, реверб ----------
   *   chords — [смещение от тоники, 'min' | 'maj'], каждый аккорд держится 2 такта
   *   arp    — индекс тона аккорда [корень, терция, квинта, октава] на каждый из 16 шагов
   *   lead   — мотив на 2 такта, полутоны от тоники (натуральный минор) */
  const SYNTH_CHORDS = {
    a: [[0, 'min'], [8, 'maj'], [3, 'maj'], [10, 'maj']],
    b: [[0, 'min'], [10, 'maj'], [8, 'maj'], [10, 'maj']],
    c: [[0, 'min'], [5, 'min'], [8, 'maj'], [10, 'maj']],
    d: [[8, 'maj'], [10, 'maj'], [0, 'min'], [0, 'min']],
    e: [[0, 'min'], [3, 'maj'], [5, 'min'], [8, 'maj']],
  };
  const SYNTH_ARPS = {
    a: [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 1, 2, 1],
    b: [0, 2, 1, 3, 0, 2, 1, 3, 0, 2, 1, 3, 2, 3, 1, 2],
    c: [3, 2, 1, 0, 1, 2, 3, 2, 3, 2, 1, 0, 1, 2, 3, 1],
  };
  const SYNTH_LEADS = {
    a: [7, null, null, 8, null, 7, null, 3, 5, null, null, null, null, null, null, null,
        7, null, null, 10, null, 8, null, 7, 12, null, null, null, 10, null, null, null],
    b: [12, null, 10, null, 8, null, 7, null, null, null, 5, null, 7, null, null, null,
        12, null, 10, null, 8, null, 10, null, 7, null, null, null, null, null, null, null],
    c: [3, null, 7, null, 10, null, 12, null, 10, null, 7, null, null, null, 5, null,
        3, null, 7, null, 12, null, 15, null, 14, null, 12, null, 10, null, null, null],
  };
  const SYNTH_RAW_TRACKS = [
    { name: 'MIDNIGHT TOLL',  bpm: 100, rootNote: 33, keyLabel: 'A MIN', chords: SYNTH_CHORDS.a, arp: SYNTH_ARPS.a, lead: SYNTH_LEADS.a, kickSteps: [0, 8, 10],    swingAmount: 0 },
    { name: 'CHROME HORIZON', bpm: 110, rootNote: 36, keyLabel: 'C MIN', chords: SYNTH_CHORDS.b, arp: SYNTH_ARPS.b, lead: SYNTH_LEADS.b, kickSteps: [0, 4, 8, 12], swingAmount: 0 },
    { name: 'LASER PALMS',    bpm: 116, rootNote: 38, keyLabel: 'D MIN', chords: SYNTH_CHORDS.c, arp: SYNTH_ARPS.c, lead: SYNTH_LEADS.c, kickSteps: [0, 4, 8, 12], swingAmount: 0 },
    { name: 'TAIL LIGHTS',    bpm: 96,  rootNote: 40, keyLabel: 'E MIN', chords: SYNTH_CHORDS.d, arp: SYNTH_ARPS.a, lead: SYNTH_LEADS.b, kickSteps: [0, 8],        swingAmount: 0 },
    { name: 'GLASS COAST',    bpm: 108, rootNote: 35, keyLabel: 'B MIN', chords: SYNTH_CHORDS.e, arp: SYNTH_ARPS.b, lead: SYNTH_LEADS.c, kickSteps: [0, 6, 8, 14], swingAmount: 0 },
  ];

  /* ---------- SIDE F · DUB TECHNO: аккордовые стабы с эхо, глубокий кик, без мелодии ----------
   *   bars      — смещение корня аккорда (полутоны от тоники) на каждый из 8 тактов
   *   stab      — состав аккорда над тоникой; stabSteps — шаги такта со стабом
   *   cutoffBase/cutoffDepth — фильтр стаба медленно «дышит» от тактов к тактам */
  const DUB_RAW_TRACKS = [
    { name: 'SUBMERGED',     bpm: 120, rootNote: 45, keyLabel: 'A MIN', bars: [0, 0, 0, 0, 0, 0, -2, -2], stab: [0, 3, 7, 10],     stabSteps: [2, 6, 10, 14], cutoffBase: 900,  cutoffDepth: 900,  kickSteps: [0, 4, 8, 12], swingAmount: 0 },
    { name: 'FOG SIGNAL',    bpm: 122, rootNote: 43, keyLabel: 'G MIN', bars: [0, 0, 0, 0, 3, 3, 0, 0],   stab: [0, 3, 7, 10, 14], stabSteps: [6, 14],        cutoffBase: 700,  cutoffDepth: 1100, kickSteps: [0, 4, 8, 12], swingAmount: 0 },
    { name: 'CONCRETE HALL', bpm: 121, rootNote: 41, keyLabel: 'F MIN', bars: [0, 0, -4, -4, 0, 0, 3, 3], stab: [0, 3, 7, 10],     stabSteps: [3, 10],        cutoffBase: 1000, cutoffDepth: 800,  kickSteps: [0, 4, 8, 12], swingAmount: 0 },
    { name: 'WARM STATIC',   bpm: 123, rootNote: 38, keyLabel: 'D MIN', bars: [0, 0, 0, 0, -2, -2, -2, -2], stab: [0, 3, 7, 10, 14], stabSteps: [2, 7, 10],  cutoffBase: 800,  cutoffDepth: 1000, kickSteps: [0, 4, 8, 12], swingAmount: 0 },
    { name: 'DEEP DOCK',     bpm: 124, rootNote: 40, keyLabel: 'E MIN', bars: [0, 0, 0, 0, 5, 5, 0, 0],   stab: [0, 3, 7, 10],     stabSteps: [5, 13],        cutoffBase: 750,  cutoffDepth: 950,  kickSteps: [0, 4, 8, 12], swingAmount: 0 },
  ];

  /* ---------- SIDE G · RAIN ROOM: дождь и гул кафе (фильтрованный шум) + редкие ноты пианино ----------
   *   rainLevel/patterLevel/murmurLevel — громкость слоёв шума; dropChance — шанс капли на каждый 1/16-шаг
   *   pianoDensity — шанс ноты на каждую долю; motif — полутоны от rootNote+12, играются по кругу */
  const RAIN_RAW_TRACKS = [
    { name: 'WINDOW SEAT',  bpm: 60, rootNote: 48, keyLabel: 'C MAJ', swingAmount: 0, rainLevel: .05,  patterLevel: .014, murmurLevel: .012, dropChance: .08, pianoDensity: .16, motif: [0, 4, 7, 9, 7, 4, 2, 0, 4, 7, 12, 9, 7, 4, 2, 4] },
    { name: 'LAST TRAM',    bpm: 56, rootNote: 50, keyLabel: 'D MIN', swingAmount: 0, rainLevel: .065, patterLevel: .02,  murmurLevel: 0,    dropChance: .12, pianoDensity: .12, motif: [0, 3, 7, 10, 7, 5, 3, 0, 5, 7, 10, 12, 10, 7, 3, 5] },
    { name: 'WET ASPHALT',  bpm: 64, rootNote: 53, keyLabel: 'F MAJ', swingAmount: 0, rainLevel: .08,  patterLevel: .026, murmurLevel: 0,    dropChance: .18, pianoDensity: .1,  motif: [7, 4, 2, 0, 2, 4, 7, 9, 4, 2, 0, -3, 0, 2, 4, 2] },
    { name: 'KETTLE HUM',   bpm: 58, rootNote: 55, keyLabel: 'G MAJ', swingAmount: 0, rainLevel: .03,  patterLevel: .01,  murmurLevel: .03,  dropChance: .05, pianoDensity: .14, motif: [0, 2, 4, 7, 4, 2, 0, -3, 2, 4, 7, 9, 7, 4, 2, 0] },
  ];

  // Кассета = данные (треки, движок) + подпись на наклейке. Цвета и шрифт — в style.css по [data-cassette].
  const CASSETTES = [
    { id: 'lofi', badge: 'A', shelfName: 'LOFI SHIFT', sub: 'LOFI · C-60 · TYPE I', engine: 'lofi', tracks: RAW_TRACKS.map(withDerivedTiming) },
    { id: 'industrial', badge: 'B', shelfName: 'INDUSTRIAL', sub: 'INDUSTRIAL · C-60 · TYPE II', engine: 'chip', tracks: CHIP_RAW_TRACKS.map(withDerivedTiming) },
    { id: 'ambient', badge: 'C', shelfName: 'AMBIENT', sub: 'AMBIENT · C-60 · TYPE I', engine: 'lofi', tracks: AMBIENT_RAW_TRACKS.map(withDerivedTiming) },
    { id: 'arcade', badge: 'D', shelfName: 'ARCADE', sub: 'CHIPTUNE · C-60 · TYPE II', engine: 'chip', tracks: ARCADE_RAW_TRACKS.map(withDerivedTiming) },
    { id: 'synthwave', badge: 'E', shelfName: 'SYNTHWAVE', sub: 'SYNTHWAVE · C-90 · TYPE II', engine: 'synth', tracks: SYNTH_RAW_TRACKS.map(withDerivedTiming) },
    { id: 'dubtechno', badge: 'F', shelfName: 'DUB TECHNO', sub: 'DUB TECHNO · C-90 · TYPE IV', engine: 'dub', tracks: DUB_RAW_TRACKS.map(withDerivedTiming) },
    { id: 'rain', badge: 'G', shelfName: 'RAIN ROOM', sub: 'RAIN · C-60 · TYPE I', engine: 'noise', tracks: RAIN_RAW_TRACKS.map(withDerivedTiming) },
  ];

  /* ================= Состояние смены ================= */

  const getTodayDateString = () => new Date().toISOString().slice(0, 10);

  function createFreshState() {
    return {
      day: getTodayDateString(),
      playedMs: 0,
      focusStreakMs: 0,
      pauseCount: 0,
      pauseMs: 0,
      breakCount: 0,
      shortPauseStreak: 0,
      trackIndex: 0,
      step: 0,
      snoozeUntil: 0,
      snoozeCount: 0,           // сколько раз за текущий блок отложено напоминание (для истории ритма)
    };
  }

  function loadState() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
      // Проверяем не только день, но и форму объекта — старые сохранения (до переименования
      // полей) иначе проходят day-проверку и роняют всё дальше на `undefined.bpm` и NaN в LCD.
      if (stored && stored.day === getTodayDateString() && typeof stored.trackIndex === 'number') {
        // Подмешиваем свежие поля: сохранения без новых ключей не ломаются.
        return { ...createFreshState(), ...stored };
      }
    } catch {}
    return createFreshState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }

  /* ================= Настройки (переживают смену дня) ================= */

  const PREFS_KEY = 'neon-tape-prefs';

  function loadPrefs() {
    try {
      const stored = JSON.parse(localStorage.getItem(PREFS_KEY));
      if (stored && typeof stored === 'object') return stored;
    } catch {}
    return {};
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {}
  }

  let prefs = loadPrefs();

  // Словари и t() — в i18n.js. Без сохранённого выбора язык берётся из браузера и в prefs не пишется.
  const { t, setLang, pickLang, getLang } = window.NeonI18n;
  setLang(pickLang(prefs.lang));

  /* ---------- Настройки звука (панель ⚙): хранятся в prefs.sound, всё приводится к допустимому диапазону ---------- */

  const SOUND_DEFAULTS = {
    density: 1,      // множитель шанса лидов и хай-хэтов (1 = как в треке)
    energy: 0,       // сдвиг темпа в BPM
    drums: true,     // ударные вкл/выкл
    eqLow: 0,        // эквалайзер, дБ: низ (lowshelf 120 Гц)
    eqMid: 0,        // середина (peaking 1 кГц)
    eqHigh: 0,       // верх (highshelf 5 кГц)
    organic: 0,      // «Органичность», %: 0 = звук как до этой настройки
  };
  const SOUND_DENSITY_MAX = 1.5;
  const SOUND_ENERGY_MAX_BPM = 10;
  const EQ_MAX_DB = 9;
  const EQ_STEP_DB = .5;
  const ORGANIC_MAX_PERCENT = 100;

  // Нечисло, строка, NaN и ±Infinity из сохранения (ручная правка, чужая версия) заменяем значением по умолчанию.
  function clampNumber(value, min, max, fallback) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
    return Math.min(max, Math.max(min, value));
  }

  const sanitizeEqGain = (value, fallback) => Math.round(clampNumber(value, -EQ_MAX_DB, EQ_MAX_DB, fallback) / EQ_STEP_DB) * EQ_STEP_DB;

  function sanitizeSoundPrefs(raw) {
    const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    return {
      density: Math.round(clampNumber(source.density, 0, SOUND_DENSITY_MAX, SOUND_DEFAULTS.density) * 20) / 20,
      energy: Math.round(clampNumber(source.energy, -SOUND_ENERGY_MAX_BPM, SOUND_ENERGY_MAX_BPM, SOUND_DEFAULTS.energy)),
      drums: typeof source.drums === 'boolean' ? source.drums : SOUND_DEFAULTS.drums,
      eqLow: sanitizeEqGain(source.eqLow, SOUND_DEFAULTS.eqLow),
      eqMid: sanitizeEqGain(source.eqMid, SOUND_DEFAULTS.eqMid),
      eqHigh: sanitizeEqGain(source.eqHigh, SOUND_DEFAULTS.eqHigh),
      organic: Math.round(clampNumber(source.organic, 0, ORGANIC_MAX_PERCENT, SOUND_DEFAULTS.organic)),
    };
  }

  let sound = sanitizeSoundPrefs(prefs.sound);

  function saveSound() {
    prefs.sound = { ...sound };
    savePrefs();
  }

  // Темп трека с учётом ползунка «Энергия»; длительность трека пересчитывается от него же.
  const getTrackBpm = track => track.bpm + sound.energy;
  const getTrackLengthSeconds = track => track.barCount * 240 / getTrackBpm(track);
  // Неизвестный ритм из сохранения (чужая версия, ручная правка) откатываем на 50/10.
  const getRhythm = () => RHYTHMS.find(item => item.id === prefs.rhythmId) || RHYTHMS.find(item => item.id === DEFAULT_RHYTHM_ID);
  const getFocusBlockMs = () => getRhythm().focusMin * MINUTE_MS;
  const getShortBreakMs = () => getRhythm().shortBreakMin * MINUTE_MS;
  const getLongBreakMs = () => getRhythm().longBreakMin * MINUTE_MS;
  const getNextBreakMs = () => ((state.breakCount + 1) % LONG_BREAK_EVERY === 0 ? getLongBreakMs() : getShortBreakMs());
  let cassette = CASSETTES.find(item => item.id === prefs.cassetteId) || CASSETTES[0];
  const getTrack = () => cassette.tracks[state.trackIndex];

  let state = loadState();
  // Сохранённая позиция могла остаться от другой кассеты — не выходим за её треки.
  if (state.trackIndex >= cassette.tracks.length) {
    state.trackIndex = 0;
    state.step = 0;
  }

  // stopped | playing | paused | break | ready | done
  let playbackMode = 'stopped';

  let pauseStartedAt = 0;
  let breakStartedAt = 0;
  let breakEndsAt = 0;
  let activeAlertKind = '';

  /* ================= Аудиодвижок ================= */

  const RAIN_LOOP_SECONDS = 8;
  const REVERB_SECONDS = 1.4;
  const REVERB_SEND_LEVEL = .22;
  const DUB_ECHO_FEEDBACK = .55;   // эхо с обратной связью: не выше .6, иначе уходит в самовозбуждение

  let audioCtx, masterGain, musicBus, tapeToneFilter, eqLowFilter, eqMidFilter, eqHighFilter, eqTrimGain, levelAnalyser, echoDelay, wowFlutterGain, noiseBuffer, rainBuffer, tapeBend;
  let nextStepTime = 0;

  const midiToFrequency = midiNote => 440 * Math.pow(2, (midiNote - 69) / 12);

  /*
   * «Органичность» (ползунок 0…100 %): три независимые группы приёмов, каждую можно выключить в ORGANIC_GROUPS_ENABLED.
   *   human    — очеловечивание: тайминг, громкость, высота, разброс ударов;
   *   soft     — мягкие атаки, «дыхание» фильтра пэдов, шум смычка, pulse-волны с примесью треугольника;
   *   acoustic — акустические тембры синтезом: щипок (Карплус-Стронг), FM-клавиши, щётки, контрабас.
   * Силу каждой группы задаёт профиль кассеты (ORGANIC_PROFILES). При 0 % ни одна из этих функций не вызывает
   * Math.random и не меняет значений, поэтому звук совпадает с версией до этой настройки.
   */
  const ORGANIC_GROUPS_ENABLED = { human: true, soft: true, acoustic: true };
  const ORGANIC_PROFILES = {
    lofi:       { human: 1,   soft: 1,   acoustic: 1 },
    ambient:    { human: 1,   soft: 1,   acoustic: 1 },
    rain:       { human: 1,   soft: 1,   acoustic: 1 },
    dubtechno:  { human: .5,  soft: .4,  acoustic: .2 },
    synthwave:  { human: .4,  soft: .4,  acoustic: .2 },
    arcade:     { human: .3,  soft: .3,  acoustic: .15 },
    industrial: { human: .25, soft: .25, acoustic: .1 },
  };
  const ORGANIC_OFF = { human: 0, soft: 0, acoustic: 0 };
  let organic = ORGANIC_OFF;
  let breathDepthGain;

  const HUMAN_TIMING_MAX_S = .012;      // при 100 % и весе 1
  const HUMAN_LEVEL_SPREAD = .15;
  const HUMAN_DETUNE_CENTS = 8;
  const HUMAN_TONE_SPREAD = .06;        // разброс высоты/частоты ударов
  const HUMAN_WEIGHT = { downbeat: .3, pad: .5, melody: .7, ghost: 1 };   // сильные доли двигаем меньше, «призраков» больше
  const LONG_NOTE_S = .35;
  const SOFT_ATTACK_S = .02;
  const SOFT_PAD_ATTACK_S = .08;
  const SOFT_WAVE_BLEND = .7;           // доля треугольника в pulse-волне при 100 %
  const BREATH_LFO_HZ = .17;
  const BREATH_DEPTH_HZ = 350;
  const BREATH_NOISE_LEVEL = .005;
  const ACOUSTIC_LEAD_SHARE = .85;
  const ACOUSTIC_KEYS_SHARE = .8;
  const ACOUSTIC_BRUSH_SHARE = .9;
  const ACOUSTIC_BASS_SHARE = .9;
  const UPRIGHT_BASS_LEVEL = .2;

  function updateOrganic() {
    const level = sound.organic / ORGANIC_MAX_PERCENT;
    const profile = ORGANIC_PROFILES[cassette.id] || ORGANIC_OFF;
    const scaled = group => (ORGANIC_GROUPS_ENABLED[group] ? level * profile[group] : 0);
    organic = { human: scaled('human'), soft: scaled('soft'), acoustic: scaled('acoustic') };
    if (breathDepthGain) breathDepthGain.gain.setTargetAtTime(organic.soft * BREATH_DEPTH_HZ, audioCtx.currentTime, .1);
  }

  const randomSpread = () => Math.random() * 2 - 1;

  // Группа 1. Каждое отклонение считается от идеальной сетки заново, поэтому дрейф между нотами не накапливается.
  function humanizeTime(time, weight) {
    if (!organic.human) return time;
    return Math.max(time + randomSpread() * HUMAN_TIMING_MAX_S * organic.human * weight, audioCtx.currentTime);
  }
  const humanizeLevel = level => (organic.human ? level * (1 + randomSpread() * HUMAN_LEVEL_SPREAD * organic.human) : level);
  const humanDetuneCents = () => (organic.human ? randomSpread() * HUMAN_DETUNE_CENTS * organic.human : 0);
  const humanTone = () => (organic.human ? 1 + randomSpread() * HUMAN_TONE_SPREAD * organic.human : 1);

  // Группа 2. Медленное «дыхание» частоты среза пэда: общий LFO (breathDepthGain) подключается к фильтру.
  function breatheFilter(filter) {
    if (organic.soft && breathDepthGain) breathDepthGain.connect(filter.frequency);
  }

  // Группа 2. Тихий шум смычка/дыхания под длинной нотой.
  function addBreathNoise(startTime, duration, attackTime, output) {
    if (!organic.soft) return;
    const source = audioCtx.createBufferSource();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();
    source.buffer = noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = 2200;
    filter.Q.value = .8;
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(BREATH_NOISE_LEVEL * organic.soft, startTime + Math.max(attackTime, .3));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + .3);
    source.connect(filter).connect(gain).connect(output);
    source.start(startTime, Math.random() * 1.5);
    source.stop(startTime + duration + .4);
  }

  const EQ_LOW_HZ = 120;
  const EQ_MID_HZ = 1000;
  const EQ_MID_Q = .9;
  const EQ_HIGH_HZ = 5000;
  const EQ_SMOOTH_S = .03;          // постоянная времени сглаживания: ползунок двигается без щелчков
  const EQ_TRIM_PER_DB = .4;        // на каждый дБ подъёма любой полосы общий уровень снижается на 0.4 дБ, чтобы не упираться в компрессор

  // Выставляет усиление полос из sound; на лету — через setTargetAtTime.
  function applyEq(smooth) {
    if (!eqLowFilter) return;
    const now = audioCtx.currentTime;
    const setParam = (param, value) => {
      if (smooth) param.setTargetAtTime(value, now, EQ_SMOOTH_S);
      else param.value = value;
    };
    setParam(eqLowFilter.gain, sound.eqLow);
    setParam(eqMidFilter.gain, sound.eqMid);
    setParam(eqHighFilter.gain, sound.eqHigh);
    const maxBoostDb = Math.max(0, sound.eqLow, sound.eqMid, sound.eqHigh);
    setParam(eqTrimGain.gain, Math.pow(10, -EQ_TRIM_PER_DB * maxBoostDb / 20));
  }

  function initAudioEngine() {
    if (audioCtx) return;

    audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    masterGain = audioCtx.createGain();
    masterGain.gain.value = getVolumeLevel();

    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.ratio.value = 3;
    masterGain.connect(compressor).connect(audioCtx.destination);

    // Общий фильтр нижних частот: у лофи даёт «плёночную» тусклость, у чипа открыт шире (см. buildMusicChain).
    tapeToneFilter = audioCtx.createBiquadFilter();
    tapeToneFilter.type = 'lowpass';

    // Эквалайзер после тон-фильтра: живёт вне шины музыки (buildMusicChain её пересобирает), поэтому смена кассеты его не сбрасывает.
    // VU-метр слушает выход эквалайзера, чтобы показывать то, что реально звучит.
    eqLowFilter = audioCtx.createBiquadFilter();
    eqLowFilter.type = 'lowshelf';
    eqLowFilter.frequency.value = EQ_LOW_HZ;
    eqMidFilter = audioCtx.createBiquadFilter();
    eqMidFilter.type = 'peaking';
    eqMidFilter.frequency.value = EQ_MID_HZ;
    eqMidFilter.Q.value = EQ_MID_Q;
    eqHighFilter = audioCtx.createBiquadFilter();
    eqHighFilter.type = 'highshelf';
    eqHighFilter.frequency.value = EQ_HIGH_HZ;
    eqTrimGain = audioCtx.createGain();
    tapeToneFilter.connect(eqLowFilter).connect(eqMidFilter).connect(eqHighFilter).connect(eqTrimGain).connect(masterGain);
    applyEq(false);

    levelAnalyser = audioCtx.createAnalyser();
    levelAnalyser.fftSize = 512;
    eqTrimGain.connect(levelAnalyser);

    // Медленный LFO даёт эффект «плывущей» высоты тона (wow & flutter) всем голосам, что к нему подключены.
    const wowFlutterLfo = audioCtx.createOscillator();
    wowFlutterLfo.frequency.value = .35;
    wowFlutterGain = audioCtx.createGain();
    wowFlutterGain.gain.value = 7;
    wowFlutterLfo.connect(wowFlutterGain);
    wowFlutterLfo.start();

    // Общий медленный LFO «дыхания» фильтров пэдов (глубина = «Органичность», при 0 % не слышен).
    const breathLfo = audioCtx.createOscillator();
    breathLfo.frequency.value = BREATH_LFO_HZ;
    breathDepthGain = audioCtx.createGain();
    breathDepthGain.gain.value = 0;
    breathLfo.connect(breathDepthGain);
    breathLfo.start();
    updateOrganic();

    // «Тормоз ленты»: один источник смещения высоты в центах, подключается к detune каждого голоса (bendPitch).
    if (audioCtx.createConstantSource) {
      tapeBend = audioCtx.createConstantSource();
      tapeBend.offset.value = 0;
      tapeBend.start();
    }

    noiseBuffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
    const noiseData = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1;

    // Дождю нужен длинный шум без слышимого повтора петли.
    rainBuffer = audioCtx.createBuffer(1, audioCtx.sampleRate * RAIN_LOOP_SECONDS, audioCtx.sampleRate);
    const rainData = rainBuffer.getChannelData(0);
    for (let i = 0; i < rainData.length; i++) rainData[i] = Math.random() * 2 - 1;

    buildMusicChain();
  }

  /*
   * Шина музыки вместе с эхо и шумом плёнки. Пересобирается при смене кассеты: старую шину
   * отключаем целиком, и всё, что уже запланировано на ней (хвосты аккордов, эхо), замолкает
   * разом, а не вылезает после вставки новой кассеты.
   */
  // Параметры шины для каждого движка: тон-фильтр, эхо и дополнительные слои (шипение, дождь, реверб).
  const ENGINE_CHAINS = {
    lofi:  { toneHz: 3800,  echoSeconds: .42, echoFeedback: .33, echoCutoffHz: 1800, hiss: true },
    chip:  { toneHz: 9500,  echoSeconds: .27, echoFeedback: .25, echoCutoffHz: 3200 },
    noise: { toneHz: 7000,  echoSeconds: .5,  echoFeedback: .3,  echoCutoffHz: 2200, rain: true },
    synth: { toneHz: 11000, echoSeconds: .36, echoFeedback: .38, echoCutoffHz: 3600, reverb: true },
    dub:   { toneHz: 6500,  echoSeconds: .38, echoFeedback: DUB_ECHO_FEEDBACK, echoCutoffHz: 1500 },
  };

  let chainSources = [];      // всё, что играет непрерывно на шине (шум, LFO): гасим при пересборке
  let reverbSend, rainLayer;

  // Короткий затухающий шум — «комната» для реверба.
  function createReverbImpulse(seconds) {
    const length = Math.floor(audioCtx.sampleRate * seconds);
    const impulse = audioCtx.createBuffer(2, length, audioCtx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.4);
    }
    return impulse;
  }

  function startChainNoise(buffer, offsetSeconds) {
    const source = audioCtx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.start(0, offsetSeconds);
    chainSources.push(source);
    return source;
  }

  function buildMusicChain() {
    if (musicBus) musicBus.disconnect();
    chainSources.forEach(source => { try { source.stop(); } catch {} });
    chainSources = [];
    reverbSend = null;
    rainLayer = null;
    const config = ENGINE_CHAINS[cassette.engine];

    // Шина глушится fadeMusicBus() на паузе и включается при игре.
    musicBus = audioCtx.createGain();
    musicBus.gain.value = 0;
    musicBus.connect(tapeToneFilter);
    tapeToneFilter.frequency.value = config.toneHz;

    // Короткий фидбэк-дилей для партии лида (у dub — для аккордовых стабов; фидбэк ограничен DUB_ECHO_FEEDBACK).
    echoDelay = audioCtx.createDelay(1.5);
    echoDelay.delayTime.value = config.echoSeconds;
    const echoFeedback = audioCtx.createGain();
    echoFeedback.gain.value = config.echoFeedback;
    const echoFilter = audioCtx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = config.echoCutoffHz;
    echoDelay.connect(echoFilter).connect(echoFeedback).connect(echoDelay);
    echoFilter.connect(musicBus);

    // Постоянный шум плёнки — только у лофи; у цифровых движков его нет.
    if (config.hiss) {
      const tapeHiss = startChainNoise(noiseBuffer, 0);
      const hissFilter = audioCtx.createBiquadFilter();
      hissFilter.type = 'highpass';
      hissFilter.frequency.value = 4000;
      const hissGain = audioCtx.createGain();
      hissGain.gain.value = .012;
      tapeHiss.connect(hissFilter).connect(hissGain).connect(musicBus);
    }

    if (config.reverb) {
      const convolver = audioCtx.createConvolver();
      convolver.buffer = createReverbImpulse(REVERB_SECONDS);
      reverbSend = audioCtx.createGain();
      reverbSend.gain.value = REVERB_SEND_LEVEL;
      const reverbReturn = audioCtx.createGain();
      reverbReturn.gain.value = 1;
      reverbSend.connect(convolver).connect(reverbReturn).connect(musicBus);
    }

    if (config.rain) buildRainLayer();
  }

  // Дождь и гул кафе: фильтрованный шум. Громкость слоёв задаёт каждый трек (applyRainTrack).
  function buildRainLayer() {
    const rainGain = audioCtx.createGain();
    rainGain.gain.value = 0;
    const rainHigh = audioCtx.createBiquadFilter();
    rainHigh.type = 'highpass';
    rainHigh.frequency.value = 700;
    const rainLow = audioCtx.createBiquadFilter();
    rainLow.type = 'lowpass';
    rainLow.frequency.value = 7500;
    startChainNoise(rainBuffer, 0).connect(rainHigh).connect(rainLow).connect(rainGain).connect(musicBus);

    const patterGain = audioCtx.createGain();
    patterGain.gain.value = 0;
    const patterBand = audioCtx.createBiquadFilter();
    patterBand.type = 'bandpass';
    patterBand.frequency.value = 2200;
    patterBand.Q.value = .5;
    startChainNoise(rainBuffer, 3.1).connect(patterBand).connect(patterGain).connect(musicBus);

    const murmurGain = audioCtx.createGain();
    murmurGain.gain.value = 0;
    const murmurBand = audioCtx.createBiquadFilter();
    murmurBand.type = 'bandpass';
    murmurBand.frequency.value = 420;
    murmurBand.Q.value = .8;
    startChainNoise(rainBuffer, 5.3).connect(murmurBand).connect(murmurGain).connect(musicBus);

    // Медленная «дыхательная» модуляция гула, чтобы он не звучал статичным.
    const murmurLfo = audioCtx.createOscillator();
    murmurLfo.frequency.value = .11;
    const murmurLfoDepth = audioCtx.createGain();
    murmurLfoDepth.gain.value = .35;
    murmurLfo.connect(murmurLfoDepth).connect(murmurGain.gain);
    murmurLfo.start();
    chainSources.push(murmurLfo);

    rainLayer = { rainGain, patterGain, murmurGain };
  }

  // Подключает голос к общему «тормозу ленты».
  function bendPitch(oscillator) {
    if (tapeBend) tapeBend.connect(oscillator.detune);
  }

  // Экспоненциальная атака-затухание громкости: 0 → peakLevel → ~0.
  // kind: 'drum' — удар (только разброс громкости), 'tone' — тональный голос (при «Органичности» атака мягче,
  // общая длина та же), 'alert' — сигнал без изменений.
  function rampEnvelope(gain, startTime, peakLevel, attackTime, decayTime, kind = 'drum') {
    if (kind !== 'alert') peakLevel = humanizeLevel(peakLevel);
    if (kind === 'tone' && organic.soft) {
      const extraAttack = organic.soft * SOFT_ATTACK_S;
      attackTime += extraAttack;
      decayTime = Math.max(decayTime - extraAttack, decayTime * .5);
    }
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peakLevel, startTime + attackTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + attackTime + decayTime);
  }

  function playChord(startTime, midiNotes, duration, attackTime = .04) {
    startTime = humanizeTime(startTime, HUMAN_WEIGHT.pad);
    attackTime += organic.soft * SOFT_PAD_ATTACK_S;
    const chordFilter = audioCtx.createBiquadFilter();
    chordFilter.type = 'lowpass';
    chordFilter.frequency.value = 1500;
    chordFilter.connect(musicBus);
    breatheFilter(chordFilter);
    addBreathNoise(startTime, duration, attackTime, musicBus);

    midiNotes.forEach(note => {
      const levelScale = humanizeLevel(1);
      const driftCents = humanDetuneCents();
      ['sine', 'triangle'].forEach((waveType, voiceIndex) => {
        const isHarmonyVoice = voiceIndex === 1;
        const oscillator = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        oscillator.type = waveType;
        oscillator.frequency.value = midiToFrequency(note);
        oscillator.detune.value = (isHarmonyVoice ? 6 : -4) + driftCents;
        wowFlutterGain.connect(oscillator.detune);
        bendPitch(oscillator);

        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.exponentialRampToValueAtTime((isHarmonyVoice ? .018 : .045) * levelScale, startTime + attackTime);
        gain.gain.exponentialRampToValueAtTime((isHarmonyVoice ? .006 : .018) * levelScale, startTime + duration * .7);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + .4);

        oscillator.connect(gain).connect(chordFilter);
        oscillator.start(startTime);
        oscillator.stop(startTime + duration + .5);
      });
    });
  }

  // Контрабас-подобный бас (группа 3): синус + вторая гармоника, мягкое насыщение, щелчок атаки.
  let uprightCurve;
  function playUprightBass(startTime, midiNote, duration) {
    if (!uprightCurve) {
      uprightCurve = new Float32Array(1024);
      for (let i = 0; i < uprightCurve.length; i++) uprightCurve[i] = Math.tanh(2 * ((i / (uprightCurve.length - 1)) * 2 - 1));
    }
    const frequency = midiToFrequency(midiNote);
    const preGain = audioCtx.createGain();
    preGain.gain.value = .8;
    const shaper = audioCtx.createWaveShaper();
    shaper.curve = uprightCurve;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    const gain = audioCtx.createGain();
    rampEnvelope(gain, startTime, UPRIGHT_BASS_LEVEL, .012, duration * .85, 'tone');
    preGain.connect(shaper).connect(filter).connect(gain).connect(musicBus);

    [[1, 1], [2, .3]].forEach(([multiplier, mix]) => {
      const oscillator = audioCtx.createOscillator();
      const partialGain = audioCtx.createGain();
      oscillator.frequency.value = frequency * multiplier;
      partialGain.gain.value = mix;
      bendPitch(oscillator);
      oscillator.connect(partialGain).connect(preGain);
      oscillator.start(startTime);
      oscillator.stop(startTime + duration + .1);
    });
    playNoiseHit(startTime, 'bandpass', 900, .035, .02, 1.2);   // щелчок струны
  }

  function playBassNote(startTime, midiNote, duration, allowUpright = false) {
    startTime = humanizeTime(startTime, HUMAN_WEIGHT.downbeat);
    if (allowUpright && organic.acoustic && Math.random() < organic.acoustic * ACOUSTIC_BASS_SHARE) {
      playUprightBass(startTime, midiNote, duration);
      return;
    }
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();
    oscillator.type = 'sine';
    oscillator.frequency.value = midiToFrequency(midiNote);
    bendPitch(oscillator);
    filter.type = 'lowpass';
    filter.frequency.value = 400;

    rampEnvelope(gain, startTime, .2, .02, duration, 'tone');
    oscillator.connect(filter).connect(gain).connect(musicBus);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + .1);
  }

  function playKick(startTime) {
    startTime = humanizeTime(startTime, HUMAN_WEIGHT.downbeat);
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    oscillator.frequency.setValueAtTime(110 * humanTone(), startTime);
    oscillator.frequency.exponentialRampToValueAtTime(42, startTime + .14);
    bendPitch(oscillator);

    rampEnvelope(gain, startTime, .45, .005, .3);
    oscillator.connect(gain).connect(musicBus);
    oscillator.start(startTime);
    oscillator.stop(startTime + .4);
  }

  function playNoiseHit(startTime, filterType, frequency, peakLevel, decayTime, q = 1, output = musicBus) {
    startTime = humanizeTime(startTime, filterType === 'highpass' ? HUMAN_WEIGHT.ghost : HUMAN_WEIGHT.downbeat);
    frequency *= humanTone();
    const source = audioCtx.createBufferSource();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();
    source.buffer = noiseBuffer;
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = q;

    rampEnvelope(gain, startTime, peakLevel, .003, decayTime);
    source.connect(filter).connect(gain).connect(output);
    source.start(startTime, Math.random() * 1.5);
    source.stop(startTime + decayTime + .05);
  }

  // Щётка/шейкер (группа 3): фильтрованный шум с мягкой атакой и более длинным «шорохом» вместо сухого хай-хэта.
  function playBrush(startTime, frequency, peakLevel, decayTime) {
    startTime = humanizeTime(startTime, HUMAN_WEIGHT.ghost);
    const source = audioCtx.createBufferSource();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();
    source.buffer = noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = frequency * .6 * humanTone();
    filter.Q.value = .7;
    const swishTime = Math.max(decayTime * 2.2, .07);
    rampEnvelope(gain, startTime, peakLevel, .012, swishTime);
    source.connect(filter).connect(gain).connect(musicBus);
    source.start(startTime, Math.random() * 1.5);
    source.stop(startTime + swishTime + .05);
  }

  // Хай-хэт: на «Органичности» часть ударов заменяется щёткой. На 0 % — ровно прежний playNoiseHit.
  function playHat(startTime, frequency, peakLevel, decayTime) {
    if (organic.acoustic && Math.random() < organic.acoustic * ACOUSTIC_BRUSH_SHARE) playBrush(startTime, frequency, peakLevel, decayTime);
    else playNoiseHit(startTime, 'highpass', frequency, peakLevel, decayTime);
  }

  // Щипок (группа 3): алгоритм Карплуса-Стронга. Буфер генерируется на лету и кэшируется по ноте и варианту.
  const PLUCK_SECONDS = 1.2;
  const PLUCK_T60_S = 1.4;
  const PLUCK_VARIANTS = 3;
  const PLUCK_CACHE_LIMIT = 40;
  const PLUCK_LEVEL = .14;
  const pluckCache = new Map();

  function getPluckBuffer(midiNote, variant) {
    const key = `${midiNote}:${variant}`;
    if (pluckCache.has(key)) return pluckCache.get(key);

    const sampleRate = audioCtx.sampleRate;
    const frequency = midiToFrequency(midiNote);
    const period = Math.max(2, Math.round(sampleRate / frequency));
    const length = Math.floor(sampleRate * PLUCK_SECONDS);
    const buffer = audioCtx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    const line = new Float32Array(period);
    let mean = 0;
    for (let i = 0; i < period; i++) {
      line[i] = Math.random() * 2 - 1;
      mean += line[i] / period;
    }
    for (let i = 0; i < period; i++) line[i] -= mean;

    const loss = Math.pow(.001, 1 / (frequency * PLUCK_T60_S));   // потеря за один проход линии: −60 дБ за PLUCK_T60_S
    let peak = 1e-6;
    for (let i = 0, index = 0; i < length; i++, index = (index + 1) % period) {
      const current = line[index];
      data[i] = current;
      line[index] = loss * .5 * (current + line[(index + 1) % period]);
      peak = Math.max(peak, Math.abs(current));
    }
    for (let i = 0; i < length; i++) data[i] /= peak;

    if (pluckCache.size >= PLUCK_CACHE_LIMIT) pluckCache.delete(pluckCache.keys().next().value);
    pluckCache.set(key, buffer);
    return buffer;
  }

  function playPluck(startTime, midiNote, peakLevel = PLUCK_LEVEL) {
    const source = audioCtx.createBufferSource();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();
    source.buffer = getPluckBuffer(midiNote, Math.floor(Math.random() * PLUCK_VARIANTS));
    source.detune.value = humanDetuneCents();
    wowFlutterGain.connect(source.detune);
    bendPitch(source);
    filter.type = 'lowpass';
    filter.frequency.value = 3200;

    peakLevel = humanizeLevel(peakLevel);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peakLevel, startTime + .003);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + PLUCK_SECONDS);
    source.connect(filter).connect(gain);
    gain.connect(musicBus);
    gain.connect(echoDelay);
    source.start(startTime);
    source.stop(startTime + PLUCK_SECONDS);
  }

  // FM-клавиши (группа 3): электропиано или колокольчик; модулятор быстро затухает, поэтому «удар» яркий, а хвост мягкий.
  const FM_PRESETS = [
    { ratio: 1,    index: 1.6, indexDecay: .5,  decay: 1.6 },   // электропиано
    { ratio: 3.51, index: 2.2, indexDecay: .25, decay: 1.2 },   // колокольчик/маримба
  ];

  function playFmKey(startTime, midiNote, peakLevel = .04, withEcho = true) {
    const preset = FM_PRESETS[Math.floor(Math.random() * FM_PRESETS.length)];
    const frequency = midiToFrequency(midiNote);
    const carrier = audioCtx.createOscillator();
    const modulator = audioCtx.createOscillator();
    const modulationDepth = audioCtx.createGain();
    const gain = audioCtx.createGain();
    carrier.frequency.value = frequency;
    modulator.frequency.value = frequency * preset.ratio;
    modulationDepth.gain.setValueAtTime(frequency * preset.index, startTime);
    modulationDepth.gain.exponentialRampToValueAtTime(frequency * .02, startTime + preset.indexDecay);
    modulator.connect(modulationDepth).connect(carrier.frequency);
    bendPitch(carrier);
    bendPitch(modulator);

    rampEnvelope(gain, startTime, peakLevel, .004, preset.decay, 'tone');
    carrier.connect(gain);
    gain.connect(musicBus);
    if (withEcho) gain.connect(echoDelay);
    [carrier, modulator].forEach(oscillator => {
      oscillator.start(startTime);
      oscillator.stop(startTime + preset.decay + .1);
    });
  }

  function playLeadNote(startTime, midiNote) {
    startTime = humanizeTime(startTime, HUMAN_WEIGHT.melody);
    if (organic.acoustic && Math.random() < organic.acoustic * ACOUSTIC_LEAD_SHARE) {
      if (Math.random() < .5) playPluck(startTime, midiNote);
      else playFmKey(startTime, midiNote);
      return;
    }
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = midiToFrequency(midiNote);
    oscillator.detune.value = humanDetuneCents();
    wowFlutterGain.connect(oscillator.detune);
    bendPitch(oscillator);

    rampEnvelope(gain, startTime, .05, .02, .7, 'tone');
    oscillator.connect(gain);
    gain.connect(musicBus);
    gain.connect(echoDelay);
    oscillator.start(startTime);
    oscillator.stop(startTime + .8);
  }

  function playChime() {
    if (!audioCtx) return;
    const startTime = audioCtx.currentTime + .05;

    [880, 1318.5, 1760].forEach((frequency, index) => {
      const delayOffset = index * .22;
      const oscillator = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      rampEnvelope(gain, startTime + delayOffset, .12, .01, 1.1, 'alert');
      oscillator.connect(gain).connect(masterGain);
      oscillator.start(startTime + delayOffset);
      oscillator.stop(startTime + delayOffset + 1.2);
    });
  }

  const INTRO_BARS = 4;             // первые такты — без барабанов, только гармония
  const OUTRO_BARS = 2;             // барабаны стихают перед концом трека
  const MELODY_START_BAR = 8;       // с какого такта может появляться лид-партия
  const RANDOM_HI_HAT_CHANCE = .15;
  const RANDOM_TAPE_CRACKLE_CHANCE = .06;

  // Планирует звуки одного 1/16-шага: аккорд на начале такта, бас, барабаны, редкий лид и шум плёнки.
  function scheduleLofiStep(track, stepIndex, time, stepDuration) {
    const bar = Math.floor(stepIndex / STEPS_PER_BAR);
    const positionInBar = stepIndex % STEPS_PER_BAR;
    // Необязательные параметры трека (по умолчанию — обычный лофи): chordBars — сколько тактов держится аккорд,
    // padAttack — медленная атака пэда, drums: false — без ударных, bassLengthSteps — длина баса в шагах.
    const chordBars = track.chordBars || 1;
    const [degree, chordQuality] = track.chordProgression[Math.floor(bar / chordBars) % track.chordProgression.length];

    let root = track.rootNote + degree;
    if (root > track.rootNote + 6) root -= 12; // держим корень аккорда в пределах одной октавы

    const drumsActive = sound.drums && track.drums !== false && bar >= INTRO_BARS && bar < track.barCount - OUTRO_BARS;

    if (positionInBar === 0 && bar % chordBars === 0) {
      const chordNotes = CHORD_INTERVALS[chordQuality].map(interval => root + interval);
      playChord(time, chordNotes, stepDuration * STEPS_PER_BAR * chordBars, track.padAttack);
    }
    if (track.bassSteps.includes(positionInBar)) {
      playBassNote(time, root - 12, stepDuration * (track.bassLengthSteps || 3), track.drums !== false);
    }

    if (drumsActive) {
      if (track.kickSteps.includes(positionInBar)) playKick(time);
      if (positionInBar === 4 || positionInBar === 12) playNoiseHit(time, 'bandpass', 1700, .14, .2, .8);

      if (positionInBar % 2 === 0) {
        const hatPeakLevel = positionInBar % 4 ? .025 : .04;
        playHat(time, 7500, hatPeakLevel, .05);
      } else if (Math.random() < RANDOM_HI_HAT_CHANCE * sound.density) {
        playHat(time, 8000, .012, .03);
      }
    }

    if (bar >= MELODY_START_BAR && positionInBar % 2 === 0 && Math.random() < track.leadDensity * sound.density) {
      const scale = SCALE_INTERVALS[track.scaleMode];
      const scaleStep = scale[Math.floor(Math.random() * scale.length)];
      const octaveUp = Math.random() < .25 ? 12 : 0;
      playLeadNote(time, track.rootNote + 24 + scaleStep + octaveUp);
    }

    if (Math.random() < RANDOM_TAPE_CRACKLE_CHANCE) {
      playNoiseHit(time + Math.random() * stepDuration, 'highpass', 1200, .03 + Math.random() * .05, .004);
    }
  }

  /* ================= Движок SIDE B: 8/16-бит ================= */

  // Прямоугольная волна со скважностью duty (0.125 / 0.25 / 0.5) через ряд Фурье:
  // у импульса ширины d гармоника n имеет косинусную часть sin(2πnd)/(nπ) и синусную 2·sin²(πnd)/(nπ).
  const pulseWaveCache = {};
  const PULSE_HARMONICS = 48;

  // softness (0…1, «Органичность») подмешивает к импульсу треугольник: ряд сглаживается, звук мягче.
  // Кэш по скважности и ступени мягкости (шаг 0.1), поэтому лишних узлов в графе нет. При 0 волна прежняя.
  const PULSE_SOFT_STEPS = 10;

  function getPulseWave(duty, softness = 0) {
    const softLevel = Math.round(softness * PULSE_SOFT_STEPS);
    const cacheKey = softLevel ? `${duty}:${softLevel}` : duty;
    if (!pulseWaveCache[cacheKey]) {
      const real = new Float32Array(PULSE_HARMONICS + 1);
      const imag = new Float32Array(PULSE_HARMONICS + 1);
      for (let n = 1; n <= PULSE_HARMONICS; n++) {
        real[n] = Math.sin(2 * Math.PI * n * duty) / (n * Math.PI);
        imag[n] = 2 * Math.sin(Math.PI * n * duty) ** 2 / (n * Math.PI);
      }
      if (softLevel) {
        const blend = (softLevel / PULSE_SOFT_STEPS) * SOFT_WAVE_BLEND;
        const fundamental = Math.hypot(real[1], imag[1]);
        for (let n = 1; n <= PULSE_HARMONICS; n++) {
          const triangle = n % 2 ? ((n - 1) / 2 % 2 ? -1 : 1) * fundamental / (n * n) : 0;
          real[n] *= 1 - blend;
          imag[n] = imag[n] * (1 - blend) + triangle * blend;
        }
      }
      pulseWaveCache[cacheKey] = audioCtx.createPeriodicWave(real, imag);
    }
    return pulseWaveCache[cacheKey];
  }

  // Один голос «NES-гитары»/лида: pulse-волна с быстрой атакой и затуханием за duration.
  function playPulse(startTime, midiNote, duration, duty, peakLevel, withEcho = false) {
    startTime = humanizeTime(startTime, HUMAN_WEIGHT.melody);
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    oscillator.setPeriodicWave(getPulseWave(duty, organic.soft));   // на «Органичности» волна мягче: гармоники смешаны с треугольником
    oscillator.frequency.value = midiToFrequency(midiNote);
    bendPitch(oscillator);

    rampEnvelope(gain, startTime, peakLevel, .004, duration, 'tone');
    oscillator.connect(gain).connect(musicBus);
    if (withEcho) gain.connect(echoDelay);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + .08);
  }

  function playTriangleBass(startTime, midiNote, duration) {
    startTime = humanizeTime(startTime, HUMAN_WEIGHT.downbeat);
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.value = midiToFrequency(midiNote);
    bendPitch(oscillator);

    rampEnvelope(gain, startTime, .26, .006, duration, 'tone');
    oscillator.connect(gain).connect(musicBus);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + .1);
  }

  function playChipKick(startTime) {
    startTime = humanizeTime(startTime, HUMAN_WEIGHT.downbeat);
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(180 * humanTone(), startTime);
    oscillator.frequency.exponentialRampToValueAtTime(46, startTime + .1);
    bendPitch(oscillator);

    rampEnvelope(gain, startTime, .5, .003, .17);
    oscillator.connect(gain).connect(musicBus);
    oscillator.start(startTime);
    oscillator.stop(startTime + .25);
  }

  // «Холодный» пэд: тихая pulse 50% с медленной атакой и тусклым фильтром.
  function playChipPad(startTime, midiNotes, duration) {
    startTime = humanizeTime(startTime, HUMAN_WEIGHT.pad);
    const padFilter = audioCtx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 1100;
    padFilter.connect(musicBus);
    breatheFilter(padFilter);

    midiNotes.forEach(note => {
      const oscillator = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const levelScale = humanizeLevel(1);
      oscillator.setPeriodicWave(getPulseWave(.5));
      oscillator.frequency.value = midiToFrequency(note);
      oscillator.detune.value = humanDetuneCents();
      bendPitch(oscillator);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(.02 * levelScale, startTime + .6);
      gain.gain.exponentialRampToValueAtTime(.012 * levelScale, startTime + duration * .8);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + .3);
      oscillator.connect(gain).connect(padFilter);
      oscillator.start(startTime);
      oscillator.stop(startTime + duration + .4);
    });
  }

  const CHIP_SECTION_BARS = 8;       // секция из 8 тактов: 0 — только риф, 1 — риф + арпеджио, 2 — риф + лид, 3 — всё сразу
  const CHIP_MOTIF_STEPS = STEPS_PER_BAR * 2;
  const CHIP_DEFAULT_BASS_STEPS = [0, 4, 8, 12];

  // Ползунок «Плотность» ниже 1× прореживает нотные партии (арпеджио, лид, стабы); на 1× и выше случайность не вызывается.
  const passesDensity = () => sound.density >= 1 || Math.random() < sound.density;

  // Планирует один 1/16-шаг SIDE B: пэд, бас, «чугги», арпеджио, лид и ударные.
  function scheduleChipStep(track, stepIndex, time, stepDuration) {
    const bar = Math.floor(stepIndex / STEPS_PER_BAR);
    const positionInBar = stepIndex % STEPS_PER_BAR;
    const section = Math.floor(bar / CHIP_SECTION_BARS) % 4;
    const barRoot = track.rootNote + track.bars[bar % track.bars.length];

    const isIntro = bar < INTRO_BARS;
    const isOutro = bar >= track.barCount - OUTRO_BARS;
    const bandActive = !isIntro && !isOutro;        // рифф и бас играют в основной части трека
    const drumsActive = bandActive && sound.drums;  // барабаны можно выключить ползунком
    const barDuration = stepDuration * STEPS_PER_BAR;

    if (positionInBar === 0 && bar % 2 === 0) {
      const padIntervals = track.padIntervals || [12, 19, 24];
      playChipPad(time, padIntervals.map(interval => barRoot + interval), barDuration * 2);
    }

    if (bandActive) {
      if ((track.bassSteps || CHIP_DEFAULT_BASS_STEPS).includes(positionInBar)) playTriangleBass(time, barRoot, stepDuration * (track.bassLength || 3.4));

      const riffOffset = track.riff[positionInBar];
      if (riffOffset !== null) playPulse(time, barRoot + 12 + riffOffset, stepDuration * 1.7, track.riffDuty || .25, track.riffLevel || .085);
    }

    if ((isIntro || section === 1 || section === 3) && passesDensity()) {
      const arpOffset = track.arp[positionInBar % track.arp.length];
      playPulse(time, barRoot + 24 + arpOffset, stepDuration * 1.4, track.arpDuty || .125, track.arpLevel || .02);
    }

    if (bar >= MELODY_START_BAR && (section === 2 || section === 3)) {
      const leadOffset = track.lead[(bar % 2) * STEPS_PER_BAR + positionInBar];
      if (leadOffset !== null && passesDensity()) playPulse(time, barRoot + 24 + leadOffset, stepDuration * 2.2, track.leadDuty || .25, .05, true);
    }

    if (drumsActive) {
      if (track.kickSteps.includes(positionInBar)) playChipKick(time);
      if (positionInBar === 4 || positionInBar === 12) playNoiseHit(time, 'bandpass', 2600, .2, .13, .6);
      if (track.metal !== false && positionInBar === 14 && bar % 4 === 3) playNoiseHit(time, 'bandpass', 4200, .08, .4, 10); // «железный» удар
      if (bar % 4 === 3 && positionInBar >= 12) playNoiseHit(time, 'bandpass', 2600, .1, .08, .6);    // малый барабан-филл
      if (positionInBar % 2 === 0) playHat(time, 9500, positionInBar % 4 ? .02 : .032, .03);
    }
  }

  /* ================= Движок SIDE C–G: дождь, синтвейв, дабтехно ================= */

  // Нота пианино: треугольник + два тихих обертона, быстрая атака и долгое затухание. Идёт и в эхо.
  function playPianoNote(startTime, midiNote, peakLevel = .07) {
    startTime = humanizeTime(startTime, HUMAN_WEIGHT.melody);
    if (organic.acoustic && Math.random() < organic.acoustic * ACOUSTIC_KEYS_SHARE) {
      playFmKey(startTime, midiNote, peakLevel);
      return;
    }
    const toneFilter = audioCtx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.frequency.value = 2600;
    toneFilter.connect(musicBus);
    toneFilter.connect(echoDelay);

    [['triangle', 1, 1], ['sine', 2, .22], ['sine', 3, .07]].forEach(([waveType, multiplier, mix]) => {
      const oscillator = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      oscillator.type = waveType;
      oscillator.frequency.value = midiToFrequency(midiNote) * multiplier;
      bendPitch(oscillator);
      rampEnvelope(gain, startTime, peakLevel * mix, .006, 2.2, 'tone');
      oscillator.connect(gain).connect(toneFilter);
      oscillator.start(startTime);
      oscillator.stop(startTime + 2.4);
    });
  }

  // Трек задаёт громкость слоёв дождя, гула и капель; плавный переход, чтобы не щёлкало на смене трека.
  function applyRainTrack(track, time) {
    if (!rainLayer) return;
    rainLayer.appliedTrack = track.name;
    rainLayer.rainGain.gain.setTargetAtTime(track.rainLevel, time, 1.5);
    rainLayer.patterGain.gain.setTargetAtTime(track.patterLevel, time, 1.5);
    rainLayer.murmurGain.gain.setTargetAtTime(track.murmurLevel, time, 1.5);
  }

  const RAIN_PIANO_START_BAR = 2;
  const RAIN_LOW_NOTE_CHANCE = .3;
  let rainPianoCursor = 0;

  // Один 1/16-шаг RAIN ROOM: капли по стеклу и редкие ноты пианино по мотиву трека.
  function scheduleNoiseStep(track, stepIndex, time, stepDuration) {
    const bar = Math.floor(stepIndex / STEPS_PER_BAR);
    const positionInBar = stepIndex % STEPS_PER_BAR;

    if (!rainLayer || rainLayer.appliedTrack !== track.name) applyRainTrack(track, time);
    if (stepIndex === 0) rainPianoCursor = 0;

    if (Math.random() < track.dropChance) {
      playNoiseHit(time + Math.random() * stepDuration, 'bandpass', 2500 + Math.random() * 4000, .015 + Math.random() * .03, .025, 5);
    }

    if (bar >= RAIN_PIANO_START_BAR && positionInBar % 4 === 0 && Math.random() < track.pianoDensity * sound.density) {
      const note = track.rootNote + 12 + track.motif[rainPianoCursor++ % track.motif.length];
      playPianoNote(time, note);
      if (Math.random() < RAIN_LOW_NOTE_CHANCE) playPianoNote(time + stepDuration * 2, note - 12, .05);
    }
  }

  // Пилообразный голос с фильтром. sends: эхо и/или реверб.
  function playSaw(startTime, midiNote, duration, peakLevel, cutoffHz, { echo = false, reverb = false, detuneCents = 0, attack = .008 } = {}) {
    startTime = humanizeTime(startTime, HUMAN_WEIGHT.pad);
    const driftCents = duration > LONG_NOTE_S ? humanDetuneCents() : 0;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoffHz;
    filter.Q.value = 2;
    const gain = audioCtx.createGain();
    rampEnvelope(gain, startTime, peakLevel, attack, duration, 'tone');
    filter.connect(gain);
    gain.connect(musicBus);
    if (echo) gain.connect(echoDelay);
    if (reverb && reverbSend) gain.connect(reverbSend);

    const voiceDetunes = detuneCents ? [-detuneCents, detuneCents] : [0];
    voiceDetunes.forEach(cents => {
      const oscillator = audioCtx.createOscillator();
      oscillator.type = 'sawtooth';
      oscillator.frequency.value = midiToFrequency(midiNote);
      oscillator.detune.value = cents + driftCents;
      bendPitch(oscillator);
      oscillator.connect(filter);
      oscillator.start(startTime);
      oscillator.stop(startTime + duration + .1);
    });
  }

  // Широкий пэд из двух расстроенных пил на каждую ноту; медленная атака, тёмный фильтр, реверб.
  function playSynthPad(startTime, midiNotes, duration) {
    startTime = humanizeTime(startTime, HUMAN_WEIGHT.pad);
    const padFilter = audioCtx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 1300;
    padFilter.connect(musicBus);
    if (reverbSend) padFilter.connect(reverbSend);
    breatheFilter(padFilter);
    addBreathNoise(startTime, duration, .5, padFilter);

    midiNotes.forEach(note => {
      const levelScale = humanizeLevel(1);
      const driftCents = humanDetuneCents();
      [-9, 9].forEach(cents => {
        const oscillator = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        oscillator.type = 'sawtooth';
        oscillator.frequency.value = midiToFrequency(note);
        oscillator.detune.value = cents + driftCents;
        bendPitch(oscillator);
        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.exponentialRampToValueAtTime(.011 * levelScale, startTime + .5);
        gain.gain.exponentialRampToValueAtTime(.007 * levelScale, startTime + duration * .8);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + .3);
        oscillator.connect(gain).connect(padFilter);
        oscillator.start(startTime);
        oscillator.stop(startTime + duration + .4);
      });
    });
  }

  // «Гейтед» малый: шум держится на уровне и обрывается резко, как у реверба с гейтом 80-х.
  function playGatedSnare(startTime) {
    startTime = humanizeTime(startTime, HUMAN_WEIGHT.downbeat);
    const source = audioCtx.createBufferSource();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();
    source.buffer = noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = 1900;
    filter.Q.value = .7;
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(.2, startTime + .004);
    gain.gain.setValueAtTime(.16, startTime + .19);
    gain.gain.linearRampToValueAtTime(0, startTime + .22);
    source.connect(filter).connect(gain).connect(musicBus);
    if (reverbSend) gain.connect(reverbSend);
    source.start(startTime, Math.random() * 1.5);
    source.stop(startTime + .26);

    const body = audioCtx.createOscillator();
    const bodyGain = audioCtx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(220, startTime);
    body.frequency.exponentialRampToValueAtTime(150, startTime + .08);
    rampEnvelope(bodyGain, startTime, .15, .002, .09);
    body.connect(bodyGain).connect(musicBus);
    body.start(startTime);
    body.stop(startTime + .15);
  }

  // Один 1/16-шаг SIDE E: пэд, пильчатый бас, арпеджио, лид и ударные. Секции — как у chip (по 8 тактов).
  function scheduleSynthStep(track, stepIndex, time, stepDuration) {
    const bar = Math.floor(stepIndex / STEPS_PER_BAR);
    const positionInBar = stepIndex % STEPS_PER_BAR;
    const section = Math.floor(bar / CHIP_SECTION_BARS) % 4;
    const [chordOffset, chordQuality] = track.chords[Math.floor(bar / 2) % track.chords.length];
    const chordRoot = track.rootNote + chordOffset;
    const third = chordQuality === 'min' ? 3 : 4;

    const isIntro = bar < INTRO_BARS;
    const isOutro = bar >= track.barCount - OUTRO_BARS;
    const bandActive = !isIntro && !isOutro;
    const drumsActive = bandActive && sound.drums;

    if (positionInBar === 0) {
      echoDelay.delayTime.setValueAtTime(stepDuration * 3, time);   // эхо «с точкой» (3/16)
      if (bar % 2 === 0) playSynthPad(time, [chordRoot + 12, chordRoot + 12 + third, chordRoot + 19, chordRoot + 24], stepDuration * STEPS_PER_BAR * 2);
    }

    if (bandActive && positionInBar % 2 === 0) {
      playSaw(time, chordRoot + (positionInBar % 8 === 6 ? 12 : 0), stepDuration * 1.6, .13, 520);
    }

    if ((isIntro || section === 1 || section === 3) && passesDensity()) {
      const arpInterval = [0, third, 7, 12][track.arp[positionInBar]];
      playSaw(time, chordRoot + 24 + arpInterval, stepDuration * 1.3, .026, 3200, { echo: true });
    }

    if (bar >= MELODY_START_BAR && (section === 2 || section === 3)) {
      const leadOffset = track.lead[(bar % 2) * STEPS_PER_BAR + positionInBar];
      if (leadOffset !== null && passesDensity()) playSaw(time, track.rootNote + 36 + leadOffset, stepDuration * 2.6, .03, 2600, { echo: true, reverb: true, detuneCents: 7, attack: .02 });
    }

    if (drumsActive) {
      if (track.kickSteps.includes(positionInBar)) playKick(time);
      if (positionInBar === 4 || positionInBar === 12) playGatedSnare(time);
      if (positionInBar % 2 === 0) playHat(time, 9000, positionInBar % 4 ? .034 : .02, positionInBar % 4 ? .07 : .03);
    }
  }

  // Глубокий кик: синус с коротким падением высоты и длинным хвостом.
  function playDeepKick(startTime) {
    startTime = humanizeTime(startTime, HUMAN_WEIGHT.downbeat);
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    oscillator.frequency.setValueAtTime(96 * humanTone(), startTime);
    oscillator.frequency.exponentialRampToValueAtTime(36, startTime + .16);
    bendPitch(oscillator);
    rampEnvelope(gain, startTime, .46, .004, .5);
    oscillator.connect(gain).connect(musicBus);
    oscillator.start(startTime);
    oscillator.stop(startTime + .6);
  }

  // Стаб аккорда: короткие пилы через резонансный фильтр, звучат и сухими, и в эхо с обратной связью.
  function playDubStab(startTime, midiNotes, duration, cutoffHz) {
    startTime = humanizeTime(startTime, HUMAN_WEIGHT.pad);
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoffHz;
    filter.Q.value = 4;
    const gain = audioCtx.createGain();
    rampEnvelope(gain, startTime, .028, .004, duration, 'tone');
    filter.connect(gain);
    gain.connect(musicBus);
    gain.connect(echoDelay);

    midiNotes.forEach(note => {
      const oscillator = audioCtx.createOscillator();
      oscillator.type = 'sawtooth';
      oscillator.frequency.value = midiToFrequency(note);
      bendPitch(oscillator);
      oscillator.connect(filter);
      oscillator.start(startTime);
      oscillator.stop(startTime + duration + .1);
    });
  }

  function playSubBass(startTime, midiNote, duration) {
    startTime = humanizeTime(startTime, HUMAN_WEIGHT.downbeat);
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    oscillator.frequency.value = midiToFrequency(midiNote);
    bendPitch(oscillator);
    rampEnvelope(gain, startTime, .14, .03, duration, 'tone');
    oscillator.connect(gain).connect(musicBus);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + .1);
  }

  const DUB_STAB_START_BAR = 2;

  // Один 1/16-шаг SIDE F: кик, шейкер, эхо-рим и аккордовые стабы. Мелодии нет.
  function scheduleDubStep(track, stepIndex, time, stepDuration) {
    const bar = Math.floor(stepIndex / STEPS_PER_BAR);
    const positionInBar = stepIndex % STEPS_PER_BAR;
    const barRoot = track.rootNote + track.bars[bar % track.bars.length];
    const isOutro = bar >= track.barCount - OUTRO_BARS;

    if (positionInBar === 0) echoDelay.delayTime.setValueAtTime(stepDuration * 3, time);   // эхо «с точкой» (3/16)
    if (positionInBar === 2 && !isOutro) playSubBass(time, barRoot - 12, stepDuration * 6);

    if (sound.drums) {
      if (track.kickSteps.includes(positionInBar) && !(isOutro && bar % 2)) playDeepKick(time);
      if (positionInBar % 4 === 2) playHat(time, 9000, .028, .08);
      else if (positionInBar % 2 === 1) playHat(time, 10000, .008, .02);
      if (positionInBar === 12 && bar % 2 === 1 && !isOutro) playNoiseHit(time, 'bandpass', 1500, .12, .05, 4, echoDelay);   // рим только в эхо
    }

    if (bar >= DUB_STAB_START_BAR && !isOutro && track.stabSteps.includes(positionInBar) && passesDensity()) {
      const breath = .5 + .5 * Math.sin((stepIndex / (STEPS_PER_BAR * 8)) * Math.PI * 2);   // фильтр медленно открывается и закрывается
      const cutoff = track.cutoffBase + track.cutoffDepth * breath;
      playDubStab(time, track.stab.map(interval => barRoot + 12 + interval), stepDuration * 1.4, cutoff);
    }
  }

  // Какой планировщик звучит на кассете (cassette.engine).
  const ENGINES = { lofi: scheduleLofiStep, chip: scheduleChipStep, noise: scheduleNoiseStep, synth: scheduleSynthStep, dub: scheduleDubStep };

  const SCHEDULE_INTERVAL_MS = 25;
  const SCHEDULE_AHEAD_FOREGROUND_S = .2;
  const SCHEDULE_AHEAD_BACKGROUND_S = 1.5;    // в фоновой вкладке таймеры тормозят — планируем дальше вперёд
  const TRACK_GAP_S = 1.4;

  function runScheduler() {
    if (playbackMode !== 'playing' || !audioCtx || isMusicHeld()) return;

    const scheduleAhead = document.hidden ? SCHEDULE_AHEAD_BACKGROUND_S : SCHEDULE_AHEAD_FOREGROUND_S;

    while (nextStepTime < audioCtx.currentTime + scheduleAhead) {
      const track = getTrack();
      const stepDuration = 60 / getTrackBpm(track) / 4;
      const swingOffset = state.step % 2 ? track.swingAmount * stepDuration : 0;

      ENGINES[cassette.engine](track, state.step, nextStepTime + swingOffset, stepDuration);
      nextStepTime += stepDuration;
      state.step++;

      if (state.step >= track.stepCount) {
        state.trackIndex = (state.trackIndex + 1) % cassette.tracks.length;
        state.step = 0;
        nextStepTime += TRACK_GAP_S;
        renderTrackInfo();
      }
    }
  }
  setInterval(runScheduler, SCHEDULE_INTERVAL_MS);

  const MUSIC_FADE_IN_S = .3;
  const MUSIC_FADE_OUT_S = .6;

  function fadeMusicBus(fadeIn) {
    const gain = musicBus.gain;
    const now = audioCtx.currentTime;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(fadeIn ? 1 : 0, now + (fadeIn ? MUSIC_FADE_IN_S : MUSIC_FADE_OUT_S));
  }

  /* ================= Управление плеером ================= */

  const byId = id => document.getElementById(id);

  const VOLUME_CURVE_EXPONENT = 1.6; // слайдер воспринимается на слух линейным при экспоненциальной кривой

  function getVolumeLevel() {
    return Math.pow(byId('vol').value / 100, VOLUME_CURVE_EXPONENT);
  }

  function startPlayback() {
    initAudioEngine();
    audioCtx.resume();

    const now = Date.now();
    if (playbackMode === 'paused') {
      const pauseDuration = now - pauseStartedAt;
      state.pauseMs += pauseDuration;
      if (pauseDuration >= LONG_PAUSE_MS) registerBreakTaken();
      else state.shortPauseStreak++;
    }
    if (playbackMode === 'break') {
      endBreak(now - breakStartedAt >= LONG_PAUSE_MS);
    }
    if (playbackMode === 'ready') {
      hideAlert();
    }
    if (playbackMode === 'done') return;

    playbackMode = 'playing';
    nextStepTime = audioCtx.currentTime + .1;
    if (!isMusicHeld()) fadeMusicBus(true);  // при смене кассеты музыку включит resumeAfterSwap(), при созвоне — выход из созвона
    requestWakeLock();
    renderStatus();
  }

  function pausePlayback() {
    if (playbackMode !== 'playing') return;
    playbackMode = 'paused';
    pauseStartedAt = Date.now();
    state.pauseCount++;
    fadeMusicBus(false);
    saveState();
    renderStatus();
  }

  function registerBreakTaken() {
    hideAlert();
    recordBlockInHistory();
    state.breakCount++;
    state.snoozeCount = 0;
    state.focusStreakMs = 0;
    state.shortPauseStreak = 0;
    state.snoozeUntil = 0;
  }

  function startBreak() {
    initAudioEngine();
    if (playbackMode === 'playing') fadeMusicBus(false);
    isOnCall = false;                      // перерыв снимает «созвон»: после него музыка включится как обычно
    if (playbackMode === 'paused') state.pauseMs += Date.now() - pauseStartedAt;

    const breakDurationMs = getNextBreakMs();
    playbackMode = 'break';
    breakStartedAt = Date.now();
    breakEndsAt = breakStartedAt + breakDurationMs;
    hideAlert();
    saveState();
    renderStatus();
  }

  function endBreak(wasCounted) {
    if (wasCounted) registerBreakTaken();
    breakEndsAt = 0;
    hideAlert();
  }

  function skipTrack(direction) {
    if (isSwapping) return;
    initAudioEngine();
    state.trackIndex = (state.trackIndex + direction + cassette.tracks.length) % cassette.tracks.length;
    state.step = 0;
    if (audioCtx) nextStepTime = audioCtx.currentTime + .15;
    renderTrackInfo();
    saveState();
  }

  // «Созвон»: музыка молчит, таймер смены и фокус-блок идут, пауза не засчитывается.
  // Флаг не сохраняется: после перезагрузки созвон всегда выключен. Глушит ту же шину, что и смена кассеты.
  let isOnCall = false;

  // Музыка не должна звучать, пока кассета вынута или идёт созвон.
  const isMusicHeld = () => isSwapping || isOnCall;

  function toggleCall() {
    if (playbackMode === 'done') return;
    isOnCall = !isOnCall;
    if (audioCtx && playbackMode === 'playing' && !isSwapping) {
      if (isOnCall) {
        fadeMusicBus(false);
      } else {
        nextStepTime = audioCtx.currentTime + .1;
        fadeMusicBus(true);
      }
    }
    renderStatus();
  }

  byId('play').onclick = () => (playbackMode === 'playing' ? pausePlayback() : startPlayback());
  byId('prev').onclick = () => skipTrack(-1);
  byId('next').onclick = () => skipTrack(1);
  byId('call').onclick = toggleCall;
  byId('brk').onclick = () => (playbackMode === 'break' ? startPlayback() : startBreak());
  byId('vol').oninput = () => {
    if (masterGain) masterGain.gain.setTargetAtTime(getVolumeLevel(), audioCtx.currentTime, .05);
  };

  /* ================= Панель звука ⚙ ================= */

  const hasDrums = () => cassette.engine !== 'noise' && cassette.tracks.some(track => track.drums !== false);

  const formatDb = value => t('unit.db', { value: `${value > 0 ? '+' : ''}${value.toFixed(1)}` });

  const SOUND_SLIDERS = {
    sndDensity: { key: 'density', format: value => `×${value.toFixed(2)}` },
    sndEnergy: { key: 'energy', format: value => `${value > 0 ? '+' : ''}${value} BPM` },
    sndEqLow: { key: 'eqLow', format: formatDb },
    sndEqMid: { key: 'eqMid', format: formatDb },
    sndEqHigh: { key: 'eqHigh', format: formatDb },
    sndOrganic: { key: 'organic', format: value => `${value}%` },
  };

  // Пресеты эквалайзера: ПЛОСКО — единственный сброс только EQ.
  const EQ_PRESETS = {
    sndEqFlat: { eqLow: 0, eqMid: 0, eqHigh: 0 },
    sndEqWarm: { eqLow: 3, eqMid: 0, eqHigh: -3 },
    sndEqClear: { eqLow: 0, eqMid: 0, eqHigh: 3 },
  };

  function renderSoundPanel() {
    Object.entries(SOUND_SLIDERS).forEach(([id, { key, format }]) => {
      byId(id).value = sound[key];
      byId(`${id}Out`).textContent = format(sound[key]);
    });
    const drumsButton = byId('sndDrums');
    const available = hasDrums();
    drumsButton.disabled = !available;
    drumsButton.setAttribute('aria-pressed', String(available && sound.drums));
    drumsButton.classList.toggle('on', available && sound.drums);
    drumsButton.textContent = t(!available ? 'sound.drumsNone' : sound.drums ? 'sound.drumsOn' : 'sound.drumsOff');
  }

  // Применяет изменения настроек: обновить sound, сохранить, обновить подписи и то, что от них зависит.
  function changeSounds(changes) {
    sound = sanitizeSoundPrefs({ ...sound, ...changes });
    saveSound();
    updateOrganic();
    renderSoundPanel();
    if (audioCtx) applyEq(true);
    if ('energy' in changes) {
      renderPlaylist();
      renderTrackInfo();
      renderStatus();
    }
  }

  const changeSound = (key, value) => changeSounds({ [key]: value });

  Object.entries(SOUND_SLIDERS).forEach(([id, { key }]) => {
    byId(id).oninput = () => changeSound(key, Number(byId(id).value));
  });
  Object.entries(EQ_PRESETS).forEach(([id, values]) => {
    byId(id).onclick = () => changeSounds(values);
  });
  byId('sndDrums').onclick = () => changeSound('drums', !sound.drums);

  byId('sndReset').onclick = () => {
    sound = sanitizeSoundPrefs(null);
    saveSound();
    updateOrganic();
    renderSoundPanel();
    if (audioCtx) applyEq(true);
    renderPlaylist();
    renderTrackInfo();
    renderStatus();
  };

  function openSoundPanel() {
    renderSoundPanel();
    byId('soundPanel').hidden = false;
    byId('soundBackdrop').hidden = false;
    byId('soundBtn').setAttribute('aria-expanded', 'true');
    byId('sndDensity').focus({ preventScroll: true });
  }

  function closeSoundPanel() {
    if (byId('soundPanel').hidden) return;
    byId('soundPanel').hidden = true;
    byId('soundBackdrop').hidden = true;
    byId('soundBtn').setAttribute('aria-expanded', 'false');
    byId('soundBtn').focus({ preventScroll: true });
  }

  byId('soundBtn').onclick = () => (byId('soundPanel').hidden ? openSoundPanel() : closeSoundPanel());
  byId('soundClose').onclick = closeSoundPanel;
  byId('soundBackdrop').onclick = closeSoundPanel;
  document.addEventListener('keydown', event => {
    if (event.code === 'Escape' && !byId('soundPanel').hidden) {
      event.preventDefault();
      closeSoundPanel();
    }
  });

  const RESET_CONFIRM_WINDOW_MS = 3000;
  let resetConfirmArmedAt = 0;

  function renderResetButton() {
    const resetButton = byId('reset');
    resetButton.textContent = t(resetButton.classList.contains('hot') ? 'reset.confirm' : 'reset.button');
  }

  byId('reset').onclick = () => {
    const resetButton = byId('reset');

    if (Date.now() - resetConfirmArmedAt > RESET_CONFIRM_WINDOW_MS) {
      resetConfirmArmedAt = Date.now();
      resetButton.classList.add('hot');
      renderResetButton();
      return;
    }

    if (audioCtx && playbackMode === 'playing') fadeMusicBus(false);
    state = createFreshState();
    isOnCall = false;
    playbackMode = 'stopped';
    hideAlert();
    saveState();
    renderTrackInfo();
    renderStatus();

    resetButton.classList.remove('hot');
    renderResetButton();
  };

  document.addEventListener('keydown', event => {
    if (event.code === 'Space' && event.target.tagName !== 'INPUT' && !event.target.closest('.shelf, .shelf-nav, .shelf-actions, .sound-panel')) {
      event.preventDefault();
      byId('play').click();
    }
  });

  /* Wake Lock — чтобы экран не гас во время смены. */

  let wakeLockSentinel = null;

  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator && !wakeLockSentinel) {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
        wakeLockSentinel.addEventListener('release', () => { wakeLockSentinel = null; });
      }
    } catch {}
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && playbackMode === 'playing') requestWakeLock();
    saveState();
  });
  addEventListener('pagehide', saveState);

  /* Media Session — кнопки на экране блокировки, где поддерживается. */

  try {
    navigator.mediaSession.setActionHandler('play', startPlayback);
    navigator.mediaSession.setActionHandler('pause', pausePlayback);
    navigator.mediaSession.setActionHandler('nexttrack', () => skipTrack(1));
    navigator.mediaSession.setActionHandler('previoustrack', () => skipTrack(-1));
  } catch {}

  /* ================= Алерты ================= */

  // Алерт хранится как функция построения: при смене языка он перерисовывается с теми же числами.
  let buildActiveAlert = null;

  function showAlert(kind, build) {
    activeAlertKind = kind;
    buildActiveAlert = build;
    paintAlert();
    byId('alert').hidden = false;
  }

  function paintAlert() {
    if (!buildActiveAlert) return;
    const { message, buttons } = buildActiveAlert();
    byId('alertText').textContent = message;

    const buttonRow = byId('alertRow');
    buttonRow.innerHTML = '';
    buttons.forEach(([label, onClick, isPrimary]) => {
      const button = document.createElement('button');
      button.className = isPrimary ? 'ghost hot' : 'ghost';
      button.textContent = label;
      button.onclick = onClick;
      buttonRow.append(button);
    });
  }

  function hideAlert() {
    activeAlertKind = '';
    buildActiveAlert = null;
    byId('alert').hidden = true;
  }

  /* ================= Ритм фокуса ================= */

  const canPostponeFlow = () => state.focusStreakMs < FLOW_CEILING_MS;
  let breakDueHasFlowButton = false;

  function postponeBreakReminder(delayMs) {
    state.snoozeUntil = Date.now() + delayMs;
    state.snoozeCount++;
    hideAlert();
    saveState();
  }

  // Напоминание о перерыве. «В потоке» откладывает на 25 минут, но не дальше потолка 2 часов без перерыва.
  function showBreakDueAlert() {
    const breakMinutes = Math.round(getNextBreakMs() / MINUTE_MS);
    const focusMs = state.focusStreakMs;
    const hasFlowButton = canPostponeFlow();
    breakDueHasFlowButton = hasFlowButton;
    showAlert('breakDue', () => {
      const buttons = [
        [t('alert.startBreak'), startBreak, true],
        [t('alert.snooze'), () => postponeBreakReminder(SNOOZE_MS)],
      ];
      if (hasFlowButton) {
        buttons.splice(1, 0, [t('alert.flow'), () => postponeBreakReminder(Math.min(FLOW_SNOOZE_MS, FLOW_CEILING_MS - state.focusStreakMs))]);
      }
      const message = t('alert.breakDue', { focus: formatMinutes(focusMs), minutes: breakMinutes })
        + (hasFlowButton ? '' : ` ${t('alert.breakDueCeiling')}`);
      return { message, buttons };
    });
  }

  // История блоков по дням: сколько блоков, на сколько растянулись сверх ритма, сколько раз откладывали,
  // сколько перерывов взято заметно раньше напоминания. Живёт в prefs и переживает смену дня.
  function recordBlockInHistory() {
    if (state.focusStreakMs < RHYTHM_MIN_BLOCK_MS) return;
    const rhythm = getRhythm();
    const blockMs = getFocusBlockMs();
    const history = Array.isArray(prefs.rhythmHistory) ? prefs.rhythmHistory : [];
    const today = getTodayDateString();
    let entry = history.find(item => item.day === today && item.rhythmId === rhythm.id);
    if (!entry) {
      entry = { day: today, rhythmId: rhythm.id, blocks: 0, overrunMs: 0, snoozes: 0, earlyBlocks: 0 };
      history.push(entry);
    }
    entry.blocks++;
    entry.overrunMs += Math.max(0, state.focusStreakMs - blockMs);
    entry.snoozes += state.snoozeCount;
    if (state.focusStreakMs < blockMs - RHYTHM_EARLY_MARGIN_MS) entry.earlyBlocks++;
    prefs.rhythmHistory = history.slice(-RHYTHM_HISTORY_DAYS * RHYTHMS.length);
    savePrefs();
  }

  // Правило 8.3: смотрим последние дни (кроме сегодняшнего) при текущем ритме. Возвращает id ритма или null.
  function pickSuggestedRhythmId() {
    const history = Array.isArray(prefs.rhythmHistory) ? prefs.rhythmHistory : [];
    const today = getTodayDateString();
    const current = getRhythm();
    const days = history
      .filter(item => item && item.rhythmId === current.id && item.day !== today && item.blocks > 0)
      .sort((a, b) => (a.day < b.day ? -1 : 1))
      .slice(-RHYTHM_SUGGEST_MIN_DAYS);
    if (days.length < RHYTHM_SUGGEST_MIN_DAYS) return null;

    const index = RHYTHMS.indexOf(current);
    const everyDayStretched = days.every(item => item.overrunMs / item.blocks >= RHYTHM_STRETCH_THRESHOLD_MS);
    if (everyDayStretched && index < RHYTHMS.length - 1) return RHYTHMS[index + 1].id;

    const totalBlocks = days.reduce((sum, item) => sum + item.blocks, 0);
    const earlyBlocks = days.reduce((sum, item) => sum + item.earlyBlocks, 0);
    if (totalBlocks >= RHYTHM_MIN_EARLY_BLOCKS && earlyBlocks / totalBlocks >= RHYTHM_EARLY_SHARE && index > 0) return RHYTHMS[index - 1].id;
    return null;
  }

  function setRhythm(id) {
    if (!RHYTHMS.some(item => item.id === id)) return;
    prefs.rhythmId = id;
    savePrefs();
    renderRhythm();
    renderStatus();
  }

  // В начале смены (плеер ещё не запускали) предлагаем ритм; не чаще раза в неделю, решает человек.
  function maybeSuggestRhythm() {
    if (playbackMode !== 'stopped' || state.playedMs > 0 || activeAlertKind) return;
    const now = Date.now();
    if (now - (prefs.rhythmSuggestedAt || 0) < RHYTHM_SUGGEST_COOLDOWN_MS) return;
    const targetId = pickSuggestedRhythmId();
    if (!targetId) return;
    const declined = prefs.rhythmDeclined;
    if (declined && declined.id === targetId && now - declined.at < RHYTHM_DECLINE_MEMORY_MS) return;

    const current = getRhythm();
    const target = RHYTHMS.find(item => item.id === targetId);
    const label = item => `${item.focusMin}/${item.shortBreakMin}`;
    const reasonKey = target.focusMin > current.focusMin ? 'alert.stretched' : 'alert.early';
    prefs.rhythmSuggestedAt = now;
    savePrefs();
    showAlert('rhythmSuggest', () => ({
      message: t('alert.suggest', { reason: t(reasonKey), target: label(target) }),
      buttons: [
        [t('alert.suggestYes', { target: label(target) }), () => { setRhythm(target.id); hideAlert(); }, true],
        [t('alert.suggestNo', { current: label(current) }), () => {
          prefs.rhythmDeclined = { id: target.id, at: Date.now() };
          savePrefs();
          hideAlert();
        }],
      ],
    }));
  }

  /* ================= Тик таймера ================= */

  const TICK_INTERVAL_MS = 250;
  const SAVE_INTERVAL_MS = 5000;
  const MAX_TICK_STEP_MS = 5000;           // ограничиваем скачок dt после, например, приостановки вкладки
  const SHORT_PAUSE_STREAK_WARNING = 3;

  let lastTickAt = Date.now();

  function tickTimer() {
    const now = Date.now();
    const elapsed = Math.min(now - lastTickAt, MAX_TICK_STEP_MS);
    lastTickAt = now;

    if (playbackMode === 'playing') {
      state.playedMs += elapsed;
      state.focusStreakMs += elapsed;

      if (state.playedMs >= SHIFT_DURATION_MS) {
        playbackMode = 'done';
        fadeMusicBus(false);
        if (!isOnCall) playChime();
        hideAlert();
        showAlert('shiftDone', () => ({
          message: t('alert.shiftDone'),
          buttons: [[t('alert.newShift'), () => byId('reset').click()]],
        }));
      } else if (state.focusStreakMs >= getFocusBlockMs() && now >= state.snoozeUntil && activeAlertKind !== 'breakDue') {
        const breakMinutes = Math.round(getNextBreakMs() / MINUTE_MS);
        if (!isOnCall) playChime();             // во время созвона — без звука, чтобы не звенело в микрофон
        notifyUser('notify.breakTitle', 'notify.breakBody', { minutes: breakMinutes });
        showBreakDueAlert();
      } else if (activeAlertKind === 'breakDue' && breakDueHasFlowButton && !canPostponeFlow()) {
        showBreakDueAlert();                    // потолок 2 часов достигнут, пока алерт висит: убираем «В потоке»
      }
    }

    if (playbackMode === 'break' && breakEndsAt && now >= breakEndsAt) {
      endBreak(true);
      playbackMode = 'ready'; // перерыв засчитан, ждём возвращения
      playChime();
      notifyUser('notify.endTitle', 'notify.endBody');
      const nextFocusMin = getRhythm().focusMin;
      showAlert('breakEnded', () => ({
        message: t('alert.breakEnded', { minutes: nextFocusMin }),
        buttons: [[t('alert.continue'), startPlayback, true]],
      }));
    }

    renderStatus();
  }
  setInterval(tickTimer, TICK_INTERVAL_MS);
  setInterval(saveState, SAVE_INTERVAL_MS);

  const TITLE_RESET_DELAY_MS = 15_000;
  let titleNoticeKey = '';        // ключ уведомления, которое сейчас показано в заголовке вкладки
  let titleResetTimer = 0;

  function renderTitle() {
    document.title = titleNoticeKey ? '● ' + t(titleNoticeKey) : t('app.title');
  }

  function notifyUser(titleKey, bodyKey, params) {
    titleNoticeKey = titleKey;
    renderTitle();
    clearTimeout(titleResetTimer);
    titleResetTimer = setTimeout(() => { titleNoticeKey = ''; renderTitle(); }, TITLE_RESET_DELAY_MS);
    const title = t(titleKey);
    const body = t(bodyKey, params);
    try {
      if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body, silent: isOnCall });
      }
    } catch {}
  }

  /* ================= Отрисовка ================= */

  const padZero = n => String(n).padStart(2, '0');

  function formatHMS(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor(totalSeconds / 60) % 60;
    const seconds = totalSeconds % 60;
    return `${padZero(hours)}:${padZero(minutes)}:${padZero(seconds)}`;
  }

  function formatMinSec(ms) {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${padZero(minutes)}:${padZero(seconds)}`;
  }

  function formatMinutes(ms) {
    const totalMinutes = Math.round(ms / MINUTE_MS);
    return totalMinutes >= 60
      ? t('unit.hoursMinutes', { hours: Math.floor(totalMinutes / 60), minutes: totalMinutes % 60 })
      : t('unit.minutes', { minutes: totalMinutes });
  }

  function formatTrackTime(seconds) {
    return `${Math.floor(seconds / 60)}:${padZero(Math.floor(seconds % 60))}`;
  }

  function renderTrackInfo() {
    const track = getTrack();
    byId('tName').textContent = track.name;
    byId('tNum').textContent = `${padZero(state.trackIndex + 1)}/${padZero(cassette.tracks.length)}`;
    byId('tInfo').textContent = `${getTrackBpm(track)} BPM · ${track.keyLabel}`;

    [...byId('playlist').children].forEach((item, index) => {
      item.classList.toggle('cur', index === state.trackIndex);
    });

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.name,
        artist: 'Neon/Tape',
        album: 'Focus Shift',
      });
    } catch {}
  }

  function renderPlaylist() {
    byId('playlist').innerHTML = cassette.tracks.map((track, index) => (
      `<li data-i="${index}"><span>${padZero(index + 1)} · ${track.name}</span><span>${getTrackBpm(track)} BPM · ${formatTrackTime(getTrackLengthSeconds(track))}</span></li>`
    )).join('');
  }

  // Внешний вид деки под текущую кассету: тема (CSS), буква стороны, подпись на наклейке.
  function renderCassette() {
    document.querySelector('.cassette').dataset.cassette = cassette.id;
    byId('cBadge').textContent = cassette.badge;
    byId('cSub').textContent = cassette.sub;
  }

  byId('playlist').onclick = event => {
    const item = event.target.closest('li');
    if (item) skipTrack(Number(item.dataset.i) - state.trackIndex);
  };

  const STATUS_LABELS = {
    stopped: 'STOP',
    playing: '▶ PLAY',
    paused: '❚❚ PAUSE',
    break: '☕ BREAK',
    ready: 'READY',
    done: '■ END',
  };

  // Текст подсказки под плеером — зависит от текущего режима и состояния смены.
  function buildHintMessage(now, breakRemainingMs) {
    if (swapPhase === 'SELECT') return t('hint.shelf');
    if (playbackMode === 'stopped') {
      return state.playedMs ? t('hint.resume', { time: formatMinutes(state.playedMs) }) : t('hint.start');
    }
    if (playbackMode === 'ready') return t('hint.ready');
    if (playbackMode === 'done') return t('hint.done');
    if (playbackMode === 'break') return t('hint.break', { time: formatMinSec(breakRemainingMs) });
    if (state.shortPauseStreak >= SHORT_PAUSE_STREAK_WARNING) {
      return t('hint.shortPauses', { count: state.shortPauseStreak });
    }
    if (playbackMode === 'paused') {
      const pausedFor = now - pauseStartedAt;
      return t(pausedFor >= LONG_PAUSE_MS ? 'hint.pausedLong' : 'hint.paused', { time: formatMinSec(pausedFor) });
    }

    const timeLeftInBlock = getFocusBlockMs() - state.focusStreakMs;
    if (isOnCall) {
      const tail = timeLeftInBlock > 0 ? t('hint.callLeft', { time: formatMinutes(timeLeftInBlock) }) : t('hint.callOverdue');
      return t('hint.call', { tail });
    }
    return timeLeftInBlock > 0
      ? t('hint.playing', { block: formatMinutes(timeLeftInBlock), shift: formatMinutes(SHIFT_DURATION_MS - state.playedMs) })
      : t('hint.overdue');
  }

  function renderRhythm() {
    const current = getRhythm();
    byId('rhythm').innerHTML = RHYTHMS.map(item => (
      `<button type="button" class="ghost${item.id === current.id ? ' hot' : ''}" role="radio" aria-checked="${item.id === current.id}" data-id="${item.id}">${item.focusMin}/${item.shortBreakMin}</button>`
    )).join('');
    byId('rhythmInfo').textContent = t('rhythm.info', { focus: current.focusMin, short: current.shortBreakMin, every: LONG_BREAK_EVERY, long: current.longBreakMin });
  }

  byId('rhythm').onclick = event => {
    const button = event.target.closest('button[data-id]');
    if (button) setRhythm(button.dataset.id);
  };

  function renderStatus() {
    const now = Date.now();
    const track = getTrack();

    byId('sess').firstChild.textContent = formatHMS(state.playedMs);
    byId('shiftBar').style.width = `${Math.min(100, (state.playedMs / SHIFT_DURATION_MS) * 100)}%`;

    const breakRemainingMs = playbackMode === 'break' ? breakEndsAt - now : 0;
    byId('focus').textContent = playbackMode === 'break' ? formatMinSec(breakRemainingMs) : formatMinSec(state.focusStreakMs);

    const totalPauseMs = state.pauseMs + (playbackMode === 'paused' ? now - pauseStartedAt : 0);
    byId('pauses').textContent = t('lcd.pausesValue', { count: state.pauseCount, minutes: Math.round(totalPauseMs / MINUTE_MS) });
    byId('breaks').textContent = state.breakCount;
    const trackLengthSeconds = getTrackLengthSeconds(track);
    byId('tTime').textContent = `${formatTrackTime((state.step / track.stepCount) * trackLengthSeconds)} / ${formatTrackTime(trackLengthSeconds)}`;
    byId('state').textContent = swapPhase || (isOnCall && playbackMode === 'playing' ? '☎ CALL' : STATUS_LABELS[playbackMode]);

    const playButton = byId('play');
    playButton.classList.toggle('on', playbackMode === 'playing');
    playButton.textContent = playbackMode === 'playing' ? '❚❚ PAUSE' : '▶ PLAY';
    playButton.setAttribute('aria-label', t(playbackMode === 'playing' ? 'keys.pause' : 'keys.play'));
    const callButton = byId('call');
    callButton.classList.toggle('on', isOnCall);
    callButton.setAttribute('aria-pressed', String(isOnCall));
    byId('brk').textContent = t(playbackMode === 'break' ? 'keys.endBreak' : 'keys.break');

    const hint = byId('hint');
    hint.innerHTML = buildHintMessage(now, breakRemainingMs);
    // Подсказку первого запуска показываем и на низких экранах, где остальные скрыты.
    hint.classList.toggle('intro', playbackMode === 'stopped' && !state.playedMs && !swapPhase);
  }

  /* ================= Катушки кассеты ================= */

  const LEFT_REEL_X = 108;
  const RIGHT_REEL_X = 232;
  const REEL_Y = 100;
  const TAPE_LEFT_ANCHOR_X = 96;
  const TAPE_RIGHT_ANCHOR_X = 244;
  const TAPE_ANCHOR_Y = 162;
  const REEL_RADIUS_MIN = 15;
  const REEL_RADIUS_MAX = 34;
  const TAPE_LINEAR_SPEED = 140;   // скорость плёнки в px/сек, пересчитывается в угловую для каждой катушки
  const VU_METER_GAIN = 6;
  const RAD_TO_DEG = 180 / Math.PI;
  const SPOKE_COUNT = 6;

  function drawHubSpokes(group) {
    let markup = '<circle r="13" fill="#d9d3e3"/><circle r="6" fill="#07060b"/>';
    for (let i = 0; i < SPOKE_COUNT; i++) {
      const angle = i * (360 / SPOKE_COUNT);
      markup += `<rect x="-1.6" y="-11" width="3.2" height="4" fill="#07060b" transform="rotate(${angle})"/>`;
    }
    group.innerHTML = markup;
  }
  drawHubSpokes(byId('hubL'));
  drawHubSpokes(byId('hubR'));

  let reelAngles = [0, 0];
  let reelSpeed = 1;          // 0..1, плавно догоняет reelSpeedTarget (торможение и разгон при смене кассеты)
  let reelSpeedTarget = 1;
  let lastFrameAt = performance.now();

  function animateReels(timestamp) {
    const dt = (timestamp - lastFrameAt) / 1000;
    lastFrameAt = timestamp;

    const track = getTrack();
    const progress = state.step / track.stepCount;

    // Плёнка перематывается с левой катушки на правую — радиус зависит от того, сколько плёнки осталось с каждой стороны.
    const leftRadius = Math.sqrt(REEL_RADIUS_MIN ** 2 + (REEL_RADIUS_MAX ** 2 - REEL_RADIUS_MIN ** 2) * (1 - progress));
    const rightRadius = Math.sqrt(REEL_RADIUS_MIN ** 2 + (REEL_RADIUS_MAX ** 2 - REEL_RADIUS_MIN ** 2) * progress);

    byId('packL').setAttribute('r', leftRadius.toFixed(1));
    byId('packR').setAttribute('r', rightRadius.toFixed(1));
    byId('tapeLines').innerHTML =
      `<path d="M${LEFT_REEL_X - leftRadius} ${REEL_Y} L${TAPE_LEFT_ANCHOR_X} ${TAPE_ANCHOR_Y} H${TAPE_RIGHT_ANCHOR_X} L${RIGHT_REEL_X + rightRadius} ${REEL_Y}"/>`;

    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    reelSpeed += (reelSpeedTarget - reelSpeed) * Math.min(1, dt * (reelSpeedTarget ? 4 : 7));
    if (playbackMode === 'playing' && !reducedMotion) {
      reelAngles[0] += (TAPE_LINEAR_SPEED / leftRadius) * dt * RAD_TO_DEG * reelSpeed;
      reelAngles[1] += (TAPE_LINEAR_SPEED / rightRadius) * dt * RAD_TO_DEG * reelSpeed;
    }
    byId('hubL').setAttribute('transform', `translate(${LEFT_REEL_X} ${REEL_Y}) rotate(${reelAngles[0] % 360})`);
    byId('hubR').setAttribute('transform', `translate(${RIGHT_REEL_X} ${REEL_Y}) rotate(${reelAngles[1] % 360})`);

    if (levelAnalyser) {
      const samples = new Uint8Array(levelAnalyser.fftSize);
      levelAnalyser.getByteTimeDomainData(samples);
      let sumSquares = 0;
      for (const sample of samples) sumSquares += ((sample - 128) / 128) ** 2;
      const level = Math.min(1, Math.sqrt(sumSquares / samples.length) * VU_METER_GAIN);
      byId('vuL').style.width = `${level * 100}%`;
      byId('vuR').style.width = `${Math.min(1, level * (.85 + Math.random() * .25)) * 100}%`;
    }

    requestAnimationFrame(animateReels);
  }
  requestAnimationFrame(animateReels);

  /* ================= Смена кассеты ================= */

  const TAPE_STOP_S = .6;
  const TAPE_START_S = .5;
  const TAPE_STOP_CENTS = -4800;    // на сколько «падает» высота при остановке ленты
  const EJECT_MS = 380;
  const INSERT_MS = 420;

  // Смена кассеты нейтральна для смены: playbackMode не трогаем, поэтому tickTimer продолжает считать
  // время и фокус-блок. Флаг только глушит планировщик музыки на время, пока кассета вынута.
  let isSwapping = false;
  let swapPhase = '';              // '' | 'EJECT' | 'SELECT' | 'LOADING' — показывается на LCD
  let shelfSelectedId = null;
  let resolveShelfChoice = null;

  const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const deckCassetteSvg = () => document.querySelector('.cassette > svg');

  // Остановка ленты: высота всех голосов плавно падает вместе с затуханием шины.
  function tapeStopSound() {
    if (!audioCtx) return;
    if (tapeBend) {
      const now = audioCtx.currentTime;
      tapeBend.offset.cancelScheduledValues(now);
      tapeBend.offset.setValueAtTime(tapeBend.offset.value, now);
      tapeBend.offset.linearRampToValueAtTime(TAPE_STOP_CENTS, now + TAPE_STOP_S);
    }
    fadeMusicBus(false);
  }

  function tapeStartSound() {
    if (!audioCtx || !tapeBend) return;
    const now = audioCtx.currentTime;
    tapeBend.offset.cancelScheduledValues(now);
    tapeBend.offset.setValueAtTime(TAPE_STOP_CENTS, now);
    tapeBend.offset.linearRampToValueAtTime(0, now + TAPE_START_S);
  }

  function resetTapeBend() {
    if (!audioCtx || !tapeBend) return;
    tapeBend.offset.cancelScheduledValues(audioCtx.currentTime);
    tapeBend.offset.setValueAtTime(0, audioCtx.currentTime);
  }

  // Механический «клац» — идёт мимо шины музыки, которая в этот момент заглушена.
  function playClack() {
    if (!audioCtx || audioCtx.state !== 'running') return;
    const startTime = audioCtx.currentTime + .01;
    playNoiseHit(startTime, 'bandpass', 1100, .3, .06, 1.2, masterGain);

    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    oscillator.frequency.setValueAtTime(150, startTime);
    oscillator.frequency.exponentialRampToValueAtTime(60, startTime + .07);
    rampEnvelope(gain, startTime, .35, .002, .09);
    oscillator.connect(gain).connect(masterGain);
    oscillator.start(startTime);
    oscillator.stop(startTime + .15);
  }

  // Новая кассета: данные, настройки, шина музыки, вся отрисовка. Трек всегда с первого.
  function applyCassette(id) {
    const next = CASSETTES.find(item => item.id === id);
    const changed = next.id !== cassette.id;
    cassette = next;
    if (changed) {
      prefs.cassetteId = cassette.id;
      savePrefs();
      state.trackIndex = 0;
      state.step = 0;
      saveState();
    }
    updateOrganic();
    if (audioCtx) buildMusicChain();
    renderCassette();
    renderPlaylist();
    renderTrackInfo();
    renderSoundPanel();
  }

  // Мини-копия деки для полки: тот же SVG, но с уникальными id (иначе градиенты берутся от чужой темы).
  function buildShelfItem(item, index) {
    const suffix = `-m${index}`;
    const markup = deckCassetteSvg().outerHTML
      .replace(/id="([^"]+)"/g, `id="$1${suffix}"`)
      .replace(/url\(#([^)]+)\)/g, `url(#$1${suffix})`)
      .replace(/href="#([^"]+)"/g, `href="#$1${suffix}"`);

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'shelf-item cassette';
    button.dataset.cassette = item.id;
    button.dataset.id = item.id;
    button.setAttribute('role', 'option');
    button.setAttribute('aria-label', t('shelf.item', { badge: item.badge, sub: item.sub }));
    button.innerHTML = markup;
    button.querySelector('.t-badge').textContent = item.badge;
    button.querySelector('.t-name').textContent = item.shelfName;
    button.querySelector('.t-num').textContent = `${item.tracks.length} TRK`;
    button.querySelector('.t-sub').textContent = item.sub;
    return button;
  }

  function selectShelfItem(id, smooth = true) {
    shelfSelectedId = id;
    [...byId('shelf').children].forEach(node => {
      const isSelected = node.dataset.id === id;
      node.classList.toggle('sel', isSelected);
      node.setAttribute('aria-selected', String(isSelected));
      if (isSelected) {
        node.focus({ preventScroll: true });
        node.scrollIntoView({ inline: 'center', block: 'nearest', behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'instant' });
      }
    });
  }

  // Соседняя кассета по кругу: общая часть для клавиш ←/→ и кнопок ◀ ▶.
  function stepShelf(step) {
    const ids = CASSETTES.map(item => item.id);
    selectShelfItem(ids[(ids.indexOf(shelfSelectedId) + step + ids.length) % ids.length]);
  }

  // Кнопки полки видны только пока ждём выбор.
  function setShelfControls(visible) {
    ['shelfPrev', 'shelfNext', 'shelfActions'].forEach(id => { byId(id).hidden = !visible; });
  }

  byId('shelfPrev').onclick = () => stepShelf(-1);
  byId('shelfNext').onclick = () => stepShelf(1);
  byId('shelfInsert').onclick = () => chooseFromShelf(shelfSelectedId);
  byId('shelfCancel').onclick = () => chooseFromShelf(cassette.id);

  function chooseFromShelf(id) {
    if (resolveShelfChoice) resolveShelfChoice(id);
    resolveShelfChoice = null;
  }

  // Свайп по полке на телефоне: выбранной считаем кассету, ближайшую к центру.
  let shelfScrollTimer = 0;
  byId('shelf').addEventListener('scroll', () => {
    clearTimeout(shelfScrollTimer);
    shelfScrollTimer = setTimeout(() => {
      const shelf = byId('shelf');
      const centerX = shelf.getBoundingClientRect().left + shelf.clientWidth / 2;
      let nearest = null;
      let nearestDistance = Infinity;
      for (const node of shelf.children) {
        const rect = node.getBoundingClientRect();
        const distance = Math.abs(rect.left + rect.width / 2 - centerX);
        if (distance < nearestDistance) {
          nearest = node;
          nearestDistance = distance;
        }
      }
      if (nearest && nearest.dataset.id !== shelfSelectedId) {
        shelfSelectedId = nearest.dataset.id;
        [...shelf.children].forEach(node => node.classList.toggle('sel', node === nearest));
      }
    }, 80);
  });

  byId('shelf').addEventListener('click', event => {
    const item = event.target.closest('.shelf-item');
    if (item) chooseFromShelf(item.dataset.id);
  });

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  // Главный сценарий: ⏏ → остановка ленты → полка → выбор → вставка → разгон.
  async function swapCassette() {
    if (isSwapping) return;
    isSwapping = true;
    const deck = document.querySelector('.cassette');
    const svg = deckCassetteSvg();
    const shelf = byId('shelf');
    let ejectAnimation = null;

    try {
      // 1. EJECT: лента тормозит, кассета выезжает вверх.
      swapPhase = 'EJECT';
      deck.classList.add('swapping');
      renderStatus();
      if (playbackMode === 'playing') tapeStopSound();
      reelSpeedTarget = 0;

      const reduced = prefersReducedMotion();
      ejectAnimation = svg.animate(
        reduced
          ? [{ opacity: 1 }, { opacity: 0 }]
          : [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-40%) rotate(-4deg)', opacity: 0 }],
        { duration: reduced ? 150 : EJECT_MS, easing: 'ease-in', fill: 'forwards' },
      );
      await Promise.all([ejectAnimation.finished, wait(TAPE_STOP_S * 1000)]);
      playClack();

      // 2. Полка: ждём выбор. Esc или повторное E — оставить текущую.
      shelf.replaceChildren(...CASSETTES.map(buildShelfItem));
      shelf.hidden = false;
      swapPhase = 'SELECT';
      renderStatus();
      setShelfControls(true);
      selectShelfItem(cassette.id, false);
      shelf.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduced ? 100 : 200 });

      const chosenId = await new Promise(resolve => { resolveShelfChoice = resolve; });

      // 3. Вставка: данные и тема меняются, кассета «летит» с полки на место (FLIP) или проявляется (reduced motion).
      swapPhase = 'LOADING';
      renderStatus();
      const chosenItem = [...shelf.children].find(node => node.dataset.id === chosenId);
      const firstRect = chosenItem.getBoundingClientRect();
      setShelfControls(false);

      applyCassette(chosenId);
      ejectAnimation.cancel();
      ejectAnimation = null;
      shelf.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150 }).finished.then(() => { shelf.hidden = true; });

      let insertAnimation;
      if (reduced) {
        insertAnimation = svg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
      } else {
        const lastRect = svg.getBoundingClientRect();
        const dx = firstRect.left - lastRect.left;
        const dy = firstRect.top - lastRect.top;
        const sx = firstRect.width / lastRect.width;
        const sy = firstRect.height / lastRect.height;
        insertAnimation = svg.animate(
          [{ transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` }, { transformOrigin: '0 0', transform: 'none' }],
          { duration: INSERT_MS, easing: 'cubic-bezier(.2, .8, .2, 1)' },
        );
      }
      await insertAnimation.finished;
      playClack();
      reelSpeedTarget = 1;
      await wait(250);
    } finally {
      // Что бы ни случилось по дороге, деку возвращаем в рабочее состояние.
      if (ejectAnimation) ejectAnimation.cancel();
      reelSpeedTarget = 1;
      shelf.hidden = true;
      setShelfControls(false);
      deck.classList.remove('swapping');
      resolveShelfChoice = null;
      swapPhase = '';
      isSwapping = false;
      resumeAfterSwap();
      renderStatus();
    }
  }

  // Если до смены играло — музыка возобновляется сама (с «разгоном» ленты); на паузе и перерыве остаётся тишина.
  function resumeAfterSwap() {
    if (!audioCtx) return;
    if (playbackMode === 'playing' && !isOnCall) {
      nextStepTime = audioCtx.currentTime + .15;
      tapeStartSound();
      fadeMusicBus(true);
    } else {
      resetTapeBend();
    }
  }

  byId('eject').onclick = swapCassette;
  document.querySelector('.cassette > svg').addEventListener('click', swapCassette);

  document.addEventListener('keydown', event => {
    if (event.target.tagName === 'INPUT' || event.ctrlKey || event.metaKey || event.altKey) return;

    if (event.code === 'KeyM') {
      event.preventDefault();
      toggleCall();
      return;
    }
    if (event.code === 'KeyE') {
      event.preventDefault();
      if (!isSwapping) swapCassette();
      else if (swapPhase === 'SELECT') chooseFromShelf(cassette.id);
      return;
    }
    if (swapPhase !== 'SELECT') return;

    if (event.code === 'Escape') {
      event.preventDefault();
      chooseFromShelf(cassette.id);
    } else if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
      event.preventDefault();
      stepShelf(event.code === 'ArrowLeft' ? -1 : 1);
    } else if (event.code === 'Enter') {
      // На «Отмена», ◀ ▶ и RU/EN Enter нажимает саму кнопку, а не вставляет кассету.
      if (event.target.closest('.shelf-nav, .shelf-actions, .lang')) return;
      event.preventDefault();
      chooseFromShelf(shelfSelectedId);
    }
  });


  /* ================= Язык ================= */

  function renderLangSwitch() {
    document.querySelectorAll('.lang button').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.lang === getLang()));
    });
  }

  // Меняет язык на лету: музыку, таймер и открытый алерт не трогает, только перерисовывает тексты.
  function changeLanguage(lang) {
    prefs.lang = lang;
    savePrefs();
    setLang(lang);
    [...byId('shelf').children].forEach(node => {
      const item = CASSETTES.find(entry => entry.id === node.dataset.id);
      node.setAttribute('aria-label', t('shelf.item', { badge: item.badge, sub: item.sub }));
    });
    renderTexts();
  }

  function renderTexts() {
    renderLangSwitch();
    renderRhythm();
    renderSoundPanel();
    renderResetButton();
    renderStatus();
    renderTitle();
    paintAlert();
  }

  document.querySelector('.lang').onclick = event => {
    const button = event.target.closest('button[data-lang]');
    if (button && button.dataset.lang !== getLang()) changeLanguage(button.dataset.lang);
  };

  /* ================= Инициализация ================= */

  updateOrganic();
  renderPlaylist();
  renderCassette();
  renderTrackInfo();
  renderTexts();
  maybeSuggestRhythm();

  // Service worker регистрируется только в собранной версии (где есть manifest).
  if (document.querySelector('link[rel="manifest"]') && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
