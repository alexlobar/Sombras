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
    'scr-title', 'scr-map', 'scr-prep', 'scr-hero', 'scr-army', 'scr-settings', 'scr-battle',
    'gateList', 'prepBody', 'prepGo', 'heroBody', 'armyBody', 'settingsBody', 'titleVersion', 'pointsBadge', 'installBtn',
    'cv', 'minimap', 'hudHp', 'hudLevel', 'hudBase', 'hudWave', 'hudBoss', 'hudBossName', 'hudBossHp',
    'hudGold', 'hudMana', 'hudPop', 'unitBar', 'skillBar', 'btnLeft', 'btnRight', 'btnPause', 'btnSpeed',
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
    requestAnimationFrame(function () { ES.render.portrait(c, art, shadow, { locked: locked }); });
    return c;
  }

  /* ============================================================
     Pantallas
     ============================================================ */

  function renderTitle() {
    $.titleVersion.textContent = 'v' + U.VERSION;
    refreshGold();
  }

  function renderMap(onPick) {
    const s = S.get();
    const list = $.gateList;
    list.textContent = '';
    D.LEVELS.forEach(function (L) {
      const open = S.isLevelOpen(L.id);
      const rec = s.levels[L.id];
      const clear = rec && rec.clears > 0;
      list.appendChild(el('button', {
        class: 'gate' + (open ? '' : ' is-locked') + (clear ? ' is-clear' : '') + (L.red ? ' is-red' : ''),
        type: 'button', style: '--rk:' + D.RANK_COLOR[L.rank],
        onclick: function () {
          if (open) onPick(L.id);
          else toast('Despeja antes la Puerta ' + (L.id - 1));
        }
      }, [
        el('span', { class: 'gate__rank', text: L.rank }),
        el('span', { class: 'gate__info' }, [
          el('span', { class: 'gate__num', text: 'Puerta ' + L.id + (L.red ? ' · Roja' : '') + (L.extract ? ' · Jefe' : '') }),
          el('span', { class: 'gate__name', text: L.name })
        ]),
        open ? stars(rec ? rec.stars : 0) : el('span', { class: 'gate__lock' }, U.icon('lock', 18))
      ]));
    });
  }

  /** Pantalla previa: enemigos que vienen y elección de sombras y habilidades. */
  function renderPrep(levelId, onGo) {
    const s = S.get();
    const L = D.LEVELS.find(function (l) { return l.id === levelId; });
    const body = $.prepBody;
    body.textContent = '';

    const foes = [];
    L.pool.forEach(function (p) { if (foes.indexOf(p[0]) < 0) foes.push(p[0]); });
    const boss = D.ENEMIES[L.boss];

    body.appendChild(el('div', { class: 'prep__head', style: '--rk:' + D.RANK_COLOR[L.rank] }, [
      el('span', { class: 'gate__rank', text: L.rank }),
      el('div', {}, [
        el('h3', { class: 'prep__title', text: 'Puerta ' + L.id + ' · ' + L.name }),
        el('p', { class: 'prep__desc', text: L.desc }),
        el('p', { class: 'prep__meta', text: L.waves + ' oleadas · recompensa ' + L.reward + ' de oro' +
          (s.levels[L.id] && s.levels[L.id].clears ? ' (la mitad al repetir)' : '') })
      ])
    ]));

    const foeRow = el('div', { class: 'foes' });
    foes.forEach(function (id) {
      const d = D.ENEMIES[id];
      foeRow.appendChild(el('div', { class: 'foe' }, [portraitCanvas(d.art, false, 46), el('span', { text: d.name })]));
    });
    foeRow.appendChild(el('div', { class: 'foe foe--boss' }, [portraitCanvas(boss.art, false, 46), el('span', { text: boss.name })]));
    body.appendChild(el('h4', { class: 'sec', text: 'Enemigos que vienen' }));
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

    $.prepGo.onclick = function () { onGo(levelId); };
  }

  /** Ventana de estado del cazador. */
  function renderHero(onPoint) {
    const s = S.get(), h = s.hero, hs = D.heroStats(h);
    const body = $.heroBody;
    body.textContent = '';
    const need = D.xpNeed(h.level);

    const left = el('div', { class: 'status__left' }, [
      portraitCanvas(D.HERO.art, false, 120),
      el('div', { class: 'status__name', text: D.HERO.name }),
      el('div', { class: 'status__rank', text: 'Cazador de rango ' + D.hunterRank(h.level) })
    ]);

    const rows = el('div', { class: 'status__rows' }, [
      kv('NIVEL', String(h.level)),
      kv('CLASE', h.cls || 'Ninguna'),
      kv('VIDA', String(hs.maxHp)),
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

    const st = s.stats;
    body.appendChild(el('div', { class: 'win' }, [
      el('h3', { class: 'win__title', text: 'REGISTRO' }),
      el('div', { class: 'status__rows' }, [
        kv('BATALLAS', String(st.battles)), kv('VICTORIAS', String(st.wins)),
        kv('ENEMIGOS', U.fmt(st.kills)), kv('SOMBRAS ALZADAS', U.fmt(st.raised)),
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
            ? el('div', { class: 'unitcard__desc', text: D.unitSource(id) })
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
    body.appendChild(el('div', { class: 'win' }, [
      el('h3', { class: 'win__title', text: 'JUEGO' }),
      toggle('sound', 'Sonido'),
      toggle('vibrate', 'Vibración', 'Al recibir golpes en la Barrera o en el cazador'),
      toggle('numbers', 'Números de daño'),
      toggle('fullscreen', 'Pantalla completa al jugar', 'Solo en móvil')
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
        btn('+500 oro', A.debugGold), btn('+1 nivel', A.debugLevel), btn('Desbloquear todo', A.debugUnlock)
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

  function buildHud(B, onSummon, onCast) {
    hud = { units: {}, skills: {}, last: {} };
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
    else if (B.phase === 'won') wave = 'Puerta cerrada';
    else if (B.phase === 'lost') wave = 'Derrota';
    else wave = 'Oleada ' + (B.waveIdx + 1) + '/' + B.waves.length;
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
  }

  function flashButton(node) {
    node.classList.remove('is-denied');
    void node.offsetWidth;
    node.classList.add('is-denied');
  }
  function unitButton(id) { return hud && hud.units[id] ? hud.units[id].b : null; }
  function skillButton(id) { return hud && hud.skills[id] ? hud.skills[id].b : null; }

  return {
    $: $, missing: missing, init: init, show: show, current: function () { return current; },
    refreshGold: refreshGold, toast: toast, sysMsg: sysMsg, banner: banner,
    modal: modal, closeModal: closeModal, isModalOpen: isModalOpen, confirmBox: confirmBox, btn: btn, stars: stars,
    portraitCanvas: portraitCanvas,
    renderTitle: renderTitle, renderMap: renderMap, renderPrep: renderPrep, renderHero: renderHero,
    renderArmy: renderArmy, renderSettings: renderSettings,
    buildHud: buildHud, updateHud: updateHud, flashButton: flashButton, unitButton: unitButton, skillButton: skillButton
  };
})();
