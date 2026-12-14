/* ============================================================
   battle.js — La simulación de una batalla: oleadas, sombras,
   enemigos, el cazador, habilidades, botín y proyectiles.
   No dibuja ni toca el DOM: avisa con eventos (on/emit) y la
   app decide qué enseñar.
   ============================================================ */
window.ES = window.ES || {};
ES.battle = (function () {
  'use strict';
  const U = ES.utils, D = ES.data;

  // Geometría del carril (unidades del mundo; la pantalla mide 400 de alto).
  const W = 1600, BASE_X = 60, GATE_X = 1540, LANE_Y = 282, DEPTH = 20;
  // Multiplicador global de velocidad de marcha: los números de data.js son
  // legibles y aquí se ajusta el ritmo general.
  const SPEED = 1.35;
  const CORPSE_TIME = 9, DROP_TIME = 14, POP_CAP = 30;
  // Voladores: altura de crucero y la que bajan al atacar (entonces sí les alcanza el cuerpo a cuerpo)
  const FLY_ALT = 46, DIVE_ALT = 18, ENGAGE_TIME = 1;
  const PROJ_SPEED = { arrow: 520, fireball: 300, icebolt: 440, acid: 260, dagger: 760, orb: 380 };
  // Orbe de la Avaricia: con él, las sombras pasan de azul oscuro a moradas y pegan un 10 % más
  const ORB_DMG = 1.1;
  /** Colores de las sombras en esta batalla (azul oscuro o morado, ver D.shade). */
  function SH() { return D.shade(B && B.orb); }

  const BASE = { isBase: true, x: BASE_X + 12, z: 0.5, r: 20, side: 'A', size: 2 };

  let B = null;
  let nextId = 1;
  let listener = null;
  let hooks = {};

  function on(fn) { listener = fn; }
  function emit(type, data) {
    if (!listener) return;
    try { listener(type, data || {}); } catch (e) { console.error(e); }
  }

  /* ============================================================
     Creación
     ============================================================ */

  /**
   * Prepara una batalla. `save` es la partida (solo se lee);
   * `h.addXp(n)` suma XP al cazador guardado y devuelve los niveles subidos,
   * `h.heroStats()` devuelve sus estadísticas actuales.
   */
  function create(levelId, save, h) {
    hooks = h || {};
    const L = D.level(levelId);
    const hs = D.heroStats(save.hero, save.weapon, D.saveMods(save));
    const up = save.upgrades;
    const baseHp = Math.round(500 * (1 + 0.2 * (up.barrera - 1)) * (1 + hs.base));
    const ally = save.hunter && D.HUNTERS[save.hunter] ? save.hunter : '';
    // Pociones que se pueden gastar en esta batalla (las que lleves, hasta perBattle de cada una)
    const pots = {};
    D.POTION_ORDER.forEach(function (k) {
      const have = (save.shop && save.shop.potions[k]) || 0;
      pots[k] = { left: Math.min(have, D.POTIONS[k].perBattle), cd: 0, had: have > 0 };
    });
    B = {
      L: L, theme: D.THEMES[L.theme], themeId: L.theme, t: 0, phase: 'prep', phaseT: 3.5,
      // Orbe de la Avaricia (piso 10): sombras moradas y más fuertes; sin él, azul oscuro
      orb: !!(save.skills && save.skills.orbe),
      over: false, result: null,
      ents: [], projs: [], drops: [], parts: [], texts: [], fx: [], strikes: [],
      weapon: D.WEAPONS[save.weapon] || D.WEAPONS.punos, heroArt: D.heroArt(save.hero, save.weapon),
      pots: pots, auto: !!(save.settings && save.settings.auto), autoT: 0, autoIdx: 0,
      // Cazador aliado: la primera llamada está lista a los pocos segundos de empezar
      allyId: ally, allyCd: ally ? D.HUNTERS[ally].cd * 0.4 : 0, allyEnt: null, guard: null,
      base: { hp: baseHp, maxHp: baseHp, hitT: 0, sentT: 1.5 },
      gate: { pulse: 0, closing: 0 },
      hero: null, hs: hs,
      mana: 20, manaRate: 2.5 * (1 + 0.15 * (up.cristal - 1)) * hs.manaMult,
      gold: 0, goldMult: 1 + 0.1 * (up.botin - 1) + hs.gold, xp: 0, kills: 0, raised: 0,
      // para la misión diaria
      summons: 0, casts: 0, allyCalls: 0, bossKills: 0,
      // Zona de penalización: segundos aguantados y cuándo sale el siguiente grupo
      surv: L.survive ? { t: 0, next: 1, eliteNext: L.spawn.eliteFirst, said: 0 } : null,
      killsBy: {}, huntGoals: huntGoals(save),
      sentLvl: up.centinelas,
      deck: save.deck.filter(function (id) { return save.units[id] > 0; }),
      unitLvl: Object.assign({}, save.units),
      skills: save.loadout.slice(),
      unitCd: {}, skillCd: {},
      // Portal de oleadas infinitas: las oleadas se crean al vuelo (ver endlessWave)
      waves: L.endless ? [] : buildWaves(L), waveIdx: -1, waveT: 0, spawnIdx: 0, waveMult: 0, waveBossMult: 0,
      moveDir: 0, shake: 0, camX: 0, camHold: 0,
      boss: null, numbers: save.settings.numbers !== false, zoom: save.settings.zoom || 'cerca',
      W: W, BASE_X: BASE_X, GATE_X: GATE_X, LANE_Y: LANE_Y, DEPTH: DEPTH
    };
    B.deck.forEach(function (id) { B.unitCd[id] = 0; });
    B.skills.forEach(function (id) { B.skillCd[id] = 0; });
    spawnHero();
    return B;
  }

  /** Sombras que se extraen abatiendo enemigos: cuántos faltan de cada tipo para avisar en batalla. */
  function huntGoals(save) {
    const out = [];
    D.UNIT_ORDER.forEach(function (id) {
      const hu = D.UNITS[id].hunt;
      if (!hu || save.units[id] > 0) return;
      out.push({ unit: id, foe: hu.foe, need: hu.n - ((save.hunt && save.hunt[hu.foe]) || 0) });
    });
    return out;
  }

  /** Oleadas deterministas a partir del presupuesto de la Puerta. */
  function buildWaves(L) {
    const rnd = U.seeded(L.id * 7919 + 17);
    const waves = [];
    let budget = L.budget;
    for (let w = 0; w < L.waves; w++) {
      const list = [];
      let pts = budget, guard = 0;
      while (pts > 0.4 && guard++ < 300) {
        const type = U.weighted(L.pool, rnd);
        list.push(type);
        pts -= D.ENEMIES[type].pts;
      }
      const dur = Math.min(26, 4 + list.length * 1.0);
      const items = list.map(function (type, i) {
        let at = (i + rnd() * 0.7) / list.length * dur;
        if (D.ENEMIES[type].ranged) at = Math.min(dur, at + 1.5);   // los de distancia, un poco detrás
        return { type: type, at: at };
      });
      if (w === L.waves - 1 && L.boss) items.push({ type: L.boss, at: dur * 0.35, boss: true });
      items.sort(function (a, b) { return a.at - b.at; });
      waves.push({ items: items, dur: dur });
      budget *= L.growth;
    }
    return waves;
  }

  /**
   * Portal de oleadas infinitas: la oleada n (desde 1). Cada tanda de 3 oleadas
   * trae los enemigos de un portal (en el orden de D.ENDLESS.order) y la 3.ª, su
   * jefe; cada 10 oleadas, un «gran jefe» (D.ENDLESS.finale). La dificultad crece
   * con n, sea cual sea el portal: presupuesto y fuerza siguen una curva común.
   */
  function endlessWave(n) {
    const E = D.ENDLESS;
    const rnd = U.seeded(800 * 7919 + n * 131);
    const cycle = Math.floor((n - 1) / 10), pos = (n - 1) % 10;
    const mult = E.mult(n);
    let pool, theme, boss = null, bossHome = 1, budget = E.budget(n), finale = false;
    if (pos === 9) {
      const F = E.finale[cycle % E.finale.length];
      pool = F.pool; theme = F.theme; boss = F.boss; bossHome = F.home; finale = true;
      budget *= 0.6;                                    // escolta más corta: el gran jefe es la prueba
    } else {
      const block = cycle * 3 + Math.floor(pos / 3);
      const L = D.level(E.order[block % E.order.length]);
      pool = L.pool; theme = L.theme;
      if (pos % 3 === 2) { boss = L.boss; bossHome = L.mult; }
    }
    const list = [];
    let pts = budget, guard = 0;
    while (pts > 0.4 && guard++ < 300) {
      const type = U.weighted(pool, rnd);
      list.push(type);
      pts -= D.ENEMIES[type].pts;
    }
    const dur = Math.min(26, 4 + list.length * 1.0);
    const items = list.map(function (type, i) {
      let at = (i + rnd() * 0.7) / list.length * dur;
      if (D.ENEMIES[type].ranged) at = Math.min(dur, at + 1.5);
      return { type: type, at: at };
    });
    if (boss) items.push({ type: boss, at: dur * 0.35, boss: true });
    items.sort(function (a, b) { return a.at - b.at; });
    // Los jefes salen con la fuerza de su Puerta, escalada a esta altura del portal
    const bossMult = boss ? Math.max(0.8, mult / bossHome) * (finale ? 1.15 : 1) : 1;
    return { items: items, dur: dur, theme: theme, mult: mult, bossMult: bossMult, boss: boss, finale: finale };
  }

  function makeEnt(def, side, mult) {
    const m = mult || 1;
    const art = def.art || {};
    const e = {
      id: nextId++, def: def, side: side, art: art,
      x: 0, z: Math.random(), hp: def.hp * m, maxHp: def.hp * m, dmg: def.dmg * m,
      atkInt: def.atk, range: def.range, speed: def.speed, armor: def.armor || 0,
      size: def.size || 1, r: 9,
      ranged: !!def.ranged, proj: def.proj, aoe: def.aoe || 0, knock: def.knock || 0, lifesteal: def.lifesteal || 0,
      dir: side === 'A' ? 1 : -1, atkT: 0.3 + Math.random() * 0.4,
      walk: Math.random() * 6, atkAnim: 0, hurt: 0, moving: false,
      dead: false, deadT: 0, corpseT: 0, slowT: 0, vulnT: 0, frenzy: false, riseT: 0,
      boss: !!def.boss, beast: !!def.beast, shadow: side === 'A', raised: false, hero: false,
      unitId: null, unique: false, untargetable: false, invuln: 0,
      abil: (def.abilities || []).map(function (a) { return { a: a, t: (a.every || 0) * 0.7 }; }),
      hitT: 0, hitTarget: null, jitter: Math.random() * 6,
      fly: !!def.fly, lift: def.fly ? FLY_ALT : 0, engT: 0, hunter: def.hunter || 0, type: null,
      ally: '', allyT: 0, poison: 0
    };
    const body = art.body;
    e.r = (body === 'beast' ? 14 : body === 'ant' || body === 'serpent' || body === 'centipede' ? 13 : body === 'wyvern' ? 11 : body === 'statue' ? 15 : 9) * e.size;
    return e;
  }

  function spawnHero() {
    const hs = B.hs;
    const def = { name: D.HERO.name, art: B.heroArt, hp: hs.maxHp, dmg: hs.dmg, atk: hs.atkInt, range: hs.reach, speed: hs.speed, armor: hs.armor || 0, size: 1.08 };
    const h = makeEnt(def, 'A');
    h.hero = true; h.shadow = false;
    h.x = BASE_X + 110; h.z = 0.55; h.lastHurt = -10; h.dashT = 0; h.dashV = 0; h.dashHit = null; h.alt = false;
    h.combo = 0; h.rushN = 0; h.rushT = 0;           // combo de golpes y ráfaga de Mutilación
    B.hero = h;
    B.ents.push(h);
  }

  function spawnEnemy(type, isBoss, x) {
    const def = D.ENEMIES[type];
    if (!def) return null;
    const wv = B.L.endless ? B.waves[B.waveIdx] : null;   // en el portal infinito, la fuerza va por oleada
    const e = makeEnt(def, 'E', def.boss ? (wv ? wv.bossMult : B.L.bossMult || 1) : (wv ? wv.mult : B.L.mult));
    e.type = type;
    e.x = x != null ? Math.min(x, GATE_X - 10) : GATE_X - 20 - Math.random() * 10;
    if (def.anchor) { e.x = GATE_X - def.anchor; e.z = 0.5; }       // jefe que no se mueve
    B.ents.push(e);
    B.gate.pulse = 1;
    if (isBoss) {
      B.boss = e;
      B.shake = 0.5;
      emit('boss', { name: def.name });
    }
    return e;
  }

  /* ============================================================
     Bucle
     ============================================================ */

  function update(dt) {
    if (!B) return;
    B.t += dt;
    if (!B.over) {
      B.mana += B.manaRate * dt;
      updateWaves(dt);
      for (const id in B.unitCd) if (B.unitCd[id] > 0) B.unitCd[id] = Math.max(0, B.unitCd[id] - dt);
      for (const id in B.skillCd) if (B.skillCd[id] > 0) B.skillCd[id] = Math.max(0, B.skillCd[id] - dt);
      if (B.allyCd > 0) B.allyCd = Math.max(0, B.allyCd - dt);
      for (const k in B.pots) if (B.pots[k].cd > 0) B.pots[k].cd = Math.max(0, B.pots[k].cd - dt);
      updateSentinels(dt);
      if (B.auto) autoSummon(dt);
    }
    updateStrikes(dt);
    const ents = B.ents;
    for (let i = 0; i < ents.length; i++) updateEnt(ents[i], dt);
    B.ents = B.ents.filter(function (e) {
      if (!e.dead || e.hero) return true;
      if (e.side === 'E') return e.corpseT > 0 || e.deadT < 1.2;
      return e.deadT < 0.9;
    });
    updateProjs(dt);
    updateDrops(dt);
    updateParts(dt);
    B.base.hitT = Math.max(0, B.base.hitT - dt);
    if (B.base.shieldT > 0) B.base.shieldT -= dt;
    B.shake = Math.max(0, B.shake - dt);
    B.gate.pulse = Math.max(0, B.gate.pulse - dt * 1.5);
    if (B.gate.closing > 0) B.gate.closing = Math.min(1, B.gate.closing + dt * 0.7);
    if (B.camHold > 0) B.camHold -= dt;
  }

  function enemiesAlive() {
    let n = 0;
    for (let i = 0; i < B.ents.length; i++) if (B.ents[i].side === 'E' && !B.ents[i].dead) n++;
    return n;
  }
  function allyCount() {
    let n = 0;
    for (let i = 0; i < B.ents.length; i++) { const e = B.ents[i]; if (e.side === 'A' && !e.dead && !e.hero && !e.ally) n++; }
    return n;
  }

  function updateWaves(dt) {
    if (B.phase === 'prep') {
      B.phaseT -= dt;
      if (B.phaseT <= 0) {
        if (B.surv) { B.phase = 'survive'; emit('survive', { left: B.L.survive, start: true }); }
        else startWave(0);
      }
    } else if (B.phase === 'survive') {
      updateSurvival(dt);
    } else if (B.phase === 'wave') {
      const wv = B.waves[B.waveIdx];
      B.waveT += dt;
      while (B.spawnIdx < wv.items.length && wv.items[B.spawnIdx].at <= B.waveT) {
        const it = wv.items[B.spawnIdx++];
        spawnEnemy(it.type, it.boss);
      }
      if (B.spawnIdx >= wv.items.length) {
        if (!B.L.endless && B.waveIdx >= B.waves.length - 1) B.phase = 'final';
        else { B.phase = 'gap'; B.phaseT = B.L.endless ? 7 : 9; }
      }
    } else if (B.phase === 'gap') {
      // Con muchos enemigos aún en pie la siguiente oleada se retrasa (hasta el
      // doble de espera): así las oleadas no se amontonan sin remedio.
      const alive = enemiesAlive();
      // En el portal infinito, con un jefe vivo la espera va mucho más lenta
      const bossUp = B.L.endless && B.boss && !B.boss.dead;
      B.phaseT -= bossUp ? dt * 0.3 : alive > 8 ? dt * 0.5 : dt;
      // Si el campo está limpio no tiene sentido esperar tanto.
      if (alive === 0 && B.phaseT > 2.5) B.phaseT = 2.5;
      if (B.phaseT <= 0) startWave(B.waveIdx + 1);
    } else if (B.phase === 'final') {
      if (enemiesAlive() === 0) victory();
    }
  }

  /**
   * Zona de penalización: no hay oleadas, salen grupos de ciempiés sin parar
   * (cada vez más seguidos y más numerosos) y, de vez en cuando, uno gigante.
   * Se gana aguantando el tiempo de la zona.
   */
  function updateSurvival(dt) {
    const S = B.surv, L = B.L, C = L.spawn;
    S.t += dt;
    const left = L.survive - S.t;
    if (left <= 0) { clearField(); victory(); return; }
    // avisos: a falta de 1 minuto, 30 y 10 segundos
    const marks = [60, 30, 10];
    for (let i = S.said; i < marks.length; i++) {
      if (left <= marks[i] && L.survive > marks[i]) { S.said = i + 1; emit('survive', { left: marks[i] }); break; }
    }
    if (enemiesAlive() >= C.cap) return;
    S.next -= dt;
    if (S.next <= 0) {
      const n = 1 + Math.floor(S.t / C.group) + (Math.random() < 0.4 ? 1 : 0);
      for (let i = 0; i < n; i++) spawnEnemy(U.weighted(L.pool, Math.random), false, GATE_X - 20 - i * 14);
      S.next = Math.max(C.min, C.every - S.t / C.ramp);
    }
    S.eliteNext -= dt;
    if (S.eliteNext <= 0) {
      spawnEnemy(L.elite, false);
      B.shake = 0.3;
      S.eliteNext = Math.max(C.eliteMin, C.eliteEvery - S.t / 10);
    }
  }
  /** Al acabar el tiempo de la zona, los ciempiés que quedan se hunden en la arena (sin botín). */
  function clearField() {
    B.ents.forEach(function (e) {
      if (e.side === 'E' && !e.dead) { e.dead = true; e.deadT = 0.4; e.corpseT = 0; e.hp = 0; }
    });
  }

  function startWave(i) {
    if (B.L.endless) {
      if (!B.waves[i]) B.waves[i] = endlessWave(i + 1);
      const wv = B.waves[i];
      if (wv.theme !== B.themeId) { B.themeId = wv.theme; B.theme = D.THEMES[wv.theme]; }
    }
    B.waveIdx = i; B.waveT = 0; B.spawnIdx = 0; B.phase = 'wave';
    const w = B.waves[i];
    emit('wave', {
      n: i + 1, total: B.L.endless ? 0 : B.waves.length, last: !B.L.endless && i === B.waves.length - 1,
      endless: !!B.L.endless, theme: B.themeId, boss: w.boss ? D.ENEMIES[w.boss].name : '', finale: !!w.finale
    });
  }

  /* ---------- Entidades ---------- */

  function updateEnt(e, dt) {
    if (e.dead) {
      e.deadT += dt;
      if (e.corpseT > 0) e.corpseT -= dt;
      if (e.lift > 0) e.lift = Math.max(0, e.lift - dt * 160);   // el volador cae
      return;
    }
    if (e.fly) {
      // Baja al atacar y vuelve a subir cuando deja de pelear
      if (e.engT > 0) e.engT -= dt;
      const want = e.engT > 0 ? DIVE_ALT : FLY_ALT;
      e.lift += U.clamp(want - e.lift, -110 * dt, 70 * dt);
    }
    e.hurt = Math.max(0, e.hurt - dt * 4);
    e.atkAnim = Math.max(0, e.atkAnim - dt / 0.35);
    if (e.slowT > 0) e.slowT -= dt;
    if (e.vulnT > 0) e.vulnT -= dt;
    if (e.invuln > 0) e.invuln -= dt;
    if (e.poison > 0) {
      // Veneno del Colmillo de Kasaka: se va soltando poco a poco (atraviesa la armadura)
      const d = Math.min(e.poison, Math.max(2 * dt, e.poison * dt / 1.2));
      e.poison -= d;
      e.hp -= d;
      if (e.hp <= 0) { kill(e, B.hero); return; }
    }
    if (e.riseT > 0) { e.riseT -= dt; return; }
    if (e.still) return;                                       // la sombra recién extraída se queda quieta
    if (e.hitTarget) {
      e.hitT -= dt;
      if (e.hitT <= 0) { const t = e.hitTarget; e.hitTarget = null; resolveMelee(e, t); }
    }
    if (e.abil.length && !B.over) updateAbilities(e, dt);
    if (e.hero) { updateHero(e, dt); return; }
    if (e.ally) { updateAlly(e, dt); return; }

    const tg = findTarget(e);
    const spd = e.speed * SPEED * (e.slowT > 0 ? 0.6 : 1) * (e.frenzy ? 1.35 : 1);
    const reach = e.range + e.jitter;
    // Los voladores se dan la vuelta para perseguir a su objetivo; el resto solo avanza.
    if (e.fly && tg.t) e.dir = (tg.t.isBase ? BASE.x : tg.t.x) >= e.x ? 1 : -1;
    if (tg.t && tg.d <= reach) {
      e.moving = false;
      e.atkT -= dt * (e.frenzy ? 1.6 : 1);
      if (e.atkT <= 0) {
        e.atkT = e.atkInt * (0.9 + Math.random() * 0.2);
        attack(e, tg.t);
      }
    } else {
      if (e.fly && !tg.t) e.dir = e.side === 'A' ? 1 : -1;
      e.moving = true;
      e.walk += dt * spd * 0.12;
      e.x = U.clamp(e.x + e.dir * spd * dt, BASE_X + 26, e.side === 'A' ? GATE_X - 50 - e.jitter * 3 : GATE_X - 10);
      if (e.atkT > 0.2) e.atkT -= dt;
    }
  }

  /** Ataques que llegan al aire: a distancia, voladores, Jinwoo, los cazadores aliados y los jefes. */
  function reachesAir(e) { return !!(e && (e.fly || e.ranged || e.hero || e.boss || e.ally)); }
  /** ¿Puede e golpear a f? A un volador solo se le alcanza desde abajo cuando baja a atacar. */
  function canHit(e, f) { return !f.fly || f.engT > 0 || reachesAir(e); }

  /**
   * El rival más cercano por delante (y la Barrera, para los enemigos).
   * Los voladores miran a los dos lados y los cazadores prefieren a los que atacan a distancia.
   */
  function findTarget(e) {
    let best = null, bestD = Infinity, bestS = Infinity;
    const ents = B.ents;
    const fwd = e.side === 'A' ? 1 : -1;
    for (let i = 0; i < ents.length; i++) {
      const f = ents[i];
      if (f.dead || f.side === e.side || f.untargetable || f.riseT > 0) continue;
      if (!canHit(e, f)) continue;
      const dx = (f.x - e.x) * fwd;
      let d, s;
      if (e.fly) {
        d = Math.abs(dx) - f.r - e.r;
        s = d + (dx < 0 ? 40 : 0);
        if (e.hunter && f.ranged && d < e.hunter) s -= 2000;
      } else {
        if (dx < -(f.r + e.r)) continue;
        d = s = dx - f.r - e.r;
      }
      if (s < bestS) { bestS = s; bestD = d; best = f; }
    }
    if (e.side === 'E') {
      const d = (e.x - BASE_X) - 22 - e.r;
      if (d < bestS) { bestS = d; bestD = d; best = BASE; }
    }
    return { t: best, d: bestD };
  }

  function attack(e, t) {
    e.atkAnim = 1;
    if (e.fly && !e.ranged) e.engT = ENGAGE_TIME;
    if (e.ranged) { shoot(e, t, e.dmg, e.proj, e.aoe); return; }
    e.hitTarget = t;
    e.hitT = 0.12;
  }

  function resolveMelee(e, t) {
    if (e.dead) return;
    if (t.isBase) { if (!B.over) damageBase(e.dmg); return; }
    if (t.dead) return;
    const d = Math.abs(t.x - e.x) - t.r - e.r;
    if (d > e.range + e.jitter + 16) return;            // se ha apartado: falla
    let dmg = e.dmg, crit = false;
    const heavy = e.hero && e.combo % 3 === 0;           // remate del combo: +60 %
    if (heavy) dmg *= 1.6;
    if (e.hero && Math.random() < B.hs.crit) { dmg *= B.hs.critMult; crit = true; }
    if (e.def.vsBeast && t.beast) dmg *= e.def.vsBeast;
    if (e.aoe) aoeDamage(e.side, t.x, e.aoe, dmg, e, e.knock);
    else {
      damage(t, dmg, e, crit);
      if (e.knock && !t.boss && !t.hero) push(t, e.knock * e.dir);
      if (e.hero) heroOnHit(t, dmg);
    }
    if (e.def.venom && !t.dead) t.slowT = Math.max(t.slowT, 1.2);      // mordisco venenoso: ralentiza
    const y = footY(t) - 20 * t.size;
    if (e.hero) {
      const col = crit ? '#ffe066' : heavy ? '#ffffff' : B.weapon.blades ? B.weapon.edge : '#e8f0ff';
      if (!B.weapon.blades) addFx('punch', t.x - e.dir * t.r * 0.5, y, heavy ? 0.24 : 0.16, { color: col, r: heavy ? 18 : 11 });
      else addFx('slash', t.x - e.dir * 6, y, heavy ? 0.24 : 0.18, { dir: e.dir, color: col, r: heavy ? 32 : 22 });
      if (heavy) { B.shake = Math.max(B.shake, 0.08); if (!t.dead && !t.boss) push(t, 10 * e.dir); }
      ES.audio.play(heavy ? 'heavy' : B.weapon.blades ? 'slash' : 'punch');
    } else {
      ES.audio.play(e.size > 1.3 || e.aoe ? 'heavy' : 'hit');
    }
    sparks(t.x - e.dir * t.r * 0.5, y, e.side === 'A' ? SH().spark : '#ff8a65', crit ? 8 : 4);
  }

  /* ---------- Cazador ---------- */

  function updateHero(h, dt) {
    if (h.dashT > 0) {
      const x0 = h.x;
      h.x = U.clamp(h.x + h.dashV * dt, BASE_X + 20, GATE_X - 40);
      const lo = Math.min(x0, h.x) - 14, hi = Math.max(x0, h.x) + 14;
      for (let i = 0; i < B.ents.length; i++) {
        const f = B.ents[i];
        if (f.side !== 'E' || f.dead || h.dashHit[f.id]) continue;
        if (f.x + f.r >= lo && f.x - f.r <= hi) {
          h.dashHit[f.id] = true;
          const crit = Math.random() < B.hs.crit;
          damage(f, h.dmg * 1.6 * (crit ? B.hs.critMult : 1), h, crit);
          addFx('slash', f.x, footY(f) - 20 * f.size, 0.2, { dir: h.dir, color: '#c9b6ff', r: 26 });
        }
      }
      if (Math.random() < 0.8) addFx('ghost', h.x, footY(h), 0.25, { dir: h.dir });
      h.dashT -= dt;
      if (h.dashT <= 0) h.untargetable = false;
      return;
    }

    // Fuera de combate se regenera (como en el original: retírate a curarte).
    if (B.t - h.lastHurt > 3 && h.hp < h.maxHp) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * B.hs.regen * dt);

    // Mutilación: la ráfaga sigue aunque Jinwoo se mueva
    if (h.rushN > 0 && !B.over) {
      h.rushT -= dt;
      if (h.rushT <= 0) { rushHit(h); h.rushN--; h.rushT = 0.085; }
    }
    // Mano del Gobernante: las dagas salen una tras otra
    if (h.throwQ && h.throwQ.length && !B.over) {
      h.throwT -= dt;
      if (h.throwT <= 0) {
        const f = h.throwQ.shift();
        if (!f.dead) throwDagger(h, f);
        h.throwT = 0.08;
      }
    }

    // Movimiento libre, como Ash en el original: Jinwoo atraviesa a los enemigos.
    // Los que tiene delante y a su alcance le pegan; los que ya ha rebasado no se
    // dan la vuelta (findTarget solo mira hacia delante) y siguen hacia la Barrera.
    const mv = B.over ? 0 : B.moveDir;
    h.moving = false;
    if (mv !== 0) {
      h.dir = mv;
      const sp = h.speed * SPEED * (h.slowT > 0 ? 0.6 : 1);
      h.x = U.clamp(h.x + mv * sp * dt, BASE_X + 20, GATE_X - 40);
      h.moving = true;
      h.walk += dt * sp * 0.12;
    }

    // Ataque automático, solo cuerpo a cuerpo (por ahora Jinwoo no hace daño a distancia).
    // Cada tercer golpe es un remate más fuerte.
    let tgt = null, best = Infinity;
    for (let i = 0; i < B.ents.length; i++) {
      const f = B.ents[i];
      if (f.side !== 'E' || f.dead || f.riseT > 0) continue;
      const dx = f.x - h.x;
      if (mv !== 0 && dx * mv < -f.r) continue;
      const d = Math.abs(dx) - f.r - h.r;
      if (d < best) { best = d; tgt = f; }
    }
    if (h.atkT > 0) h.atkT -= dt;
    if (!tgt || B.over) return;
    if (best <= h.range) {
      if (mv === 0) h.dir = tgt.x >= h.x ? 1 : -1;
      if (h.atkT <= 0 && h.rushN <= 0) {
        h.atkT = h.atkInt;
        h.atkAnim = 1;
        h.alt = !h.alt;
        h.combo++;
        h.hitTarget = tgt;
        h.hitT = 0.1;
      }
    } else if (best > 60) h.combo = 0;               // lejos de todo: el combo vuelve a empezar
  }

  /** Un golpe de la ráfaga de Mutilación: a lo que haya justo delante (hasta 3). */
  function rushHit(h) {
    const list = enemiesInFront(h, -14, h.range + 46).filter(function (f) { return f.riseT <= 0; })
      .sort(function (a, b) { return Math.abs(a.x - h.x) - Math.abs(b.x - h.x); }).slice(0, 3);
    h.atkAnim = 1;
    h.alt = !h.alt;
    const fist = !B.weapon.blades;
    list.forEach(function (f) {
      const crit = Math.random() < B.hs.crit;
      const a = h.dmg * 0.7 * (crit ? B.hs.critMult : 1);
      damage(f, a, h, crit);
      heroOnHit(f, a);
      const y = footY(f) - 20 * f.size + U.rand(-8, 8);
      if (fist) addFx('punch', f.x - h.dir * f.r * 0.4, y, 0.16, { color: crit ? '#ffe066' : '#e8f0ff', r: 12 });
      else addFx('slash', f.x + U.rand(-6, 6), y, 0.16, { dir: h.alt ? h.dir : -h.dir, color: crit ? '#ffe066' : B.weapon.edge, r: 16 + Math.random() * 10 });
    });
    if (list.length) ES.audio.play(fist ? 'punch' : 'slash');
  }

  /**
   * Mano del Gobernante: la daga sale disparada con telequinesis, se clava y
   * vuelve sola a la mano de Jinwoo (la vuelta no hace daño).
   */
  function throwDagger(h, f) {
    const crit = Math.random() < B.hs.crit;
    shoot(h, f, h.dmg * 1.4 * (crit ? B.hs.critMult : 1), 'dagger', 0, crit);
    const p = B.projs[B.projs.length - 1];
    p.back = true; p.color = B.weapon.edge;
    h.atkAnim = 1;
    h.alt = !h.alt;
  }
  function returnDagger(p) {
    const h = B.hero;
    if (!h || h.dead) return;
    const T = Math.max(0.15, Math.abs(h.x - p.tx) / PROJ_SPEED.dagger);
    B.projs.push({
      kind: 'dagger', side: 'A', src: h, target: h, x: p.tx, y: p.ty, x0: p.tx, y0: p.ty, tx: h.x, ty: -30,
      z: p.tz, tz: h.z, T: T, t: 0, dmg: 0, aoe: 0, crit: false, arc: 0, color: p.color
    });
  }

  /** Efectos del arma de Jinwoo al golpear: veneno (Kasaka) y rayo que salta (Baran). */
  function heroOnHit(t, dmg) {
    const w = B.weapon;
    if (!w) return;
    if (w.poison && !t.dead) t.poison = (t.poison || 0) + dmg * w.poison;
    if (w.chain && Math.random() < w.chain) {
      let px = t.x, py = footY(t) - 20 * t.size;
      const near = B.ents.filter(function (f) {
        return f.side === 'E' && !f.dead && f !== t && f.riseT <= 0 && Math.abs(f.x - t.x) < 150;
      }).sort(function (a, b) { return Math.abs(a.x - t.x) - Math.abs(b.x - t.x); }).slice(0, 2);
      near.forEach(function (f) {
        const fy = footY(f) - 20 * f.size;
        addFx('bolt', f.x, fy, 0.25, { x0: px, y0: py, color: '#9fd8ff' });
        damage(f, dmg * 0.6, B.hero);
        px = f.x; py = fy;
      });
      if (near.length) ES.audio.play('ice');
    }
  }

  function gainXp(n) {
    B.xp += n;
    if (!hooks.addXp) return;
    const ups = hooks.addXp(n);
    if (ups > 0 && hooks.heroStats) {
      const hs = hooks.heroStats();
      B.hs = hs;
      const h = B.hero;
      if (!h.dead) {
        h.maxHp = hs.maxHp; h.hp = hs.maxHp;              // subir de nivel cura del todo
        h.dmg = hs.dmg; h.atkInt = hs.atkInt; h.speed = hs.speed;
        addFx('ring', h.x, footY(h) - 20, 0.8, { color: '#5ad1ff', r: 60 });
      }
      emit('levelup', { ups: ups });
    }
  }

  /* ---------- Daño ---------- */

  function damage(t, amount, src, crit) {
    if (t.dead || t.untargetable || t.invuln > 0) return 0;
    const byHero = !!(src && src.hero);
    // El Matacaballeros atraviesa parte de la armadura; los títulos dan extra contra bestias o jefes
    let a = amount * (1 - (t.armor || 0) * (byHero ? 1 - B.hs.pierce : 1));
    if (byHero) {
      if (t.beast && B.hs.vsBeast) a *= 1 + B.hs.vsBeast;
      if (t.boss && B.hs.vsBoss) a *= 1 + B.hs.vsBoss;
    }
    if (t.vulnT > 0) a *= 1.3;
    a = Math.max(1, a);
    t.hp -= a;
    t.hurt = 1;
    if (t.hero) { t.lastHurt = B.t; emit('heroHit', { a: a }); }
    if (src && src.lifesteal && !src.dead) src.hp = Math.min(src.maxHp, src.hp + a * src.lifesteal);
    if (B.numbers && src && (src.hero || t.hero || t.boss || crit)) {
      text(t.x + U.rand(-6, 6), footY(t) - 42 * t.size, Math.round(a),
        t.hero ? '#ff6b6b' : crit ? '#ffe066' : '#ffffff', crit ? 15 : 11);
    }
    if (t.hp <= 0) kill(t, src);
    return a;
  }

  function aoeDamage(side, x, radius, dmg, src, knock) {
    for (let i = 0; i < B.ents.length; i++) {
      const f = B.ents[i];
      if (f.side === side || f.dead) continue;
      if (src && !canHit(src, f)) continue;
      if (Math.abs(f.x - x) <= radius + f.r) {
        let d = dmg;
        if (src && src.def && src.def.vsBeast && f.beast) d *= src.def.vsBeast;
        damage(f, d, src);
        if (knock && !f.boss && !f.hero) push(f, knock * (src ? src.dir : 1));
      }
    }
    if (side === 'E' && Math.abs(BASE.x - x) <= radius + 20 && !B.over) damageBase(dmg);
  }

  function push(f, dx) {
    f.x = U.clamp(f.x + dx, BASE_X + 26, GATE_X - 12);
  }

  function damageBase(a) {
    const b = B.base;
    if (B.guard) { a *= 0.3; b.shieldT = 0.3; }        // Yoo Jinho protege la Barrera
    b.hp -= a;
    b.hitT = 0.3;
    B.shake = Math.max(B.shake, 0.12);
    emit('baseHit', { a: a });
    if (b.hp <= 0) { b.hp = 0; defeat('base'); }
  }

  function kill(t, src) {
    t.dead = true; t.deadT = 0; t.hp = 0; t.hitTarget = null;
    if (t.hero) { addFx('ring', t.x, footY(t) - 20, 1, { color: '#ff4d5e', r: 50 }); defeat('hero'); return; }
    if (t.side === 'E') {
      B.kills++;
      if (t.type) {
        const n = B.killsBy[t.type] = (B.killsBy[t.type] || 0) + 1;
        B.huntGoals.forEach(function (g) { if (g.foe === t.type && n === g.need) emit('hunt', { unit: g.unit }); });
      }
      const def = t.def;
      dropItem('gold', t.x, Math.max(1, Math.round((def.gold || 1) * B.goldMult * (B.guard ? 2 : 1))));
      if (def.boss || Math.random() < 0.45) dropItem('mana', t.x + U.rand(-10, 10), def.mana || Math.round(3 + def.pts * 1.5));
      // El cuerpo del jefe se queda para extraer su sombra (en el portal infinito no se extrae)
      t.corpseT = t.boss && !B.L.endless ? 999 : CORPSE_TIME;
      gainXp(def.xp || 1);
      if (t.boss) {
        B.bossKills++;
        B.shake = 0.7;
        addFx('ring', t.x, footY(t) - 30, 1.2, { color: '#ff4d5e', r: 120 });
        emit('bossDown', { name: def.name });
      }
      ES.audio.play('death');
    } else {
      smoke(t.x, footY(t) - 16, 10);
      if (t.unique && t.unitId) B.unitCd[t.unitId] = D.UNITS[t.unitId].cd;
    }
  }

  /* ---------- Botín ---------- */

  function dropItem(kind, x, value) {
    B.drops.push({
      kind: kind, value: value, x: U.clamp(x, BASE_X + 40, GATE_X - 30), z: Math.random(),
      y: -26, vy: -140, vx: U.rand(-40, 40), life: DROP_TIME, t: 0
    });
  }

  function updateDrops(dt) {
    const h = B.hero;
    for (let i = B.drops.length - 1; i >= 0; i--) {
      const d = B.drops[i];
      d.t += dt;
      if (d.y < 0 || d.vy < 0) {
        d.vy += 520 * dt;
        d.y = Math.min(0, d.y + d.vy * dt);
        d.x += d.vx * dt;
        if (d.y >= 0) { d.vy = 0; d.vx = 0; }
      }
      d.life -= dt;
      if (d.life <= 0) { B.drops.splice(i, 1); continue; }
      if (h && !h.dead && d.t > 0.35 && Math.abs(h.x - d.x) < B.hs.pickup) {
        collect(d);
        B.drops.splice(i, 1);
      }
    }
  }

  function collect(d, silent) {
    const y = LANE_Y + d.z * DEPTH - 10;
    if (d.kind === 'gold') {
      B.gold += d.value;
      if (!silent) { text(d.x, y - 20, '+' + d.value, '#ffd54f', 12); ES.audio.play('coin'); }
    } else {
      B.mana += d.value;
      if (!silent) { text(d.x, y - 20, '+' + d.value, '#7fd8ff', 12); ES.audio.play('crystal'); }
    }
    if (!silent) for (let i = 0; i < 5; i++) part(d.x, y, U.rand(-40, 40), U.rand(-160, -60), 0.5, d.kind === 'gold' ? '#ffd54f' : '#7fd8ff', 2.5, 'spark');
  }

  /* ---------- Proyectiles ---------- */

  function shoot(src, t, dmg, kind, aoe, crit) {
    const fromY = src.hero ? -30 : -26 * src.size - (src.lift || 0);
    const sx = src.x + src.dir * 8;
    const tx = t.isBase ? BASE.x : t.x;
    const dist = Math.abs(tx - sx);
    const T = Math.max(0.12, dist / (PROJ_SPEED[kind] || 400));
    B.projs.push({
      kind: kind, side: src.side, src: src, target: t, x: sx, y: fromY, x0: sx, y0: fromY, tx: tx,
      ty: t.isBase ? -50 : -20 * (t.size || 1) - (t.lift || 0), z: src.z, tz: t.z != null ? t.z : 0.5, T: T, t: 0,
      dmg: dmg, aoe: aoe || 0, crit: !!crit,
      arc: kind === 'arrow' ? dist * 0.16 : kind === 'acid' ? dist * 0.3 : kind === 'fireball' ? dist * 0.06 : 0
    });
    // Las dagas y el orbe de Jinwoo suenan una vez al lanzar la habilidad
    if (kind !== 'dagger' && kind !== 'orb') ES.audio.play(kind === 'fireball' ? 'fire' : kind === 'icebolt' ? 'ice' : kind === 'acid' ? 'fire' : 'arrow');
  }

  function updateProjs(dt) {
    for (let i = B.projs.length - 1; i >= 0; i--) {
      const p = B.projs[i];
      p.t += dt;
      if (p.target && !p.target.isBase && !p.target.dead) p.tx = p.target.x;
      const k = Math.min(1, p.t / p.T);
      p.x = U.lerp(p.x0, p.tx, k);
      p.y = U.lerp(p.y0, p.ty, k) - p.arc * 4 * k * (1 - k);
      p.zz = U.lerp(p.z, p.tz, k);
      if (p.kind === 'fireball' || p.kind === 'acid' || p.kind === 'meteor' || p.kind === 'orb') {
        if (Math.random() < 0.6) part(p.x, LANE_Y + p.zz * DEPTH + p.y, U.rand(-20, 20), U.rand(-30, 0), 0.35,
          p.color || (p.kind === 'acid' ? '#c6ff00' : (p.side === 'A' ? SH().light : '#ff7043')), p.kind === 'meteor' || p.kind === 'orb' ? 5 : 3, 'smoke');
      }
      if (k >= 1) { impact(p); B.projs.splice(i, 1); }
    }
  }

  function impact(p) {
    const y = LANE_Y + p.zz * DEPTH + p.y;
    if (p.back) returnDagger(p);
    if (p.aoe) {
      aoeDamage(p.side, p.tx, p.aoe, p.dmg, p.src);
      addFx('boom', p.tx, y, p.kind === 'orb' ? 0.6 : 0.4, { r: p.aoe, color: p.color || (p.kind === 'acid' ? '#aeea00' : p.side === 'A' ? SH().main : '#ff6d00') });
      if (p.kind === 'meteor' || p.kind === 'orb') { B.shake = Math.max(B.shake, 0.15); sparks(p.tx, y, p.kind === 'orb' ? '#ff8aa8' : '#ffab40', 8); }
      if (p.kind === 'orb') addFx('ring', p.tx, y, 0.5, { color: '#ff2d55', r: p.aoe * 1.4 });
      ES.audio.play(p.kind === 'orb' ? 'heavy' : 'fire');
      return;
    }
    if (p.dmg <= 0) return;                               // dagas de adorno
    let t = p.target;
    if (t && t.isBase) { if (!B.over) damageBase(p.dmg); return; }
    if (!t || t.dead || Math.abs(t.x - p.tx) > 30) {
      t = null;
      let best = 24;
      for (let i = 0; i < B.ents.length; i++) {
        const f = B.ents[i];
        if (f.side === p.side || f.dead) continue;
        const d = Math.abs(f.x - p.tx);
        if (d < best) { best = d; t = f; }
      }
    }
    if (!t) return;
    damage(t, p.dmg, p.src, p.crit);
    if (p.src && p.src.hero) heroOnHit(t, p.dmg);
    if (p.kind === 'icebolt') t.slowT = Math.max(t.slowT, 1.5);
    sparks(t.x, y, p.kind === 'icebolt' ? '#80d8ff' : p.kind === 'dagger' ? '#e8f4ff' : p.side === 'A' ? SH().spark : '#ffcc80', 3);
  }

  function updateSentinels(dt) {
    if (B.sentLvl <= 0) return;
    const b = B.base;
    b.sentT -= dt;
    if (b.sentT > 0) return;
    let tgt = null, best = 320;
    for (let i = 0; i < B.ents.length; i++) {
      const f = B.ents[i];
      if (f.side !== 'E' || f.dead || f.riseT > 0) continue;
      const d = f.x - BASE_X;
      if (d < best) { best = d; tgt = f; }
    }
    if (!tgt) { b.sentT = 0.3; return; }
    b.sentT = Math.max(0.7, 1.6 - B.sentLvl * 0.06);
    const src = { x: BASE_X + 6, z: 0.2, dir: 1, side: 'A', size: 4.5, hero: false, def: {}, dead: false };
    shoot(src, tgt, (6 + B.sentLvl * 4) * (B.orb ? ORB_DMG : 1), 'arrow', 0);
  }

  /* ---------- Habilidades de jefe ---------- */

  function updateAbilities(e, dt) {
    for (let i = 0; i < e.abil.length; i++) {
      const ab = e.abil[i], a = ab.a;
      if (a.type === 'frenzy') {
        if (!e.frenzy && e.hp < e.maxHp * a.below) {
          e.frenzy = true;
          addFx('ring', e.x, footY(e) - 30, 0.8, { color: '#ff1744', r: 70 });
          emit('bossSkill', { label: a.label });
        }
        continue;
      }
      ab.t -= dt * (e.frenzy ? 1.4 : 1);
      if (ab.t > 0) continue;
      if (a.type === 'strike') {
        // Marca círculos en el suelo; el golpe cae al acabar el aviso (ver updateStrikes)
        const range = a.range || 900;
        const pool = B.ents.filter(function (f) {
          return f.side !== e.side && !f.dead && !f.untargetable && f.riseT <= 0 && Math.abs(f.x - e.x) <= range;
        });
        if (!pool.length) { ab.t = 0.5; continue; }
        ab.t = a.every;
        const picks = [];
        const h = B.hero;
        if (a.hero && h && !h.dead && pool.indexOf(h) >= 0) picks.push(h);
        // Objetivos distintos y sin círculos montados unos sobre otros
        for (let k = 0; k < 30 && picks.length < Math.min(a.count, pool.length); k++) {
          const f = pool[Math.floor(Math.random() * pool.length)];
          if (picks.every(function (p) { return Math.abs(p.x - f.x) > a.radius * 1.4; })) picks.push(f);
        }
        e.atkAnim = 1;
        picks.forEach(function (f, k) {
          const warn = a.warn + k * 0.18;
          B.strikes.push({
            x: f.x, y: groundY(f), r: a.radius, t: warn, max: warn, dmg: e.dmg * a.mult, src: e,
            color: a.color, kind: a.kind, bx: e.x + e.dir * 8 * e.size, by: footY(e) - 40 * e.size
          });
        });
        emit('bossSkill', { label: a.label });
      } else if (a.type === 'slam') {
        const cx = e.x + e.dir * a.radius * 0.5;
        const victims = B.ents.filter(function (f) {
          return f.side !== e.side && !f.dead && !f.untargetable && Math.abs(f.x - cx) <= a.radius * 0.6 + f.r;
        });
        if (!victims.length) { ab.t = 0.5; continue; }
        ab.t = a.every;
        e.atkAnim = 1;
        victims.forEach(function (v) { damage(v, e.dmg * a.mult, e); if (!v.dead) push(v, e.dir * 36); });
        addFx('shock', cx, groundY(e), 0.5, { r: a.radius, color: a.color || '#ff8a65' });
        B.shake = Math.max(B.shake, 0.35);
        ES.audio.play('heavy');
        emit('bossSkill', { label: a.label });
      } else if (a.type === 'summon') {
        ab.t = a.every;
        for (let k = 0; k < a.count; k++) {
          const m = spawnEnemy(a.unit, false, e.x + 24 + k * 14);
          if (m) smoke(m.x, footY(m) - 14, 6, '#5d4037');
        }
        emit('bossSkill', { label: a.label });
      }
    }
  }

  /** Golpes avisados de los jefes: al acabar la cuenta, daño a todo lo tuyo que siga dentro del círculo. */
  function updateStrikes(dt) {
    for (let i = B.strikes.length - 1; i >= 0; i--) {
      const s = B.strikes[i];
      s.t -= dt;
      if (s.t > 0) continue;
      B.strikes.splice(i, 1);
      if (B.over) continue;
      for (let k = 0; k < B.ents.length; k++) {
        const f = B.ents[k];
        if (f.side !== 'A' || f.dead || f.untargetable || f.riseT > 0) continue;
        if (Math.abs(f.x - s.x) <= s.r + f.r * 0.4) damage(f, s.dmg, s.src);
      }
      addFx('boom', s.x, s.y, 0.45, { r: s.r * 1.3, color: s.color });
      if (s.kind === 'bolt') addFx('bolt', s.x, s.y, 0.3, { x0: s.x + U.rand(-30, 30), y0: s.y - 280, color: s.color, w: 4 });
      else if (s.kind === 'beam') addFx('beam', s.x, s.y, 0.35, { x0: s.bx, y0: s.by, color: s.color });
      sparks(s.x, s.y - 6, s.color, 8);
      B.shake = Math.max(B.shake, 0.2);
      ES.audio.play(s.kind === 'bolt' ? 'push' : 'fire');
    }
  }

  /* ============================================================
     Cazadores aliados
     No se les puede atacar; se van solos al acabar su tiempo.
     ============================================================ */

  /** Devuelve 'ok' o el motivo: 'cd', 'active', 'no', 'over'. */
  function callAlly() {
    if (!B || B.over) return 'over';
    const id = B.allyId, h = B.hero;
    if (!id || !h || h.dead) return 'no';
    if (B.allyEnt) return 'active';
    if (B.allyCd > 0) return 'cd';
    const H = D.HUNTERS[id];
    const def = { name: H.name, art: H.art, hp: 1, dmg: B.hs.dmg, atk: 1, range: 10, speed: 130, size: id === 'yoonho' ? 1.25 : 1.08 };   // misma escala que Jinwoo
    const e = makeEnt(def, 'A');
    e.ally = id; e.shadow = false; e.untargetable = true; e.allyT = H.dur; e.atkT = 0.3;
    e.z = U.clamp(h.z + 0.25, 0, 1);
    e.x = id === 'jinho' ? BASE_X + 70 : U.clamp(h.x + (id === 'joohee' || id === 'jongin' ? -40 : 10), BASE_X + 40, GATE_X - 60);
    if (id === 'yoonho') { e.chargeT = 1.1; e.dashHit = {}; }
    if (id === 'jongin') e.ranged = true;
    if (id === 'jinho') B.guard = e;
    B.ents.push(e);
    B.allyEnt = e;
    B.allyCalls++;
    B.allyCd = H.cd * B.hs.cdMult;
    addFx('pillar', e.x, groundY(e), 0.7, { color: '#ffd54f', r: 16 * e.size });
    addFx('ring', e.x, groundY(e) - 10, 0.8, { color: '#ffe082', r: 70 });
    ES.audio.play('ally_' + id);                     // cada cazador tiene su propia llamada
    emit('ally', { id: id });
    return 'ok';
  }

  function dismissAlly(e) {
    e.dead = true; e.deadT = 0.9;
    smoke(e.x, groundY(e) - 16, 10, '#ffe082');
    addFx('pillar', e.x, groundY(e), 0.5, { color: '#ffd54f', r: 14 * e.size });
    if (B.allyEnt === e) B.allyEnt = null;
    if (B.guard === e) B.guard = null;
  }

  /** Camina hasta x (y se queda mirando hacia la Puerta). */
  function allyWalk(e, x, dt) {
    const dx = x - e.x;
    if (Math.abs(dx) < 6) { e.moving = false; e.dir = 1; return; }
    e.dir = dx > 0 ? 1 : -1;
    const sp = e.speed * SPEED;
    e.x = U.clamp(e.x + e.dir * Math.min(Math.abs(dx), sp * dt), BASE_X + 30, GATE_X - 50);
    e.moving = true;
    e.walk += dt * sp * 0.12;
  }

  /** El enemigo vivo más cercano a x (dentro de `max`). */
  function nearestFoe(x, max) {
    let best = null, bd = max;
    for (let i = 0; i < B.ents.length; i++) {
      const f = B.ents[i];
      if (f.side !== 'E' || f.dead || f.riseT > 0) continue;
      const d = Math.abs(f.x - x) - f.r;
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  function updateAlly(e, dt) {
    e.allyT -= dt;
    if (e.allyT <= 0 || B.over) { dismissAlly(e); return; }
    const id = e.ally, h = B.hero, dmg = B.hs.dmg;
    const anchor = h && !h.dead ? h.x : BASE_X + 120;
    if (e.atkT > 0) e.atkT -= dt;

    if (id === 'joohee') {
      // Sanadora: detrás de Jinwoo, cura en área cada poco
      allyWalk(e, anchor - 60, dt);
      if (e.atkT <= 0) {
        e.atkT = 1.25; e.atkAnim = 1;
        for (let i = 0; i < B.ents.length; i++) {
          const f = B.ents[i];
          if (f.side !== 'A' || f.dead || f.ally || f.hp >= f.maxHp || Math.abs(f.x - e.x) > 230) continue;
          const a = f.maxHp * 0.1;
          f.hp = Math.min(f.maxHp, f.hp + a);
          if (f.hero && B.numbers) text(f.x, footY(f) - 50, '+' + Math.round(a), '#7dffb0', 12);
          part(f.x, footY(f) - 20 * f.size, 0, -60, 0.6, '#7dffb0', 3, 'spark');
        }
        B.base.hp = Math.min(B.base.maxHp, B.base.hp + B.base.maxHp * 0.015);
        addFx('ring', e.x, groundY(e) - 6, 0.7, { color: '#7dffb0', r: 230 });
        ES.audio.play('heal');
      }
    } else if (id === 'jinho') {
      // Escudo delante de la Barrera; golpea lo que se acerque
      allyWalk(e, BASE_X + 70, dt);
      const t = nearestFoe(e.x, 34);
      if (t && e.atkT <= 0) {
        e.atkT = 0.8; e.atkAnim = 1; e.dir = t.x >= e.x ? 1 : -1;
        damage(t, dmg, e);
        if (!t.dead && !t.boss) push(t, 30 * e.dir);
        sparks(t.x, footY(t) - 20 * t.size, '#ffe082', 4);
        ES.audio.play('clang');
      }
    } else if (id === 'jongin') {
      // Lluvia de fuego sobre el grupo más grande que tenga a tiro
      allyWalk(e, anchor - 45, dt);
      if (e.atkT <= 0) {
        let best = null, bestN = -1;
        for (let i = 0; i < B.ents.length; i++) {
          const f = B.ents[i];
          if (f.side !== 'E' || f.dead || f.riseT > 0 || f.x < e.x - 120 || f.x > e.x + 560) continue;
          let n = 0;
          for (let k = 0; k < B.ents.length; k++) {
            const g = B.ents[k];
            if (g.side === 'E' && !g.dead && Math.abs(g.x - f.x) < 60) n++;
          }
          if (n > bestN || (n === bestN && f.x < best.x)) { bestN = n; best = f; }
        }
        if (best) {
          e.atkT = 0.85; e.atkAnim = 1; e.dir = 1;
          B.projs.push({
            kind: 'meteor', side: 'A', src: e, target: null, x: best.x - 70, y: -300, x0: best.x - 70, y0: -300,
            tx: best.x, ty: 0, z: best.z, tz: best.z, zz: best.z, T: 0.6, t: 0, dmg: dmg * 2, aoe: 55, crit: false, arc: 0, color: '#ff6d00'
          });
          ES.audio.play('fire');
        } else e.atkT = 0.3;
      }
    } else if (id === 'yoonho') {
      // Tigre blanco: carga hacia la Puerta y luego pelea con las garras
      if (e.chargeT > 0) {
        e.chargeT -= dt;
        e.dir = 1; e.moving = true; e.walk += dt * 40;
        const x0 = e.x;
        e.x = Math.min(GATE_X - 60, e.x + 320 * dt);
        if (e.x >= GATE_X - 60) e.chargeT = 0;
        for (let i = 0; i < B.ents.length; i++) {
          const f = B.ents[i];
          if (f.side !== 'E' || f.dead || e.dashHit[f.id]) continue;
          if (f.x + f.r >= x0 - 10 && f.x - f.r <= e.x + e.r) {
            e.dashHit[f.id] = true;
            damage(f, dmg * 2.5, e);
            if (!f.dead && !f.boss) { push(f, 90); f.hitTarget = null; f.atkT = Math.max(f.atkT, 0.6); }
            addFx('slash', f.x, footY(f) - 20 * f.size, 0.2, { dir: 1, color: '#ffffff', r: 26 });
          }
        }
        if (Math.random() < 0.6) smoke(e.x - 20, groundY(e) - 4, 1, '#dfe6ee');
      } else {
        const t = nearestFoe(e.x, 600);
        if (!t) { allyWalk(e, anchor + 40, dt); return; }
        e.dir = t.x >= e.x ? 1 : -1;
        if (Math.abs(t.x - e.x) - t.r - e.r > 14) {
          e.moving = true; e.walk += dt * 20;
          e.x = U.clamp(e.x + e.dir * 220 * dt, BASE_X + 30, GATE_X - 50);
        } else {
          e.moving = false;
          if (e.atkT <= 0) {
            e.atkT = 0.45; e.atkAnim = 1;
            aoeDamage('A', t.x, 26, dmg * 1.1, e);
            addFx('slash', t.x, footY(t) - 20 * t.size, 0.18, { dir: e.dir, color: '#ffffff', r: 24 });
            ES.audio.play('claw');
          }
        }
      }
    } else if (id === 'haein') {
      // Espadachina: corre al frente y barre la línea
      const t = nearestFoe(e.x, 700);
      if (!t) { allyWalk(e, anchor + 30, dt); return; }
      e.dir = t.x >= e.x ? 1 : -1;
      if (Math.abs(t.x - e.x) - t.r - e.r > 22) {
        e.moving = true; e.walk += dt * 28;
        e.x = U.clamp(e.x + e.dir * 230 * dt, BASE_X + 30, GATE_X - 50);
      } else {
        e.moving = false;
        if (e.atkT <= 0) {
          e.atkT = 0.5; e.atkAnim = 1; e.alt = !e.alt;
          const cx = e.x + e.dir * 40;
          aoeDamage('A', cx, 50, dmg * 1.5, e);
          addFx('slash', cx, footY(e) - 22, 0.22, { dir: e.dir, color: '#ffe082', r: 46 });
          ES.audio.play('blade');
        }
      }
    }
  }

  /* ============================================================
     Acciones del jugador
     ============================================================ */

  function setMove(dir) { if (B) B.moveDir = dir; }

  /** Devuelve 'ok' o el motivo: 'cd', 'mana', 'alive', 'cap', 'over'. */
  function summon(id) {
    if (!B || B.over) return 'over';
    const def = D.UNITS[id];
    if (!def || B.deck.indexOf(id) < 0) return 'no';
    if (B.unitCd[id] > 0) return 'cd';
    if (B.mana < def.cost) return 'mana';
    if (def.unique && B.ents.some(function (e) { return !e.dead && e.unitId === id; })) return 'alive';
    if (allyCount() >= POP_CAP) return 'cap';
    B.mana -= def.cost;
    B.summons++;
    B.unitCd[id] = def.unique ? 1 : def.cd;
    const e = makeEnt(def, 'A', D.unitMult(B.unitLvl[id] || 1));
    e.unitId = id; e.unique = !!def.unique;
    if (B.orb) e.dmg *= ORB_DMG;
    e.x = BASE_X + 34 + Math.random() * 10;
    e.riseT = 0.5;
    B.ents.push(e);
    addFx('pillar', e.x, groundY(e), 0.6, { color: def.unique ? SH().pillarU : SH().pillar, r: 14 * e.size });
    smoke(e.x, groundY(e) - 6, def.unique ? 14 : 6);
    ES.audio.play(def.unique ? 'unique' : 'summon');
    return 'ok';
  }

  /**
   * Invocación automática (botón AUTO): cada poco invoca la siguiente sombra del
   * equipo que esté lista y que se pueda pagar, por turnos, para que no salga
   * siempre la más barata. Las únicas salen en cuanto se puede.
   */
  function autoSummon(dt) {
    B.autoT -= dt;
    if (B.autoT > 0 || B.phase === 'prep') return;
    B.autoT = 0.35;
    const n = B.deck.length;
    if (!n || allyCount() >= POP_CAP) return;
    for (let i = 0; i < n; i++) {
      const k = (B.autoIdx + i) % n, id = B.deck[k], def = D.UNITS[id];
      if (def.unique && B.ents.some(function (e) { return !e.dead && e.unitId === id; })) continue;
      if (B.unitCd[id] > 0) continue;
      if (B.mana < def.cost) return;               // espera a tener maná para la que toca
      if (summon(id) === 'ok') { B.autoIdx = (k + 1) % n; emit('autoSummon', { id: id }); }
      return;
    }
  }
  function setAuto(on) { if (B) { B.auto = !!on; B.autoT = 0.2; } }

  /** Bebe una poción. Devuelve 'ok' o el motivo: 'none', 'cd', 'full', 'over'. */
  function usePotion(id) {
    if (!B || B.over) return 'over';
    const p = B.pots[id], P = D.POTIONS[id], h = B.hero;
    if (!p || !P || !h || h.dead) return 'none';
    if (p.left <= 0) return 'none';
    if (p.cd > 0) return 'cd';
    if (id === 'vida' && h.hp >= h.maxHp) return 'full';
    if (hooks.usePotion && !hooks.usePotion(id)) { p.left = 0; return 'none'; }
    p.left--;
    p.cd = P.cd;
    if (id === 'vida') {
      const a = Math.round(h.maxHp * 0.4);
      h.hp = Math.min(h.maxHp, h.hp + a);
      text(h.x, footY(h) - 52, '+' + a, '#7dffb0', 13);
    } else {
      B.mana += 40;
      text(h.x, footY(h) - 52, '+40', '#7fd8ff', 13);
    }
    addFx('ring', h.x, footY(h) - 14, 0.6, { color: P.color, r: 40 });
    for (let i = 0; i < 8; i++) part(h.x + U.rand(-10, 10), footY(h) - U.rand(10, 40), U.rand(-20, 20), U.rand(-90, -40), 0.7, P.color, 2.5, 'spark');
    ES.audio.play('potion');
    return 'ok';
  }

  /** Lanza una habilidad. Devuelve 'ok', 'cd', 'none'/'far' (sin objetivos) u 'over'. */
  function cast(id) {
    if (!B || B.over) return 'over';
    const h = B.hero;
    if (!h || h.dead || B.skills.indexOf(id) < 0) return 'no';
    if ((B.skillCd[id] || 0) > 0) return 'cd';
    const r = SKILL_FN[id] ? SKILL_FN[id](h) : 'no';
    if (r !== 'ok') return r;
    B.casts++;
    B.skillCd[id] = D.SKILLS[id].cd * B.hs.cdMult;
    return 'ok';
  }

  function enemiesInFront(h, from, to) {
    return B.ents.filter(function (f) {
      if (f.side !== 'E' || f.dead) return false;
      const dx = (f.x - h.x) * h.dir;
      return dx >= from && dx <= to;
    });
  }

  const SKILL_FN = {
    // Mutilación (id «dagas»): 5 golpes muy rápidos a lo que haya justo delante
    dagas: function (h) {
      const near = enemiesInFront(h, -14, h.range + 46).filter(function (f) { return f.riseT <= 0; });
      if (!near.length) return 'far';
      h.rushN = 5;
      h.rushT = 0;
      addFx('ring', h.x + h.dir * 30, footY(h) - 18, 0.35, { color: B.weapon.blades ? B.weapon.edge : '#e8f0ff', r: 46 });
      ES.audio.play('daggers');
      return 'ok';
    },
    embestida: function (h) {
      h.dashT = 0.22;
      h.dashV = (170 / 0.22) * h.dir;
      h.dashHit = {};
      h.untargetable = true;
      h.invuln = 0.35;
      ES.audio.play('dash');
      return 'ok';
    },
    levantate: function (h) {
      const cands = B.ents.filter(function (f) {
        return f.side === 'E' && f.dead && !f.boss && f.corpseT > 0 && f.deadT > 0.3 && Math.abs(f.x - h.x) < 260;
      }).sort(function (a, b) { return Math.abs(a.x - h.x) - Math.abs(b.x - h.x); });
      if (!cands.length) return 'none';
      const n = Math.min(cands.length, B.hs.raiseMax, POP_CAP - allyCount() + 2);
      for (let i = 0; i < n; i++) raise(cands[i], i * 0.12);
      addFx('ring', h.x, footY(h) - 10, 0.9, { color: SH().main, r: 260 });
      ES.audio.play('arise');
      emit('arise', { n: n });
      return 'ok';
    },
    sed: function (h) {
      let n = 0;
      B.ents.forEach(function (f) {
        if (f.side === 'E' && !f.dead && Math.abs(f.x - h.x) < 300) { f.slowT = 6; f.vulnT = 6; n++; }
      });
      addFx('ring', h.x, footY(h) - 24, 0.9, { color: '#ff1744', r: 300 });
      B.shake = 0.2;
      ES.audio.play('blood');
      return 'ok';
    },
    intercambio: function (h) {
      smoke(h.x, footY(h) - 16, 14);
      h.x = BASE_X + 60;
      h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.25);
      h.hitTarget = null;
      smoke(h.x, footY(h) - 16, 14);
      addFx('pillar', h.x, footY(h), 0.6, { color: SH().main, r: 16 });
      ES.audio.play('swap');
      return 'ok';
    },
    // Mano del Gobernante (Igris): lanza la daga (o las dos) a los 3 enemigos más
    // cercanos que tenga delante; las dagas vuelven solas a su mano.
    mano: function (h) {
      if (!B.weapon.blades) return 'noblade';
      const list = enemiesInFront(h, -10, 340).filter(function (f) { return f.riseT <= 0 && canHit(h, f); })
        .sort(function (a, b) { return Math.abs(a.x - h.x) - Math.abs(b.x - h.x); }).slice(0, 3);
      if (!list.length) return 'far';
      // con dos dagas, cada objetivo recibe dos (una de cada mano)
      h.throwQ = B.weapon.blades === 2 ? list.concat(list) : list.slice();
      h.throwT = 0;
      addFx('ring', h.x + h.dir * 12, footY(h) - 26, 0.3, { color: B.weapon.edge, r: 30 });
      ES.audio.play('daggers');
      return 'ok';
    },
    // Orbe de la Avaricia (sangre de Vulcan): una esfera de maná que estalla en el
    // grupo de enemigos más cercano que tenga delante.
    orbe: function (h) {
      const list = enemiesInFront(h, -10, 420).filter(function (f) { return f.riseT <= 0 && canHit(h, f); })
        .sort(function (a, b) { return Math.abs(a.x - h.x) - Math.abs(b.x - h.x); });
      if (!list.length) return 'far';
      // apunta al que tenga más enemigos alrededor (entre los 5 más cercanos)
      let tgt = list[0], most = -1;
      list.slice(0, 5).forEach(function (f) {
        let n = 0;
        list.forEach(function (o) { if (Math.abs(o.x - f.x) < 70) n++; });
        if (n > most) { most = n; tgt = f; }
      });
      shoot(h, tgt, h.dmg * 2.6, 'orb', 70);
      B.projs[B.projs.length - 1].color = '#ff2d55';
      h.atkAnim = 1;
      addFx('ring', h.x + h.dir * 10, footY(h) - 30, 0.35, { color: '#ff2d55', r: 26 });
      ES.audio.play('fire');
      return 'ok';
    },
    // Alcance corto (unos pasos por delante): por ahora nada de Jinwoo hace daño lejos
    autoridad: function (h) {
      const list = enemiesInFront(h, -20, 210);
      list.forEach(function (f) {
        damage(f, h.dmg * 1.5, h);
        if (!f.dead) { push(f, h.dir * (f.boss ? 30 : 110)); f.hitTarget = null; f.atkT = Math.max(f.atkT, 0.6); }
      });
      addFx('wave', h.x, footY(h) - 20, 0.6, { dir: h.dir, r: 210, color: '#8fe3ff' });
      B.shake = 0.4;
      ES.audio.play('push');
      return 'ok';
    }
  };

  function raise(c, delay) {
    c.corpseT = 0;
    const e = makeEnt(c.def, 'A', 0.75);
    e.raised = true; e.shadow = true; e.dir = 1; e.abil = [];
    if (B.orb) e.dmg *= ORB_DMG;
    e.x = c.x; e.z = c.z;
    e.riseT = 0.8 + delay;
    B.ents.push(e);
    B.raised++;
    addFx('pillar', e.x, footY(e), 0.9 + delay, { color: SH().deep, r: 12 * e.size });
    smoke(e.x, footY(e) - 4, 8);
  }

  /**
   * Extrae la sombra del jefe al final (lo llama la app tras pulsar el botón). 0.1.9: el cuerpo se
   * deshace en humo y la sombra sale del suelo despacio en la propia escena, mirando a Jinwoo;
   * la cámara se centra en ella. Devuelve cuánto dura la subida (segundos).
   */
  function extractFx(unitId) {
    const b = B.boss;
    if (!b) return 0;
    addFx('pillar', b.x, footY(b), 2.2, { color: SH().main, r: 34 * b.size });
    addFx('ring', b.x, footY(b) - 30, 1.2, { color: SH().light, r: 160 });
    smoke(b.x, footY(b) - 20, 30);
    b.corpseT = 0.01;
    B.shake = 0.5;
    B.camFocus = b.x;
    const def = unitId && D.UNITS[unitId];
    if (!def) return 0;
    const e = makeEnt(def, 'A');
    e.shadow = true; e.still = true; e.untargetable = true; e.abil = [];
    e.x = b.x; e.z = b.z; e.fly = false; e.lift = 0;
    e.dir = B.hero && B.hero.x > b.x ? 1 : -1;              // mira a Jinwoo
    e.riseT = 2.0; e.riseDur = 1.8;                          // sale del suelo poco a poco
    B.ents.push(e);
    // segundo golpe de humo cuando asoma la cabeza
    setTimeout(function () { if (B && B.ents.indexOf(e) >= 0) smoke(e.x, footY(e) - 10, 16); }, 700);
    return e.riseT;
  }

  /* ---------- Fin ---------- */

  function victory() {
    if (B.over) return;
    B.over = true;
    B.phase = 'won';
    B.moveDir = 0;
    B.drops.forEach(function (d) { collect(d, true); });
    B.drops.length = 0;
    const ratio = B.base.hp / B.base.maxHp;
    const stars = ratio >= 0.8 ? 3 : ratio >= 0.4 ? 2 : 1;
    B.gate.closing = 0.001;
    B.result = {
      win: true, stars: stars, levelId: B.L.id, gold: Math.round(B.gold), kills: B.kills, raised: B.raised,
      time: B.t, xp: B.xp, extract: B.L.extract || null, bossName: B.boss ? B.boss.def.name : '',
      killsBy: B.killsBy, floor: B.L.floor || 0
    };
    Object.assign(B.result, dailyStats());
    emit('end', B.result);
  }
  /** Lo que la misión diaria necesita saber de la batalla (también al abandonar). */
  function dailyStats() {
    return B ? { summons: B.summons, casts: B.casts, allyCalls: B.allyCalls, bossKills: B.bossKills, wave: endlessWaveReached() } : {};
  }

  function defeat(reason) {
    if (B.over) return;
    B.over = true;
    B.phase = 'lost';
    B.moveDir = 0;
    B.shake = 0.6;
    B.result = {
      win: false, reason: reason, stars: 0, levelId: B.L.id, gold: Math.round(B.gold), kills: B.kills,
      raised: B.raised, time: B.t, xp: B.xp, killsBy: B.killsBy, floor: B.L.floor || 0
    };
    Object.assign(B.result, dailyStats());
    emit('end', B.result);
  }
  /** Portal infinito: oleada a la que se ha llegado (la que estaba en marcha al caer). */
  function endlessWaveReached() { return B && B.L.endless ? Math.max(0, B.waveIdx + 1) : 0; }

  /* ---------- Efectos (los dibuja render.js) ---------- */

  /** Suelo bajo la entidad. */
  function groundY(e) { return LANE_Y + (e.z || 0) * DEPTH; }
  /** Pies de la entidad: en el aire si vuela (los efectos y números salen a su altura). */
  function footY(e) { return groundY(e) - (e.lift || 0); }

  function part(x, y, vx, vy, life, color, size, kind) {
    if (B.parts.length > 420) return;
    B.parts.push({ x: x, y: y, vx: vx, vy: vy, life: life, max: life, color: color, size: size, kind: kind });
  }
  function sparks(x, y, color, n) {
    for (let i = 0; i < n; i++) part(x, y, U.rand(-120, 120), U.rand(-160, 20), U.rand(0.2, 0.4), color, U.rand(1.5, 2.5), 'spark');
  }
  function smoke(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      part(x + U.rand(-10, 10), y + U.rand(-10, 6), U.rand(-20, 20), U.rand(-50, -10), U.rand(0.5, 0.9),
        color || (Math.random() < 0.5 ? SH().smoke1 : SH().smoke2), U.rand(4, 8), 'smoke');
    }
  }
  function text(x, y, str, color, size) {
    if (B.texts.length > 60) B.texts.shift();
    B.texts.push({ x: x, y: y, str: String(str), color: color, size: size || 11, life: 0.9, max: 0.9 });
  }
  function addFx(kind, x, y, life, o) {
    const f = Object.assign({ kind: kind, x: x, y: y, life: life, max: life }, o || {});
    B.fx.push(f);
  }

  function updateParts(dt) {
    for (let i = B.parts.length - 1; i >= 0; i--) {
      const p = B.parts[i];
      p.life -= dt;
      if (p.life <= 0) { B.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'spark') p.vy += 500 * dt;
      else { p.vx *= 0.96; p.size += dt * 6; }
    }
    for (let i = B.texts.length - 1; i >= 0; i--) {
      const t = B.texts[i];
      t.life -= dt; t.y -= dt * 34;
      if (t.life <= 0) B.texts.splice(i, 1);
    }
    for (let i = B.fx.length - 1; i >= 0; i--) {
      B.fx[i].life -= dt;
      if (B.fx[i].life <= 0) B.fx.splice(i, 1);
    }
  }

  /* ---------- Pruebas (modo alpha) ---------- */
  function debugWin() {
    if (!B || B.over) return;
    if (B.L.endless) {
      // Portal infinito: no se puede «ganar»; limpia el campo y pasa a la siguiente oleada
      B.ents.forEach(function (e) { if (e.side === 'E' && !e.dead) kill(e, B.hero); });
      if (B.phase === 'prep' || B.phase === 'wave') { const w = B.waves[B.waveIdx]; if (w) B.spawnIdx = w.items.length; }
      startWave(B.waveIdx + 1);
      return;
    }
    B.waveIdx = B.waves.length - 1;
    B.spawnIdx = B.waves[B.waveIdx].items.length;
    B.phase = 'final';
    B.ents.forEach(function (e) { if (e.side === 'E' && !e.dead) kill(e, B.hero); });
    if (!B.boss && B.L.boss) {
      const b = spawnEnemy(B.L.boss, true, B.hero.x + 80);
      if (b) kill(b, B.hero);
    }
  }

  function get() { return B; }
  function end() { B = null; }

  return {
    W: W, BASE_X: BASE_X, GATE_X: GATE_X, LANE_Y: LANE_Y, DEPTH: DEPTH, POP_CAP: POP_CAP,
    on: on, create: create, update: update, get: get, end: end,
    setMove: setMove, summon: summon, cast: cast, callAlly: callAlly, extractFx: extractFx,
    usePotion: usePotion, setAuto: setAuto,
    allyCount: function () { return B ? allyCount() : 0; },
    enemiesAlive: function () { return B ? enemiesAlive() : 0; },
    footY: footY, debugWin: debugWin, dailyStats: dailyStats
  };
})();
