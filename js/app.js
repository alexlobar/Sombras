/* ============================================================
   app.js — Arranque, navegación entre pantallas, bucle de la
   batalla, controles (táctiles y teclado), resultados, ajustes,
   instalación y service worker.
   ============================================================ */
window.ES = window.ES || {};
ES.app = (function () {
  'use strict';
  const U = ES.utils, D = ES.data, S = ES.store, UI = ES.ui, BT = ES.battle, R = ES.render, SFX = ES.audio, ST = ES.story;
  const el = U.el;

  const CACHE_PREFIX = 'ejercito-sombras-v';   // igual que en sw.js, sin la versión
  const STEP = 1 / 60;                          // la simulación avanza a pasos fijos

  let canvas = null, ctx = null, mm = null, mmCtx = null;
  let raf = 0, last = 0, acc = 0, renderTime = 0, lastMinimap = 0, viewW = 800;
  let running = false, paused = false, speed = 1;
  let afterModal = null;                        // qué hacer cuando se cierre el modal actual
  let reloadPending = false;
  let installPrompt = null;
  const held = { kl: false, kr: false };            // teclado
  const touches = [];                                // dedos sobre el campo: { id, side: -1 | 1 }, el último manda
  let edgeShown = 0;
  let lastVibe = 0;

  /* ============================================================
     Navegación
     Una sola entrada «guardia» en el historial: el botón atrás de
     Android vuelve a la pantalla anterior (o pausa la batalla) en
     vez de salir del juego.
     ============================================================ */
  const PARENT = { map: 'title', prep: 'map', hero: 'title', army: 'title', settings: 'title', news: 'title', daily: 'title', shop: 'title', codex: 'title' };
  let guard = false;
  function ensureGuard() {
    if (guard) return;
    try { history.pushState({ esGuard: 1 }, ''); guard = true; } catch (e) { /* file:// en algunos navegadores */ }
  }

  function open(name, arg) {
    // Si el juego se ha quedado abierto pasada la medianoche, la misión cambia de día
    if (name === 'title' || name === 'map' || name === 'daily') S.rollDaily();
    if (name === 'title') UI.renderTitle();
    else if (name === 'daily') UI.renderDaily(function (id) { SFX.play('click'); open('prep', id); });
    else if (name === 'map') UI.renderMap(function (id) { SFX.play('click'); open('prep', id); });
    else if (name === 'prep') UI.renderPrep(arg, startBattle);
    else if (name === 'hero') renderHero();
    else if (name === 'army') renderArmy();
    else if (name === 'settings') renderSettings();
    else if (name === 'news') openNews();
    else if (name === 'shop') renderShop();
    else if (name === 'codex') UI.renderCodex(arg, function () { SFX.play('click'); });
    UI.refreshGold();
    UI.show(name);
    if (name !== 'battle') SFX.music('menu');       // en los menús, la música del Sistema
    if (name !== 'title') ensureGuard();
    // La primera vez que se abren la Tienda y la Misión diaria, el Sistema las presenta
    const seen = S.get().flags.seen;
    if (name === 'shop' && !seen.menu_shop) ST.play('menu_shop');
    else if (name === 'daily' && !seen.menu_daily && S.dailyOpen()) ST.play('menu_daily');
  }

  function handleBack() {
    if (ST.isOpen()) { ST.skip(); return; }
    if (UI.isModalOpen()) { UI.closeModal(); return; }
    const cur = UI.current();
    if (cur === 'battle') { if (running && !paused) pause(); return; }
    if (cur === 'title') return;
    open(PARENT[cur] || 'title');
  }

  window.addEventListener('popstate', function () {
    guard = false;
    handleBack();
    if (UI.current() !== 'title' || UI.isModalOpen()) ensureGuard();
  });

  function modalThen(fn) { return function () { afterModal = fn; UI.closeModal(); }; }
  function runAfterModal(def) {
    return function () { const f = afterModal || def; afterModal = null; if (f) f(); };
  }

  /* ============================================================
     Pantallas de menú
     ============================================================ */

  /** Muestra las Novedades marcando lo que no habías visto, y da la versión por vista. */
  function openNews() {
    const f = S.get().flags;
    const before = f.news;
    UI.renderNews(before);
    if (before !== U.VERSION) { f.news = U.VERSION; S.commit('flags'); }
  }

  function renderHero() {
    UI.renderHero(function (stat) {
      if (S.spendPoint(stat)) { SFX.play('click'); renderHero(); UI.refreshGold(); }
    }, function (id) {
      if (S.setWeapon(id)) { SFX.play('levelup'); UI.toast('Arma equipada: ' + D.WEAPONS[id].name); renderHero(); }
    }, function (id) {
      if (!S.setTitle(id)) return;
      const on = S.get().titles.on === id;
      SFX.play(on ? 'levelup' : 'click');
      UI.toast(on ? 'Título puesto: «' + D.TITLES[id].name + '» (' + D.TITLES[id].perk + ')' : 'Te has quitado el título');
      renderHero();
    });
  }

  function renderArmy() {
    UI.renderArmy(function (id) {
      if (S.upgradeUnit(id)) { SFX.play('levelup'); UI.toast(D.UNITS[id].name + ' sube a nivel ' + S.get().units[id]); }
      else { SFX.play('deny'); UI.toast('No tienes oro suficiente', 'warn'); }
      renderArmy(); UI.refreshGold();
    }, function (id) {
      if (S.upgrade(id)) { SFX.play('levelup'); UI.toast(D.UPGRADES[id].name + ': nivel ' + S.get().upgrades[id]); }
      else { SFX.play('deny'); UI.toast('No tienes oro suficiente', 'warn'); }
      renderArmy(); UI.refreshGold();
    });
  }

  /** Tienda del Sistema: cada compra suena, avisa y vuelve a pintar la tienda. */
  function shopResult(ok, okMsg, kind, id) {
    if (ok) { SFX.play('buy'); UI.toast(okMsg); }
    else {
      SFX.play('deny');
      const why = S.canBuy(kind, id);
      UI.toast(why === 'max' ? 'No caben más' : why === 'req' ? 'Todavía no está a la venta' : 'No tienes oro suficiente', 'warn');
    }
    renderShop(); UI.refreshGold();
  }
  const SHOP = {
    buyPotion: function (id) { shopResult(S.buyPotion(id), D.POTIONS[id].name + ': tienes ' + S.get().shop.potions[id], 'potion', id); },
    buyGear: function (id) {
      const ok = S.buyGear(id);
      shopResult(ok, D.GEAR[id].name + (S.get().shop.equip[D.GEAR[id].slot] === id ? ' (puesta)' : ' (comprada)'), 'gear', id);
    },
    buyWeapon: function (id) {
      const ok = S.buyWeapon(id);
      shopResult(ok, D.WEAPONS[id].name + (S.get().weapon === id ? ' (equipada)' : ' (comprada)'), 'weapon', id);
    },
    equipWeapon: function (id) { if (S.setWeapon(id)) { SFX.play('levelup'); UI.toast('Arma equipada: ' + D.WEAPONS[id].name); } renderShop(); },
    toggleGear: function (id) {
      if (!S.toggleGear(id)) return;
      SFX.play('click');
      const on = S.get().shop.equip[D.GEAR[id].slot] === id;
      UI.toast(D.GEAR[id].name + (on ? ': puesta' : ': quitada'));
      renderShop();
    }
  };
  function renderShop() { UI.renderShop(SHOP); }

  const ACTIONS = {
    setSetting: function (key, val) {
      S.get().settings[key] = val;
      S.commit('settings');
      if (key === 'sound') SFX.setEnabled(val);
      else if (key === 'music') { SFX.unlock(); SFX.setMusic(val); }
      else if (key === 'musicVol') SFX.setMusicVol(val);
    },
    exportSave: exportSave,
    importSave: importSave,
    debugGold: function () { S.get().gold += 500; S.commit('gold'); UI.refreshGold(); UI.toast('+500 de oro'); },
    debugLevel: function () {
      const h = S.get().hero;
      S.addXp(D.xpNeed(h.level) - h.xp);
      S.commit('hero'); UI.refreshGold(); UI.toast('Ahora eres nivel ' + h.level);
    },
    debugUnlock: function () {
      const s = S.get();
      D.UNIT_ORDER.forEach(function (id) { if (!s.units[id]) s.units[id] = 1; });
      D.SKILL_ORDER.forEach(function (id) { s.skills[id] = true; });
      D.LEVELS.forEach(function (L) {
        const r = s.levels[L.id] || { stars: 0, clears: 0 };
        r.clears = Math.max(1, r.clears); r.stars = Math.max(1, r.stars);
        s.levels[L.id] = r;
      });
      s.hero.cls = s.hero.cls || 'Nigromante';
      // Pisos del castillo hasta el 20 (y con ellos las dagas de Baran) y las armas de la Tienda
      s.castle.best = Math.max(s.castle.best, 20);
      D.WEAPON_ORDER.forEach(function (id) { if (D.WEAPONS[id].price) s.shop.own[id] = true; });
      D.UNIT_ORDER.forEach(function (id) {
        if (s.deck.length < D.DECK_SIZE && s.deck.indexOf(id) < 0) s.deck.push(id);
      });
      S.commit('unlock');
      UI.toast('Todo desbloqueado');
    },
    /** Hace como si ayer no hubieras completado la misión: hoy sale la Zona de penalización. */
    debugPenalty: function () {
      const d = S.get().daily;
      if (!S.dailyOpen()) { UI.toast('Despeja antes la Puerta 1', 'warn'); return; }
      d.day = '2000-01-01'; d.done = false;
      S.rollDaily();
      S.commit('daily');
      UI.toast('Zona de penalización abierta (mira Misión diaria o Puertas)');
    },
    resetSave: function () {
      UI.confirmBox('Borrar la partida', 'Se perderá todo tu progreso en este navegador. Si quieres conservarlo, guarda antes una copia.',
        'Borrar', function () { S.reset(); UI.toast('Partida borrada'); open('title'); }, true);
    },
    /** Lista de escenas ya desbloqueadas para volver a verlas. */
    storyGallery: function () {
      const list = ST.available();
      const items = list.map(function (sc) {
        return UI.btn(sc.title, modalThen(function () { ST.play(sc.id, null, true); }));
      });
      UI.modal([
        el('h3', { class: 'win__title', text: 'ESCENAS' }),
        list.length ? el('div', { class: 'scenes' }, items)
          : el('p', { class: 'win__text', text: 'Todavía no hay escenas. Saldrán al entrar en una Puerta nueva y al despejarla.' }),
        el('div', { class: 'win__actions' }, [UI.btn('Cerrar', modalThen(null))])
      ], { onClose: runAfterModal(null) });
    }
  };

  function renderSettings() {
    UI.renderSettings(ACTIONS);
    renderBuildInfo();
  }

  /* ---------- Copias (receta: .txt compartido en móvil, .json descargado en PC) ---------- */

  function todayKey() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function exportSave() {
    const text = S.exportText();
    const day = todayKey();
    const name = 'ejercito-sombras-' + day;
    const done = function () { S.markBackup(day); UI.toast('Copia guardada'); };
    const download = function () {
      const blob = new Blob([text], { type: 'application/json' });
      const a = el('a', { href: URL.createObjectURL(blob), download: name + '.json' });
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      done();
    };
    if (U.isTouch() && navigator.share && window.File) {
      // Chrome Android rechaza .json al compartir: se comparte un .txt, sin título ni texto
      // (con texto, Drive guarda el texto y pierde el archivo). Sin await antes de share().
      const file = new File([text], name + '.txt', { type: 'text/plain' });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file] }).then(done).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          download();
        });
        return;
      }
    }
    download();
  }

  function importSave() {
    const input = el('input', { type: 'file', accept: '.json,.txt,application/json,text/plain', style: 'display:none' });
    document.body.appendChild(input);
    input.addEventListener('change', function () {
      const f = input.files && input.files[0];
      input.remove();
      if (!f) return;
      const reader = new FileReader();
      reader.onload = function () {
        UI.confirmBox('Cargar copia', 'La copia sustituirá la partida actual de este navegador.', 'Cargar', function () {
          try { S.importText(String(reader.result)); UI.toast('Copia cargada'); open('title'); }
          catch (e) { UI.toast(e.message || 'No se pudo leer la copia', 'warn'); }
        });
      };
      reader.readAsText(f);
    });
    input.click();
  }

  /* ---------- Línea de versión (Version-y-espacio.md, versión reducida) ---------- */

  function formatKB(bytes) {
    const kb = bytes / 1024;
    return kb.toLocaleString('es-ES', { maximumFractionDigits: kb < 10 ? 1 : 0 }) + ' KB';
  }

  function renderBuildInfo() {
    const $c = document.getElementById('buildCache'), $q = document.getElementById('buildQuota');
    const $p = document.getElementById('buildPersist'), $h = document.getElementById('buildHint');
    if (!$c) return;
    const use = S.storageUse();
    const pct = (use.mine + use.others) / use.max * 100;
    $q.textContent = 'Datos: ' + formatKB(use.mine) + ' de ' + formatKB(use.max) + ' máx.' +
      (use.others >= 1024 ? ' · otras apps: ' + formatKB(use.others) : '') + (pct >= 1 ? ' (' + Math.round(pct) + ' %)' : '');
    const d = U.BUILD_DATE.split('-');
    const line = function (v, app) { return 'v' + v + (v === U.VERSION ? ' · ' + d[2] + '/' + d[1] + '/' + d[0] : '') + ' · ' + formatKB(app + use.mine); };
    const hint = function (t) { $h.textContent = t; $h.hidden = !t; };
    if (navigator.storage && navigator.storage.persisted) {
      navigator.storage.persisted().then(function (yes) {
        $p.hidden = false;
        $p.textContent = yes ? '🔒 Protegidos: el navegador no los borrará' : '⚠️ Sin proteger: el navegador podría borrarlos';
        $p.setAttribute('data-state', yes ? 'ok' : 'risk');
      }).catch(function () {});
    }
    if (location.protocol === 'file:' || !window.caches) { $c.textContent = line(U.VERSION, 0); return; }
    $c.textContent = 'Comprobando…';
    caches.keys().then(function (keys) {
      const mine = keys.filter(function (k) { return k.indexOf(CACHE_PREFIX) === 0; });
      if (!mine.length) { $c.textContent = line(U.VERSION, 0); hint('Todavía no se ha guardado una copia offline.'); return null; }
      const want = CACHE_PREFIX + U.VERSION;
      const stale = mine.indexOf(want) < 0;
      const name = stale ? mine[mine.length - 1] : want;
      return Promise.all(mine.map(cacheBytes)).then(function (sizes) {
        const app = sizes.reduce(function (a, b) { return a + b; }, 0);
        $c.textContent = line(name.replace(CACHE_PREFIX, ''), app);
        $c.setAttribute('data-state', stale ? 'stale' : 'ok');
        if (stale) hint('La copia offline no coincide con la v' + U.VERSION + '. Cierra el juego del todo y ábrelo otra vez.');
      });
    }).catch(function () { $c.textContent = line(U.VERSION, 0); });
  }
  function cacheBytes(name) {
    return caches.open(name).then(function (c) {
      return c.keys().then(function (reqs) {
        return Promise.all(reqs.map(function (r) {
          return c.match(r).then(function (res) { return res ? res.blob() : null; }).then(function (b) { return b ? b.size : 0; });
        }));
      });
    }).then(function (s) { return s.reduce(function (a, b) { return a + b; }, 0); });
  }

  /* ============================================================
     Batalla
     ============================================================ */

  function startBattle(levelId) {
    const s = S.get();
    SFX.unlock();
    SFX.setEnabled(s.settings.sound);
    if (s.settings.fullscreen && U.isTouch()) enterFullscreen();
    BT.on(onBattleEvent);
    const B = BT.create(levelId, s, {
      addXp: function (n) { const ups = S.addXp(n); S.save(); return ups; },
      heroStats: function () { return S.heroStats(); },
      usePotion: function (id) { return S.usePotion(id); }
    });
    R.resetScene();
    open('battle');
    SFX.music(B.themeId);                            // cada tipo de Puerta tiene su música (en el portal infinito, la de cada tanda)
    SFX.musicBoss(false);
    SFX.musicDuck(false);
    UI.buildHud(B, summon, cast, callAlly, drink);
    resize();
    speed = s.settings.speed;
    updateSpeedBtn();
    held.kl = held.kr = false;
    touches.length = 0;
    showEdge(0);
    paused = false; running = true;
    last = performance.now(); acc = 0; renderTime = 0;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
    UI.banner(D.gateLabel(B.L), B.L.name);
    dailySaid = {}; lastDailyCheck = 0; lowSaid = false;
    if (B.L.penalty) UI.sysMsg('Has entrado en la Zona de penalización. Sobrevive hasta que acabe el tiempo.', 'warn');
    if (B.L.endless) UI.sysMsg('Portal de las oleadas infinitas. Tu récord: ' + (s.endless.best ? 'oleada ' + s.endless.best : 'ninguno todavía') + '.');
    // Escena de entrada (solo la primera vez en una Puerta sin despejar); luego, si toca, el tutorial
    const scene = sceneFor(B.L, 'in');
    const then = function () { if (!S.get().flags.tutorial) showTutorial(); else resume(); };
    if (scene) { paused = true; SFX.musicDuck(true); ST.play(scene, then); }
    else if (!s.flags.tutorial) showTutorial();
  }

  /**
   * Escena de la historia que toca en esta Puerta ('in' al entrar, 'win' al despejarla), o null.
   * Solo en Puertas que todavía no se han despejado nunca: una partida antigua no se llena de escenas.
   */
  function sceneFor(L, kind) {
    const s = S.get();
    if (!s.settings.story) return null;
    let id = null;
    if (L.penalty) id = kind === 'in' && !s.titles.got.adversidad ? 'penalty_in' : null;
    else if (L.endless) id = kind === 'in' && !s.endless.runs ? 'endless_in' : null;
    else if (L.floor) {
      if (kind === 'in') id = L.floor === 1 && !s.castle.best ? 'castle_in' : null;
      else id = L.floor === 10 && s.castle.best < 10 ? 'castle_10_win' : null;   // el Orbe de la Avaricia
    }
    else {
      const r = s.levels[L.id];
      if (!r || !r.clears) id = 'gate_' + L.id + '_' + kind;
    }
    return id && D.STORY[id] && !s.flags.seen[id] ? id : null;
  }

  /* Misión diaria en directo: avisa en cuanto una tarea llega a su cifra
     (lo que depende de ganar se cuenta al acabar). */
  let dailySaid = {}, lastDailyCheck = 0;
  function checkDailyLive(B) {
    const d = S.get().daily;
    if (!S.dailyOpen() || d.done || d.day !== S.todayKey()) return;
    const r = Object.assign({ win: false, kills: B.kills, raised: B.raised }, BT.dailyStats());
    const c = S.dailyCounts(r, B.L);
    d.tasks.forEach(function (t) {
      if (dailySaid[t.k] || t.n >= t.goal || t.n + (c[t.k] || 0) < t.goal) return;
      dailySaid[t.k] = true;
      SFX.play('levelup');
      UI.sysMsg('Misión diaria: «' + D.DAILY_TASKS[t.k].label + '» completada [' + t.goal + '/' + t.goal + '].');
    });
  }

  function stopBattle() {
    running = false;
    paused = false;
    cancelAnimationFrame(raf);
    ST.clearQuip();
    SFX.musicDuck(false);
    BT.end();
    if (reloadPending) location.reload();
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const B = BT.get();
    if (!B) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!paused) {
      applyMove(B);
      acc += dt * speed;
      let n = 0;
      while (acc >= STEP && n < 10) { BT.update(STEP); acc -= STEP; n++; }
      if (n >= 10) acc = 0;
      renderTime += dt * speed;
    }
    viewW = R.draw(ctx, B, canvas.width, canvas.height, paused ? 0 : dt * speed, renderTime);
    if (now - lastMinimap > 100) { R.drawMinimap(mmCtx, B, mm.width, mm.height, viewW); lastMinimap = now; }
    if (now - lastDailyCheck > 500 && !B.over) { lastDailyCheck = now; checkDailyLive(B); }
    UI.updateHud(B);
  }

  /** Teclado o dedo sobre el campo (mitad izquierda / derecha de la pantalla). */
  function applyMove(B) {
    let dir = (held.kr ? 1 : 0) - (held.kl ? 1 : 0);
    if (!dir && touches.length) dir = touches[touches.length - 1].side;
    if (B.over || !B.hero || B.hero.dead) dir = 0;
    BT.setMove(dir);
    showEdge(touches.length ? dir : 0);
  }
  /** Ilumina el borde hacia el que se mueve Jinwoo (solo al usar el dedo). */
  function showEdge(dir) {
    if (dir === edgeShown) return;
    edgeShown = dir;
    UI.$.edgeL.classList.toggle('is-on', dir < 0);
    UI.$.edgeR.classList.toggle('is-on', dir > 0);
  }

  function summon(id) {
    if (paused) return;
    const r = BT.summon(id);
    if (r === 'ok') { vibrate(8); return; }
    const b = UI.unitButton(id);
    if (b) UI.flashButton(b);
    SFX.play('deny');
    if (r === 'cap') UI.toast('Tu ejército está al máximo (' + BT.POP_CAP + ')');
    else if (r === 'alive') UI.toast(D.UNITS[id].name + ' ya está en el campo');
  }

  function cast(id) {
    if (paused) return;
    const r = BT.cast(id);
    if (r === 'ok') { vibrate(12); return; }
    const b = UI.skillButton(id);
    if (b) UI.flashButton(b);
    SFX.play('deny');
    if (r === 'none') UI.toast('No hay enemigos caídos cerca de Jinwoo');
    else if (r === 'noblade') UI.toast('Necesitas una daga para lanzarla: equípala en la Ventana de estado');
    else if (r === 'far') UI.toast(id === 'mano' || id === 'orbe' ? 'No hay enemigos a tiro delante de Jinwoo' : 'Acércate: no hay enemigos justo delante de Jinwoo');
  }

  function drink(id) {
    if (paused) return;
    const r = BT.usePotion(id);
    if (r === 'ok') { vibrate(10); return; }
    const b = UI.potionButton(id);
    if (b) UI.flashButton(b);
    SFX.play('deny');
    if (r === 'full') UI.toast('Jinwoo ya tiene la vida llena');
    else if (r === 'none') UI.toast('No te quedan pociones de ese tipo en esta batalla');
  }

  /** Invocación automática: se guarda como ajuste y vale para las siguientes batallas. */
  function toggleAuto() {
    const s = S.get();
    s.settings.auto = !s.settings.auto;
    S.commit('settings');
    BT.setAuto(s.settings.auto);
    UI.setAutoBtn(s.settings.auto);
    SFX.play('click');
    UI.toast(s.settings.auto ? 'Invocación automática: las sombras de tu equipo salen solas, por turnos' : 'Invocación automática apagada');
  }

  function callAlly() {
    if (paused) return;
    const r = BT.callAlly();
    if (r === 'ok') { vibrate(15); return; }
    const b = UI.allyButton();
    if (b) UI.flashButton(b);
    SFX.play('deny');
    if (r === 'active') UI.toast('Ya está en el campo');
  }

  let lastBaseMsg = 0, lowSaid = false;
  function onBattleEvent(type, d) {
    if (type === 'wave') {
      if (d.endless) {
        // Portal infinito: la oleada, y si trae jefe (o gran jefe), quién
        UI.banner('Oleada ' + d.n, d.finale ? 'Gran jefe: ' + d.boss : d.boss ? 'Jefe: ' + d.boss : '');
        SFX.music(d.theme);
        SFX.musicBoss(false);
        const best = S.get().endless.best;
        if (best && d.n === best + 1) UI.sysMsg('¡Has superado tu récord de oleadas!');
      } else UI.banner(d.last ? 'Última oleada' : 'Oleada ' + d.n + '/' + d.total);
      SFX.play('wave');
    } else if (type === 'boss') {
      UI.sysMsg(BT.get() && BT.get().L.endless ? 'Ha aparecido un jefe: ' + d.name + '.' : 'Ha aparecido el jefe de la Puerta: ' + d.name + '.', 'warn');
      SFX.play('boss');
      SFX.musicBoss(true);
      vibrate([60, 40, 60]);
      ST.quipFrom('jinwoo', 'boss');
    } else if (type === 'bossSkill') {
      UI.sysMsg(d.label, 'warn');
    } else if (type === 'bossDown') {
      UI.banner('¡Jefe derrotado!', d.name);
      const B = BT.get();
      if (B && B.L.endless && !B.over) { SFX.music(B.themeId); SFX.musicBoss(false); }   // vuelve la música de la tanda
    } else if (type === 'levelup') {
      SFX.play('levelup');
      UI.sysMsg('¡Has subido de nivel! Nivel ' + S.get().hero.level + '. Reparte tus puntos en la Ventana de estado.');
    } else if (type === 'arise') {
      UI.banner('¡Levántate!', d.n + (d.n === 1 ? ' sombra alzada' : ' sombras alzadas'));
    } else if (type === 'baseHit') {
      vibrate(20);
      SFX.play('base');
      const now = performance.now();
      if (now - lastBaseMsg > 9000) { lastBaseMsg = now; UI.sysMsg('Los enemigos atacan tu Barrera.', 'warn'); }
    } else if (type === 'heroHit') {
      vibrate(10);
      // Una vez por batalla, cuando Jinwoo baja del 30 % de vida, avisa él mismo
      const h = BT.get() && BT.get().hero;
      if (!lowSaid && h && !h.dead && h.hp < h.maxHp * 0.3) { lowSaid = true; ST.quipFrom('jinwoo', 'low'); }
    } else if (type === 'ally') {
      UI.banner(D.HUNTERS[d.id].name, 'acude a tu llamada');
      ST.quipFrom(d.id, d.id);
    } else if (type === 'survive') {
      if (d.start) { UI.banner('¡Sobrevive!', 'Aguanta ' + Math.round(d.left / 60) + ' minutos'); SFX.play('wave'); }
      else UI.sysMsg(d.left >= 60 ? 'Tiempo restante: 1 minuto.' : 'Tiempo restante: ' + d.left + ' segundos.', d.left <= 10 ? 'warn' : '');
    } else if (type === 'hunt') {
      SFX.play('arise');
      UI.sysMsg('Una sombra responde a tu llamada: «' + D.UNITS[d.unit].name + '» se unirá a tu ejército al acabar la batalla.');
    } else if (type === 'end') {
      onEnd(d);
    }
  }

  function onEnd(r) {
    SFX.musicStop(1.2);
    setTimeout(function () {
      if (!BT.get() || !running) return;
      SFX.play(r.win ? 'win' : 'lose');
      const go = function () {
        if (!BT.get() || !running) return;
        if (r.win && r.extract && !S.get().units[r.extract]) showExtraction(r);
        else showResults(r);
      };
      // Al despejar una Puerta por primera vez, su escena de victoria antes de la extracción y los resultados
      const scene = r.win ? sceneFor(D.level(r.levelId), 'win') : null;
      if (scene) { ST.clearQuip(); ST.play(scene, go); }
      else go();
    }, r.win ? 1500 : 1300);
  }

  function showExtraction(r) {
    const unit = D.UNITS[r.extract];
    const go = el('button', { class: 'btn btn--arise', type: 'button' }, [el('span', { text: '¡Levántate!' })]);
    go.addEventListener('click', function () {
      go.disabled = true;
      // 0.1.9: se cierra la ventana para ver en la escena cómo la sombra sale del suelo
      afterModal = function () { rise(); };
      UI.closeModal();
    });
    function rise() {
      const t = BT.extractFx(r.extract) || 1.3;
      SFX.play('arise');
      vibrate([30, 30, 80]);
      UI.banner('¡Levántate!', unit.name);
      setTimeout(function () {
        if (!BT.get() || !running) return;
        r.extracted = r.extract;
        const done = function () {
          afterModal = null;
          UI.modal([
            el('p', { class: 'sys-tag', text: 'SISTEMA' }),
            el('h3', { class: 'win__title', text: 'Extracción completada' }),
            UI.portraitCanvas(unit.art, true, 110),
            el('p', { class: 'win__text win__text--center', text: '«' + unit.name + '» se ha unido a tu ejército. ' + unit.desc }),
            el('div', { class: 'win__actions' }, [UI.btn('Continuar', modalThen(function () { showResults(r); }), 'btn--primary')])
          ], { cls: 'modal--extract', onClose: runAfterModal(function () { showResults(r); }) });
        };
        // Escena de la sombra con su retrato («Levántate.» y lo que responde), si los diálogos están activados
        const sc = 'extract_' + r.extract;
        if (ST.has(sc)) ST.play(sc, done);
        else done();
      }, (t + 0.9) * 1000);
    }
    UI.modal([
      el('p', { class: 'sys-tag', text: 'SISTEMA' }),
      el('h3', { class: 'win__title', text: 'Extracción de sombra' }),
      el('p', { class: 'win__text win__text--center', text: 'La sombra de «' + r.bossName + '» todavía no se ha ido. Puedes reclamarla.' }),
      go
    ], { cls: 'modal--extract', onClose: runAfterModal(function () { showResults(r); }) });
  }

  function showResults(r) {
    const out = S.applyResult(r);
    UI.refreshGold();
    const L = D.level(r.levelId);
    const opened = L.floor || L.penalty ? [] : D.gatesOpenedBy(r.levelId);
    // En los pisos del castillo, «Siguiente» sube un piso
    const next = L.penalty ? null : L.floor ? (r.win ? D.castleFloor(L.floor + 1) : null) : opened.filter(function (l) { return !l.special; })[0] || null;
    const s = S.get();
    const ex = out.endless;                          // portal infinito: oleada alcanzada y récord
    const reason = r.win ? (L.penalty ? 'Has sobrevivido' : L.floor ? 'Piso superado' : 'Puerta despejada')
      : r.reason === 'hero' ? 'Jinwoo ha caído' : r.reason === 'base' ? 'La Barrera se ha roto' : L.penalty ? 'Has salido de la zona'
      : L.endless ? 'Has salido del portal' : 'Has abandonado la Puerta';
    const mins = Math.floor(r.time / 60), secs = Math.floor(r.time % 60);
    const rows = el('div', { class: 'results' }, [
      ex ? kv('Oleada alcanzada', String(ex.wave) + (ex.record ? ' (¡récord!)' : ' (récord: ' + s.endless.best + ')')) : null,
      kv('Oro', '+' + U.fmt(r.gold + out.bonus) + (out.bonus ? ' (' + U.fmt(out.bonus) + (ex ? ' por las oleadas superadas)' : ' de recompensa)') : '')),
      kv('Experiencia', '+' + U.fmt(r.xp)),
      kv('Enemigos abatidos', String(r.kills)),
      kv('Sombras alzadas', String(r.raised)),
      kv('Tiempo', mins + ':' + String(secs).padStart(2, '0'))
    ]);
    const unlocks = [];
    out.units.forEach(function (id) {
      if (id === r.extracted) return;
      const hu = D.UNITS[id].hunt;
      unlocks.push(hu ? 'Sombra extraída: ' + D.UNITS[id].name + ' (has abatido ' + hu.n + ' ' + hu.label + ')' : 'Nueva sombra: ' + D.UNITS[id].name);
    });
    out.skills.forEach(function (id) { unlocks.push('Nueva habilidad: ' + D.SKILLS[id].name); });
    out.hunters.forEach(function (id) { unlocks.push('Nuevo cazador aliado: ' + D.HUNTERS[id].name + ' (' + D.HUNTERS[id].role + ')'); });
    if (out.weapon) unlocks.push('Nueva arma: ' + D.WEAPONS[out.weapon].name + (s.weapon === out.weapon ? ' (equipada)' : ''));
    if (out.cls) unlocks.push('Cambio de clase: ' + out.cls + '. Jinwoo cambia de aspecto.');
    if (out.record) unlocks.push('Nuevo récord en el castillo: piso ' + out.record);
    if (ex && ex.record && ex.wave > 0) unlocks.push('Nuevo récord en el portal infinito: oleada ' + ex.wave + (ex.best ? ' (antes, ' + ex.best + ')' : '') + '.');
    if (out.skills.indexOf('orbe') >= 0) unlocks.push('Tus sombras ahora son moradas y pegan un 10 % más.');
    if (r.win && out.first) opened.forEach(function (g) { unlocks.push('Se abre la ' + D.gateLabel(g) + ': ' + g.name); });
    if (r.win && out.first && r.levelId === D.CASTLE_GATE) unlocks.push('Se abren los pisos del Castillo del Demonio: sube todo lo que puedas.');
    if (out.penalty) unlocks.push('Zona de penalización superada: +' + out.points + ' punto de estado.');
    if (out.dailyOpened) unlocks.push('El Sistema te asigna tu primera Misión diaria: mírala en la pantalla de inicio.');
    out.titles.forEach(function (id) {
      const T = D.TITLES[id];
      unlocks.push('Logro: nuevo título «' + T.name + '» (' + T.perk + ')' + (s.titles.on === id ? ', puesto.' : '. Póntelo en la Ventana de estado.'));
    });
    // Misión diaria: cómo va (o la recompensa si se acaba de completar)
    let daily = null;
    if (out.daily) {
      const dr = out.daily.reward;
      daily = el('div', { class: 'results__daily' + (dr ? ' is-done' : '') }, [
        el('p', { class: 'results__dtitle', text: dr ? '¡Misión diaria completada!' : 'Misión diaria' }),
        el('ul', {}, out.daily.tasks.map(function (t) {
          return el('li', { class: t.n >= t.goal ? 'is-done' : '', text: D.DAILY_TASKS[t.k].label + ' [' + U.fmt(t.n) + '/' + U.fmt(t.goal) + ']' });
        })),
        dr ? el('p', { class: 'results__dreward', text: 'Recompensa: +' + U.fmt(dr.gold) + ' de oro, +' + dr.points + ' puntos de estado y la caja: ' + dr.box + '.' }) : null
      ]);
      if (dr) { SFX.play('levelup'); }
    }
    const actions = [];
    if (r.win && next) actions.push(UI.btn(L.floor ? 'Siguiente piso' : 'Siguiente Puerta', modalThen(function () { stopBattle(); open('prep', next.id); }), 'btn--primary'));
    // La Zona de penalización solo se puede repetir mientras no la hayas superado
    if (!(L.penalty && r.win)) actions.push(UI.btn('Repetir', modalThen(function () { stopBattle(); startBattle(L.id); }), r.win && next ? '' : 'btn--primary'));
    actions.push(UI.btn('Puertas', modalThen(toMap), L.penalty && r.win ? 'btn--primary' : ''));
    UI.modal([
      el('p', { class: 'sys-tag', text: 'SISTEMA' }),
      ex ? el('h3', { class: 'win__title win__title--big', text: 'OLEADA ' + ex.wave })
        : el('h3', { class: 'win__title win__title--big' + (r.win ? '' : ' is-loss'), text: r.win ? (L.penalty ? 'SUPERADA' : 'VICTORIA') : 'DERROTA' }),
      el('p', { class: 'win__text win__text--center', text: reason + ' · ' + (L.penalty || L.endless ? L.name : D.gateLabel(L) + ': ' + L.name) }),
      r.win ? el('div', { class: 'results__stars' }, UI.stars(r.stars, 30)) : null,
      rows,
      unlocks.length ? el('ul', { class: 'unlocks' }, unlocks.map(function (t) { return el('li', { text: t }); })) : null,
      daily,
      s.hero.points > 0 ? el('p', { class: 'win__text win__text--center hint', text: 'Tienes ' + s.hero.points + ' puntos de estadística sin repartir.' }) : null,
      !r.win && !ex ? el('p', { class: 'win__text win__text--center hint', text: 'Consejo: mejora tus sombras con el oro ganado o reparte puntos en la Ventana de estado.' }) : null,
      el('div', { class: 'win__actions' }, actions)
    ], { cls: 'modal--results', onClose: runAfterModal(toMap) });
  }

  function toMap() { stopBattle(); open('map'); }

  function kv(k, v) { return el('div', { class: 'kv' }, [el('span', { class: 'kv__k', text: k }), el('span', { class: 'kv__v', text: v })]); }

  function pause() {
    const B = BT.get();
    if (!running || paused || !B || B.over || ST.isOpen()) return;   // durante una escena la batalla ya está parada
    paused = true;
    BT.setMove(0);
    SFX.musicDuck(true);
    const actions = [
      UI.btn('Continuar', modalThen(resume), 'btn--primary', 'play'),
      UI.btn('Reiniciar', modalThen(function () { abandon(); startBattle(B.L.id); })),
      UI.btn('Abandonar', modalThen(function () { abandon(); open('map'); })),
      UI.btn(B.L.endless ? 'Saltar oleada (pruebas)' : 'Ganar ya (pruebas)', modalThen(function () { resume(); BT.debugWin(); }), 'btn--ghost')
    ];
    UI.modal([
      el('h3', { class: 'win__title', text: 'PAUSA' }),
      el('p', { class: 'win__text', text: D.gateLabel(B.L) + ' · ' + B.L.name }),
      el('div', { class: 'win__actions win__actions--col' }, actions)
    ], { onClose: runAfterModal(resume) });
  }

  function resume() { paused = false; last = performance.now(); SFX.musicDuck(false); }

  /** Salir a mitad: cuenta como derrota, pero el oro recogido se queda (como en el original). */
  function abandon() {
    const B = BT.get();
    if (B && !B.over) {
      S.applyResult(Object.assign({ win: false, reason: 'abandon', stars: 0, levelId: B.L.id, gold: Math.round(B.gold), kills: B.kills, raised: B.raised, time: B.t, xp: B.xp, killsBy: B.killsBy }, BT.dailyStats()));
    }
    stopBattle();
  }

  function showTutorial() {
    paused = true;
    const tip = function (iconName, text) { return el('li', {}, [U.icon(iconName, 20), el('span', { text: text })]); };
    UI.modal([
      el('p', { class: 'sys-tag', text: 'SISTEMA' }),
      el('h3', { class: 'win__title', text: 'Has sido elegido como Jugador' }),
      el('ul', { class: 'tips' }, [
        tip('right', 'Mantén el dedo en el lado izquierdo o derecho de la pantalla para mover a Jinwoo. Ataca solo, cuerpo a cuerpo, y puede atravesar a los enemigos: los que dejes atrás seguirán hacia la Barrera.'),
        tip('army', 'Toca las sombras de abajo para invocarlas. Cuestan maná, que sube solo. Con AUTO (arriba) se invocan solas.'),
        tip('gate', 'Los enemigos sueltan oro y cristales de maná: pasa por encima para recogerlos.'),
        tip('slashes', 'Tus habilidades están a la derecha y se recargan con el tiempo.'),
        tip('lock', 'Si Jinwoo cae o se rompe la Barrera, pierdes. Retírate para curarte.')
      ]),
      el('div', { class: 'win__actions' }, [UI.btn('¡A cazar!', modalThen(null), 'btn--primary')])
    ], {
      onClose: runAfterModal(function () {
        S.get().flags.tutorial = true;
        S.commit('flags');
        resume();
      })
    });
  }

  function updateSpeedBtn() {
    const b = UI.$.btnSpeed;
    b.textContent = 'x' + speed;
    b.classList.toggle('is-on', speed > 1);
  }

  function vibrate(p) {
    if (!S.get().settings.vibrate || !navigator.vibrate) return;
    // Chrome solo deja vibrar tras un toque del jugador; sin él, solo ensucia la consola.
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    const now = performance.now();
    if (now - lastVibe < 120) return;
    lastVibe = now;
    try { navigator.vibrate(p); } catch (e) { /* sin vibración */ }
  }

  function enterFullscreen() {
    const d = document.documentElement;
    const lock = function () {
      try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {}); } catch (e) { /* */ }
    };
    if (document.fullscreenElement || !d.requestFullscreen) { lock(); return; }
    try { d.requestFullscreen({ navigationUI: 'hide' }).then(lock).catch(function () {}); } catch (e) { /* */ }
  }

  function resize() {
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);       // más de 2 no se nota y cuesta batería
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    mm.width = Math.max(1, Math.round(mm.clientWidth * dpr));
    mm.height = Math.max(1, Math.round(mm.clientHeight * dpr));
  }

  /* ============================================================
     Controles
     ============================================================ */

  /**
   * Mover a Jinwoo: mantener el dedo en la mitad izquierda o derecha de la pantalla
   * (como en el original, sin flechas). Admite varios dedos: manda el último que
   * se ha apoyado, y arrastrar el dedo al otro lado cambia de sentido.
   */
  function bindField() {
    const sideOf = function (ev) {
      const r = canvas.getBoundingClientRect();
      return ev.clientX - r.left < r.width / 2 ? -1 : 1;
    };
    const drop = function (ev) {
      for (let i = touches.length - 1; i >= 0; i--) if (touches[i].id === ev.pointerId) touches.splice(i, 1);
    };
    canvas.addEventListener('pointerdown', function (ev) {
      if (UI.current() !== 'battle') return;
      ev.preventDefault();
      SFX.unlock();
      drop(ev);
      touches.push({ id: ev.pointerId, side: sideOf(ev) });
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* */ }
    });
    canvas.addEventListener('pointermove', function (ev) {
      for (let i = 0; i < touches.length; i++) if (touches[i].id === ev.pointerId) touches[i].side = sideOf(ev);
    });
    canvas.addEventListener('pointerup', drop);
    canvas.addEventListener('pointercancel', drop);
    canvas.addEventListener('lostpointercapture', drop);
    canvas.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
  }

  function bindKeys() {
    document.addEventListener('keydown', function (ev) {
      if (UI.current() !== 'battle' || ev.repeat && !/Arrow|Key[AD]/.test(ev.code)) return;
      const B = BT.get();
      if (!B) return;
      if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') held.kl = true;
      else if (ev.code === 'ArrowRight' || ev.code === 'KeyD') held.kr = true;
      else if (/^Digit[1-9]$/.test(ev.code)) { const id = B.deck[Number(ev.code.slice(5)) - 1]; if (id) summon(id); }
      else if (ev.code === 'KeyQ' && B.skills[0]) cast(B.skills[0]);
      else if (ev.code === 'KeyE' && B.skills[1]) cast(B.skills[1]);
      else if (ev.code === 'KeyR' && B.allyId) callAlly();
      else if (ev.code === 'KeyZ') drink('vida');
      else if (ev.code === 'KeyX') drink('mana');
      else if (ev.code === 'KeyT') toggleAuto();
      else if (ev.code === 'Space' || ev.code === 'KeyP' || ev.code === 'Escape') {
        ev.preventDefault();
        if (UI.isModalOpen()) { if (paused && running) UI.closeModal(); } else pause();
      } else return;
      ev.preventDefault();
    });
    document.addEventListener('keyup', function (ev) {
      if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') held.kl = false;
      if (ev.code === 'ArrowRight' || ev.code === 'KeyD') held.kr = false;
    });
  }

  function bind() {
    document.querySelectorAll('[data-go]').forEach(function (b) {
      b.addEventListener('click', function () { SFX.unlock(); SFX.play('click'); open(b.getAttribute('data-go')); });
    });
    document.querySelectorAll('[data-back]').forEach(function (b) {
      b.addEventListener('click', function () { SFX.play('click'); handleBack(); });
    });
    UI.$.modal.addEventListener('click', function (ev) {
      // tocar fuera de la ventana no cierra nada en batalla (evita salir sin querer)
      if (ev.target === UI.$.modal && UI.current() !== 'battle') UI.closeModal();
    });
    UI.$.btnPause.addEventListener('click', function () { pause(); });
    UI.$.btnAuto.addEventListener('click', function () { if (!paused) toggleAuto(); });
    UI.$.btnSpeed.addEventListener('click', function () {
      speed = speed === 1 ? 2 : 1;
      S.get().settings.speed = speed;
      S.commit('settings');
      updateSpeedBtn();
    });
    bindField();
    bindKeys();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 200); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && running && !paused) {
        const B = BT.get();
        if (B && !B.over) pause();
      }
    });
    S.subscribe(function (type) {
      if (type === 'saveError') UI.toast('No se ha podido guardar la partida: el almacenamiento está lleno.', 'warn');
    });
  }

  /* ============================================================
     Instalación y service worker
     ============================================================ */

  /* Chrome Android (≤157) dice «ya está instalada» en su menú si hay OTRA app
     instalada en alexlobar.github.io. beforeinstallprompt sí mira la carpeta:
     se guarda y se ofrece con un botón propio (PWA-Android-ya-instalada.md). */
  function listenInstall() {
    const btn = UI.$.installBtn;
    window.addEventListener('beforeinstallprompt', function (ev) {
      ev.preventDefault();
      installPrompt = ev;
      btn.hidden = false;
    });
    btn.addEventListener('click', function () {
      if (!installPrompt) return;
      const ev = installPrompt;
      installPrompt = null;
      btn.hidden = true;
      ev.prompt();
      if (ev.userChoice) ev.userChoice.catch(function () {});
    });
    window.addEventListener('appinstalled', function () {
      installPrompt = null;
      btn.hidden = true;
      requestPersist();
    });
  }

  function linkManifest() {
    if (!/^https?:$/.test(location.protocol)) return;     // con file:// da error en consola
    document.head.appendChild(el('link', { rel: 'manifest', href: 'manifest.json' }));
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') return;
    if (navigator.serviceWorker.controller) {
      let reloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (reloading) return;
        reloading = true;
        // A mitad de batalla no se recarga: se espera a que termine.
        if (running) reloadPending = true; else location.reload();
      });
    }
    navigator.serviceWorker.register('sw.js').catch(function () { /* sin offline, el juego sigue */ });
  }

  function requestPersist() {
    if (!navigator.storage || !navigator.storage.persist) return;
    navigator.storage.persisted().then(function (yes) { return yes || navigator.storage.persist(); }).catch(function () {});
  }

  function checkBuildMatch() {
    const build = document.documentElement.getAttribute('data-build');
    if (build !== U.VERSION || UI.missing.length) {
      UI.toast('El navegador ha mezclado dos versiones. Cierra el juego y ábrelo otra vez (o recarga forzando).', 'warn');
      if (UI.missing.length) console.warn('Faltan elementos en el HTML:', UI.missing);
    }
  }

  /* ============================================================
     Arranque
     ============================================================ */

  function boot() {
    UI.init();
    canvas = UI.$.cv;
    ctx = canvas.getContext('2d');
    mm = UI.$.minimap;
    mmCtx = mm.getContext('2d');
    const status = S.load();
    SFX.setEnabled(S.get().settings.sound);
    SFX.setMusic(S.get().settings.music);
    SFX.setMusicVol(S.get().settings.musicVol);
    bind();
    listenInstall();
    linkManifest();
    registerServiceWorker();
    requestPersist();
    open('title');
    if (status === 'corrupt') UI.toast('La partida guardada estaba dañada: se ha guardado una copia y se empieza de cero.', 'warn');
    else if (status === 'blocked') UI.toast('Este navegador no deja guardar: la partida no se conservará.', 'warn');
    else if (status === 'ok' && S.get().stats.battles > 0 && S.get().flags.news !== U.VERSION) {
      // Partida de antes de esta versión: un aviso al abrir, y «NUEVO» en el botón hasta que lo mires
      UI.toast('Actualizado a la v' + U.VERSION + '. Mira las Novedades en la pantalla de inicio.');
    } else if (S.penaltyId()) {
      UI.toast('Ayer no completaste la misión diaria: hoy te espera la Zona de penalización.', 'warn');
    }
    // Títulos ganados al cargar una partida de antes (se avisa un poco después, sin pisar el aviso de arriba)
    const fresh = S.freshTitles();
    if (fresh.length) {
      setTimeout(function () {
        if (UI.current() !== 'battle') UI.sysMsg('Has conseguido ' + (fresh.length === 1 ? 'un título' : fresh.length + ' títulos') + ' por tus logros. Míralos en la Ventana de estado.');
      }, 2900);
    }
    checkBuildMatch();
    if (!D.CHANGELOG.length || D.CHANGELOG[0].v !== U.VERSION) console.warn('Novedades: falta la entrada de la v' + U.VERSION + ' en data.js');
  }

  function showStartupError(err) {
    document.body.textContent = '';
    document.body.appendChild(el('div', { class: 'fatal' }, [
      el('h1', { text: 'El juego no ha podido arrancar' }),
      el('p', { text: 'Tu partida sigue guardada. No borres los datos del navegador. Prueba a cerrar y abrir de nuevo; si sigue igual, copia este error:' }),
      el('pre', { text: String(err && (err.stack || err.message) || err) })
    ]));
  }

  function start() {
    try { boot(); }
    catch (err) { console.error(err); showStartupError(err); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  return { open: open, startBattle: startBattle, pause: pause };
})();
