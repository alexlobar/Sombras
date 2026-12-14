/* ============================================================
   ui.js — Todo lo que toca el DOM: pantallas de menú, HUD de
   batalla, ventanas del Sistema, avisos y modales.
   Nunca escribe datos: las acciones las decide app.js.
   ============================================================ */
window.ES = window.ES || {};
ES.ui = (function () {
  'use strict';
  const U = ES.utils, D = ES.data, S = ES.store;
  const el = U.el;

  const IDS = [
    'scr-title', 'scr-map', 'scr-prep', 'scr-hero', 'scr-army', 'scr-settings', 'scr-news', 'scr-battle',
    'gateList', 'prepBody', 'prepGo', 'heroBody', 'armyBody', 'settingsBody', 'titleVersion', 'pointsBadge', 'installBtn',
    'newsBody', 'newsBadge', 'scr-daily', 'dailyBody', 'dailyBtn', 'dailyBadge', 'scr-shop', 'shopBody', 'itemBar', 'btnAuto',
    'scr-codex', 'codexBody', 'codexTabs', 'codexCount', 'codexBtn',
    'cv', 'minimap', 'hudHp', 'hudLevel', 'hudBase', 'hudWave', 'hudBoss', 'hudBossName', 'hudBossHp',
    'hudGold', 'hudMana', 'hudPop', 'unitBar', 'skillBar', 'edgeL', 'edgeR', 'btnPause', 'btnSpeed',
    'banner', 'modal', 'modalBox', 'sysmsgs', 'toast'
  ];
  const $ = {};
  const missing = [];

  /** Busca los elementos una vez. Si falta alguno no se rompe todo: se avisa. */
  function init() {
    IDS.forEach(function (id) {
      const n = document.getElementById(id);
      if (n) $[id] = n;
      else { missing.push(id); $[id] = document.createElement('div'); }
    });
    // Códice: el icono de libro va delante del texto del botón (el botón está en el HTML)
    if (!$.codexBtn.querySelector('svg')) $.codexBtn.insertBefore(U.icon('book', 16), $.codexBtn.firstChild);
  }

  let current = 'title';
  function show(name) {
    document.querySelectorAll('.screen').forEach(function (s) {
      s.classList.toggle('is-active', s.id === 'scr-' + name);
    });
    current = name;
    document.body.setAttribute('data-screen', name);
  }

  function refreshGold() {
    const g = U.fmt(S.get().gold);
    document.querySelectorAll('[data-gold]').forEach(function (n) { n.textContent = g; });
    const pts = S.get().hero.points;
    $.pointsBadge.hidden = pts <= 0;
    $.pointsBadge.textContent = pts;
  }

  /* ---------- Avisos ---------- */

  let toastTimer = null;
  function toast(msg, kind) {
    const t = $.toast;
    t.textContent = msg;
    t.className = 'toast' + (kind ? ' toast--' + kind : '');
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  /** Ventana azul del Sistema, arriba en el centro. */
  function sysMsg(text, kind) {
    const box = $.sysmsgs;
    while (box.children.length > 2) box.removeChild(box.firstChild);
    const n = el('div', { class: 'sysmsg' + (kind ? ' sysmsg--' + kind : '') }, [
      el('span', { class: 'sysmsg__tag', text: kind === 'warn' ? '¡ALERTA!' : 'SISTEMA' }),
      el('span', { class: 'sysmsg__text', text: text })
    ]);
    box.appendChild(n);
    setTimeout(function () { n.classList.add('is-out'); }, 2600);
    setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 3100);
  }

  let bannerTimer = null;
  function banner(text, sub) {
    const b = $.banner;
    b.textContent = '';
    b.appendChild(el('span', { class: 'banner__main', text: text }));
    if (sub) b.appendChild(el('span', { class: 'banner__sub', text: sub }));
    b.classList.remove('is-on');
    void b.offsetWidth;
    b.classList.add('is-on');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { b.classList.remove('is-on'); }, 1900);
  }

  /* ---------- Modal ---------- */

  let modalClose = null;
  function modal(children, opts) {
    const o = opts || {};
    $.modalBox.textContent = '';
    $.modalBox.className = 'win modal__box' + (o.cls ? ' ' + o.cls : '');
    (Array.isArray(children) ? children : [children]).forEach(function (c) { if (c) $.modalBox.appendChild(c); });
    $.modal.hidden = false;
    modalClose = o.onClose || null;
  }
  function closeModal() {
    if ($.modal.hidden) return false;
    $.modal.hidden = true;
    $.modalBox.textContent = '';
    const fn = modalClose;
    modalClose = null;
    if (fn) fn();
    return true;
  }
  function isModalOpen() { return !$.modal.hidden; }

  function btn(label, onClick, cls, iconName) {
    return el('button', { class: 'btn' + (cls ? ' ' + cls : ''), type: 'button', onclick: onClick },
      [iconName ? U.icon(iconName, 18) : null, el('span', { text: label })]);
  }

  /** Confirmación propia (los confirm() nativos se ven mal a pantalla completa). */
  function confirmBox(title, text, okLabel, onOk, danger) {
    modal([
      el('h3', { class: 'win__title', text: title }),
      el('p', { class: 'win__text', text: text }),
      el('div', { class: 'win__actions' }, [
        btn('Cancelar', closeModal, 'btn--ghost'),
        btn(okLabel, function () { closeModal(); onOk(); }, danger ? 'btn--danger' : 'btn--primary')
      ])
    ]);
  }

  function stars(n, size) {
    const w = el('span', { class: 'stars', 'aria-label': n + ' de 3 estrellas' });
    for (let i = 0; i < 3; i++) {
      const ic = U.icon('star', size || 14);
      if (i < n) ic.classList.add('on');
      w.appendChild(ic);
    }
    return w;
  }

  function portraitCanvas(art, shadow, size, locked) {
    const c = el('canvas', { class: 'pic', width: size, height: size, style: 'width:' + size + 'px;height:' + size + 'px' });
    c.setAttribute('aria-hidden', 'true');
    // Las sombras salen azul oscuro hasta conseguir el Orbe de la Avaricia; luego, moradas
    requestAnimationFrame(function () { ES.render.portrait(c, art, shadow, { locked: locked, orb: !!S.get().skills.orbe }); });
    return c;
  }

  /**
   * Retrato de busto animado (los de los diálogos) para las pantallas de menú.
   * who: 'jinwoo' o un cazador; look: aspecto de Jinwoo. Se dibuja una vez.
   */
  function bustCanvas(who, size, look, mood) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = size, h = Math.round(size * 1.2);
    const c = el('canvas', { class: 'bust', width: Math.round(w * dpr), height: Math.round(h * dpr), style: 'width:' + w + 'px;height:' + h + 'px' });
    c.setAttribute('aria-hidden', 'true');
    requestAnimationFrame(function () {
      const ctx = c.getContext('2d');
      ES.people.drawBust(ctx, who, c.width, c.height, { t: 0.6, mood: mood || 'serio', look: look });
    });
    return c;
  }

  /* ============================================================
     Pantallas
     ============================================================ */

  function renderTitle() {
    $.titleVersion.textContent = 'v' + U.VERSION;
    $.newsBadge.hidden = S.get().flags.news === U.VERSION;
    // Misión diaria: «1/3» mientras está a medias, «!» si hoy toca la Zona de penalización
    const open = S.dailyOpen();
    $.dailyBtn.hidden = !open;
    if (open) {
      const d = S.get().daily, pen = S.penaltyId();
      const doneN = d.tasks.filter(function (t) { return t.n >= t.goal; }).length;
      $.dailyBadge.hidden = d.done && !pen;
      $.dailyBadge.textContent = pen ? '!' : doneN + '/' + d.tasks.length;
      $.dailyBadge.classList.toggle('badge--warn', !!pen);
    }
    refreshGold();
  }

  /** Horas y minutos que faltan para medianoche (cuando cambia la misión). */
  function untilMidnight() {
    const now = new Date(), end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const m = Math.max(1, Math.ceil((end - now) / 60000));
    return (m >= 60 ? Math.floor(m / 60) + ' h ' : '') + (m % 60) + ' min';
  }

  /** Misión diaria: ventana del Sistema con las 3 tareas y, si toca, la Zona de penalización. */
  function renderDaily(onPenalty) {
    const body = $.dailyBody;
    body.textContent = '';
    if (!S.dailyOpen()) {
      body.appendChild(el('p', { class: 'sec-note', text: 'Despeja la Puerta 1 para que el Sistema empiece a asignarte misiones diarias.' }));
      return;
    }
    const d = S.get().daily;
    const rw = D.dailyReward(S.progressP());
    const rows = d.tasks.map(function (t) {
      const ok = t.n >= t.goal;
      return el('li', { class: 'daily__task' + (ok ? ' is-done' : '') }, [
        el('span', { class: 'daily__label', text: D.DAILY_TASKS[t.k].label }),
        el('span', { class: 'daily__count', text: '[' + U.fmt(t.n) + '/' + U.fmt(t.goal) + ']' }),
        el('span', { class: 'daily__check', text: ok ? '✓' : '' }),
        el('span', { class: 'daily__bar' }, el('i', { style: 'width:' + Math.round(100 * t.n / t.goal) + '%' }))
      ]);
    });
    body.appendChild(el('article', { class: 'win daily__win' + (d.done ? ' is-done' : '') }, [
      el('p', { class: 'sys-tag', text: 'SISTEMA' }),
      el('h3', { class: 'daily__title', text: '[Misión diaria: ' + D.DAILY_TITLE + ']' }),
      el('p', { class: 'daily__sub', text: 'Objetivos de hoy' }),
      el('ul', { class: 'daily__list' }, rows),
      d.done
        ? el('p', { class: 'daily__ok', text: '¡Misión completada! Has recibido ' + U.fmt(d.reward.gold) + ' de oro, ' + d.reward.points + ' puntos de estado y la caja: ' + d.reward.box + '.' })
        : el('p', { class: 'daily__reward', text: 'Recompensa: ' + U.fmt(rw.gold) + ' de oro, ' + rw.points + ' puntos de estado y una caja aleatoria. Se entrega sola al completar las tres tareas.' }),
      !d.done ? el('p', { class: 'daily__warn', text: 'AVISO: si no completas la misión diaria, el Sistema te enviará mañana a la Zona de penalización.' }) : null,
      el('p', { class: 'daily__time', text: 'Nueva misión en ' + untilMidnight() + '. Todo cuenta: abandonar o perder también suma.' })
    ]));

    const pen = S.penaltyId();
    if (pen) {
      const L = D.level(pen);
      // Va arriba: es lo urgente del día
      body.insertBefore(el('article', { class: 'win daily__pen' }, [
        el('p', { class: 'sys-tag sys-tag--warn', text: '¡ALERTA!' }),
        el('h3', { class: 'daily__title', text: 'Zona de penalización' }),
        el('p', { class: 'win__text', text: L.desc }),
        el('p', { class: 'daily__reward', text: 'Si aguantas: ' + L.reward + ' de oro y ' + L.points + ' punto de estado. Si caes no pierdes nada y puedes volver a intentarlo hoy.' }),
        el('div', { class: 'win__actions' }, [btn('Entrar en la zona', function () { onPenalty(pen); }, 'btn--danger')])
      ]), body.firstChild);
    } else if (d.penalty === S.todayKey() && d.penaltyDone) {
      body.appendChild(el('p', { class: 'sec-note', text: 'Has superado la Zona de penalización de hoy.' }));
    }
  }

  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function longDate(iso) {
    const p = String(iso).split('-').map(Number);
    return p.length === 3 && p[1] >= 1 && p[1] <= 12 ? p[2] + ' de ' + MONTHS[p[1] - 1] + ' de ' + p[0] : String(iso);
  }

  /** Novedades: una ventana por versión, la más nueva arriba. seenBefore = la última que ya habías mirado. */
  function renderNews(seenBefore) {
    const body = $.newsBody;
    body.textContent = '';
    body.appendChild(el('p', { class: 'sec-note', text: 'Lo que trae cada versión del juego. La que tienes ahora es la v' + U.VERSION + '.' }));
    let older = false;
    D.CHANGELOG.forEach(function (c) {
      if (c.v === seenBefore) older = true;
      // Sin registro (partidas de antes de la 0.1.4): solo la versión instalada sale como nueva
      const isNew = !older && (seenBefore ? true : c.v === U.VERSION);
      const cur = c.v === U.VERSION;
      body.appendChild(el('article', { class: 'win news__item' + (isNew ? ' is-new' : '') + (cur ? ' is-current' : '') }, [
        el('div', { class: 'news__head' }, [
          el('span', { class: 'news__ver', text: 'v' + c.v }),
          isNew ? el('span', { class: 'newsbtn__tag', text: 'NUEVO' }) : null,
          cur ? el('span', { class: 'news__cur', text: 'instalada' }) : null,
          el('span', { class: 'news__date', text: longDate(c.date) })
        ]),
        el('h3', { class: 'news__title', text: c.title }),
        el('ul', { class: 'news__list' }, c.items.map(function (t) { return el('li', { text: t }); }))
      ]));
    });
  }

  function renderMap(onPick) {
    const s = S.get();
    const list = $.gateList;
    list.textContent = '';
    // Zona de penalización del día (si la hay): arriba del todo
    const pen = S.penaltyId();
    if (pen) {
      const PL = D.level(pen);
      list.appendChild(el('button', {
        class: 'gate is-special is-penalty', type: 'button', style: '--rk:' + D.RANK_COLOR[PL.rank],
        onclick: function () { onPick(pen); }
      }, [
        el('span', { class: 'gate__rank', text: '!' }),
        el('span', { class: 'gate__info' }, [
          el('span', { class: 'gate__num', text: 'Solo hoy · Penalización' }),
          el('span', { class: 'gate__name', text: 'Zona de penalización' })
        ]),
        el('span', { class: 'gate__floor', text: Math.round(PL.survive / 60) + ':00' })
      ]));
    }
    D.LEVELS.forEach(function (L) {
      const open = S.isLevelOpen(L.id);
      const rec = s.levels[L.id];
      const clear = rec && rec.clears > 0;
      list.appendChild(el('button', {
        class: 'gate' + (open ? '' : ' is-locked') + (clear ? ' is-clear' : '') + (L.red ? ' is-red' : '') + (L.special ? ' is-special' : ''),
        type: 'button', style: '--rk:' + D.RANK_COLOR[L.rank],
        onclick: function () {
          if (open) onPick(L.id);
          else toast('Despeja antes la Puerta ' + D.gateReq(L));
        }
      }, [
        el('span', { class: 'gate__rank', text: L.rank }),
        el('span', { class: 'gate__info' }, [
          el('span', { class: 'gate__num', text: D.gateLabel(L) + (L.red ? ' · Roja' : '') + (L.extract ? ' · Jefe' : '') }),
          el('span', { class: 'gate__name', text: L.name })
        ]),
        open ? stars(rec ? rec.stars : 0) : el('span', { class: 'gate__lock' }, U.icon('lock', 18))
      ]));
      // Tras la Puerta del castillo, sus pisos (modo sin fin con récord)
      if (L.id === D.CASTLE_GATE) {
        const next = S.nextFloor();
        const fl = D.castleFloor(Math.max(1, next));
        list.appendChild(el('button', {
          class: 'gate is-special is-floors' + (next ? '' : ' is-locked'), type: 'button', style: '--rk:' + D.RANK_COLOR[fl.rank],
          onclick: function () {
            if (next) onPick(fl.id);
            else toast('Despeja antes la Puerta especial del Castillo del Demonio');
          }
        }, [
          el('span', { class: 'gate__rank', text: fl.rank }),
          el('span', { class: 'gate__info' }, [
            el('span', { class: 'gate__num', text: 'Pisos del castillo' + (fl.boss ? ' · Jefe' : '') }),
            el('span', { class: 'gate__name', text: next ? 'Piso ' + next + (s.castle.best ? ' · récord ' + s.castle.best : '') : 'Castillo del Demonio' })
          ]),
          next ? el('span', { class: 'gate__floor', text: String(next) }) : el('span', { class: 'gate__lock' }, U.icon('lock', 18))
        ]));
      }
      // Tras la Puerta 3, el Portal de las oleadas infinitas (con tu récord de oleadas)
      if (L.id === 3) {
        const eo = S.isLevelOpen(D.ENDLESS_ID);
        list.appendChild(el('button', {
          class: 'gate is-special is-endless' + (eo ? '' : ' is-locked'), type: 'button',
          onclick: function () {
            if (eo) onPick(D.ENDLESS_ID);
            else toast('Despeja antes la Puerta 3');
          }
        }, [
          el('span', { class: 'gate__rank', text: '∞' }),
          el('span', { class: 'gate__info' }, [
            el('span', { class: 'gate__num', text: 'Portal infinito' }),
            el('span', { class: 'gate__name', text: 'Oleadas infinitas' })
          ]),
          eo ? el('span', { class: 'gate__floor', title: 'Récord de oleadas', 'aria-label': 'Récord: ' + (s.endless.best || 0) + ' oleadas',
            text: s.endless.best ? String(s.endless.best) : '—' })
            : el('span', { class: 'gate__lock' }, U.icon('lock', 18))
        ]));
      }
    });
  }

  /** Cara de un personaje (busto recortado) para tarjetas pequeñas. */
  function faceCanvas(who, size, look) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const c = el('canvas', { class: 'pic pic--face', width: Math.round(size * dpr), height: Math.round(size * dpr), style: 'width:' + size + 'px;height:' + size + 'px' });
    c.setAttribute('aria-hidden', 'true');
    requestAnimationFrame(function () {
      ES.people.drawBust(c.getContext('2d'), who, c.width, c.height, { t: 0.6, mood: 'sonrisa', look: look, face: true });
    });
    return c;
  }

  /** Pantalla previa: enemigos que vienen y elección de sombras y habilidades. */
  function renderPrep(levelId, onGo) {
    const s = S.get();
    const L = D.level(levelId);
    const body = $.prepBody;
    body.textContent = '';

    const foes = [];
    // En el portal infinito se enseñan los jefes que van rotando (los de cada portal y los grandes jefes)
    const bossList = [];
    if (L.endless) {
      D.ENDLESS.order.forEach(function (id) { const b = D.level(id).boss; if (b && bossList.indexOf(b) < 0) bossList.push(b); });
      D.ENDLESS.finale.forEach(function (f) { if (bossList.indexOf(f.boss) < 0) bossList.push(f.boss); });
    } else {
      L.pool.forEach(function (p) { if (foes.indexOf(p[0]) < 0) foes.push(p[0]); });
      if (L.elite && foes.indexOf(L.elite) < 0) foes.push(L.elite);
      if (L.boss) bossList.push(L.boss);
    }

    const meta = L.penalty
      ? 'Aguanta ' + Math.round(L.survive / 60) + ' minutos · premio ' + L.reward + ' de oro y ' + L.points + ' punto de estado · si caes no pierdes nada'
      : L.endless
        ? 'Oleadas sin fin · ' + (s.endless.best ? 'tu récord: oleada ' + s.endless.best : 'aún sin récord') + ' · oro según las oleadas superadas (10 oleadas = ' + D.ENDLESS.bonus(10) + ')'
        : L.waves + ' oleadas · recompensa ' + L.reward + ' de oro' +
          (s.levels[L.id] && s.levels[L.id].clears ? ' (la mitad al repetir)' : '') +
          (L.floor && s.castle.best ? ' · tu récord: piso ' + s.castle.best : '');
    body.appendChild(el('div', { class: 'prep__head' + (L.penalty ? ' is-penalty' : '') + (L.endless ? ' is-endless' : ''), style: '--rk:' + (D.RANK_COLOR[L.rank] || '#5ad1ff') }, [
      el('span', { class: 'gate__rank', text: L.rank }),
      el('div', {}, [
        el('h3', { class: 'prep__title', text: L.penalty || L.endless ? L.name : D.gateLabel(L) + ' · ' + L.name }),
        el('p', { class: 'prep__desc', text: L.desc }),
        el('p', { class: 'prep__meta', text: meta })
      ])
    ]));

    const foeRow = el('div', { class: 'foes' });
    foes.forEach(function (id) {
      const d = D.ENEMIES[id];
      // Si de este enemigo sale una sombra común que aún no tienes, se ve cuánto falta
      let hunt = null;
      D.UNIT_ORDER.forEach(function (uid) {
        const hu = D.UNITS[uid].hunt;
        if (hu && hu.foe === id && !s.units[uid]) {
          hunt = el('span', { class: 'foe__hunt', title: 'Sombra: ' + D.UNITS[uid].name, text: 'Sombra ' + Math.min(hu.n, s.hunt[id] || 0) + '/' + hu.n });
        }
      });
      foeRow.appendChild(el('div', { class: 'foe' }, [portraitCanvas(d.art, false, 46), el('span', { text: d.name }), hunt]));
    });
    bossList.forEach(function (id) {
      const b = D.ENEMIES[id];
      foeRow.appendChild(el('div', { class: 'foe foe--boss' }, [portraitCanvas(b.art, false, 46), el('span', { text: b.name })]));
    });
    body.appendChild(el('h4', { class: 'sec', text: L.endless ? 'Jefes que van rotando' : 'Enemigos que vienen' }));
    body.appendChild(foeRow);

    // Sombras
    const deck = s.deck.slice();
    const unitsHead = el('h4', { class: 'sec' });
    const unitGrid = el('div', { class: 'pick' });
    function drawUnits() {
      unitsHead.textContent = 'Tu ejército (' + deck.length + '/' + D.DECK_SIZE + ')';
      unitGrid.textContent = '';
      D.UNIT_ORDER.forEach(function (id) {
        if (!s.units[id]) return;
        const d = D.UNITS[id];
        const on = deck.indexOf(id) >= 0;
        unitGrid.appendChild(el('button', {
          class: 'pickcard' + (on ? ' is-on' : '') + (d.unique ? ' is-unique' : ''), type: 'button', 'aria-pressed': on ? 'true' : 'false',
          onclick: function () {
            const i = deck.indexOf(id);
            if (i >= 0) { if (deck.length > 1) deck.splice(i, 1); else { toast('Lleva al menos una sombra'); return; } }
            else if (deck.length >= D.DECK_SIZE) { toast('Máximo ' + D.DECK_SIZE + ' sombras: quita una antes'); return; }
            else deck.push(id);
            S.setDeck(deck);
            drawUnits();
          }
        }, [
          portraitCanvas(d.art, true, 40),
          el('span', { class: 'pickcard__name', text: d.name }),
          el('span', { class: 'pickcard__meta', text: d.cost + ' maná · Nv. ' + s.units[id] + (d.unique ? ' · única' : '') })
        ]));
      });
    }
    drawUnits();
    body.appendChild(unitsHead);
    body.appendChild(unitGrid);

    // Habilidades
    const lo = s.loadout.slice();
    const skHead = el('h4', { class: 'sec' });
    const skGrid = el('div', { class: 'pick' });
    function drawSkills() {
      skHead.textContent = 'Habilidades (' + lo.length + '/' + D.SKILL_SLOTS + ')';
      skGrid.textContent = '';
      D.SKILL_ORDER.forEach(function (id) {
        if (!s.skills[id]) return;
        const k = D.SKILLS[id];
        const on = lo.indexOf(id) >= 0;
        skGrid.appendChild(el('button', {
          class: 'pickcard pickcard--skill' + (on ? ' is-on' : ''), type: 'button', 'aria-pressed': on ? 'true' : 'false',
          onclick: function () {
            const i = lo.indexOf(id);
            if (i >= 0) lo.splice(i, 1);
            else if (lo.length >= D.SKILL_SLOTS) { lo.shift(); lo.push(id); }
            else lo.push(id);
            S.setLoadout(lo);
            drawSkills();
          }
        }, [
          el('span', { class: 'skillicon' }, U.icon(k.icon, 22)),
          el('span', { class: 'pickcard__name', text: k.name }),
          el('span', { class: 'pickcard__meta', text: k.desc })
        ]));
      });
    }
    drawSkills();
    body.appendChild(skHead);
    body.appendChild(skGrid);

    // Cazador aliado (uno): si aún no has elegido, va el primero que tengas
    const open = D.HUNTER_ORDER.filter(function (id) { return S.hunterOpen(id); });
    if (open.length) {
      if (!s.hunter) S.setHunter(open[0]);
      const huGrid = el('div', { class: 'pick' });
      const drawHunters = function () {
        huGrid.textContent = '';
        open.forEach(function (id) {
          const H = D.HUNTERS[id], on = S.get().hunter === id;
          huGrid.appendChild(el('button', {
            class: 'pickcard pickcard--hunter' + (on ? ' is-on' : ''), type: 'button', 'aria-pressed': on ? 'true' : 'false',
            onclick: function () { S.setHunter(id); drawHunters(); }
          }, [
            faceCanvas(id, 44),
            el('span', { class: 'pickcard__name', text: H.name }),
            el('span', { class: 'pickcard__meta', text: H.role + ' · ' + H.dur + ' s · recarga ' + H.cd + ' s' })
          ]));
        });
      };
      drawHunters();
      body.appendChild(el('h4', { class: 'sec', text: 'Cazador aliado (llamada de ayuda)' }));
      body.appendChild(huGrid);
    }

    // Lo que lleva Jinwoo: arma y pociones (se cambian en la Ventana de estado y la Tienda)
    const pot = s.shop.potions;
    body.appendChild(el('div', { class: 'prep__hero' }, [
      bustCanvas('jinwoo', 64, D.heroLook(s.hero.cls)),
      el('div', {}, [
        el('p', { class: 'prep__heroname', text: 'Sung Jinwoo · Nivel ' + s.hero.level + (s.hero.cls ? ' · ' + s.hero.cls : '') }),
        el('p', { class: 'sec-note', text: 'Arma: ' + D.WEAPONS[s.weapon].name + ' · Pociones: ' + pot.vida + ' de vida y ' + pot.mana +
          ' de maná (como mucho 3 de cada una por batalla). Se compran en la Tienda del Sistema.' }),
        s.skills.mano && lo.indexOf('mano') >= 0 && !D.WEAPONS[s.weapon].blades
          ? el('p', { class: 'sec-note is-warn', text: 'Llevas la Mano del Gobernante, pero vas a puñetazos: equípate una daga para poder lanzarla.' }) : null
      ])
    ]));

    $.prepGo.onclick = function () { onGo(levelId); };
  }

  /** Ventana de estado del cazador. */
  function renderHero(onPoint, onWeapon, onTitle) {
    const s = S.get(), h = s.hero, hs = S.heroStats();
    const body = $.heroBody;
    body.textContent = '';
    const need = D.xpNeed(h.level);

    // Retrato de busto (el de los diálogos) y, al lado, el cuerpo entero con su arma
    const left = el('div', { class: 'status__left' }, [
      el('div', { class: 'status__pics' }, [
        bustCanvas('jinwoo', 104, D.heroLook(h.cls)),
        portraitCanvas(D.heroArt(h, s.weapon), false, 64)
      ]),
      el('div', { class: 'status__name', text: D.HERO.name }),
      el('div', { class: 'status__rank', text: 'Cazador de rango ' + D.hunterRank(h.level) })
    ]);

    const rows = el('div', { class: 'status__rows' }, [
      kv('NIVEL', String(h.level)),
      kv('CLASE', h.cls || 'Ninguna'),
      kv('TÍTULO', s.titles.on ? D.TITLES[s.titles.on].name : 'Ninguno'),
      kv('VIDA', String(hs.maxHp)),
      kv('DEFENSA', '−' + Math.round(hs.armor * 100) + ' % de daño'),
      kv('DAÑO', hs.dmg.toFixed(1)),
      kv('CRÍTICO', Math.round(hs.crit * 100) + ' %'),
      kv('RECARGAS', (Math.round((1 - hs.cdMult) * 100) > 0 ? '−' : '') + Math.round((1 - hs.cdMult) * 100) + ' %')
    ]);
    const xp = el('div', { class: 'xpbar' }, [
      el('i', { style: 'width:' + Math.min(100, h.xp / need * 100) + '%' }),
      el('span', { text: 'XP ' + U.fmt(h.xp) + ' / ' + U.fmt(need) })
    ]);

    const statList = el('div', { class: 'stats' });
    D.HERO.statOrder.forEach(function (k) {
      const nm = D.HERO.statNames[k];
      statList.appendChild(el('div', { class: 'stat' }, [
        el('span', { class: 'stat__name', text: nm[0] }),
        el('span', { class: 'stat__val', text: String(h.stats[k]) }),
        el('span', { class: 'stat__desc', text: nm[1] }),
        el('button', {
          class: 'iconbtn iconbtn--plus', type: 'button', 'aria-label': 'Subir ' + nm[0], disabled: h.points <= 0,
          onclick: function () { onPoint(k); }
        }, U.icon('plus', 18))
      ]));
    });

    const right = el('div', { class: 'status__right' }, [
      el('h3', { class: 'win__title', text: 'ESTADO' }),
      rows, xp,
      el('p', { class: 'points' + (h.points ? ' has' : ''), text: 'Puntos disponibles: ' + h.points }),
      statList
    ]);

    body.appendChild(el('div', { class: 'win status' }, [left, right]));

    const skills = el('div', { class: 'skilllist' });
    D.SKILL_ORDER.forEach(function (id) {
      const k = D.SKILLS[id], has = s.skills[id];
      skills.appendChild(el('div', { class: 'skillrow' + (has ? '' : ' is-locked') }, [
        el('span', { class: 'skillicon' }, U.icon(has ? k.icon : 'lock', 20)),
        el('div', {}, [
          el('div', { class: 'skillrow__name', text: k.name + ' · ' + k.cd + ' s' }),
          el('div', { class: 'skillrow__desc', text: has ? k.desc : D.skillSource(id) })
        ])
      ]));
    });
    body.appendChild(el('div', { class: 'win' }, [el('h3', { class: 'win__title', text: 'HABILIDADES' }), skills]));

    // Arma: las que tengas se pueden cambiar con un toque
    const weapons = el('div', { class: 'skilllist' });
    D.WEAPON_ORDER.forEach(function (id) {
      const w = D.WEAPONS[id], has = S.weaponOpen(id), on = s.weapon === id;
      weapons.appendChild(el('button', {
        class: 'skillrow skillrow--weapon' + (has ? '' : ' is-locked') + (on ? ' is-on' : ''), type: 'button', disabled: !has,
        'aria-pressed': on ? 'true' : 'false', onclick: function () { if (has && !on) onWeapon(id); }
      }, [
        el('span', { class: 'skillicon', style: '--edge:' + w.edge }, U.icon(has ? w.icon || (w.blades === 2 ? 'daggers' : 'slashes') : 'lock', 20)),
        el('div', {}, [
          el('div', { class: 'skillrow__name', text: w.name + (on ? ' · equipada' : '') }),
          el('div', { class: 'skillrow__desc', text: has ? w.desc : w.src })
        ])
      ]));
    });
    body.appendChild(el('div', { class: 'win' }, [el('h3', { class: 'win__title', text: 'ARMA' }), weapons]));

    // Equipo puesto (se compra y se cambia en la Tienda del Sistema)
    const gear = el('div', { class: 'skilllist' });
    D.EQUIP_SLOTS.forEach(function (sl) {
      const it = D.GEAR[s.shop.equip[sl]];
      gear.appendChild(el('div', { class: 'skillrow' + (it ? '' : ' is-locked') }, [
        el('span', { class: 'skillicon' }, U.icon(D.SLOT_ICONS[sl], 20)),
        el('div', {}, [
          el('div', { class: 'skillrow__name', text: D.SLOT_NAMES[sl] + ': ' + (it ? it.name : 'nada') }),
          el('div', { class: 'skillrow__desc', text: it ? it.desc : 'Cómpralo en la Tienda del Sistema.' })
        ])
      ]));
    });
    body.appendChild(el('div', { class: 'win' }, [el('h3', { class: 'win__title', text: 'EQUIPO' }), gear]));

    // Títulos: cada logro da uno; se lleva puesto uno y da su ventaja
    const tl = el('div', { class: 'titlelist' });
    D.TITLE_ORDER.forEach(function (id) {
      const T = D.TITLES[id], got = !!s.titles.got[id], on = s.titles.on === id;
      const n = Math.min(T.goal, T.stat(s));
      tl.appendChild(el('div', { class: 'titlerow' + (got ? '' : ' is-locked') + (on ? ' is-on' : '') }, [
        el('span', { class: 'skillicon' }, U.icon(got ? 'medal' : 'lock', 20)),
        el('div', { class: 'titlerow__body' }, [
          el('div', { class: 'titlerow__name', text: got ? T.name : '???' }),
          el('div', { class: 'titlerow__perk', text: T.perk }),
          el('div', { class: 'titlerow__how', text: T.how + (T.goal > 1 ? ' [' + U.fmt(n) + '/' + U.fmt(T.goal) + ']' : got ? ' · conseguido' : '') }),
          got ? null : el('div', { class: 'titlerow__bar' }, [el('i', { style: 'width:' + Math.round(n / T.goal * 100) + '%' })])
        ]),
        got ? el('button', { class: 'btn btn--small' + (on ? ' is-on' : ''), type: 'button', onclick: function () { onTitle(id); } },
          [el('span', { text: on ? 'Puesto' : 'Ponérselo' })]) : null
      ]));
    });
    body.appendChild(el('div', { class: 'win' }, [
      el('h3', { class: 'win__title', text: 'TÍTULOS' }),
      el('p', { class: 'win__text', text: 'Cada logro te da un título. Llevas puesto uno y te da su ventaja. Toca «Puesto» para quitártelo.' }),
      tl
    ]));

    const st = s.stats;
    body.appendChild(el('div', { class: 'win' }, [
      el('h3', { class: 'win__title', text: 'REGISTRO' }),
      el('div', { class: 'status__rows' }, [
        kv('BATALLAS', String(st.battles)), kv('VICTORIAS', String(st.wins)),
        kv('ENEMIGOS', U.fmt(st.kills)), kv('SOMBRAS ALZADAS', U.fmt(st.raised)),
        kv('CASTILLO', s.castle.best ? 'Piso ' + s.castle.best : '—'),
        kv('TIEMPO', Math.round(st.playSec / 60) + ' min')
      ])
    ]));
  }

  function kv(k, v) { return el('div', { class: 'kv' }, [el('span', { class: 'kv__k', text: k }), el('span', { class: 'kv__v', text: v })]); }

  /** Sombras (mejoras de unidades) y castillo. */
  function renderArmy(onUnit, onUpgrade) {
    const s = S.get();
    const body = $.armyBody;
    body.textContent = '';
    const grid = el('div', { class: 'army' });
    D.UNIT_ORDER.forEach(function (id) {
      const d = D.UNITS[id], lvl = s.units[id];
      const locked = !lvl;
      const m = D.unitMult(lvl || 1);
      const cost = lvl ? D.unitUpgradeCost(id, lvl) : 0;
      grid.appendChild(el('div', { class: 'win unitcard' + (locked ? ' is-locked' : '') + (d.unique ? ' is-unique' : '') }, [
        portraitCanvas(d.art, true, 64, locked),
        el('div', { class: 'unitcard__body' }, [
          el('div', { class: 'unitcard__name', text: locked ? '???' : d.name }),
          el('div', { class: 'unitcard__role', text: d.role + (d.unique ? ' · única' : '') }),
          locked
            ? el('div', { class: 'unitcard__desc', text: D.unitSource(id, s.hunt) })
            : el('div', { class: 'unitcard__stats', text: 'Vida ' + Math.round(d.hp * m) + ' · Daño ' + Math.round(d.dmg * m) + ' · ' + d.cost + ' maná' }),
          locked ? null : el('div', { class: 'unitcard__desc', text: d.desc }),
          locked ? null : el('div', { class: 'unitcard__foot' }, [
            el('span', { class: 'lvl', text: 'Nv. ' + lvl + '/10' }),
            lvl >= 10 ? el('span', { class: 'maxed', text: 'Máximo' }) :
              el('button', {
                class: 'btn btn--small' + (s.gold >= cost ? ' btn--primary' : ''), type: 'button',
                onclick: function () { onUnit(id); }
              }, [el('span', { text: 'Mejorar · ' + U.fmt(cost) })])
          ])
        ])
      ]));
    });
    body.appendChild(el('h4', { class: 'sec', text: 'Sombras' }));
    body.appendChild(grid);

    const hunters = el('div', { class: 'army' });
    D.HUNTER_ORDER.forEach(function (id) {
      const H = D.HUNTERS[id], has = S.hunterOpen(id);
      hunters.appendChild(el('div', { class: 'win unitcard unitcard--hunter' + (has ? '' : ' is-locked') }, [
        portraitCanvas(H.art, false, 64, !has),
        el('div', { class: 'unitcard__body' }, [
          el('div', { class: 'unitcard__name', text: has ? H.name : '???' }),
          el('div', { class: 'unitcard__role', text: H.role + ' · ' + H.dur + ' s · recarga ' + H.cd + ' s' }),
          el('div', { class: 'unitcard__desc', text: has ? H.desc : D.hunterSource(id) })
        ])
      ]));
    });
    body.appendChild(el('h4', { class: 'sec', text: 'Cazadores aliados' }));
    body.appendChild(el('p', { class: 'sec-note', text: 'Elige uno en la preparación de cada Puerta. En batalla, su botón dorado lo llama unos segundos. Su fuerza depende de la de Jinwoo.' }));
    body.appendChild(hunters);

    const ups = el('div', { class: 'ups' });
    D.UPGRADE_ORDER.forEach(function (id) {
      const u = D.UPGRADES[id], lvl = s.upgrades[id];
      const cost = D.upgradeCost(id, lvl);
      ups.appendChild(el('div', { class: 'win uprow' }, [
        el('div', { class: 'uprow__body' }, [
          el('div', { class: 'unitcard__name', text: u.name }),
          el('div', { class: 'unitcard__desc', text: u.desc })
        ]),
        el('span', { class: 'lvl', text: 'Nv. ' + lvl + '/' + u.max }),
        lvl >= u.max ? el('span', { class: 'maxed', text: 'Máximo' }) :
          el('button', {
            class: 'btn btn--small' + (s.gold >= cost ? ' btn--primary' : ''), type: 'button',
            onclick: function () { onUpgrade(id); }
          }, [el('span', { text: (lvl === 0 ? 'Comprar · ' : 'Mejorar · ') + U.fmt(cost) })])
      ]));
    });
    body.appendChild(el('h4', { class: 'sec', text: 'Barrera y botín' }));
    body.appendChild(ups);
  }

  /**
   * Tienda del Sistema: pociones, armas a la venta y equipo.
   * `A`: buyPotion, buyWeapon, equipWeapon, buyGear, toggleGear (las pone app.js).
   */
  function renderShop(A) {
    const s = S.get();
    const body = $.shopBody;
    body.textContent = '';
    body.appendChild(el('div', { class: 'win win--sys shop__intro' }, [
      el('p', { class: 'sys-tag', text: 'SISTEMA' }),
      el('p', { class: 'win__text', text: 'Bienvenido a la Tienda. Las pociones se gastan en batalla con los botones de arriba a la izquierda (como mucho 3 de cada una por batalla). Las armas y el equipo se compran una vez y te dan su ventaja mientras los lleves puestos.' })
    ]));
    const reqText = function (req) { const L = D.level(req); return 'Sale a la venta al despejar la ' + D.gateLabel(L) + ' (' + L.name + ')'; };
    const buyBtn = function (price, why, onBuy) {
      return el('button', {
        class: 'btn btn--small' + (why === '' ? ' btn--primary' : ''), type: 'button', disabled: why === 'max',
        onclick: onBuy
      }, [el('span', { text: why === 'max' ? 'Lleno' : 'Comprar · ' + U.fmt(price) })]);
    };
    const card = function (iconName, color, name, desc, meta, action, locked) {
      return el('div', { class: 'win shopcard' + (locked ? ' is-locked' : '') }, [
        el('span', { class: 'shopcard__icon', style: color ? '--c:' + color : null }, U.icon(locked ? 'lock' : iconName, 24)),
        el('div', { class: 'shopcard__body' }, [
          el('div', { class: 'unitcard__name', text: name }),
          el('div', { class: 'unitcard__desc', text: desc }),
          meta ? el('div', { class: 'shopcard__meta', text: meta }) : null
        ]),
        action || null
      ]);
    };

    // Pociones
    const pots = el('div', { class: 'shop__grid' });
    D.POTION_ORDER.forEach(function (id) {
      const P = D.POTIONS[id], have = s.shop.potions[id];
      pots.appendChild(card('flask', P.color, P.name, P.desc, 'Tienes ' + have + '/' + P.max + ' · tecla ' + P.key,
        buyBtn(P.price, S.canBuy('potion', id), function () { A.buyPotion(id); })));
    });
    body.appendChild(el('h4', { class: 'sec', text: 'Pociones' }));
    body.appendChild(pots);

    // Armas a la venta
    const arms = el('div', { class: 'shop__grid' });
    D.WEAPON_ORDER.forEach(function (id) {
      const w = D.WEAPONS[id];
      if (!w.price) return;
      const why = S.canBuy('weapon', id), own = !!s.shop.own[id], on = s.weapon === id;
      let action;
      if (own) {
        action = el('button', { class: 'btn btn--small' + (on ? ' is-on' : ''), type: 'button', disabled: on, onclick: function () { A.equipWeapon(id); } },
          [el('span', { text: on ? 'Equipada' : 'Equipar' })]);
      } else if (why !== 'req') action = buyBtn(w.price, why, function () { A.buyWeapon(id); });
      arms.appendChild(card(w.icon || 'slashes', w.edge, w.name, w.desc, why === 'req' ? reqText(w.req) : own ? 'Comprada' : 'Arma de una mano', action, why === 'req'));
    });
    body.appendChild(el('h4', { class: 'sec', text: 'Armas' }));
    body.appendChild(arms);

    // Equipo por huecos
    D.EQUIP_SLOTS.forEach(function (sl) {
      const grid = el('div', { class: 'shop__grid' });
      D.GEAR_ORDER.forEach(function (id) {
        const it = D.GEAR[id];
        if (it.slot !== sl) return;
        const why = S.canBuy('gear', id), own = !!s.shop.own[id], on = s.shop.equip[sl] === id;
        let action;
        if (own) {
          action = el('button', { class: 'btn btn--small' + (on ? ' is-on' : ''), type: 'button', onclick: function () { A.toggleGear(id); } },
            [el('span', { text: on ? 'Quitar' : 'Ponérsela' })]);
        } else if (why !== 'req') action = buyBtn(it.price, why, function () { A.buyGear(id); });
        grid.appendChild(card(D.SLOT_ICONS[sl], '', it.name, it.desc, why === 'req' ? reqText(it.req) : on ? 'Puesta' : own ? 'Comprada' : '', action, why === 'req'));
      });
      body.appendChild(el('h4', { class: 'sec', text: 'Equipo · ' + D.SLOT_NAMES[sl] }));
      body.appendChild(grid);
    });
  }

  /* ============================================================
     Códice: fichas de sombras, enemigos, jefes y cazadores.
     Lo descubierto sale de la partida (bajas por tipo en `hunt`,
     sombras en `units`, cazadores desbloqueados) y dónde sale cada
     uno se calcula con las Puertas, los pisos del castillo, el
     portal infinito y la Zona de penalización de data.js.
     No guarda nada.
     ============================================================ */

  const CODEX_TABS = [
    { id: 'units', label: 'Sombras', kind: 'Sombra',
      note: 'Registro del Sistema: los soldados de tu ejército. Las sombras comunes se ganan al despejar Puertas o al abatir muchos enemigos de un tipo; las que tienen nombre se extraen de los jefes.' },
    { id: 'foes', label: 'Enemigos', kind: 'Enemigo',
      note: 'Registro del Sistema: cada tipo de enemigo queda anotado en cuanto abates al primero. Las cifras son las de base: cada Puerta las multiplica según su dificultad.' },
    { id: 'bosses', label: 'Jefes', kind: 'Jefe',
      note: 'Registro del Sistema: los jefes de las Puertas, del castillo y del portal infinito. Se anotan al vencerlos por primera vez.' },
    { id: 'hunters', label: 'Cazadores', kind: 'Cazador aliado',
      note: 'Registro del Sistema: los cazadores que acuden a tu llamada de ayuda. Se unen al despejar ciertas Puertas y se eligen en la preparación de cada batalla.' }
  ];
  const RANKS = ['E', 'D', 'C', 'B', 'A', 'S'];
  const RK_ENDLESS = '#5ad1ff', RK_PENALTY = '#ff9100';
  const CODEX_FLOORS = 60;                 // pisos del castillo que se repasan para saber quién sale en cada uno
  const PROJ = { arrow: 'Dispara flechas', fireball: 'Lanza bolas de fuego', icebolt: 'Lanza flechas de hielo', acid: 'Escupe ácido' };
  let codexTab = 'units';
  let codexFx = null;                      // sonido al tocar (lo pone app.js)
  let codexIdx = null;

  /** Dónde sale cada enemigo y cada jefe. Se calcula una vez: los datos no cambian durante la partida. */
  function codexIndex() {
    if (codexIdx) return codexIdx;
    const ix = {};
    const get = function (id) {
      return ix[id] || (ix[id] = { gates: [], floors: [], bossFloors: [], endless: false, endlessBoss: [], penalty: false, by: [], order: 1e6 });
    };
    const firstAt = function (r, k) { if (k < r.order) r.order = k; };
    D.LEVELS.forEach(function (L, i) {
      (L.pool || []).forEach(function (p) {
        const r = get(p[0]);
        if (!r.gates.some(function (g) { return g.L === L; })) r.gates.push({ L: L, boss: false });
        firstAt(r, i);
      });
      if (L.boss) { const r = get(L.boss); r.gates.push({ L: L, boss: true }); firstAt(r, i); }
    });
    // Pisos del castillo: en el orden, justo después de la Puerta del castillo
    let castleAt = D.LEVELS.findIndex(function (L) { return L.id === D.CASTLE_GATE; });
    if (castleAt < 0) castleAt = D.LEVELS.length;
    for (let n = 1; n <= CODEX_FLOORS; n++) {
      const F = D.castleFloor(n), k = castleAt + 0.5 + n / 1000;
      (F.pool || []).forEach(function (p) { const r = get(p[0]); if (r.floors.indexOf(n) < 0) r.floors.push(n); firstAt(r, k); });
      if (F.boss) { const r = get(F.boss); r.bossFloors.push(n); firstAt(r, k); }
    }
    // Portal infinito: la tanda k (0, 1, 2…) trae a su jefe en la oleada 10·⌊k/3⌋ + 3·(k mod 3) + 3;
    // el gran jefe i, en la oleada 10·(i+1) y luego cada 10 × (número de grandes jefes)
    const E = D.ENDLESS;
    if (E) {
      E.order.forEach(function (gid, k) {
        const L = D.level(gid);
        if (!L) return;
        (L.pool || []).forEach(function (p) { const r = get(p[0]); r.endless = true; firstAt(r, D.LEVELS.length + 2); });
        if (L.boss) get(L.boss).endlessBoss.push({ wave: Math.floor(k / 3) * 10 + (k % 3) * 3 + 3 });
      });
      E.finale.forEach(function (f, i) {
        (f.pool || []).forEach(function (p) { const r = get(p[0]); r.endless = true; firstAt(r, D.LEVELS.length + 2); });
        const r = get(f.boss);
        r.endlessBoss.push({ wave: (i + 1) * 10, every: E.finale.length * 10 });
        firstAt(r, D.LEVELS.length + 2);
      });
    }
    // Zona de penalización: los mismos enemigos sea cual sea tu progreso
    const P = D.penaltyZone(0);
    (P.pool || []).map(function (p) { return p[0]; }).concat(P.elite ? [P.elite] : []).forEach(function (id) {
      const r = get(id);
      r.penalty = true;
      firstAt(r, D.LEVELS.length + 1);
    });
    // Refuerzos que llaman los jefes
    Object.keys(D.ENEMIES).forEach(function (bid) {
      (D.ENEMIES[bid].abilities || []).forEach(function (a) {
        if (a.type === 'summon' && a.unit) { const r = get(a.unit); if (r.by.indexOf(bid) < 0) r.by.push(bid); }
      });
    });
    codexIdx = ix;
    return ix;
  }

  function rkColor(rk) { return D.RANK_COLOR[rk] || (rk === '∞' ? RK_ENDLESS : rk === '!' ? RK_PENALTY : '#7fdcff'); }
  function firstFloor(r) { return Math.min(r.floors[0] || Infinity, r.bossFloors[0] || Infinity); }

  /** Rango más bajo donde sale ('∞' solo en el portal infinito, '!' en la Zona de penalización). */
  function codexRank(id) {
    const r = codexIndex()[id];
    if (!r) return '';
    let best = '';
    r.gates.forEach(function (g) { if (!best || RANKS.indexOf(g.L.rank) < RANKS.indexOf(best)) best = g.L.rank; });
    if (best) return best;
    const fl = firstFloor(r);
    if (fl < Infinity) return D.castleFloor(fl).rank;
    if (r.penalty) return '!';
    if (r.endless || r.endlessBoss.length) return '∞';
    return '';
  }

  /** Pista vaga para lo que aún no has visto. */
  function codexHint(id, boss) {
    const r = codexIndex()[id];
    if (r && r.gates.length) return (boss ? 'Espera al final de una Puerta de rango ' : 'Aparece en una Puerta de rango ') + codexRank(id);
    const fl = r ? firstFloor(r) : Infinity;
    if (fl < Infinity) {
      if (boss) return fl === 1 ? 'Guarda la entrada de un castillo' : 'Espera en lo alto de un castillo';
      return fl > 1 ? 'Ronda los pisos altos de un castillo' : 'Ronda los pisos de un castillo';
    }
    if (r && r.penalty) return 'Aparece cuando el Sistema te castiga';
    if (r && (r.endless || r.endlessBoss.length)) return 'Aparece en el portal infinito';
    return 'El Sistema todavía no tiene datos';
  }

  function joinY(list) { return list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' y ' + list[list.length - 1]; }
  /** Los pisos no se acaban: si un jefe se repite, se enseñan los tres primeros y «…». */
  function floorList(ns) { return ns.length >= 3 ? ns.slice(0, 3).join(', ') + '…' : joinY(ns.map(String)); }

  /** Líneas de «Dónde sale»: [{ rk, text }]. */
  function codexWhere(id) {
    const r = codexIndex()[id], out = [];
    if (!r) return out;
    r.gates.forEach(function (g) {
      const L = g.L, extra = [];
      if (g.boss && L.extract && D.UNITS[L.extract]) extra.push('su sombra: ' + D.UNITS[L.extract].name);
      if (g.boss && L.unlock && L.unlock.weapon && D.WEAPONS[L.unlock.weapon]) extra.push('suelta: ' + D.WEAPONS[L.unlock.weapon].name);
      out.push({ rk: L.rank, text: (g.boss ? 'Jefe de la ' : '') + D.gateLabel(L) + ' · ' + L.name + (extra.length ? ' (' + extra.join('; ') + ')' : '') });
    });
    if (r.floors.length) {
      const min = r.floors[0], all = r.floors.length === CODEX_FLOORS - min + 1;
      out.push({ rk: D.castleFloor(min).rank, text: all && min === 1 ? 'Todos los pisos del castillo'
        : 'Pisos del castillo · ' + (all ? 'desde el piso ' + min : floorList(r.floors)) });
    }
    if (r.bossFloors.length) {
      const prizes = [];
      r.bossFloors.forEach(function (n) {
        const u = D.castleFloor(n).unlock;
        if (!u) return;
        [].concat(u.skill || []).forEach(function (k) { if (D.SKILLS[k]) prizes.push('piso ' + n + ': ' + D.SKILLS[k].name); });
        if (u.weapon && D.WEAPONS[u.weapon]) prizes.push('piso ' + n + ': ' + D.WEAPONS[u.weapon].name);
      });
      out.push({ rk: D.castleFloor(r.bossFloors[0]).rank, text: 'Pisos del castillo · jefe ' + (r.bossFloors.length > 1 ? 'de los pisos ' : 'del piso ') +
        floorList(r.bossFloors) + (prizes.length ? ' (' + prizes.join('; ') + ')' : '') });
    }
    if (r.endless) out.push({ rk: '∞', text: 'Portal infinito' });
    r.endlessBoss.forEach(function (b) {
      out.push({ rk: '∞', text: b.every ? 'Portal infinito · gran jefe de la oleada ' + b.wave + ' (y cada ' + b.every + ' oleadas)'
        : 'Portal infinito · jefe de la oleada ' + b.wave + ' (y vuelve más adelante)' });
    });
    if (r.penalty) out.push({ rk: '!', text: 'Zona de penalización (si un día no completas la Misión diaria)' });
    return out;
  }

  /** «Sale como refuerzo de: …» (solo nombra a los jefes que ya has visto). */
  function codexSummonNote(id) {
    const r = codexIndex()[id];
    if (!r || !r.by.length) return '';
    const hunt = S.get().hunt || {};
    const names = r.by.filter(function (b) { return (hunt[b] || 0) > 0; }).map(function (b) { return '«' + D.ENEMIES[b].name + '»'; });
    const unknown = r.by.length - names.length;
    if (unknown) names.push(unknown === 1 ? 'un jefe que aún no has visto' : unknown + ' jefes que aún no has visto');
    return 'Sale como refuerzo de: ' + joinY(names) + '.';
  }

  function foeKind(e) {
    return [e.ranged ? 'A distancia' : 'Cuerpo a cuerpo'].concat(e.beast ? ['Bestia'] : [], e.fly ? ['Vuela'] : []).join(' · ');
  }
  /** Rasgos de un enemigo o jefe (cuerpo a cuerpo / distancia, bestia y vuela ya van en su papel). */
  function foeTraits(e) {
    const t = [];
    if (e.ranged && PROJ[e.proj]) t.push(PROJ[e.proj]);
    if (e.aoe) t.push('Daño en área');
    if (e.beast) {
      const vs = D.UNIT_ORDER.filter(function (id) { return D.UNITS[id].vsBeast > 1; })[0];
      if (vs) t.push('Débil ante el ' + D.UNITS[vs].name + ' (+' + Math.round((D.UNITS[vs].vsBeast - 1) * 100) + ' %)');
    }
    if (e.hunter) t.push('Caza a los que atacan a distancia');
    if (e.anchor) t.push('No se mueve');
    if (e.armor) t.push('Armadura ' + Math.round(e.armor * 100) + ' %');
    if (e.venom) t.push('Veneno que ralentiza');
    if (e.lifesteal) t.push('Roba vida');
    if (e.speed >= 70) t.push('Muy rápido');
    else if (e.speed > 0 && e.speed <= 24) t.push('Lento');
    return t;
  }
  function unitTraits(u) {
    const t = [];
    if (u.unique) t.push('Única: una a la vez en el campo');
    if (u.ranged) t.push('A distancia');
    if (u.fly) t.push('Vuela');
    if (u.aoe) t.push('Daño en área');
    if (u.hunter) t.push('Caza a los que atacan a distancia');
    if (u.armor) t.push('Armadura ' + Math.round(u.armor * 100) + ' %');
    if (u.lifesteal) t.push('Roba vida ' + Math.round(u.lifesteal * 100) + ' %');
    if (u.vsBeast) t.push('+' + Math.round((u.vsBeast - 1) * 100) + ' % contra bestias');
    if (u.knock) t.push('Empuja');
    return t;
  }
  function abilityText(a) {
    if (a.type === 'summon') return 'Refuerzos: ' + a.count + ' × ' + (D.ENEMIES[a.unit] ? D.ENEMIES[a.unit].name : a.unit) + ' cada ' + a.every + ' s';
    if (a.type === 'slam') return 'Golpe en área cada ' + a.every + ' s';
    if (a.type === 'strike') return 'Marca ' + a.count + ' círculos en el suelo cada ' + a.every + ' s' + (a.hero ? ' y apunta a Jinwoo' : '') + ': apártate';
    if (a.type === 'frenzy') return 'Se enfurece por debajo del ' + Math.round(a.below * 100) + ' % de vida';
    return '';
  }

  /** Fichas de una pestaña, en el orden en que se encuentran al jugar. */
  function codexEntries(tab) {
    const s = S.get(), hunt = s.hunt || {};
    if (tab === 'units') return D.UNIT_ORDER.map(function (id) { return { tab: tab, id: id, def: D.UNITS[id], seen: s.units[id] > 0 }; });
    if (tab === 'hunters') return D.HUNTER_ORDER.map(function (id) { return { tab: tab, id: id, def: D.HUNTERS[id], seen: !!S.hunterOpen(id) }; });
    const ix = codexIndex(), boss = tab === 'bosses';
    return Object.keys(D.ENEMIES).filter(function (id) { return !!D.ENEMIES[id].boss === boss; })
      .map(function (id, i) { return { tab: tab, id: id, def: D.ENEMIES[id], seen: (hunt[id] || 0) > 0, k: ix[id] ? ix[id].order : 1e6, i: i }; })
      .sort(function (a, b) { return a.k - b.k || a.i - b.i; });
  }

  /** Descubiertos en total y por pestaña: { seen, total, units: { seen, total }, … }. */
  function codexStats() {
    const out = { seen: 0, total: 0 };
    CODEX_TABS.forEach(function (t) {
      const list = codexEntries(t.id);
      const n = list.filter(function (e) { return e.seen; }).length;
      out[t.id] = { seen: n, total: list.length };
      out.seen += n;
      out.total += list.length;
    });
    return out;
  }

  /** Dibujo de cuerpo entero. hidden: silueta oscura (lo que aún no has descubierto). */
  function codexPic(art, shadow, size, hidden) {
    const c = el('canvas', { class: 'pic codex__pic' + (hidden ? ' is-hidden' : ''), width: size, height: size, style: 'width:' + size + 'px;height:' + size + 'px' });
    c.setAttribute('aria-hidden', 'true');
    requestAnimationFrame(function () {
      const orb = !!S.get().skills.orbe;
      try { ES.render.portrait(c, art, shadow && !hidden, { orb: orb }); }
      catch (e) { ES.render.portrait(c, art, true, { orb: orb }); }
      if (hidden) silhouette(c);
    });
    return c;
  }
  /** Tiñe lo dibujado de un solo color oscuro (se conserva la forma). */
  function silhouette(c) {
    const ctx = c.getContext('2d');
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = '#131c31';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.restore();
  }
  /** Busto de una sombra (el de las escenas de extracción), quieto. */
  function unitBustCanvas(art, w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const c = el('canvas', { class: 'bust', width: Math.round(w * dpr), height: Math.round(h * dpr), style: 'width:' + w + 'px;height:' + h + 'px' });
    c.setAttribute('aria-hidden', 'true');
    requestAnimationFrame(function () {
      ES.render.unitBust(c.getContext('2d'), art, c.width, c.height, 1.2, !!S.get().skills.orbe);
    });
    return c;
  }

  /** Texto pequeño de la ficha en la rejilla. */
  function codexMeta(e) {
    const d = e.def;
    if (e.tab === 'units') return e.seen ? d.role + ' · ' + d.cost + ' maná' : D.unitSource(e.id, S.get().hunt);
    if (e.tab === 'hunters') return e.seen ? d.role : D.hunterSource(e.id);
    if (!e.seen) return codexHint(e.id, e.tab === 'bosses');
    if (e.tab === 'foes') return foeKind(d);
    const r = codexIndex()[e.id];
    if (r && r.gates.length) return r.gates[0].L.special ? r.gates[0].L.name : D.gateLabel(r.gates[0].L);
    if (r && r.bossFloors.length) return 'Pisos del castillo';
    if (r && r.endlessBoss.length) return 'Portal infinito';
    return '';
  }

  function codexCard(e, list, i) {
    const d = e.def, foe = e.tab === 'foes' || e.tab === 'bosses';
    const rk = foe ? codexRank(e.id) : '';
    return el('button', {
      class: 'codexcard codexcard--' + e.tab + (e.seen ? '' : ' is-hidden') + (d.unique ? ' is-unique' : ''), type: 'button',
      onclick: function () { if (codexFx) codexFx(); codexDetail(list, i); }
    }, [
      rk ? el('span', { class: 'codexcard__rk', style: '--rk:' + rkColor(rk), text: rk, title: 'Rango' }) : null,
      codexPic(d.art, e.tab === 'units', 60, !e.seen),
      el('span', { class: 'codexcard__name', text: e.seen ? d.name : '???' }),
      el('span', { class: 'codexcard__meta', text: codexMeta(e) })
    ]);
  }

  function codexList(rows, cls) {
    return el('ul', { class: 'codexd__list' + (cls ? ' ' + cls : '') }, rows.map(function (w) {
      return el('li', {}, [
        w.rk ? el('span', { class: 'codexd__rk', style: '--rk:' + rkColor(w.rk), text: w.rk }) : null,
        el('span', { text: w.text })
      ]);
    }));
  }

  /** Detalle de una ficha (ventana del Sistema) con el dibujo grande; ‹ › pasan a la anterior y la siguiente. */
  function codexDetail(list, i) {
    const e = list[i];
    if (!e) return;
    const d = e.def, s = S.get(), hunt = s.hunt || {};
    const boss = e.tab === 'bosses', foe = e.tab === 'foes' || boss;
    const T = CODEX_TABS.filter(function (t) { return t.id === e.tab; })[0];
    const step = function (k) {
      return function () { if (codexFx) codexFx(); codexDetail(list, (i + k + list.length) % list.length); };
    };

    // Dibujo: busto grande (sombras y cazadores) con el cuerpo entero al lado, o el cuerpo entero en grande
    const pics = el('div', { class: 'codexd__pics' });
    if (e.seen && e.tab === 'units') {
      pics.appendChild(unitBustCanvas(d.art, 140, 168));
      const mini = codexPic(d.art, true, 64);
      mini.classList.add('codexd__mini');
      pics.appendChild(mini);
    } else if (e.seen && e.tab === 'hunters') {
      pics.appendChild(bustCanvas(e.id, 136, null, 'sonrisa'));
      const mini = codexPic(d.art, false, 64);
      mini.classList.add('codexd__mini');
      pics.appendChild(mini);
    } else {
      pics.appendChild(codexPic(d.art, e.tab === 'units', 150, !e.seen));
    }

    const info = el('div', { class: 'codexd__info' });
    const add = function (n) { if (n) info.appendChild(n); };
    add(el('p', { class: 'codexd__kind', text: e.tab === 'units' && d.unique ? 'Sombra única' : T.kind }));
    add(el('h3', { class: 'codexd__name', text: e.seen ? d.name : '???' }));
    if (e.tab === 'units' || e.tab === 'hunters') add(el('p', { class: 'codexd__role', text: d.role }));
    else if (e.seen) add(el('p', { class: 'codexd__role', text: foeKind(d) }));

    if (e.seen) {
      if (d.desc) add(el('p', { class: 'win__text codexd__desc', text: d.desc }));
      let rows = [], tags = [];
      if (e.tab === 'units') {
        const lvl = s.units[e.id], m = D.unitMult(lvl);
        rows = [kv('VIDA', String(Math.round(d.hp * m))), kv('DAÑO', String(Math.round(d.dmg * m))), kv('MANÁ', String(d.cost)),
          kv('RECARGA', d.cd + ' s'), kv('NIVEL', lvl + '/10')];
        tags = unitTraits(d);
      } else if (e.tab === 'hunters') {
        rows = [kv('DURACIÓN', d.dur + ' s'), kv('RECARGA', d.cd + ' s')];
      } else {
        rows = [kv('VIDA', U.fmt(d.hp)), kv('DAÑO', String(d.dmg)), kv('ORO', String(d.gold)), kv('EXPERIENCIA', String(d.xp)),
          kv('ABATIDOS', U.fmt(hunt[e.id] || 0))];
        tags = foeTraits(d);
      }
      add(el('div', { class: 'codexd__stats' }, rows));
      if (tags.length) add(el('ul', { class: 'codexd__tags' }, tags.map(function (t) { return el('li', { text: t }); })));
      if (e.tab === 'hunters') add(el('p', { class: 'codexd__note', text: 'Su fuerza depende de la de Jinwoo. Se elige en la preparación de cada Puerta.' }));
      if (boss && d.abilities && d.abilities.length) {
        add(el('h4', { class: 'sec', text: 'Habilidades' }));
        add(el('ul', { class: 'codexd__list codexd__ab' }, d.abilities.map(function (a) {
          return el('li', {}, [el('b', { text: '«' + a.label + '»' }), ' ', el('span', { text: abilityText(a) })]);
        })));
      }
    }

    // Dónde sale / cómo se consigue / pista
    if (foe) {
      if (e.seen) {
        add(el('h4', { class: 'sec', text: 'Dónde sale' }));
        add(codexList(codexWhere(e.id)));
        const by = codexSummonNote(e.id);
        if (by) add(el('p', { class: 'codexd__note', text: by }));
        // Si de este enemigo sale una sombra común, cuánto falta
        D.UNIT_ORDER.forEach(function (uid) {
          const hu = D.UNITS[uid].hunt;
          if (!hu || hu.foe !== e.id) return;
          add(el('p', { class: 'codexd__note', text: s.units[uid] > 0
            ? 'Su sombra ya es tuya: «' + D.UNITS[uid].name + '».'
            : 'Abate ' + hu.n + ' para extraer su sombra, «' + D.UNITS[uid].name + '» (' + Math.min(hu.n, hunt[e.id] || 0) + '/' + hu.n + ').' }));
        });
      } else {
        add(el('p', { class: 'win__text codexd__hint', text: 'El Sistema todavía no tiene datos: abate al primero para registrarlo.' }));
        add(el('h4', { class: 'sec', text: 'Pista' }));
        const rk = codexRank(e.id);
        add(codexList([{ rk: rk, text: codexHint(e.id, boss) }]));
      }
    } else if (e.tab === 'units') {
      add(el('h4', { class: 'sec', text: 'Cómo se consigue' }));
      const src = D.unitSource(e.id, hunt);
      let L = D.LEVELS.find(function (l) { return l.extract === e.id || (l.unlock && l.unlock.unit === e.id); });
      if (!L && d.hunt) { const r = codexIndex()[d.hunt.foe]; L = r && r.gates.length ? r.gates[0].L : null; }
      add(codexList([{ rk: L ? L.rank : '', text: src + (e.seen && e.id !== 'soldado' ? ' · conseguida' : '') }]));
    } else {
      add(el('h4', { class: 'sec', text: 'Cómo se consigue' }));
      const L = D.level(d.gate);
      add(codexList([{ rk: L ? L.rank : '', text: L ? 'Se une al despejar la ' + D.gateLabel(L) + ' · ' + L.name + (e.seen ? ' · conseguido' : '') : D.hunterSource(e.id) }]));
    }

    const nav = el('div', { class: 'codexd__nav' }, [
      el('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Ficha anterior', onclick: step(-1) }, U.icon('back', 20)),
      el('span', { class: 'codexd__pos', text: T.label + ' · ' + (i + 1) + ' / ' + list.length }),
      el('button', { class: 'iconbtn codexd__next', type: 'button', 'aria-label': 'Ficha siguiente', onclick: step(1) }, U.icon('back', 20)),
      el('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Cerrar', onclick: function () { closeModal(); } }, U.icon('close', 20))
    ]);
    modal([nav, el('div', { class: 'codexd' + (e.seen ? '' : ' is-hidden') }, [pics, info])], { cls: 'modal--codex' });
    $.modalBox.scrollTop = 0;
  }

  /**
   * Pantalla del Códice. tab: 'units' | 'foes' | 'bosses' | 'hunters' (si no se da, la última que miraste).
   * fx: función que suena al tocar (la pone app.js).
   */
  function renderCodex(tab, fx) {
    if (tab && CODEX_TABS.some(function (t) { return t.id === tab; })) codexTab = tab;
    if (fx) codexFx = fx;
    const st = codexStats();
    $.codexCount.textContent = '';
    $.codexCount.appendChild(el('span', { class: 'codex-count__k', text: 'Descubiertos: ' }));
    $.codexCount.appendChild(el('b', { text: st.seen + ' / ' + st.total }));
    $.codexTabs.textContent = '';
    CODEX_TABS.forEach(function (t) {
      const on = t.id === codexTab;
      $.codexTabs.appendChild(el('button', {
        class: 'codex-tab' + (on ? ' is-on' : ''), type: 'button', role: 'tab', 'aria-selected': on ? 'true' : 'false',
        onclick: function () { if (codexTab === t.id) return; if (codexFx) codexFx(); renderCodex(t.id); }
      }, [el('span', { text: t.label }), el('small', { text: st[t.id].seen + '/' + st[t.id].total })]));
    });
    const T = CODEX_TABS.filter(function (t) { return t.id === codexTab; })[0];
    const list = codexEntries(codexTab);
    const body = $.codexBody;
    body.textContent = '';
    body.appendChild(el('p', { class: 'sec-note codex__note', text: T.note }));
    body.appendChild(el('div', { class: 'codex__grid', role: 'tabpanel', 'aria-label': T.label },
      list.map(function (e, i) { return codexCard(e, list, i); })));
    if (body.parentNode) body.parentNode.scrollTop = 0;
  }

  /** Abre la ficha de una entrada (para pruebas): codexOpen('bosses', 'cerbero'). */
  function codexOpen(tab, id) {
    const list = codexEntries(tab);
    const i = list.findIndex(function (e) { return e.id === id; });
    if (i >= 0) codexDetail(list, i);
    return i >= 0;
  }

  /** Ajustes. `A` son las acciones que pone app.js. */
  function renderSettings(A) {
    const s = S.get(), se = s.settings;
    const body = $.settingsBody;
    body.textContent = '';
    function toggle(key, label, hint) {
      return el('label', { class: 'toggle' }, [
        el('span', {}, [el('span', { class: 'toggle__label', text: label }), hint ? el('small', { text: hint }) : null]),
        el('input', { type: 'checkbox', checked: !!se[key], onchange: function (ev) { A.setSetting(key, ev.target.checked); } })
      ]);
    }
    const vol = el('input', {
      type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(se.musicVol * 100)), 'aria-label': 'Volumen de la música',
      oninput: function (ev) { A.setSetting('musicVol', Number(ev.target.value) / 100); }
    });
    const zoom = el('select', {
      'aria-label': 'Cámara en batalla',
      onchange: function (ev) { A.setSetting('zoom', ev.target.value); }
    }, [['cerca', 'Cerca'], ['media', 'Media'], ['lejos', 'Lejos']].map(function (o) {
      return el('option', { value: o[0], text: o[1], selected: se.zoom === o[0] });
    }));
    body.appendChild(el('div', { class: 'win' }, [
      el('h3', { class: 'win__title', text: 'JUEGO' }),
      el('label', { class: 'range' }, [el('span', {}, [el('span', { class: 'toggle__label', text: 'Cámara en batalla' }),
        el('small', { text: 'Cerca: personajes grandes y claros. Lejos: ves más carril de golpe' })]), zoom]),
      toggle('sound', 'Efectos de sonido'),
      toggle('music', 'Música', 'Generada por el juego: una para los menús y otra para cada tipo de Puerta'),
      el('label', { class: 'range' }, [el('span', { class: 'toggle__label', text: 'Volumen de la música' }), vol]),
      toggle('vibrate', 'Vibración', 'Al recibir golpes en la Barrera o en el cazador'),
      toggle('numbers', 'Números de daño'),
      toggle('fullscreen', 'Pantalla completa al jugar', 'Solo en móvil')
    ]));

    body.appendChild(el('div', { class: 'win' }, [
      el('h3', { class: 'win__title', text: 'HISTORIA' }),
      toggle('story', 'Diálogos de la historia', 'Escenas con retratos al entrar en una Puerta nueva y al despejarla, y frases de los cazadores en batalla'),
      el('div', { class: 'win__actions' }, [btn('Ver escenas', A.storyGallery)])
    ]));

    body.appendChild(el('div', { class: 'win' }, [
      el('h3', { class: 'win__title', text: 'COPIA DE LA PARTIDA' }),
      el('p', { class: 'win__text', text: 'La partida se guarda en este navegador. Guarda una copia para pasarla a otro móvil o no perderla al borrar datos.' +
        (s.lastBackup ? ' Última copia: ' + s.lastBackup.split('-').reverse().join('/') + '.' : '') }),
      el('div', { class: 'win__actions' }, [
        btn('Guardar copia', A.exportSave, 'btn--primary'),
        btn('Cargar copia', A.importSave)
      ])
    ]));

    body.appendChild(el('div', { class: 'win win--alpha' }, [
      el('h3', { class: 'win__title', text: 'MODO PRUEBAS (ALPHA)' }),
      el('p', { class: 'win__text', text: 'Atajos para probar el juego rápido. Desaparecerán en la beta.' }),
      el('div', { class: 'win__actions' }, [
        btn('+500 oro', A.debugGold), btn('+1 nivel', A.debugLevel), btn('Desbloquear todo', A.debugUnlock),
        btn('Abrir la Zona de penalización', A.debugPenalty)
      ])
    ]));

    body.appendChild(el('div', { class: 'win' }, [
      el('h3', { class: 'win__title', text: 'ESTA INSTALACIÓN' }),
      el('div', { class: 'build' }, [
        el('div', {}, [el('span', { text: 'Versión' }), el('small', { id: 'buildQuota' }), el('small', { id: 'buildPersist', hidden: true })]),
        el('span', { id: 'buildCache', text: '—' })
      ]),
      el('p', { class: 'win__text', id: 'buildHint', hidden: true }),
      el('div', { class: 'win__actions' }, [btn('Borrar la partida', A.resetSave, 'btn--danger')])
    ]));

    body.appendChild(el('div', { class: 'win win--note' }, [
      el('h3', { class: 'win__title', text: 'ACERCA DE' }),
      el('p', { class: 'win__text', text: 'Proyecto personal, gratuito y sin ánimo de lucro, hecho para jugar en casa. ' +
        'La mecánica se inspira en «Army of Darkness: Defense» (Backflip Studios) y el ambiente en «Solo Leveling» (Chugong). ' +
        'Los derechos de esas obras son de sus autores. Aquí no se usa su arte, su música ni sus textos: todo se dibuja y suena con código propio.' })
    ]));
  }

  /* ============================================================
     HUD de batalla
     ============================================================ */

  let hud = null;

  function buildHud(B, onSummon, onCast, onAlly, onPotion) {
    hud = { units: {}, skills: {}, last: {}, ally: null, pots: {} };
    // Pociones (solo las que llevas): arriba a la izquierda, bajo las barras
    $.itemBar.textContent = '';
    D.POTION_ORDER.forEach(function (id) {
      const p = B.pots[id], P = D.POTIONS[id];
      if (!p || !p.had) return;
      const n = el('span', { class: 'item__n' });
      const b = el('button', { class: 'item', type: 'button', style: '--c:' + P.color, 'aria-label': P.name + ' (tecla ' + P.key + ')' },
        [U.icon('flask', 20), n]);
      b.addEventListener('pointerdown', function (ev) { ev.preventDefault(); onPotion(id); });
      b.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
      $.itemBar.appendChild(b);
      hud.pots[id] = { b: b, n: n, v: '' };
    });
    $.itemBar.hidden = !Object.keys(hud.pots).length;
    setAutoBtn(B.auto);
    $.unitBar.textContent = '';
    B.deck.forEach(function (id, i) {
      const d = D.UNITS[id];
      const cd = el('i', { class: 'unit__cd' });
      const b = el('button', {
        class: 'unit' + (d.unique ? ' unit--unique' : ''), type: 'button',
        'aria-label': d.name + ', ' + d.cost + ' de maná'
      }, [portraitCanvas(d.art, true, 40), el('span', { class: 'unit__cost', text: d.cost }), el('span', { class: 'unit__key', text: i + 1 }), cd]);
      b.addEventListener('pointerdown', function (ev) { ev.preventDefault(); onSummon(id); });
      b.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
      $.unitBar.appendChild(b);
      hud.units[id] = { b: b, cd: cd, d: d, state: '' };
    });
    $.skillBar.textContent = '';
    B.skills.forEach(function (id, i) {
      const k = D.SKILLS[id];
      const b = el('button', { class: 'skill', type: 'button', 'aria-label': k.name },
        [U.icon(k.icon, 26), el('span', { class: 'skill__key', text: ['Q', 'E', 'R'][i] || '' })]);
      b.addEventListener('pointerdown', function (ev) { ev.preventDefault(); onCast(id); });
      b.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
      $.skillBar.appendChild(b);
      hud.skills[id] = { b: b, k: k, v: -1 };
    });
    if (B.allyId) {
      // Llamada de ayuda: botón dorado con el retrato del cazador
      const H = D.HUNTERS[B.allyId];
      const b = el('button', { class: 'skill skill--ally', type: 'button', 'aria-label': 'Llamar a ' + H.name },
        [faceCanvas(B.allyId, 40), el('span', { class: 'skill__key', text: 'R' })]);
      b.addEventListener('pointerdown', function (ev) { ev.preventDefault(); onAlly(); });
      b.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
      $.skillBar.appendChild(b);
      hud.ally = { b: b, H: H, v: -1, act: null };
    }
    $.hudBoss.hidden = true;
  }

  function setText(node, key, val) {
    if (hud.last[key] === val) return;
    hud.last[key] = val;
    node.textContent = val;
  }
  function setWidth(node, key, pct) {
    const v = Math.round(pct * 1000) / 10;
    if (hud.last[key] === v) return;
    hud.last[key] = v;
    node.style.width = v + '%';
  }

  function updateHud(B) {
    if (!hud) return;
    const h = B.hero;
    setWidth($.hudHp, 'hp', h ? Math.max(0, h.hp / h.maxHp) : 0);
    $.hudHp.parentNode.classList.toggle('is-low', !!h && h.hp / h.maxHp < 0.3);
    setText($.hudLevel, 'lv', 'Nv. ' + S.get().hero.level);
    setWidth($.hudBase, 'base', B.base.hp / B.base.maxHp);
    let wave;
    if (B.phase === 'prep') wave = 'Prepárate…';
    else if (B.phase === 'gap') wave = 'Oleada ' + (B.waveIdx + 2) + ' en ' + Math.ceil(B.phaseT) + ' s';
    else if (B.phase === 'survive') {
      const left = Math.max(0, Math.ceil(B.L.survive - B.surv.t));
      wave = 'Aguanta ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
    }
    else if (B.phase === 'won') wave = B.L.penalty ? 'Has sobrevivido' : 'Puerta cerrada';
    else if (B.phase === 'lost') wave = B.L.endless ? 'Fin: oleada ' + (B.waveIdx + 1) : 'Derrota';
    else wave = B.L.endless ? 'Oleada ' + (B.waveIdx + 1) + ' · ∞' : 'Oleada ' + (B.waveIdx + 1) + '/' + B.waves.length;
    setText($.hudWave, 'wave', wave);
    const boss = B.boss && !B.boss.dead ? B.boss : null;
    if ($.hudBoss.hidden === !!boss) $.hudBoss.hidden = !boss;
    if (boss) {
      setText($.hudBossName, 'bn', boss.def.name);
      setWidth($.hudBossHp, 'bhp', boss.hp / boss.maxHp);
    }
    setText($.hudGold, 'gold', '+' + U.fmt(B.gold));
    const mana = Math.floor(B.mana);
    setText($.hudMana, 'mana', String(mana));
    setText($.hudPop, 'pop', ES.battle.allyCount() + '/' + ES.battle.POP_CAP);

    for (const id in hud.units) {
      const u = hud.units[id];
      const cd = B.unitCd[id] || 0;
      const alive = u.d.unique && B.ents.some(function (e) { return !e.dead && e.unitId === id; });
      const st = alive ? 'alive' : cd > 0 ? 'cd' : mana < u.d.cost ? 'poor' : 'ready';
      if (u.state !== st) {
        u.state = st;
        u.b.classList.toggle('is-ready', st === 'ready');
        u.b.classList.toggle('is-poor', st === 'poor');
        u.b.classList.toggle('is-alive', st === 'alive');
      }
      const max = u.d.unique ? Math.max(1, u.d.cd) : u.d.cd;
      setWidth(u.cd, 'ucd' + id, U.clamp(cd / max, 0, 1));
    }
    for (const id in hud.skills) {
      const s = hud.skills[id];
      const cd = B.skillCd[id] || 0;
      const v = Math.round(U.clamp(cd / (s.k.cd * B.hs.cdMult), 0, 1) * 100) / 100;
      if (s.v !== v) {
        s.v = v;
        s.b.style.setProperty('--cd', v);
        s.b.classList.toggle('is-ready', v === 0);
      }
    }
    for (const id in hud.pots) {
      const ph = hud.pots[id], p = B.pots[id];
      const v = p.left + '|' + (p.cd > 0 ? 1 : 0);
      if (ph.v !== v) {
        ph.v = v;
        ph.n.textContent = p.left;
        ph.b.classList.toggle('is-ready', p.left > 0 && p.cd <= 0);
        ph.b.classList.toggle('is-empty', p.left <= 0);
      }
    }
    const al = hud.ally;
    if (al) {
      const act = !!B.allyEnt;
      const v = act ? 0 : Math.round(U.clamp(B.allyCd / (al.H.cd * B.hs.cdMult), 0, 1) * 100) / 100;
      if (al.v !== v || al.act !== act) {
        al.v = v; al.act = act;
        al.b.style.setProperty('--cd', v);
        al.b.classList.toggle('is-ready', v === 0 && !act);
        al.b.classList.toggle('is-active', act);
      }
    }
  }

  function flashButton(node) {
    node.classList.remove('is-denied');
    void node.offsetWidth;
    node.classList.add('is-denied');
  }
  /** Botón AUTO (invocación automática) encendido o apagado. */
  function setAutoBtn(on) {
    $.btnAuto.classList.toggle('is-on', !!on);
    $.btnAuto.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  function potionButton(id) { return hud && hud.pots[id] ? hud.pots[id].b : null; }
  function unitButton(id) { return hud && hud.units[id] ? hud.units[id].b : null; }
  function skillButton(id) { return hud && hud.skills[id] ? hud.skills[id].b : null; }
  function allyButton() { return hud && hud.ally ? hud.ally.b : null; }

  return {
    $: $, missing: missing, init: init, show: show, current: function () { return current; },
    refreshGold: refreshGold, toast: toast, sysMsg: sysMsg, banner: banner,
    modal: modal, closeModal: closeModal, isModalOpen: isModalOpen, confirmBox: confirmBox, btn: btn, stars: stars,
    portraitCanvas: portraitCanvas,
    renderTitle: renderTitle, renderNews: renderNews, renderDaily: renderDaily, renderMap: renderMap, renderPrep: renderPrep, renderHero: renderHero,
    renderArmy: renderArmy, renderSettings: renderSettings, renderShop: renderShop,
    renderCodex: renderCodex, codexStats: codexStats, codexOpen: codexOpen,
    buildHud: buildHud, updateHud: updateHud, flashButton: flashButton, unitButton: unitButton, skillButton: skillButton,
    allyButton: allyButton, potionButton: potionButton, setAutoBtn: setAutoBtn
  };
})();
