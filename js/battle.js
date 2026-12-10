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
  const PROJ_SPEED = { arrow: 520, fireball: 300, icebolt: 440, acid: 260, dagger: 700 };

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
    const L = D.LEVELS.find(function (l) { return l.id === levelId; });
    const hs = D.heroStats(save.hero);
    const up = save.upgrades;
    const baseHp = Math.round(500 * (1 + 0.2 * (up.barrera - 1)));
    B = {
      L: L, theme: D.THEMES[L.theme], t: 0, phase: 'prep', phaseT: 3.5,
      over: false, result: null,
      ents: [], projs: [], drops: [], parts: [], texts: [], fx: [],
      base: { hp: baseHp, maxHp: baseHp, hitT: 0, sentT: 1.5 },
      gate: { pulse: 0, closing: 0 },
      hero: null, hs: hs,
      mana: 20, manaRate: 2.5 * (1 + 0.15 * (up.cristal - 1)) * hs.manaMult,
      gold: 0, goldMult: 1 + 0.1 * (up.botin - 1), xp: 0, kills: 0, raised: 0,
      sentLvl: up.centinelas,
      deck: save.deck.filter(function (id) { return save.units[id] > 0; }),
      unitLvl: Object.assign({}, save.units),
      skills: save.loadout.slice(),
      unitCd: {}, skillCd: {},
      waves: buildWaves(L), waveIdx: -1, waveT: 0, spawnIdx: 0,
      moveDir: 0, shake: 0, camX: 0, camHold: 0,
      boss: null, numbers: save.settings.numbers !== false,
      W: W, BASE_X: BASE_X, GATE_X: GATE_X, LANE_Y: LANE_Y, DEPTH: DEPTH
    };
    B.deck.forEach(function (id) { B.unitCd[id] = 0; });
    B.skills.forEach(function (id) { B.skillCd[id] = 0; });
    spawnHero();
    return B;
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
      hitT: 0, hitTarget: null, jitter: Math.random() * 6
    };
    e.r = (art.body === 'beast' ? 14 : art.body === 'ant' ? 13 : 9) * e.size;
    return e;
  }

  function spawnHero() {
    const hs = B.hs;
    const def = { name: D.HERO.name, art: D.HERO.art, hp: hs.maxHp, dmg: hs.dmg, atk: hs.atkInt, range: 12, speed: hs.speed, size: 1 };
    const h = makeEnt(def, 'A');
    h.hero = true; h.shadow = false;
    h.x = BASE_X + 110; h.z = 0.55; h.lastHurt = -10; h.dashT = 0; h.dashV = 0; h.dashHit = null; h.alt = false;
    B.hero = h;
    B.ents.push(h);
  }

  function spawnEnemy(type, isBoss, x) {
    const def = D.ENEMIES[type];
    if (!def) return null;
    const e = makeEnt(def, 'E', def.boss ? 1 : B.L.mult);
    e.x = x != null ? Math.min(x, GATE_X - 10) : GATE_X - 20 - Math.random() * 10;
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
      updateSentinels(dt);
    }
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
    for (let i = 0; i < B.ents.length; i++) { const e = B.ents[i]; if (e.side === 'A' && !e.dead && !e.hero) n++; }
    return n;
  }

  function updateWaves(dt) {
    if (B.phase === 'prep') {
      B.phaseT -= dt;
      if (B.phaseT <= 0) startWave(0);
    } else if (B.phase === 'wave') {
      const wv = B.waves[B.waveIdx];
      B.waveT += dt;
      while (B.spawnIdx < wv.items.length && wv.items[B.spawnIdx].at <= B.waveT) {
        const it = wv.items[B.spawnIdx++];
        spawnEnemy(it.type, it.boss);
      }
      if (B.spawnIdx >= wv.items.length) {
        if (B.waveIdx >= B.waves.length - 1) B.phase = 'final';
        else { B.phase = 'gap'; B.phaseT = 9; }
      }
    } else if (B.phase === 'gap') {
      // Con muchos enemigos aún en pie la siguiente oleada se retrasa (hasta el
      // doble de espera): así las oleadas no se amontonan sin remedio.
      const alive = enemiesAlive();
      B.phaseT -= alive > 8 ? dt * 0.5 : dt;
      // Si el campo está limpio no tiene sentido esperar tanto.
      if (alive === 0 && B.phaseT > 2.5) B.phaseT = 2.5;
      if (B.phaseT <= 0) startWave(B.waveIdx + 1);
    } else if (B.phase === 'final') {
      if (enemiesAlive() === 0) victory();
    }
  }

  function startWave(i) {
    B.waveIdx = i; B.waveT = 0; B.spawnIdx = 0; B.phase = 'wave';
    emit('wave', { n: i + 1, total: B.waves.length, last: i === B.waves.length - 1 });
  }

  /* ---------- Entidades ---------- */

  function updateEnt(e, dt) {
    if (e.dead) {
      e.deadT += dt;
      if (e.corpseT > 0) e.corpseT -= dt;
      return;
    }
    e.hurt = Math.max(0, e.hurt - dt * 4);
    e.atkAnim = Math.max(0, e.atkAnim - dt / 0.35);
    if (e.slowT > 0) e.slowT -= dt;
    if (e.vulnT > 0) e.vulnT -= dt;
    if (e.invuln > 0) e.invuln -= dt;
    if (e.riseT > 0) { e.riseT -= dt; return; }
    if (e.hitTarget) {
      e.hitT -= dt;
      if (e.hitT <= 0) { const t = e.hitTarget; e.hitTarget = null; resolveMelee(e, t); }
    }
    if (e.abil.length && !B.over) updateAbilities(e, dt);
    if (e.hero) { updateHero(e, dt); return; }

    const tg = findTarget(e);
    const spd = e.speed * SPEED * (e.slowT > 0 ? 0.6 : 1) * (e.frenzy ? 1.35 : 1);
    const reach = e.range + e.jitter;
    if (tg.t && tg.d <= reach) {
      e.moving = false;
      e.atkT -= dt * (e.frenzy ? 1.6 : 1);
      if (e.atkT <= 0) {
        e.atkT = e.atkInt * (0.9 + Math.random() * 0.2);
        attack(e, tg.t);
      }
    } else {
      e.moving = true;
      e.walk += dt * spd * 0.12;
      let nx = e.x + e.dir * spd * dt;
      if (e.side === 'A') nx = Math.min(nx, GATE_X - 50 - e.jitter * 3);
      else nx = Math.max(nx, BASE_X + 26);
      e.x = nx;
      if (e.atkT > 0.2) e.atkT -= dt;
    }
  }

  /** El rival más cercano por delante (y la Barrera, para los enemigos). */
  function findTarget(e) {
    let best = null, bestD = Infinity;
    const ents = B.ents;
    for (let i = 0; i < ents.length; i++) {
      const f = ents[i];
      if (f.dead || f.side === e.side || f.untargetable || f.riseT > 0) continue;
      const dx = (f.x - e.x) * e.dir;
      if (dx < -(f.r + e.r)) continue;
      const d = dx - f.r - e.r;
      if (d < bestD) { bestD = d; best = f; }
    }
    if (e.side === 'E') {
      const d = (e.x - BASE_X) - 22 - e.r;
      if (d < bestD) { bestD = d; best = BASE; }
    }
    return { t: best, d: bestD };
  }

  function attack(e, t) {
    e.atkAnim = 1;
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
    if (e.hero && Math.random() < B.hs.crit) { dmg *= B.hs.critMult; crit = true; }
    if (e.def.vsBeast && t.beast) dmg *= e.def.vsBeast;
    if (e.aoe) aoeDamage(e.side, t.x, e.aoe, dmg, e, e.knock);
    else {
      damage(t, dmg, e, crit);
      if (e.knock && !t.boss && !t.hero) push(t, e.knock * e.dir);
    }
    const y = footY(t) - 20 * t.size;
    if (e.hero) {
      addFx('slash', t.x - e.dir * 6, y, 0.18, { dir: e.dir, color: crit ? '#ffe066' : '#8fe3ff', r: 22 });
      ES.audio.play('slash');
    } else {
      ES.audio.play(e.size > 1.3 || e.aoe ? 'heavy' : 'hit');
    }
    sparks(t.x - e.dir * t.r * 0.5, y, e.side === 'A' ? '#b49bff' : '#ff8a65', crit ? 8 : 4);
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

    const mv = B.over ? 0 : B.moveDir;
    h.moving = false;
    if (mv !== 0) {
      h.dir = mv;
      let blocked = false;
      for (let i = 0; i < B.ents.length; i++) {
        const f = B.ents[i];
        if (f.side !== 'E' || f.dead || f.riseT > 0) continue;
        const dx = (f.x - h.x) * mv;
        if (dx > -f.r && dx - f.r - h.r < 2) { blocked = true; break; }
      }
      if (!blocked) {
        const sp = h.speed * SPEED * (h.slowT > 0 ? 0.6 : 1);
        h.x = U.clamp(h.x + mv * sp * dt, BASE_X + 20, GATE_X - 40);
        h.moving = true;
        h.walk += dt * sp * 0.12;
      }
    }

    // Ataque automático: cuerpo a cuerpo si puede, daga arrojadiza si no.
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
      if (h.atkT <= 0) {
        h.atkT = h.atkInt;
        h.atkAnim = 1;
        h.alt = !h.alt;
        h.hitTarget = tgt;
        h.hitT = 0.1;
      }
    } else if (best <= 150 && h.atkT <= 0) {
      if (mv === 0) h.dir = tgt.x >= h.x ? 1 : -1;
      h.atkT = h.atkInt * 1.7;
      h.atkAnim = 1;
      const crit = Math.random() < B.hs.crit;
      shoot(h, tgt, h.dmg * 0.55 * (crit ? B.hs.critMult : 1), 'dagger', 0, crit);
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
    let a = amount * (1 - (t.armor || 0));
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
      const def = t.def;
      dropItem('gold', t.x, Math.max(1, Math.round((def.gold || 1) * B.goldMult)));
      if (def.boss || Math.random() < 0.45) dropItem('mana', t.x + U.rand(-10, 10), def.mana || Math.round(3 + def.pts * 1.5));
      t.corpseT = t.boss ? 999 : CORPSE_TIME;
      gainXp(def.xp || 1);
      if (t.boss) {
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
    const fromY = src.hero ? -30 : -26 * src.size;
    const sx = src.x + src.dir * 8;
    const tx = t.isBase ? BASE.x : t.x;
    const dist = Math.abs(tx - sx);
    const T = Math.max(0.12, dist / (PROJ_SPEED[kind] || 400));
    B.projs.push({
      kind: kind, side: src.side, src: src, target: t, x: sx, y: fromY, x0: sx, y0: fromY, tx: tx,
      ty: t.isBase ? -50 : -20 * (t.size || 1), z: src.z, tz: t.z != null ? t.z : 0.5, T: T, t: 0,
      dmg: dmg, aoe: aoe || 0, crit: !!crit,
      arc: kind === 'arrow' ? dist * 0.16 : kind === 'acid' ? dist * 0.3 : kind === 'fireball' ? dist * 0.06 : 0
    });
    ES.audio.play(kind === 'fireball' ? 'fire' : kind === 'icebolt' ? 'ice' : kind === 'acid' ? 'fire' : 'arrow');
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
      if (p.kind === 'fireball' || p.kind === 'acid') {
        if (Math.random() < 0.6) part(p.x, LANE_Y + p.zz * DEPTH + p.y, U.rand(-20, 20), U.rand(-30, 0), 0.35,
          p.kind === 'acid' ? '#c6ff00' : (p.side === 'A' ? '#b388ff' : '#ff7043'), 3, 'smoke');
      }
      if (k >= 1) { impact(p); B.projs.splice(i, 1); }
    }
  }

  function impact(p) {
    const y = LANE_Y + p.zz * DEPTH + p.y;
    if (p.aoe) {
      aoeDamage(p.side, p.tx, p.aoe, p.dmg, p.src);
      addFx('boom', p.tx, y, 0.4, { r: p.aoe, color: p.kind === 'acid' ? '#aeea00' : p.side === 'A' ? '#9b6bff' : '#ff6d00' });
      ES.audio.play('fire');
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
    if (p.kind === 'icebolt') t.slowT = Math.max(t.slowT, 1.5);
    sparks(t.x, y, p.kind === 'icebolt' ? '#80d8ff' : p.side === 'A' ? '#b49bff' : '#ffcc80', 3);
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
    shoot(src, tgt, 6 + B.sentLvl * 4, 'arrow', 0);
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
      ab.t -= dt;
      if (ab.t > 0) continue;
      if (a.type === 'slam') {
        const cx = e.x + e.dir * a.radius * 0.5;
        const victims = B.ents.filter(function (f) {
          return f.side !== e.side && !f.dead && !f.untargetable && Math.abs(f.x - cx) <= a.radius * 0.6 + f.r;
        });
        if (!victims.length) { ab.t = 0.5; continue; }
        ab.t = a.every;
        e.atkAnim = 1;
        victims.forEach(function (v) { damage(v, e.dmg * a.mult, e); if (!v.dead) push(v, e.dir * 36); });
        addFx('shock', cx, footY(e), 0.5, { r: a.radius, color: '#ff8a65' });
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
    B.unitCd[id] = def.unique ? 1 : def.cd;
    const e = makeEnt(def, 'A', D.unitMult(B.unitLvl[id] || 1));
    e.unitId = id; e.unique = !!def.unique;
    e.x = BASE_X + 34 + Math.random() * 10;
    e.riseT = 0.5;
    B.ents.push(e);
    addFx('pillar', e.x, footY(e), 0.6, { color: def.unique ? '#9b6bff' : '#6f5cff', r: 14 * e.size });
    smoke(e.x, footY(e) - 6, def.unique ? 14 : 6);
    ES.audio.play(def.unique ? 'unique' : 'summon');
    return 'ok';
  }

  /** Lanza una habilidad. Devuelve 'ok', 'cd', 'none' (sin objetivos) u 'over'. */
  function cast(id) {
    if (!B || B.over) return 'over';
    const h = B.hero;
    if (!h || h.dead || B.skills.indexOf(id) < 0) return 'no';
    if ((B.skillCd[id] || 0) > 0) return 'cd';
    const r = SKILL_FN[id] ? SKILL_FN[id](h) : 'no';
    if (r !== 'ok') return r;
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
    dagas: function (h) {
      const list = enemiesInFront(h, -10, 280).sort(function (a, b) { return Math.abs(a.x - h.x) - Math.abs(b.x - h.x); });
      h.atkAnim = 1;
      for (let i = 0; i < 7; i++) {
        const t = list[i % Math.max(1, list.length)];
        if (t && i < list.length) {
          const crit = Math.random() < B.hs.crit;
          shoot(h, t, h.dmg * 2.2 * (crit ? B.hs.critMult : 1), 'dagger', 0, crit);
        } else {
          // dagas de adorno cuando hay menos enemigos que dagas
          shoot(h, { x: h.x + h.dir * (160 + i * 18), z: U.rand(0, 1), size: 1, dead: true }, 0, 'dagger', 0);
        }
      }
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
      addFx('ring', h.x, footY(h) - 10, 0.9, { color: '#9b6bff', r: 260 });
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
      addFx('pillar', h.x, footY(h), 0.6, { color: '#9b6bff', r: 16 });
      ES.audio.play('swap');
      return 'ok';
    },
    autoridad: function (h) {
      const list = enemiesInFront(h, -20, 420);
      list.forEach(function (f) {
        damage(f, h.dmg * 1.5, h);
        if (!f.dead) { push(f, h.dir * (f.boss ? 30 : 110)); f.hitTarget = null; f.atkT = Math.max(f.atkT, 0.6); }
      });
      addFx('wave', h.x, footY(h) - 20, 0.6, { dir: h.dir, r: 420, color: '#8fe3ff' });
      B.shake = 0.4;
      ES.audio.play('push');
      return 'ok';
    }
  };

  function raise(c, delay) {
    c.corpseT = 0;
    const e = makeEnt(c.def, 'A', 0.75);
    e.raised = true; e.shadow = true; e.dir = 1; e.abil = [];
    e.x = c.x; e.z = c.z;
    e.riseT = 0.8 + delay;
    B.ents.push(e);
    B.raised++;
    addFx('pillar', e.x, footY(e), 0.9 + delay, { color: '#7c4dff', r: 12 * e.size });
    smoke(e.x, footY(e) - 4, 8);
  }

  /** Extrae la sombra del jefe al final (lo llama la app tras pulsar el botón). */
  function extractFx() {
    const b = B.boss;
    if (!b) return;
    addFx('pillar', b.x, footY(b), 1.6, { color: '#9b6bff', r: 34 * b.size });
    addFx('ring', b.x, footY(b) - 30, 1.2, { color: '#b388ff', r: 160 });
    smoke(b.x, footY(b) - 20, 30);
    b.corpseT = 0.01;
    B.shake = 0.5;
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
      time: B.t, xp: B.xp, extract: B.L.extract || null, bossName: B.boss ? B.boss.def.name : ''
    };
    emit('end', B.result);
  }

  function defeat(reason) {
    if (B.over) return;
    B.over = true;
    B.phase = 'lost';
    B.moveDir = 0;
    B.shake = 0.6;
    B.result = {
      win: false, reason: reason, stars: 0, levelId: B.L.id, gold: Math.round(B.gold), kills: B.kills,
      raised: B.raised, time: B.t, xp: B.xp
    };
    emit('end', B.result);
  }

  /* ---------- Efectos (los dibuja render.js) ---------- */

  function footY(e) { return LANE_Y + (e.z || 0) * DEPTH; }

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
        color || (Math.random() < 0.5 ? '#2a1d4d' : '#6f4cff'), U.rand(4, 8), 'smoke');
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
    setMove: setMove, summon: summon, cast: cast, extractFx: extractFx,
    allyCount: function () { return B ? allyCount() : 0; },
    enemiesAlive: function () { return B ? enemiesAlive() : 0; },
    footY: footY, debugWin: debugWin
  };
})();
