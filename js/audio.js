/* ============================================================
   audio.js — Efectos de sonido y música, sintetizados con WebAudio.
   Sin archivos de audio: todo se genera al vuelo, así el juego
   pesa poco y funciona sin conexión. Si quieres usar tus propios
   sonidos, mira el apartado «SONIDOS PROPIOS» justo debajo.
   ============================================================ */
window.ES = window.ES || {};
ES.audio = (function () {
  'use strict';

  /* ============================================================
     SONIDOS PROPIOS (opcional)
     Para cambiar un efecto o una música por un archivo tuyo:
       1. Copia el archivo (mp3, ogg, wav o m4a) a la carpeta «sonidos/».
       2. Añade aquí una línea con el nombre y la ruta, por ejemplo:
            ally_joohee: 'sonidos/joohee.mp3',
            music_cave: 'sonidos/cueva.mp3',
       3. Sube la versión (ver README): el archivo se guarda para jugar sin conexión.
     Si un archivo falta o no se puede leer, suena el generado de siempre.
     · Efectos: los nombres de SFX (más abajo), p. ej. slash, punch, arise, ally_jinho…
     · Músicas (se repiten en bucle): music_ + escenario (menu, cave, forest, temple,
       camp, ice, hive, castle, lair, cartenon, desert) y music_boss (al salir un jefe).
     ============================================================ */
  const FILES = {
  };

  let ctx = null;
  let master = null;          // efectos
  let mbus = null;            // música
  let noiseBuf = null;
  let enabled = true;
  let musicOn = true, musicVol = 0.6, ducked = false;
  const MUSIC_BASE = 0.2;
  const last = {};
  const buffers = {};         // archivos propios ya cargados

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
        mbus = ctx.createGain();
        mbus.gain.value = musicLevel();
        mbus.connect(ctx.destination);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        loadFiles();
        if (want) music(want);
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { ctx = null; }
  }

  /* ---------- Archivos propios ---------- */

  function loadFiles() {
    Object.keys(FILES).forEach(function (k) {
      if (!FILES[k]) return;
      fetch(FILES[k])
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(function (b) { return new Promise(function (res, rej) { ctx.decodeAudioData(b, res, rej); }); })
        .then(function (buf) {
          buffers[k] = buf;
          // si esa música ya sonaba generada, se cambia por el archivo
          if (mus && k === 'music_' + mus.name) { const n = mus.name; stopMusic(0.3); music(n); }
        })
        .catch(function () { console.warn('Sonido propio no disponible: ' + FILES[k]); });
    });
  }
  function playBuffer(buf, dest, loop) {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = !!loop;
    src.connect(dest);
    src.start();
    return src;
  }

  /* ---------- Efectos ---------- */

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

  /** Ruido con el filtro barriendo de f0 a f1 (soplido, llamarada). */
  function sweep(dur, vol, f0, f1, delay) {
    const t0 = ctx.currentTime + (delay || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(f0, t0);
    f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0, Math.random() * 0.3); src.stop(t0 + dur + 0.02);
  }

  const SFX = {
    click: function () { tone(760, 0.05, 'square', 0.06); },
    deny: function () { tone(170, 0.12, 'square', 0.08, 120); },
    hit: function () { noise(0.07, 0.18, 1600); },
    heavy: function () { noise(0.16, 0.3, 500); tone(90, 0.16, 'sine', 0.25, 50); },
    slash: function () { noise(0.09, 0.22, 3400, 0, 'highpass'); },
    punch: function () { noise(0.07, 0.3, 700, 0, 'lowpass'); tone(150, 0.1, 'sine', 0.22, 60); },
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
    potion: function () { tone(520, 0.12, 'sine', 0.1, 900); tone(700, 0.12, 'sine', 0.08, 1200, 0.09); tone(1046, 0.25, 'triangle', 0.07, 0, 0.18); },
    buy: function () { tone(1320, 0.06, 'square', 0.05); tone(1760, 0.06, 'square', 0.05, 0, 0.06); tone(2093, 0.12, 'triangle', 0.06, 0, 0.12); },
    levelup: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.22, 'triangle', 0.12, 0, i * 0.08); }); },
    boss: function () { tone(55, 1.4, 'sawtooth', 0.22, 45); tone(58, 1.4, 'sawtooth', 0.18, 47); noise(1.2, 0.1, 120, 0, 'lowpass'); },
    wave: function () { tone(440, 0.14, 'triangle', 0.1); tone(660, 0.18, 'triangle', 0.1, 0, 0.12); },
    base: function () { tone(95, 0.22, 'square', 0.12, 60); },
    death: function () { noise(0.25, 0.12, 300); },
    win: function () { [392, 523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.35, 'triangle', 0.12, 0, i * 0.11); }); },
    lose: function () { [392, 330, 262, 196].forEach(function (f, i) { tone(f, 0.4, 'sawtooth', 0.07, 0, i * 0.18); }); },
    system: function () { tone(1200, 0.06, 'sine', 0.08); tone(1600, 0.1, 'sine', 0.06, 0, 0.06); },

    // Cazadores aliados: una llamada distinta para cada uno y el sonido de sus golpes
    ally_joohee: function () {          // sanadora: campanillas que suben
      [1047, 1319, 1568, 2093].forEach(function (f, i) { tone(f, 0.55, 'sine', 0.09, 0, i * 0.07); });
      noise(0.6, 0.04, 6000, 0.1, 'highpass');
    },
    ally_jinho: function () {           // escudo: golpe metálico y paso firme
      tone(110, 0.25, 'sine', 0.25, 70); tone(620, 0.4, 'square', 0.06); tone(931, 0.34, 'square', 0.045);
      noise(0.12, 0.2, 3200);
    },
    ally_yoonho: function () {          // tigre blanco: rugido grave
      tone(120, 0.85, 'sawtooth', 0.16, 55); tone(126, 0.85, 'sawtooth', 0.12, 58);
      noise(0.8, 0.18, 380, 0, 'lowpass'); tone(240, 0.5, 'square', 0.04, 90, 0.05);
    },
    ally_jongin: function () {          // mago de fuego: llamarada y estallido
      sweep(0.7, 0.22, 300, 2400, 0); tone(85, 0.6, 'sine', 0.3, 38, 0.35); noise(0.5, 0.18, 500, 0.35);
    },
    ally_haein: function () {           // espadachina: hoja que sale de la vaina y vibra
      noise(0.1, 0.2, 5200, 0, 'highpass'); tone(1568, 0.9, 'sine', 0.09);
      tone(2349, 0.7, 'sine', 0.05, 0, 0.01); tone(3136, 0.4, 'sine', 0.03, 0, 0.02);
    },
    heal: function () { tone(880, 0.25, 'sine', 0.07, 1320); tone(1320, 0.3, 'sine', 0.05, 1760, 0.08); },
    clang: function () { tone(740, 0.18, 'square', 0.05); tone(1110, 0.14, 'square', 0.035); noise(0.06, 0.15, 3500); },
    claw: function () { noise(0.07, 0.2, 2600, 0, 'highpass'); noise(0.07, 0.16, 2200, 0.05, 'highpass'); },
    blade: function () { noise(0.08, 0.2, 5500, 0, 'highpass'); tone(2600, 0.12, 'sine', 0.04, 1800); }
  };

  /** Reproduce un efecto (el archivo propio si lo hay). Repeticiones muy seguidas se ignoran (40 ms). */
  function play(name) {
    if (!enabled || !ctx) return;
    if (!SFX[name] && !buffers[name]) return;
    const now = performance.now();
    if (last[name] && now - last[name] < 40) return;
    last[name] = now;
    try {
      if (buffers[name]) playBuffer(buffers[name], master);
      else SFX[name]();
    } catch (e) { /* un fallo de audio nunca debe parar el juego */ }
  }

  function setEnabled(on) { enabled = !!on; }

  /* ============================================================
     Música generada
     Un secuenciador sencillo: cada escenario tiene tempo, tono, escala,
     acordes y patrones de batería y bajo. La melodía se sortea al empezar
     (dos motivos que se repiten sobre los acordes) y cambia cada 16 compases.
     Al salir un jefe se añade una capa más intensa.
     Patrones de 16 pasos: x = golpe/nota, o = octava arriba, 5 = quinta,
     0-3 = nota del acorde (arpegio), . = silencio.
     ============================================================ */
  const SCALES = {
    minor: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    harmonic: [0, 2, 3, 5, 7, 8, 11],
    hijaz: [0, 1, 4, 5, 7, 8, 10]
  };
  const SONGS = {
    // Menús: el Sistema, tranquilo
    menu: { bpm: 70, root: 45, scale: 'minor', prog: [0, 5, 3, 4], pad: 'triangle', padVol: 0.13, padCut: 1400,
      bass: 'x.......x.......', lead: 'sine', leadVol: 0.07, dens: 0.3, vib: true,
      arp: '0...2...1...2...', arpVol: 0.05, bell: true, extra: 'shimmer' },
    // Cueva: oscura, gotas de agua
    cave: { bpm: 88, root: 45, scale: 'minor', prog: [0, 0, 5, 6], pad: 'sine', padVol: 0.15,
      bass: 'x.....x...x.....', kick: 'x.........x.....', snare: '........x.......',
      lead: 'triangle', leadVol: 0.09, dens: 0.3, extra: 'drip' },
    // Bosque: flauta y viento
    forest: { bpm: 100, root: 50, scale: 'dorian', prog: [0, 3, 0, 4], pad: 'triangle', padVol: 0.11, padCut: 1600,
      bass: 'x...x.x.x...x.x.', kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.',
      lead: 'sine', leadVol: 0.1, dens: 0.45, vib: true, extra: 'wind' },
    // Templo: solemne, con gong
    temple: { bpm: 80, root: 40, scale: 'phrygian', prog: [0, 1, 0, 6], pad: 'sawtooth', padVol: 0.08, padCut: 900, choir: true,
      bass: 'x.......x..x....', kick: 'x.......x.......',
      lead: 'triangle', leadVol: 0.09, dens: 0.3, extra: 'gong' },
    // Campamento: tambores de guerra
    camp: { bpm: 116, root: 48, scale: 'minor', prog: [0, 6, 5, 6], pad: 'sawtooth', padVol: 0.06, padCut: 1100,
      bass: 'x.x.x.x.x.x.x.x.', kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
      lead: 'square', leadVol: 0.045, leadCut: 2200, dens: 0.5, extra: 'war' },
    // Hielo: campanas frías
    ice: { bpm: 84, root: 42, scale: 'minor', prog: [0, 5, 2, 6], pad: 'sine', padVol: 0.14,
      bass: 'x.......x.......', kick: 'x...............', hat: '....x.......x...',
      lead: 'sine', leadVol: 0.08, dens: 0.35, arp: '0.1.2.3.2.1.0.1.', arpVol: 0.05, bell: true },
    // Colmena: zumbido y prisa
    hive: { bpm: 124, root: 43, scale: 'phrygian', prog: [0, 0, 1, 0], pad: 'sawtooth', padVol: 0.05, padCut: 800,
      bass: 'xx.xx.xx.xx.xx.x', bassType: 'sawtooth', bassVol: 0.14, kick: 'x...x...x...x...', snare: '....x.......x...',
      hat: 'xxxxxxxxxxxxxxxx', lead: 'square', leadVol: 0.04, leadCut: 1800, dens: 0.35 },
    // Castillo del Demonio: órgano y marcha
    castle: { bpm: 128, root: 50, scale: 'harmonic', prog: [0, 5, 3, 4], pad: 'square', padVol: 0.05, padCut: 1200, choir: true,
      bass: 'x.x.o.x.x.x.o.x.', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.',
      lead: 'sawtooth', leadVol: 0.05, leadCut: 1800, dens: 0.55 },
    // Guarida de Kasaka: agua estancada
    lair: { bpm: 92, root: 47, scale: 'minor', prog: [0, 3, 5, 4], pad: 'sine', padVol: 0.14,
      bass: 'x.....x.....x...', kick: 'x.....x.........', hat: '..x.......x.....',
      lead: 'triangle', leadVol: 0.08, dens: 0.35, extra: 'drip' },
    // Cartenon: coro inquietante
    cartenon: { bpm: 72, root: 37, scale: 'phrygian', prog: [0, 1, 6, 0], pad: 'sawtooth', padVol: 0.09, padCut: 800, choir: true,
      bass: 'x...............', kick: 'x.......x.......', lead: 'sine', leadVol: 0.08, dens: 0.25, vib: true, extra: 'gong' },
    // Desierto de la Zona de penalización
    desert: { bpm: 106, root: 40, scale: 'hijaz', prog: [0, 0, 1, 0], pad: 'triangle', padVol: 0.09,
      bass: 'x..x..x.x..x..x.', kick: 'x..x....x..x....', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.x.',
      lead: 'sawtooth', leadVol: 0.05, leadCut: 2000, dens: 0.55, vib: true, extra: 'wind' }
  };

  let mus = null;             // la música que suena
  let want = null;            // la que debería sonar (aunque esté apagada o el audio aún no exista)

  function musicLevel() { return MUSIC_BASE * musicVol * (ducked ? 0.35 : 1); }
  function mf(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function deg(sc, d) { const o = Math.floor(d / 7), i = ((d % 7) + 7) % 7; return o * 12 + sc[i]; }
  function hash(str) { let h = 7; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return h; }

  /** Nota de un instrumento de la música. o: atk, rel, cut (filtro), vib (vibrato). */
  function mNote(dest, freq, t, dur, type, vol, o) {
    o = o || {};
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.vib) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = 5;
      lg.gain.value = freq * 0.01;
      l.connect(lg); lg.connect(osc.frequency);
      l.start(t); l.stop(t + dur + (o.rel || 0.08) + 0.05);
    }
    let out = osc;
    if (o.cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.cut; osc.connect(f); out = f; }
    const atk = o.atk || 0.01, rel = o.rel || 0.08, end = t + Math.max(atk, dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + atk);
    g.gain.setValueAtTime(vol, end);
    g.gain.exponentialRampToValueAtTime(0.0001, end + rel);
    out.connect(g); g.connect(dest);
    osc.start(t); osc.stop(end + rel + 0.05);
  }
  function mKick(dest, t, v, f0, f1) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0 || 130, t);
    o.frequency.exponentialRampToValueAtTime(f1 || 42, t + 0.14);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + 0.26);
  }
  function mNoise(dest, t, dur, v, freq, type, f1) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type || 'bandpass';
    f.frequency.setValueAtTime(freq, t);
    if (f1) { f.frequency.linearRampToValueAtTime(f1, t + dur / 2); f.frequency.linearRampToValueAtTime(freq, t + dur); }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + (f1 ? dur * 0.4 : 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t, Math.random() * 0.4); src.stop(t + dur + 0.02);
  }

  /** Dos motivos de 2 compases: A suena en los compases 1-2 y B en los 3-4. */
  function newMotifs(m) {
    const rnd = m.rnd, dens = m.S.dens;
    m.motifs = [0, 1].map(function () {
      const mo = new Array(32).fill(null);
      let d = [0, 2, 4][Math.floor(rnd() * 3)];
      for (let i = 0; i < 32; i += 2) {
        if (i === 0 || rnd() < dens) {
          d = Math.max(-2, Math.min(9, d + [-2, -1, 1, 2, 0, 3, -3][Math.floor(rnd() * 7)]));
          const len = rnd() < 0.3 && i < 30 ? 4 : 2;
          mo[i] = { d: d, len: len };
          if (len === 4) i += 2;
        }
      }
      return mo;
    });
  }

  function stepAt(m, n, t, spb) {
    const S = m.S, D = m.g, s16 = n % 16, bar = Math.floor(n / 16), b = bar % S.prog.length;
    const chord = S.prog[b], R = S.root, sc = SCALES[S.scale];
    if (s16 === 0 && b === 0 && bar > 0 && ++m.loops % 4 === 0) newMotifs(m);
    // Acorde de fondo
    if (s16 === 0) {
      for (let k = 0; k < 3; k++) {
        mNote(D, mf(R + 12 + deg(sc, chord + k * 2)), t + k * 0.02, spb * 16, S.pad, S.padVol, { atk: 0.35, rel: 0.6, cut: S.padCut, vib: S.choir });
      }
    }
    // Bajo
    const bc = S.bass && S.bass[s16];
    if (bc && bc !== '.') {
      const st = bc === 'o' ? deg(sc, chord) + 12 : bc === '5' ? deg(sc, chord + 4) : deg(sc, chord);
      mNote(D, mf(R + st), t, spb * 1.6, S.bassType || 'triangle', S.bassVol || 0.22, { cut: 700, rel: 0.06 });
    }
    // Batería (con jefe: más golpes)
    const kick = m.boss ? 'x...x...x...x.x.' : S.kick, snare = m.boss ? '....x.......x..x' : S.snare, hat = m.boss ? 'xxxxxxxxxxxxxxxx' : S.hat;
    if (kick && kick[s16] === 'x') mKick(D, t, 0.32);
    if (snare && snare[s16] === 'x') { mNoise(D, t, 0.13, 0.16, 1800); mNote(D, 190, t, 0.05, 'triangle', 0.08, { rel: 0.05 }); }
    if (hat && hat[s16] === 'x') mNoise(D, t, 0.035, m.boss ? 0.05 : 0.04, 8000, 'highpass');
    if (m.boss && s16 % 2 === 0) mNote(D, mf(R - 12 + deg(sc, chord)), t, spb * 1.2, 'sawtooth', 0.1, { cut: 320, rel: 0.05 });
    // Arpegio
    const ac = S.arp && S.arp[s16];
    if (ac && ac !== '.') {
      mNote(D, mf(R + 24 + deg(sc, chord + [0, 2, 4, 7][+ac])), t, spb * 1.5, S.arpType || 'triangle', S.arpVol || 0.06, { rel: S.bell ? 0.9 : 0.12 });
    }
    // Melodía
    const mo = m.motifs[b % 4 < 2 ? 0 : 1], nt = mo && mo[(b % 2) * 16 + s16];
    if (nt) {
      mNote(D, mf(R + 24 + deg(sc, chord + nt.d)), t, spb * nt.len * 0.9, S.lead, S.leadVol * (m.boss ? 1.3 : 1),
        { atk: 0.02, rel: 0.14, vib: S.vib, cut: S.leadCut });
    }
    // Detalles de cada escenario
    const x = S.extra;
    if (x === 'drip' && s16 === 0 && m.rnd() < 0.6) {
      const dt = t + Math.floor(m.rnd() * 16) * spb, f = 1600 + m.rnd() * 1000;
      mNote(D, f, dt, 0.05, 'sine', 0.07, { rel: 0.25 });
      mNote(D, f * 0.98, dt + 0.18, 0.04, 'sine', 0.025, { rel: 0.2 });
    } else if (x === 'wind' && s16 === 0 && bar % 2 === 0) {
      mNoise(D, t, spb * 32, 0.05, 300, 'bandpass', 900);
    } else if (x === 'gong' && s16 === 0 && b === 0) {
      [70, 143, 211].forEach(function (f, i) { mNote(D, f, t, 0.1, 'sine', [0.14, 0.06, 0.04][i], { rel: 3 }); });
    } else if (x === 'war' && bar % 2 === 1 && (s16 === 13 || s16 === 14 || s16 === 15)) {
      mKick(D, t, 0.22, 200, 95);
    } else if (x === 'shimmer' && s16 === 8 && m.rnd() < 0.5) {
      mNote(D, mf(R + 36 + deg(sc, chord + [0, 2, 4][Math.floor(m.rnd() * 3)])), t, 0.05, 'sine', 0.035, { rel: 1.2 });
    }
  }

  function tick() {
    const m = mus;
    if (!m || !ctx || m.file) return;
    const spb = 60 / m.S.bpm / 4;
    if (m.t < ctx.currentTime - 0.25) m.t = ctx.currentTime + 0.05;   // tras un parón no se amontonan notas
    let guard = 0;
    while (m.t < ctx.currentTime + 0.2 && guard++ < 16) {
      try { stepAt(m, m.step, m.t, spb); } catch (e) {   // nunca para el juego; se avisa una vez
        if (!m.warned) { m.warned = true; console.warn('Música «' + m.name + '»: ' + e.message); }
      }
      m.t += spb;
      m.step++;
    }
  }

  /** Pone la música de un escenario ('menu', 'cave'…). Si ya suena, no la reinicia. */
  function music(name) {
    want = name;
    if (!ctx || !mbus || !musicOn) return;
    if (mus && mus.name === name) return;
    stopMusic(0.8);
    const file = buffers['music_' + name], S = SONGS[name];
    if (!file && !S) return;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 1.2);
    g.connect(mbus);
    mus = { name: name, S: S, g: g, step: 0, t: ctx.currentTime + 0.12, boss: false, loops: 0, motifs: null, file: null, timer: 0,
      rnd: ES.utils.seeded(hash(name) + Math.floor(Math.random() * 1e6)) };
    if (file) { mus.file = playBuffer(file, g, true); return; }
    newMotifs(mus);
    mus.timer = setInterval(tick, 40);
    tick();
  }
  function stopMusic(fade) {
    if (!mus) return;
    const m = mus, f = fade || 0.5;
    mus = null;
    clearInterval(m.timer);
    try {
      const t = ctx.currentTime;
      m.g.gain.cancelScheduledValues(t);
      m.g.gain.setValueAtTime(Math.max(0.0001, m.g.gain.value), t);
      m.g.gain.exponentialRampToValueAtTime(0.0001, t + f);
      if (m.file) m.file.stop(t + f + 0.05);
    } catch (e) { /* */ }
    setTimeout(function () { try { m.g.disconnect(); } catch (e) { /* */ } }, (f + 0.8) * 1000);
  }
  /** Al salir un jefe: capa intensa (o la música de jefe propia, si la hay). */
  function musicBoss(on) {
    if (!mus) return;
    if (on && buffers.music_boss) { music('boss'); return; }
    mus.boss = !!on;
  }
  /** Fin de la batalla: la música se apaga y suena la fanfarria. */
  function musicStop(fade) { want = null; stopMusic(fade || 1); }
  /** Más baja mientras el juego está en pausa. */
  function musicDuck(on) {
    ducked = !!on;
    if (mbus) mbus.gain.setTargetAtTime(musicLevel(), ctx.currentTime, 0.15);
  }
  function setMusic(on) {
    musicOn = !!on;
    if (!musicOn) stopMusic(0.4);
    else if (want) music(want);
  }
  function setMusicVol(v) {
    musicVol = Math.max(0, Math.min(1, Number(v) || 0));
    if (mbus) mbus.gain.setTargetAtTime(musicLevel(), ctx.currentTime, 0.1);
  }

  // Con el juego en segundo plano el audio se para (ahorra batería y no se desfasa la música)
  document.addEventListener('visibilitychange', function () {
    if (!ctx) return;
    try { if (document.hidden) ctx.suspend(); else ctx.resume(); } catch (e) { /* */ }
  });

  /** Para revisar desde la consola qué está sonando. */
  function info() {
    return { audio: ctx ? ctx.state : 'sin crear', musica: mus ? mus.name + (mus.file ? ' (archivo)' : '') + (mus.boss ? ' + jefe' : '') : 'ninguna',
      quiere: want, activada: musicOn, volumen: musicVol, bajada: ducked, propios: Object.keys(buffers) };
  }

  return {
    unlock: unlock, play: play, setEnabled: setEnabled, info: info,
    music: music, musicBoss: musicBoss, musicStop: musicStop, musicDuck: musicDuck, setMusic: setMusic, setMusicVol: setMusicVol
  };
})();
