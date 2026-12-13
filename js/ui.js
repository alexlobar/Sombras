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
    body.appendChild(el('div', { class: 'win' }, [
      el('h3', { class: 'win__title', text: 'JUEGO' }),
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
    buildHud: buildHud, updateHud: updateHud, flashButton: flashButton, unitButton: unitButton, skillButton: skillButton,
    allyButton: allyButton, potionButton: potionButton, setAutoBtn: setAutoBtn
  };
})();
