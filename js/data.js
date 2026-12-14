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
     upg: precio en oro de la mejora a nivel 2 (luego ×1,5 por nivel)
     hunt: se extrae sola al abatir n enemigos de ese tipo (sumando todas las batallas)
     fly: vuela; le alcanzan los ataques a distancia, otros voladores, Jinwoo y los jefes,
          y el cuerpo a cuerpo solo cuando baja a atacar
     hunter: prefiere a los enemigos que atacan a distancia hasta esa distancia */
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
    guardia: {
      name: 'Caballero de sombra', role: 'Primera línea acorazada',
      desc: 'Extraído de los caballeros del templo. Más caro que el soldado, pero aguanta mucho más.',
      cost: 24, cd: 2, hp: 135, dmg: 11, atk: 1.1, range: 8, speed: 38, armor: 0.3, upg: 50,
      hunt: { foe: 'caballero', n: 10, label: 'caballeros del templo' },
      art: { body: 'human', weapon: 'shield', helm: 'knight', bulk: 1.2, height: 1.05 }
    },
    mago: {
      name: 'Mago de sombra', role: 'Fuego en área',
      desc: 'Extraído de los chamanes orcos. Lanza bolas de fuego que dañan a grupos desde atrás.',
      cost: 30, cd: 3, hp: 45, dmg: 11, atk: 2.2, range: 170, speed: 36, ranged: true, proj: 'fireball', aoe: 34, upg: 55,
      hunt: { foe: 'orco_chaman', n: 8, label: 'chamanes orcos' },
      art: { body: 'human', weapon: 'staff', helm: 'hat', accent: '#b388ff', bulk: 0.95 }
    },
    elfo: {
      name: 'Arquero gélido', role: 'A distancia · ralentiza',
      desc: 'Extraído de los elfos de hielo. Sus flechas frenan a los enemigos rápidos.',
      cost: 20, cd: 2, hp: 40, dmg: 8, atk: 1.4, range: 185, speed: 42, ranged: true, proj: 'icebolt', upg: 45,
      hunt: { foe: 'elfo_hielo', n: 15, label: 'elfos de hielo' },
      art: { body: 'human', weapon: 'bow', helm: 'ears', accent: '#80d8ff', bulk: 0.85, height: 1.05 }
    },
    hormiga: {
      name: 'Hormiga de sombra', role: 'Rápida · roba vida',
      desc: 'Extraída de las hormigas soldado. Llega la primera al frente y se cura al morder.',
      cost: 18, cd: 1.2, hp: 75, dmg: 9, atk: 0.7, range: 8, speed: 82, armor: 0.1, lifesteal: 0.15, upg: 45,
      hunt: { foe: 'hormiga', n: 30, label: 'hormigas soldado' },
      art: { body: 'ant' }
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
      // Dibujo «realista» de people.js (el mismo que el jefe de la Puerta 3, en color de sombra)
      art: { body: 'human', who: 'igris', accent: '#e53935', height: 1.12 }
    },
    tusk: {
      name: 'Tusk', role: 'Mago de área', unique: true,
      desc: 'Chamán orco. Lanza bolas de fuego que dañan a grupos.',
      cost: 65, cd: 8, hp: 180, dmg: 26, atk: 2.2, range: 200, speed: 34, ranged: true, proj: 'fireball', aoe: 60,
      size: 1.2, upg: 90,
      // La sombra de Kargalgan: mismo dibujo que el jefe de la Puerta 6, en color de sombra
      art: { body: 'human', who: 'kargalgan', accent: '#ff9800', height: 1.12 }
    },
    kaisel: {
      name: 'Kaisel', role: 'Dragón volador', unique: true,
      desc: 'El dragón alado del Castillo del Demonio. Vuela por encima de la primera línea y caza a los que atacan desde atrás. El cuerpo a cuerpo solo le alcanza cuando baja a morder.',
      cost: 70, cd: 12, hp: 350, dmg: 27, atk: 0.9, range: 14, speed: 88, fly: true, hunter: 420, size: 1.5, upg: 100,
      art: { body: 'wyvern', kind: 'kaisel' }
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
  const UNIT_ORDER = ['soldado', 'arquero', 'lancero', 'guardia', 'mago', 'elfo', 'hormiga',
    'iron', 'igris', 'tusk', 'kaisel', 'tank', 'beru'];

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
    demonio: {
      name: 'Demonio guerrero', hp: 180, dmg: 15, atk: 1.1, range: 8, speed: 38, armor: 0.1, gold: 8, xp: 11, pts: 4.5, size: 1.15,
      art: { body: 'human', skin: '#8e2a33', cloth: '#2a0d14', weapon: 'spear', helm: 'horns', eye: '#ffd740', height: 1.1, bulk: 1.25 }
    },
    brujo: {
      name: 'Brujo demonio', hp: 85, dmg: 11, atk: 2.4, range: 185, speed: 30, ranged: true, proj: 'fireball', aoe: 30,
      gold: 9, xp: 12, pts: 4.5, size: 1.05,
      art: { body: 'human', skin: '#8e2a33', cloth: '#4a0e2a', weapon: 'staff', helm: 'horns', accent: '#ff1744', eye: '#ffd740', bulk: 1 }
    },
    sabueso: {
      name: 'Sabueso infernal', hp: 70, dmg: 10, atk: 0.8, range: 6, speed: 92, gold: 4, xp: 6, pts: 2.2, beast: true, size: 0.95,
      art: { body: 'beast', kind: 'wolf', fur: '#4a1f1f', eye: '#ff9100', mane: true }
    },
    // venom: su mordisco ralentiza
    serpiente: {
      name: 'Serpiente de colmillo azul', hp: 40, dmg: 6, atk: 0.9, range: 6, speed: 66, venom: true, gold: 3, xp: 4, pts: 1.4, beast: true, size: 0.9,
      art: { body: 'serpent', skin: '#2f6fb0', belly: '#9cc7e8', eye: '#ffeb3b' }
    },
    estatua: {
      name: 'Estatua del templo', hp: 300, dmg: 20, atk: 1.6, range: 10, speed: 24, armor: 0.3, gold: 14, xp: 18, pts: 8, size: 1.3,
      art: { body: 'human', skin: '#8d8778', cloth: '#6f6a5e', weapon: 'axe', helm: 'knight', eye: '#ff1744', bulk: 1.35, height: 1.1 }
    },
    // Zona de penalización (misión diaria sin completar)
    ciempies: {
      name: 'Ciempiés del desierto', hp: 60, dmg: 8, atk: 0.8, range: 8, speed: 58, gold: 3, xp: 5, pts: 2, beast: true, size: 1.25,
      art: { body: 'centipede', skin: '#3d1509', belly: '#f0a850', legs: '#d9893a', eye: '#ffeb3b' }
    },
    ciempies_gigante: {
      name: 'Ciempiés gigante', hp: 600, dmg: 22, atk: 1.1, range: 12, speed: 30, armor: 0.2, gold: 30, xp: 40, pts: 12, beast: true, size: 1.7,
      art: { body: 'centipede', kind: 'giant', skin: '#26090a', belly: '#c0502a', legs: '#a8401c', accent: '#ff7043', eye: '#ff3d00' }
    },
    demonio_noble: {
      name: 'Demonio noble', hp: 360, dmg: 22, atk: 1.2, range: 10, speed: 34, armor: 0.25, gold: 16, xp: 22, pts: 9, size: 1.3,
      art: { body: 'human', skin: '#5a1a3a', cloth: '#1a0712', weapon: 'greatsword', helm: 'horns', accent: '#ff3d71', eye: '#ffd740', height: 1.15, bulk: 1.3 }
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
    kasaka: {
      name: 'Kasaka, la serpiente de colmillo azul', boss: true, hp: 950, dmg: 18, atk: 1.1, range: 14, speed: 34, venom: true,
      gold: 70, xp: 70, mana: 40, beast: true, size: 1.9,
      abilities: [
        { type: 'slam', every: 8, radius: 85, mult: 1.4, color: '#40c4ff', label: 'Coletazo' },
        { type: 'summon', every: 12, unit: 'serpiente', count: 2, label: 'Las crías salen del agua' }
      ],
      art: { body: 'serpent', kind: 'kasaka', skin: '#2a64c9', belly: '#a8d4ff', accent: '#40c4ff', eye: '#ffea00' }
    },
    comandante: {
      name: 'Igris, comandante de sangre', boss: true, hp: 1500, dmg: 30, atk: 0.8, range: 14, speed: 42, armor: 0.3, gold: 80, xp: 90, mana: 50, size: 1.4,
      abilities: [{ type: 'slam', every: 7, radius: 80, mult: 1.6, label: 'Tajo carmesí' }],
      art: { body: 'human', who: 'igris', skin: '#8d1c1c', cloth: '#5a0f0f', accent: '#ff1744', eye: '#ff5252', height: 1.1 }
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
      name: 'Kargalgan, gran chamán orco', boss: true, hp: 1700, dmg: 30, atk: 2.0, range: 210, speed: 26, ranged: true, proj: 'fireball', aoe: 70,
      gold: 140, xp: 150, mana: 60, size: 1.5,
      abilities: [{ type: 'summon', every: 14, unit: 'orco', count: 2, label: 'Invoca guerreros' }],
      art: { body: 'human', who: 'kargalgan', skin: '#3f6b2c', cloth: '#4a148c', accent: '#ff5722', eye: '#ffea00', height: 1.1 }
    },
    jefe_elfo: {
      name: 'Baruka, señor de los elfos de hielo', boss: true, hp: 2400, dmg: 34, atk: 0.7, range: 10, speed: 55, gold: 160, xp: 180, mana: 70, size: 1.4,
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
    },
    guiverno: {
      // Vuela: tus sombras cuerpo a cuerpo solo le alcanzan cuando baja a atacar. Caza a los que atacan a distancia.
      name: 'Guiverno del castillo', boss: true, fly: true, hunter: 520, hp: 2700, dmg: 28, atk: 1.1, range: 14, speed: 58,
      gold: 150, xp: 170, mana: 60, size: 1.75,
      abilities: [
        { type: 'slam', every: 9, radius: 90, mult: 1.3, color: '#ff6d00', label: 'Aliento de fuego' },
        { type: 'summon', every: 15, unit: 'sabueso', count: 2, label: 'Los sabuesos acuden' }
      ],
      art: { body: 'wyvern', skin: '#7a2636', cloth: '#9a3344', accent: '#ff8a3d', eye: '#ffd740' }
    },

    /* ---------- Jefes del Castillo del Demonio y del templo ----------
       strike: marca círculos en el suelo y, tras `warn` segundos, cae el golpe
       (rayo, mirada o magma). `hero: true` apunta primero a Jinwoo: hay que apartarse.
       anchor: no se mueve; aparece a esa distancia de la Puerta. */
    cerbero: {
      name: 'Cerbero, guardián de la entrada', boss: true, hp: 3000, dmg: 30, atk: 0.9, range: 12, speed: 60, armor: 0.15,
      gold: 150, xp: 170, mana: 60, beast: true, size: 2.0,
      abilities: [
        { type: 'slam', every: 7, radius: 95, mult: 1.3, color: '#ff6d00', label: 'Triple mordisco' },
        { type: 'summon', every: 13, unit: 'sabueso', count: 2, label: 'Aullido del infierno' },
        { type: 'frenzy', below: 0.4, label: 'Las tres cabezas rugen' }
      ],
      art: { body: 'beast', kind: 'wolf', heads: 3, fur: '#2b2230', eye: '#ff6d00', mane: true }
    },
    vulcan: {
      name: 'Vulcan, señor del fuego', boss: true, hp: 5000, dmg: 36, atk: 1.4, range: 16, speed: 30, armor: 0.2,
      gold: 400, xp: 380, mana: 90, size: 2.1,
      abilities: [
        { type: 'slam', every: 9, radius: 100, mult: 1.4, color: '#ff6d00', label: 'Puño de magma' },
        { type: 'strike', every: 9, count: 3, radius: 42, mult: 1.6, warn: 1.2, color: '#ff6d00', kind: 'meteor', label: 'Lluvia de magma' },
        { type: 'summon', every: 14, unit: 'sabueso', count: 3, label: 'Los sabuesos de Vulcan' }
      ],
      art: { body: 'human', skin: '#7a2412', cloth: '#2a0a06', weapon: 'greatsword', helm: 'horns', accent: '#ff6d00', eye: '#ffab00', bulk: 1.7, height: 1.15 }
    },
    baran: {
      name: 'Baran, el Rey Demonio', boss: true, hp: 7500, dmg: 42, atk: 1.0, range: 16, speed: 40, armor: 0.25,
      gold: 700, xp: 600, mana: 120, size: 1.9,
      abilities: [
        { type: 'strike', every: 6, count: 3, radius: 40, mult: 1.8, warn: 1.0, color: '#7fd8ff', kind: 'bolt', hero: true, label: 'Rayos del Rey Demonio' },
        { type: 'summon', every: 18, unit: 'demonio_noble', count: 1, label: 'La guardia del Rey' },
        { type: 'frenzy', below: 0.5, label: 'Ira del Rey Demonio' }
      ],
      art: { body: 'human', skin: '#4a2a5a', cloth: '#14081c', weapon: 'spear', helm: 'demonking', accent: '#7fd8ff', eye: '#7fd8ff', hair: '#e8e8f0', bulk: 1.3, height: 1.2, coat: true }
    },
    estatua_dios: {
      name: 'La Estatua del Dios', boss: true, anchor: 150, hp: 6500, dmg: 40, atk: 1.8, range: 30, speed: 0, armor: 0.3,
      gold: 600, xp: 520, mana: 100, size: 2.4,
      abilities: [
        { type: 'strike', every: 5, count: 2, radius: 38, mult: 1.6, warn: 1.1, color: '#ff1744', kind: 'beam', hero: true, label: 'Mirada del Dios' },
        { type: 'summon', every: 20, unit: 'estatua', count: 1, label: 'Las estatuas despiertan' },
        { type: 'frenzy', below: 0.35, label: 'La Estatua sonríe' }
      ],
      art: { body: 'statue', skin: '#9a9282', cloth: '#7d7566', eye: '#ff1744' }
    }
  };

  /* ---------- Cazadores aliados («llamada de ayuda») ----------
     Uno por batalla. Aparecen `dur` segundos, no se les puede atacar y su fuerza
     sale del daño de Jinwoo. gate: Puerta que hay que despejar para llamarlos. */
  const HUNTERS = {
    joohee: {
      name: 'Lee Joo-Hee', role: 'Sanadora', cd: 45, dur: 10, gate: 1,
      desc: 'Se queda detrás de Jinwoo y cura cada poco a Jinwoo y a las sombras que tiene cerca, y un poco a la Barrera.',
      art: { body: 'human', who: 'joohee', skin: '#f3dcc9', cloth: '#e9e4d6', weapon: 'staff', helm: 'longhair', hair: '#3a2a22', accent: '#7dffb0', eye: '#5b4636', bulk: 0.85, height: 1.04 }
    },
    jinho: {
      name: 'Yoo Jinho', role: 'Escudo de la Barrera', cd: 55, dur: 12, gate: 2,
      desc: 'Se planta delante de la Barrera con su escudo: la Barrera recibe un 70 % menos de daño y los enemigos sueltan el doble de oro mientras está.',
      art: { body: 'human', who: 'jinho', skin: '#f1d8c2', cloth: '#d9dde6', weapon: 'shield', helm: 'hair', hair: '#2a2118', accent: '#ffca28', eye: '#3b2e25', height: 1.1 }
    },
    yoonho: {
      name: 'Baek Yoonho', role: 'Bestia blanca', cd: 50, dur: 10, gate: 5,
      desc: 'Se transforma en un tigre blanco, carga por el carril tumbando y empujando a los enemigos y luego pelea con las garras.',
      art: { body: 'beast', kind: 'tiger', fur: '#eceff1', eye: '#ffd54f', stripes: '#263238' }
    },
    jongin: {
      name: 'Choi Jong-In', role: 'Lluvia de fuego', cd: 60, dur: 10, gate: 7,
      desc: 'Se queda atrás y hace caer bolas de fuego sobre los grupos de enemigos. Alcanza a los voladores.',
      art: { body: 'human', who: 'jongin', skin: '#f0d6c0', cloth: '#7f1d1d', weapon: 'staff', helm: 'hair', hair: '#1b1b1b', accent: '#ff6d00', eye: '#3b2e25', height: 1.13 }
    },
    haein: {
      name: 'Cha Hae-In', role: 'Espadachina', cd: 60, dur: 10, gate: 9,
      desc: 'Corre al frente y barre la línea con tajos de espada muy rápidos.',
      art: { body: 'human', who: 'haein', skin: '#f6e0cf', cloth: '#cfd8e3', weapon: 'sword', helm: 'longhair', hair: '#e6cf8a', accent: '#ffe082', eye: '#6d4c41', bulk: 0.9, height: 1.09 }
    }
  };
  const HUNTER_ORDER = ['joohee', 'jinho', 'yoonho', 'jongin', 'haein'];

  /* ---------- Armas de Jinwoo ----------
     Todas son cuerpo a cuerpo (las de distancia llegarán más adelante). Como en la
     serie: empieza a puñetazos, luego una daga y después las armas de los jefes.
     dmg: multiplica su daño · spd: multiplica el tiempo entre golpes (menos = más rápido)
     reach: alcance del golpe · blades: dagas que se dibujan (0 = puños, 2 = una en cada mano)
     poison: daño extra repartido en 3 s · chain: probabilidad de rayo · pierce: parte de la armadura que atraviesa
     open: cómo se consigue (gate: Puerta despejada · floor: piso del castillo · shop: se compra en la Tienda) */
  const WEAPONS = {
    punos: {
      name: 'Puños', desc: 'Sin arma: golpes rápidos pero flojos y muy cortos. Así empezó Jinwoo.',
      dmg: 0.72, spd: 0.8, reach: 8, blades: 0, edge: '#c9d3e6', icon: 'fist'
    },
    daga: {
      name: 'Daga de acero', desc: 'Una daga corriente de cazador. Golpea bastante más fuerte que los puños.',
      dmg: 1, reach: 12, blades: 1, edge: '#62d3ff', open: { gate: 1 }, src: 'Despeja la Puerta 1: el jefe goblin la suelta'
    },
    kasaka: {
      name: 'Colmillo de Kasaka', desc: '+15 % de daño. Cada golpe envenena: un 30 % más de daño durante 3 s.',
      dmg: 1.15, poison: 0.3, reach: 12, blades: 1, edge: '#3dffb5', open: { gate: 12 }, src: 'Vence a Kasaka en su Guarida (Puerta especial)'
    },
    matacaballeros: {
      name: 'Matacaballeros', desc: '+40 % de daño y atraviesa la mitad de la armadura de los enemigos.',
      dmg: 1.4, pierce: 0.5, reach: 13, blades: 1, edge: '#e8eef8', open: { shop: true }, price: 2200, req: 3,
      src: 'Se compra en la Tienda del Sistema (tras despejar la Puerta 3)'
    },
    baruka: {
      name: 'Daga de Baruka', desc: '+45 % de daño y golpes un 12 % más rápidos.',
      dmg: 1.45, spd: 0.88, reach: 12, blades: 1, edge: '#b3e5ff', open: { gate: 7 }, src: 'Vence a Baruka en la Puerta Roja: la tundra (Puerta 7)'
    },
    baran: {
      name: 'Dagas del Rey Demonio', desc: '+60 % de daño, una en cada mano. Uno de cada cuatro golpes suelta un rayo que salta a 2 enemigos cercanos.',
      dmg: 1.6, chain: 0.25, reach: 13, blades: 2, edge: '#9fd8ff', open: { floor: 20 }, src: 'Vence a Baran en el piso 20 del Castillo del Demonio'
    }
  };
  const WEAPON_ORDER = ['punos', 'daga', 'kasaka', 'matacaballeros', 'baruka', 'baran'];

  /* ---------- Tienda del Sistema ----------
     Pociones: se gastan en batalla (botones arriba a la izquierda), como mucho
     `perBattle` de cada una por batalla y con `cd` segundos entre una y otra.
     Equipo: una pieza por hueco; se compra una vez y se cambia cuando quieras.
     req: Puerta que hay que haber despejado para que salga a la venta.
     bonus: hp (vida) · hpPct · dmg · crit · cd (recargas) · mana · raise · gold · base · beast · boss */
  const POTIONS = {
    vida: { name: 'Poción de vida', desc: 'Cura al instante el 40 % de la vida de Jinwoo.', price: 60, max: 9, perBattle: 3, cd: 8, color: '#ff4d6d', key: 'Z' },
    mana: { name: 'Poción de maná', desc: '+40 de maná al instante para invocar sombras.', price: 90, max: 9, perBattle: 3, cd: 8, color: '#40b8ff', key: 'X' }
  };
  const POTION_ORDER = ['vida', 'mana'];
  const EQUIP_SLOTS = ['cuerpo', 'anillo', 'colgante'];
  const SLOT_NAMES = { cuerpo: 'Armadura', anillo: 'Anillo', colgante: 'Colgante' };
  const SLOT_ICONS = { cuerpo: 'armor', anillo: 'ring', colgante: 'amulet' };
  const GEAR = {
    chaleco:      { slot: 'cuerpo', name: 'Chaleco de cazador', desc: '+40 de vida y −3 % de daño recibido.', price: 250, req: 1, bonus: { hp: 40, armor: 0.03 } },
    escamas:      { slot: 'cuerpo', name: 'Cota de escamas', desc: '+110 de vida y −6 % de daño recibido.', price: 1400, req: 4, bonus: { hp: 110, armor: 0.06 } },
    caballero:    { slot: 'cuerpo', name: 'Armadura de caballero negro', desc: '+240 de vida, otro 5 % más y −10 % de daño recibido.', price: 5200, req: 8, bonus: { hp: 240, hpPct: 0.05, armor: 0.1 } },
    anillo_fuerza: { slot: 'anillo', name: 'Anillo de fuerza', desc: '+8 % de daño.', price: 450, req: 2, bonus: { dmg: 0.08 } },
    anillo_rubi:  { slot: 'anillo', name: 'Anillo de rubí rojo', desc: '+16 % de daño.', price: 2600, req: 6, bonus: { dmg: 0.16 } },
    anillo_abismo: { slot: 'anillo', name: 'Anillo del abismo', desc: '+25 % de daño y +4 % de crítico.', price: 7500, req: 9, bonus: { dmg: 0.25, crit: 0.04 } },
    colgante_cristal: { slot: 'colgante', name: 'Colgante de cristal', desc: '+12 % de maná por segundo.', price: 600, req: 3, bonus: { mana: 0.12 } },
    colgante_arena: { slot: 'colgante', name: 'Colgante de arena negra', desc: '−10 % de tiempo de recarga de las habilidades.', price: 3000, req: 7, bonus: { cd: 0.1 } },
    colgante_rey: { slot: 'colgante', name: 'Colgante del Rey', desc: '+20 % de maná por segundo y −8 % de recargas.', price: 8000, req: 10, bonus: { mana: 0.2, cd: 0.08 } }
  };
  const GEAR_ORDER = ['chaleco', 'escamas', 'caballero', 'anillo_fuerza', 'anillo_rubi', 'anillo_abismo', 'colgante_cristal', 'colgante_arena', 'colgante_rey'];

  /* ---------- Logros y títulos ----------
     Cada logro da un título. En la Ventana de estado se lleva puesto uno y da su
     ventaja. stat(s): progreso a partir de la partida guardada; goal: la cifra. */
  function huntSum(s, list) { return list.reduce(function (n, k) { return n + ((s.hunt && s.hunt[k]) || 0); }, 0); }
  function clearedGate(s, id) { const r = s.levels && s.levels[id]; return !!(r && r.clears > 0); }
  const TITLES = {
    jugador:    { name: 'El Jugador', goal: 1, how: 'Despeja la Puerta 1', perk: '+5 % de oro', bonus: { gold: 0.05 },
      stat: function (s) { return clearedGate(s, 1) ? 1 : 0; } },
    lobos:      { name: 'Cazador de lobos', goal: 150, how: 'Abate lobos', perk: '+12 % de daño contra bestias', bonus: { beast: 0.12 },
      stat: function (s) { return huntSum(s, ['lobo', 'lobo_alfa']); } },
    adversidad: { name: 'El que superó la adversidad', goal: 1, how: 'Supera la Zona de penalización', perk: '+8 % de vida', bonus: { hpPct: 0.08 },
      stat: function (s) { return s.stats.penalties || 0; } },
    constancia: { name: 'Constancia del Jugador', goal: 7, how: 'Completa misiones diarias', perk: '−6 % de recargas', bonus: { cd: 0.06 },
      stat: function (s) { return s.stats.dailies || 0; } },
    general:    { name: 'General de las sombras', goal: 1000, how: 'Invoca sombras', perk: '+8 % de maná por segundo', bonus: { mana: 0.08 },
      stat: function (s) { return s.stats.summons || 0; } },
    alzador:    { name: 'El que alza a los caídos', goal: 300, how: 'Alza sombras con ¡Levántate!', perk: '+1 sombra con ¡Levántate!', bonus: { raise: 1 },
      stat: function (s) { return s.stats.raised || 0; } },
    demonios:   { name: 'Cazador de demonios', goal: 400, how: 'Abate demonios del castillo', perk: '+8 % de daño', bonus: { dmg: 0.08 },
      stat: function (s) { return huntSum(s, ['demonio', 'brujo', 'sabueso', 'demonio_noble']); } },
    jefes:      { name: 'Verdugo de jefes', goal: 30, how: 'Vence a jefes', perk: '+15 % de daño contra jefes', bonus: { boss: 0.15 },
      stat: function (s) { return s.stats.bosses || 0; } },
    castillo:   { name: 'Señor del castillo', goal: 15, how: 'Llega al piso 15 del Castillo del Demonio', perk: '+15 % de vida de la Barrera', bonus: { base: 0.15 },
      stat: function (s) { return (s.castle && s.castle.best) || 0; } },
    hormigas:   { name: 'Exterminador', goal: 600, how: 'Abate hormigas', perk: '+4 % de crítico', bonus: { crit: 0.04 },
      stat: function (s) { return huntSum(s, ['hormiga']); } }
  };
  const TITLE_ORDER = ['jugador', 'lobos', 'adversidad', 'constancia', 'general', 'alzador', 'demonios', 'jefes', 'castillo', 'hormigas'];

  /** Ventajas del equipo y del título que lleva puestos la partida `save`. */
  const NO_MODS = { hp: 0, hpPct: 0, armor: 0, dmg: 0, crit: 0, cd: 0, mana: 0, raise: 0, gold: 0, base: 0, beast: 0, boss: 0 };
  function saveMods(save) {
    const m = Object.assign({}, NO_MODS);
    const add = function (b) { if (b) for (const k in b) if (k in m) m[k] += b[k]; };
    const eq = save && save.shop && save.shop.equip;
    if (eq) EQUIP_SLOTS.forEach(function (sl) { const it = GEAR[eq[sl]]; if (it) add(it.bonus); });
    const t = save && save.titles && TITLES[save.titles.on];
    if (t) add(t.bonus);
    return m;
  }

  /* ---------- Habilidades del cazador (solo recarga, sin coste) ----------
     Jinwoo pelea de cerca; solo hace daño a distancia con dos habilidades que
     se ganan como en la serie: la Mano del Gobernante (al vencer a Igris) y el
     Orbe de la Avaricia (sangre de Vulcan, piso 10 del castillo).
     Los arcos y las flechas son solo de sus sombras.
     (El id «dagas» se conserva para no romper las partidas guardadas.) */
  const SKILLS = {
    dagas: {
      name: 'Mutilación', icon: 'slashes', cd: 7,
      desc: 'Ráfaga de 5 golpes a lo que tengas justo delante: 70 % de tu daño cada uno (350 % en total), hasta 3 enemigos.'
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
      desc: 'Una fuerza invisible empuja hacia atrás a los enemigos que tienes cerca, delante, y les hace 150 % de daño.'
    },
    mano: {
      name: 'Mano del Gobernante', icon: 'throw', cd: 9,
      desc: 'Con telequinesis, lanzas tu daga a los 3 enemigos más cercanos que tengas delante (hasta media pantalla): 140 % de daño cada una, y vuelve sola a tu mano. Con dos dagas, lanzas las dos. Necesitas llevar una daga.'
    },
    orbe: {
      name: 'Orbe de la Avaricia', icon: 'orb', cd: 16,
      desc: 'Disparas una esfera de maná rojo que estalla en el grupo de enemigos más cercano que tengas delante: 260 % de daño en área. Mientras tengas el Orbe, tus sombras se vuelven moradas y pegan un 10 % más.'
    }
  };
  const SKILL_ORDER = ['dagas', 'embestida', 'levantate', 'mano', 'sed', 'intercambio', 'autoridad', 'orbe'];

  /* ---------- Colores de las sombras ----------
     Azul oscuro al principio; moradas al conseguir el Orbe de la Avaricia
     (como en la serie, el poder de Jinwoo crece). Lo usan battle.js y render.js. */
  const SHADE = {
    blue: {
      main: '#3f74ff', light: '#7fa6ff', deep: '#2448c9', spark: '#a9c4ff', smoke1: '#0f1d40', smoke2: '#3456d6',
      glow: '#2f5bd9', ground: 'rgba(60, 110, 255, 0.28)', bar: '#5b8cff', pillarU: '#4f7dff', pillar: '#3358e0', arrow: '#b0c8ff',
      skin: '#101a36', cloth: '#0a1126', cloth2: '#0c1530', metal: '#1c2c58', rim: '#4f86ff', eye: '#7fdcff', wood: '#15213f', hair: '#070c1a', belly: '#1c2c58'
    },
    purple: {
      main: '#9b6bff', light: '#b388ff', deep: '#7c4dff', spark: '#b49bff', smoke1: '#2a1d4d', smoke2: '#6f4cff',
      glow: '#5b3fd9', ground: 'rgba(110, 70, 255, 0.28)', bar: '#9b6bff', pillarU: '#9b6bff', pillar: '#6f5cff', arrow: '#c3b0ff',
      skin: '#1a1434', cloth: '#0e0b1e', cloth2: '#120e26', metal: '#2c2452', rim: '#8f6bff', eye: '#7fdcff', wood: '#231c40', hair: '#0b0a18', belly: '#2c2452'
    }
  };
  function shade(orb) { return orb ? SHADE.purple : SHADE.blue; }

  /* ---------- Escenarios ---------- */
  const THEMES = {
    cave:   { sky: ['#07080f', '#171230'], far: '#120f24', mid: '#1c1733', ground: ['#241d33', '#120e1c'], edge: '#3b3052', deco: 'cave', accent: '#6f5cff' },
    forest: { sky: ['#050d10', '#0f2a2a'], far: '#0b1f20', mid: '#0f2925', ground: ['#1b281f', '#0c140f'], edge: '#2d4532', deco: 'forest', accent: '#4dd0a1' },
    temple: { sky: ['#0d0707', '#2a1212'], far: '#211010', mid: '#2e1717', ground: ['#2b2222', '#140f0f'], edge: '#4a3838', deco: 'temple', accent: '#ff5252' },
    camp:   { sky: ['#0f0805', '#3a1a0d'], far: '#22120a', mid: '#2e180c', ground: ['#2c2016', '#140e09'], edge: '#4a3826', deco: 'camp', accent: '#ff9100' },
    ice:    { sky: ['#06101c', '#1d3550'], far: '#1a3048', mid: '#26445f', ground: ['#9fb9cc', '#4d6577'], edge: '#e3f2ff', deco: 'ice', accent: '#80d8ff' },
    hive:   { sky: ['#0d0804', '#2c1a0b'], far: '#1e1208', mid: '#2a190b', ground: ['#2f2111', '#150e07'], edge: '#4d3518', deco: 'hive', accent: '#ffb300' },
    castle: { sky: ['#0a0610', '#2b0d1e'], far: '#1a0a17', mid: '#26101f', ground: ['#2b1f26', '#120b10'], edge: '#4a3140', deco: 'castle', accent: '#ff3d71' },
    lair:   { sky: ['#03101a', '#0b2d3a'], far: '#082028', mid: '#0c2c33', ground: ['#16302f', '#0a1716'], edge: '#2a5552', deco: 'cave', accent: '#40c4ff' },
    cartenon: { sky: ['#0a0705', '#241a10'], far: '#1c140c', mid: '#2a1e12', ground: ['#3a3024', '#1a140e'], edge: '#5c4c38', deco: 'temple', accent: '#ff1744' },
    desert: { sky: ['#1c0904', '#6a2a0c'], far: '#3e1a0a', mid: '#5a2c12', ground: ['#7a4a26', '#33200f'], edge: '#9a6a3a', deco: 'desert', accent: '#ff9100' }
  };

  /* ---------- Puertas (niveles) ----------
     waves: oleadas · budget: puntos de la primera oleada · growth: ×por oleada
     pool: [[enemigo, peso]] · mult: multiplica vida y daño de los normales
     reward: oro al despejarla (la mitad al repetirla)
     unlock: lo que concede al despejarla por primera vez
     extract: sombra que se puede extraer del jefe
     special + req: Puerta especial fuera de la numeración, que se abre al despejar la Puerta req
     Los cazadores aliados se desbloquean con la Puerta que dice HUNTERS[id].gate. */
  const LEVELS = [
    { id: 1, rank: 'E', name: 'Cueva de los goblins', theme: 'cave', waves: 3, budget: 8, growth: 1.4, mult: 1,
      pool: [['goblin', 5], ['goblin_arq', 1]], boss: 'jefe_goblin', reward: 60, unlock: { unit: 'arquero', weapon: 'daga' },
      desc: 'Una Puerta de rango E. Perfecta para empezar a cazar. Jinwoo entra a puñetazos: el jefe goblin lleva una daga.' },
    { id: 2, rank: 'E', name: 'Guarida de lobos', theme: 'forest', waves: 4, budget: 10, growth: 1.35, mult: 1.05,
      pool: [['goblin', 4], ['goblin_arq', 2], ['lobo', 3]], boss: 'lobo_alfa', reward: 80, unlock: { unit: 'lancero' },
      desc: 'Lobos de colmillo de acero. Rápidos: no dejes que lleguen a la Barrera.' },
    { id: 12, special: true, req: 2, rank: 'D', name: 'Guarida de Kasaka', theme: 'lair', waves: 4, budget: 11, growth: 1.32, mult: 1.08,
      pool: [['serpiente', 4], ['goblin', 2], ['goblin_arq', 1]], boss: 'kasaka', reward: 110, unlock: { weapon: 'kasaka' },
      desc: 'Una Puerta especial bajo agua estancada. La serpiente Kasaka guarda un colmillo venenoso: si la vences, será tu nueva daga.' },
    { id: 3, rank: 'D', name: 'Templo de la prueba', theme: 'temple', waves: 4, budget: 13, growth: 1.3, mult: 1.1,
      pool: [['caballero', 2], ['goblin', 2], ['goblin_arq', 2]], boss: 'comandante', reward: 120,
      unlock: { skill: ['levantate', 'mano'], cls: 'Nigromante' }, extract: 'igris',
      desc: 'Unas estatuas vigilan el templo. Al fondo espera un caballero de armadura roja. Si lo vences, el Sistema te dará la Mano del Gobernante.' },
    { id: 4, rank: 'D', name: 'Mina abandonada', theme: 'cave', waves: 5, budget: 15, growth: 1.28, mult: 1.15,
      pool: [['goblin', 3], ['hobgoblin', 2], ['goblin_arq', 2], ['lobo', 1]], boss: 'guardian', reward: 150, extract: 'iron',
      desc: 'Hobgoblins en los túneles y un guardián que no se mueve de la salida.' },
    { id: 5, rank: 'C', name: 'Bosque de los orcos', theme: 'forest', waves: 5, budget: 19, growth: 1.25, mult: 1.25,
      pool: [['orco', 3], ['lobo', 2], ['goblin_arq', 2]], boss: 'jefe_orco', reward: 200, unlock: { skill: 'sed' },
      desc: 'Los orcos golpean fuerte. Coloca tanques delante.' },
    { id: 6, rank: 'C', name: 'Campamento de guerra', theme: 'camp', waves: 5, budget: 23, growth: 1.25, mult: 1.35,
      pool: [['orco', 3], ['orco_chaman', 1], ['hobgoblin', 2]], boss: 'gran_chaman', reward: 250, extract: 'tusk',
      desc: 'Chamanes con fuego desde atrás. Busca la forma de llegar hasta ellos.' },
    { id: 11, special: true, req: 6, rank: 'B', name: 'Castillo del Demonio', theme: 'castle', waves: 5, budget: 26, growth: 1.22, mult: 1.5,
      pool: [['demonio', 3], ['brujo', 1.5], ['sabueso', 2]], boss: 'guiverno', reward: 300, extract: 'kaisel',
      desc: 'Una Puerta especial. Sobre las murallas vuela un guiverno que caza a tus arqueros: solo baja para morder. Protege la retaguardia. Al despejarla se abren los pisos del castillo.' },
    { id: 7, rank: 'B', name: 'Puerta Roja: la tundra', theme: 'ice', red: true, waves: 5, budget: 27, growth: 1.22, mult: 1.5,
      pool: [['elfo_hielo', 2], ['oso_hielo', 1], ['lobo', 3]], boss: 'jefe_elfo', reward: 320, unlock: { skill: 'intercambio', weapon: 'baruka' },
      desc: 'Una Puerta Roja: no hay salida hasta acabar con todo. Elfos con arcos de hielo. Baruka guarda una daga muy rápida.' },
    { id: 8, rank: 'B', name: 'Puerta Roja: la guarida', theme: 'ice', red: true, waves: 6, budget: 28, growth: 1.2, mult: 1.45,
      pool: [['oso_hielo', 1.5], ['elfo_hielo', 2], ['lobo', 2]], boss: 'oso_colosal', reward: 400, extract: 'tank',
      desc: 'El rugido de algo enorme hace temblar el hielo.' },
    { id: 9, rank: 'A', name: 'Nido de hormigas', theme: 'hive', waves: 6, budget: 32, growth: 1.2, mult: 1.6,
      pool: [['hormiga', 4], ['orco_chaman', 1]], boss: 'reina_hormiga', reward: 500, unlock: { skill: 'autoridad' },
      desc: 'Miles de hormigas soldado. La reina no deja de poner huevos.' },
    { id: 13, special: true, req: 9, rank: 'S', name: 'Templo de Cartenon', theme: 'cartenon', waves: 5, budget: 30, growth: 1.2, mult: 1.6,
      pool: [['estatua', 2], ['caballero', 2], ['goblin_arq', 1]], boss: 'estatua_dios', reward: 700,
      desc: 'Una Puerta especial que se cierra a tu espalda. La Estatua del Dios no se mueve, pero dispara rayos por los ojos: aparta a Jinwoo de los círculos rojos.' },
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
    // Dibujo propio en people.js: de perfil, proporciones reales, ropa según la clase, ojo con estela y el arma que lleve.
    art: { body: 'jinwoo', skin: '#f2dcc8', cloth: '#181c2c', eye: '#4fc8ff', height: 1.15 },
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

  /* ---------- Aspecto de Jinwoo según su clase ----------
     e: rango E (chaqueta, sin aura) · nigro: Nigromante (abrigo y estela azul)
     monarca: Monarca de las Sombras (abrigo con armadura, ojos morados, aura grande) */
  const LOOKS = {
    e: { cloth: '#3a4357', eye: '#a9b8d0' },
    nigro: { cloth: '#181c2c', eye: '#4fc8ff' },
    monarca: { cloth: '#120f1f', eye: '#c27bff' }
  };
  function heroLook(cls) { return cls === 'Monarca de las Sombras' ? 'monarca' : cls ? 'nigro' : 'e'; }
  const heroArtCache = {};
  /** Dibujo de Jinwoo con su aspecto actual (clase) y su arma. Siempre el mismo objeto por combinación. */
  function heroArt(hero, weaponId) {
    const look = heroLook(hero && hero.cls);
    const w = WEAPONS[weaponId] ? weaponId : 'punos';
    const key = look + '|' + w;
    if (!heroArtCache[key]) heroArtCache[key] = Object.assign({}, HERO.art, LOOKS[look], { look: look, edge: WEAPONS[w].edge, blade: w, blades: WEAPONS[w].blades });
    return heroArtCache[key];
  }

  /** XP para pasar del nivel lv al siguiente. */
  function xpNeed(lv) { return Math.round(40 * Math.pow(lv, 1.45) + 20); }

  /**
   * Estadísticas derivadas del cazador a partir de su nivel, sus puntos, su arma
   * y las ventajas de su equipo y su título (`mods`, ver saveMods).
   */
  function heroStats(h, weaponId, mods) {
    const s = h.stats, lv = h.level, m = mods || NO_MODS;
    const over = function (k) { return Math.max(0, s[k] - 10); };
    const w = WEAPONS[weaponId] || WEAPONS.punos;
    return {
      maxHp: Math.round((140 + s.vit * 12 + lv * 8 + m.hp) * (1 + m.hpPct)),
      regen: 0.02 + s.vit * 0.001,                 // fracción de vida por segundo fuera de combate
      armor: 0.15 + m.armor,                       // pelea en primera línea: recibe menos daño
      dmg: (6 + s.str * 1.1 + lv * 0.6) * w.dmg * (1 + m.dmg),
      atkInt: 0.7 * (w.spd || 1) / (1 + over('agi') * 0.025),
      reach: w.reach || 12,
      pierce: w.pierce || 0,
      speed: 100 + s.agi * 2,
      crit: Math.min(0.6, 0.05 + over('per') * 0.01 + m.crit),
      critMult: 1.8,
      pickup: 34 + over('per') * 2,
      cdMult: Math.max(0.55, (1 - over('int') * 0.01) * (1 - m.cd)),
      manaMult: (1 + over('int') * 0.015) * (1 + m.mana),
      raiseMax: 2 + Math.floor(s.int / 8) + m.raise,
      gold: m.gold, base: m.base, vsBeast: m.beast, vsBoss: m.boss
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

  /* ---------- Pisos del Castillo del Demonio ----------
     Modo sin fin: se abre al despejar la Puerta especial 11 y se sube piso a piso.
     Id de cada piso = FLOOR_BASE + n. Piso 1: Cerbero; cada 10: Vulcan o Baran;
     cada 5: el guiverno o Cerbero, más fuertes cuanto más alto. */
  const FLOOR_BASE = 1000, CASTLE_GATE = 11;
  const floorCache = {};
  function castleFloor(n) {
    if (floorCache[n]) return floorCache[n];
    let boss = null, bm = 1, bonus = 0;
    if (n === 1) boss = 'cerbero';
    else if (n % 10 === 0) { boss = (n / 10) % 2 ? 'vulcan' : 'baran'; bm = 1 + Math.max(0, n - 20) / 20; bonus = boss === 'vulcan' ? 300 : 500; }
    else if (n % 5 === 0) { boss = (n / 5) % 4 === 1 ? 'guiverno' : 'cerbero'; bm = 1 + n / 25; }
    const pool = [['demonio', 3], ['brujo', 1.5], ['sabueso', 2]];
    if (n >= 4) pool.push(['demonio_noble', n >= 16 ? 0.9 : 0.5]);
    const desc = n === 1 ? 'La entrada del castillo. Cerbero no deja pasar a nadie.'
      : boss === 'vulcan' ? 'El salón de Vulcan: puños de magma y lluvia de fuego. Aparta a Jinwoo de los círculos naranjas.' + (n === 10 ? ' Su sangre, convertida en piedra, es el Orbe de la Avaricia.' : '')
      : boss === 'baran' ? 'El trono del Rey Demonio. Baran lanza rayos sobre Jinwoo: muévete en cuanto veas los círculos azules.' + (n === 20 ? ' Si lo vences, sus dagas serán tuyas.' : '')
      : boss ? 'Un piso con guardián. Cuanto más subes, más fuertes son.'
      : 'Demonios en cada pasillo. Cuanto más subes, más fuertes son.';
    const L = {
      id: FLOOR_BASE + n, floor: n, special: true, rank: n < 5 ? 'B' : n < 10 ? 'A' : 'S', name: 'Castillo del Demonio', theme: 'castle',
      // Los pisos con guardián no llevan oleada extra: el jefe ya es la prueba
      waves: 3, budget: (22 + n * 1.6) * (boss ? 0.85 : 1), growth: 1.2, mult: 1.4 + n * 0.045, bossMult: bm,
      pool: pool, boss: boss, reward: Math.round(60 + n * 15) + bonus, desc: desc,
      unlock: n === 20 ? { weapon: 'baran' } : n === 10 ? { skill: 'orbe' } : null
    };
    floorCache[n] = L;
    return L;
  }

  /* ---------- Portal de las oleadas infinitas ----------
     Se abre al despejar la Puerta 3. Oleadas sin fin para ver cuántas aguantas:
     cada tanda de 3 trae los enemigos de un portal (en orden) y la 3.ª, su jefe;
     cada 10, un gran jefe como broche (Cerbero, Baruka, la Estatua del Dios,
     Vulcan y Baran, por turnos). La 7 y la 13 no están en la rueda porque sus
     jefes ya salen como broche. La dificultad sube con cada oleada. */
  const ENDLESS_ID = 800;
  const ENDLESS = {
    order: [1, 2, 12, 3, 4, 5, 6, 11, 8, 9, 10],
    finale: [
      { boss: 'cerbero', theme: 'castle', home: 1.45, pool: [['demonio', 3], ['sabueso', 2]] },
      { boss: 'jefe_elfo', theme: 'ice', home: 1.5, pool: [['elfo_hielo', 2], ['oso_hielo', 1], ['lobo', 3]] },
      { boss: 'estatua_dios', theme: 'cartenon', home: 1.6, pool: [['estatua', 2], ['caballero', 2], ['goblin_arq', 1]] },
      { boss: 'vulcan', theme: 'castle', home: 1.85, pool: [['demonio', 3], ['brujo', 1.5], ['demonio_noble', 0.5]] },
      { boss: 'baran', theme: 'castle', home: 2.3, pool: [['demonio', 3], ['brujo', 1.5], ['demonio_noble', 0.9]] }
    ],
    budget: function (n) { return 8 + n * 1.6; },               // puntos de enemigos de la oleada n
    mult: function (n) { return 0.85 + n * 0.045; },            // vida y daño de los enemigos normales
    /** Oro extra al acabar según las oleadas superadas. */
    bonus: function (w) { return Math.round(12 * w + 0.6 * w * w); }
  };
  const endlessLevel = {
    id: ENDLESS_ID, endless: true, special: true, req: 3, rank: '∞', name: 'Portal de las oleadas infinitas', theme: 'cave',
    waves: 0, budget: 0, growth: 1, mult: 1, pool: [['goblin', 1]], boss: null, reward: 0,
    desc: 'Oleadas sin fin para ver cuántas aguantas. Cada 3 oleadas cambian el portal y sus enemigos, y la tercera trae a su jefe; cada 10 sale un gran jefe: Cerbero, Baruka, la Estatua del Dios, Vulcan o Baran. Al acabar ganas oro según las oleadas superadas.'
  };

  /* ---------- Misión diaria del Sistema ----------
     Tres tareas al día, elegidas con el día como semilla. La primera siempre es
     abatir enemigos (las «flexiones» del Sistema). P = Puertas normales
     despejadas (0–10): las cifras suben con el progreso. need: lo que hace falta
     para que la tarea pueda salir. Se abre al despejar la Puerta 1. */
  const DAILY_TITLE = 'Prepárate para ser más fuerte';
  const DAILY_TASKS = {
    kills:   { label: 'Abate enemigos', goal: function (P) { return 60 + P * 10; } },
    summons: { label: 'Invoca sombras', goal: function (P) { return 25 + P * 3; } },
    skills:  { label: 'Usa tus habilidades', goal: function (P) { return 8 + P; } },
    wins:    { label: 'Despeja Puertas o pisos', goal: function () { return 2; } },
    stars:   { label: 'Gana una batalla con 3 estrellas', goal: function () { return 1; } },
    boss:    { label: 'Vence a jefes', goal: function (P) { return P >= 6 ? 2 : 1; } },
    raised:  { label: 'Alza sombras con ¡Levántate!', goal: function (P) { return 5 + P; }, need: 'levantate' },
    ally:    { label: 'Llama a tu cazador aliado', goal: function () { return 3; }, need: 'hunter' },
    floor:   { label: 'Supera pisos del castillo', goal: function () { return 1; }, need: 'floors' }
  };
  const DAILY_ORDER = ['kills', 'summons', 'skills', 'wins', 'stars', 'boss', 'raised', 'ally', 'floor'];
  /** Recompensa de la misión completa (más una caja aleatoria que decide store.js). */
  function dailyReward(P) { return { gold: 80 + P * 30, points: 3 }; }

  /* Zona de penalización: si un día no completas la misión, al siguiente
     aparece esta batalla de supervivencia (opcional, con premio si aguantas).
     id = PENALTY_BASE + 1 + P, para que su dificultad vaya con tu progreso. */
  const PENALTY_BASE = 900;
  const penaltyCache = {};
  function penaltyZone(P) {
    P = Math.max(0, Math.min(10, P | 0));
    if (penaltyCache[P]) return penaltyCache[P];
    const L = {
      id: PENALTY_BASE + 1 + P, penalty: true, special: true, rank: P < 3 ? 'D' : P < 6 ? 'C' : P < 9 ? 'B' : 'A',
      name: 'Zona de penalización', theme: 'desert', survive: 120, waves: 1, budget: 0, growth: 1,
      // Equilibrado 0.1.5 con el bot: ~3 de cada 4 intentos aguantan, casi siempre por los pelos
      mult: 0.65 + P * 0.12, pool: [['ciempies', 1]], elite: 'ciempies_gigante', boss: null,
      // ritmo: un grupo cada `every` s (baja 1 s cada `ramp` s hasta `min`), +1 ciempiés
      // por grupo cada `group` s; gigante a los `eliteFirst` s y luego cada `eliteEvery` (hasta `eliteMin`)
      spawn: { every: 3.5, min: 1.3, ramp: 55, group: 45, eliteFirst: 18, eliteEvery: 22, eliteMin: 10, cap: 26 },
      reward: 100 + P * 25, points: 1,
      desc: 'Castigo por no completar ayer la misión diaria: el Sistema te ha enviado a un desierto lleno de ciempiés. Aguanta 2 minutos sin que caigan Jinwoo ni la Barrera.'
    };
    penaltyCache[P] = L;
    return L;
  }

  function level(id) {
    if (id > FLOOR_BASE) return castleFloor(id - FLOOR_BASE);
    if (id > PENALTY_BASE && id <= PENALTY_BASE + 11) return penaltyZone(id - PENALTY_BASE - 1);
    if (id === ENDLESS_ID) return endlessLevel;
    return LEVELS.find(function (l) { return l.id === id; });
  }
  /** "Puerta 3", "Puerta especial", "Piso 7", "Penalización" o "Portal infinito". */
  function gateLabel(L) {
    return L.penalty ? 'Penalización' : L.endless ? 'Portal infinito' : L.floor ? 'Piso ' + L.floor : L.special ? 'Puerta especial' : 'Puerta ' + L.id;
  }
  /** Puerta que hay que despejar antes (0 = ninguna). */
  function gateReq(L) { return L.req || L.id - 1; }
  /** Puertas que se abren al despejar la Puerta id. */
  function gatesOpenedBy(id) { return LEVELS.filter(function (l) { return gateReq(l) === id; }); }

  /** Cómo se consigue cada sombra (para enseñarlo en Sombras). `hunt`: bajas guardadas por tipo. */
  function unitSource(id, hunt) {
    if (id === 'soldado') return 'Disponible desde el inicio';
    const hu = UNITS[id].hunt;
    if (hu) {
      const have = Math.min(hu.n, (hunt && hunt[hu.foe]) || 0);
      return 'Abate ' + hu.n + ' ' + hu.label + ' (' + have + '/' + hu.n + ')';
    }
    for (let i = 0; i < LEVELS.length; i++) {
      const L = LEVELS[i];
      if (L.extract === id) return L.special ? 'Extráela del jefe del ' + L.name : 'Extráela del jefe de la Puerta ' + L.id;
      if (L.unlock && L.unlock.unit === id) return 'Despeja la ' + gateLabel(L);
    }
    return '';
  }
  function skillSource(id) {
    if (id === 'dagas' || id === 'embestida') return 'Disponible desde el inicio';
    if (id === 'orbe') return 'Vence a Vulcan en el piso 10 del castillo';
    if (id === 'mano') return 'Vence a Igris en la Puerta 3';
    for (let i = 0; i < LEVELS.length; i++) {
      if (LEVELS[i].unlock && [].concat(LEVELS[i].unlock.skill).indexOf(id) >= 0) return 'Despeja la ' + gateLabel(LEVELS[i]);
    }
    return '';
  }

  function hunterSource(id) { return 'Despeja la Puerta ' + HUNTERS[id].gate; }

  /* ---------- Novedades (apartado del título) ----------
     La más nueva arriba. Al subir de versión, añade aquí su entrada: la primera
     debe coincidir con VERSION de utils.js (si no, la consola avisa). */
  const CHANGELOG = [
    {
      v: '0.2.0', date: '2026-12-14', title: 'Jinwoo como en el anime, Códice y monstruos nuevos',
      items: [
        'Retrato nuevo de Jinwoo en los diálogos, hecho a partir del anime: pelo negro abundante con mechones gruesos en punta sobre la frente y entre los ojos, ojos rasgados que brillan en la sombra del flequillo, cara larga con la mandíbula en V y cuello largo y ancho con los tendones marcados.',
        'Jinwoo en batalla: piernas más largas y cabeza más pequeña (unas 8 cabezas), pecho ancho en V con hombros marcados, más volumen de pelo con el flequillo sobre el ojo y el abrigo abierto hasta la rodilla con la camiseta clara debajo.',
        'Ataques de Jinwoo: lleva las dagas del revés, como en el anime. Cada tercer golpe es un remate: gira sobre sí mismo con un anillo de luz y acaba con un barrido largo (con dos dagas, un tajo en cruz). Al embestir deja una estela de sombra más larga.',
        'Códice: nuevo botón en la pantalla de inicio con las fichas de sombras, enemigos, jefes y cazadores que has visto: su dibujo, sus cifras, sus habilidades y dónde salen. Lo que aún no has visto aparece como una silueta con una pista.',
        'Goblins, orcos, elfos, caballeros, demonios, el rey hormiga, Vulcan, Baran y los soldados de tu ejército de sombras se dibujan ahora con el mismo esqueleto que Jinwoo e Igris: goblins cabezones de orejas enormes, orcos con colmillos, elfos de pelo plateado, demonios con cuernos, y lanzas, arcos, hachas y mazas que se mueven de verdad.',
        'Cazadores: retratos con más acabado (mechones con volumen, brillo del pelo, sombra del flequillo en la frente, luz de contorno y cuello con sombra).',
        'Con mucha gente en pantalla, la tropa se dibuja con algo menos de detalle para que la batalla no se trabe (Jinwoo, los jefes y los cazadores siempre con todo).'
      ]
    },
    {
      v: '0.1.9', date: '2026-12-14', title: 'Cámara más cerca y un Jinwoo más fiel al anime',
      items: [
        'Cámara más cerca en las batallas: los personajes se ven más grandes y claros. Se puede cambiar en Ajustes → Cámara en batalla (Cerca, Media o Lejos, que es la de antes).',
        'Jinwoo redibujado: flequillo negro desordenado que tapa la frente y cae hasta las cejas (con un mechón entre los ojos), cara más fina con la barbilla en punta y ojos rasgados en los que se ve el iris brillar, azul o morado.',
        'Postura nueva de Jinwoo: erguido y tranquilo, con la daga baja apuntando al frente (con dos dagas, la de atrás del revés). Al correr ya no va tan agachado y la estela de los ojos solo sale al moverse o atacar.',
        'Los cazadores aliados miden lo mismo que Jinwoo: Cha Hae-In y Lee Joo-Hee ya no son mucho más pequeñas.',
        'Extracción: al pulsar «¡Levántate!» se cierra el aviso y la sombra sale del suelo en la propia escena, mirando a Jinwoo; después llega su diálogo.',
        'Retratos de los diálogos: arreglado el flequillo de todos los personajes (se veía la frente a rayas entre los mechones).'
      ]
    },
    {
      v: '0.1.8', date: '2026-12-13', title: 'Mano del Gobernante, Orbe de la Avaricia y portal infinito',
      items: [
        'Mano del Gobernante (nueva habilidad): se consigue al vencer a Igris en la Puerta 3. Jinwoo lanza su daga a los 3 enemigos más cercanos que tenga delante y la daga vuelve a su mano; con dos dagas, lanza las dos. Sin daga (a puñetazos) no se puede usar.',
        'Orbe de la Avaricia (nueva habilidad): cae al vencer a Vulcan en el piso 10 del castillo. Jinwoo lanza una esfera roja que estalla donde más enemigos hay. Además, desde ese momento tus sombras pegan un 10 % más y su humo pasa de azul oscuro a morado.',
        'Las sombras ahora son de color azul oscuro hasta que consigues el Orbe. Los arcos y flechas son solo de tus sombras: Jinwoo solo ataca a distancia con estas dos habilidades.',
        'Portal de las oleadas infinitas (junto a la Puerta 3, se abre al despejarla): aguanta todas las oleadas que puedas. Cada tres oleadas cambia de portal y la tercera trae a su jefe; cada diez llega un gran jefe: Cerbero, Baruka, la Estatua del Dios, Vulcan y Baran. Se guarda tu récord y da oro según lo lejos que llegues.',
        'Aviso de enemigos colados: si alguno se te escapa por detrás, una flecha roja late en el borde izquierdo con cuántos son, y late más fuerte cuanto más cerca están de la base.',
        'Igris y Tusk (Kargalgan) tienen el dibujo nuevo: Igris con armadura carmesí, yelmo con penacho, capa y espadón a dos manos; Kargalgan como gran chamán orco con colmillos, tocado de plumas y bastón de calavera. Como jefes salen en sus colores y, como sombras, en el tono de tus sombras.',
        'Retratos: Jinwoo aparece en la Preparación (con aviso si llevas la Mano sin daga) y en la Ventana de estado, y los cazadores se ven con su cara al elegirlos y en el botón de batalla.',
        'Al extraer cada sombra con «¡Levántate!» sale una escena con su retrato antes del aviso de extracción. Se pueden volver a ver en Ajustes → Historia.',
        'Si ya habías despejado la Puerta 3 o el piso 10, la Mano y el Orbe ya son tuyos.'
      ]
    },
    {
      v: '0.1.7', date: '2026-12-13', title: 'Personajes realistas, diálogos y movimiento libre',
      items: [
        'Jinwoo y los cazadores aliados están dibujados de nuevo, con proporciones reales: cara de perfil, pelo por mechones que se mueve, ropa con pliegues y luces y sombras. Jinwoo cambia de ropa con la clase: sudadera en rango E, abrigo largo de Nigromante y abrigo con armadura de Monarca.',
        'Animaciones nuevas: al correr, los pies pisan el suelo sin patinar y los brazos acompañan; los golpes tienen preparación, impacto y recogida, con estela en los tajos. Al pararse o arrancar, la postura cambia suave.',
        'Diálogos de la historia con retratos animados (parpadean, respiran y mueven la boca): una escena al entrar por primera vez en cada Puerta y otra al despejarla, y la presentación de la Tienda, la Misión diaria, la Zona de penalización y los pisos del castillo. Toca para seguir o pulsa «Saltar».',
        'En batalla, los cazadores dicen una frase con su retrato al llamarlos, y Jinwoo cuando sale el jefe o le queda poca vida. Todo se puede apagar en Ajustes → Historia, y desde ahí se vuelven a ver las escenas.',
        'Movimiento libre, como en el original: Jinwoo atraviesa a los enemigos. Los que tiene delante y a su alcance le pegan; los que deja atrás no se dan la vuelta y siguen hacia la Barrera.',
        'Fuera las flechas: Jinwoo se mueve manteniendo el dedo en la mitad izquierda o derecha de la pantalla (en el borde se ilumina hacia dónde va). Con teclado, siguen las flechas o A y D.',
        'Si ya habías jugado, no te saltarán escenas de las Puertas que ya despejaste: las tienes en Ajustes → Historia → Ver escenas.'
      ]
    },
    {
      v: '0.1.6', date: '2026-12-12', title: 'Puños, Tienda, títulos y música',
      items: [
        'Jinwoo pelea solo cuerpo a cuerpo y, como en la serie, empieza a puñetazos. Al despejar la Puerta 1 consigue una daga; después, el Colmillo de Kasaka, el Matacaballeros (Tienda), la Daga de Baruka (Puerta 7) y las Dagas del Rey Demonio (piso 20).',
        'Cada tercer golpe es un remate más fuerte y, por pelear en primera línea, Jinwoo recibe un 15 % menos de daño. «Tormenta de dagas» pasa a ser «Mutilación»: 5 golpes rapidísimos a lo que tengas justo delante. La «Autoridad del Gobernante» ahora solo alcanza de cerca.',
        'Tienda del Sistema (pantalla de inicio): pociones de vida y de maná para usar en batalla (botones arriba a la izquierda, teclas Z y X, hasta 3 de cada por batalla), el Matacaballeros y equipo: armaduras, anillos y colgantes.',
        'Invocación automática: el botón AUTO de arriba (tecla T) invoca solas las sombras de tu equipo, por turnos, en cuanto hay maná.',
        'Logros y títulos en la Ventana de estado: 10 títulos («Cazador de lobos», «El que superó la adversidad», «Cazador de demonios»…). Llevas puesto uno y te da una pequeña ventaja.',
        'Música generada por el juego: una para los menús y otra para cada tipo de Puerta, más intensa cuando sale el jefe. Se apaga o se baja en Ajustes.',
        'Cada cazador aliado suena distinto al llamarlo y al atacar. El juego ya está preparado para cambiar cualquier sonido por un archivo propio.',
        'Si tu partida ya había pasado la Puerta 7, la Daga de Baruka te espera en la Ventana de estado. Los logros que ya cumplías se dan al abrir.'
      ]
    },
    {
      v: '0.1.5', date: '2026-12-11', title: 'Misión diaria y Zona de penalización',
      items: [
        'Misión diaria del Sistema («Prepárate para ser más fuerte»): 3 tareas cada día, como abatir enemigos, invocar sombras, despejar Puertas o subir pisos. Se abre al despejar la Puerta 1.',
        'Todas las batallas cuentan, también si pierdes o abandonas. El Sistema avisa en pleno combate cuando completas una tarea.',
        'Al completarla recibes oro, 3 puntos de estado y una caja aleatoria (más oro, experiencia o un punto extra).',
        'Si un día no la completas, al siguiente aparece la Zona de penalización: un desierto donde hay que aguantar 2 minutos contra ciempiés, con un ciempiés gigante cada poco. Si aguantas, premio de oro y un punto de estado; si caes, no pierdes nada.',
        'Botón «Misión diaria» en la pantalla de inicio con el progreso (1/3) o «!» si tienes pendiente la penalización.',
        'Para probarla sin esperar a mañana: Ajustes → Modo pruebas → «Abrir la Zona de penalización» (sortea de nuevo la misión de hoy).'
      ]
    },
    {
      v: '0.1.4', date: '2026-12-11', title: 'Novedades en el juego',
      items: [
        'Nuevo apartado «Novedades» en la pantalla de inicio, con lo que trae cada versión.',
        'Cuando se instala una versión que aún no has mirado, el botón muestra «NUEVO».'
      ]
    },
    {
      v: '0.1.3', date: '2026-12-11', title: 'Cazadores, jefes y el castillo por pisos',
      items: [
        'Cazadores aliados: se elige uno en la preparación y se llama con el botón dorado (tecla R). Aparecen unos segundos y no se les puede atacar.',
        'Lee Joo-Hee cura, Yoo Jinho protege la Barrera y duplica el oro, Baek Yoonho carga como tigre blanco, Choi Jong-In lanza lluvia de fuego y Cha Hae-In barre con la espada.',
        'Jefes con nombre: Igris (Puerta 3), Kargalgan (Puerta 6) y Baruka (Puerta 7).',
        'Puerta especial «Guarida de Kasaka» (tras la 2): serpientes venenosas que ralentizan. Kasaka suelta su colmillo.',
        'Puerta especial «Templo de Cartenon» (tras la 9): la Estatua del Dios no se mueve y dispara rayos por los ojos.',
        'Pisos del Castillo del Demonio: modo sin fin con récord. Cerbero guarda la entrada, Vulcan el piso 10 y Baran el piso 20.',
        'Ataques con aviso: un círculo en el suelo marca dónde caerá el golpe un segundo después. Aparta a Jinwoo a tiempo.',
        'Armas para Jinwoo: el Colmillo de Kasaka (veneno) y las Dagas del Rey Demonio (rayos). Se cambian en la Ventana de estado.',
        'El aspecto de Jinwoo cambia con su clase: Rango E (chaqueta, sin aura), Nigromante (abrigo y estela azul) y Monarca de las Sombras (armadura, ojos morados y aura grande).'
      ]
    },
    {
      v: '0.1.2', date: '2026-12-11', title: 'Kaisel y sombras nuevas',
      items: [
        'Kaisel, el dragón de sombra: la primera sombra que vuela y caza a los que atacan a distancia.',
        'Puerta especial «Castillo del Demonio» (tras la 6), con un guiverno volador como jefe. Al vencerlo se extrae a Kaisel.',
        'Sombras comunes que se consiguen abatiendo enemigos: Caballero de sombra (10 caballeros), Mago de sombra (8 chamanes), Arquero gélido (15 elfos) y Hormiga de sombra (30 hormigas). El Sistema avisa en plena batalla.',
        'Voladores: solo los alcanzan los ataques a distancia, Jinwoo, los jefes y otros voladores.'
      ]
    },
    {
      v: '0.1.1', date: '2026-12-11', title: 'Jinwoo con dibujo propio',
      items: [
        'Jinwoo deja de usar el muñeco común: pelo negro con flequillo, abrigo largo que ondea al correr y un ojo azul que deja estela.',
        'Dos dagas de filo azul, arco de luz al atacar y tres siluetas moradas en la Embestida.',
        'Humo de sombra a los pies y un contorno de color para que se vea en los fondos oscuros.'
      ]
    },
    {
      v: '0.1.0', date: '2026-12-10', title: 'Primera alpha',
      items: [
        'Campaña de 10 Puertas de rango E a S, con Puertas Rojas y jefes.',
        'Ejército de sombras: Soldado, Arquero y Lancero, y las sombras únicas Igris, Iron, Tusk, Tank y Beru por extracción.',
        'Jinwoo sube de nivel, reparte puntos en la Ventana de estado y cambia de clase (Nigromante y Monarca de las Sombras).',
        'Seis habilidades, de las que se llevan dos, y cuatro mejoras de la Barrera.',
        'Se instala como app, funciona sin conexión y permite guardar y cargar copias de la partida.',
        'Modo pruebas en Ajustes para saltar combates y desbloquearlo todo.'
      ]
    }
  ];

  /* ---------- Historia: reparto, escenas y frases de batalla ----------
     Textos escritos para este juego (no copiados del anime ni del manhwa).
     Cada línea: [quién, texto, gesto, aspecto de Jinwoo]. Gestos: serio, sonrisa,
     sorpresa, preocupada, enfado. El aspecto (e, nigro, monarca) solo hace falta
     si no es el que tiene Jinwoo en ese momento. */
  const CAST = {
    sistema: { name: 'SISTEMA', color: '#5ad1ff' },
    jinwoo: { name: 'Sung Jinwoo', color: '#a9b8ff' },
    joohee: { name: 'Lee Joo-Hee', color: '#7dffb0' },
    jinho: { name: 'Yoo Jinho', color: '#ffca28' },
    yoonho: { name: 'Baek Yoonho', color: '#ffd54f' },
    jongin: { name: 'Choi Jong-In', color: '#ff8a3d' },
    haein: { name: 'Cha Hae-In', color: '#ffe082' },
    // Sombras con nombre: su retrato es su propio dibujo, de sombra (unit = id de UNITS)
    iron: { name: 'Iron', color: '#9fb4ff', unit: 'iron' },
    igris: { name: 'Igris', color: '#ff6b6b', unit: 'igris' },
    tusk: { name: 'Tusk', color: '#ffab40', unit: 'tusk' },
    kaisel: { name: 'Kaisel', color: '#80d8ff', unit: 'kaisel' },
    tank: { name: 'Tank', color: '#b3e5fc', unit: 'tank' },
    beru: { name: 'Beru', color: '#c9a7ff', unit: 'beru' }
  };
  const STORY = {
    gate_1_in: [
      ['sistema', 'Bienvenido, Jugador. A partir de ahora, solo tú puedes ver estas ventanas.'],
      ['jinwoo', '¿Otra vez esta voz…? Desde que desperté en el hospital no deja de hablarme.', 'sorpresa'],
      ['joohee', 'Jinwoo, ¿seguro que estás bien para entrar? Es una Puerta pequeña, pero aun así…', 'preocupada'],
      ['jinwoo', 'Tranquila, Joo-Hee. Hoy me siento distinto. Más fuerte.', 'sonrisa'],
      ['sistema', 'Misión: protege la Barrera y acaba con los goblins de la cueva.']
    ],
    gate_1_win: [
      ['joohee', '¿Has tumbado al jefe tú solo? Hace nada apenas podías con un goblin…', 'sorpresa'],
      ['jinwoo', 'Las cosas han cambiado. Y no pienso parar aquí.', 'serio'],
      ['sistema', 'Recompensa: una daga de acero. Además, ya puedes llamar a Lee Joo-Hee en batalla para que te cure.']
    ],
    gate_2_in: [
      ['jinwoo', 'Aullidos… Esta guarida está llena de lobos.', 'serio'],
      ['sistema', 'Consejo: puedes atravesar a los enemigos para llegar a los de atrás. Pero los que dejes atrás seguirán hacia la Barrera.'],
      ['jinwoo', 'Entendido. Rápido, pero sin olvidarme de la retaguardia.', 'serio']
    ],
    gate_2_win: [
      ['jinho', '¡Hyung! ¡Te he visto acabar con el lobo alfa! Me llamo Yoo Jinho.', 'sonrisa'],
      ['jinwoo', '¿Hyung? Si acabamos de conocernos.', 'sorpresa'],
      ['jinho', '¡Da igual! Yo pongo el escudo y tú pones los golpes. ¿Hacemos equipo?', 'sonrisa'],
      ['sistema', 'Nuevo aliado: Yoo Jinho. Se planta delante de la Barrera con su escudo.']
    ],
    gate_12_in: [
      ['sistema', 'Mazmorra instantánea detectada. Su guardián es una serpiente gigante de escamas verdes.'],
      ['jinwoo', 'Dicen que sus colmillos llevan veneno. Me vendría bien uno.', 'serio']
    ],
    gate_12_win: [
      ['sistema', 'Has obtenido: Colmillo de Kasaka. Cada golpe envenena al enemigo.'],
      ['jinwoo', 'Ligera, afilada y venenosa. Me la quedo.', 'sonrisa']
    ],
    gate_3_in: [
      ['sistema', 'Misión de cambio de clase. Supera la prueba del templo tú solo.'],
      ['jinwoo', 'Caballeros de armadura… y uno de ellos no deja de mirarme.', 'serio'],
      ['sistema', 'Advertencia: el comandante del templo no se rendirá.'],
      ['jinwoo', 'Yo tampoco.', 'enfado']
    ],
    gate_3_win: [
      ['sistema', 'Prueba superada. Cambio de clase: Nigromante.'],
      ['sistema', 'Nueva habilidad: «¡Levántate!». Los enemigos caídos pueden alzarse como tus sombras.'],
      ['sistema', 'Recompensa por vencer al comandante: «Mano del Gobernante». Puedes mover tu daga con la mente.'],
      ['jinwoo', 'Un ejército que no se cansa ni muere… y armas que vuelven a mi mano. Así que este es mi poder.', 'serio', 'nigro']
    ],
    gate_4_in: [
      ['jinho', 'Hyung, esta mina lleva años cerrada. Dicen que algo enorme vigila el fondo.', 'preocupada'],
      ['jinwoo', 'Pues bajaremos hasta el fondo. No te separes.', 'sonrisa']
    ],
    gate_4_win: [
      ['jinho', '¡Has tumbado a un guardián de piedra! ¡Eres un monstruo, hyung!', 'sorpresa'],
      ['jinwoo', 'De los buenos, espero.', 'sonrisa']
    ],
    gate_5_in: [
      ['sistema', 'Una tribu de orcos ha salido del bosque. Su jefe encabeza el ataque.'],
      ['jinwoo', 'Ejército contra ejército. Veamos cuál aguanta más.', 'serio']
    ],
    gate_5_win: [
      ['yoonho', 'Así que tú eres el cazador del que todos hablan. Hueles a sombra.', 'serio'],
      ['jinwoo', '¿Y tú eres…?', 'serio'],
      ['yoonho', 'Baek Yoonho, del gremio Tigre Blanco. Si algún día necesitas garras, llámame.', 'sonrisa'],
      ['sistema', 'Nuevo aliado: Baek Yoonho. Se transforma en tigre y carga contra los enemigos.']
    ],
    gate_6_in: [
      ['jinwoo', 'Tambores de guerra… El chamán está reuniendo a toda la horda.', 'serio'],
      ['sistema', 'Misión: derrota al Gran Chamán antes de que caiga la Barrera.']
    ],
    gate_6_win: [
      ['jinwoo', 'Un chamán que lanza fuego… Imagina tenerlo de mi lado.', 'sonrisa'],
      ['sistema', 'La sombra del Gran Chamán espera tu orden.']
    ],
    gate_11_in: [
      ['sistema', 'Misión: asalta el Castillo del Demonio. Algo con alas vigila las almenas.'],
      ['jinwoo', 'Un guiverno… Si lo venzo, quizá por fin pueda volar.', 'serio']
    ],
    gate_11_win: [
      ['sistema', 'Se abren los pisos del Castillo del Demonio. Sube todo lo que puedas.'],
      ['jinwoo', 'Cuanto más alto, más fuertes. Perfecto.', 'sonrisa']
    ],
    gate_7_in: [
      ['sistema', 'Alerta: Puerta Roja. Nadie puede salir hasta que caiga el jefe.'],
      ['joohee', 'Qué frío… Jinwoo, la salida ha desaparecido.', 'preocupada'],
      ['jinwoo', 'Entonces abriremos otra. Os voy a sacar a todos de aquí.', 'serio']
    ],
    gate_7_win: [
      ['jongin', 'Choi Jong-In, del gremio Cazadores. Admito que no esperaba ver algo así.', 'serio'],
      ['jongin', 'Cuando necesites fuego, ya sabes a quién llamar.', 'sonrisa'],
      ['sistema', 'Nuevo aliado: Choi Jong-In. Hace llover fuego sobre los grupos de enemigos.']
    ],
    gate_8_in: [
      ['jinwoo', 'El suelo tiembla… Algo enorme duerme bajo el hielo.', 'serio'],
      ['joohee', 'Ten cuidado. Te curaré todo lo que pueda.', 'preocupada']
    ],
    gate_8_win: [
      ['sistema', 'Puerta Roja cerrada. Todos los cazadores han salido con vida.'],
      ['joohee', 'Gracias, Jinwoo. Sin ti no lo habríamos contado.', 'sonrisa']
    ],
    gate_9_in: [
      ['haein', 'Cha Hae-In, del gremio Cazadores. La isla está infestada de hormigas gigantes.', 'serio'],
      ['haein', 'Qué extraño… Estando a tu lado, el aire huele limpio.', 'sorpresa'],
      ['jinwoo', 'Vamos a por la reina. Yo abro camino.', 'serio']
    ],
    gate_9_win: [
      ['haein', 'La reina ha caído… Eres increíble, Jinwoo.', 'sonrisa'],
      ['sistema', 'Nuevo aliado: Cha Hae-In. Barre la primera línea con su espada.'],
      ['sistema', 'Advertencia: algo más fuerte que la reina se esconde en la isla.']
    ],
    gate_13_in: [
      ['sistema', 'Misión oculta: el Templo de Cartenon. La estatua del dios vuelve a sonreír.'],
      ['jinwoo', 'Esa sonrisa otra vez… Esta vez no pienso arrodillarme.', 'enfado']
    ],
    gate_13_win: [
      ['sistema', 'Has superado las reglas de Cartenon.'],
      ['jinwoo', 'Ya no soy el cazador que estuvo a punto de morir aquí.', 'serio']
    ],
    gate_10_in: [
      ['sistema', 'Peligro extremo. Ha nacido el Rey de las hormigas.'],
      ['haein', 'Jinwoo, es demasiado fuerte. Si esto sale mal, no te quedes por mí.', 'preocupada'],
      ['jinwoo', 'Nadie se queda atrás. Y hoy menos que nunca.', 'serio']
    ],
    gate_10_win: [
      ['sistema', 'Clase oculta despertada: Monarca de las Sombras.'],
      ['jinwoo', 'Levántate.', 'serio', 'monarca'],
      ['sistema', 'El Rey de las hormigas se arrodilla ante su nuevo señor.']
    ],
    menu_shop: [
      ['sistema', 'Tienda del Sistema abierta. Pociones, equipo y armas, a cambio de oro.'],
      ['jinwoo', '¿El Sistema también cobra? Vaya.', 'sorpresa']
    ],
    menu_daily: [
      ['sistema', 'Misión diaria asignada. El Sistema premia la constancia…'],
      ['sistema', '…y castiga la pereza. Si un día no la completas, habrá penalización.'],
      ['jinwoo', 'Ni un día de descanso, ¿eh?', 'preocupada']
    ],
    penalty_in: [
      ['sistema', 'No completaste la misión diaria. Has sido enviado a la Zona de penalización.'],
      ['jinwoo', '¿Un desierto…? ¿Y qué es eso que se mueve bajo la arena?', 'sorpresa'],
      ['sistema', 'Sobrevive hasta que acabe el tiempo.']
    ],
    castle_in: [
      ['sistema', 'Pisos del Castillo del Demonio. Cada piso es más duro que el anterior.'],
      ['jinwoo', 'Hasta arriba, entonces.', 'sonrisa']
    ],
    castle_10_win: [
      ['sistema', 'Vulcan ha caído. Su sangre se ha endurecido en una piedra roja: el Orbe de la Avaricia.'],
      ['jinwoo', 'Noto cómo late… Es puro maná.', 'sorpresa'],
      ['sistema', 'Nueva habilidad: «Orbe de la Avaricia». Tu poder ha crecido: tus sombras ya no son azules, sino moradas, y golpean más fuerte.'],
      ['jinwoo', 'Mis soldados también lo sienten. Seguimos subiendo.', 'sonrisa']
    ],
    endless_in: [
      ['sistema', 'Portal de las oleadas infinitas. No tiene final: solo cuenta cuánto aguantas.'],
      ['sistema', 'Cada tres oleadas cambiará el portal y su jefe. Cada diez, despertará un gran jefe.'],
      ['jinwoo', 'Un entrenamiento sin fin. Justo lo que necesitaba.', 'sonrisa']
    ],
    // Al extraer cada sombra con nombre (tras pulsar «¡Levántate!»)
    extract_iron: [
      ['jinwoo', 'Levántate.', 'serio'],
      ['iron', '¡Por fin un señor digno de este escudo! ¡Mientras yo esté delante, nadie pasará!'],
      ['jinwoo', 'Menos gritos y más escudo.', 'sonrisa']
    ],
    extract_igris: [
      ['jinwoo', 'Levántate.', 'serio'],
      ['igris', '(El caballero rojo clava la rodilla en el suelo y baja la cabeza, en silencio.)'],
      ['jinwoo', 'Me has puesto contra las cuerdas. Ahora lucharás a mi lado, Igris.', 'serio']
    ],
    extract_tusk: [
      ['jinwoo', 'Levántate.', 'serio'],
      ['tusk', 'El fuego de mi tribu arderá ahora por vos, mi señor.'],
      ['jinwoo', 'Te llamarás Tusk. Que no se apague.', 'serio']
    ],
    extract_kaisel: [
      ['jinwoo', 'Levántate.', 'serio'],
      ['kaisel', '(El dragón extiende las alas y agacha el cuello para que subas.)'],
      ['jinwoo', 'Por fin puedo volar. Kaisel, a las alturas.', 'sonrisa']
    ],
    extract_tank: [
      ['jinwoo', 'Levántate.', 'serio'],
      ['tank', '(Un rugido sacude el hielo. El oso gigante se tumba a tus pies.)'],
      ['jinwoo', 'Grande y testarudo. Serás Tank.', 'sonrisa']
    ],
    extract_beru: [
      ['beru', '¡Mi rey! La vida que me habéis devuelto os pertenece. ¡Ordenad y obedeceré!'],
      ['jinwoo', 'Beru. Tu sitio está en primera fila.', 'serio', 'monarca']
    ]
  };
  // Títulos de las escenas que no son de una Puerta (para la lista de Ajustes)
  const STORY_TITLES = {
    menu_shop: 'La Tienda del Sistema', menu_daily: 'La Misión diaria', penalty_in: 'La Zona de penalización', castle_in: 'Los pisos del castillo',
    castle_10_win: 'El Orbe de la Avaricia', endless_in: 'El portal de las oleadas infinitas',
    extract_iron: 'Extracción: Iron', extract_igris: 'Extracción: Igris', extract_tusk: 'Extracción: Tusk',
    extract_kaisel: 'Extracción: Kaisel', extract_tank: 'Extracción: Tank', extract_beru: 'Extracción: Beru'
  };
  // Frases cortas en batalla (sin pausar): al llamar a cada cazador, al salir el jefe y con poca vida
  const QUIPS = {
    joohee: ['¡Aguanta, Jinwoo! Ya te curo.', 'No te muevas tanto… ¡ya está!', 'Estoy aquí, sigue luchando.'],
    jinho: ['¡Hyung, la Barrera es cosa mía!', '¡Que vengan, mi escudo aguanta!', '¡Yoo Jinho, a tus órdenes!'],
    yoonho: ['Deja que el tigre abra camino.', 'Hacía tiempo que no cazaba así.', 'Apártate, que voy.'],
    jongin: ['Apártate. Esto va a quemar.', 'Todos en fila… perfecto para el fuego.', 'Lluvia de fuego, ahora.'],
    haein: ['Yo me encargo de la primera línea.', 'Quédate detrás de mí.', 'Vamos, Jinwoo.'],
    boss: ['Ahí está el jefe. Vamos allá.', 'Por fin das la cara.', 'Así que tú mandas aquí.'],
    low: ['Tengo que apartarme un momento…', 'Esto duele… pero no me rindo.', 'Me estoy confiando. Atrás.']
  };

  return {
    STORY: STORY, STORY_TITLES: STORY_TITLES, CAST: CAST, QUIPS: QUIPS,
    UNITS: UNITS, UNIT_ORDER: UNIT_ORDER, ENEMIES: E, SKILLS: SKILLS, SKILL_ORDER: SKILL_ORDER,
    HUNTERS: HUNTERS, HUNTER_ORDER: HUNTER_ORDER, WEAPONS: WEAPONS, WEAPON_ORDER: WEAPON_ORDER,
    POTIONS: POTIONS, POTION_ORDER: POTION_ORDER, GEAR: GEAR, GEAR_ORDER: GEAR_ORDER,
    EQUIP_SLOTS: EQUIP_SLOTS, SLOT_NAMES: SLOT_NAMES, SLOT_ICONS: SLOT_ICONS,
    TITLES: TITLES, TITLE_ORDER: TITLE_ORDER, saveMods: saveMods,
    THEMES: THEMES, LEVELS: LEVELS, RANK_COLOR: RANK_COLOR, UPGRADES: UPGRADES, UPGRADE_ORDER: UPGRADE_ORDER,
    HERO: HERO, xpNeed: xpNeed, heroStats: heroStats, hunterRank: hunterRank, heroLook: heroLook, heroArt: heroArt,
    unitMult: unitMult, unitUpgradeCost: unitUpgradeCost, upgradeCost: upgradeCost,
    unitSource: unitSource, skillSource: skillSource, hunterSource: hunterSource,
    level: level, gateLabel: gateLabel, gateReq: gateReq, gatesOpenedBy: gatesOpenedBy,
    castleFloor: castleFloor, FLOOR_BASE: FLOOR_BASE, CASTLE_GATE: CASTLE_GATE, CHANGELOG: CHANGELOG,
    DAILY_TITLE: DAILY_TITLE, DAILY_TASKS: DAILY_TASKS, DAILY_ORDER: DAILY_ORDER, dailyReward: dailyReward,
    penaltyZone: penaltyZone, PENALTY_BASE: PENALTY_BASE,
    ENDLESS: ENDLESS, ENDLESS_ID: ENDLESS_ID, SHADE: SHADE, shade: shade,
    DECK_SIZE: 5, SKILL_SLOTS: 2
  };
})();
