/* ============================================================
   data.js — Catálogos del juego: sombras, enemigos, habilidades,
   Puertas (niveles), mejoras y fórmulas del cazador.
   Todo el equilibrio está aquí: para retocar números no hace
   falta tocar la lógica.
   ============================================================ */
window.ES = window.ES || {};
ES.data = (function () {
  'use strict';

  /* ---------- Sombras (unidades aliadas) ----------
     cost: maná para invocar · cd: segundos entre invocaciones
     unique: solo una viva a la vez (las sombras con nombre)
     range: distancia de ataque medida de borde a borde
     upg: precio en oro de la mejora a nivel 2 (luego ×1,5 por nivel) */
  const UNITS = {
    soldado: {
      name: 'Soldado de sombra', role: 'Cuerpo a cuerpo',
      desc: 'Barato y rápido de invocar. La primera línea del ejército.',
      cost: 10, cd: 0.8, hp: 60, dmg: 8, atk: 0.9, range: 8, speed: 46, upg: 25,
      art: { body: 'human', weapon: 'sword', helm: 'hood', bulk: 1 }
    },
    arquero: {
      name: 'Arquero de sombra', role: 'A distancia',
      desc: 'Dispara desde la retaguardia. Frágil si le alcanzan.',
      cost: 15, cd: 1.2, hp: 36, dmg: 7, atk: 1.3, range: 160, speed: 40, ranged: true, proj: 'arrow', upg: 35,
      art: { body: 'human', weapon: 'bow', helm: 'hood', bulk: 0.85 }
    },
    lancero: {
      name: 'Lancero de sombra', role: 'Alcance medio',
      desc: 'Golpea desde detrás de la primera línea. +50 % de daño contra bestias.',
      cost: 20, cd: 1.5, hp: 80, dmg: 11, atk: 1.1, range: 26, speed: 44, vsBeast: 1.5, upg: 40,
      art: { body: 'human', weapon: 'spear', helm: 'hood', bulk: 1.05 }
    },
    iron: {
      name: 'Iron', role: 'Tanque', unique: true,
      desc: 'Un muro con un escudo enorme. Aguanta mientras los demás atacan.',
      cost: 45, cd: 8, hp: 520, dmg: 12, atk: 1.2, range: 10, speed: 34, armor: 0.35, size: 1.2, upg: 60,
      art: { body: 'human', weapon: 'shield', helm: 'knight', bulk: 1.5, height: 1.1 }
    },
    igris: {
      name: 'Igris', role: 'Caballero de élite', unique: true,
      desc: 'El comandante de la armadura carmesí. Golpes rápidos y letales.',
      cost: 60, cd: 8, hp: 420, dmg: 32, atk: 0.6, range: 12, speed: 60, armor: 0.2, size: 1.15, upg: 80,
      art: { body: 'human', weapon: 'greatsword', helm: 'plume', accent: '#e53935', bulk: 1.15, height: 1.12 }
    },
    tusk: {
      name: 'Tusk', role: 'Mago de área', unique: true,
      desc: 'Chamán orco. Lanza bolas de fuego que dañan a grupos.',
      cost: 65, cd: 8, hp: 180, dmg: 26, atk: 2.2, range: 200, speed: 34, ranged: true, proj: 'fireball', aoe: 60,
      size: 1.2, upg: 90,
      art: { body: 'human', weapon: 'staff', helm: 'tusks', accent: '#ff9800', bulk: 1.3, height: 1.15 }
    },
    tank: {
      name: 'Tank', role: 'Bestia', unique: true,
      desc: 'Oso de hielo descomunal. Arrolla y empuja a los enemigos.',
      cost: 90, cd: 10, hp: 1000, dmg: 30, atk: 1.4, range: 12, speed: 42, armor: 0.25, knock: 22, aoe: 45,
      size: 1.45, upg: 120,
      art: { body: 'beast', kind: 'bear' }
    },
    beru: {
      name: 'Beru', role: 'Depredador', unique: true,
      desc: 'El antiguo Rey Hormiga. Velocísimo, y se cura al golpear.',
      cost: 120, cd: 12, hp: 760, dmg: 46, atk: 0.45, range: 12, speed: 92, armor: 0.2, lifesteal: 0.3,
      size: 1.25, upg: 160,
      art: { body: 'ant', kind: 'king', accent: '#7c4dff' }
    }
  };
  const UNIT_ORDER = ['soldado', 'arquero', 'lancero', 'iron', 'igris', 'tusk', 'tank', 'beru'];

  /* ---------- Enemigos ----------
     pts: lo que "cuesta" en el presupuesto de una oleada
     gold: oro que suelta · mana: maná del cristal que puede soltar
     beast: le afecta el bonus del lancero */
  const E = {
    goblin: {
      name: 'Goblin', hp: 30, dmg: 5, atk: 1.0, range: 6, speed: 42, gold: 2, xp: 3, pts: 1, size: 0.85,
      art: { body: 'human', skin: '#7a9a2e', cloth: '#5d4037', weapon: 'club', helm: 'ears', eye: '#ffeb3b', height: 0.85, bulk: 0.9 }
    },
    goblin_arq: {
      name: 'Goblin arquero', hp: 22, dmg: 5, atk: 1.5, range: 140, speed: 38, ranged: true, proj: 'arrow',
      gold: 3, xp: 4, pts: 1.3, size: 0.85,
      art: { body: 'human', skin: '#7a9a2e', cloth: '#3e5d2a', weapon: 'bow', helm: 'ears', eye: '#ffeb3b', height: 0.85, bulk: 0.85 }
    },
    lobo: {
      name: 'Lobo colmillo de acero', hp: 44, dmg: 7, atk: 0.8, range: 6, speed: 88, gold: 3, xp: 5, pts: 1.6, beast: true, size: 0.9,
      art: { body: 'beast', kind: 'wolf', fur: '#78909c', eye: '#ff5252' }
    },
    hobgoblin: {
      name: 'Hobgoblin', hp: 160, dmg: 13, atk: 1.3, range: 8, speed: 32, gold: 7, xp: 10, pts: 4, size: 1.15,
      art: { body: 'human', skin: '#5b7a26', cloth: '#3e2723', weapon: 'axe', helm: 'ears', eye: '#ff9100', height: 1.1, bulk: 1.35 }
    },
    caballero: {
      name: 'Caballero del templo', hp: 210, dmg: 14, atk: 1.2, range: 8, speed: 30, armor: 0.35, gold: 8, xp: 12, pts: 5, size: 1.1,
      art: { body: 'human', skin: '#9e9e9e', cloth: '#5f6368', weapon: 'sword', helm: 'knight', eye: '#ff1744', height: 1.05, bulk: 1.2 }
    },
    orco: {
      name: 'Orco', hp: 190, dmg: 16, atk: 1.2, range: 8, speed: 36, gold: 8, xp: 11, pts: 4.5, size: 1.2,
      art: { body: 'human', skin: '#4e7d3a', cloth: '#4e342e', weapon: 'axe', helm: 'tusks', eye: '#ffca28', height: 1.1, bulk: 1.4 }
    },
    orco_chaman: {
      name: 'Chamán orco', hp: 90, dmg: 12, atk: 2.5, range: 180, speed: 30, ranged: true, proj: 'fireball', aoe: 32,
      gold: 9, xp: 12, pts: 4.5, size: 1.1,
      art: { body: 'human', skin: '#4e7d3a', cloth: '#6a1b9a', weapon: 'staff', helm: 'tusks', accent: '#ff7043', eye: '#ffca28', bulk: 1.1 }
    },
    elfo_hielo: {
      name: 'Elfo de hielo', hp: 110, dmg: 12, atk: 1.6, range: 190, speed: 40, ranged: true, proj: 'icebolt',
      gold: 10, xp: 13, pts: 5, size: 1,
      art: { body: 'human', skin: '#cfd8dc', cloth: '#0277bd', weapon: 'bow', helm: 'ears', eye: '#80d8ff', height: 1.05, bulk: 0.9 }
    },
    oso_hielo: {
      name: 'Oso de hielo', hp: 380, dmg: 22, atk: 1.5, range: 10, speed: 30, armor: 0.15, gold: 15, xp: 20, pts: 9, beast: true, size: 1.3,
      art: { body: 'beast', kind: 'bear', fur: '#dfeaf2', eye: '#29b6f6' }
    },
    hormiga: {
      name: 'Hormiga soldado', hp: 160, dmg: 14, atk: 1.0, range: 8, speed: 72, armor: 0.2, gold: 12, xp: 16, pts: 7, beast: true, size: 1,
      art: { body: 'ant', shell: '#4a2c1a', eye: '#ff1744' }
    },

    /* ---------- Jefes de Puerta ---------- */
    jefe_goblin: {
      name: 'Jefe goblin', boss: true, hp: 450, dmg: 16, atk: 1.2, range: 10, speed: 30, gold: 40, xp: 40, mana: 30, size: 1.6,
      abilities: [{ type: 'summon', every: 10, unit: 'goblin', count: 2, label: '¡Llama a su tribu!' }],
      art: { body: 'human', skin: '#6b8e23', cloth: '#4e342e', weapon: 'club', helm: 'crown', eye: '#ffeb3b', bulk: 1.3 }
    },
    lobo_alfa: {
      name: 'Lobo alfa', boss: true, hp: 650, dmg: 20, atk: 0.9, range: 8, speed: 70, gold: 50, xp: 50, mana: 30, beast: true, size: 1.5,
      abilities: [{ type: 'summon', every: 12, unit: 'lobo', count: 2, label: 'Aullido de la manada' }],
      art: { body: 'beast', kind: 'wolf', fur: '#455a64', eye: '#ff1744', mane: true }
    },
    comandante: {
      name: 'Comandante de sangre', boss: true, hp: 1500, dmg: 30, atk: 0.8, range: 14, speed: 42, armor: 0.3, gold: 80, xp: 90, mana: 50, size: 1.4,
      abilities: [{ type: 'slam', every: 7, radius: 80, mult: 1.6, label: 'Tajo carmesí' }],
      art: { body: 'human', skin: '#8d1c1c', cloth: '#5a0f0f', weapon: 'greatsword', helm: 'plume', accent: '#ff1744', eye: '#ff5252', bulk: 1.15, height: 1.1 }
    },
    guardian: {
      name: 'Guardián acorazado', boss: true, hp: 2000, dmg: 28, atk: 1.6, range: 12, speed: 22, armor: 0.45, gold: 100, xp: 110, mana: 50, size: 1.65,
      abilities: [{ type: 'slam', every: 8, radius: 90, mult: 1.5, label: 'Golpe de escudo' }],
      art: { body: 'human', skin: '#78909c', cloth: '#455a64', weapon: 'shield', helm: 'knight', eye: '#ffab40', bulk: 1.5, height: 1.1 }
    },
    jefe_orco: {
      name: 'Señor de la guerra orco', boss: true, hp: 2200, dmg: 36, atk: 1.3, range: 12, speed: 32, gold: 120, xp: 130, mana: 60, size: 1.6,
      abilities: [
        { type: 'summon', every: 12, unit: 'orco', count: 1, label: '¡A la carga!' },
        { type: 'slam', every: 9, radius: 85, mult: 1.4, label: 'Hachazo' }
      ],
      art: { body: 'human', skin: '#3f6b2c', cloth: '#3e2723', weapon: 'axe', helm: 'horns', eye: '#ff3d00', bulk: 1.5, height: 1.1 }
    },
    gran_chaman: {
      name: 'Gran chamán orco', boss: true, hp: 1700, dmg: 30, atk: 2.0, range: 210, speed: 26, ranged: true, proj: 'fireball', aoe: 70,
      gold: 140, xp: 150, mana: 60, size: 1.5,
      abilities: [{ type: 'summon', every: 14, unit: 'orco', count: 2, label: 'Invoca guerreros' }],
      art: { body: 'human', skin: '#3f6b2c', cloth: '#4a148c', weapon: 'staff', helm: 'horns', accent: '#ff5722', eye: '#ffea00', bulk: 1.3, height: 1.1 }
    },
    jefe_elfo: {
      name: 'Señor de los elfos de hielo', boss: true, hp: 2400, dmg: 34, atk: 0.7, range: 10, speed: 55, gold: 160, xp: 180, mana: 70, size: 1.4,
      abilities: [{ type: 'frenzy', below: 0.5, label: 'Furia helada' }],
      art: { body: 'human', skin: '#b0bec5', cloth: '#01579b', weapon: 'daggers', helm: 'ears', eye: '#40c4ff', bulk: 1, height: 1.1 }
    },
    oso_colosal: {
      name: 'Oso de hielo colosal', boss: true, hp: 3600, dmg: 45, atk: 1.6, range: 14, speed: 28, armor: 0.2, gold: 200, xp: 230, mana: 80, beast: true, size: 2.1,
      abilities: [{ type: 'slam', every: 7, radius: 100, mult: 1.5, label: 'Zarpazo glacial' }],
      art: { body: 'beast', kind: 'bear', fur: '#eef6fb', eye: '#00b0ff', mane: true }
    },
    reina_hormiga: {
      name: 'Reina hormiga', boss: true, hp: 3200, dmg: 30, atk: 2.2, range: 220, speed: 14, ranged: true, proj: 'acid', aoe: 50,
      gold: 230, xp: 260, mana: 80, beast: true, size: 1.9,
      abilities: [{ type: 'summon', every: 9, unit: 'hormiga', count: 2, label: 'Nueva puesta' }],
      art: { body: 'ant', shell: '#5d3a1a', eye: '#ffea00', queen: true }
    },
    rey_hormiga: {
      name: 'Rey de las hormigas', boss: true, hp: 6000, dmg: 60, atk: 0.6, range: 12, speed: 62, armor: 0.25, lifesteal: 0.1,
      gold: 400, xp: 400, mana: 100, beast: true, size: 1.7,
      abilities: [
        { type: 'frenzy', below: 0.5, label: 'Instinto depredador' },
        { type: 'slam', every: 8, radius: 90, mult: 1.6, label: 'Garras' }
      ],
      art: { body: 'ant', kind: 'king', shell: '#2b1d14', accent: '#b71c1c', eye: '#ff1744' }
    }
  };

  /* ---------- Habilidades del cazador (solo recarga, sin coste) ---------- */
  const SKILLS = {
    dagas: {
      name: 'Tormenta de dagas', icon: 'daggers', cd: 8,
      desc: 'Lanza una ráfaga de dagas: 220 % de tu daño a todo lo que haya delante, hasta media pantalla.'
    },
    embestida: {
      name: 'Embestida', icon: 'dash', cd: 6,
      desc: 'Te lanzas hacia delante atravesando enemigos (160 % de daño). Eres invulnerable durante el salto.'
    },
    levantate: {
      name: '¡Levántate!', icon: 'arise', cd: 14,
      desc: 'Alza como sombras a los enemigos caídos cerca de ti. Luchan a tu lado hasta caer.'
    },
    sed: {
      name: 'Sed de sangre', icon: 'eye', cd: 18,
      desc: 'Los enemigos cercanos van un 40 % más lentos y reciben un 30 % más de daño durante 6 s.'
    },
    intercambio: {
      name: 'Intercambio de sombras', icon: 'swap', cd: 25,
      desc: 'Vuelves al instante junto a tu Barrera y recuperas un 25 % de vida. Tu salida de emergencia.'
    },
    autoridad: {
      name: 'Autoridad del Gobernante', icon: 'hand', cd: 22,
      desc: 'Una fuerza invisible empuja hacia atrás a todos los enemigos de delante y les hace 150 % de daño.'
    }
  };
  const SKILL_ORDER = ['dagas', 'embestida', 'levantate', 'sed', 'intercambio', 'autoridad'];

  /* ---------- Escenarios ---------- */
  const THEMES = {
    cave:   { sky: ['#07080f', '#171230'], far: '#120f24', mid: '#1c1733', ground: ['#241d33', '#120e1c'], edge: '#3b3052', deco: 'cave', accent: '#6f5cff' },
    forest: { sky: ['#050d10', '#0f2a2a'], far: '#0b1f20', mid: '#0f2925', ground: ['#1b281f', '#0c140f'], edge: '#2d4532', deco: 'forest', accent: '#4dd0a1' },
    temple: { sky: ['#0d0707', '#2a1212'], far: '#211010', mid: '#2e1717', ground: ['#2b2222', '#140f0f'], edge: '#4a3838', deco: 'temple', accent: '#ff5252' },
    camp:   { sky: ['#0f0805', '#3a1a0d'], far: '#22120a', mid: '#2e180c', ground: ['#2c2016', '#140e09'], edge: '#4a3826', deco: 'camp', accent: '#ff9100' },
    ice:    { sky: ['#06101c', '#1d3550'], far: '#1a3048', mid: '#26445f', ground: ['#9fb9cc', '#4d6577'], edge: '#e3f2ff', deco: 'ice', accent: '#80d8ff' },
    hive:   { sky: ['#0d0804', '#2c1a0b'], far: '#1e1208', mid: '#2a190b', ground: ['#2f2111', '#150e07'], edge: '#4d3518', deco: 'hive', accent: '#ffb300' }
  };

  /* ---------- Puertas (niveles) ----------
     waves: oleadas · budget: puntos de la primera oleada · growth: ×por oleada
     pool: [[enemigo, peso]] · mult: multiplica vida y daño de los normales
     reward: oro al despejarla (la mitad al repetirla)
     unlock: lo que concede al despejarla por primera vez
     extract: sombra que se puede extraer del jefe */
  const LEVELS = [
    { id: 1, rank: 'E', name: 'Cueva de los goblins', theme: 'cave', waves: 3, budget: 8, growth: 1.4, mult: 1,
      pool: [['goblin', 5], ['goblin_arq', 1]], boss: 'jefe_goblin', reward: 60, unlock: { unit: 'arquero' },
      desc: 'Una Puerta de rango E. Perfecta para empezar a cazar.' },
    { id: 2, rank: 'E', name: 'Guarida de lobos', theme: 'forest', waves: 4, budget: 10, growth: 1.35, mult: 1.05,
      pool: [['goblin', 4], ['goblin_arq', 2], ['lobo', 3]], boss: 'lobo_alfa', reward: 80, unlock: { unit: 'lancero' },
      desc: 'Lobos de colmillo de acero. Rápidos: no dejes que lleguen a la Barrera.' },
    { id: 3, rank: 'D', name: 'Templo de la prueba', theme: 'temple', waves: 4, budget: 13, growth: 1.3, mult: 1.1,
      pool: [['caballero', 2], ['goblin', 2], ['goblin_arq', 2]], boss: 'comandante', reward: 120,
      unlock: { skill: 'levantate', cls: 'Nigromante' }, extract: 'igris',
      desc: 'Unas estatuas vigilan el templo. Al fondo espera un caballero de armadura roja.' },
    { id: 4, rank: 'D', name: 'Mina abandonada', theme: 'cave', waves: 5, budget: 15, growth: 1.28, mult: 1.15,
      pool: [['goblin', 3], ['hobgoblin', 2], ['goblin_arq', 2], ['lobo', 1]], boss: 'guardian', reward: 150, extract: 'iron',
      desc: 'Hobgoblins en los túneles y un guardián que no se mueve de la salida.' },
    { id: 5, rank: 'C', name: 'Bosque de los orcos', theme: 'forest', waves: 5, budget: 19, growth: 1.25, mult: 1.25,
      pool: [['orco', 3], ['lobo', 2], ['goblin_arq', 2]], boss: 'jefe_orco', reward: 200, unlock: { skill: 'sed' },
      desc: 'Los orcos golpean fuerte. Coloca tanques delante.' },
    { id: 6, rank: 'C', name: 'Campamento de guerra', theme: 'camp', waves: 5, budget: 23, growth: 1.25, mult: 1.35,
      pool: [['orco', 3], ['orco_chaman', 1], ['hobgoblin', 2]], boss: 'gran_chaman', reward: 250, extract: 'tusk',
      desc: 'Chamanes con fuego desde atrás. Busca la forma de llegar hasta ellos.' },
    { id: 7, rank: 'B', name: 'Puerta Roja: la tundra', theme: 'ice', red: true, waves: 5, budget: 27, growth: 1.22, mult: 1.5,
      pool: [['elfo_hielo', 2], ['oso_hielo', 1], ['lobo', 3]], boss: 'jefe_elfo', reward: 320, unlock: { skill: 'intercambio' },
      desc: 'Una Puerta Roja: no hay salida hasta acabar con todo. Elfos con arcos de hielo.' },
    { id: 8, rank: 'B', name: 'Puerta Roja: la guarida', theme: 'ice', red: true, waves: 6, budget: 28, growth: 1.2, mult: 1.45,
      pool: [['oso_hielo', 1.5], ['elfo_hielo', 2], ['lobo', 2]], boss: 'oso_colosal', reward: 400, extract: 'tank',
      desc: 'El rugido de algo enorme hace temblar el hielo.' },
    { id: 9, rank: 'A', name: 'Nido de hormigas', theme: 'hive', waves: 6, budget: 32, growth: 1.2, mult: 1.6,
      pool: [['hormiga', 4], ['orco_chaman', 1]], boss: 'reina_hormiga', reward: 500, unlock: { skill: 'autoridad' },
      desc: 'Miles de hormigas soldado. La reina no deja de poner huevos.' },
    { id: 10, rank: 'S', name: 'La isla del Rey', theme: 'hive', waves: 7, budget: 40, growth: 1.18, mult: 1.75,
      pool: [['hormiga', 5]], boss: 'rey_hormiga', reward: 800, extract: 'beru', unlock: { cls: 'Monarca de las Sombras' },
      desc: 'Rango S. El Rey de las hormigas ha nacido. Ningún cazador ha vuelto de aquí.' }
  ];

  const RANK_COLOR = { E: '#9aa7b8', D: '#4dd78a', C: '#3fa9ff', B: '#b388ff', A: '#ffab40', S: '#ff4d5e' };

  /* ---------- Mejoras del castillo (oro) ---------- */
  const UPGRADES = {
    barrera:    { name: 'Barrera', desc: '+20 % de vida de la Barrera por nivel.', max: 10, base: 60, mult: 1.55, from: 1 },
    cristal:    { name: 'Cristal de maná', desc: '+15 % de maná por segundo por nivel.', max: 10, base: 80, mult: 1.6, from: 1 },
    centinelas: { name: 'Centinelas', desc: 'Arqueros de sombra en la Barrera que disparan solos. Más daño por nivel.', max: 10, base: 120, mult: 1.6, from: 0 },
    botin:      { name: 'Botín', desc: '+10 % de oro de cada enemigo por nivel.', max: 10, base: 100, mult: 1.6, from: 1 }
  };
  const UPGRADE_ORDER = ['barrera', 'cristal', 'centinelas', 'botin'];

  /* ---------- Cazador ---------- */
  const HERO = {
    name: 'Jinwoo',
    art: { body: 'human', skin: '#e6c29e', cloth: '#11131f', weapon: 'daggers', helm: 'hair', coat: true, eye: '#5ad1ff', height: 1.05, bulk: 1 },
    pointsPerLevel: 3,
    statNames: {
      str: ['Fuerza', 'Daño de tus ataques'],
      agi: ['Agilidad', 'Velocidad de ataque y de movimiento'],
      vit: ['Vitalidad', 'Vida y regeneración'],
      int: ['Inteligencia', 'Recargas, maná y sombras que alzas'],
      per: ['Percepción', 'Críticos y radio para recoger botín']
    },
    statOrder: ['str', 'agi', 'vit', 'int', 'per']
  };

  /** XP para pasar del nivel lv al siguiente. */
  function xpNeed(lv) { return Math.round(40 * Math.pow(lv, 1.45) + 20); }

  /** Estadísticas derivadas del cazador a partir de su nivel y sus puntos. */
  function heroStats(h) {
    const s = h.stats, lv = h.level;
    const over = function (k) { return Math.max(0, s[k] - 10); };
    return {
      maxHp: Math.round(140 + s.vit * 12 + lv * 8),
      regen: 0.02 + s.vit * 0.001,                 // fracción de vida por segundo fuera de combate
      dmg: 6 + s.str * 1.1 + lv * 0.6,
      atkInt: 0.7 / (1 + over('agi') * 0.025),
      speed: 100 + s.agi * 2,
      crit: Math.min(0.6, 0.05 + over('per') * 0.01),
      critMult: 1.8,
      pickup: 34 + over('per') * 2,
      cdMult: Math.max(0.6, 1 - over('int') * 0.01),
      manaMult: 1 + over('int') * 0.015,
      raiseMax: 2 + Math.floor(s.int / 8)
    };
  }

  /** Rango de cazador según el nivel, como en la Asociación. */
  function hunterRank(lv) {
    return lv >= 40 ? 'S' : lv >= 30 ? 'A' : lv >= 20 ? 'B' : lv >= 12 ? 'C' : lv >= 6 ? 'D' : 'E';
  }

  function unitMult(lvl) { return 1 + 0.15 * (Math.max(1, lvl) - 1); }
  function unitUpgradeCost(id, lvl) { return Math.round(UNITS[id].upg * Math.pow(1.5, lvl - 1)); }
  function upgradeCost(id, lvl) {
    const u = UPGRADES[id];
    return Math.round(u.base * Math.pow(u.mult, lvl - u.from));
  }

  /** Qué Puerta desbloquea cada sombra (para enseñarlo en Sombras). */
  function unitSource(id) {
    if (id === 'soldado') return 'Disponible desde el inicio';
    for (let i = 0; i < LEVELS.length; i++) {
      const L = LEVELS[i];
      if (L.extract === id) return 'Extráela del jefe de la Puerta ' + L.id;
      if (L.unlock && L.unlock.unit === id) return 'Despeja la Puerta ' + L.id;
    }
    return '';
  }
  function skillSource(id) {
    if (id === 'dagas' || id === 'embestida') return 'Disponible desde el inicio';
    for (let i = 0; i < LEVELS.length; i++) {
      if (LEVELS[i].unlock && LEVELS[i].unlock.skill === id) return 'Despeja la Puerta ' + LEVELS[i].id;
    }
    return '';
  }

  return {
    UNITS: UNITS, UNIT_ORDER: UNIT_ORDER, ENEMIES: E, SKILLS: SKILLS, SKILL_ORDER: SKILL_ORDER,
    THEMES: THEMES, LEVELS: LEVELS, RANK_COLOR: RANK_COLOR, UPGRADES: UPGRADES, UPGRADE_ORDER: UPGRADE_ORDER,
    HERO: HERO, xpNeed: xpNeed, heroStats: heroStats, hunterRank: hunterRank,
    unitMult: unitMult, unitUpgradeCost: unitUpgradeCost, upgradeCost: upgradeCost,
    unitSource: unitSource, skillSource: skillSource,
    DECK_SIZE: 5, SKILL_SLOTS: 2
  };
})();
