/* ============================================================
   store.js — La ÚNICA capa que lee y escribe la partida guardada
   (localStorage). No toca el DOM.
   ============================================================ */
window.ES = window.ES || {};
ES.store = (function () {
  'use strict';
  const D = ES.data;

  // Todas las apps de alexlobar.github.io comparten localStorage (5 MB entre
  // todas): la clave lleva el nombre del juego para no pisar a las demás.
  const KEY = 'ejercito-sombras.v1';
  const BACKUP_KEY = 'ejercito-sombras.corrupt-backup';
  const SCHEMA = 1;

  let state = null;
  let canSave = true;
  let timer = null;
  let lastError = null;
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
      stats: { battles: 0, wins: 0, losses: 0, kills: 0, raised: 0, playSec: 0 },
      settings: { sound: true, vibrate: true, numbers: true, fullscreen: true, speed: 1 },
      flags: { tutorial: false },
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

    const se = raw.settings || {};
    s.settings.sound = bool(se.sound, true);
    s.settings.vibrate = bool(se.vibrate, true);
    s.settings.numbers = bool(se.numbers, true);
    s.settings.fullscreen = bool(se.fullscreen, true);
    s.settings.speed = se.speed === 2 ? 2 : 1;

    s.flags.tutorial = bool(raw.flags && raw.flags.tutorial, false);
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

  function isLevelOpen(id) {
    if (id === 1) return true;
    const prev = state.levels[id - 1];
    return !!(prev && prev.clears > 0);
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
    const L = D.LEVELS.find(function (l) { return l.id === r.levelId; });
    const rec = s.levels[r.levelId] || { stars: 0, clears: 0 };
    const first = r.win && rec.clears === 0;
    const out = { first: first, units: [], skills: [], cls: '', bonus: 0, ups: 0 };

    s.stats.battles += 1;
    s.stats.kills += r.kills;
    s.stats.raised += r.raised;
    s.stats.playSec += Math.round(r.time);
    if (r.win) {
      s.stats.wins += 1;
      out.bonus = first ? L.reward : Math.round(L.reward / 2);
      rec.clears += 1;
      rec.stars = Math.max(rec.stars, r.stars);
      s.levels[r.levelId] = rec;
      if (first && L.unlock) {
        if (L.unlock.unit && unlockUnit(L.unlock.unit)) out.units.push(L.unlock.unit);
        if (L.unlock.skill && unlockSkill(L.unlock.skill)) out.skills.push(L.unlock.skill);
        if (L.unlock.cls) { s.hero.cls = L.unlock.cls; out.cls = L.unlock.cls; }
      }
      if (r.extracted && unlockUnit(r.extracted)) out.units.push(r.extracted);
    } else {
      s.stats.losses += 1;
    }
    s.gold += r.gold + out.bonus;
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
    applyResult: applyResult, exportText: exportText, importText: importText, markBackup: markBackup,
    reset: reset, storageUse: storageUse, canSave: function () { return canSave; },
    lastError: function () { return lastError; }
  };
})();
