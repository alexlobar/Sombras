/* ============================================================
   audio.js — Efectos de sonido sintetizados con WebAudio.
   Sin archivos de audio: todo se genera al vuelo, así el juego
   pesa poco y funciona sin conexión.
   ============================================================ */
window.ES = window.ES || {};
ES.audio = (function () {
  'use strict';

  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let enabled = true;
  const last = {};

  /** El navegador solo deja crear el audio tras un toque del usuario. */
  function unlock() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.32;
        master.connect(ctx.destination);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { ctx = null; }
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    const t0 = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, freq, delay, type) {
    const t0 = ctx.currentTime + (delay || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type || 'bandpass';
    f.frequency.value = freq || 1500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.02);
  }

  const SFX = {
    click: function () { tone(760, 0.05, 'square', 0.06); },
    deny: function () { tone(170, 0.12, 'square', 0.08, 120); },
    hit: function () { noise(0.07, 0.18, 1600); },
    heavy: function () { noise(0.16, 0.3, 500); tone(90, 0.16, 'sine', 0.25, 50); },
    slash: function () { noise(0.09, 0.22, 3400, 0, 'highpass'); },
    arrow: function () { tone(1300, 0.08, 'triangle', 0.05, 500); },
    fire: function () { noise(0.3, 0.2, 600); tone(200, 0.25, 'sawtooth', 0.05, 80); },
    ice: function () { tone(1800, 0.15, 'sine', 0.06, 2600); noise(0.1, 0.1, 5000, 0, 'highpass'); },
    summon: function () { tone(180, 0.28, 'sine', 0.18, 360); tone(270, 0.3, 'triangle', 0.07, 540, 0.04); },
    unique: function () { tone(110, 0.5, 'sawtooth', 0.1, 220); tone(220, 0.5, 'sine', 0.18, 440); noise(0.4, 0.08, 300); },
    arise: function () {
      tone(70, 0.9, 'sawtooth', 0.14, 140); tone(140, 0.9, 'sine', 0.2, 420);
      noise(0.8, 0.12, 250); tone(560, 0.5, 'triangle', 0.06, 1120, 0.3);
    },
    dash: function () { noise(0.2, 0.25, 2600, 0, 'highpass'); tone(260, 0.16, 'sawtooth', 0.06, 900); },
    daggers: function () { for (let i = 0; i < 4; i++) noise(0.06, 0.14, 4200, i * 0.04, 'highpass'); },
    push: function () { tone(60, 0.6, 'sine', 0.35, 30); noise(0.5, 0.2, 200, 0, 'lowpass'); },
    swap: function () { tone(900, 0.3, 'sine', 0.12, 180); tone(180, 0.3, 'sine', 0.12, 900, 0.15); },
    blood: function () { tone(80, 0.7, 'sawtooth', 0.12, 60); tone(83, 0.7, 'sawtooth', 0.12, 62); },
    coin: function () { tone(1320, 0.05, 'square', 0.05); tone(1760, 0.08, 'square', 0.05, 0, 0.05); },
    crystal: function () { tone(1046, 0.12, 'sine', 0.08); tone(1568, 0.16, 'sine', 0.06, 0, 0.05); },
    levelup: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.22, 'triangle', 0.12, 0, i * 0.08); }); },
    boss: function () { tone(55, 1.4, 'sawtooth', 0.22, 45); tone(58, 1.4, 'sawtooth', 0.18, 47); noise(1.2, 0.1, 120, 0, 'lowpass'); },
    wave: function () { tone(440, 0.14, 'triangle', 0.1); tone(660, 0.18, 'triangle', 0.1, 0, 0.12); },
    base: function () { tone(95, 0.22, 'square', 0.12, 60); },
    death: function () { noise(0.25, 0.12, 300); },
    win: function () { [392, 523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.35, 'triangle', 0.12, 0, i * 0.11); }); },
    lose: function () { [392, 330, 262, 196].forEach(function (f, i) { tone(f, 0.4, 'sawtooth', 0.07, 0, i * 0.18); }); },
    system: function () { tone(1200, 0.06, 'sine', 0.08); tone(1600, 0.1, 'sine', 0.06, 0, 0.06); }
  };

  /** Reproduce un efecto. Repeticiones muy seguidas se ignoran (40 ms). */
  function play(name) {
    if (!enabled || !ctx || !SFX[name]) return;
    const now = performance.now();
    if (last[name] && now - last[name] < 40) return;
    last[name] = now;
    try { SFX[name](); } catch (e) { /* un fallo de audio nunca debe parar el juego */ }
  }

  function setEnabled(on) { enabled = !!on; }

  return { unlock: unlock, play: play, setEnabled: setEnabled };
})();
