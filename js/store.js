/* ============================================================
   store.js — La ÚNICA capa que lee y escribe la partida guardada
   (localStorage). No toca el DOM.
   ============================================================ */
window.ES = window.ES || {};
ES.store = (function () {
  'use strict';
  const D = ES.data, U = ES.utils;

  // Todas las apps de alexlobar.github.io comparten localStorage (5 MB entre
  // todas): la clave lleva el nombre del juego para no pisar a las demás.
  const KEY = 'ejercito-sombras.v1';
  const BACKUP_KEY = 'ejercito-sombras.corrupt-backup';
  const SCHEMA = 1;

  let state = null;
  let canSave = true;
  let timer = null;
  let lastError = null;
  let freshTitles = [];                     // títulos dados al cargar (para avisar al abrir)
  const listeners = [];

  function defaultState() {
    const units = {};
    D.UNIT_ORDER.forEach(function (id) { units[id] = id === 'soldado' ? 1 : 0; });
    const skills = {};
    D.SKILL_ORDER.forEach(function (id) { skills[id] = id === 'dagas' || id === 'embestida'; });
    return {
      version: SCHEMA,
      gold: 0,
      hero: { level: 1, xp: 0, points: 0, stats: { str: 10, agi: 10, vit: 10, int: 10, per: 10 }, cls: '' },
      units: units,                         // 0 = bloqueada; 1..10 = nivel
      skills: skills,                       // true = desbloqueada
      deck: ['soldado'],                    // sombras elegidas para la próxima Puerta
      loadout: ['dagas', 'embestida'],      // habilidades elegidas
      upgrades: { barrera: 1, cristal: 1, centinelas: 0, botin: 1 },
      levels: {},                           // { "3": { stars, clears } }
      // bosses, summons, dailies y penalties cuentan desde la 0.1.6 (para los logros)
      stats: { battles: 0, wins: 0, losses: 0, kills: 0, raised: 0, playSec: 0, bosses: 0, summons: 0, dailies: 0, penalties: 0 },
      hunt: {},                             // enemigos abatidos por tipo (para extraer sombras comunes)
      hunter: '',                           // cazador aliado elegido ('' = ninguno)
      weapon: 'punos',                      // arma de Jinwoo (empieza a puñetazos)
      castle: { best: 0 },                  // piso más alto superado del Castillo del Demonio
      endless: { best: 0, runs: 0 },        // Portal de las oleadas infinitas: mejor oleada y partidas
      // Misión diaria: día (AAAA-MM-DD local), sus 3 tareas, si se completó (y qué dio)
      // y el día en que está abierta la Zona de penalización
      daily: { day: '', tasks: [], done: false, reward: null, penalty: '', penaltyDone: false },
      // Tienda del Sistema: pociones que llevas, lo comprado y el equipo puesto en cada hueco
      shop: { potions: { vida: 0, mana: 0 }, own: {}, equip: { cuerpo: '', anillo: '', colgante: '' } },
      titles: { got: {}, on: '' },          // títulos conseguidos y el que llevas puesto
      settings: { sound: true, music: true, musicVol: 0.6, vibrate: true, numbers: true, fullscreen: true, speed: 1, auto: false, story: true, zoom: 'cerca' },
      flags: { tutorial: false, news: '', seen: {} },     // seen: escenas de la historia ya vistas
      lastBackup: ''
    };
  }

  function num(v, def, min, max) {
    const n = Number(v);
    if (!isFinite(n)) return def;
    return Math.min(max, Math.max(min, n));
  }
  function int(v, def, min, max) { return Math.floor(num(v, def, min, max)); }
  function bool(v, def) { return typeof v === 'boolean' ? v : def; }

  /** Valida cada campo, rellena lo que falte y descarta lo que no conoce. */
  function cleanState(raw) {
    const d = defaultState();
    if (!raw || typeof raw !== 'object') return d;
    const s = d;
    s.gold = int(raw.gold, 0, 0, 1e9);

    const h = raw.hero || {};
    s.hero.level = int(h.level, 1, 1, 999);
    s.hero.xp = int(h.xp, 0, 0, 1e9);
    s.hero.points = int(h.points, 0, 0, 9999);
    s.hero.cls = typeof h.cls === 'string' ? h.cls.slice(0, 40) : '';
    D.HERO.statOrder.forEach(function (k) {
      s.hero.stats[k] = int(h.stats && h.stats[k], 10, 1, 9999);
    });

    D.UNIT_ORDER.forEach(function (id) {
      if (raw.units && raw.units[id] != null) s.units[id] = int(raw.units[id], s.units[id], 0, 10);
    });
    s.units.soldado = Math.max(1, s.units.soldado);

    D.SKILL_ORDER.forEach(function (id) {
      if (raw.skills) s.skills[id] = bool(raw.skills[id], s.skills[id]);
    });

    if (Array.isArray(raw.deck)) {
      const deck = raw.deck.filter(function (id, i, a) { return s.units[id] > 0 && a.indexOf(id) === i; });
      s.deck = deck.slice(0, D.DECK_SIZE);
    }
    if (!s.deck.length) s.deck = ['soldado'];
    if (Array.isArray(raw.loadout)) {
      const lo = raw.loadout.filter(function (id, i, a) { return s.skills[id] && a.indexOf(id) === i; });
      s.loadout = lo.slice(0, D.SKILL_SLOTS);
    }

    D.UPGRADE_ORDER.forEach(function (id) {
      const u = D.UPGRADES[id];
      if (raw.upgrades) s.upgrades[id] = int(raw.upgrades[id], s.upgrades[id], u.from, u.max);
    });

    if (raw.levels && typeof raw.levels === 'object') {
      D.LEVELS.forEach(function (L) {
        const r = raw.levels[L.id];
        if (r) s.levels[L.id] = { stars: int(r.stars, 0, 0, 3), clears: int(r.clears, 0, 0, 1e6) };
      });
    }

    const st = raw.stats || {};
    Object.keys(s.stats).forEach(function (k) { s.stats[k] = int(st[k], 0, 0, 1e12); });
    if (raw.hunt && typeof raw.hunt === 'object') {
      Object.keys(D.ENEMIES).forEach(function (k) {
        if (raw.hunt[k] != null) s.hunt[k] = int(raw.hunt[k], 0, 0, 1e9);
      });
    }
    s.castle.best = int(raw.castle && raw.castle.best, 0, 0, 9999);
    s.endless.best = int(raw.endless && raw.endless.best, 0, 0, 99999);
    s.endless.runs = int(raw.endless && raw.endless.runs, 0, 0, 1e7);
    // Partidas de antes de la 0.1.8: las habilidades nuevas se dan si ya se había llegado
    // (Mano del Gobernante = Puerta 3; Orbe de la Avaricia = piso 10 del castillo)
    if (clearedIn(s, 3)) s.skills.mano = true;
    if (s.castle.best >= 10) s.skills.orbe = true;

    const sh = raw.shop;
    if (sh && typeof sh === 'object') {
      D.POTION_ORDER.forEach(function (k) { s.shop.potions[k] = int(sh.potions && sh.potions[k], 0, 0, D.POTIONS[k].max); });
      if (sh.own && typeof sh.own === 'object') {
        Object.keys(sh.own).forEach(function (k) {
          if (sh.own[k] === true && (D.GEAR[k] || (D.WEAPONS[k] && D.WEAPONS[k].price))) s.shop.own[k] = true;
        });
      }
      D.EQUIP_SLOTS.forEach(function (sl) {
        const id = sh.equip && sh.equip[sl];
        s.shop.equip[sl] = D.GEAR[id] && D.GEAR[id].slot === sl && s.shop.own[id] ? id : '';
      });
    }
    // Cazador y arma: solo si de verdad están disponibles con este progreso
    s.hunter = D.HUNTERS[raw.hunter] && hunterOpenIn(s, raw.hunter) ? raw.hunter : '';
    s.weapon = D.WEAPONS[raw.weapon] && weaponOpenIn(s, raw.weapon) ? raw.weapon : bestWeapon(s);

    const ti = raw.titles;
    if (ti && typeof ti === 'object') {
      if (ti.got && typeof ti.got === 'object') {
        D.TITLE_ORDER.forEach(function (id) { if (ti.got[id] === true) s.titles.got[id] = true; });
      }
      s.titles.on = s.titles.got[ti.on] ? ti.on : '';
    }

    const dy = raw.daily;
    if (dy && typeof dy === 'object') {
      const isDay = function (v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v); };
      s.daily.day = isDay(dy.day) ? dy.day : '';
      if (Array.isArray(dy.tasks)) {
        s.daily.tasks = dy.tasks.filter(function (t) { return t && D.DAILY_TASKS[t.k]; }).slice(0, 3).map(function (t) {
          const goal = int(t.goal, 1, 1, 1e6);
          return { k: t.k, goal: goal, n: int(t.n, 0, 0, goal) };
        });
      }
      s.daily.done = bool(dy.done, false);
      if (dy.reward && typeof dy.reward === 'object') {
        s.daily.reward = { gold: int(dy.reward.gold, 0, 0, 1e7), points: int(dy.reward.points, 0, 0, 99),
          box: typeof dy.reward.box === 'string' ? dy.reward.box.slice(0, 80) : '' };
      }
      s.daily.penalty = isDay(dy.penalty) ? dy.penalty : '';
      s.daily.penaltyDone = bool(dy.penaltyDone, false);
      if (!s.daily.tasks.length) s.daily.day = '';          // sin tareas válidas: se vuelve a sortear
    }

    const se = raw.settings || {};
    s.settings.sound = bool(se.sound, true);
    s.settings.music = bool(se.music, true);
    s.settings.musicVol = num(se.musicVol, 0.6, 0, 1);
    s.settings.auto = bool(se.auto, false);
    s.settings.vibrate = bool(se.vibrate, true);
    s.settings.numbers = bool(se.numbers, true);
    s.settings.fullscreen = bool(se.fullscreen, true);
    s.settings.speed = se.speed === 2 ? 2 : 1;
    s.settings.story = bool(se.story, true);
    s.settings.zoom = se.zoom === 'media' || se.zoom === 'lejos' ? se.zoom : 'cerca';

    s.flags.tutorial = bool(raw.flags && raw.flags.tutorial, false);
    // Escenas de la historia ya vistas: solo nombres de escena conocidos
    const seen = raw.flags && raw.flags.seen;
    if (seen && typeof seen === 'object') {
      Object.keys(seen).forEach(function (k) { if (seen[k] === true && D.STORY[k]) s.flags.seen[k] = true; });
    }
    // Última versión cuyas Novedades se han mirado ('' = ninguna)
    s.flags.news = raw.flags && typeof raw.flags.news === 'string' ? raw.flags.news.slice(0, 20) : '';
    s.lastBackup = typeof raw.lastBackup === 'string' ? raw.lastBackup.slice(0, 30) : '';
    return s;
  }

  /** Devuelve 'new', 'ok', 'corrupt' o 'blocked' para que la app avise. */
  function load() {
    let text = null;
    try { text = localStorage.getItem(KEY); }
    catch (e) { canSave = false; state = defaultState(); return 'blocked'; }
    if (!text) { state = defaultState(); return 'new'; }
    try {
      state = cleanState(JSON.parse(text));
      // Partidas de antes de los títulos: los logros ya cumplidos se dan al cargar
      freshTitles = checkTitles();
      return 'ok';
    } catch (e) {
      try { localStorage.setItem(BACKUP_KEY, text); } catch (e2) { /* sin espacio: se pierde la copia */ }
      state = defaultState();
      return 'corrupt';
    }
  }

  function writeNow() {
    timer = null;
    if (!canSave || !state) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      lastError = null;
    } catch (e) {
      lastError = e;
      emit('saveError', e);
    }
  }

  /** Agrupa las ráfagas de escrituras; save(true) escribe ya. */
  function save(now) {
    if (now) { if (timer) clearTimeout(timer); writeNow(); return; }
    if (timer) clearTimeout(timer);
    timer = setTimeout(writeNow, 180);
  }

  function get() { return state; }
  function subscribe(fn) { listeners.push(fn); }
  function emit(type, data) {
    listeners.forEach(function (fn) { try { fn(type, data); } catch (e) { console.error(e); } });
  }
  function commit(type, data) { save(); emit(type || 'change', data); }

  /* ---------- Reglas de progreso ---------- */

  function clearedIn(s, id) { const r = s.levels[id]; return !!(r && r.clears > 0); }
  /** Los cazadores aliados se ganan al despejar su Puerta (también vale para partidas antiguas). */
  function hunterOpenIn(s, id) { return clearedIn(s, D.HUNTERS[id].gate); }
  /** Las armas se ganan con el progreso (Puerta o piso) o comprándolas en la Tienda. */
  function weaponOpenIn(s, id) {
    const w = D.WEAPONS[id];
    if (!w) return false;
    const o = w.open;
    if (!o) return true;                              // los puños
    if (o.gate) return clearedIn(s, o.gate);
    if (o.floor) return s.castle.best >= o.floor;
    if (o.shop) return !!s.shop.own[id];
    return false;
  }
  /** La más fuerte que tengas (para partidas cuya arma ya no vale). */
  function bestWeapon(s) {
    let best = 'punos';
    D.WEAPON_ORDER.forEach(function (id) { if (weaponOpenIn(s, id) && D.WEAPONS[id].dmg > D.WEAPONS[best].dmg) best = id; });
    return best;
  }
  function hunterOpen(id) { return hunterOpenIn(state, id); }
  function weaponOpen(id) { return weaponOpenIn(state, id); }

  /** Estadísticas de Jinwoo con su arma, su equipo y su título. */
  function heroStats() { return D.heroStats(state.hero, state.weapon, D.saveMods(state)); }

  /* ---------- Tienda del Sistema ---------- */

  /** '' si se puede comprar; si no, el motivo ('req', 'max', 'own', 'gold'). */
  function canBuy(kind, id) {
    const s = state;
    if (kind === 'potion') {
      const p = D.POTIONS[id];
      if (s.shop.potions[id] >= p.max) return 'max';
      return s.gold >= p.price ? '' : 'gold';
    }
    const it = kind === 'gear' ? D.GEAR[id] : D.WEAPONS[id];
    if (!it || !it.price) return 'req';
    if (s.shop.own[id]) return 'own';
    if (it.req && !clearedIn(s, it.req)) return 'req';
    return s.gold >= it.price ? '' : 'gold';
  }
  function buyPotion(id) {
    if (canBuy('potion', id)) return false;
    state.gold -= D.POTIONS[id].price;
    state.shop.potions[id] += 1;
    commit('shop');
    return true;
  }
  /** Compra una pieza de equipo; si el hueco estaba vacío o lo que llevas es peor, se la pone. */
  function buyGear(id) {
    if (canBuy('gear', id)) return false;
    const it = D.GEAR[id];
    state.gold -= it.price;
    state.shop.own[id] = true;
    const cur = D.GEAR[state.shop.equip[it.slot]];
    if (!cur || cur.price < it.price) state.shop.equip[it.slot] = id;
    commit('shop');
    return true;
  }
  /** Compra un arma de la Tienda; se equipa sola si es mejor que la que llevas. */
  function buyWeapon(id) {
    if (canBuy('weapon', id)) return false;
    const w = D.WEAPONS[id];
    state.gold -= w.price;
    state.shop.own[id] = true;
    if (w.dmg > D.WEAPONS[state.weapon].dmg) state.weapon = id;
    commit('shop');
    return true;
  }
  /** Se pone (o se quita, si ya la llevas) una pieza comprada. */
  function toggleGear(id) {
    const it = D.GEAR[id];
    if (!it || !state.shop.own[id]) return false;
    state.shop.equip[it.slot] = state.shop.equip[it.slot] === id ? '' : id;
    commit('shop');
    return true;
  }
  /** Gasta una poción en batalla. Se descuenta ya, aunque luego se abandone. */
  function usePotion(id) {
    if (!D.POTIONS[id] || state.shop.potions[id] <= 0) return false;
    state.shop.potions[id] -= 1;
    save();
    return true;
  }

  /* ---------- Logros y títulos ---------- */

  /** Da los títulos cuyo logro ya está cumplido. Devuelve los nuevos. */
  function checkTitles() {
    const t = state.titles, fresh = [];
    D.TITLE_ORDER.forEach(function (id) {
      const T = D.TITLES[id];
      if (!t.got[id] && T.stat(state) >= T.goal) { t.got[id] = true; fresh.push(id); }
    });
    if (fresh.length && !t.on) t.on = fresh[0];     // el primero se pone solo
    return fresh;
  }
  function setTitle(id) {
    if (id && !state.titles.got[id]) return false;
    state.titles.on = state.titles.on === id ? '' : id;
    commit('hero');
    return true;
  }

  function isLevelOpen(id) {
    const L = D.level(id);
    if (L && L.penalty) return penaltyId() === id;
    if (L && L.floor) return clearedIn(state, D.CASTLE_GATE) && L.floor <= state.castle.best + 1;
    const req = L ? D.gateReq(L) : id - 1;
    if (req <= 0) return true;
    return clearedIn(state, req);
  }
  /** Siguiente piso del Castillo por jugar (0 si aún no se ha abierto). */
  function nextFloor() { return clearedIn(state, D.CASTLE_GATE) ? state.castle.best + 1 : 0; }

  /* ---------- Misión diaria ---------- */

  function todayKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function dailyOpen() { return clearedIn(state, 1); }
  /** Progreso para escalar cifras: Puertas normales despejadas (0–10). */
  function progressP() {
    let n = 0;
    D.LEVELS.forEach(function (L) { if (!L.special && clearedIn(state, L.id)) n++; });
    return n;
  }
  function dailyAllowed(k) {
    const need = D.DAILY_TASKS[k].need;
    if (need === 'levantate') return !!state.skills.levantate;
    if (need === 'hunter') return D.HUNTER_ORDER.some(function (id) { return hunterOpenIn(state, id); });
    if (need === 'floors') return clearedIn(state, D.CASTLE_GATE);
    return true;
  }
  function makeTasks(day) {
    const rnd = U.seeded(Number(day.replace(/-/g, '')) || 1);
    const P = progressP();
    const pool = D.DAILY_ORDER.filter(function (k) { return k !== 'kills' && dailyAllowed(k); });
    const picks = ['kills'];
    while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
    return picks.map(function (k) { return { k: k, goal: D.DAILY_TASKS[k].goal(P), n: 0 }; });
  }
  /**
   * Cambia de día si hace falta. Si la misión del último día jugado quedó sin
   * completar, hoy se abre la Zona de penalización. Devuelve true si ha sorteado.
   */
  function rollDaily() {
    if (!state || !dailyOpen()) return false;
    const today = todayKey(), d = state.daily;
    if (d.day === today) return false;
    if (d.day && !d.done) { d.penalty = today; d.penaltyDone = false; }
    else if (d.penalty !== today) { d.penalty = ''; d.penaltyDone = false; }
    d.day = today; d.done = false; d.reward = null;
    d.tasks = makeTasks(today);
    save();
    return true;
  }
  /** id de la Zona de penalización si está abierta hoy y no la has superado (0 si no). */
  function penaltyId() {
    const d = state.daily;
    if (!dailyOpen() || d.penalty !== todayKey() || d.penaltyDone) return 0;
    return D.penaltyZone(progressP()).id;
  }
  /** Lo que cuenta cada batalla para cada tipo de tarea. */
  function dailyCounts(r, L) {
    return {
      kills: r.kills || 0, summons: r.summons || 0, skills: r.casts || 0, raised: r.raised || 0,
      ally: r.allyCalls || 0, boss: r.bossKills || 0,
      wins: r.win ? 1 : 0, stars: r.win && r.stars === 3 ? 1 : 0, floor: r.win && L.floor ? 1 : 0
    };
  }
  /** Entrega la recompensa: oro, puntos de estado y una caja aleatoria (sorteada con el día). */
  function grantDaily() {
    const d = state.daily;
    const base = D.dailyReward(progressP());
    const rnd = U.seeded(Number(d.day.replace(/-/g, '')) * 3 + 11);
    const roll = rnd();
    let box, gold = base.gold, points = base.points;
    if (roll < 0.4) { gold += Math.round(base.gold * 0.5); box = '+' + Math.round(base.gold * 0.5) + ' de oro'; }
    else if (roll < 0.75) { const xp = Math.round(D.xpNeed(state.hero.level) * 0.4); addXp(xp); box = '+' + xp + ' de experiencia'; }
    else { points += 1; box = '+1 punto de estado'; }
    state.gold += gold;
    state.hero.points += points;
    state.stats.dailies += 1;
    d.done = true;
    d.reward = { gold: gold, points: points, box: box };
    return d.reward;
  }
  /** Suma la batalla a la misión. Devuelve qué mostrar (null si no hay misión o ya estaba hecha). */
  function dailyProgress(r, L) {
    const d = state.daily;
    if (!dailyOpen() || d.done || d.day !== todayKey() || !d.tasks.length) return null;
    const c = dailyCounts(r, L);
    d.tasks.forEach(function (t) { t.n = Math.min(t.goal, t.n + (c[t.k] || 0)); });
    const complete = d.tasks.every(function (t) { return t.n >= t.goal; });
    const reward = complete ? grantDaily() : null;
    return { tasks: d.tasks.map(function (t) { return { k: t.k, goal: t.goal, n: t.n }; }), reward: reward };
  }

  function setHunter(id) {
    state.hunter = id && D.HUNTERS[id] && hunterOpen(id) ? id : '';
    commit('deck');
  }
  function setWeapon(id) {
    if (!D.WEAPONS[id] || !weaponOpen(id)) return false;
    state.weapon = id;
    commit('hero');
    return true;
  }

  /** Suma XP al cazador; devuelve cuántos niveles ha subido. */
  function addXp(amount) {
    const h = state.hero;
    h.xp += Math.round(amount);
    let ups = 0;
    while (h.xp >= D.xpNeed(h.level)) {
      h.xp -= D.xpNeed(h.level);
      h.level += 1;
      h.points += D.HERO.pointsPerLevel;
      ups++;
    }
    return ups;
  }

  function spendPoint(stat) {
    if (state.hero.points <= 0 || !(stat in state.hero.stats)) return false;
    state.hero.points -= 1;
    state.hero.stats[stat] += 1;
    commit('hero');
    return true;
  }

  function upgradeUnit(id) {
    const lvl = state.units[id];
    if (!lvl || lvl >= 10) return false;
    const cost = D.unitUpgradeCost(id, lvl);
    if (state.gold < cost) return false;
    state.gold -= cost;
    state.units[id] = lvl + 1;
    commit('units');
    return true;
  }

  function upgrade(id) {
    const u = D.UPGRADES[id];
    const lvl = state.upgrades[id];
    if (lvl >= u.max) return false;
    const cost = D.upgradeCost(id, lvl);
    if (state.gold < cost) return false;
    state.gold -= cost;
    state.upgrades[id] = lvl + 1;
    commit('upgrades');
    return true;
  }

  function unlockUnit(id) {
    if (state.units[id] > 0) return false;
    state.units[id] = 1;
    // Si queda hueco en el equipo, la sombra nueva entra sola.
    if (state.deck.length < D.DECK_SIZE && state.deck.indexOf(id) < 0) state.deck.push(id);
    return true;
  }
  function unlockSkill(id) {
    if (state.skills[id]) return false;
    state.skills[id] = true;
    return true;
  }

  function setDeck(deck) {
    state.deck = deck.filter(function (id) { return state.units[id] > 0; }).slice(0, D.DECK_SIZE);
    if (!state.deck.length) state.deck = ['soldado'];
    commit('deck');
  }
  function setLoadout(lo) {
    state.loadout = lo.filter(function (id) { return state.skills[id]; }).slice(0, D.SKILL_SLOTS);
    commit('deck');
  }

  /**
   * Aplica el resultado de una batalla. El oro y la XP se conservan aunque se
   * pierda (como en el juego original: los intentos fallidos también cuentan).
   * Devuelve lo que se ha desbloqueado para enseñarlo.
   */
  function applyResult(r) {
    const s = state;
    const L = D.level(r.levelId);
    rollDaily();                                     // por si la batalla ha cruzado la medianoche
    const rec = L.penalty || L.endless ? { stars: 0, clears: 1 }
      : L.floor ? { stars: 0, clears: L.floor <= s.castle.best ? 1 : 0 } : s.levels[r.levelId] || { stars: 0, clears: 0 };
    const first = r.win && rec.clears === 0;
    const out = { first: first, units: [], skills: [], cls: '', bonus: 0, ups: 0, hunted: [], hunters: [], weapon: '', record: 0,
      points: 0, penalty: false, daily: null, dailyOpened: false, titles: [], endless: null };

    // Las bajas cuentan aunque se pierda; al llegar a la cifra, la sombra se extrae sola.
    if (r.killsBy) {
      Object.keys(r.killsBy).forEach(function (k) {
        if (D.ENEMIES[k]) s.hunt[k] = (s.hunt[k] || 0) + int(r.killsBy[k], 0, 0, 1e6);
      });
    }
    D.UNIT_ORDER.forEach(function (id) {
      const hu = D.UNITS[id].hunt;
      if (hu && (s.hunt[hu.foe] || 0) >= hu.n && unlockUnit(id)) { out.units.push(id); out.hunted.push(id); }
    });

    s.stats.battles += 1;
    s.stats.kills += r.kills;
    s.stats.raised += r.raised;
    s.stats.playSec += Math.round(r.time);
    s.stats.bosses += int(r.bossKills, 0, 0, 999);
    s.stats.summons += int(r.summons, 0, 0, 1e5);
    if (r.win) {
      s.stats.wins += 1;
      out.bonus = first ? L.reward : Math.round(L.reward / 2);
      if (L.penalty) {
        // Has aguantado en la Zona de penalización: premio completo y puntos de estado
        out.bonus = L.reward;
        out.points = L.points;
        out.penalty = true;
        s.hero.points += L.points;
        s.daily.penaltyDone = true;
        s.stats.penalties += 1;
      } else if (L.floor) {
        if (L.floor > s.castle.best) { s.castle.best = L.floor; out.record = L.floor; }
      } else {
        rec.clears += 1;
        rec.stars = Math.max(rec.stars, r.stars);
        s.levels[r.levelId] = rec;
      }
      if (first && L.unlock) {
        if (L.unlock.unit && unlockUnit(L.unlock.unit)) out.units.push(L.unlock.unit);
        // skill puede ser una o varias (la Puerta 3 da «¡Levántate!» y la Mano del Gobernante)
        if (L.unlock.skill) [].concat(L.unlock.skill).forEach(function (id) { if (unlockSkill(id)) out.skills.push(id); });
        if (L.unlock.cls) { s.hero.cls = L.unlock.cls; out.cls = L.unlock.cls; }
        // Arma nueva: se equipa sola si es mejor que la que llevas
        if (L.unlock.weapon && weaponOpen(L.unlock.weapon)) {
          out.weapon = L.unlock.weapon;
          if (D.WEAPONS[L.unlock.weapon].dmg > D.WEAPONS[s.weapon].dmg) s.weapon = L.unlock.weapon;
        }
      }
      if (first && !L.special) {
        D.HUNTER_ORDER.forEach(function (id) {
          if (D.HUNTERS[id].gate === L.id) { out.hunters.push(id); if (!s.hunter) s.hunter = id; }
        });
      }
      if (r.extracted && unlockUnit(r.extracted)) out.units.push(r.extracted);
    } else if (L.endless) {
      // Portal infinito: no se gana ni se pierde; cuenta la oleada a la que se llega
      const w = int(r.wave, 0, 0, 99999), passed = Math.max(0, w - 1);
      out.endless = { wave: w, passed: passed, best: s.endless.best, record: w > s.endless.best };
      if (w > s.endless.best) s.endless.best = w;
      s.endless.runs += 1;
      out.bonus = D.ENDLESS.bonus(passed);
    } else {
      s.stats.losses += 1;
    }
    s.gold += r.gold + out.bonus;
    // Misión diaria: suma esta batalla; si es la primera vez que se abre (Puerta 1), se sortea
    const hadDaily = s.daily.day === todayKey();
    out.daily = dailyProgress(r, L);
    if (!hadDaily && rollDaily()) out.dailyOpened = true;
    out.titles = checkTitles();
    // La XP ya se ha ido sumando durante la batalla (los niveles suben en
    // directo); aquí solo se guarda.
    save(true);
    emit('result', out);
    return out;
  }

  /* ---------- Copias ---------- */
  function exportText() { return JSON.stringify(state, null, 2); }
  function importText(text) {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || !parsed.hero || !parsed.units) {
      throw new Error('El archivo no parece una partida de Ejército de Sombras.');
    }
    state = cleanState(parsed);
    checkTitles();
    save(true);
    emit('import');
  }
  function markBackup(dateKey) { state.lastBackup = dateKey; save(); }

  function reset() {
    state = defaultState();
    save(true);
    emit('reset');
  }

  /** Lo que ocupa la partida en localStorage, para la línea de versión. */
  function storageUse() {
    let mine = 0, others = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        const size = k.length + (localStorage.getItem(k) || '').length;
        if (k === KEY || k === BACKUP_KEY) mine += size; else others += size;
      }
    } catch (e) { /* sin acceso */ }
    return { mine: mine, others: others, max: 5 * 1024 * 1024 };
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', function () { save(true); });
  }

  return {
    KEY: KEY, load: load, save: save, get: get, subscribe: subscribe, commit: commit,
    isLevelOpen: isLevelOpen, addXp: addXp, spendPoint: spendPoint, upgradeUnit: upgradeUnit, upgrade: upgrade,
    unlockUnit: unlockUnit, unlockSkill: unlockSkill, setDeck: setDeck, setLoadout: setLoadout,
    hunterOpen: hunterOpen, weaponOpen: weaponOpen, setHunter: setHunter, setWeapon: setWeapon, nextFloor: nextFloor,
    heroStats: heroStats, canBuy: canBuy, buyPotion: buyPotion, buyGear: buyGear, buyWeapon: buyWeapon, toggleGear: toggleGear,
    usePotion: usePotion, checkTitles: checkTitles, setTitle: setTitle, clearedIn: function (id) { return clearedIn(state, id); },
    freshTitles: function () { const f = freshTitles; freshTitles = []; return f; },
    todayKey: todayKey, dailyOpen: dailyOpen, rollDaily: rollDaily, penaltyId: penaltyId, progressP: progressP,
    dailyCounts: dailyCounts,
    applyResult: applyResult, exportText: exportText, importText: importText, markBackup: markBackup,
    reset: reset, storageUse: storageUse, canSave: function () { return canSave; },
    lastError: function () { return lastError; }
  };
})();
