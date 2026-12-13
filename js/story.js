/* ============================================================
   story.js — Escenas de la historia con retratos (estilo novela
   visual) y frases cortas de los cazadores en batalla.
   · play(id, alAcabar): escena a pantalla completa. Jinwoo a la
     izquierda, quien le habla a la derecha; texto que se escribe
     solo; tocar = seguir; «Saltar» = acabar.
   · quip(quién, texto): bocadillo pequeño que no pausa nada.
   Los retratos los dibuja people.js (drawBust) en cada fotograma:
   parpadean, respiran y mueven la boca al hablar.
   ============================================================ */
window.ES = window.ES || {};
ES.story = (function () {
  'use strict';
  const U = ES.utils, D = ES.data, S = ES.store, PPL = ES.people;
  const el = U.el;
  const CPS = 46;                                     // letras por segundo al escribir

  let root = null, box = null, nameEl = null, textEl = null, hintEl = null;
  const side = { l: null, r: null };                  // { cv, who, look, mood }
  let lines = null, idx = 0, shown = 0, lineT = 0, onDone = null, raf = 0, last = 0, clock = 0;

  /* ---------- Montaje (una vez) ---------- */
  function build() {
    if (root) return;
    const mk = function (k) {
      const cv = el('canvas', { class: 'story__bust story__bust--' + k, 'aria-hidden': 'true' });
      side[k] = { cv: cv, who: '', look: '', mood: 'serio' };
      return cv;
    };
    nameEl = el('p', { class: 'story__name' });
    textEl = el('p', { class: 'story__text', 'aria-live': 'polite' });
    hintEl = el('span', { class: 'story__hint', 'aria-hidden': 'true', text: '▼' });
    box = el('div', { class: 'story__box' }, [nameEl, textEl, hintEl]);
    const skip = el('button', { class: 'story__skip', type: 'button', text: 'Saltar ▸▸' });
    skip.addEventListener('click', function (ev) { ev.stopPropagation(); finish(); });
    root = el('div', { class: 'story', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Escena de la historia', hidden: true },
      [mk('l'), mk('r'), box, skip]);
    root.addEventListener('click', advance);
    document.body.appendChild(root);
    document.addEventListener('keydown', function (ev) {
      if (!isOpen()) return;
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); advance(); }
      else if (ev.key === 'Escape') { ev.preventDefault(); finish(); }
    });
    window.addEventListener('resize', function () { if (isOpen()) sizeCanvases(); });
  }

  function isOpen() { return !!root && !root.hidden; }

  /** ¿Hay escena con ese nombre y están activados los diálogos? */
  function has(id) { return !!(D.STORY[id] && S.get().settings.story); }

  /**
   * Reproduce la escena `id` (o una lista de líneas) y luego llama a `done`.
   * Si los diálogos están desactivados, llama a `done` enseguida.
   * `force`: se ve aunque los diálogos estén desactivados (galería de Ajustes).
   */
  function play(id, done, force) {
    const src = Array.isArray(id) ? id : D.STORY[id];
    if (!src || (!force && !S.get().settings.story)) { if (done) done(); return false; }
    build();
    if (isOpen()) finish(true);                         // nunca dos a la vez
    lines = src; idx = 0; onDone = done || null;
    const firstL = lines.filter(function (l) { return l[0] === 'jinwoo'; })[0];
    const firstR = lines.filter(function (l) { return l[0] !== 'jinwoo'; })[0];
    // Cada lado empieza con el gesto y el aspecto de su primera línea de esta escena
    side.l.who = firstL ? 'jinwoo' : '';
    side.l.mood = firstL ? firstL[2] || 'serio' : 'serio';
    side.l.look = firstL && firstL[3] || D.heroLook(S.get().hero.cls);
    side.r.who = firstR ? firstR[0] : '';
    side.r.mood = firstR ? firstR[2] || 'serio' : 'serio';
    side.l.cv.hidden = !side.l.who;
    side.r.cv.hidden = !side.r.who;
    root.hidden = false;
    // Fuera de la batalla, fondo más oscuro para que no se lea el menú de detrás
    root.classList.toggle('story--menu', document.body.getAttribute('data-screen') !== 'battle');
    sizeCanvases();
    setLine();
    cancelAnimationFrame(raf);
    last = performance.now();
    raf = requestAnimationFrame(frame);
    if (!Array.isArray(id)) { S.get().flags.seen[id] = true; S.commit('flags'); }
    return true;
  }

  function sizeCanvases() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    ['l', 'r'].forEach(function (k) {
      const cv = side[k].cv;
      cv.width = Math.round((cv.clientWidth || 200) * dpr);
      cv.height = Math.round((cv.clientHeight || 240) * dpr);
    });
  }

  function setLine() {
    const L = lines[idx];
    const who = L[0], C = D.CAST[who] || D.CAST.sistema;
    const k = who === 'jinwoo' ? 'l' : 'r';
    side[k].who = who;
    side[k].mood = L[2] || 'serio';
    if (who === 'jinwoo') side.l.look = L[3] || D.heroLook(S.get().hero.cls);
    side.l.cv.classList.toggle('is-off', k !== 'l');
    side.r.cv.classList.toggle('is-off', k !== 'r');
    side.l.cv.hidden = !side.l.who;
    side.r.cv.hidden = !side.r.who;
    box.classList.toggle('is-sys', who === 'sistema');
    box.classList.toggle('is-left', k === 'l');
    box.style.setProperty('--who', C.color);
    nameEl.textContent = C.name;
    textEl.textContent = '';
    shown = 0; lineT = 0;
    hintEl.classList.remove('is-on');
  }

  function advance() {
    if (!lines) return;
    const full = lines[idx][1];
    if (shown < full.length) { shown = full.length; textEl.textContent = full; hintEl.classList.add('is-on'); return; }
    if (ES.audio) ES.audio.play('click');
    idx++;
    if (idx >= lines.length) finish();
    else setLine();
  }

  /** Cierra la escena. `quiet`: sin llamar a quien esperaba (se abre otra encima). */
  function finish(quiet) {
    if (!root || root.hidden) return;
    root.hidden = true;
    cancelAnimationFrame(raf);
    lines = null;
    const f = onDone;
    onDone = null;
    if (f && !quiet) f();
  }

  function frame(now) {
    if (!isOpen()) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    clock += dt;
    lineT += dt;
    // texto que se escribe solo
    const full = lines[idx][1];
    let typing = false;
    if (shown < full.length) {
      shown = Math.min(full.length, Math.floor(lineT * CPS));
      textEl.textContent = full.slice(0, shown);
      typing = shown < full.length;
      if (!typing) hintEl.classList.add('is-on');
    }
    const speaker = lines[idx][0];
    ['l', 'r'].forEach(function (k) {
      const sd = side[k];
      if (!sd.who) return;
      const cv = sd.cv, ctx = cv.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (k === 'r') { ctx.translate(cv.width, 0); ctx.scale(-1, 1); }      // el de la derecha mira hacia el centro
      const talk = typing && speaker === sd.who ? 0.5 + 0.5 * Math.sin(clock * 22) : 0;
      const C = D.CAST[sd.who];
      if (C && C.unit && D.UNITS[C.unit] && ES.render) {
        // Las sombras (Igris, Tusk, Beru…) salen con su propio dibujo, en su tono (azul o morado)
        ES.render.unitBust(ctx, D.UNITS[C.unit].art, cv.width, cv.height, clock, !!S.get().skills.orbe);
      } else {
        PPL.drawBust(ctx, sd.who, cv.width, cv.height, { t: clock + (k === 'r' ? 1.7 : 0), talk: talk, mood: sd.mood, look: sd.look });
      }
    });
    raf = requestAnimationFrame(frame);
  }

  /* ============================================================
     Frases cortas en batalla (no pausan)
     ============================================================ */
  let qRoot = null, qCv = null, qName = null, qText = null, qT = 0, qLen = 0, qWho = '', qRaf = 0, qLast = 0, qFull = '';
  function quip(who, text) {
    if (!S.get().settings.story || !text) return;
    if (!qRoot) {
      qCv = el('canvas', { class: 'quip__face', width: 88, height: 88, 'aria-hidden': 'true' });
      qName = el('p', { class: 'quip__name' });
      qText = el('p', { class: 'quip__text' });
      qRoot = el('div', { class: 'quip', role: 'status', hidden: true }, [qCv, el('div', { class: 'quip__body' }, [qName, qText])]);
      document.body.appendChild(qRoot);
    }
    const C = D.CAST[who] || D.CAST.sistema;
    qWho = who; qFull = text; qT = 0; qLen = 2.2 + text.length * 0.045;
    qName.textContent = C.name;
    qRoot.style.setProperty('--who', C.color);
    qText.textContent = '';
    qRoot.hidden = false;
    qRoot.classList.remove('is-out');
    cancelAnimationFrame(qRaf);
    qLast = performance.now();
    qRaf = requestAnimationFrame(qFrame);
  }
  /** Frase al azar de la lista `key` de D.QUIPS. */
  function quipFrom(who, key) {
    const list = D.QUIPS[key] || [];
    if (list.length) quip(who, list[Math.floor(Math.random() * list.length)]);
  }
  function qFrame(now) {
    if (!qRoot || qRoot.hidden) return;
    const dt = Math.min(0.1, (now - qLast) / 1000);
    qLast = now;
    qT += dt;
    const n = Math.min(qFull.length, Math.floor(qT * 60));
    if (qText.textContent.length !== n) qText.textContent = qFull.slice(0, n);
    const ctx = qCv.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, qCv.width, qCv.height);
    const QC = D.CAST[qWho];
    if (QC && QC.unit && D.UNITS[QC.unit] && ES.render) {
      ES.render.unitBust(ctx, D.UNITS[QC.unit].art, qCv.width, qCv.height, qT + 3, !!S.get().skills.orbe);
    } else {
      PPL.drawBust(ctx, qWho, qCv.width, qCv.height, {
        t: qT + 3, talk: n < qFull.length ? 0.5 + 0.5 * Math.sin(qT * 22) : 0, mood: qWho === 'jinwoo' ? 'serio' : 'sonrisa',
        look: D.heroLook(S.get().hero.cls), face: true
      });
    }
    if (qT > qLen) qRoot.classList.add('is-out');
    if (qT > qLen + 0.4) { clearQuip(); return; }
    qRaf = requestAnimationFrame(qFrame);
  }
  function clearQuip() {
    cancelAnimationFrame(qRaf);
    if (qRoot) qRoot.hidden = true;
  }

  /* ============================================================
     Galería (Ajustes → Ver escenas)
     ============================================================ */
  /** Escenas que ya se pueden ver: las vistas y las de Puertas despejadas. */
  function available() {
    const s = S.get();
    const out = [];
    D.LEVELS.forEach(function (L) {
      const r = s.levels[L.id];
      ['in', 'win'].forEach(function (k) {
        const id = 'gate_' + L.id + '_' + k;
        if (D.STORY[id] && (s.flags.seen[id] || (r && r.clears > 0))) {
          out.push({ id: id, title: D.gateLabel(L) + ' · ' + L.name + (k === 'in' ? ' (entrada)' : ' (victoria)') });
        }
      });
    });
    Object.keys(D.STORY_TITLES).forEach(function (id) {
      if (s.flags.seen[id]) out.push({ id: id, title: D.STORY_TITLES[id] });
    });
    return out;
  }

  return { play: play, has: has, isOpen: isOpen, skip: finish, quip: quip, quipFrom: quipFrom, clearQuip: clearQuip, available: available };
})();
