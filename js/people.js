/* ============================================================
   people.js — Personajes «realistas» dibujados por código:
   · Jinwoo y los cazadores aliados en batalla: de perfil, con un
     esqueleto de proporciones reales (≈7,5 cabezas), piernas con
     cinemática inversa (los pies pisan el suelo sin patinar),
     sombreado por volúmenes, ropa por personaje y golpes con
     preparación, impacto y recogida.
   · Sus retratos de busto (de frente) para los diálogos, con
     parpadeo, respiración y boca que habla.
   Nada sacado del anime ni del manhwa: solo formas y colores.
   ============================================================ */
window.ES = window.ES || {};
ES.people = (function () {
  'use strict';
  const U = ES.utils;
  const TAU = Math.PI * 2;

  /* ---------- Color (con caché: se usa en cada fotograma) ---------- */
  const rgbCache = {}, mixCache = {};
  function rgb(c) {
    let v = rgbCache[c];
    if (!v) {
      const n = parseInt(c.replace('#', ''), 16);
      v = rgbCache[c] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    return v;
  }
  function mixc(a, b, t) {
    const k = a + b + t;
    let v = mixCache[k];
    if (!v) {
      const x = rgb(a), y = rgb(b);
      const r = Math.round(x[0] + (y[0] - x[0]) * t), g = Math.round(x[1] + (y[1] - x[1]) * t), bl = Math.round(x[2] + (y[2] - x[2]) * t);
      v = mixCache[k] = '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
    }
    return v;
  }
  function dark(c, t) { return mixc(c, '#000000', t); }
  function light(c, t) { return mixc(c, '#ffffff', t); }
  function rgba(c, a) { const v = rgb(c); return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + a + ')'; }

  /* ---------- Brillos (mismo truco que render.js: sprites cacheados) ---------- */
  const glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,0.95)');
    grd.addColorStop(0.2, rgba(color, 0.85));
    grd.addColorStop(1, rgba(color, 0));
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    glowCache[color] = c;
    return c;
  }
  function glow(ctx, x, y, r, color, alpha) {
    const op = ctx.globalCompositeOperation, pa = ctx.globalAlpha;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = pa * (alpha == null ? 1 : alpha);
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = op;
    ctx.globalAlpha = pa;
  }

  /* ---------- Ayudas de animación ---------- */
  function frac(x) { return x - Math.floor(x); }
  function smooth(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  /** Interpola por fotogramas clave [[p, valor], …] suavizando cada tramo. */
  function keys(p, k) {
    if (p <= k[0][0]) return k[0][1];
    for (let i = 1; i < k.length; i++) {
      if (p <= k[i][0]) {
        const a = k[i - 1], b = k[i];
        return a[1] + (b[1] - a[1]) * smooth((p - a[0]) / (b[0] - a[0]));
      }
    }
    return k[k.length - 1][1];
  }
  function bez3(a, b, c, d, t) { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; }

  /* ---------- Formas ---------- */
  /** Cápsula (miembro) de (x1,y1) radio r1 a (x2,y2) radio r2. */
  function capsule(ctx, x1, y1, x2, y2, r1, r2) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.arc(x2, y2, r2, a + Math.PI / 2, a - Math.PI / 2, true);
    ctx.arc(x1, y1, r1, a - Math.PI / 2, a - Math.PI * 1.5, true);
    ctx.closePath();
    ctx.fill();
  }
  const LX = 0.55, LY = -0.835;                 // luz: arriba y por delante del personaje
  /** Miembro con volumen: color base, franja de sombra y un brillo fino del lado de la luz. */
  function limb(ctx, x1, y1, x2, y2, r1, r2, col, mono) {
    ctx.fillStyle = mono || col;
    capsule(ctx, x1, y1, x2, y2, r1, r2);
    if (mono) return;
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1e-4;
    let nx = -dy / L, ny = dx / L;
    if (nx * LX + ny * LY > 0) { nx = -nx; ny = -ny; }          // n apunta al lado en sombra
    ctx.fillStyle = dark(col, 0.34);
    capsule(ctx, x1 + nx * r1 * 0.5, y1 + ny * r1 * 0.5, x2 + nx * r2 * 0.5, y2 + ny * r2 * 0.5, r1 * 0.5, r2 * 0.5);
    ctx.fillStyle = light(col, 0.18);
    capsule(ctx, x1 - nx * r1 * 0.6, y1 - ny * r1 * 0.6, x2 - nx * r2 * 0.6, y2 - ny * r2 * 0.6, r1 * 0.2, r2 * 0.2);
  }
  /** Camino suave (Catmull-Rom) que pasa por todos los puntos. */
  function smoothPath(ctx, pts, closed) {
    const n = pts.length;
    const P = function (i) { return closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]; };
    ctx.moveTo(pts[0][0], pts[0][1]);
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
      ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
        p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
    if (closed) ctx.closePath();
  }
  /** Mechón: forma afilada de la raíz (ancho w) a la punta pasando cerca de (cx,cy). Sin beginPath. */
  function lock(ctx, x0, y0, cx, cy, x1, y1, w) {
    let dx = cx - x0, dy = cy - y0;
    const L = Math.hypot(dx, dy) || 1e-4;
    dx /= L; dy /= L;
    const nx = -dy * w / 2, ny = dx * w / 2;
    ctx.moveTo(x0 + nx, y0 + ny);
    ctx.quadraticCurveTo(cx + nx * 0.55, cy + ny * 0.55, x1, y1);
    ctx.quadraticCurveTo(cx - nx * 0.55, cy - ny * 0.55, x0 - nx, y0 - ny);
    ctx.closePath();
  }

  /* ============================================================
     Personajes: paletas y estilo
     ============================================================ */
  const SKIN = '#f2dcc8';
  const SPEC = {
    // Jinwoo según su clase
    e: { sex: 'm', hair: 'jinwoo', outfit: 'hoodie', eyeGlow: 0,
      pal: { skin: SKIN, hair: '#121420', top: '#3c4454', top2: '#2a303d', shirt: '#dfe3ea', pants: '#3a4864', shoe: '#22252e', sole: '#d8dce4', trim: '#c8d0dc', eye: '#2a2f3d', lining: '#2a303d' } },
    nigro: { sex: 'm', hair: 'jinwoo', outfit: 'coat', eyeGlow: 0.65, aura: '#5b3fd9',
      pal: { skin: SKIN, hair: '#0b0c14', top: '#161a26', top2: '#0d1018', shirt: '#283049', pants: '#1b1f2c', shoe: '#0e1015', sole: '#2a2f3c', trim: '#4f5f96', eye: '#62d3ff', lining: '#1c2a4f' } },
    monarca: { sex: 'm', hair: 'jinwoo', outfit: 'armorcoat', eyeGlow: 0.9, aura: '#7a2cff',
      pal: { skin: SKIN, hair: '#0b0a12', top: '#16111f', top2: '#0d0a14', shirt: '#221a33', pants: '#17121f', shoe: '#0d0b12', sole: '#241c33', trim: '#b064ff', metal: '#2a2140', eye: '#c58bff', lining: '#2b1650' } },
    // Cazadores aliados
    joohee: { sex: 'f', hair: 'long', outfit: 'healer', weapon: 'staff',
      pal: { skin: '#f3dcc9', hair: '#4a3328', top: '#ede7da', top2: '#d3cbb9', shirt: '#faf7f0', pants: '#40475a', shoe: '#5e4838', sole: '#3a2c22', trim: '#47c486', eye: '#5b4636', wood: '#efe8d6', gem: '#7dffb0', lining: '#cfe9da' } },
    jinho: { sex: 'm', hair: 'short', outfit: 'plate', weapon: 'shield',
      pal: { skin: '#f1d8c2', hair: '#4a3626', top: '#dfe3ea', top2: '#aab2c0', shirt: '#ffffff', pants: '#3a3f4c', shoe: '#9aa3b3', sole: '#5d6574', trim: '#ffca28', metal: '#e2e6ee', eye: '#3b2e25', lining: '#3a3f4c' } },
    jongin: { sex: 'm', hair: 'slick', outfit: 'suit', weapon: 'staff', glasses: true,
      pal: { skin: '#f0d6c0', hair: '#18181b', top: '#7f1d1d', top2: '#5a1212', shirt: '#f3f3f3', pants: '#2e1111', shoe: '#141010', sole: '#2a2222', trim: '#151515', eye: '#3b2e25', wood: '#3b2a20', gem: '#ff6d00', lining: '#3a0c0c' } },
    haein: { sex: 'f', hair: 'bob', outfit: 'lightarmor', weapon: 'sword',
      pal: { skin: '#f6e0cf', hair: '#e8d08e', top: '#e6ebf2', top2: '#b8c2d1', shirt: '#2c3140', pants: '#2c3140', shoe: '#e6ebf2', sole: '#8d97a8', trim: '#ffd666', metal: '#e6ebf2', eye: '#6d4c41', lining: '#2c3140' } },
    // Jefes que luego son sombras (0.1.8). Igris: caballero de armadura carmesí, yelmo
    // cerrado con penacho, capa y espadón a dos manos. Kargalgan (Tusk de sombra):
    // gran chamán orco, colmillos, tocado de plumas y hueso, túnica y bastón de calavera.
    igris: { sex: 'm', hair: 'none', head: 'helm', outfit: 'knight', weapon: 'greatsword', cape: true, broad: 1.1,
      pal: { skin: '#d8c0a8', hair: '#1a0606', top: '#9c1c1c', top2: '#5e0d0d', shirt: '#2a0707', pants: '#5a1010', shoe: '#8a1a1a', sole: '#2a0606', trim: '#d6a548',
        metal: '#a82020', eye: '#ff5252', lining: '#3a0606', cape: '#64101a', plume: '#ff2a3a', steel: '#cfd5df', wood: '#2a1a12', gem: '#ff5252' } },
    kargalgan: { sex: 'm', hair: 'none', head: 'orc', outfit: 'shaman', weapon: 'staff', staffTop: 'skull', broad: 1.18,
      pal: { skin: '#4f7a34', hair: '#141a0e', top: '#4a1a7a', top2: '#2c0d4d', shirt: '#6b4a30', pants: '#3b2a1c', shoe: '#2a1d14', sole: '#140e09', trim: '#e0a030',
        metal: '#7a5a3a', eye: '#ffe14d', lining: '#25083f', wood: '#5d4037', gem: '#ff6a2a', bone: '#e9dfc6', tusk: '#f3ead2', plume: '#c0392b' } }
  };
  const hurtCache = new WeakMap();
  function hurtPal(sp) {
    let h = hurtCache.get(sp);
    if (!h) {
      h = {};
      for (const k in sp.pal) h[k] = mixc(sp.pal[k], '#ffffff', 0.55);
      hurtCache.set(sp, h);
    }
    return h;
  }
  /**
   * Paleta de sombra de un personaje: tone 'b' = azul oscuro (antes del Orbe),
   * 'p' = morado (con el Orbe). Con el Orbe, la gema del bastón de Tusk es la
   * piedra roja del Orbe de la Avaricia.
   */
  const shadeCache = new WeakMap();
  function shadePal(sp, tone, hurt) {
    let c = shadeCache.get(sp);
    if (!c) { c = {}; shadeCache.set(sp, c); }
    const key = tone + (hurt ? 'h' : '');
    if (c[key]) return c[key];
    const T = ES.data.shade(tone === 'p');
    const map = {
      skin: T.skin, hair: T.hair, top: T.metal, top2: T.cloth, shirt: T.cloth2, pants: T.cloth, shoe: T.cloth2, sole: T.hair,
      trim: T.rim, metal: T.metal, eye: T.eye, lining: T.cloth2, wood: T.wood, gem: tone === 'p' ? '#ff2d55' : T.main,
      cape: T.cloth2, plume: T.main, steel: T.belly, bone: T.belly, tusk: T.spark
    };
    const o = {};
    for (const k in sp.pal) o[k] = map[k] || T.cloth;
    if (hurt) for (const k in o) o[k] = mixc(o[k], '#ffffff', 0.55);
    c[key] = o;
    return o;
  }

  /* Dagas de Jinwoo: forma y color de cada arma (de perfil) */
  const BLADES = {
    daga: { len: 0.2, w: 0.03, steel: '#c3ccd8', edge: '#f2f6fb', grip: '#3a2f28', guard: '#6b7280' },
    kasaka: { len: 0.21, w: 0.04, curve: 0.5, steel: '#1d6b57', edge: '#5dffc5', grip: '#1c2a26', guard: '#2f4f45', glow: '#3dffb5' },
    matacaballeros: { len: 0.25, w: 0.033, steel: '#e3e9f3', edge: '#ffffff', grip: '#2b2f3a', guard: '#9aa3b5' },
    baruka: { len: 0.21, w: 0.026, steel: '#a6d6ee', edge: '#e6f8ff', grip: '#1d2a3a', guard: '#7fb6d6', glow: '#b3e5ff' },
    baran: { len: 0.24, w: 0.036, steel: '#1c2436', edge: '#9fd8ff', grip: '#120f1a', guard: '#3a2f55', glow: '#9fd8ff' }
  };

  /* Proporciones (fracción del alto H) */
  const PR = { hip: 0.505, torso: 0.3, thigh: 0.245, shin: 0.235, ankle: 0.035, upper: 0.17, fore: 0.15, head: 0.145 };
  const STRIDE = 1 / 0.12;      // unidades del mundo que avanza el personaje por radián de «walk» (battle.js)
  const CAD = 0.72;             // pasos más largos y menos frenéticos: fase de la zancada = walk × CAD
  const STANCE = 0.34;          // parte del ciclo con el pie en el suelo (al correr hay fase de vuelo)

  /* Postura de guardia de cada estilo: brazo cercano n=[hombro, codo], lejano f, inclinación, flexión */
  const IDLE = {
    fists: { n: [0.55, 2.15], f: [0.3, 2.35], lean: 0.09, crouch: 0.035 },
    dagger: { n: [0.5, 1.0], f: [0.35, 2.2], lean: 0.09, crouch: 0.035 },
    daggers: { n: [0.5, 1.0], f: [0.15, 1.25], lean: 0.1, crouch: 0.04 },
    staff: { n: [0.28, 1.0], f: [0.08, 0.3], lean: 0.03, crouch: 0.012 },
    shield: { n: [0.75, 1.3], f: [0.25, 0.75], lean: 0.06, crouch: 0.03 },
    sword: { n: [0.55, 0.95], f: [0.15, 0.55], lean: 0.08, crouch: 0.03 },
    greatsword: { n: [0.5, 1.05], f: [0.42, 1.2], lean: 0.08, crouch: 0.045 }
  };

  /* ============================================================
     Dibujo en batalla (de perfil, mirando a +x; (0,0) = los pies)
     ============================================================ */
  function drawPerson(ctx, a, pose, mono) {
    const sp = SPEC[a.body === 'jinwoo' ? (a.look || 'nigro') : a.who] || SPEC.nigro;
    // pose.shade: '' o el tono de sombra ('b' / 'p') si es una sombra de Jinwoo (Igris, Tusk)
    const C = mono ? null : pose.shade ? shadePal(sp, pose.shade, pose.hurt) : pose.hurt ? hurtPal(sp) : sp.pal;
    const broad = sp.broad || 1;                    // complexión: más ancho de hombros y cuerpo
    const col = function (k) { return mono || C[k] || C.top; };
    const H = 44 * (a.height || 1);
    const fem = sp.sex === 'f';
    const kind = a.body === 'jinwoo' ? (a.blades === 2 ? 'daggers' : a.blades ? 'dagger' : 'fists') : sp.weapon;
    const run = U.clamp(pose.blend != null ? pose.blend : pose.moving ? 1 : 0, 0, 1);
    const t = pose.time || 0, ph = (pose.walk || 0) * CAD, seed = pose.seed || 0;
    const atk = pose.atk > 0, p = 1 - (pose.atk || 0);
    const I = IDLE[kind];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    /* ---- Brazos: guardia ↔ carrera ---- */
    const cyc = frac(ph / TAU), sw = Math.cos(TAU * cyc);
    let nS, nE, fS, fE;
    if (kind === 'staff') { nS = 0.35 - 0.2 * sw; nE = 0.95; fS = 0.15 + 0.75 * sw; fE = 1.45 - 0.2 * sw; }
    else if (kind === 'shield') { nS = 0.72 - 0.15 * sw; nE = 1.25; fS = 0.25 + 0.55 * sw; fE = 1.2; }
    else if (kind === 'sword' || kind === 'greatsword') { nS = 0.45 - 0.45 * sw; nE = 0.95; fS = 0.15 + 0.75 * sw; fE = 1.45 - 0.2 * sw; }
    else { nS = 0.25 - 0.95 * sw; nE = 1.5 - 0.3 * sw; fS = 0.25 + 0.95 * sw; fE = 1.5 + 0.3 * sw; }
    const breath = Math.sin(t * 2.1 + seed) * 0.03;
    nS = U.lerp(I.n[0] + breath, nS, run); nE = U.lerp(I.n[1], nE, run);
    fS = U.lerp(I.f[0] - breath, fS, run); fE = U.lerp(I.f[1], fE, run);

    /* ---- Golpe: preparación, impacto y recogida ---- */
    let aLean = 0, lunge = 0, slashArm = null, staffAng = Math.PI - 0.12 + Math.sin(t * 1.7 + seed) * 0.03;
    if (atk) {
      const swingN = kind === 'dagger' || kind === 'sword' || kind === 'greatsword' || (kind === 'daggers' && !pose.alt);
      const swingF = kind === 'daggers' && pose.alt;
      if (kind === 'fists' || (kind === 'dagger' && pose.alt)) {
        // directo: el puño sale recto desde la guardia y vuelve
        const useF = kind === 'dagger' || pose.alt;
        const s0 = useF ? fS : nS, e0 = useF ? fE : nE;
        const s = keys(p, [[0, s0], [0.1, s0 - 0.22], [0.3, 1.52], [0.42, 1.47], [1, s0]]);
        const e = keys(p, [[0, e0], [0.1, e0 + 0.2], [0.3, 0.1], [0.42, 0.16], [1, e0]]);
        if (useF) { fS = s; fE = e; } else { nS = s; nE = e; }
        aLean = keys(p, [[0, 0], [0.1, -0.07], [0.3, 0.17], [1, 0]]);
        lunge = keys(p, [[0, 0], [0.3, 0.05], [1, 0]]);
      } else if (swingN || swingF) {
        // tajo diagonal: sube por detrás, baja cruzando por delante y sigue
        const up = kind === 'sword' && pose.alt;
        const s0 = swingF ? fS : nS, e0 = swingF ? fE : nE;
        const s = up ? keys(p, [[0, s0], [0.2, -0.45], [0.45, 2.35], [0.6, 2.5], [1, s0]])
          : keys(p, [[0, s0], [0.22, 2.6], [0.46, 0.3], [0.6, -0.2], [1, s0]]);
        const e = up ? keys(p, [[0, e0], [0.2, 0.7], [0.45, 0.25], [1, e0]])
          : keys(p, [[0, e0], [0.22, 1.25], [0.46, 0.22], [0.6, 0.45], [1, e0]]);
        if (swingF) { fS = s; fE = e; } else { nS = s; nE = e; }
        slashArm = swingF ? 'f' : 'n';
        aLean = keys(p, [[0, 0], [0.22, -0.1], [0.46, 0.26], [1, 0]]);
        lunge = keys(p, [[0, 0], [0.46, 0.06], [1, 0]]);
      } else if (kind === 'staff') {
        // conjuro: alza el bastón y lo apunta hacia delante
        nS = keys(p, [[0, nS], [0.3, 2.45], [0.55, 1.4], [1, nS]]);
        nE = keys(p, [[0, nE], [0.3, 0.3], [0.55, 0.15], [1, nE]]);
        staffAng = keys(p, [[0, staffAng], [0.3, Math.PI - 0.25], [0.55, 2.05], [1, staffAng]]);
        aLean = keys(p, [[0, 0], [0.3, -0.08], [0.55, 0.12], [1, 0]]);
      } else if (kind === 'shield') {
        // golpe de escudo hacia delante
        nS = keys(p, [[0, nS], [0.3, 1.4], [1, nS]]);
        nE = keys(p, [[0, nE], [0.3, 0.6], [1, nE]]);
        aLean = keys(p, [[0, 0], [0.3, 0.12], [1, 0]]);
        lunge = keys(p, [[0, 0], [0.3, 0.07], [1, 0]]);
      }
    }
    // Espadón: las dos manos en la empuñadura (el brazo de atrás sigue al de delante)
    if (kind === 'greatsword') { fS = nS - 0.06; fE = nE + 0.12; }

    /* ---- Tronco ---- */
    const lean = U.lerp(I.lean, 0.27, run) + Math.sin(ph * 2) * 0.025 * run + aLean;
    const crouch = U.lerp(I.crouch, 0.05, run) + Math.sin(t * 2.1 + seed) * 0.004 * (1 - run);
    const bob = run * H * 0.022 * Math.cos(2 * ph - 2.51);
    const Pv = { x: lunge * H + run * 0.012 * H, y: -(PR.hip - crouch) * H + bob };
    const Fx = Math.cos(lean), Fy = Math.sin(lean), Ux = Math.sin(lean), Uy = -Math.cos(lean);
    const tp = function (v, u) { return [Pv.x + (Fx * v + Ux * u) * H, Pv.y + (Fy * v + Uy * u) * H]; };
    const N = tp(0, PR.torso);                                     // base del cuello

    /* ---- Piernas (cinemática inversa) ---- */
    const scale = (pose.scale || 1) * broad;          // con el ancho extra, el paso se ajusta para no patinar
    const S = STANCE;
    // Lo que avanza el cuerpo mientras el pie pisa (en unidades del dibujo): así el pie no patina.
    // Con un tope para que la pierna llegue al suelo.
    const d = Math.min(0.46 * H, TAU * S * STRIDE / (CAD * scale));
    const footAt = function (off, idleX) {
      let x = idleX, y = 0, rot = 0;
      if (run > 0.001) {
        const c = frac((ph + off) / TAU);
        let rx, ry, rr;
        // El pie pisa un poco por delante de la cadera y despega bastante por detrás;
        // en el aire, el talón sube hacia atrás y la rodilla tira hacia delante.
        const fx = 0.38 * d, bx = -0.62 * d;
        if (c < S) {
          const u = c / S;
          // giro del pie: + = punta abajo (despegue), − = punta arriba (pisa con el talón)
          rx = U.lerp(fx, bx, u); ry = 0; rr = 0.6 * smooth((u - 0.55) / 0.45);
        } else {
          const u = (c - S) / (1 - S), e = smooth(u) * 0.6 + u * 0.4;
          rx = bez3(bx, bx - 0.06 * H, fx + 0.02 * H, fx, e);
          ry = bez3(0, -0.36 * H, -0.2 * H, 0, e);
          rr = U.lerp(0.9, -0.2, smooth(u * 1.15));
        }
        x = U.lerp(x, rx + 0.03 * H, run); y = U.lerp(0, ry, run); rot = U.lerp(0, rr, run);
      }
      return { x: x, y: y, rot: rot };
    };
    const footN = footAt(0, 0.09 * H + lunge * H * 0.9), footF = footAt(Math.PI, -0.075 * H);
    const legLen1 = PR.thigh * H, legLen2 = PR.shin * H;
    const legOf = function (ft, hx) {
      const lift = (ft.y < 0 ? 0 : Math.max(0, ft.rot) * 0.09) * H;    // al despegar, el talón sube
      const ax = ft.x, ay = ft.y - PR.ankle * H - lift;
      return Object.assign(ik(hx, Pv.y, ax, ay, legLen1, legLen2), { rot: ft.rot });
    };
    const legN = legOf(footN, Pv.x + 0.012 * H), legF = legOf(footF, Pv.x - 0.012 * H);

    /* ---- Brazos (cinemática directa; giran con el tronco) ---- */
    const shN = { x: N[0] + Fx * 0.008 * H - Ux * 0.035 * H, y: N[1] + Fy * 0.008 * H - Uy * 0.035 * H };
    const shF = { x: N[0] - Fx * 0.014 * H - Ux * 0.038 * H, y: N[1] - Fy * 0.014 * H - Uy * 0.038 * H };
    const L1 = PR.upper * H, L2 = PR.fore * H;
    const armN = fk(shN, nS + lean * 0.8, nE, L1, L2), armF = fk(shF, fS + lean * 0.8, fE, L1, L2);

    /* ---- Cabeza ---- */
    const hu = PR.head * H;
    const headRot = lean * 0.42 + (atk ? 0 : Math.sin(t * 1.3 + seed) * 0.015);
    const hc = { x: N[0] + Ux * 0.1 * H + Fx * 0.014 * H, y: N[1] + Uy * 0.1 * H + Fy * 0.014 * H };

    /* ============ Dibujo, de atrás hacia delante ============ */
    ctx.save();
    if (broad !== 1) ctx.scale(broad, 1);
    // Aura de sombra a los pies (Nigromante y Monarca)
    if (!mono && sp.aura) aura(ctx, H, t, seed, sp === SPEC.monarca, pose.tone === 'p');
    // Capa (Igris): cuelga de los hombros por detrás y ondea al correr
    if (sp.cape) cape();

    // Pelo largo que cae por la espalda (detrás de todo)
    if (sp.hair === 'long' || sp.hair === 'bob') {
      ctx.save(); ctx.translate(hc.x, hc.y); ctx.rotate(headRot); ctx.scale(hu, hu);
      hairBack(ctx, sp.hair, col('hair'), mono, run, t, seed);
      ctx.restore();
    }

    // Faldón trasero del abrigo (lo más lejano: forro y cola que ondea)
    const coat = COATS[sp.outfit];
    if (coat) coatPanel(ctx, 'back');

    // Brazo lejano (y su arma)
    drawArm(armF, false);
    // Pierna lejana, pierna cercana
    drawLeg(legF, false);
    drawLeg(legN, true);
    // Tronco y ropa
    drawTorso();
    if (coat) coatPanel(ctx, 'front');
    // Cuello y cabeza
    limb(ctx, N[0] - Fx * 0.004 * H, N[1] - Fy * 0.004 * H, hc.x - 0.004 * H, hc.y + 0.05 * H, (sp.head === 'orc' ? 0.034 : 0.026) * H, 0.024 * H,
      col(sp.head === 'helm' ? 'metal' : 'skin'), mono);
    if (!mono) {                                                   // sombra de la mandíbula sobre el cuello
      ctx.fillStyle = rgba(dark(C.skin, 0.5), 0.45);
      capsule(ctx, hc.x + 0.006 * H, hc.y + 0.045 * H, N[0] + Fx * 0.006 * H, N[1] - 0.01 * H, 0.016 * H, 0.008 * H);
    }
    collar();
    ctx.save(); ctx.translate(hc.x, hc.y); ctx.rotate(headRot); ctx.scale(hu, hu);
    headSide(ctx, sp, C, mono, run, t, seed, atk);
    ctx.restore();
    // Brazo cercano (por delante de todo) con su arma
    drawArm(armN, true);
    // Estela del ojo de Jinwoo
    if (!mono && sp.eyeGlow) eyeTrail(ctx, hc, headRot, hu, C.eye, sp, t, atk ? 1 : run > 0.3 ? 0.75 : 0.3);
    ctx.restore();
    return;

    /** Capa de Igris: de los hombros a las corvas; se queda atrás al correr. */
    function cape() {
      const flow = run * 0.2 * H + Math.sin(t * 2.3 + seed) * 0.012 * H;
      const wave = Math.sin(t * 3.1 + seed) * 0.02 * H;
      const pts = [tp(0.02, 0.318), tp(-0.085, 0.3), [Pv.x - 0.16 * H - flow * 0.7, -0.34 * H],
        [Pv.x - 0.2 * H - flow * 1.15, -0.1 * H + wave], [Pv.x - 0.07 * H - flow * 0.75, -0.08 * H - wave * 0.6], tp(-0.03, 0.12)];
      ctx.fillStyle = mono || dark(C.cape, 0.25);                       // forro (lo de atrás)
      ctx.beginPath(); smoothPath(ctx, pts, true); ctx.fill();
      if (mono) return;
      ctx.fillStyle = C.cape;
      ctx.beginPath();
      smoothPath(ctx, [pts[0], pts[1], [pts[2][0] + 0.02 * H, pts[2][1]], [pts[3][0] + 0.05 * H, pts[3][1] - 0.01 * H], [pts[4][0], pts[4][1] - 0.01 * H], pts[5]], true);
      ctx.fill();
      ctx.save(); ctx.clip();                                          // pliegues
      ctx.strokeStyle = rgba('#000000', 0.3); ctx.lineWidth = 0.012 * H;
      ctx.beginPath();
      ctx.moveTo(pts[1][0] + 0.03 * H, pts[1][1] + 0.04 * H); ctx.quadraticCurveTo(pts[2][0] + 0.04 * H, pts[2][1], pts[3][0] + 0.08 * H, pts[3][1]);
      ctx.moveTo(pts[0][0] - 0.03 * H, pts[0][1] + 0.06 * H); ctx.quadraticCurveTo(pts[5][0] - 0.06 * H, -0.3 * H, pts[4][0] + 0.02 * H, pts[4][1]);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = rgba(C.trim, 0.7); ctx.lineWidth = 0.008 * H;   // ribete dorado del bajo
      ctx.beginPath(); smoothPath(ctx, [[pts[3][0] + 0.05 * H, pts[3][1] - 0.01 * H], [pts[4][0], pts[4][1] - 0.01 * H]], false); ctx.stroke();
    }

    /* ---------- Piezas (cierres sobre el esqueleto) ---------- */
    function drawLeg(L, near) {
      const k = near ? 0 : 0.28;
      const pants = mono || dark(C.pants, k);
      const armoredLeg = sp.outfit === 'plate' || sp.outfit === 'lightarmor' || sp.outfit === 'knight';
      const shinCol = mono || dark(armoredLeg ? C.metal : C.pants, k);
      const hipX = L.ax, hipY = L.ay;
      limb(ctx, hipX, hipY, L.kx, L.ky, (fem ? 0.046 : 0.05) * H, 0.037 * H, pants, mono);
      if (sp.outfit === 'lightarmor' && !mono) {                    // muslo: malla oscura bajo la falda de placas
        ctx.fillStyle = dark(C.pants, k + 0.1);
        capsule(ctx, hipX, hipY, L.kx, L.ky, 0.03 * H, 0.024 * H);
      }
      limb(ctx, L.kx, L.ky, L.fx, L.fy, 0.035 * H, 0.025 * H, shinCol, mono);
      if (!mono && armoredLeg) {                                    // rodillera
        ctx.fillStyle = dark(C.metal, k * 0.6);
        ctx.beginPath(); ctx.arc(L.kx + 0.006 * H, L.ky, 0.03 * H, 0, TAU); ctx.fill();
        ctx.strokeStyle = dark(C.trim, k); ctx.lineWidth = 0.007 * H; ctx.stroke();
      }
      shoe(ctx, L.fx, L.fy, L.rot, H, near, mono);
    }

    function shoe(ctx2, ax, ay, rot, H2, near, m) {
      ctx2.save();
      ctx2.translate(ax, ay);
      ctx2.rotate(rot);
      const k = near ? 0 : 0.28;
      const h = PR.ankle * H2;
      ctx2.fillStyle = m || dark(C.shoe, k);
      ctx2.beginPath();
      ctx2.moveTo(-0.035 * H2, -0.012 * H2);
      ctx2.quadraticCurveTo(-0.045 * H2, h, -0.03 * H2, h);
      ctx2.lineTo(0.1 * H2, h);
      ctx2.quadraticCurveTo(0.115 * H2, h * 0.35, 0.07 * H2, -0.002 * H2);
      ctx2.quadraticCurveTo(0.03 * H2, -0.03 * H2, -0.02 * H2, -0.03 * H2);
      ctx2.closePath();
      ctx2.fill();
      if (!m) {
        ctx2.fillStyle = dark(C.sole, k);
        ctx2.fillRect(-0.036 * H2, h - 0.011 * H2, 0.148 * H2, 0.011 * H2);
        ctx2.fillStyle = rgba('#ffffff', 0.12);
        ctx2.fillRect(-0.01 * H2, -0.02 * H2, 0.06 * H2, 0.008 * H2);
      }
      ctx2.restore();
    }

    function drawArm(A, near) {
      const k = near ? 0 : 0.3;
      const plated = sp.outfit === 'plate' || sp.outfit === 'knight';
      const sleeve = mono || dark(plated ? C.metal : C.top, k);
      // el chamán lleva los antebrazos al aire
      const fore = mono || dark(plated || sp.outfit === 'armorcoat' ? (C.metal || C.top) : sp.outfit === 'shaman' ? C.skin : C.top, k);
      const female = fem ? 0.88 : 1;
      // Arma en la mano lejana (detrás del brazo)
      if (!near) weaponIn(A, false);
      limb(ctx, A.sx, A.sy, A.ex, A.ey, 0.033 * H * female, 0.027 * H * female, sleeve, mono);
      limb(ctx, A.ex, A.ey, A.hx, A.hy, 0.027 * H * female, 0.021 * H * female, fore, mono);
      if (!mono) {
        // puño de la manga
        const cuff = sp.outfit === 'armorcoat' || sp.outfit === 'coat' || sp.outfit === 'healer' || sp.outfit === 'knight' ? C.trim
          : sp.outfit === 'shaman' ? C.bone : dark(C.top, 0.25);
        ctx.strokeStyle = dark(cuff, k);
        ctx.lineWidth = 0.012 * H;
        const cx = U.lerp(A.ex, A.hx, 0.82), cy = U.lerp(A.ey, A.hy, 0.82);
        const nx = -(A.hy - A.ey), ny = A.hx - A.ex, nl = Math.hypot(nx, ny) || 1;
        ctx.beginPath();
        ctx.moveTo(cx + nx / nl * 0.024 * H, cy + ny / nl * 0.024 * H);
        ctx.lineTo(cx - nx / nl * 0.024 * H, cy - ny / nl * 0.024 * H);
        ctx.stroke();
      }
      if (near) weaponIn(A, true);
      // Mano (puño) encima del mango
      const gl = sp.outfit === 'armorcoat' || plated ? C && C.metal : null;
      ctx.fillStyle = mono || dark(gl || C.skin, k);
      ctx.beginPath();
      ctx.ellipse(A.hx + Math.sin(A.f) * 0.012 * H, A.hy + Math.cos(A.f) * 0.012 * H, 0.03 * H, 0.025 * H, -A.f, 0, TAU);
      ctx.fill();
      if (!mono) {
        ctx.strokeStyle = rgba(dark(gl || C.skin, 0.5), 0.5);
        ctx.lineWidth = 0.006 * H;
        ctx.beginPath();
        ctx.arc(A.hx + Math.sin(A.f) * 0.012 * H, A.hy + Math.cos(A.f) * 0.012 * H, 0.018 * H, -A.f - 0.6, -A.f + 0.9);
        ctx.stroke();
      }
      if (near && sp.outfit === 'plate') shield(A);
      if (!mono && near && kind === 'fists' && atk && p > 0.16 && p < 0.42) {
        // estela corta del directo
        ctx.strokeStyle = 'rgba(220, 235, 255, 0.45)';
        ctx.lineWidth = 0.045 * H;
        ctx.beginPath();
        ctx.moveTo(A.hx - Math.sin(A.f) * 0.16 * H, A.hy - Math.cos(A.f) * 0.16 * H);
        ctx.lineTo(A.hx - Math.sin(A.f) * 0.03 * H, A.hy - Math.cos(A.f) * 0.03 * H);
        ctx.stroke();
      }
      if (!mono && !near && kind === 'fists' && atk && pose.alt && p > 0.16 && p < 0.42) {
        ctx.strokeStyle = 'rgba(220, 235, 255, 0.35)';
        ctx.lineWidth = 0.04 * H;
        ctx.beginPath();
        ctx.moveTo(A.hx - Math.sin(A.f) * 0.14 * H, A.hy - Math.cos(A.f) * 0.14 * H);
        ctx.lineTo(A.hx, A.hy);
        ctx.stroke();
      }
    }

    /** Arma de cada mano según el estilo. */
    function weaponIn(A, near) {
      if (kind === 'fists') return;
      if (kind === 'dagger' || kind === 'daggers') {
        if (!near && kind === 'dagger') return;
        const st = BLADES[a.blade] || BLADES.daga;
        // la de delante, agarre normal; la de atrás (dos dagas), del revés
        const off = near ? 1.25 : Math.PI - 0.35;               // la de atrás va del revés
        const swinging = atk && slashArm === (near ? 'n' : 'f');
        if (swinging && !mono) trail(near, st, off);
        dagger(ctx, A.hx, A.hy, A.f + off, H, st, mono, swinging && p > 0.25 && p < 0.6);
      } else if (kind === 'sword') {
        if (!near) return;
        if (atk && slashArm === 'n' && !mono) trail(true, { len: 0.5, edge: '#ffe9a6' }, 1.3);
        sword(ctx, A.hx, A.hy, A.f + 1.3, H, mono);
      } else if (kind === 'greatsword') {
        if (!near) return;
        if (atk && slashArm === 'n' && !mono) trail(true, { len: 0.66, edge: C.plume || '#ffd0d0' }, 1.3);
        greatsword(ctx, A.hx, A.hy, A.f + 1.3, H, mono, C);
      } else if (kind === 'staff') {
        if (!near) return;
        staff(ctx, A.hx, A.hy, staffAng, H, mono, atk && p > 0.3 && p < 0.8, C && C.wood, C && C.gem, sp.staffTop, C && C.bone);
      } else if (kind === 'shield' && !near) {
        sword(ctx, A.hx, A.hy, A.f + 1.2, H * 0.7, mono, true);
      }
    }

    /** Estela del tajo: recorre las últimas posiciones de la punta del arma. */
    function trail(near, st, off) {
      if (p < 0.24 || p > 0.68) return;
      const pts = [];
      const shp = near ? shN : shF;
      const L = (st.len || 0.2) * H;
      const up = kind === 'sword' && pose.alt;
      for (let i = 0; i <= 6; i++) {
        const q = Math.max(0, p - 0.14 + i * 0.14 / 6);
        const s = up ? keys(q, [[0, 0.5], [0.2, -0.45], [0.45, 2.35], [0.6, 2.5], [1, 0.5]]) : keys(q, [[0, 0.5], [0.22, 2.6], [0.46, 0.3], [0.6, -0.2], [1, 0.5]]);
        const e = up ? keys(q, [[0, 1], [0.2, 0.7], [0.45, 0.25], [1, 1]]) : keys(q, [[0, 1], [0.22, 1.25], [0.46, 0.22], [0.6, 0.45], [1, 1]]);
        const R = fk(shp, s + lean * 0.8, e, L1, L2);
        const ang = R.f + off;
        pts.push([R.hx + Math.sin(ang) * L, R.hy + Math.cos(ang) * L, R.hx + Math.sin(ang) * L * 0.55, R.hy + Math.cos(ang) * L * 0.55]);
      }
      const op = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      const k = 1 - Math.abs(p - 0.44) / 0.24;
      ctx.fillStyle = rgba(st.edge || '#ffffff', 0.4 * Math.max(0, k));
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i][2], pts[i][3]);
      ctx.closePath();
      ctx.fill();
      ctx.globalCompositeOperation = op;
    }

    function shield(A) {
      const cx = A.hx + 0.025 * H, cy = A.hy - 0.02 * H;
      const w = 0.12 * H, h = 0.2 * H;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(lean * 0.5 + (atk ? 0.15 * Math.sin(p * Math.PI) : 0));
      ctx.fillStyle = mono || C.metal;
      ctx.beginPath();
      ctx.moveTo(-w * 0.55, -h * 0.55);
      ctx.quadraticCurveTo(0, -h * 0.7, w * 0.55, -h * 0.55);
      ctx.quadraticCurveTo(w * 0.62, h * 0.15, 0, h * 0.62);
      ctx.quadraticCurveTo(-w * 0.62, h * 0.15, -w * 0.55, -h * 0.55);
      ctx.closePath();
      ctx.fill();
      if (!mono) {
        ctx.save(); ctx.clip();
        ctx.fillStyle = rgba('#000000', 0.18);
        ctx.fillRect(0, -h, w, h * 2);
        ctx.restore();
        ctx.strokeStyle = C.trim; ctx.lineWidth = 0.012 * H; ctx.stroke();
        ctx.fillStyle = C.trim;                                    // emblema
        ctx.beginPath();
        ctx.moveTo(0, -h * 0.3); ctx.lineTo(w * 0.16, -h * 0.05); ctx.lineTo(0, h * 0.25); ctx.lineTo(-w * 0.16, -h * 0.05);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = rgba('#ffffff', 0.35);
        ctx.fillRect(-w * 0.42, -h * 0.48, w * 0.12, h * 0.6);
      }
      ctx.restore();
    }

    function drawTorso() {
      const top = col('top');
      const pts = fem
        ? [[-0.07, -0.015], [-0.058, 0.1], [-0.072, 0.21], [-0.064, 0.28], [-0.04, 0.312], [0.028, 0.316], [0.068, 0.27], [0.095, 0.21], [0.075, 0.16], [0.056, 0.1], [0.066, 0.02], [0.068, -0.015]]
        : [[-0.074, -0.015], [-0.066, 0.1], [-0.08, 0.2], [-0.072, 0.275], [-0.046, 0.312], [0.03, 0.318], [0.076, 0.27], [0.09, 0.2], [0.074, 0.11], [0.07, 0.03], [0.072, -0.015]];
      ctx.fillStyle = top;
      ctx.beginPath();
      smoothPath(ctx, pts.map(function (q) { return tp(q[0], q[1]); }), true);
      ctx.fill();
      if (mono) return;
      // Volumen: espalda en sombra y brillo en el pecho
      ctx.save();
      ctx.clip();
      ctx.fillStyle = rgba('#000000', 0.32);
      ctx.beginPath();
      smoothPath(ctx, [tp(-0.1, -0.02), tp(-0.03, -0.02), tp(-0.03, 0.15), tp(-0.025, 0.3), tp(-0.1, 0.32)], true);
      ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.07);
      ctx.beginPath();
      smoothPath(ctx, [tp(0.035, 0.29), tp(0.085, 0.24), tp(0.08, 0.16), tp(0.05, 0.2)], true);
      ctx.fill();
      ctx.restore();
      outfitTorso();
    }

    /** Detalles de la ropa sobre el tronco. */
    function outfitTorso() {
      const o = sp.outfit;
      const line = function (pts, c, w) {
        ctx.strokeStyle = c; ctx.lineWidth = w * H;
        ctx.beginPath(); smoothPath(ctx, pts.map(function (q) { return tp(q[0], q[1]); }), false); ctx.stroke();
      };
      const poly = function (pts, c) {
        ctx.fillStyle = c;
        ctx.beginPath(); smoothPath(ctx, pts.map(function (q) { return tp(q[0], q[1]); }), true); ctx.fill();
      };
      if (o === 'hoodie') {
        line([[0.07, 0.3], [0.078, 0.2], [0.07, 0.02]], rgba(C.trim, 0.55), 0.008);          // cremallera
        poly([[0.03, 0.318], [0.068, 0.3], [0.05, 0.27]], C.shirt);                         // camiseta
        poly([[-0.075, 0.02], [0.072, 0.02], [0.072, -0.016], [-0.074, -0.016]], C.top2);  // bajo de la sudadera
        line([[0.045, 0.29], [0.05, 0.22]], rgba(C.trim, 0.8), 0.005);                       // cordón
      } else if (o === 'coat' || o === 'armorcoat') {
        poly([[0.04, 0.31], [0.074, 0.27], [0.08, 0.15], [0.062, 0.12], [0.05, 0.2]], C.shirt);   // camisa por el abrigo abierto
        line([[0.03, 0.315], [0.066, 0.24], [0.07, 0.12], [0.074, 0.0]], rgba(C.trim, 0.75), 0.008); // solapa
        poly([[-0.077, 0.115], [0.075, 0.115], [0.074, 0.088], [-0.072, 0.088]], '#090a10');        // cinturón
        ctx.fillStyle = o === 'armorcoat' ? C.trim : '#8f9bc4';
        const b = tp(0.06, 0.102);
        ctx.fillRect(b[0] - 0.009 * H, b[1] - 0.009 * H, 0.018 * H, 0.018 * H);
        if (o === 'armorcoat') {
          poly([[-0.05, 0.285], [0.07, 0.262], [0.082, 0.19], [0.06, 0.135], [-0.045, 0.135]], C.metal);   // peto
          line([[-0.045, 0.235], [0.075, 0.22]], rgba(C.trim, 0.85), 0.006);
          line([[-0.045, 0.185], [0.075, 0.175]], rgba(C.trim, 0.85), 0.006);
          const g = tp(0.02, 0.21);
          glow(ctx, g[0], g[1], 0.05 * H, C.trim, 0.35 + Math.sin(t * 3) * 0.1);
        }
      } else if (o === 'healer') {
        line([[0.03, 0.315], [0.07, 0.24], [0.07, 0.12], [0.072, -0.01]], C.trim, 0.012);
        poly([[0.035, 0.31], [0.066, 0.27], [0.05, 0.24]], C.shirt);
        poly([[-0.07, 0.115], [0.07, 0.115], [0.068, 0.092], [-0.066, 0.092]], '#7a5a42');
      } else if (o === 'plate') {
        poly([[-0.055, 0.29], [0.075, 0.27], [0.09, 0.19], [0.07, 0.11], [-0.06, 0.11]], light(C.metal, 0.08));
        line([[0.02, 0.29], [0.075, 0.2], [0.065, 0.12]], rgba(C.trim, 0.9), 0.008);
        line([[-0.06, 0.112], [0.072, 0.112]], C.trim, 0.012);
        poly([[-0.07, 0.1], [0.07, 0.1], [0.075, 0.0], [-0.075, 0.0]], dark(C.metal, 0.12));        // faldar
        line([[-0.072, 0.05], [0.074, 0.05]], rgba(dark(C.metal, 0.4), 0.8), 0.006);
      } else if (o === 'suit') {
        poly([[0.03, 0.316], [0.074, 0.27], [0.066, 0.17], [0.05, 0.23]], C.shirt);
        line([[0.052, 0.3], [0.06, 0.22], [0.058, 0.18]], '#111111', 0.014);                       // corbata
        line([[0.028, 0.316], [0.05, 0.25], [0.066, 0.17], [0.072, 0.0]], rgba(dark(C.top, 0.5), 0.9), 0.01);  // solapa
      } else if (o === 'lightarmor') {
        poly([[-0.04, 0.29], [0.06, 0.28], [0.1, 0.21], [0.08, 0.15], [0.04, 0.13], [-0.04, 0.14]], C.metal);   // peto
        line([[0.0, 0.29], [0.06, 0.28], [0.1, 0.21], [0.08, 0.15]], C.trim, 0.008);
        poly([[-0.068, 0.04], [0.068, 0.04], [0.08, -0.06], [-0.075, -0.06]], C.metal);              // faldar de placas
        line([[-0.075, -0.06], [0.08, -0.06]], C.trim, 0.008);
        line([[-0.068, 0.04], [0.068, 0.04]], C.trim, 0.006);
      } else if (o === 'knight') {
        // Armadura completa carmesí con filos dorados: peto con arista, cinturón y faldar de placas
        poly([[-0.062, 0.296], [0.082, 0.276], [0.098, 0.19], [0.078, 0.1], [-0.066, 0.1]], light(C.metal, 0.1));
        line([[0.012, 0.296], [0.084, 0.2], [0.072, 0.108]], rgba(C.trim, 0.95), 0.009);
        line([[-0.05, 0.205], [0.088, 0.192]], rgba(dark(C.metal, 0.5), 0.8), 0.006);
        line([[-0.048, 0.155], [0.084, 0.146]], rgba(dark(C.metal, 0.5), 0.6), 0.005);
        line([[-0.068, 0.104], [0.078, 0.104]], C.trim, 0.013);
        poly([[-0.074, 0.094], [0.076, 0.094], [0.088, -0.03], [-0.082, -0.03]], dark(C.metal, 0.12));
        line([[-0.078, 0.034], [0.082, 0.034]], rgba(dark(C.metal, 0.5), 0.8), 0.006);
        line([[-0.082, -0.028], [0.088, -0.028]], rgba(C.trim, 0.85), 0.007);
        const g = tp(0.045, 0.24);
        ctx.fillStyle = rgba('#ffffff', 0.16);
        ctx.beginPath(); ctx.ellipse(g[0], g[1], 0.022 * H, 0.04 * H, lean, 0, TAU); ctx.fill();
      } else if (o === 'shaman') {
        // Túnica de chamán: borde bordado, faja de cuero con calaveritas y pecho de piel verde asomando
        poly([[0.036, 0.316], [0.078, 0.29], [0.072, 0.2], [0.05, 0.25]], C.skin);
        line([[0.03, 0.318], [0.074, 0.22], [0.078, 0.0]], rgba(C.trim, 0.9), 0.012);
        poly([[-0.08, 0.13], [0.082, 0.13], [0.08, 0.092], [-0.078, 0.092]], C.shirt);
        for (let i = 0; i < 3; i++) {
          const b = tp(-0.04 + i * 0.045, 0.112);
          ctx.fillStyle = C.bone;
          ctx.beginPath(); ctx.arc(b[0], b[1], 0.012 * H, 0, TAU); ctx.fill();
          ctx.fillStyle = rgba('#000000', 0.55);
          ctx.fillRect(b[0] - 0.006 * H, b[1] - 0.003 * H, 0.004 * H, 0.004 * H);
          ctx.fillRect(b[0] + 0.002 * H, b[1] - 0.003 * H, 0.004 * H, 0.004 * H);
        }
      }
    }

    /** Cuello alto del abrigo, capucha o gola: alrededor del cuello, delante del tronco. */
    function collar() {
      const o = sp.outfit;
      if (o === 'coat' || o === 'armorcoat') {
        const pts = [tp(-0.058, 0.3), tp(-0.07, 0.37), tp(-0.035, 0.375), tp(0.0, 0.33), tp(0.02, 0.3)];
        ctx.fillStyle = mono || C.top2;
        ctx.beginPath(); smoothPath(ctx, pts, true); ctx.fill();
        if (!mono) {
          ctx.strokeStyle = rgba(C.trim, 0.8); ctx.lineWidth = 0.007 * H;
          ctx.beginPath(); smoothPath(ctx, [pts[1], pts[2], pts[3]], false); ctx.stroke();
        }
        if (o === 'armorcoat') {                                   // hombrera del Monarca
          ctx.save();
          ctx.translate(shN.x, shN.y);
          ctx.rotate(lean - 0.2);
          ctx.fillStyle = mono || C.metal;
          ctx.beginPath(); ctx.ellipse(0.006 * H, -0.006 * H, 0.06 * H, 0.04 * H, 0, 0, TAU); ctx.fill();
          if (!mono) {
            ctx.strokeStyle = rgba(C.trim, 0.85); ctx.lineWidth = 0.008 * H; ctx.stroke();
            ctx.beginPath(); ctx.ellipse(0.006 * H, 0.006 * H, 0.045 * H, 0.022 * H, 0, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
          }
          ctx.restore();
        }
      } else if (o === 'hoodie') {
        ctx.fillStyle = mono || C.top2;
        const c = tp(-0.045, 0.3);
        ctx.beginPath(); ctx.ellipse(c[0], c[1], 0.05 * H, 0.03 * H, lean - 0.35, 0, TAU); ctx.fill();
        if (!mono) {
          ctx.strokeStyle = rgba('#000000', 0.35); ctx.lineWidth = 0.006 * H;
          ctx.beginPath(); ctx.ellipse(c[0], c[1], 0.032 * H, 0.016 * H, lean - 0.35, 0, Math.PI); ctx.stroke();
        }
      } else if (o === 'plate' || o === 'lightarmor') {
        ctx.save();
        ctx.translate(shN.x, shN.y);
        ctx.rotate(lean - 0.15);
        ctx.fillStyle = mono || C.metal;
        ctx.beginPath(); ctx.ellipse(0.004 * H, -0.004 * H, 0.052 * H, 0.034 * H, 0, 0, TAU); ctx.fill();
        if (!mono) {
          ctx.fillStyle = rgba('#ffffff', 0.35);
          ctx.beginPath(); ctx.ellipse(-0.01 * H, -0.018 * H, 0.03 * H, 0.01 * H, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = C.trim; ctx.lineWidth = 0.007 * H;
          ctx.beginPath(); ctx.ellipse(0.004 * H, -0.004 * H, 0.052 * H, 0.034 * H, 0, 0, TAU); ctx.stroke();
        }
        ctx.restore();
      } else if (o === 'suit' || o === 'healer') {
        ctx.fillStyle = mono || C.top2;
        ctx.beginPath(); smoothPath(ctx, [tp(-0.05, 0.3), tp(-0.04, 0.34), tp(0.0, 0.33), tp(0.02, 0.305)], true); ctx.fill();
      } else if (o === 'knight') {
        // gola y hombrera grande de varias láminas con filo dorado
        ctx.fillStyle = mono || dark(C.metal, 0.1);
        ctx.beginPath(); smoothPath(ctx, [tp(-0.055, 0.29), tp(-0.05, 0.35), tp(0.0, 0.355), tp(0.03, 0.3)], true); ctx.fill();
        ctx.save();
        ctx.translate(shN.x, shN.y);
        ctx.rotate(lean - 0.18);
        for (let i = 2; i >= 0; i--) {
          const yy = i * 0.026 * H, rx = (0.07 - i * 0.008) * H, ry = (0.046 - i * 0.006) * H;
          ctx.fillStyle = mono || (i ? dark(C.metal, 0.08 * i) : C.metal);
          ctx.beginPath(); ctx.ellipse(0.004 * H, yy - 0.008 * H, rx, ry, 0, Math.PI, TAU); ctx.lineTo(rx, yy); ctx.closePath(); ctx.fill();
          if (!mono) { ctx.strokeStyle = C.trim; ctx.lineWidth = 0.006 * H; ctx.beginPath(); ctx.ellipse(0.004 * H, yy - 0.008 * H, rx, ry, 0, Math.PI, TAU); ctx.stroke(); }
        }
        if (!mono) {
          ctx.fillStyle = rgba('#ffffff', 0.3);
          ctx.beginPath(); ctx.ellipse(-0.01 * H, -0.034 * H, 0.035 * H, 0.009 * H, 0, 0, TAU); ctx.fill();
        }
        ctx.restore();
      } else if (o === 'shaman') {
        // manto de piel sobre los hombros y collar de colmillos
        ctx.fillStyle = mono || C.shirt;
        ctx.beginPath(); smoothPath(ctx, [tp(-0.085, 0.27), tp(-0.07, 0.35), tp(0.0, 0.36), tp(0.07, 0.32), tp(0.06, 0.27), tp(0.0, 0.29)], true); ctx.fill();
        if (!mono) {
          ctx.strokeStyle = rgba(dark(C.shirt, 0.4), 0.8); ctx.lineWidth = 0.006 * H;
          for (let i = 0; i < 5; i++) {
            const a0 = tp(-0.07 + i * 0.03, 0.345), a1 = tp(-0.075 + i * 0.03, 0.29);
            ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.stroke();
          }
          for (let i = 0; i < 5; i++) {
            const b = tp(0.01 + i * 0.014, 0.3 - i * 0.022);
            ctx.fillStyle = C.bone;
            ctx.beginPath(); ctx.moveTo(b[0] - 0.006 * H, b[1]); ctx.lineTo(b[0] + 0.006 * H, b[1]); ctx.lineTo(b[0] + 0.004 * H, b[1] + 0.02 * H); ctx.closePath(); ctx.fill();
          }
        }
      }
    }

    /** Faldones del abrigo: 'back' (forro y cola, detrás de las piernas) o 'front' (cubre los muslos). */
    function coatPanel(ctx2, layer) {
      const c = COATS[sp.outfit];
      const ext = c.len;
      const trailX = run * (0.12 + 0.035 * Math.sin(ph * 2)) * H + Math.sin(t * 2.2 + seed) * 0.012 * H;
      const hemOf = function (L, fwd) {
        const vx = L.kx - L.ax, vy = L.ky - L.ay;
        return [L.kx + vx * ext + fwd * 0.035 * H, L.ky + vy * ext];
      };
      const hN = hemOf(legN, 1), hF = hemOf(legF, -1);
      const front = hN[0] > hF[0] ? hN : hF, back = hN[0] > hF[0] ? hF : hN;
      if (layer === 'back') {
        const tail = [Math.min(back[0], Pv.x - 0.06 * H) - trailX, Math.min(back[1], front[1]) - run * 0.05 * H];
        ctx2.fillStyle = mono || C.lining;
        ctx2.beginPath();
        smoothPath(ctx2, [tp(-0.072, 0.12), tp(-0.082, 0.0), tail, [U.lerp(back[0], front[0], 0.5), Math.max(back[1], front[1]) + 0.01 * H], front, tp(0.06, 0.0), tp(0.06, 0.12)], true);
        ctx2.fill();
        return;
      }
      const tail = [Math.min(back[0], Pv.x - 0.05 * H) - trailX * 0.75, back[1] - run * 0.035 * H];
      const mid = [U.lerp(tail[0], front[0], 0.5), Math.max(tail[1], front[1]) + 0.012 * H];
      const pts = [tp(-0.075, 0.13), tp(-0.084, 0.0), tail, mid, front, tp(0.074, 0.0), tp(0.072, 0.13)];
      ctx2.fillStyle = mono || C.top;
      ctx2.beginPath(); smoothPath(ctx2, pts, true); ctx2.fill();
      if (mono) return;
      // pliegues y sombra de la parte de atrás
      ctx2.save(); ctx2.clip();
      ctx2.fillStyle = rgba('#000000', 0.28);
      ctx2.beginPath(); smoothPath(ctx2, [tp(-0.1, 0.13), tp(-0.02, 0.1), [U.lerp(tail[0], mid[0], 0.6), mid[1] + 0.02 * H], [tail[0] - 0.05 * H, tail[1] + 0.02 * H]], true); ctx2.fill();
      ctx2.strokeStyle = rgba('#000000', 0.35); ctx2.lineWidth = 0.008 * H;
      ctx2.beginPath();
      const h0 = tp(0.0, 0.02), h1 = tp(0.04, 0.0);
      ctx2.moveTo(h0[0], h0[1]); ctx2.quadraticCurveTo(U.lerp(h0[0], mid[0], 0.5) - 0.01 * H, U.lerp(h0[1], mid[1], 0.5), mid[0], mid[1]);
      ctx2.moveTo(h1[0], h1[1]); ctx2.quadraticCurveTo(U.lerp(h1[0], front[0], 0.5), U.lerp(h1[1], front[1], 0.5), U.lerp(mid[0], front[0], 0.55), U.lerp(mid[1], front[1], 0.55));
      ctx2.stroke();
      ctx2.restore();
      // ribete del borde delantero y del bajo
      ctx2.strokeStyle = rgba(C.trim, sp.outfit === 'armorcoat' ? 0.9 : 0.6);
      ctx2.lineWidth = 0.008 * H;
      ctx2.beginPath(); smoothPath(ctx2, [tp(0.072, 0.13), tp(0.074, 0.0), front, mid, tail], false); ctx2.stroke();
      if (sp.outfit === 'armorcoat') glow(ctx2, front[0], front[1], 0.05 * H, C.trim, 0.25);
    }
  }

  const COATS = { coat: { len: 0.42 }, armorcoat: { len: 0.32 }, healer: { len: 0.08 }, suit: { len: -0.55 }, shaman: { len: 0.62 } };

  /** Pierna: dos huesos; la rodilla siempre dobla hacia delante. */
  function ik(ax, ay, tx, ty, l1, l2) {
    let dx = tx - ax, dy = ty - ay;
    let dd = Math.hypot(dx, dy);
    const max = (l1 + l2) * 0.999;
    if (dd > max) { dx *= max / dd; dy *= max / dd; dd = max; }
    if (dd < 1e-4) dd = 1e-4;
    const base = Math.atan2(dy, dx);
    const c = U.clamp((l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd), -1, 1);
    const ang = base - Math.acos(c);
    return { ax: ax, ay: ay, kx: ax + Math.cos(ang) * l1, ky: ay + Math.sin(ang) * l1, fx: ax + dx, fy: ay + dy };
  }
  /** Brazo: s = ángulo del brazo (0 = hacia abajo, + hacia delante), e = flexión del codo. */
  function fk(sh, s, e, l1, l2) {
    const ex = sh.x + Math.sin(s) * l1, ey = sh.y + Math.cos(s) * l1;
    const f = s + e;
    return { sx: sh.x, sy: sh.y, ex: ex, ey: ey, hx: ex + Math.sin(f) * l2, hy: ey + Math.cos(f) * l2, f: f };
  }

  /* ---------- Armas ---------- */
  function dagger(ctx, hx, hy, ang, H, st, mono, hot) {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(-ang);
    const L = st.len * H, w = st.w * H;
    // mango y pomo (asoman por detrás del puño)
    ctx.fillStyle = mono || st.grip;
    ctx.fillRect(-w * 0.32, -0.05 * H, w * 0.64, 0.06 * H);
    ctx.beginPath(); ctx.arc(0, -0.052 * H, w * 0.45, 0, TAU); ctx.fill();
    // guarda
    ctx.strokeStyle = mono || st.guard;
    ctx.lineWidth = 0.014 * H;
    ctx.beginPath(); ctx.moveTo(-w * 1.15, 0.012 * H); ctx.lineTo(w * 1.15, 0.012 * H); ctx.stroke();
    // hoja (Kasaka: curva como un colmillo)
    const cv = (st.curve || 0) * w;
    ctx.fillStyle = mono || st.steel;
    ctx.beginPath();
    ctx.moveTo(-w / 2, 0.018 * H);
    ctx.quadraticCurveTo(-w / 2 - cv * 0.4, L * 0.55, -cv, L);
    ctx.quadraticCurveTo(w * 0.55 + cv * 0.3, L * 0.6, w / 2, 0.018 * H);
    ctx.closePath();
    ctx.fill();
    if (!mono) {
      ctx.strokeStyle = st.edge;
      ctx.lineWidth = 0.006 * H;
      ctx.beginPath(); ctx.moveTo(w / 2, 0.02 * H); ctx.quadraticCurveTo(w * 0.55 + cv * 0.3, L * 0.6, -cv, L); ctx.stroke();
      ctx.strokeStyle = rgba('#000000', 0.3);
      ctx.lineWidth = 0.004 * H;
      ctx.beginPath(); ctx.moveTo(0, 0.03 * H); ctx.lineTo(-cv * 0.5, L * 0.7); ctx.stroke();
      if (st.glow) glow(ctx, -cv * 0.5, L * 0.55, 0.07 * H, st.glow, hot ? 0.8 : 0.3);
      else if (hot) glow(ctx, 0, L * 0.8, 0.06 * H, st.edge, 0.6);
    }
    ctx.restore();
  }
  function sword(ctx, hx, hy, ang, H, mono, short) {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(-ang);
    const L = (short ? 0.32 : 0.5) * H, w = 0.03 * H;
    ctx.fillStyle = mono || '#3a3226';
    ctx.fillRect(-w * 0.3, -0.07 * H, w * 0.6, 0.08 * H);
    ctx.fillStyle = mono || '#d8b24a';
    ctx.beginPath(); ctx.arc(0, -0.072 * H, w * 0.45, 0, TAU); ctx.fill();
    ctx.strokeStyle = mono || '#d8b24a';
    ctx.lineWidth = 0.014 * H;
    ctx.beginPath(); ctx.moveTo(-w * 1.6, 0.012 * H); ctx.lineTo(w * 1.6, 0.012 * H); ctx.stroke();
    ctx.fillStyle = mono || '#e9eef5';
    ctx.beginPath();
    ctx.moveTo(-w / 2, 0.02 * H); ctx.lineTo(w / 2, 0.02 * H); ctx.lineTo(w * 0.42, L * 0.9); ctx.lineTo(0, L); ctx.lineTo(-w * 0.42, L * 0.9);
    ctx.closePath(); ctx.fill();
    if (!mono) {
      ctx.strokeStyle = rgba('#8a96a8', 0.9); ctx.lineWidth = 0.004 * H;
      ctx.beginPath(); ctx.moveTo(0, 0.025 * H); ctx.lineTo(0, L * 0.88); ctx.stroke();
    }
    ctx.restore();
  }
  /** Espadón de Igris: hoja larga y ancha, guarda en cruz y empuñadura para dos manos. */
  function greatsword(ctx, hx, hy, ang, H, mono, C) {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(-ang);
    const L = 0.64 * H, w = 0.056 * H;
    ctx.fillStyle = mono || (C && C.wood) || '#2a1a12';                 // empuñadura larga (asoma entre las manos)
    ctx.fillRect(-w * 0.22, -0.12 * H, w * 0.44, 0.13 * H);
    ctx.fillStyle = mono || (C && C.trim) || '#d6a548';                 // pomo y guarda
    ctx.beginPath(); ctx.arc(0, -0.124 * H, w * 0.34, 0, TAU); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-w * 1.9, 0.004 * H); ctx.quadraticCurveTo(0, -0.012 * H, w * 1.9, 0.004 * H);
    ctx.lineTo(w * 1.7, 0.026 * H); ctx.quadraticCurveTo(0, 0.012 * H, -w * 1.7, 0.026 * H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = mono || (C && C.steel) || '#cfd5df';                // hoja
    ctx.beginPath();
    ctx.moveTo(-w / 2, 0.024 * H); ctx.lineTo(w / 2, 0.024 * H); ctx.lineTo(w * 0.44, L * 0.88); ctx.lineTo(0, L); ctx.lineTo(-w * 0.44, L * 0.88);
    ctx.closePath(); ctx.fill();
    if (!mono) {
      ctx.fillStyle = rgba('#000000', 0.22);                            // medio filo en sombra
      ctx.beginPath(); ctx.moveTo(0, 0.024 * H); ctx.lineTo(w / 2, 0.024 * H); ctx.lineTo(w * 0.44, L * 0.88); ctx.lineTo(0, L); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba(dark(C.steel || '#cfd5df', 0.45), 0.9); ctx.lineWidth = 0.007 * H;   // acanaladura
      ctx.beginPath(); ctx.moveTo(0, 0.04 * H); ctx.lineTo(0, L * 0.7); ctx.stroke();
      ctx.fillStyle = C.gem || '#ff5252';                               // gema de la guarda
      ctx.beginPath(); ctx.arc(0, 0.012 * H, w * 0.22, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /** Bastón de mago agarrado a un tercio; arriba, un engaste con su gema (verde de Joo-Hee, fuego de Jong-In)
   *  o, en el de Kargalgan, una calavera que sujeta la gema. */
  function staff(ctx, hx, hy, ang, H, mono, hot, wood, gem, top, bone) {
    const dx = Math.sin(ang), dy = Math.cos(ang);
    const x0 = hx - dx * 0.34 * H, y0 = hy - dy * 0.34 * H, x1 = hx + dx * 0.44 * H, y1 = hy + dy * 0.44 * H;
    ctx.strokeStyle = mono || wood || '#5a4636';
    ctx.lineWidth = 0.024 * H;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    if (top === 'skull') {
      const sx = x1 + dx * 0.05 * H, sy = y1 + dy * 0.05 * H;
      ctx.fillStyle = mono || bone || '#e9dfc6';
      ctx.beginPath(); ctx.arc(sx, sy, 0.05 * H, 0, TAU); ctx.fill();                       // calavera
      ctx.beginPath(); ctx.ellipse(sx - dx * 0.04 * H, sy - dy * 0.04 * H, 0.032 * H, 0.024 * H, -ang, 0, TAU); ctx.fill();   // mandíbula
      // cuernos curvos a los lados
      ctx.strokeStyle = mono || bone || '#e9dfc6'; ctx.lineWidth = 0.012 * H;
      const nx = -dy, ny = dx;
      ctx.beginPath();
      ctx.moveTo(sx + nx * 0.04 * H, sy + ny * 0.04 * H); ctx.quadraticCurveTo(sx + nx * 0.1 * H + dx * 0.02 * H, sy + ny * 0.1 * H + dy * 0.02 * H, sx + nx * 0.08 * H + dx * 0.08 * H, sy + ny * 0.08 * H + dy * 0.08 * H);
      ctx.moveTo(sx - nx * 0.04 * H, sy - ny * 0.04 * H); ctx.quadraticCurveTo(sx - nx * 0.1 * H + dx * 0.02 * H, sy - ny * 0.1 * H + dy * 0.02 * H, sx - nx * 0.08 * H + dx * 0.08 * H, sy - ny * 0.08 * H + dy * 0.08 * H);
      ctx.stroke();
      if (mono) return;
      ctx.fillStyle = rgba('#000000', 0.7);                                                   // cuencas
      ctx.beginPath(); ctx.arc(sx + nx * 0.018 * H, sy + ny * 0.018 * H, 0.012 * H, 0, TAU); ctx.arc(sx - nx * 0.018 * H, sy - ny * 0.018 * H, 0.012 * H, 0, TAU); ctx.fill();
      const gx = sx + dx * 0.065 * H, gy = sy + dy * 0.065 * H;                                // gema sobre la calavera
      ctx.fillStyle = gem || '#ff6a2a';
      ctx.beginPath(); ctx.arc(gx, gy, 0.026 * H, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.arc(gx - 0.008 * H, gy - 0.008 * H, 0.008 * H, 0, TAU); ctx.fill();
      glow(ctx, gx, gy, (hot ? 0.22 : 0.1) * H, gem || '#ff6a2a', hot ? 0.95 : 0.55);
      glow(ctx, sx + nx * 0.018 * H, sy + ny * 0.018 * H, 0.03 * H, gem || '#ff6a2a', 0.5);
      return;
    }
    // engaste: dos garras que abrazan la gema
    const gx = x1 + dx * 0.035 * H, gy = y1 + dy * 0.035 * H, nx = -dy, ny = dx;
    ctx.lineWidth = 0.014 * H;
    ctx.beginPath();
    ctx.moveTo(x1 + nx * 0.035 * H, y1 + ny * 0.035 * H);
    ctx.quadraticCurveTo(gx + nx * 0.06 * H, gy + ny * 0.06 * H, gx + dx * 0.045 * H + nx * 0.012 * H, gy + dy * 0.045 * H + ny * 0.012 * H);
    ctx.moveTo(x1 - nx * 0.035 * H, y1 - ny * 0.035 * H);
    ctx.quadraticCurveTo(gx - nx * 0.06 * H, gy - ny * 0.06 * H, gx + dx * 0.045 * H - nx * 0.012 * H, gy + dy * 0.045 * H - ny * 0.012 * H);
    ctx.stroke();
    ctx.fillStyle = mono || gem || '#9fd8ff';
    ctx.beginPath(); ctx.arc(gx, gy, 0.03 * H, 0, TAU); ctx.fill();
    if (mono) return;
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 0.007 * H;
    ctx.beginPath(); ctx.moveTo(x0 - dy * 0.006 * H, y0 + dx * 0.006 * H); ctx.lineTo(x1 - dy * 0.006 * H, y1 + dx * 0.006 * H); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(gx - 0.01 * H, gy - 0.01 * H, 0.009 * H, 0, TAU); ctx.fill();
    glow(ctx, gx, gy, (hot ? 0.2 : 0.09) * H, gem || '#9fd8ff', hot ? 0.95 : 0.5);
  }

  /* ---------- Aura del Nigromante / Monarca (humo que sube: azul oscuro; morado con el Orbe) ---------- */
  function aura(ctx, H, t, seed, mon, purple) {
    const n = mon ? 5 : 3;
    const gc = purple ? (mon ? '#7a2cff' : '#5b3fd9') : (mon ? '#2a5cff' : '#1f4fd0');
    glow(ctx, 0, -H * (mon ? 0.42 : 0.3), H * (mon ? 1.0 : 0.6), gc, (mon ? 0.3 : 0.2) + Math.sin(t * 3) * 0.04);
    ctx.fillStyle = purple ? (mon ? 'rgba(84, 24, 170, 0.42)' : 'rgba(52, 24, 128, 0.38)')
      : (mon ? 'rgba(20, 50, 160, 0.42)' : 'rgba(14, 34, 118, 0.38)');
    for (let i = 0; i < n; i++) {
      const ph = t * (mon ? 2.1 : 1.6) + i * 2.1 + seed;
      const x = (i - (n - 1) / 2) * H * (mon ? 0.11 : 0.13) + Math.sin(ph) * H * 0.03;
      const top = -H * (mon ? 0.42 + 0.18 * Math.sin(ph * 0.7) : 0.22 + 0.1 * Math.sin(ph * 0.7));
      ctx.beginPath();
      ctx.moveTo(x - H * 0.05, 0);
      ctx.quadraticCurveTo(x - H * 0.06, top * 0.5, x + Math.sin(ph * 1.3) * H * 0.06, top);
      ctx.quadraticCurveTo(x + H * 0.05, top * 0.5, x + H * 0.05, 0);
      ctx.closePath();
      ctx.fill();
    }
  }

  /* ============================================================
     Cabeza de perfil (unidades: 1 = alto de la cabeza; centro en 0,0; cara hacia +x)
     ============================================================ */
  function headSide(ctx, sp, C, mono, run, t, seed, atk) {
    if (sp.head === 'helm') { helmSide(ctx, C, mono, run, t, seed); return; }
    if (sp.head === 'orc') { orcSide(ctx, C, mono, run, t, seed); return; }
    const fem = sp.sex === 'f';
    const skin = mono || C.skin;
    // Cráneo y cara
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-0.05, -0.5);
    ctx.quadraticCurveTo(0.3, -0.52, 0.36, -0.25);
    ctx.quadraticCurveTo(0.385, -0.15, 0.355, -0.1);
    ctx.lineTo(0.37, -0.04);
    if (fem) {
      ctx.quadraticCurveTo(0.415, 0.05, 0.42, 0.085);
      ctx.lineTo(0.38, 0.12);
      ctx.quadraticCurveTo(0.4, 0.17, 0.385, 0.2);
      ctx.quadraticCurveTo(0.37, 0.225, 0.38, 0.25);
      ctx.quadraticCurveTo(0.35, 0.34, 0.27, 0.37);
      ctx.quadraticCurveTo(0.12, 0.39, -0.02, 0.28);
    } else {
      ctx.quadraticCurveTo(0.43, 0.06, 0.445, 0.095);
      ctx.lineTo(0.39, 0.13);
      ctx.quadraticCurveTo(0.41, 0.18, 0.395, 0.21);
      ctx.quadraticCurveTo(0.375, 0.235, 0.39, 0.26);
      ctx.quadraticCurveTo(0.375, 0.36, 0.3, 0.4);
      ctx.quadraticCurveTo(0.12, 0.42, -0.02, 0.3);
    }
    ctx.quadraticCurveTo(-0.14, 0.2, -0.2, 0.1);
    ctx.quadraticCurveTo(-0.47, 0.05, -0.44, -0.18);
    ctx.quadraticCurveTo(-0.38, -0.48, -0.05, -0.5);
    ctx.closePath();
    ctx.fill();
    if (!mono) {
      // sombra suave bajo el pómulo y en la nuca
      ctx.save(); ctx.clip();
      ctx.fillStyle = rgba(dark(C.skin, 0.45), 0.35);
      ctx.beginPath(); ctx.ellipse(0.1, 0.24, 0.2, 0.09, -0.4, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba(dark(C.skin, 0.5), 0.3);
      ctx.beginPath(); ctx.ellipse(-0.32, 0.08, 0.16, 0.25, 0, 0, TAU); ctx.fill();
      ctx.restore();
      // oreja
      ctx.fillStyle = dark(C.skin, 0.08);
      ctx.beginPath(); ctx.ellipse(-0.06, 0.02, 0.075, 0.115, 0.15, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(dark(C.skin, 0.45), 0.7); ctx.lineWidth = 0.025;
      ctx.beginPath(); ctx.arc(-0.055, 0.02, 0.045, -1.2, 1.6); ctx.stroke();
      // ojo
      const eg = sp.eyeGlow || 0;
      const blink = blinkAt(t, seed);
      ctx.fillStyle = eg ? light(C.eye, 0.55) : '#f3f4f7';
      ctx.beginPath();
      ctx.moveTo(0.215, -0.035);
      ctx.quadraticCurveTo(0.28, -0.075 * blink - 0.01, 0.335, -0.045);
      ctx.quadraticCurveTo(0.29, 0.0, 0.225, -0.02);
      ctx.closePath(); ctx.fill();
      if (blink > 0.3) {
        ctx.fillStyle = eg ? C.eye : dark(C.eye, 0.1);
        ctx.beginPath(); ctx.arc(0.302, -0.037, 0.03, 0, TAU); ctx.fill();
      }
      ctx.strokeStyle = '#17161c'; ctx.lineWidth = 0.032;                 // párpado y pestañas
      ctx.beginPath(); ctx.moveTo(0.205, -0.03); ctx.quadraticCurveTo(0.27, -0.08 * blink - 0.012, 0.345, -0.045); ctx.stroke();
      if (fem) { ctx.beginPath(); ctx.moveTo(0.33, -0.05); ctx.lineTo(0.37, -0.075); ctx.stroke(); }
      if (eg) glow(ctx, 0.31, -0.035, 0.11, C.eye, eg * 0.6);
      // ceja
      ctx.strokeStyle = dark(C.hair, 0.05);
      ctx.lineWidth = fem ? 0.028 : 0.04;
      ctx.beginPath();
      if (fem) { ctx.moveTo(0.2, -0.13); ctx.quadraticCurveTo(0.28, -0.155, 0.35, -0.125); }
      else { ctx.moveTo(0.19, -0.125); ctx.lineTo(0.355, -0.115); }
      ctx.stroke();
      // nariz (sombra) y boca
      ctx.strokeStyle = rgba(dark(C.skin, 0.45), 0.55); ctx.lineWidth = 0.02;
      ctx.beginPath(); ctx.moveTo(0.37, 0.11); ctx.quadraticCurveTo(0.34, 0.12, 0.33, 0.1); ctx.stroke();
      ctx.strokeStyle = fem ? rgba('#b05a5a', 0.7) : rgba(dark(C.skin, 0.55), 0.7); ctx.lineWidth = 0.02;
      ctx.beginPath(); ctx.moveTo(0.33, 0.232); ctx.lineTo(0.385, 0.232); ctx.stroke();
    }
    // Pelo
    hairSide(ctx, sp.hair, mono || C.hair, mono, run, t, seed, mono ? null : C);
    if (!mono && sp.glasses) {
      ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 0.02;
      ctx.beginPath(); ctx.rect(0.22, -0.08, 0.15, 0.09); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0.22, -0.05); ctx.lineTo(-0.04, -0.03); ctx.stroke();
      ctx.fillStyle = 'rgba(200, 230, 255, 0.25)'; ctx.fillRect(0.23, -0.07, 0.13, 0.07);
    }
  }

  /** Yelmo cerrado de Igris (de perfil): cúpula, visera con rendija que brilla, filo dorado y penacho rojo. */
  function helmSide(ctx, C, mono, run, t, seed) {
    // Penacho: crines que salen de la cresta y caen hacia atrás (se quedan atrás al correr)
    const sway = function (i) { return -run * 0.12 + Math.sin(t * 2.4 + i * 1.1 + seed) * 0.03; };
    ctx.fillStyle = mono || C.plume;
    ctx.beginPath();
    const PL = [[0.02, -0.56, -0.3, -0.86, -0.72, -0.7, 0.2], [-0.06, -0.55, -0.42, -0.74, -0.8, -0.42, 0.2],
      [-0.14, -0.52, -0.5, -0.56, -0.78, -0.16, 0.18], [-0.2, -0.48, -0.52, -0.36, -0.66, 0.06, 0.16], [0.08, -0.56, -0.14, -0.9, -0.5, -0.88, 0.16]];
    for (let i = 0; i < PL.length; i++) { const q = PL[i], s = sway(i); lock(ctx, q[0], q[1], q[2] + s * 0.6, q[3], q[4] + s * 1.6, q[5] + Math.abs(s) * 0.4, q[6]); }
    ctx.fill();
    if (!mono) {
      ctx.strokeStyle = rgba(light(C.plume, 0.35), 0.5); ctx.lineWidth = 0.02;
      ctx.beginPath(); ctx.moveTo(-0.02, -0.6); ctx.quadraticCurveTo(-0.38, -0.78 + sway(1) * 0.3, -0.7 + sway(1), -0.56); ctx.stroke();
    }
    // Cúpula y careta
    const helm = function () {
      ctx.beginPath();
      ctx.moveTo(-0.46, 0.18);
      ctx.quadraticCurveTo(-0.52, -0.3, -0.18, -0.54);
      ctx.quadraticCurveTo(0.18, -0.66, 0.38, -0.3);
      ctx.quadraticCurveTo(0.5, -0.12, 0.46, 0.02);                       // la careta avanza en punta
      ctx.lineTo(0.52, 0.1);
      ctx.quadraticCurveTo(0.46, 0.3, 0.32, 0.42);
      ctx.quadraticCurveTo(0.1, 0.5, -0.12, 0.42);
      ctx.quadraticCurveTo(-0.38, 0.36, -0.46, 0.18);
      ctx.closePath();
    };
    ctx.fillStyle = mono || C.metal;
    helm(); ctx.fill();
    if (mono) return;
    ctx.save(); helm(); ctx.clip();
    const g = ctx.createLinearGradient(-0.5, -0.5, 0.5, 0.4);
    g.addColorStop(0, rgba('#000000', 0.35)); g.addColorStop(0.55, 'rgba(0,0,0,0)'); g.addColorStop(1, rgba('#ffffff', 0.12));
    ctx.fillStyle = g; ctx.fillRect(-0.6, -0.7, 1.2, 1.3);
    ctx.fillStyle = rgba('#ffffff', 0.22);                                // brillo de la cúpula
    ctx.beginPath(); ctx.ellipse(0.05, -0.42, 0.2, 0.06, -0.25, 0, TAU); ctx.fill();
    ctx.restore();
    // Arista central, filo dorado del borde y remaches
    ctx.strokeStyle = rgba(dark(C.metal, 0.5), 0.8); ctx.lineWidth = 0.03;
    ctx.beginPath(); ctx.moveTo(-0.2, -0.53); ctx.quadraticCurveTo(0.3, -0.5, 0.49, 0.06); ctx.stroke();
    ctx.strokeStyle = C.trim; ctx.lineWidth = 0.035;
    ctx.beginPath(); ctx.moveTo(-0.46, 0.18); ctx.quadraticCurveTo(-0.38, 0.36, -0.12, 0.42); ctx.quadraticCurveTo(0.1, 0.5, 0.32, 0.42); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-0.3, -0.06); ctx.quadraticCurveTo(0.0, -0.16, 0.44, -0.08); ctx.stroke();
    ctx.fillStyle = C.trim;
    ctx.beginPath(); ctx.arc(-0.3, 0.02, 0.035, 0, TAU); ctx.arc(-0.34, 0.2, 0.03, 0, TAU); ctx.fill();
    // Rendija de la visera, con el ojo encendido detrás
    ctx.fillStyle = '#080306';
    ctx.beginPath(); ctx.moveTo(0.12, -0.02); ctx.lineTo(0.5, 0.0); ctx.lineTo(0.49, 0.045); ctx.lineTo(0.12, 0.03); ctx.closePath(); ctx.fill();
    ctx.fillStyle = light(C.eye, 0.3);
    ctx.beginPath(); ctx.ellipse(0.36, 0.012, 0.05, 0.016, 0, 0, TAU); ctx.fill();
    glow(ctx, 0.36, 0.012, 0.16, C.eye, 0.75);
    // respiraderos
    ctx.fillStyle = rgba('#000000', 0.6);
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0.36 + i * 0.03, 0.17 + i * 0.05, 0.014, 0, TAU); ctx.fill(); }
  }

  /** Cabeza de orco de Kargalgan (de perfil): frente baja, hocico, colmillos, oreja picuda y tocado de plumas y hueso. */
  function orcSide(ctx, C, mono, run, t, seed) {
    const sway = function (i) { return -run * 0.1 + Math.sin(t * 2.2 + i * 1.4 + seed) * 0.025; };
    // Plumas del tocado (detrás)
    ctx.fillStyle = mono || C.plume;
    ctx.beginPath();
    lock(ctx, -0.18, -0.46, -0.36 + sway(0), -0.84, -0.42 + sway(0) * 2, -1.08, 0.13);
    lock(ctx, -0.06, -0.5, -0.12 + sway(1), -0.92, -0.08 + sway(1) * 2, -1.16, 0.12);
    lock(ctx, -0.3, -0.38, -0.56 + sway(2), -0.62, -0.72 + sway(2) * 2, -0.76, 0.12);
    ctx.fill();
    if (!mono) {
      ctx.fillStyle = C.top;
      ctx.beginPath();
      lock(ctx, -0.12, -0.48, -0.24 + sway(3), -0.88, -0.24 + sway(3) * 2, -1.12, 0.09);
      ctx.fill();
    }
    // Oreja picuda hacia atrás
    ctx.fillStyle = mono || dark(C.skin, 0.12);
    ctx.beginPath(); ctx.moveTo(-0.08, -0.1); ctx.quadraticCurveTo(-0.3, -0.18, -0.46, -0.3); ctx.quadraticCurveTo(-0.3, -0.02, -0.06, 0.1); ctx.closePath(); ctx.fill();
    // Cráneo y cara
    const face = function () {
      ctx.beginPath();
      ctx.moveTo(-0.05, -0.5);
      ctx.quadraticCurveTo(0.26, -0.52, 0.34, -0.22);
      ctx.lineTo(0.43, -0.12);                                        // arco de la ceja, muy marcado
      ctx.quadraticCurveTo(0.37, -0.06, 0.41, 0.02);
      ctx.lineTo(0.52, 0.1);                                          // hocico
      ctx.quadraticCurveTo(0.53, 0.2, 0.45, 0.24);
      ctx.quadraticCurveTo(0.48, 0.42, 0.3, 0.47);                    // mandíbula ancha
      ctx.quadraticCurveTo(0.08, 0.5, -0.06, 0.36);
      ctx.quadraticCurveTo(-0.22, 0.24, -0.26, 0.1);
      ctx.quadraticCurveTo(-0.52, 0.02, -0.47, -0.22);
      ctx.quadraticCurveTo(-0.4, -0.5, -0.05, -0.5);
      ctx.closePath();
    };
    ctx.fillStyle = mono || C.skin;
    face(); ctx.fill();
    if (!mono) {
      ctx.save(); face(); ctx.clip();
      ctx.fillStyle = rgba(dark(C.skin, 0.5), 0.4);
      ctx.beginPath(); ctx.ellipse(-0.3, 0.05, 0.2, 0.3, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0.2, 0.32, 0.22, 0.09, -0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.1);
      ctx.beginPath(); ctx.ellipse(0.15, -0.36, 0.18, 0.06, -0.2, 0, TAU); ctx.fill();
      ctx.restore();
      // ceja gruesa y ojo pequeño que brilla
      ctx.strokeStyle = dark(C.skin, 0.55); ctx.lineWidth = 0.06;
      ctx.beginPath(); ctx.moveTo(0.18, -0.15); ctx.lineTo(0.43, -0.11); ctx.stroke();
      ctx.fillStyle = light(C.eye, 0.3);
      ctx.beginPath(); ctx.ellipse(0.32, -0.05, 0.045, 0.028, 0.1, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1a0d00';
      ctx.beginPath(); ctx.arc(0.34, -0.05, 0.018, 0, TAU); ctx.fill();
      glow(ctx, 0.33, -0.05, 0.12, C.eye, 0.6);
      // fosa nasal, boca y pinturas de guerra
      ctx.fillStyle = rgba('#000000', 0.5);
      ctx.beginPath(); ctx.ellipse(0.48, 0.11, 0.025, 0.015, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(dark(C.skin, 0.65), 0.9); ctx.lineWidth = 0.025;
      ctx.beginPath(); ctx.moveTo(0.46, 0.27); ctx.quadraticCurveTo(0.34, 0.3, 0.24, 0.26); ctx.stroke();
      ctx.strokeStyle = rgba(C.gem, 0.7); ctx.lineWidth = 0.03;
      ctx.beginPath(); ctx.moveTo(0.2, 0.02); ctx.lineTo(0.3, 0.12); ctx.moveTo(0.14, 0.06); ctx.lineTo(0.24, 0.16); ctx.stroke();
    }
    // Colmillo que sube de la mandíbula
    ctx.fillStyle = mono || C.tusk;
    ctx.beginPath(); ctx.moveTo(0.38, 0.32); ctx.quadraticCurveTo(0.42, 0.2, 0.5, 0.12); ctx.quadraticCurveTo(0.46, 0.24, 0.45, 0.33); ctx.closePath(); ctx.fill();
    // Banda del tocado con un hueso
    ctx.strokeStyle = mono || C.trim; ctx.lineWidth = 0.06;
    ctx.beginPath(); ctx.moveTo(-0.44, -0.24); ctx.quadraticCurveTo(-0.05, -0.36, 0.3, -0.28); ctx.stroke();
    ctx.fillStyle = mono || C.bone;
    ctx.beginPath(); ctx.ellipse(-0.04, -0.33, 0.09, 0.035, -0.2, 0, TAU); ctx.fill();
    if (!mono) { ctx.fillStyle = C.gem; ctx.beginPath(); ctx.arc(0.16, -0.31, 0.035, 0, TAU); ctx.fill(); glow(ctx, 0.16, -0.31, 0.08, C.gem, 0.4); }
  }

  /** Parpadeo: 1 = ojo abierto. Cada 3–5 s, 0,12 s cerrado. */
  function blinkAt(t, seed) {
    const period = 3.2 + (seed % 7) * 0.25;
    const x = frac((t + seed * 0.37) / period) * period;
    return x < 0.13 ? Math.abs(x - 0.065) / 0.065 : 1;
  }

  /** Pelo de perfil. Las puntas se quedan atrás al correr y se mecen un poco. */
  function hairSide(ctx, style, hc, mono, run, t, seed, C) {
    const sway = function (i) { return -run * 0.09 + Math.sin(t * 2.6 + i * 1.3 + seed) * 0.018; };
    ctx.fillStyle = hc;
    ctx.beginPath();
    if (style === 'jinwoo') {
      smoothPath(ctx, [[0.33, -0.3], [0.27, -0.5], [0.06, -0.62], [-0.22, -0.58], [-0.46, -0.4], [-0.53, -0.12], [-0.45, 0.16], [-0.3, 0.3], [-0.17, 0.14], [-0.12, -0.1], [0.06, -0.24], [0.22, -0.22]], true);
      const L = [
        [-0.3, -0.42, -0.55, -0.55, -0.74, -0.5, 0.22], [-0.44, -0.2, -0.66, -0.28, -0.84, -0.17, 0.22],
        [-0.45, 0.04, -0.62, 0.06, -0.76, 0.22, 0.2], [-0.34, 0.2, -0.45, 0.32, -0.5, 0.48, 0.16],
        [-0.08, -0.56, -0.16, -0.76, -0.32, -0.83, 0.2], [0.1, -0.56, 0.13, -0.73, 0.02, -0.82, 0.18],
        [0.25, -0.48, 0.35, -0.6, 0.37, -0.72, 0.15],
        [0.22, -0.42, 0.42, -0.32, 0.44, -0.08, 0.19], [0.12, -0.46, 0.28, -0.3, 0.31, -0.01, 0.19],
        [0.3, -0.39, 0.47, -0.36, 0.51, -0.22, 0.14], [0.0, -0.2, 0.04, -0.05, 0.05, 0.12, 0.13]
      ];
      for (let i = 0; i < L.length; i++) { const q = L[i], s = q[4] < 0 ? sway(i) : sway(i) * 0.3; lock(ctx, q[0], q[1], q[2] + s * 0.5, q[3], q[4] + s, q[5], q[6]); }
    } else if (style === 'long') {
      smoothPath(ctx, [[0.34, -0.28], [0.24, -0.52], [0.0, -0.62], [-0.3, -0.56], [-0.5, -0.32], [-0.52, 0.0], [-0.4, 0.3], [-0.2, 0.2], [-0.12, -0.08], [0.1, -0.24], [0.25, -0.2]], true);
      lock(ctx, 0.28, -0.44, 0.46, -0.3, 0.44, -0.06, 0.24);
      lock(ctx, 0.16, -0.48, 0.34, -0.3, 0.3, -0.04, 0.2);
      lock(ctx, -0.04, -0.18, 0.04, 0.2, -0.02 + sway(3), 0.55, 0.18);       // mechón por delante de la oreja
    } else if (style === 'bob') {
      smoothPath(ctx, [[0.34, -0.28], [0.24, -0.52], [0.0, -0.62], [-0.32, -0.55], [-0.52, -0.28], [-0.54, 0.1], [-0.42, 0.42], [-0.22, 0.5], [-0.14, 0.2], [-0.1, -0.08], [0.1, -0.24], [0.26, -0.2]], true);
      lock(ctx, 0.3, -0.44, 0.48, -0.3, 0.46, -0.02, 0.22);
      lock(ctx, 0.2, -0.47, 0.36, -0.26, 0.34, 0.0, 0.18);
      lock(ctx, -0.02, -0.2, 0.06, 0.16, 0.0 + sway(2), 0.42, 0.17);
    } else if (style === 'short') {
      smoothPath(ctx, [[0.33, -0.3], [0.26, -0.5], [0.04, -0.6], [-0.24, -0.56], [-0.45, -0.36], [-0.48, -0.08], [-0.36, 0.14], [-0.16, 0.06], [-0.1, -0.12], [0.08, -0.26], [0.22, -0.24]], true);
      lock(ctx, 0.2, -0.45, 0.38, -0.46, 0.46, -0.32, 0.2);
      lock(ctx, 0.05, -0.55, 0.12, -0.72, 0.0, -0.74, 0.18);
      lock(ctx, -0.3, -0.48, -0.48, -0.58, -0.58, -0.46, 0.18);
      lock(ctx, -0.44, -0.2, -0.58, -0.22, -0.64, -0.08, 0.16);
    } else if (style === 'slick') {
      smoothPath(ctx, [[0.3, -0.36], [0.2, -0.55], [-0.05, -0.62], [-0.32, -0.55], [-0.48, -0.32], [-0.48, -0.04], [-0.36, 0.12], [-0.16, 0.04], [-0.08, -0.16], [0.1, -0.3], [0.24, -0.32]], true);
    }
    ctx.fill();
    if (style === 'long' || style === 'bob' || mono) return finishHair();
    return finishHair();

    function finishHair() {
      if (mono || !C) return;
      // brillo: Jinwoo, reflejos azulados cortos siguiendo los mechones; el resto, más claro
      ctx.strokeStyle = style === 'jinwoo' ? 'rgba(120, 150, 255, 0.3)' : rgba(light(C.hair, 0.4), 0.45);
      ctx.lineWidth = 0.03;
      ctx.beginPath();
      ctx.moveTo(-0.3, -0.36); ctx.quadraticCurveTo(-0.22, -0.48, -0.08, -0.52);
      ctx.moveTo(0.02, -0.5); ctx.quadraticCurveTo(0.12, -0.5, 0.2, -0.42);
      ctx.stroke();
      if (style === 'slick') {
        ctx.strokeStyle = rgba(light(C.hair, 0.3), 0.5); ctx.lineWidth = 0.02;
        ctx.beginPath();
        ctx.moveTo(0.22, -0.36); ctx.quadraticCurveTo(-0.1, -0.5, -0.42, -0.22);
        ctx.moveTo(0.18, -0.26); ctx.quadraticCurveTo(-0.1, -0.38, -0.4, -0.08);
        ctx.stroke();
      }
    }
  }

  /** Melena que cae por la espalda (detrás del cuerpo): Joo-Hee larga, Hae-In a los hombros. */
  function hairBack(ctx, style, hc, mono, run, t, seed) {
    const blow = run * 0.5, s = Math.sin(t * 2 + seed) * 0.05;
    ctx.fillStyle = mono || dark(hc, 0.18);
    ctx.beginPath();
    if (style === 'long') {
      smoothPath(ctx, [[-0.1, -0.5], [-0.48, -0.3], [-0.62 - blow * 0.6, 0.6], [-0.7 - blow + s, 1.6 - blow * 0.5], [-0.45 - blow * 0.8 + s, 2.1 - blow * 0.6], [-0.25 - blow * 0.4, 1.2], [-0.12, 0.3]], true);
    } else {
      smoothPath(ctx, [[-0.1, -0.5], [-0.5, -0.3], [-0.6 - blow * 0.3, 0.3], [-0.55 - blow * 0.5 + s, 0.72 - blow * 0.2], [-0.25, 0.62], [-0.12, 0.3]], true);
    }
    ctx.fill();
  }

  /** Estela del ojo de Jinwoo (la marca del Monarca). */
  function eyeTrail(ctx, hc, rot, hu, eye, sp, t, k) {
    const cs = Math.cos(rot), sn = Math.sin(rot);
    const ex = hc.x + (0.3 * cs + 0.035 * sn) * hu, ey = hc.y + (0.3 * sn - 0.035 * cs) * hu;
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    const seg = hu * 0.4;
    for (let i = 1; i < 7 && k > 0; i++) {
      const q = 1 - i / 7;
      ctx.strokeStyle = rgba(eye, 0.6 * q * k);
      ctx.lineWidth = hu * 0.13 * q;
      ctx.beginPath();
      ctx.moveTo(ex - (i - 1) * seg, ey + Math.sin(t * 10 - (i - 1) * 0.9) * hu * 0.06 * (i - 1));
      ctx.lineTo(ex - i * seg, ey + Math.sin(t * 10 - i * 0.9) * hu * 0.06 * i);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = op;
    glow(ctx, ex + hu * 0.05, ey, hu * (sp === SPEC.monarca ? 0.24 : 0.2), eye, sp === SPEC.monarca ? 0.5 : 0.4);
  }

  /* ============================================================
     Retratos de busto (de frente) para los diálogos.
     Caja lógica de 200 × 240; cabeza centrada en (100, 100).
     st: { t, talk (0..1), mood, look, face: true = solo la cara }
     ============================================================ */
  const BUST = {
    jinwoo: { sex: 'm', jaw: 'v', eyeW: 17, eyeH: 6.6, tilt: 2.6, brow: 'sharp', hair: 'jinwoo' },
    joohee: { sex: 'f', jaw: 'soft', eyeW: 17.5, eyeH: 8.8, tilt: 0.2, brow: 'soft', hair: 'long', who: 'joohee' },
    jinho: { sex: 'm', jaw: 'round', eyeW: 16.5, eyeH: 8.2, tilt: -0.4, brow: 'soft', hair: 'short', who: 'jinho' },
    jongin: { sex: 'm', jaw: 'v', eyeW: 16, eyeH: 6.2, tilt: 1.6, brow: 'sharp', hair: 'slick', who: 'jongin', glasses: true },
    haein: { sex: 'f', jaw: 'soft', eyeW: 17.5, eyeH: 8.4, tilt: 1.2, brow: 'soft', hair: 'bob', who: 'haein' },
    yoonho: { sex: 'm', jaw: 'square', eyeW: 16, eyeH: 6, tilt: 2.2, brow: 'thick', hair: 'swept', who: 'yoonho' }
  };
  const YOONHO = { skin: '#efd6bf', hair: '#d7dbe0', top: '#d9dde3', top2: '#a9b0bb', shirt: '#22252c', trim: '#22252c', eye: '#d89a2b' };

  function drawBust(ctx, who, W, Hh, st) {
    st = st || {};
    const t = st.t || 0;
    ctx.save();
    if (st.face) { ctx.scale(W / 120, Hh / 120); ctx.translate(-40, -38); }
    else ctx.scale(W / 200, Hh / 240);
    if (who === 'sistema') { systemEmblem(ctx, t); ctx.restore(); return; }
    const look = who === 'jinwoo' ? (st.look || 'nigro') : null;
    const F = BUST[who] || BUST.jinwoo;
    const sp = who === 'jinwoo' ? SPEC[look] : SPEC[who];
    const C = who === 'yoonho' ? YOONHO : sp.pal;
    const outfit = who === 'yoonho' ? 'jacket' : sp.outfit;
    const breath = Math.sin(t * 1.7) * 1.3;
    const mood = st.mood || 'serio';
    const cx = 100, cy = 100 + breath * 0.45;
    const seed = who.length * 3;

    // Aura detrás (Nigromante: azul; Monarca: morada y con humo)
    if (look === 'nigro') glow(ctx, 100, 150, 120, '#3f5bff', 0.22 + Math.sin(t * 2) * 0.04);
    if (look === 'monarca') {
      glow(ctx, 100, 150, 130, '#7a2cff', 0.35 + Math.sin(t * 2) * 0.06);
      ctx.fillStyle = 'rgba(110, 40, 210, 0.28)';
      for (let i = 0; i < 6; i++) {
        const ph = t * 1.4 + i * 1.7;
        const x = 30 + i * 28 + Math.sin(ph) * 6, top = 120 - 30 * (0.5 + 0.5 * Math.sin(ph * 0.8));
        ctx.beginPath(); ctx.moveTo(x - 12, 240); ctx.quadraticCurveTo(x - 14, top + 40, x + Math.sin(ph * 1.3) * 10, top);
        ctx.quadraticCurveTo(x + 14, top + 40, x + 12, 240); ctx.closePath(); ctx.fill();
      }
    }
    // Pelo de detrás
    bustHairBack(ctx, F.hair, C, cx, cy, t);
    // Hombros y ropa
    ctx.save(); ctx.translate(0, breath);
    bustTorso(ctx, outfit, F, C, cx, t);
    ctx.restore();
    // Cuello
    ctx.fillStyle = dark(C.skin, 0.06);
    ctx.beginPath();
    ctx.moveTo(cx - 13, cy + 30); ctx.lineTo(cx - 15, cy + 62 + breath); ctx.quadraticCurveTo(cx, cy + 70 + breath, cx + 15, cy + 62 + breath); ctx.lineTo(cx + 13, cy + 30);
    ctx.closePath(); ctx.fill();
    const ng = ctx.createLinearGradient(0, cy + 36, 0, cy + 58);
    ng.addColorStop(0, rgba(dark(C.skin, 0.55), 0.55)); ng.addColorStop(1, rgba(dark(C.skin, 0.55), 0));
    ctx.fillStyle = ng; ctx.fill();
    bustCollar(ctx, outfit, C, cx, cy + breath, t);
    // Orejas, cara
    ctx.fillStyle = dark(C.skin, 0.04);
    ctx.beginPath(); ctx.ellipse(cx - 31, cy + 3, 5.2, 9.5, 0.12, 0, TAU); ctx.ellipse(cx + 31, cy + 3, 5.2, 9.5, -0.12, 0, TAU); ctx.fill();
    ctx.fillStyle = C.skin;
    facePath(ctx, F, cx, cy);
    ctx.fill();
    // Volumen de la cara: luz por la izquierda, sombra por la derecha y bajo el flequillo
    ctx.save();
    facePath(ctx, F, cx, cy);
    ctx.clip();
    const fg = ctx.createLinearGradient(cx - 32, 0, cx + 32, 0);
    fg.addColorStop(0, 'rgba(255,255,255,0.08)'); fg.addColorStop(0.55, 'rgba(0,0,0,0)'); fg.addColorStop(1, rgba(dark(C.skin, 0.6), 0.32));
    ctx.fillStyle = fg; ctx.fillRect(cx - 40, cy - 60, 80, 120);
    const hg = ctx.createLinearGradient(0, cy - 40, 0, cy - 10);
    hg.addColorStop(0, rgba(dark(C.hair, 0.3), 0.45)); hg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hg; ctx.fillRect(cx - 40, cy - 50, 80, 45);
    if (F.sex === 'f') {
      ctx.fillStyle = 'rgba(255, 120, 130, 0.14)';
      ctx.beginPath(); ctx.ellipse(cx - 18, cy + 15, 8, 5, 0, 0, TAU); ctx.ellipse(cx + 18, cy + 15, 8, 5, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
    // Rasgos
    const blink = blinkAt(t, seed);
    const glowAmt = sp && sp.eyeGlow ? sp.eyeGlow : 0;
    bustEye(ctx, cx - 14.5, cy + 1, -1, F, C, blink, glowAmt, mood);
    bustEye(ctx, cx + 14.5, cy + 1, 1, F, C, blink, glowAmt, mood);
    bustBrow(ctx, cx - 14.5, cy + 1, -1, F, C, mood);
    bustBrow(ctx, cx + 14.5, cy + 1, 1, F, C, mood);
    // nariz
    ctx.strokeStyle = rgba(dark(C.skin, 0.5), 0.5); ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(cx + 2.5, cy + 7); ctx.quadraticCurveTo(cx + 5, cy + 17, cx + 2, cy + 22); ctx.stroke();
    ctx.strokeStyle = rgba(dark(C.skin, 0.5), 0.35);
    ctx.beginPath(); ctx.moveTo(cx - 4.5, cy + 23); ctx.quadraticCurveTo(cx, cy + 25.5, cx + 4.5, cy + 23); ctx.stroke();
    bustMouth(ctx, cx, cy + 33, F, mood, st.talk || 0);
    if (F.glasses) {
      ctx.strokeStyle = '#1b1b1f'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.rect(cx - 27, cy - 6, 22, 14); ctx.rect(cx + 5, cy - 6, 22, 14);
      ctx.moveTo(cx - 5, cy - 1); ctx.lineTo(cx + 5, cy - 1);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(220, 240, 255, 0.5)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(cx - 22, cy + 6); ctx.lineTo(cx - 14, cy - 4); ctx.moveTo(cx + 10, cy + 6); ctx.lineTo(cx + 18, cy - 4); ctx.stroke();
    }
    // Pelo de delante
    bustHairFront(ctx, F.hair, C, cx, cy, t);
    ctx.restore();
  }

  function facePath(ctx, F, cx, cy) {
    const jw = F.jaw === 'square' ? 25.5 : F.jaw === 'round' ? 25 : F.jaw === 'soft' ? 23 : 22.5;
    const jy = F.jaw === 'square' ? 31 : 27, chin = F.jaw === 'soft' ? 45 : F.jaw === 'round' ? 46 : 48;
    ctx.beginPath();
    ctx.moveTo(cx - 31, cy - 18);
    ctx.bezierCurveTo(cx - 32, cy + 2, cx - 30, cy + 14, cx - jw, cy + jy);
    ctx.bezierCurveTo(cx - 17, cy + chin - 8, cx - 8, cy + chin, cx, cy + chin);
    ctx.bezierCurveTo(cx + 8, cy + chin, cx + 17, cy + chin - 8, cx + jw, cy + jy);
    ctx.bezierCurveTo(cx + 30, cy + 14, cx + 32, cy + 2, cx + 31, cy - 18);
    ctx.bezierCurveTo(cx + 30, cy - 54, cx - 30, cy - 54, cx - 31, cy - 18);
    ctx.closePath();
  }

  function bustEye(ctx, ex, ey, s, F, C, blink, glowAmt, mood) {
    const w = F.eyeW, h = F.eyeH * (mood === 'sorpresa' ? 1.2 : mood === 'sonrisa' ? 0.8 : 1);
    const ix = ex - s * w / 2, iy = ey + 1.5, ox = ex + s * w / 2, oy = ey - F.tilt;
    if (blink < 0.35) {
      ctx.strokeStyle = '#17161c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ix, iy); ctx.quadraticCurveTo(ex, ey + 3, ox, oy + 1); ctx.stroke();
      return;
    }
    const hh = h * blink;
    const eyePath = function () {
      ctx.beginPath();
      ctx.moveTo(ix, iy);
      ctx.bezierCurveTo(ix + s * w * 0.22, ey - hh, ox - s * w * 0.32, oy - hh * 0.95, ox, oy);
      ctx.bezierCurveTo(ox - s * w * 0.25, ey + hh * 0.62, ix + s * w * 0.3, iy + hh * 0.5, ix, iy);
      ctx.closePath();
    };
    eyePath();
    ctx.fillStyle = glowAmt ? light(C.eye, 0.75) : '#f4f5f8';
    ctx.fill();
    ctx.save();
    ctx.clip();
    const ir = F.eyeH * 0.62, icx = ex + s * 0.4, icy = ey - hh * 0.12;
    const ig = ctx.createRadialGradient(icx, icy - ir * 0.4, ir * 0.1, icx, icy, ir);
    ig.addColorStop(0, glowAmt ? light(C.eye, 0.6) : light(C.eye, 0.25));
    ig.addColorStop(1, glowAmt ? C.eye : dark(C.eye, 0.35));
    ctx.fillStyle = ig;
    ctx.beginPath(); ctx.arc(icx, icy, ir, 0, TAU); ctx.fill();
    ctx.fillStyle = glowAmt ? light(C.eye, 0.85) : '#0c0b10';
    ctx.beginPath(); ctx.arc(icx, icy, ir * 0.42, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';                              // sombra del párpado
    ctx.fillRect(ex - w, ey - hh - 2, w * 2, hh * 0.55);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(icx - 1.6, icy - 1.8, 1.4, 0, TAU); ctx.arc(icx + 1.8, icy + 1.4, 0.7, 0, TAU); ctx.fill();
    ctx.restore();
    // pestañas / párpado superior, inferior y pliegue
    ctx.strokeStyle = '#141318'; ctx.lineWidth = F.sex === 'f' ? 2.4 : 2;
    ctx.beginPath(); ctx.moveTo(ix, iy); ctx.bezierCurveTo(ix + s * w * 0.22, ey - hh, ox - s * w * 0.32, oy - hh * 0.95, ox + s * 1.5, oy + 0.5); ctx.stroke();
    if (F.sex === 'f') { ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + s * 3.5, oy - 2.5); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(40, 30, 35, 0.35)'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(ix + s * 2, iy + 1); ctx.bezierCurveTo(ix + s * w * 0.3, iy + hh * 0.5 + 0.5, ox - s * w * 0.25, ey + hh * 0.62, ox, oy + 1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ix + s * 3, ey - hh - 1.5); ctx.quadraticCurveTo(ex, ey - hh - 4, ox - s * 1, oy - hh * 0.9 - 2); ctx.stroke();
    if (glowAmt) glow(ctx, ex, ey, 14, C.eye, glowAmt * 0.8);
  }

  function bustBrow(ctx, ex, ey, s, F, C, mood) {
    const inner = mood === 'enfado' ? 4 : mood === 'serio' ? 2 : mood === 'preocupada' ? -3 : mood === 'sorpresa' ? -3 : 0;
    const iy = ey - 10 + inner * 0.5, oy = ey - 13 - (mood === 'sorpresa' ? 2 : 0);
    const ix = ex - s * 9, ox = ex + s * 10;
    const thick = F.brow === 'thick' ? 3.4 : F.brow === 'sharp' ? 2.8 : 2;
    ctx.fillStyle = dark(C.hair, 0.15);
    ctx.beginPath();
    ctx.moveTo(ix, iy + thick * 0.5);
    ctx.quadraticCurveTo(ex, oy - 1.5 - (F.brow === 'soft' ? 1.5 : 0), ox, oy + 1.5);
    ctx.quadraticCurveTo(ex, oy - 1.5 + thick - (F.brow === 'soft' ? 1.5 : 0), ix, iy - thick * 0.5);
    ctx.closePath();
    ctx.fill();
  }

  function bustMouth(ctx, cx, my, F, mood, open) {
    const w = F.sex === 'f' ? 7 : 8;
    if (open > 0.12) {
      ctx.fillStyle = '#5a2730';
      ctx.beginPath(); ctx.ellipse(cx, my + 0.5, w * 0.7, 1 + open * 3.2, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillRect(cx - w * 0.45, my - 0.8 - open * 1.8, w * 0.9, 1.1);
      return;
    }
    ctx.strokeStyle = F.sex === 'f' ? '#b1585e' : rgba('#5a3a36', 0.85);
    ctx.lineWidth = F.sex === 'f' ? 1.8 : 1.5;
    ctx.beginPath();
    if (mood === 'sonrisa') { ctx.moveTo(cx - w, my - 1.5); ctx.quadraticCurveTo(cx, my + 3.5, cx + w, my - 1.5); }
    else if (mood === 'sorpresa') { ctx.ellipse(cx, my + 1, 2.5, 3, 0, 0, TAU); }
    else if (mood === 'preocupada') { ctx.moveTo(cx - w * 0.8, my + 1); ctx.quadraticCurveTo(cx, my - 1.5, cx + w * 0.8, my + 1); }
    else { ctx.moveTo(cx - w * 0.85, my); ctx.quadraticCurveTo(cx, my + (mood === 'enfado' ? -0.5 : 0.8), cx + w * 0.85, my); }
    ctx.stroke();
    if (F.sex === 'f' && mood !== 'sorpresa') {
      ctx.fillStyle = 'rgba(200, 90, 100, 0.25)';
      ctx.beginPath(); ctx.ellipse(cx, my + 2.5, w * 0.55, 1.6, 0, 0, TAU); ctx.fill();
    }
  }

  /** Hombros y ropa del busto. */
  function bustTorso(ctx, o, F, C, cx, t) {
    const sw = F.sex === 'f' ? 64 : 72, bw = F.sex === 'f' ? 88 : 98;
    const body = function () {
      ctx.beginPath();
      ctx.moveTo(cx - 16, 158);
      ctx.quadraticCurveTo(cx - 40, 164, cx - sw, 180);
      ctx.quadraticCurveTo(cx - bw + 4, 192, cx - bw, 240);
      ctx.lineTo(cx + bw, 240);
      ctx.quadraticCurveTo(cx + bw - 4, 192, cx + sw, 180);
      ctx.quadraticCurveTo(cx + 40, 164, cx + 16, 158);
      ctx.closePath();
    };
    ctx.fillStyle = o === 'plate' || o === 'lightarmor' ? C.metal : C.top;
    body(); ctx.fill();
    ctx.save(); body(); ctx.clip();
    const g = ctx.createLinearGradient(cx - bw, 0, cx + bw, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.1)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = g; ctx.fillRect(0, 150, 200, 90);
    const strip = function (pts, fill) { ctx.fillStyle = fill; ctx.beginPath(); smoothPath(ctx, pts, true); ctx.fill(); };
    const stroke = function (pts, c, w) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); smoothPath(ctx, pts, false); ctx.stroke(); };
    if (o === 'hoodie') {
      strip([[cx - 12, 160], [cx, 178], [cx + 12, 160], [cx, 168]], C.shirt);
      stroke([[cx, 178], [cx, 240]], rgba(C.trim, 0.7), 1.6);
      stroke([[cx - 6, 172], [cx - 8, 196], [cx - 7, 206]], rgba(C.trim, 0.9), 1.4);
      stroke([[cx + 6, 172], [cx + 8, 196], [cx + 7, 206]], rgba(C.trim, 0.9), 1.4);
      stroke([[cx - 60, 200], [cx - 50, 225], [cx - 52, 240]], 'rgba(0,0,0,0.25)', 2);
      stroke([[cx + 58, 205], [cx + 52, 228]], 'rgba(0,0,0,0.25)', 2);
    } else if (o === 'coat' || o === 'armorcoat') {
      strip([[cx - 18, 162], [cx, 214], [cx + 18, 162], [cx, 172]], C.shirt);
      stroke([[cx - 18, 162], [cx - 4, 212], [cx - 2, 240]], rgba(C.trim, 0.7), 1.6);
      stroke([[cx + 18, 162], [cx + 4, 212], [cx + 2, 240]], rgba(C.trim, 0.7), 1.6);
      if (o === 'armorcoat') {
        for (let k = -1; k <= 1; k += 2) {                      // hombreras
          ctx.fillStyle = C.metal;
          ctx.beginPath(); ctx.ellipse(cx + k * 70, 184, 32, 17, k * 0.38, 0, TAU); ctx.fill();
          ctx.strokeStyle = rgba(C.trim, 0.9); ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(cx + k * 70, 184, 32, 17, k * 0.38, 0, TAU); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(cx + k * 70, 189, 24, 9, k * 0.38, 0.2, Math.PI - 0.2); ctx.stroke();
        }
        stroke([[cx - 10, 222], [cx, 232], [cx + 10, 222]], rgba(C.trim, 0.95), 2);
        glow(ctx, cx, 228, 16, C.trim, 0.4 + Math.sin(t * 3) * 0.12);
      } else {
        ctx.strokeStyle = 'rgba(80, 120, 255, 0.45)'; ctx.lineWidth = 2.2;   // luz de contorno en los hombros
        ctx.beginPath(); ctx.moveTo(cx - 20, 160); ctx.quadraticCurveTo(cx - 44, 165, cx - sw, 181); ctx.stroke();
      }
    } else if (o === 'healer') {
      strip([[cx - 14, 160], [cx, 190], [cx + 14, 160], [cx, 170]], C.shirt);
      stroke([[cx - 14, 160], [cx - 26, 200], [cx - 24, 240]], C.trim, 2.4);
      stroke([[cx + 14, 160], [cx + 26, 200], [cx + 24, 240]], C.trim, 2.4);
      stroke([[cx - 12, 166], [cx, 190], [cx + 12, 166]], 'rgba(200, 170, 90, 0.9)', 0.9);      // cadena
      ctx.fillStyle = C.gem; ctx.beginPath(); ctx.moveTo(cx, 186); ctx.lineTo(cx + 4, 192); ctx.lineTo(cx, 199); ctx.lineTo(cx - 4, 192); ctx.closePath(); ctx.fill();
      glow(ctx, cx, 192, 10, C.gem, 0.55 + Math.sin(t * 2.5) * 0.15);
    } else if (o === 'plate') {
      ctx.fillStyle = light(C.metal, 0.12);
      ctx.beginPath(); ctx.moveTo(cx - 40, 175); ctx.quadraticCurveTo(cx, 166, cx + 40, 175); ctx.lineTo(cx + 34, 240); ctx.lineTo(cx - 34, 240); ctx.closePath(); ctx.fill();
      stroke([[cx, 176], [cx, 240]], rgba(dark(C.metal, 0.4), 0.6), 1.4);
      stroke([[cx - 40, 175], [cx, 167], [cx + 40, 175]], C.trim, 2.6);
      for (let k = -1; k <= 1; k += 2) {
        ctx.fillStyle = C.metal;
        ctx.beginPath(); ctx.ellipse(cx + k * 68, 186, 30, 17, k * 0.35, 0, TAU); ctx.fill();
        ctx.strokeStyle = C.trim; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(cx + k * 68, 186, 30, 17, k * 0.35, 0, TAU); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath(); ctx.ellipse(cx + k * 64, 180, 14, 5, k * 0.35, 0, TAU); ctx.fill();
      }
    } else if (o === 'suit') {
      strip([[cx - 16, 160], [cx, 222], [cx + 16, 160], [cx, 170]], C.shirt);
      ctx.fillStyle = '#111114';
      ctx.beginPath(); ctx.moveTo(cx - 4, 168); ctx.lineTo(cx + 4, 168); ctx.lineTo(cx + 3, 174); ctx.lineTo(cx + 6, 215); ctx.lineTo(cx, 222); ctx.lineTo(cx - 6, 215); ctx.lineTo(cx - 3, 174); ctx.closePath(); ctx.fill();
      for (let k = -1; k <= 1; k += 2) {
        ctx.fillStyle = C.top2;
        ctx.beginPath();
        ctx.moveTo(cx + k * 16, 160); ctx.lineTo(cx + k * 30, 176); ctx.lineTo(cx + k * 24, 184); ctx.lineTo(cx + k * 30, 192); ctx.lineTo(cx + k * 4, 226); ctx.lineTo(cx + k * 6, 214);
        ctx.closePath(); ctx.fill();
      }
    } else if (o === 'lightarmor') {
      ctx.fillStyle = C.shirt;
      ctx.beginPath(); ctx.moveTo(cx - 16, 158); ctx.lineTo(cx + 16, 158); ctx.lineTo(cx + 12, 178); ctx.lineTo(cx - 12, 178); ctx.closePath(); ctx.fill();
      ctx.fillStyle = light(C.metal, 0.1);
      ctx.beginPath(); ctx.moveTo(cx - 44, 182); ctx.quadraticCurveTo(cx, 170, cx + 44, 182); ctx.quadraticCurveTo(cx + 40, 230, cx, 240); ctx.quadraticCurveTo(cx - 40, 230, cx - 44, 182); ctx.closePath(); ctx.fill();
      stroke([[cx - 44, 182], [cx, 172], [cx + 44, 182]], C.trim, 2.4);
      stroke([[cx, 178], [cx, 238]], rgba(C.trim, 0.8), 1.4);
      for (let k = -1; k <= 1; k += 2) {
        ctx.fillStyle = C.metal;
        ctx.beginPath(); ctx.ellipse(cx + k * 60, 186, 24, 13, k * 0.4, 0, TAU); ctx.fill();
        ctx.strokeStyle = C.trim; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(cx + k * 60, 186, 24, 13, k * 0.4, 0, TAU); ctx.stroke();
      }
    } else if (o === 'jacket') {
      strip([[cx - 14, 160], [cx, 200], [cx + 14, 160], [cx, 170]], C.shirt);
      stroke([[cx - 14, 160], [cx - 6, 200], [cx - 6, 240]], rgba('#000000', 0.35), 1.6);
      stroke([[cx + 14, 160], [cx + 6, 200], [cx + 6, 240]], rgba('#000000', 0.35), 1.6);
    }
    ctx.restore();
  }

  /** Cuello alto, capucha o gola del busto (sobre el cuello, bajo la cara). */
  function bustCollar(ctx, o, C, cx, cy, t) {
    if (o === 'coat' || o === 'armorcoat') {
      for (let k = -1; k <= 1; k += 2) {
        ctx.fillStyle = C.top2;
        ctx.beginPath();
        ctx.moveTo(cx + k * 14, cy + 60); ctx.lineTo(cx + k * 22, cy + 30); ctx.lineTo(cx + k * 36, cy + 34); ctx.lineTo(cx + k * 34, cy + 70); ctx.lineTo(cx + k * 18, cy + 78);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = C.lining;
        ctx.beginPath(); ctx.moveTo(cx + k * 15, cy + 60); ctx.lineTo(cx + k * 22, cy + 32); ctx.lineTo(cx + k * 26, cy + 34); ctx.lineTo(cx + k * 19, cy + 66); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = rgba(C.trim, o === 'armorcoat' ? 0.95 : 0.6); ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(cx + k * 22, cy + 30); ctx.lineTo(cx + k * 36, cy + 34); ctx.lineTo(cx + k * 34, cy + 70); ctx.stroke();
      }
    } else if (o === 'hoodie') {
      for (let k = -1; k <= 1; k += 2) {
        ctx.fillStyle = C.top2;
        ctx.beginPath(); ctx.ellipse(cx + k * 22, cy + 62, 15, 9, k * 0.35, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(cx + k * 22, cy + 63, 9, 4, k * 0.35, 0, Math.PI); ctx.stroke();
      }
    } else if (o === 'plate' || o === 'lightarmor') {
      ctx.fillStyle = C.metal;
      ctx.beginPath(); ctx.moveTo(cx - 24, cy + 58); ctx.quadraticCurveTo(cx, cy + 50, cx + 24, cy + 58); ctx.lineTo(cx + 28, cy + 74); ctx.quadraticCurveTo(cx, cy + 66, cx - 28, cy + 74); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.trim; ctx.lineWidth = 1.6; ctx.stroke();
    } else if (o === 'jacket') {
      for (let k = -1; k <= 1; k += 2) {
        ctx.fillStyle = C.top;
        ctx.beginPath(); ctx.moveTo(cx + k * 13, cy + 62); ctx.lineTo(cx + k * 20, cy + 36); ctx.lineTo(cx + k * 32, cy + 44); ctx.lineTo(cx + k * 30, cy + 72); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#2b2b30'; ctx.lineWidth = 1.6;                 // rayas de tigre en el cuello
        ctx.beginPath(); ctx.moveTo(cx + k * 22, cy + 44); ctx.lineTo(cx + k * 28, cy + 50); ctx.moveTo(cx + k * 22, cy + 54); ctx.lineTo(cx + k * 29, cy + 58); ctx.stroke();
      }
    }
  }

  /** Pelo de detrás de la cabeza (silueta y melenas). */
  function bustHairBack(ctx, style, C, cx, cy, t) {
    const sw = Math.sin(t * 1.3) * 1.5;
    ctx.fillStyle = dark(C.hair, 0.12);
    ctx.beginPath();
    if (style === 'jinwoo') {
      smoothPath(ctx, [[cx - 38, cy + 18], [cx - 42, cy - 24], [cx - 24, cy - 56], [cx, cy - 64], [cx + 26, cy - 56], [cx + 42, cy - 24], [cx + 38, cy + 18], [cx + 30, cy + 4], [cx - 30, cy + 4]], true);
      lock(ctx, cx - 36, cy - 8, cx - 45, cy + 8, cx - 44 + sw, cy + 28, 12);
      lock(ctx, cx + 36, cy - 8, cx + 45, cy + 8, cx + 45 + sw, cy + 26, 12);
      lock(ctx, cx - 38, cy - 32, cx - 50, cy - 20, cx - 50 + sw, cy + 4, 12);
      lock(ctx, cx + 38, cy - 32, cx + 50, cy - 20, cx + 51 + sw, cy + 2, 12);
    } else if (style === 'long') {
      smoothPath(ctx, [[cx - 38, cy - 10], [cx - 34, cy - 50], [cx, cy - 64], [cx + 34, cy - 50], [cx + 38, cy - 10], [cx + 44 + sw, cy + 70], [cx + 50 + sw, cy + 140], [cx - 50 + sw, cy + 140], [cx - 44 + sw, cy + 70]], true);
    } else if (style === 'bob') {
      smoothPath(ctx, [[cx - 38, cy - 10], [cx - 36, cy - 50], [cx, cy - 64], [cx + 36, cy - 50], [cx + 38, cy - 10], [cx + 42 + sw, cy + 40], [cx + 46 + sw, cy + 66], [cx - 46 + sw, cy + 66], [cx - 42 + sw, cy + 40]], true);
    } else if (style === 'short') {
      smoothPath(ctx, [[cx - 36, cy + 6], [cx - 40, cy - 28], [cx - 22, cy - 56], [cx, cy - 62], [cx + 24, cy - 56], [cx + 40, cy - 28], [cx + 36, cy + 6]], true);
    } else if (style === 'slick') {
      smoothPath(ctx, [[cx - 35, cy + 2], [cx - 38, cy - 30], [cx - 20, cy - 56], [cx, cy - 60], [cx + 22, cy - 56], [cx + 38, cy - 30], [cx + 35, cy + 2]], true);
    } else if (style === 'swept') {
      smoothPath(ctx, [[cx - 35, cy + 2], [cx - 39, cy - 30], [cx - 24, cy - 58], [cx, cy - 66], [cx + 26, cy - 58], [cx + 39, cy - 30], [cx + 35, cy + 2]], true);
    }
    ctx.fill();
  }

  /** Pelo de delante: flequillo y mechones que enmarcan la cara. */
  function bustHairFront(ctx, style, C, cx, cy, t) {
    const sw = function (i) { return Math.sin(t * 1.4 + i * 0.9) * 0.9; };
    ctx.fillStyle = C.hair;
    ctx.beginPath();
    if (style === 'jinwoo') {
      // flequillo desordenado que llega a las cejas (los ojos quedan a la vista) y algo de volumen arriba
      smoothPath(ctx, [[cx - 34, cy - 14], [cx - 33, cy - 44], [cx - 12, cy - 60], [cx + 14, cy - 60], [cx + 34, cy - 44], [cx + 34, cy - 14], [cx + 24, cy - 34], [cx - 24, cy - 34]], true);
      const B = [[-27, -40, -31, -24, -33, -8, 13], [-16, -44, -19, -26, -17, -9, 14], [-5, -46, -6, -26, -3, -6, 13], [7, -46, 9, -27, 11, -10, 14],
        [18, -44, 23, -27, 26, -9, 13], [29, -38, 33, -24, 36, -8, 11], [-34, -30, -38, -12, -38, 8, 10], [34, -30, 38, -12, 37, 8, 10],
        [-12, -58, -22, -68, -32, -68, 13], [4, -60, 4, -71, -4, -76, 12], [20, -56, 29, -64, 37, -64, 12]];
      for (let i = 0; i < B.length; i++) { const q = B[i]; lock(ctx, cx + q[0], cy + q[1], cx + q[2], cy + q[3], cx + q[4] + sw(i), cy + q[5], q[6]); }
    } else if (style === 'long') {
      smoothPath(ctx, [[cx - 34, cy - 12], [cx - 34, cy - 44], [cx - 10, cy - 62], [cx + 16, cy - 60], [cx + 34, cy - 42], [cx + 34, cy - 12], [cx + 22, cy - 38], [cx + 8, cy - 46], [cx - 20, cy - 34]], true);
      lock(ctx, cx + 12, cy - 50, cx - 10, cy - 36, cx - 28, cy - 6, 22);
      lock(ctx, cx + 20, cy - 46, cx + 6, cy - 28, cx - 6, cy - 12, 16);
      lock(ctx, cx + 22, cy - 46, cx + 30, cy - 30, cx + 32, cy - 10, 14);
      lock(ctx, cx - 32, cy - 26, cx - 42, cy + 40, cx - 38 + sw(1), cy + 98, 15);
      lock(ctx, cx + 32, cy - 26, cx + 42, cy + 40, cx + 40 + sw(2), cy + 96, 15);
    } else if (style === 'bob') {
      smoothPath(ctx, [[cx - 34, cy - 10], [cx - 34, cy - 44], [cx - 10, cy - 62], [cx + 16, cy - 60], [cx + 34, cy - 42], [cx + 34, cy - 10], [cx + 22, cy - 36], [cx - 14, cy - 40]], true);
      lock(ctx, cx - 14, cy - 50, cx + 6, cy - 34, cx + 24, cy - 8, 22);
      lock(ctx, cx - 22, cy - 44, cx - 22, cy - 24, cx - 16, cy - 4, 14);
      lock(ctx, cx - 32, cy - 24, cx - 42, cy + 20, cx - 40 + sw(1), cy + 58, 15);
      lock(ctx, cx + 32, cy - 24, cx + 42, cy + 20, cx + 41 + sw(2), cy + 56, 15);
      ctx.fill();
      ctx.fillStyle = '#ffd666';                                   // horquilla dorada
      ctx.beginPath(); ctx.ellipse(cx - 27, cy - 26, 4.5, 1.8, -0.6, 0, TAU);
    } else if (style === 'short') {
      smoothPath(ctx, [[cx - 34, cy - 18], [cx - 32, cy - 46], [cx - 10, cy - 62], [cx + 14, cy - 60], [cx + 34, cy - 44], [cx + 34, cy - 18], [cx + 20, cy - 40], [cx - 20, cy - 40]], true);
      const B = [[-24, -44, -28, -30, -30, -18, 14], [-12, -48, -12, -34, -8, -22, 14], [2, -50, 6, -36, 10, -24, 14], [16, -48, 22, -36, 26, -22, 13], [-6, -60, -2, -72, 8, -74, 12]];
      for (let i = 0; i < B.length; i++) { const q = B[i]; lock(ctx, cx + q[0], cy + q[1], cx + q[2], cy + q[3], cx + q[4] + sw(i), cy + q[5], q[6]); }
    } else if (style === 'slick') {
      smoothPath(ctx, [[cx - 34, cy - 14], [cx - 33, cy - 44], [cx - 12, cy - 62], [cx + 16, cy - 61], [cx + 34, cy - 44], [cx + 34, cy - 16], [cx + 26, cy - 40], [cx + 10, cy - 46], [cx - 14, cy - 46], [cx - 26, cy - 38]], true);
      lock(ctx, cx + 6, cy - 46, cx + 2, cy - 38, cx - 2 + sw(1), cy - 26, 5);
    } else if (style === 'swept') {
      // peinado hacia atrás: frente despejada y un poco de tupé
      smoothPath(ctx, [[cx - 34, cy - 16], [cx - 34, cy - 42], [cx - 18, cy - 58], [cx + 4, cy - 64], [cx + 24, cy - 58], [cx + 34, cy - 42], [cx + 34, cy - 16], [cx + 29, cy - 30], [cx + 16, cy - 40], [cx, cy - 43], [cx - 16, cy - 41], [cx - 29, cy - 30]], true);
      const B = [[-20, -56, -30, -66, -42, -62, 11], [0, -62, -6, -73, -20, -76, 12], [20, -58, 22, -70, 10, -78, 11],
        [-33, -36, -42, -40, -46, -30, 9], [33, -36, 42, -40, 46, -30, 9]];
      for (let i = 0; i < B.length; i++) { const q = B[i]; lock(ctx, cx + q[0], cy + q[1], cx + q[2], cy + q[3], cx + q[4] + sw(i), cy + q[5], q[6]); }
    }
    ctx.fill();
    // brillo del pelo: trazos cortos que siguen los mechones (no una franja, que parece una diadema)
    ctx.strokeStyle = style === 'jinwoo' ? 'rgba(110, 140, 255, 0.32)' : rgba(light(C.hair, 0.45), 0.55);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (style === 'swept') {
      for (let i = -2; i <= 2; i++) { ctx.moveTo(cx + i * 10, cy - 44); ctx.quadraticCurveTo(cx + i * 11, cy - 56, cx + i * 14 - 4, cy - 62); }
      ctx.stroke();
      ctx.strokeStyle = rgba(dark(C.hair, 0.3), 0.6); ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = -2; i <= 2; i++) { ctx.moveTo(cx + i * 10 + 5, cy - 43); ctx.quadraticCurveTo(cx + i * 11 + 5, cy - 55, cx + i * 14, cy - 61); }
    } else {
      ctx.moveTo(cx - 18, cy - 54); ctx.quadraticCurveTo(cx - 20, cy - 44, cx - 18, cy - 34);
      ctx.moveTo(cx + 10, cy - 55); ctx.quadraticCurveTo(cx + 12, cy - 45, cx + 12, cy - 36);
      ctx.moveTo(cx - 4, cy - 58); ctx.quadraticCurveTo(cx - 5, cy - 50, cx - 4, cy - 42);
    }
    ctx.stroke();
  }

  /** El Sistema no tiene cara: una ventana azul con su señal de aviso. */
  function systemEmblem(ctx, t) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
    glow(ctx, 100, 120, 120, '#2f8bff', 0.25 + pulse * 0.15);
    ctx.fillStyle = 'rgba(8, 18, 40, 0.92)';
    ctx.strokeStyle = 'rgba(120, 210, 255, ' + (0.7 + pulse * 0.3) + ')';
    ctx.lineWidth = 3;
    const r = 14, x = 40, y = 60, w = 120, h = 120;
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.clip();
    ctx.fillStyle = 'rgba(120, 200, 255, 0.06)';
    for (let i = 0; i < 12; i++) ctx.fillRect(x, y + ((i * 10 + t * 20) % h), w, 2);
    ctx.restore();
    ctx.strokeStyle = 'rgba(160, 225, 255, 0.95)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(100, 120, 34, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#d8f2ff';
    ctx.fillRect(95, 96, 10, 32);
    ctx.beginPath(); ctx.arc(100, 140, 5.5, 0, TAU); ctx.fill();
    glow(ctx, 100, 120, 50, '#5ad1ff', 0.35 + pulse * 0.25);
  }

  return { drawPerson: drawPerson, drawBust: drawBust, SPEC: SPEC };
})();
