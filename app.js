(() => {
  /* ================= Конфигурация ================= */

  const MINUTE_MS = 60_000;
  const HOUR_MS = 60 * MINUTE_MS;

  const SHIFT_DURATION_MS = 8 * HOUR_MS;      // длительность смены
  const FOCUS_BLOCK_MS = 50 * MINUTE_MS;      // блок фокуса до перерыва
  const LONG_PAUSE_MS = 5 * MINUTE_MS;        // пауза такой длины засчитывается как перерыв
  const SNOOZE_MS = 10 * MINUTE_MS;           // на сколько откладывается напоминание о перерыве

  const SHORT_BREAK_MS = 10 * MINUTE_MS;
  const LONG_BREAK_MS = 20 * MINUTE_MS;
  const LONG_BREAK_EVERY = 4;                 // каждый 4-й перерыв — длинный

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

  // Кассета = данные (треки, движок) + подпись на наклейке. Цвета и шрифт — в style.css по [data-cassette].
  const CASSETTES = [
    { id: 'lofi', badge: 'A', shelfName: 'LOFI SHIFT', sub: 'LOFI · C-60 · TYPE I', engine: 'lofi', tracks: RAW_TRACKS.map(withDerivedTiming) },
    { id: 'industrial', badge: 'B', shelfName: 'INDUSTRIAL', sub: 'INDUSTRIAL · C-60 · TYPE II', engine: 'chip', tracks: CHIP_RAW_TRACKS.map(withDerivedTiming) },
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

  let audioCtx, masterGain, musicBus, tapeToneFilter, levelAnalyser, echoDelay, wowFlutterGain, noiseBuffer, tapeHiss, tapeBend;
  let nextStepTime = 0;

  const midiToFrequency = midiNote => 440 * Math.pow(2, (midiNote - 69) / 12);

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
    tapeToneFilter.connect(masterGain);

    levelAnalyser = audioCtx.createAnalyser();
    levelAnalyser.fftSize = 512;
    tapeToneFilter.connect(levelAnalyser);

    // Медленный LFO даёт эффект «плывущей» высоты тона (wow & flutter) всем голосам, что к нему подключены.
    const wowFlutterLfo = audioCtx.createOscillator();
    wowFlutterLfo.frequency.value = .35;
    wowFlutterGain = audioCtx.createGain();
    wowFlutterGain.gain.value = 7;
    wowFlutterLfo.connect(wowFlutterGain);
    wowFlutterLfo.start();

    // «Тормоз ленты»: один источник смещения высоты в центах, подключается к detune каждого голоса (bendPitch).
    if (audioCtx.createConstantSource) {
      tapeBend = audioCtx.createConstantSource();
      tapeBend.offset.value = 0;
      tapeBend.start();
    }

    noiseBuffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
    const noiseData = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1;

    buildMusicChain();
  }

  /*
   * Шина музыки вместе с эхо и шумом плёнки. Пересобирается при смене кассеты: старую шину
   * отключаем целиком, и всё, что уже запланировано на ней (хвосты аккордов, эхо), замолкает
   * разом, а не вылезает после вставки новой кассеты.
   */
  function buildMusicChain() {
    if (musicBus) musicBus.disconnect();
    if (tapeHiss) {
      try { tapeHiss.stop(); } catch {}
      tapeHiss = null;
    }
    const isChip = cassette.engine === 'chip';

    // Шина глушится fadeMusicBus() на паузе и включается при игре.
    musicBus = audioCtx.createGain();
    musicBus.gain.value = 0;
    musicBus.connect(tapeToneFilter);
    tapeToneFilter.frequency.value = isChip ? 9500 : 3800;

    // Короткий фидбэк-дилей для партии лида.
    echoDelay = audioCtx.createDelay(1.5);
    echoDelay.delayTime.value = isChip ? .27 : .42;
    const echoFeedback = audioCtx.createGain();
    echoFeedback.gain.value = isChip ? .25 : .33;
    const echoFilter = audioCtx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = isChip ? 3200 : 1800;
    echoDelay.connect(echoFilter).connect(echoFeedback).connect(echoDelay);
    echoFilter.connect(musicBus);

    // Постоянный шум плёнки — только у лофи; у цифрового чипа его нет.
    if (!isChip) {
      tapeHiss = audioCtx.createBufferSource();
      tapeHiss.buffer = noiseBuffer;
      tapeHiss.loop = true;
      const hissFilter = audioCtx.createBiquadFilter();
      hissFilter.type = 'highpass';
      hissFilter.frequency.value = 4000;
      const hissGain = audioCtx.createGain();
      hissGain.gain.value = .012;
      tapeHiss.connect(hissFilter).connect(hissGain).connect(musicBus);
      tapeHiss.start();
    }
  }

  // Подключает голос к общему «тормозу ленты».
  function bendPitch(oscillator) {
    if (tapeBend) tapeBend.connect(oscillator.detune);
  }

  // Экспоненциальная атака-затухание громкости: 0 → peakLevel → ~0.
  function rampEnvelope(gain, startTime, peakLevel, attackTime, decayTime) {
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peakLevel, startTime + attackTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + attackTime + decayTime);
  }

  function playChord(startTime, midiNotes, duration) {
    const chordFilter = audioCtx.createBiquadFilter();
    chordFilter.type = 'lowpass';
    chordFilter.frequency.value = 1500;
    chordFilter.connect(musicBus);

    midiNotes.forEach(note => {
      ['sine', 'triangle'].forEach((waveType, voiceIndex) => {
        const isHarmonyVoice = voiceIndex === 1;
        const oscillator = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        oscillator.type = waveType;
        oscillator.frequency.value = midiToFrequency(note);
        oscillator.detune.value = isHarmonyVoice ? 6 : -4;
        wowFlutterGain.connect(oscillator.detune);
        bendPitch(oscillator);

        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.exponentialRampToValueAtTime(isHarmonyVoice ? .018 : .045, startTime + .04);
        gain.gain.exponentialRampToValueAtTime(isHarmonyVoice ? .006 : .018, startTime + duration * .7);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + .4);

        oscillator.connect(gain).connect(chordFilter);
        oscillator.start(startTime);
        oscillator.stop(startTime + duration + .5);
      });
    });
  }

  function playBassNote(startTime, midiNote, duration) {
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();
    oscillator.type = 'sine';
    oscillator.frequency.value = midiToFrequency(midiNote);
    bendPitch(oscillator);
    filter.type = 'lowpass';
    filter.frequency.value = 400;

    rampEnvelope(gain, startTime, .2, .02, duration);
    oscillator.connect(filter).connect(gain).connect(musicBus);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + .1);
  }

  function playKick(startTime) {
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    oscillator.frequency.setValueAtTime(110, startTime);
    oscillator.frequency.exponentialRampToValueAtTime(42, startTime + .14);
    bendPitch(oscillator);

    rampEnvelope(gain, startTime, .45, .005, .3);
    oscillator.connect(gain).connect(musicBus);
    oscillator.start(startTime);
    oscillator.stop(startTime + .4);
  }

  function playNoiseHit(startTime, filterType, frequency, peakLevel, decayTime, q = 1, output = musicBus) {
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

  function playLeadNote(startTime, midiNote) {
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = midiToFrequency(midiNote);
    wowFlutterGain.connect(oscillator.detune);
    bendPitch(oscillator);

    rampEnvelope(gain, startTime, .05, .02, .7);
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
      rampEnvelope(gain, startTime + delayOffset, .12, .01, 1.1);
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
    const [degree, chordQuality] = track.chordProgression[bar % track.chordProgression.length];

    let root = track.rootNote + degree;
    if (root > track.rootNote + 6) root -= 12; // держим корень аккорда в пределах одной октавы

    const drumsActive = bar >= INTRO_BARS && bar < track.barCount - OUTRO_BARS;

    if (positionInBar === 0) {
      const chordNotes = CHORD_INTERVALS[chordQuality].map(interval => root + interval);
      playChord(time, chordNotes, stepDuration * STEPS_PER_BAR);
    }
    if (track.bassSteps.includes(positionInBar)) {
      playBassNote(time, root - 12, stepDuration * 3);
    }

    if (drumsActive) {
      if (track.kickSteps.includes(positionInBar)) playKick(time);
      if (positionInBar === 4 || positionInBar === 12) playNoiseHit(time, 'bandpass', 1700, .14, .2, .8);

      if (positionInBar % 2 === 0) {
        const hatPeakLevel = positionInBar % 4 ? .025 : .04;
        playNoiseHit(time, 'highpass', 7500, hatPeakLevel, .05);
      } else if (Math.random() < RANDOM_HI_HAT_CHANCE) {
        playNoiseHit(time, 'highpass', 8000, .012, .03);
      }
    }

    if (bar >= MELODY_START_BAR && positionInBar % 2 === 0 && Math.random() < track.leadDensity) {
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

  function getPulseWave(duty) {
    if (!pulseWaveCache[duty]) {
      const real = new Float32Array(PULSE_HARMONICS + 1);
      const imag = new Float32Array(PULSE_HARMONICS + 1);
      for (let n = 1; n <= PULSE_HARMONICS; n++) {
        real[n] = Math.sin(2 * Math.PI * n * duty) / (n * Math.PI);
        imag[n] = 2 * Math.sin(Math.PI * n * duty) ** 2 / (n * Math.PI);
      }
      pulseWaveCache[duty] = audioCtx.createPeriodicWave(real, imag);
    }
    return pulseWaveCache[duty];
  }

  // Один голос «NES-гитары»/лида: pulse-волна с быстрой атакой и затуханием за duration.
  function playPulse(startTime, midiNote, duration, duty, peakLevel, withEcho = false) {
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    oscillator.setPeriodicWave(getPulseWave(duty));
    oscillator.frequency.value = midiToFrequency(midiNote);
    bendPitch(oscillator);

    rampEnvelope(gain, startTime, peakLevel, .004, duration);
    oscillator.connect(gain).connect(musicBus);
    if (withEcho) gain.connect(echoDelay);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + .08);
  }

  function playTriangleBass(startTime, midiNote, duration) {
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.value = midiToFrequency(midiNote);
    bendPitch(oscillator);

    rampEnvelope(gain, startTime, .26, .006, duration);
    oscillator.connect(gain).connect(musicBus);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + .1);
  }

  function playChipKick(startTime) {
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(180, startTime);
    oscillator.frequency.exponentialRampToValueAtTime(46, startTime + .1);
    bendPitch(oscillator);

    rampEnvelope(gain, startTime, .5, .003, .17);
    oscillator.connect(gain).connect(musicBus);
    oscillator.start(startTime);
    oscillator.stop(startTime + .25);
  }

  // «Холодный» пэд: тихая pulse 50% с медленной атакой и тусклым фильтром.
  function playChipPad(startTime, midiNotes, duration) {
    const padFilter = audioCtx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 1100;
    padFilter.connect(musicBus);

    midiNotes.forEach(note => {
      const oscillator = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      oscillator.setPeriodicWave(getPulseWave(.5));
      oscillator.frequency.value = midiToFrequency(note);
      bendPitch(oscillator);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(.02, startTime + .6);
      gain.gain.exponentialRampToValueAtTime(.012, startTime + duration * .8);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + .3);
      oscillator.connect(gain).connect(padFilter);
      oscillator.start(startTime);
      oscillator.stop(startTime + duration + .4);
    });
  }

  const CHIP_SECTION_BARS = 8;       // секция из 8 тактов: 0 — только риф, 1 — риф + арпеджио, 2 — риф + лид, 3 — всё сразу
  const CHIP_MOTIF_STEPS = STEPS_PER_BAR * 2;

  // Планирует один 1/16-шаг SIDE B: пэд, бас, «чугги», арпеджио, лид и ударные.
  function scheduleChipStep(track, stepIndex, time, stepDuration) {
    const bar = Math.floor(stepIndex / STEPS_PER_BAR);
    const positionInBar = stepIndex % STEPS_PER_BAR;
    const section = Math.floor(bar / CHIP_SECTION_BARS) % 4;
    const barRoot = track.rootNote + track.bars[bar % track.bars.length];

    const isIntro = bar < INTRO_BARS;
    const isOutro = bar >= track.barCount - OUTRO_BARS;
    const drumsActive = !isIntro && !isOutro;
    const barDuration = stepDuration * STEPS_PER_BAR;

    if (positionInBar === 0 && bar % 2 === 0) {
      playChipPad(time, [barRoot + 12, barRoot + 19, barRoot + 24], barDuration * 2);
    }

    if (drumsActive) {
      if (positionInBar % 4 === 0) playTriangleBass(time, barRoot, stepDuration * 3.4);

      const riffOffset = track.riff[positionInBar];
      if (riffOffset !== null) playPulse(time, barRoot + 12 + riffOffset, stepDuration * 1.7, .25, .085);
    }

    if (isIntro || section === 1 || section === 3) {
      const arpOffset = track.arp[positionInBar % track.arp.length];
      playPulse(time, barRoot + 24 + arpOffset, stepDuration * 1.4, .125, .02);
    }

    if (bar >= MELODY_START_BAR && (section === 2 || section === 3)) {
      const leadOffset = track.lead[(bar % 2) * STEPS_PER_BAR + positionInBar];
      if (leadOffset !== null) playPulse(time, barRoot + 24 + leadOffset, stepDuration * 2.2, .25, .05, true);
    }

    if (drumsActive) {
      if (track.kickSteps.includes(positionInBar)) playChipKick(time);
      if (positionInBar === 4 || positionInBar === 12) playNoiseHit(time, 'bandpass', 2600, .2, .13, .6);
      if (positionInBar === 14 && bar % 4 === 3) playNoiseHit(time, 'bandpass', 4200, .08, .4, 10); // «железный» удар
      if (bar % 4 === 3 && positionInBar >= 12) playNoiseHit(time, 'bandpass', 2600, .1, .08, .6);    // малый барабан-филл
      if (positionInBar % 2 === 0) playNoiseHit(time, 'highpass', 9500, positionInBar % 4 ? .02 : .032, .03);
    }
  }

  // Какой планировщик звучит на кассете (cassette.engine).
  const ENGINES = { lofi: scheduleLofiStep, chip: scheduleChipStep };

  const SCHEDULE_INTERVAL_MS = 25;
  const SCHEDULE_AHEAD_FOREGROUND_S = .2;
  const SCHEDULE_AHEAD_BACKGROUND_S = 1.5;    // в фоновой вкладке таймеры тормозят — планируем дальше вперёд
  const TRACK_GAP_S = 1.4;

  function runScheduler() {
    if (playbackMode !== 'playing' || !audioCtx || isSwapping) return;

    const scheduleAhead = document.hidden ? SCHEDULE_AHEAD_BACKGROUND_S : SCHEDULE_AHEAD_FOREGROUND_S;

    while (nextStepTime < audioCtx.currentTime + scheduleAhead) {
      const track = getTrack();
      const stepDuration = 60 / track.bpm / 4;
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
    if (!isSwapping) fadeMusicBus(true);  // при смене кассеты музыку включит resumeAfterSwap()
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
    state.breakCount++;
    state.focusStreakMs = 0;
    state.shortPauseStreak = 0;
    state.snoozeUntil = 0;
  }

  function startBreak() {
    initAudioEngine();
    if (playbackMode === 'playing') fadeMusicBus(false);
    if (playbackMode === 'paused') state.pauseMs += Date.now() - pauseStartedAt;

    const breakDurationMs = (state.breakCount + 1) % LONG_BREAK_EVERY === 0 ? LONG_BREAK_MS : SHORT_BREAK_MS;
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

  byId('play').onclick = () => (playbackMode === 'playing' ? pausePlayback() : startPlayback());
  byId('prev').onclick = () => skipTrack(-1);
  byId('next').onclick = () => skipTrack(1);
  byId('brk').onclick = () => (playbackMode === 'break' ? startPlayback() : startBreak());
  byId('vol').oninput = () => {
    if (masterGain) masterGain.gain.setTargetAtTime(getVolumeLevel(), audioCtx.currentTime, .05);
  };

  const RESET_CONFIRM_WINDOW_MS = 3000;
  let resetConfirmArmedAt = 0;

  byId('reset').onclick = () => {
    const resetButton = byId('reset');

    if (Date.now() - resetConfirmArmedAt > RESET_CONFIRM_WINDOW_MS) {
      resetConfirmArmedAt = Date.now();
      resetButton.textContent = 'Точно? Жми ещё раз';
      resetButton.classList.add('hot');
      return;
    }

    if (audioCtx && playbackMode === 'playing') fadeMusicBus(false);
    state = createFreshState();
    playbackMode = 'stopped';
    hideAlert();
    saveState();
    renderTrackInfo();
    renderStatus();

    resetButton.textContent = 'Новая смена';
    resetButton.classList.remove('hot');
  };

  document.addEventListener('keydown', event => {
    if (event.code === 'Space' && event.target.tagName !== 'INPUT' && !event.target.closest('.shelf')) {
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

  function showAlert(kind, message, buttons) {
    activeAlertKind = kind;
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

    byId('alert').hidden = false;
  }

  function hideAlert() {
    activeAlertKind = '';
    byId('alert').hidden = true;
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
        playChime();
        hideAlert();
        showAlert('shiftDone', 'Восемь часов отработано. Смена закрыта, выключай кассету.', [
          ['Новая смена', () => byId('reset').click()],
        ]);
      } else if (state.focusStreakMs >= FOCUS_BLOCK_MS && now >= state.snoozeUntil && activeAlertKind !== 'breakDue') {
        const breakMinutes = (state.breakCount + 1) % LONG_BREAK_EVERY === 0 ? 20 : 10;
        playChime();
        notifyUser('Пора сделать перерыв', `${breakMinutes} минут: встань, пройдись, посмотри вдаль.`);
        showAlert(
          'breakDue',
          `Ты в фокусе ${formatMinutes(state.focusStreakMs)}. Время на перерыв ${breakMinutes} минут: встань, разомнись, посмотри в окно.`,
          [
            ['Начать перерыв', startBreak, true],
            ['Ещё 10 минут', () => { state.snoozeUntil = Date.now() + SNOOZE_MS; hideAlert(); }],
          ],
        );
      }
    }

    if (playbackMode === 'break' && breakEndsAt && now >= breakEndsAt) {
      endBreak(true);
      playbackMode = 'ready'; // перерыв засчитан, ждём возвращения
      playChime();
      notifyUser('Перерыв окончен', 'Возвращайся к работе.');
      showAlert('breakEnded', 'Перерыв окончен. Новый блок фокуса — 50 минут.', [
        ['▶ Продолжить', startPlayback, true],
      ]);
    }

    renderStatus();
  }
  setInterval(tickTimer, TICK_INTERVAL_MS);
  setInterval(saveState, SAVE_INTERVAL_MS);

  const APP_TITLE = 'Неоновая кассета';
  const TITLE_RESET_DELAY_MS = 15_000;

  function notifyUser(title, body) {
    document.title = '● ' + title;
    setTimeout(() => { document.title = APP_TITLE; }, TITLE_RESET_DELAY_MS);
    try {
      if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body });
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
      ? `${Math.floor(totalMinutes / 60)} ч ${totalMinutes % 60} мин`
      : `${totalMinutes} мин`;
  }

  function formatTrackTime(seconds) {
    return `${Math.floor(seconds / 60)}:${padZero(Math.floor(seconds % 60))}`;
  }

  function renderTrackInfo() {
    const track = getTrack();
    byId('tName').textContent = track.name;
    byId('tNum').textContent = `${padZero(state.trackIndex + 1)}/${padZero(cassette.tracks.length)}`;
    byId('tInfo').textContent = `${track.bpm} BPM · ${track.keyLabel}`;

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
      `<li data-i="${index}"><span>${padZero(index + 1)} · ${track.name}</span><span>${track.bpm} BPM · ${formatTrackTime(track.lengthSeconds)}</span></li>`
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
    if (swapPhase === 'SELECT') {
      return 'Выбери кассету: <b>←/→</b> и <b>Enter</b> (на телефоне — свайп и тап). <b>Esc</b> — оставить текущую. Таймер смены идёт.';
    }
    if (playbackMode === 'stopped') {
      return state.playedMs
        ? `Смена на паузе: отработано <b>${formatMinutes(state.playedMs)}</b>. Жми PLAY, чтобы продолжить.`
        : 'Нажми <b>PLAY</b>, чтобы начать смену. Музыка генерируется прямо в браузере, без интернета.';
    }
    if (playbackMode === 'ready') {
      return 'Перерыв засчитан. Жми <b>PLAY</b>, когда будешь готов.';
    }
    if (playbackMode === 'done') {
      return 'Смена закрыта. Завтра начнётся новая автоматически.';
    }
    if (playbackMode === 'break') {
      return `Перерыв: осталось <b>${formatMinSec(breakRemainingMs)}</b>. Отойди от экрана, музыка подождёт.`;
    }
    if (state.shortPauseStreak >= SHORT_PAUSE_STREAK_WARNING) {
      return `<b>${state.shortPauseStreak} коротких пауз</b> за один блок. Фокус рвётся: лучше честный перерыв на 10 минут, чем дёргаться.`;
    }
    if (playbackMode === 'paused') {
      const pausedFor = now - pauseStartedAt;
      return pausedFor >= LONG_PAUSE_MS
        ? `Пауза ${formatMinSec(pausedFor)} — засчитаю как перерыв, когда вернёшься.`
        : `Пауза ${formatMinSec(pausedFor)}. После 5 минут она засчитается как перерыв.`;
    }

    const timeLeftInBlock = FOCUS_BLOCK_MS - state.focusStreakMs;
    return timeLeftInBlock > 0
      ? `До перерыва <b>${formatMinutes(timeLeftInBlock)}</b>. До конца смены ${formatMinutes(SHIFT_DURATION_MS - state.playedMs)}.`
      : 'Перерыв просрочен. Глазам и спине он нужнее, чем кажется.';
  }

  function renderStatus() {
    const now = Date.now();
    const track = getTrack();

    byId('sess').firstChild.textContent = formatHMS(state.playedMs);
    byId('shiftBar').style.width = `${Math.min(100, (state.playedMs / SHIFT_DURATION_MS) * 100)}%`;

    const breakRemainingMs = playbackMode === 'break' ? breakEndsAt - now : 0;
    byId('focus').textContent = playbackMode === 'break' ? formatMinSec(breakRemainingMs) : formatMinSec(state.focusStreakMs);

    const totalPauseMs = state.pauseMs + (playbackMode === 'paused' ? now - pauseStartedAt : 0);
    byId('pauses').textContent = `${state.pauseCount} · ${Math.round(totalPauseMs / MINUTE_MS)}м`;
    byId('breaks').textContent = state.breakCount;
    byId('tTime').textContent = `${formatTrackTime((state.step / track.stepCount) * track.lengthSeconds)} / ${formatTrackTime(track.lengthSeconds)}`;
    byId('state').textContent = swapPhase || STATUS_LABELS[playbackMode];

    const playButton = byId('play');
    playButton.classList.toggle('on', playbackMode === 'playing');
    playButton.textContent = playbackMode === 'playing' ? '❚❚ PAUSE' : '▶ PLAY';
    playButton.setAttribute('aria-label', playbackMode === 'playing' ? 'Пауза' : 'Играть');
    byId('brk').textContent = playbackMode === 'break' ? 'ЗАКОНЧИТЬ' : 'ПЕРЕРЫВ';

    byId('hint').innerHTML = buildHintMessage(now, breakRemainingMs);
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
    if (audioCtx) buildMusicChain();
    renderCassette();
    renderPlaylist();
    renderTrackInfo();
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
    button.setAttribute('aria-label', `Кассета SIDE ${item.badge}: ${item.sub}`);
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
      selectShelfItem(cassette.id, false);
      shelf.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduced ? 100 : 200 });

      const chosenId = await new Promise(resolve => { resolveShelfChoice = resolve; });

      // 3. Вставка: данные и тема меняются, кассета «летит» с полки на место (FLIP) или проявляется (reduced motion).
      swapPhase = 'LOADING';
      renderStatus();
      const chosenItem = [...shelf.children].find(node => node.dataset.id === chosenId);
      const firstRect = chosenItem.getBoundingClientRect();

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
    if (playbackMode === 'playing') {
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
      const ids = CASSETTES.map(item => item.id);
      const step = event.code === 'ArrowLeft' ? -1 : 1;
      selectShelfItem(ids[(ids.indexOf(shelfSelectedId) + step + ids.length) % ids.length]);
    } else if (event.code === 'Enter') {
      event.preventDefault();
      chooseFromShelf(shelfSelectedId);
    }
  });


  /* ================= Инициализация ================= */

  renderPlaylist();
  renderCassette();
  renderTrackInfo();
  renderStatus();

  // Service worker регистрируется только в собранной версии (где есть manifest).
  if (document.querySelector('link[rel="manifest"]') && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
