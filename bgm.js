/* ==========================================================================
 * bgm.js — 程序化循环 BGM（Web Audio 振荡器 + 噪声鼓点，零音频文件）
 * 暴露 window.BGM：{ start, stop, toggle, setScene, isPlaying, ensureStarted }
 *   - start()/stop() 手动控制
 *   - setScene('home' | 'battle') 切换曲风（home = C 大调明快 / battle = A 小调紧张）
 *   - 首次用户手势后调用 ensureStarted()（由 index.html 全局 click once 触发）
 *   - 状态持久化：localStorage['lingo.bgm'] = 'on' | 'off'（默认 on）
 * ========================================================================== */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'lingo.bgm';

  /* ---------- 调参 ---------- */
  var BPM_HOME = 72;
  var BPM_BATTLE = 92;
  var LOOKAHEAD_MS = 25;     // setInterval 轮询间隔
  var SCHEDULE_AHEAD_S = 0.15; // 每次预调度时长

  /* ---------- 音符表（频率，Hz） ---------- */
  function n(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  /* C 大调和弦进行（每小节一个和弦，8 小节循环）：C - Am - F - G - C - Am - F - G */
  /* 用 MIDI 编号表示（中央 C = 60），琶音只取和弦内的 4 个音 */
  var PROG_HOME = [
    { bass: n(36), arp: [n(60), n(64), n(67), n(72)] }, // C
    { bass: n(33), arp: [n(57), n(60), n(64), n(69)] }, // Am
    { bass: n(29), arp: [n(53), n(57), n(60), n(65)] }, // F
    { bass: n(31), arp: [n(55), n(59), n(62), n(67)] }, // G
    { bass: n(36), arp: [n(60), n(64), n(67), n(72)] }, // C
    { bass: n(33), arp: [n(57), n(60), n(64), n(69)] }, // Am
    { bass: n(29), arp: [n(53), n(57), n(60), n(65)] }, // F
    { bass: n(31), arp: [n(55), n(59), n(62), n(67)] }  // G
  ];

  /* A 小调进行（紧张感）：Am - F - C - G - Am - F - E - E */
  var PROG_BATTLE = [
    { bass: n(33), arp: [n(57), n(60), n(64), n(69)] }, // Am
    { bass: n(29), arp: [n(53), n(57), n(60), n(65)] }, // F
    { bass: n(36), arp: [n(60), n(64), n(67), n(72)] }, // C
    { bass: n(31), arp: [n(55), n(59), n(62), n(67)] }, // G
    { bass: n(33), arp: [n(57), n(60), n(64), n(69)] }, // Am
    { bass: n(29), arp: [n(53), n(57), n(60), n(65)] }, // F
    { bass: n(28), arp: [n(52), n(56), n(59), n(64)] }, // E
    { bass: n(28), arp: [n(52), n(56), n(59), n(64)] }  // E
  ];

  /* ---------- 运行态 ---------- */
  var ctx = null;
  var masterGain = null;
  var timerId = null;
  var nextNoteTime = 0;
  var currentStep = 0;    // 八分音符步计数（= step % 8 每小节）
  var currentBar = 0;    // 小节号
  var scene = 'home';
  var enabled = readEnabled();
  var playing = false;

  function readEnabled() {
    try {
      var v = localStorage.getItem(STORAGE_KEY);
      return v === 'off' ? false : true;
    } catch (e) { return true; }
  }
  function writeEnabled(v) {
    try { localStorage.setItem(STORAGE_KEY, v ? 'on' : 'off'); } catch (e) {}
  }

  function ensureCtx() {
    if (ctx) return ctx;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.18; // 整体音量（轻柔）
    masterGain.connect(ctx.destination);
    return ctx;
  }

  /* ---------- 单音色工具 ---------- */
  function playNote(freq, t, dur, type, vol) {
    if (!ctx) return;
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = type || 'triangle';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.25, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(masterGain);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  /* 鼓点：用短噪声 + 低通滤波模拟 kick */
  function playKick(t) {
    if (!ctx) return;
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(0.6, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(g); g.connect(masterGain);
    osc.start(t); osc.stop(t + 0.2);
  }

  /* 噪声 hats（hi-hat） */
  function playHat(t) {
    if (!ctx) return;
    var bufferSize = ctx.sampleRate * 0.05;
    var buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    var src = ctx.createBufferSource();
    src.buffer = buffer;
    var hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 7000;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    src.connect(hp); hp.connect(g); g.connect(masterGain);
    src.start(t); src.stop(t + 0.06);
  }

  /* ---------- 调度器 ---------- */
  function scheduleStep() {
    if (!ctx) return;
    var bpm = scene === 'battle' ? BPM_BATTLE : BPM_HOME;
    var secondsPerStep = 60 / bpm / 2; // 八分音符

    var prog = scene === 'battle' ? PROG_BATTLE : PROG_HOME;
    var bar = Math.floor(currentStep / 8) % prog.length;
    var stepInBar = currentStep % 8;
    var chord = prog[bar];

    /* 鼓点：每小节 1、3、5、7 步 kick，偶数步 hat */
    if (stepInBar % 2 === 0) playKick(nextNoteTime);
    if (stepInBar % 2 === 1) playHat(nextNoteTime);

    /* 贝斯：每小节第 0 步弹低音 */
    if (stepInBar === 0) playNote(chord.bass, nextNoteTime, secondsPerStep * 3, 'sine', 0.35);

    /* 琶音：按 4 个音轮播，每步一个 */
    var arpIdx = stepInBar % 4;
    playNote(chord.arp[arpIdx], nextNoteTime, secondsPerStep * 0.9, 'triangle', 0.22);

    nextNoteTime += secondsPerStep;
    currentStep++;
  }

  function scheduler() {
    if (!ctx) return;
    while (nextNoteTime < ctx.currentTime + SCHEDULE_AHEAD_S) {
      scheduleStep();
    }
  }

  /* ---------- 对外 API ---------- */
  function start() {
    if (playing) return;
    var c = ensureCtx();
    if (!c) return;
    if (c.state === 'suspended') c.resume();
    nextNoteTime = c.currentTime + 0.05;
    currentStep = 0; currentBar = 0;
    timerId = setInterval(scheduler, LOOKAHEAD_MS);
    playing = true;
  }

  function stop() {
    if (timerId !== null) { clearInterval(timerId); timerId = null; }
    playing = false;
  }

  function toggle() {
    enabled = !enabled;
    writeEnabled(enabled);
    if (enabled) start(); else stop();
  }

  function setScene(s) {
    if (s === 'home' || s === 'battle') scene = s;
  }

  function ensureStarted() {
    if (!enabled) return;
    start();
  }

  root.BGM = {
    start: start,
    stop: stop,
    toggle: toggle,
    setScene: setScene,
    ensureStarted: ensureStarted,
    isPlaying: function () { return playing; },
    isEnabled: function () { return enabled; }
  };

  /* ---------- 首次手势即启动（跨 topbar / battle 所有点击） ---------- */
  function onFirstGesture() {
    root.removeEventListener('pointerdown', onFirstGesture);
    root.removeEventListener('keydown', onFirstGesture);
    ensureStarted();
  }
  root.addEventListener('pointerdown', onFirstGesture);
  root.addEventListener('keydown', onFirstGesture);
})(typeof window !== 'undefined' ? window : this);
