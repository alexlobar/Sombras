/* ============================================================
   render.js — Todo el dibujo en canvas: escenarios, personajes,
   proyectiles y efectos. Arte 100 % procedural (formas y
   brillos), sin imágenes: es provisional y fácil de sustituir
   por sprites más adelante.
   ============================================================ */
window.ES = window.ES || {};
ES.render = (function () {
  'use strict';
  const U = ES.utils;
  const VIEW_H = 310;          // alto del mundo visible, en unidades del juego (menos = personajes más grandes)
  const GROUND_AT = 0.74;      // el carril queda a este alto de la pantalla, por encima de los botones

  /* ---------- Brillos (sprites cacheados: shadowBlur es caro en móvil) ---------- */
  const glowCache = {};
  function glowSprite(color) {
    if (glowCache[color]) return glowCache[color];
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,0.95)');
    grd.addColorStop(0.2, U.rgba(color, 0.85));
    grd.addColorStop(1, U.rgba(color, 0));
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

  /* ---------- Paletas ---------- */
  const SHADOW = { skin: '#1a1434', cloth: '#0e0b1e', metal: '#2c2452', rim: '#8f6bff', eye: '#7fdcff', wood: '#231c40' };
  const palCache = new WeakMap();
  function palette(art, shadow, hurt) {
    let c = palCache.get(art);
    if (!c) { c = {}; palCache.set(art, c); }
    const key = (shadow ? 's' : 'n') + (hurt ? 'h' : '');
    if (c[key]) return c[key];
    let P;
    if (shadow) {
      P = {
        skin: SHADOW.skin, cloth: SHADOW.cloth, metal: SHADOW.metal, wood: SHADOW.wood, rim: SHADOW.rim,
        eye: SHADOW.eye, accent: art.accent || null, fur: SHADOW.skin, shell: SHADOW.skin
      };
    } else {
      P = {
        skin: art.skin || art.shell || '#8a8a8a', cloth: art.cloth || art.shell || '#4a4a4a', metal: '#aab4be', wood: '#6d4c41', rim: null,
        eye: art.eye || '#ffeb3b', accent: art.accent || null, fur: art.fur || '#777777', shell: art.shell || '#3e2723'
      };
    }
    const base = { skin: P.skin, cloth: P.cloth, metal: P.metal, wood: P.wood, fur: P.fur, shell: P.shell };
    if (hurt) {
      for (const k in base) P[k] = U.mix(base[k], '#ffffff', 0.55);
      P.dark = U.mix(base.cloth, '#ffffff', 0.4);
    } else {
      for (const k in base) P[k] = base[k];
      P.dark = shadow ? '#07060f' : U.mix(base.cloth, '#000000', 0.45);
    }
    P.cloth2 = shadow ? '#120e26' : U.mix(base.cloth, '#000000', 0.2);
    P.hair = shadow ? '#0b0a18' : hurt ? U.mix(art.hair || '#12141d', '#ffffff', 0.5) : art.hair || '#12141d';
    P.belly = shadow ? '#2c2452' : art.belly || P.skin;
    c[key] = P;
    return P;
  }

  /* ============================================================
     Personajes
     ============================================================ */

  function swingAngle(p) {
    // p: progreso del golpe 0..1 → el brazo sube detrás y baja delante
    return p < 0.3 ? U.lerp(0.3, -2.3, p / 0.3) : U.lerp(-2.3, 1.2, U.easeOut((p - 0.3) / 0.7));
  }
  /** Puñetazo: cuánto está estirado el brazo (0 = en guardia, 1 = directo del todo). */
  function punchK(p) {
    return p < 0.12 ? -0.15 * p / 0.12 : p < 0.38 ? U.easeOut((p - 0.12) / 0.26) : 1 - (p - 0.38) / 0.62;
  }

  function drawHuman(ctx, a, P, pose) {
    const H = 44 * (a.height || 1), b = a.bulk || 1;
    const st = pose.moving ? 1 : 0.12;
    const sw = Math.sin(pose.walk);
    const bob = pose.moving ? Math.abs(Math.sin(pose.walk)) * H * 0.03 : Math.sin(pose.time * 2.2 + pose.seed) * H * 0.012;
    const hipY = -H * 0.46 - bob, shY = -H * 0.79 - bob, headY = -H * 0.9 - bob, hr = H * 0.115;
    const attacking = pose.atk > 0;
    const p = 1 - pose.atk;
    const wpn = a.weapon || 'none';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Alas (Beru / rey hormiga), detrás de todo
    if (a.helm === 'antennae') {
      ctx.fillStyle = P.rim ? 'rgba(143,107,255,0.25)' : 'rgba(255,255,255,0.18)';
      const fl = Math.sin(pose.time * 18) * 0.15;
      for (let i = 0; i < 2; i++) {
        ctx.save();
        ctx.translate(-H * 0.06, shY + H * 0.05);
        ctx.rotate(-0.9 - i * 0.35 + fl);
        ctx.beginPath();
        ctx.ellipse(0, -H * 0.25, H * 0.09, H * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Brazo trasero
    let back = -sw * 0.45 * st + 0.15;
    let front = sw * 0.45 * st + 0.2;
    if (attacking) {
      if (wpn === 'bow') { front = 1.5; back = p < 0.55 ? 1.25 : 1.45; }
      else if (wpn === 'staff') { front = U.lerp(0.35, 1.8, Math.sin(p * Math.PI)); }
      else if (wpn === 'spear') { front = 1.45; back = 1.3; }
      else if (wpn === 'shield') { back = swingAngle(p); front = 1.0; }
      else if (wpn === 'daggers') { if (pose.alt) back = swingAngle(p); else front = swingAngle(p); }
      else if (wpn === 'greatsword') { front = swingAngle(p); back = front - 0.25; }
      else front = swingAngle(p);
    } else {
      if (wpn === 'bow') front = 1.35;
      else if (wpn === 'spear') { front = 1.2; back = 1.0; }
      else if (wpn === 'shield') front = 0.95;
      else if (wpn === 'staff') front = 0.4 + sw * 0.08;
      else if (wpn === 'greatsword') { front = 0.5 + sw * 0.15 * st; back = front - 0.25; }
    }
    const armW = H * 0.075 * Math.min(1.4, b);
    const L = H * 0.34;
    const shBack = { x: -H * 0.03 * b, y: shY + H * 0.04 };
    const shFront = { x: H * 0.03 * b, y: shY + H * 0.04 };
    const backLen = wpn === 'bow' && attacking && p < 0.55 ? L * 0.55 : L;
    const hb = arm(ctx, shBack, back, backLen, P.dark, armW);
    if (wpn === 'shield' || wpn === 'daggers' || wpn === 'greatsword') weapon(ctx, wpn === 'shield' ? 'sword' : wpn === 'greatsword' ? 'none' : 'dagger', hb, back, H, P, a, pose);

    // Pierna trasera
    leg(ctx, -1, pose, H, b, st, hipY, P.dark);

    // Abrigo largo del cazador (por detrás de la pierna delantera)
    if (a.coat) {
      const fl = Math.sin(pose.walk * 2) * H * 0.04 * st + Math.sin(pose.time * 3) * H * 0.01;
      ctx.fillStyle = P.cloth2;
      ctx.beginPath();
      ctx.moveTo(-H * 0.11 * b, hipY - H * 0.02);
      ctx.lineTo(H * 0.1 * b, hipY - H * 0.02);
      ctx.lineTo(H * 0.08, hipY + H * 0.26);
      ctx.lineTo(-H * 0.2 - fl, hipY + H * 0.3);
      ctx.closePath();
      ctx.fill();
    }

    // Torso
    ctx.fillStyle = P.cloth;
    ctx.beginPath();
    ctx.moveTo(-H * 0.11 * b, hipY);
    ctx.lineTo(H * 0.11 * b, hipY);
    ctx.lineTo(H * 0.14 * b, shY);
    ctx.lineTo(-H * 0.13 * b, shY);
    ctx.closePath();
    ctx.fill();
    if (P.rim) { ctx.strokeStyle = U.rgba('#8f6bff', 0.55); ctx.lineWidth = 1; ctx.stroke(); }
    if (P.accent && a.helm === 'plume') {
      ctx.fillStyle = P.accent;             // capa / fajín carmesí
      ctx.fillRect(-H * 0.13 * b, hipY - H * 0.06, H * 0.26 * b, H * 0.05);
    }

    // Pierna delantera
    leg(ctx, 1, pose, H, b, st, hipY, P.cloth2);

    // Cabeza
    const hx = H * 0.015;
    ctx.fillStyle = P.skin;
    ctx.beginPath();
    ctx.arc(hx, headY, hr, 0, Math.PI * 2);
    ctx.fill();
    if (P.rim) { ctx.strokeStyle = U.rgba('#8f6bff', 0.6); ctx.lineWidth = 1; ctx.stroke(); }
    helm(ctx, a.helm, hx, headY, hr, P, pose);

    // Ojos que brillan
    const ex = hx + hr * 0.5, ey = headY - hr * 0.08;
    ctx.fillStyle = P.eye;
    ctx.beginPath();
    ctx.arc(ex, ey, Math.max(0.9, hr * 0.17), 0, Math.PI * 2);
    ctx.fill();
    glow(ctx, ex, ey, hr * (P.rim ? 1.5 : 1.1), P.eye, P.rim ? 0.9 : 0.6);

    // Brazo delantero y arma
    const hf = arm(ctx, shFront, front, wpn === 'spear' && attacking ? L * (1 + 0.35 * Math.sin(p * Math.PI)) : L, P.skin === SHADOW.skin ? P.cloth2 : P.skin, armW);
    weapon(ctx, wpn === 'daggers' ? 'dagger' : wpn, hf, front, H, P, a, pose, hb);
  }

  function arm(ctx, sh, ang, len, color, w) {
    const hx = sh.x + Math.sin(ang) * len, hy = sh.y + Math.cos(ang) * len;
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(sh.x, sh.y);
    ctx.lineTo((sh.x + hx) / 2 - Math.cos(ang) * w * 0.4, (sh.y + hy) / 2 + Math.sin(ang) * w * 0.4);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    return { x: hx, y: hy };
  }

  function leg(ctx, side, pose, H, b, st, hipY, color) {
    const ph = side > 0 ? 0 : Math.PI;
    const s = Math.sin(pose.walk + ph);
    const fx = s * H * 0.17 * st + side * H * 0.025;
    const lift = Math.max(0, Math.cos(pose.walk + ph)) * H * 0.06 * st;
    const hx = side * H * 0.04 * b;
    const kx = (hx + fx) / 2 + H * 0.04, ky = hipY * 0.48 - lift * 0.5;
    ctx.strokeStyle = color;
    ctx.lineWidth = H * 0.095 * Math.min(1.35, b);
    ctx.beginPath();
    ctx.moveTo(hx, hipY);
    ctx.lineTo(kx, ky);
    ctx.lineTo(fx, -lift);
    ctx.lineTo(fx + H * 0.06, -lift);
    ctx.stroke();
  }

  function helm(ctx, kind, hx, hy, hr, P, pose) {
    if (!kind) return;
    if (kind === 'hood') {
      ctx.fillStyle = P.cloth;
      ctx.beginPath();
      ctx.arc(hx, hy, hr * 1.18, Math.PI * 0.92, Math.PI * 2.08);
      ctx.lineTo(hx + hr * 0.6, hy + hr * 0.3);
      ctx.lineTo(hx - hr * 1.5, hy + hr * 0.9);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'hat') {
      // sombrero de mago: cono doblado hacia atrás y ala ancha
      ctx.fillStyle = P.cloth;
      ctx.beginPath();
      ctx.moveTo(hx - hr * 0.95, hy - hr * 0.45);
      ctx.quadraticCurveTo(hx - hr * 0.2, hy - hr * 2.2, hx - hr * 1.6, hy - hr * 2.9);
      ctx.quadraticCurveTo(hx + hr * 0.4, hy - hr * 2.0, hx + hr * 0.95, hy - hr * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(hx, hy - hr * 0.45, hr * 1.7, hr * 0.32, -0.08, 0, Math.PI * 2);
      ctx.fill();
      if (P.rim) { ctx.strokeStyle = U.rgba('#8f6bff', 0.6); ctx.lineWidth = 1; ctx.stroke(); }
      if (P.accent) {
        ctx.strokeStyle = U.rgba(P.accent, 0.85);
        ctx.lineWidth = hr * 0.2;
        ctx.beginPath(); ctx.moveTo(hx - hr * 0.8, hy - hr * 0.75); ctx.lineTo(hx + hr * 0.8, hy - hr * 0.75); ctx.stroke();
      }
    } else if (kind === 'ears') {
      ctx.fillStyle = P.skin;
      ctx.beginPath();
      ctx.moveTo(hx - hr * 0.3, hy - hr * 0.2);
      ctx.lineTo(hx - hr * 1.7, hy - hr * 0.95);
      ctx.lineTo(hx - hr * 0.55, hy + hr * 0.25);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'knight' || kind === 'plume') {
      ctx.fillStyle = P.metal;
      ctx.beginPath();
      ctx.moveTo(hx - hr * 1.05, hy + hr * 0.9);
      ctx.lineTo(hx - hr * 1.1, hy - hr * 0.6);
      ctx.quadraticCurveTo(hx, hy - hr * 1.6, hx + hr * 1.1, hy - hr * 0.6);
      ctx.lineTo(hx + hr * 1.05, hy + hr * 0.9);
      ctx.closePath();
      ctx.fill();
      if (P.rim) { ctx.strokeStyle = U.rgba('#8f6bff', 0.6); ctx.lineWidth = 1; ctx.stroke(); }
      ctx.strokeStyle = '#05040a';
      ctx.lineWidth = hr * 0.25;
      ctx.beginPath();
      ctx.moveTo(hx - hr * 0.1, hy - hr * 0.08);
      ctx.lineTo(hx + hr * 1.0, hy - hr * 0.08);
      ctx.stroke();
      if (kind === 'plume') {
        const fl = Math.sin(pose.time * 6 + pose.seed) * hr * 0.25;
        ctx.strokeStyle = P.accent || '#e53935';
        ctx.lineWidth = hr * 0.55;
        ctx.beginPath();
        ctx.moveTo(hx + hr * 0.2, hy - hr * 1.15);
        ctx.quadraticCurveTo(hx - hr * 0.8, hy - hr * 2.0, hx - hr * 2.3, hy - hr * 0.6 + fl);
        ctx.stroke();
      }
    } else if (kind === 'tusks') {
      ctx.fillStyle = P.rim ? P.metal : '#efe6cf';
      ctx.beginPath();
      ctx.moveTo(hx + hr * 0.45, hy + hr * 0.55);
      ctx.lineTo(hx + hr * 0.95, hy - hr * 0.15);
      ctx.lineTo(hx + hr * 0.8, hy + hr * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = P.skin;
      ctx.fillRect(hx - hr * 1.1, hy - hr * 0.2, hr * 0.5, hr * 0.5);
    } else if (kind === 'horns') {
      ctx.strokeStyle = P.rim ? P.metal : '#e6dcc6';
      ctx.lineWidth = hr * 0.35;
      ctx.beginPath();
      ctx.moveTo(hx - hr * 0.3, hy - hr * 0.8);
      ctx.quadraticCurveTo(hx - hr * 1.3, hy - hr * 1.6, hx - hr * 0.6, hy - hr * 2.3);
      ctx.moveTo(hx + hr * 0.4, hy - hr * 0.85);
      ctx.quadraticCurveTo(hx + hr * 1.2, hy - hr * 1.7, hx + hr * 0.7, hy - hr * 2.3);
      ctx.stroke();
    } else if (kind === 'demonking') {
      // Rey Demonio: melena clara, cuernos hacia atrás y corona negra
      ctx.fillStyle = P.hair;
      ctx.beginPath();
      ctx.moveTo(hx + hr * 0.8, hy - hr * 0.6);
      ctx.quadraticCurveTo(hx - hr * 0.2, hy - hr * 1.5, hx - hr * 1.3, hy - hr * 0.6);
      ctx.lineTo(hx - hr * 2.1, hy + hr * 1.9);
      ctx.lineTo(hx - hr * 1.1, hy + hr * 1.3);
      ctx.lineTo(hx - hr * 0.6, hy + hr * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = P.rim ? P.metal : '#1b1320';
      ctx.lineWidth = hr * 0.3;
      ctx.beginPath();
      ctx.moveTo(hx - hr * 0.1, hy - hr * 0.9);
      ctx.quadraticCurveTo(hx - hr * 0.9, hy - hr * 1.9, hx - hr * 2.0, hy - hr * 1.7);
      ctx.moveTo(hx + hr * 0.5, hy - hr * 0.85);
      ctx.quadraticCurveTo(hx + hr * 0.2, hy - hr * 2.0, hx - hr * 0.7, hy - hr * 2.3);
      ctx.stroke();
      ctx.fillStyle = P.rim ? P.metal : '#120a18';
      ctx.beginPath();
      ctx.moveTo(hx - hr * 0.7, hy - hr * 0.85);
      ctx.lineTo(hx - hr * 0.5, hy - hr * 1.5);
      ctx.lineTo(hx - hr * 0.15, hy - hr * 1.1);
      ctx.lineTo(hx + hr * 0.15, hy - hr * 1.65);
      ctx.lineTo(hx + hr * 0.45, hy - hr * 1.1);
      ctx.lineTo(hx + hr * 0.75, hy - hr * 1.45);
      ctx.lineTo(hx + hr * 0.8, hy - hr * 0.8);
      ctx.closePath();
      ctx.fill();
      if (P.accent) glow(ctx, hx + hr * 0.15, hy - hr * 1.2, hr * 0.8, P.accent, 0.5);
    } else if (kind === 'longhair') {
      // Melena larga hasta los hombros (Cha Hae-In, Lee Joo-Hee)
      ctx.fillStyle = P.hair;
      ctx.beginPath();
      ctx.moveTo(hx + hr * 0.95, hy - hr * 0.25);
      ctx.quadraticCurveTo(hx + hr * 0.9, hy - hr * 1.3, hx - hr * 0.1, hy - hr * 1.28);
      ctx.quadraticCurveTo(hx - hr * 1.3, hy - hr * 1.15, hx - hr * 1.25, hy + hr * 0.2);
      ctx.quadraticCurveTo(hx - hr * 1.35, hy + hr * 1.5, hx - hr * 0.95, hy + hr * 2.3);
      ctx.lineTo(hx - hr * 0.35, hy + hr * 1.2);
      ctx.quadraticCurveTo(hx - hr * 0.3, hy - hr * 0.1, hx + hr * 0.2, hy - hr * 0.55);
      ctx.quadraticCurveTo(hx + hr * 0.6, hy - hr * 0.35, hx + hr * 0.95, hy - hr * 0.25);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'crown') {
      ctx.fillStyle = '#ffca28';
      ctx.beginPath();
      ctx.moveTo(hx - hr * 0.9, hy - hr * 0.7);
      ctx.lineTo(hx - hr * 0.9, hy - hr * 1.5);
      ctx.lineTo(hx - hr * 0.45, hy - hr * 1.05);
      ctx.lineTo(hx, hy - hr * 1.65);
      ctx.lineTo(hx + hr * 0.45, hy - hr * 1.05);
      ctx.lineTo(hx + hr * 0.9, hy - hr * 1.5);
      ctx.lineTo(hx + hr * 0.9, hy - hr * 0.7);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'hair') {
      ctx.fillStyle = P.hair;
      ctx.beginPath();
      ctx.moveTo(hx + hr * 0.9, hy - hr * 0.35);
      ctx.lineTo(hx + hr * 0.75, hy - hr * 1.05);
      ctx.lineTo(hx + hr * 0.2, hy - hr * 1.35);
      ctx.lineTo(hx - hr * 0.5, hy - hr * 1.3);
      ctx.lineTo(hx - hr * 1.55, hy - hr * 0.9);
      ctx.lineTo(hx - hr * 1.15, hy - hr * 0.35);
      ctx.lineTo(hx - hr * 1.6, hy + hr * 0.1);
      ctx.lineTo(hx - hr * 0.95, hy + hr * 0.75);
      ctx.lineTo(hx - hr * 0.2, hy - hr * 0.3);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'antennae') {
      ctx.strokeStyle = P.rim ? P.rim : P.cloth;
      ctx.lineWidth = hr * 0.18;
      ctx.beginPath();
      ctx.moveTo(hx + hr * 0.2, hy - hr * 0.8);
      ctx.quadraticCurveTo(hx + hr * 0.4, hy - hr * 2.4, hx + hr * 1.6, hy - hr * 2.2);
      ctx.moveTo(hx - hr * 0.2, hy - hr * 0.8);
      ctx.quadraticCurveTo(hx - hr * 0.3, hy - hr * 2.6, hx + hr * 0.8, hy - hr * 2.7);
      ctx.stroke();
      ctx.strokeStyle = P.accent || P.metal;
      ctx.lineWidth = hr * 0.22;
      ctx.beginPath();
      ctx.moveTo(hx + hr * 0.8, hy + hr * 0.3);
      ctx.lineTo(hx + hr * 1.5, hy + hr * 0.7);
      ctx.stroke();
    }
  }

  function weapon(ctx, kind, h, ang, H, P, a, pose, other) {
    if (!kind || kind === 'none') return;
    const blade = P.rim ? P.metal : '#cfd8dc';
    if (kind === 'bow') {
      const r = H * 0.28;
      // Con acento (arquero gélido): arco de hielo que brilla
      ctx.strokeStyle = P.accent ? U.rgba(P.accent, 0.8) : P.wood;
      ctx.lineWidth = H * 0.04;
      ctx.beginPath();
      ctx.arc(h.x - r * 0.65, h.y, r, -1.05, 1.05);
      ctx.stroke();
      const tx = h.x - r * 0.65 + Math.cos(-1.05) * r, ty = h.y + Math.sin(-1.05) * r;
      const bx = h.x - r * 0.65 + Math.cos(1.05) * r, by = h.y + Math.sin(1.05) * r;
      if (P.accent) { glow(ctx, tx, ty, H * 0.1, P.accent, 0.6); glow(ctx, bx, by, H * 0.1, P.accent, 0.6); }
      const pull = other && pose.atk > 0 && (1 - pose.atk) < 0.55 ? other : { x: tx - r * 0.05, y: h.y };
      ctx.strokeStyle = P.rim ? U.rgba('#b49bff', 0.8) : 'rgba(235,235,235,0.7)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(tx, ty); ctx.lineTo(pull.x, pull.y); ctx.lineTo(bx, by);
      ctx.stroke();
      return;
    }
    if (kind === 'staff') {
      ctx.strokeStyle = P.wood;
      ctx.lineWidth = H * 0.045;
      ctx.beginPath();
      ctx.moveTo(h.x - H * 0.03, h.y + H * 0.28);
      ctx.lineTo(h.x + H * 0.04, h.y - H * 0.5);
      ctx.stroke();
      const oc = P.accent || P.eye;
      ctx.fillStyle = oc;
      ctx.beginPath();
      ctx.arc(h.x + H * 0.045, h.y - H * 0.54, H * 0.05, 0, Math.PI * 2);
      ctx.fill();
      glow(ctx, h.x + H * 0.045, h.y - H * 0.54, H * (pose.atk > 0 ? 0.3 : 0.18), oc, 0.9);
      return;
    }
    if (kind === 'shield') {
      ctx.fillStyle = P.metal;
      const w = H * 0.2, hh = H * 0.62;
      ctx.beginPath();
      ctx.moveTo(h.x - w * 0.3, h.y - hh * 0.55);
      ctx.lineTo(h.x + w * 0.7, h.y - hh * 0.5);
      ctx.lineTo(h.x + w * 0.7, h.y + hh * 0.3);
      ctx.lineTo(h.x + w * 0.2, h.y + hh * 0.5);
      ctx.lineTo(h.x - w * 0.3, h.y + hh * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = P.rim ? U.rgba('#8f6bff', 0.8) : 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = P.rim ? '#7fdcff' : (P.accent || '#8d6e63');
      ctx.beginPath();
      ctx.arc(h.x + w * 0.2, h.y - hh * 0.05, w * 0.18, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    // Armas que giran con el brazo
    ctx.save();
    ctx.translate(h.x, h.y);
    const off = kind === 'spear' ? Math.PI / 2 - ang + 0.05 : kind === 'dagger' ? 1.1 : 0.55;
    ctx.rotate(-(ang + off));
    if (kind === 'sword' || kind === 'greatsword' || kind === 'dagger') {
      const len = H * (kind === 'greatsword' ? 0.72 : kind === 'dagger' ? 0.24 : 0.46);
      const w = H * (kind === 'greatsword' ? 0.075 : kind === 'dagger' ? 0.045 : 0.05);
      ctx.fillStyle = blade;
      ctx.beginPath();
      ctx.moveTo(-w / 2, 0);
      ctx.lineTo(w / 2, 0);
      ctx.lineTo(w / 2, len * 0.88);
      ctx.lineTo(0, len);
      ctx.lineTo(-w / 2, len * 0.88);
      ctx.closePath();
      ctx.fill();
      if (P.rim) { ctx.strokeStyle = U.rgba('#a68bff', 0.8); ctx.lineWidth = 0.8; ctx.stroke(); }
      ctx.strokeStyle = kind === 'greatsword' && P.accent ? P.accent : P.dark;
      ctx.lineWidth = H * 0.035;
      ctx.beginPath();
      ctx.moveTo(-w * 1.4, 0); ctx.lineTo(w * 1.4, 0);
      ctx.stroke();
    } else if (kind === 'club') {
      ctx.fillStyle = P.wood;
      ctx.beginPath();
      ctx.moveTo(-H * 0.025, -H * 0.04);
      ctx.lineTo(H * 0.025, -H * 0.04);
      ctx.lineTo(H * 0.06, H * 0.36);
      ctx.lineTo(-H * 0.06, H * 0.36);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'axe') {
      ctx.strokeStyle = P.wood;
      ctx.lineWidth = H * 0.04;
      ctx.beginPath();
      ctx.moveTo(0, -H * 0.05); ctx.lineTo(0, H * 0.44);
      ctx.stroke();
      ctx.fillStyle = blade;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.3);
      ctx.quadraticCurveTo(H * 0.2, H * 0.32, H * 0.2, H * 0.44);
      ctx.quadraticCurveTo(H * 0.12, H * 0.48, 0, H * 0.44);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'spear') {
      ctx.strokeStyle = P.wood;
      ctx.lineWidth = H * 0.035;
      ctx.beginPath();
      ctx.moveTo(0, -H * 0.3); ctx.lineTo(0, H * 0.55);
      ctx.stroke();
      ctx.fillStyle = blade;
      ctx.beginPath();
      ctx.moveTo(-H * 0.04, H * 0.53);
      ctx.lineTo(H * 0.04, H * 0.53);
      ctx.lineTo(0, H * 0.72);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'claws') {
      ctx.strokeStyle = P.accent || blade;
      ctx.lineWidth = H * 0.025;
      ctx.beginPath();
      for (let i = -1; i <= 1; i++) { ctx.moveTo(i * H * 0.03, 0); ctx.lineTo(i * H * 0.05, H * 0.14); }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBeast(ctx, a, P, pose) {
    const bear = a.kind === 'bear';
    const L = bear ? 44 : 40;
    const mv = pose.moving ? 1 : 0.1;
    const lunge = pose.atk > 0 ? Math.sin((1 - pose.atk) * Math.PI) * L * 0.14 : 0;
    const bob = pose.moving ? Math.sin(pose.walk * 2) * L * 0.02 : Math.sin(pose.time * 2 + pose.seed) * L * 0.01;
    const by = -L * (bear ? 0.48 : 0.44) + bob;
    ctx.save();
    ctx.translate(lunge, 0);
    ctx.lineCap = 'round';
    const legW = L * (bear ? 0.12 : 0.075);
    const legs = [[-0.27, 0, true], [0.2, Math.PI, true], [-0.17, Math.PI, false], [0.3, 0, false]];
    for (let i = 0; i < legs.length; i++) {
      const lx = legs[i][0] * L, ph = legs[i][1];
      const s = Math.sin(pose.walk + ph) * mv;
      const lift = Math.max(0, Math.cos(pose.walk + ph)) * L * 0.06 * mv;
      ctx.strokeStyle = legs[i][2] ? P.dark : P.fur;
      ctx.lineWidth = legW;
      ctx.beginPath();
      ctx.moveTo(lx, by + L * 0.08);
      ctx.lineTo(lx + s * L * 0.13, -lift);
      ctx.stroke();
    }
    // cola
    ctx.strokeStyle = P.fur;
    ctx.lineWidth = L * (bear ? 0.08 : 0.06);
    ctx.beginPath();
    ctx.moveTo(-L * 0.38, by - L * 0.04);
    ctx.quadraticCurveTo(-L * 0.55, by - L * 0.08, -L * (bear ? 0.47 : 0.66), by - L * (bear ? 0.06 : 0.2) + Math.sin(pose.time * 7 + pose.seed) * 2);
    ctx.stroke();
    // cuerpo
    ctx.fillStyle = P.fur;
    ctx.beginPath();
    ctx.ellipse(0, by, L * (bear ? 0.42 : 0.4), L * (bear ? 0.25 : 0.16), 0, 0, Math.PI * 2);
    ctx.fill();
    if (P.rim) { ctx.strokeStyle = U.rgba('#8f6bff', 0.6); ctx.lineWidth = 1; ctx.stroke(); }
    if (a.mane) {
      ctx.fillStyle = P.dark;
      for (let i = 0; i < 6; i++) {
        const x = -L * 0.25 + i * L * 0.1;
        ctx.beginPath();
        ctx.moveTo(x - L * 0.05, by - L * (bear ? 0.2 : 0.12));
        ctx.lineTo(x, by - L * (bear ? 0.36 : 0.26));
        ctx.lineTo(x + L * 0.05, by - L * (bear ? 0.2 : 0.12));
        ctx.closePath();
        ctx.fill();
      }
    }
    const tiger = a.kind === 'tiger';
    if (a.stripes) {
      // Rayas del tigre blanco
      ctx.strokeStyle = P.rim ? U.rgba('#8f6bff', 0.5) : a.stripes;
      ctx.lineWidth = L * 0.035;
      for (let i = 0; i < 5; i++) {
        const x = -L * 0.26 + i * L * 0.12;
        ctx.beginPath();
        ctx.moveTo(x - L * 0.03, by - L * 0.15);
        ctx.quadraticCurveTo(x + L * 0.03, by - L * 0.04, x - L * 0.01, by + L * 0.06);
        ctx.stroke();
      }
    }
    // cabeza (Cerbero tiene tres: dos detrás, más pequeñas y un poco desfasadas)
    const hx = L * (bear ? 0.42 : 0.42), hy = by - L * (bear ? 0.08 : 0.12) + (pose.atk > 0 ? L * 0.05 : 0);
    const hr = L * (bear ? 0.17 : tiger ? 0.15 : 0.13);
    if (a.heads === 3) {
      head(hx - L * 0.12, hy - L * 0.2 + Math.sin(pose.time * 5 + 1) * 1.2, 0.85, P.dark);
      head(hx - L * 0.02, hy + L * 0.13 + Math.sin(pose.time * 5 + 2) * 1.2, 0.9, P.fur);
    }
    head(hx, hy, 1, P.fur);
    ctx.restore();

    function head(hx, hy, k, fill) {
      const r = hr * k;
      ctx.fillStyle = fill;
      if (bear) {
        ctx.beginPath(); ctx.arc(hx - r * 0.4, hy - r * 0.85, r * 0.32, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(hx + r * 0.85, hy + r * 0.25, r * 0.6, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
      } else if (tiger) {
        ctx.beginPath(); ctx.arc(hx - r * 0.35, hy - r * 0.85, r * 0.35, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(hx + r * 0.85, hy + r * 0.25, r * 0.7, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(hx - r * 0.5, hy - r * 0.7);
        ctx.lineTo(hx - r * 0.1, hy - r * 2.0);
        ctx.lineTo(hx + r * 0.4, hy - r * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(hx + r * 0.4, hy - r * 0.45);
        ctx.lineTo(hx + r * 2.1, hy + r * 0.15);
        ctx.lineTo(hx + r * 0.4, hy + r * 0.7);
        ctx.closePath();
        ctx.fill();
      }
      ctx.beginPath(); ctx.arc(hx, hy, r, 0, Math.PI * 2); ctx.fill();
      if (P.rim) { ctx.strokeStyle = U.rgba('#8f6bff', 0.6); ctx.lineWidth = 1; ctx.stroke(); }
      if (pose.atk > 0) {
        ctx.fillStyle = P.rim ? '#9fe7ff' : '#f5f5f5';
        ctx.beginPath();
        ctx.moveTo(hx + r * (bear ? 0.9 : 1.2), hy + r * 0.25);
        ctx.lineTo(hx + r * (bear ? 1.05 : 1.4), hy + r * 0.6);
        ctx.lineTo(hx + r * (bear ? 1.2 : 1.6), hy + r * 0.25);
        ctx.fill();
      }
      const ex = hx + r * 0.45, ey = hy - r * 0.25;
      ctx.fillStyle = P.eye;
      ctx.beginPath(); ctx.arc(ex, ey, Math.max(0.9, r * 0.16), 0, Math.PI * 2); ctx.fill();
      glow(ctx, ex, ey, r * 1.2, P.eye, P.rim ? 0.9 : 0.6);
    }
  }

  /* ---------- Serpiente (crías y Kasaka) ----------
     Cuerpo pegado al suelo que ondula y cuello alzado como una cobra;
     al morder, la cabeza se lanza hacia delante y abre la boca. */
  function drawSerpent(ctx, a, P, pose) {
    const L = 40, big = a.kind === 'kasaka';
    const ph = pose.walk * 2.2 + pose.time * (pose.moving ? 0 : 1.5);
    const strike = pose.atk > 0 ? Math.sin((1 - pose.atk) * Math.PI) : 0;
    const pts = [];
    // cola → cuerpo (en el suelo)
    for (let i = 0; i <= 20; i++) {
      const k = i / 20;
      const x = -L * 0.85 + k * L * 0.95;
      const y = -L * 0.07 - Math.abs(Math.sin(ph - k * 6)) * L * 0.05 * (1 - k * 0.5);
      pts.push({ x: x, y: y, r: L * (0.025 + 0.085 * Math.min(1, k * 1.6)) });
    }
    // cuello que se alza hasta la cabeza
    const hx = L * (0.4 + strike * 0.28), hy = -L * (0.55 - strike * 0.22) + Math.sin(pose.time * 2.5 + pose.seed) * L * 0.015;
    const n0 = pts[pts.length - 1];
    const cx = L * 0.32, cy = -L * 0.1;
    for (let i = 1; i <= 12; i++) {
      const t = i / 12;
      const p = bezPt([n0.x, n0.y], [cx, cy], [hx - L * 0.06, hy + L * 0.04], t);
      pts.push({ x: p[0], y: p[1], r: L * (0.095 - 0.03 * t) });
    }
    ctx.fillStyle = P.skin;
    for (let i = 0; i < pts.length; i++) { ctx.beginPath(); ctx.arc(pts[i].x, pts[i].y, pts[i].r, 0, Math.PI * 2); ctx.fill(); }
    // vientre claro y manchas del lomo
    ctx.fillStyle = P.belly;
    for (let i = 4; i < pts.length; i += 2) {
      const q = pts[i];
      ctx.beginPath(); ctx.arc(q.x + (i > 20 ? q.r * 0.35 : 0), q.y + q.r * 0.45, q.r * 0.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = P.dark;
    for (let i = 3; i < 21; i += 3) {
      const q = pts[i];
      ctx.beginPath(); ctx.ellipse(q.x, q.y - q.r * 0.45, q.r * 0.5, q.r * 0.25, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (P.rim) {
      ctx.strokeStyle = U.rgba('#8f6bff', 0.5); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y - pts[0].r);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y - pts[i].r);
      ctx.stroke();
    }
    // Kasaka: aletas a los lados de la cabeza
    if (big) {
      ctx.fillStyle = P.accent ? U.rgba(P.accent, 0.55) : P.cloth;
      ctx.beginPath();
      ctx.moveTo(hx - L * 0.06, hy - L * 0.02);
      ctx.lineTo(hx - L * 0.24, hy - L * 0.16);
      ctx.lineTo(hx - L * 0.18, hy + L * 0.02);
      ctx.lineTo(hx - L * 0.26, hy + L * 0.12);
      ctx.lineTo(hx - L * 0.04, hy + L * 0.06);
      ctx.closePath();
      ctx.fill();
    }
    // cabeza con mandíbulas
    const open = 0.15 + strike * 0.6;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.fillStyle = P.skin;
    ctx.save(); ctx.rotate(-open * 0.5);
    ctx.beginPath(); ctx.ellipse(L * 0.06, -L * 0.01, L * 0.12, L * 0.055, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.rotate(open * 0.5);
    ctx.fillStyle = P.belly;
    ctx.beginPath(); ctx.ellipse(L * 0.05, L * 0.025, L * 0.1, L * 0.035, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (strike > 0.2) {
      ctx.fillStyle = P.rim ? '#9fe7ff' : big ? '#c9f0ff' : '#f5f5f5';
      const fx = L * 0.12;
      ctx.beginPath(); ctx.moveTo(fx - L * 0.02, -L * 0.01); ctx.lineTo(fx, L * (big ? 0.07 : 0.05)); ctx.lineTo(fx + L * 0.015, -L * 0.005); ctx.fill();
      if (big) glow(ctx, fx, L * 0.04, L * 0.08, P.accent || '#40c4ff', 0.6);
    } else if (Math.sin(pose.time * 3 + pose.seed) > 0.6) {
      ctx.strokeStyle = '#e53950'; ctx.lineWidth = 0.8;     // lengua bífida
      ctx.beginPath(); ctx.moveTo(L * 0.17, L * 0.01); ctx.lineTo(L * 0.25, L * 0.01);
      ctx.lineTo(L * 0.28, -L * 0.01); ctx.moveTo(L * 0.25, L * 0.01); ctx.lineTo(L * 0.28, L * 0.03); ctx.stroke();
    }
    const ex = L * 0.07, ey = -L * 0.035;
    ctx.fillStyle = P.eye;
    ctx.beginPath(); ctx.arc(ex, ey, L * 0.022, 0, Math.PI * 2); ctx.fill();
    glow(ctx, ex, ey, L * 0.07, P.eye, P.rim ? 0.9 : 0.7);
    ctx.restore();
  }

  /* ---------- Ciempiés (Zona de penalización) ----------
     Cadena de segmentos pegada al suelo con un par de patas por segmento que
     se mueven en ola; los primeros segmentos se alzan y, al morder, la cabeza
     se lanza hacia delante abriendo las pinzas. El gigante lleva púas en el lomo. */
  const CENT_SEG = 4.2;
  function centSegs(giant) { return giant ? 13 : 10; }
  function drawCentipede(ctx, a, P, pose) {
    const giant = a.kind === 'giant', N = centSegs(giant);
    const strike = pose.atk > 0 ? Math.sin((1 - pose.atk) * Math.PI) : 0;
    const ph = pose.walk * 3 + pose.time * (pose.moving ? 0 : 1.4);
    const pts = [];
    for (let i = 0; i < N; i++) {
      const k = i / (N - 1);
      const rear = Math.max(0, 1 - i / 3.5);              // la parte delantera se alza
      pts.push({
        x: 14 - i * CENT_SEG + rear * strike * 6,
        y: -6 - Math.sin(ph - i * 0.9) * 0.6 - rear * (4 + strike * 6 + Math.sin(pose.time * 2 + pose.seed) * 0.8),
        r: i === 0 ? 3.4 : 3.2 - k * 1.3
      });
    }
    // Patas: salen de debajo del cuerpo, con la rodilla hacia fuera, y se mueven en ola.
    // Se dibujan antes que el cuerpo para que este tape las raíces.
    const legs = function (near) {
      ctx.strokeStyle = near ? (P.rim ? P.skin : a.legs || P.belly) : P.dark;
      ctx.lineWidth = near ? 0.9 : 0.75;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 1; i < N; i++) {
        const p = pts[i];
        const sw = Math.sin(ph * 2.2 + i * 1.25 + (near ? 0 : Math.PI)) * 1.6;
        const ground = p.y > -8;
        const fx = p.x + sw + (near ? 1 : -1), fy = ground ? 0 : p.y + p.r + 3;
        ctx.moveTo(p.x, p.y + p.r * 0.2);
        ctx.quadraticCurveTo(p.x + sw * 0.6 + (near ? 2 : -2), p.y + p.r * 0.9, fx, fy);
      }
      ctx.stroke();
    };
    legs(false);
    legs(true);
    // cuerpo de la cola a la cabeza
    for (let i = N - 1; i >= 0; i--) {
      const p = pts[i];
      ctx.fillStyle = P.skin;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * 1.15, p.r, 0, 0, Math.PI * 2); ctx.fill();
      if (i > 0) {
        // placa oscura del lomo y vientre claro
        ctx.fillStyle = P.dark;
        ctx.beginPath(); ctx.ellipse(p.x - p.r * 0.15, p.y - p.r * 0.35, p.r * 0.95, p.r * 0.5, 0, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillStyle = P.belly;
        ctx.beginPath(); ctx.ellipse(p.x, p.y + p.r * 0.55, p.r * 0.7, p.r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
        if (giant) {
          ctx.fillStyle = P.accent || '#ff7043';
          ctx.beginPath(); ctx.moveTo(p.x - p.r * 0.5, p.y - p.r * 0.7); ctx.lineTo(p.x - p.r * 0.1, p.y - p.r * 1.75); ctx.lineTo(p.x + p.r * 0.3, p.y - p.r * 0.7); ctx.fill();
        }
      }
      if (P.rim) { ctx.strokeStyle = U.rgba('#8f6bff', 0.5); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    }
    // pinzas de la cola
    const t = pts[N - 1];
    ctx.strokeStyle = P.skin; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y); ctx.quadraticCurveTo(t.x - 4, t.y - 1, t.x - 6, t.y - 3.5);
    ctx.moveTo(t.x, t.y); ctx.quadraticCurveTo(t.x - 4, t.y + 0.5, t.x - 6.5, t.y - 0.5);
    ctx.stroke();
    // cabeza: antenas, pinzas venenosas y ojos
    const h = pts[0], open = 0.2 + strike * 0.8;
    ctx.strokeStyle = P.dark; ctx.lineWidth = 0.6;
    const wig = Math.sin(pose.time * 6 + pose.seed) * 1.2;
    ctx.beginPath();
    ctx.moveTo(h.x + 1, h.y - h.r * 0.6); ctx.quadraticCurveTo(h.x + 5, h.y - 8, h.x + 9, h.y - 6 + wig);
    ctx.moveTo(h.x + 0.5, h.y - h.r * 0.5); ctx.quadraticCurveTo(h.x + 3, h.y - 9, h.x + 6, h.y - 9.5 - wig);
    ctx.stroke();
    // pinzas: dos garfios finos que se abren al morder
    ctx.strokeStyle = strike > 0.3 ? (P.rim ? '#9fe7ff' : '#ffe0b2') : P.dark;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    const mx = h.x + h.r * 0.8, my = h.y + h.r * 0.45;
    ctx.moveTo(mx, my - 0.3); ctx.quadraticCurveTo(mx + 2.4, my - 1 - open * 1.6, mx + 2.6, my + 0.4 - open * 0.6);
    ctx.moveTo(mx, my + 0.3); ctx.quadraticCurveTo(mx + 2.2, my + 1.2 + open * 1.6, mx + 2.3, my + 0.6 + open * 0.6);
    ctx.stroke();
    const ex = h.x + h.r * 0.45, ey = h.y - h.r * 0.25;
    ctx.fillStyle = P.eye;
    ctx.beginPath(); ctx.arc(ex, ey, giant ? 0.85 : 0.65, 0, Math.PI * 2); ctx.fill();
    glow(ctx, ex, ey, giant ? 3.6 : 2.4, P.eye, P.rim ? 0.9 : 0.65);
  }

  /* ---------- La Estatua del Dios ----------
     Figura de piedra sentada en un trono: no camina; al atacar levanta el brazo. */
  function drawStatue(ctx, a, P, pose) {
    const H = 44;
    const atk = pose.atk > 0 ? Math.sin((1 - pose.atk) * Math.PI) : 0;
    const stone = P.skin, dark = P.cloth, edge = 'rgba(0,0,0,0.35)';
    ctx.lineJoin = 'round';
    // trono
    ctx.fillStyle = dark;
    ctx.fillRect(-H * 0.36, -H * 0.85, H * 0.16, H * 0.85);
    ctx.fillRect(-H * 0.38, -H * 0.1, H * 0.72, H * 0.1);
    // piernas sentadas
    ctx.fillStyle = stone;
    ctx.fillRect(-H * 0.12, -H * 0.36, H * 0.36, H * 0.12);          // muslo
    ctx.fillRect(H * 0.13, -H * 0.36, H * 0.11, H * 0.27);           // espinilla
    ctx.fillRect(H * 0.1, -H * 0.12, H * 0.2, H * 0.05);             // pie
    // torso
    ctx.beginPath();
    ctx.moveTo(-H * 0.16, -H * 0.32);
    ctx.lineTo(H * 0.12, -H * 0.32);
    ctx.lineTo(H * 0.17, -H * 0.72);
    ctx.lineTo(-H * 0.21, -H * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = edge; ctx.lineWidth = 0.8; ctx.stroke();
    // collar de piedra
    ctx.fillStyle = dark;
    ctx.fillRect(-H * 0.2, -H * 0.74, H * 0.36, H * 0.05);
    // brazo trasero apoyado
    ctx.strokeStyle = U.mix(stone, '#000000', 0.25);
    ctx.lineWidth = H * 0.09;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-H * 0.12, -H * 0.66); ctx.lineTo(-H * 0.1, -H * 0.45); ctx.lineTo(H * 0.12, -H * 0.4); ctx.stroke();
    // cabeza con tocado alto
    const hx = H * 0.0, hy = -H * 0.86;
    ctx.fillStyle = stone;
    ctx.fillRect(hx - H * 0.1, hy - H * 0.1, H * 0.2, H * 0.21);
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(hx - H * 0.12, hy - H * 0.09);
    ctx.lineTo(hx - H * 0.08, hy - H * 0.32);
    ctx.lineTo(hx + H * 0.08, hy - H * 0.32);
    ctx.lineTo(hx + H * 0.12, hy - H * 0.09);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = edge; ctx.stroke();
    // grietas
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-H * 0.05, -H * 0.62); ctx.lineTo(H * 0.01, -H * 0.55); ctx.lineTo(-H * 0.02, -H * 0.47);
    ctx.moveTo(hx + H * 0.06, hy - H * 0.1); ctx.lineTo(hx + H * 0.03, hy - H * 0.03);
    ctx.stroke();
    // sonrisa y ojos que brillan
    ctx.strokeStyle = 'rgba(20,10,10,0.8)'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.arc(hx + H * 0.03, hy + H * 0.02, H * 0.055, 0.25, Math.PI - 0.25); ctx.stroke();
    ctx.fillStyle = P.eye;
    const e1 = hx + H * 0.06, e2 = hx - H * 0.02, ey = hy - H * 0.025;
    ctx.fillRect(e1 - H * 0.02, ey - H * 0.008, H * 0.035, H * 0.016);
    ctx.fillRect(e2 - H * 0.02, ey - H * 0.008, H * 0.035, H * 0.016);
    glow(ctx, e1, ey, H * 0.09, P.eye, 0.8);
    glow(ctx, e2, ey, H * 0.09, P.eye, 0.8);
    // brazo delantero: descansa en la rodilla; al atacar se levanta y golpea
    const sh = { x: H * 0.1, y: -H * 0.66 };
    const ang = U.lerp(0.9, -1.6, atk);
    const el = { x: sh.x + Math.sin(ang) * H * 0.22, y: sh.y + Math.cos(ang) * H * 0.22 };
    const hd = { x: el.x + Math.sin(ang + 0.9) * H * 0.2, y: el.y + Math.cos(ang + 0.9) * H * 0.2 };
    ctx.strokeStyle = stone;
    ctx.lineWidth = H * 0.1;
    ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(el.x, el.y); ctx.lineTo(hd.x, hd.y); ctx.stroke();
    ctx.fillStyle = stone;
    ctx.beginPath(); ctx.arc(hd.x, hd.y, H * 0.07, 0, Math.PI * 2); ctx.fill();
  }

  function drawAnt(ctx, a, P, pose) {
    if (a.kind === 'king') {
      // El rey hormiga se dibuja erguido, como un guerrero insecto con alas
      drawHuman(ctx, { skin: a.shell || '#3a2a20', cloth: a.shell || '#2b1d14', weapon: 'claws', helm: 'antennae',
        accent: a.accent, eye: a.eye, bulk: 1.1, height: 1.15 }, P, pose);
      return;
    }
    const L = a.queen ? 52 : 40;
    const mv = pose.moving ? 1 : 0.1;
    const bob = pose.moving ? Math.sin(pose.walk * 3) * 1 : 0;
    const lunge = pose.atk > 0 ? Math.sin((1 - pose.atk) * Math.PI) * L * 0.1 : 0;
    ctx.save();
    ctx.translate(lunge, bob);
    ctx.lineCap = 'round';
    ctx.strokeStyle = P.dark;
    ctx.lineWidth = L * 0.035;
    for (let i = 0; i < 3; i++) {
      const lx = (-0.07 + i * 0.07) * L;
      for (let sd = 0; sd < 2; sd++) {
        const ph = (i % 2 === sd ? 0 : Math.PI);
        const s = Math.sin(pose.walk * 1.4 + ph) * mv;
        ctx.beginPath();
        ctx.moveTo(lx, -L * 0.3);
        ctx.lineTo(lx + (sd ? 0.08 : -0.02) * L + s * L * 0.05, -L * 0.42);
        ctx.lineTo(lx + (sd ? 0.14 : -0.08) * L + s * L * 0.1, 0);
        ctx.stroke();
      }
    }
    ctx.fillStyle = P.shell;
    ctx.beginPath(); ctx.ellipse(-L * 0.3, -L * 0.3, L * (a.queen ? 0.36 : 0.22), L * (a.queen ? 0.2 : 0.15), -0.15, 0, Math.PI * 2); ctx.fill();
    if (P.rim) { ctx.strokeStyle = U.rgba('#8f6bff', 0.6); ctx.lineWidth = 1; ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(0, -L * 0.33, L * 0.13, L * 0.09, 0, 0, Math.PI * 2); ctx.fill();
    const hx = L * 0.21, hy = -L * 0.38;
    ctx.beginPath(); ctx.arc(hx, hy, L * 0.1, 0, Math.PI * 2); ctx.fill();
    if (P.rim) { ctx.strokeStyle = U.rgba('#8f6bff', 0.6); ctx.lineWidth = 1; ctx.stroke(); }
    // mandíbulas
    const open = pose.atk > 0 ? Math.sin((1 - pose.atk) * Math.PI) * 0.5 : 0.1;
    ctx.strokeStyle = P.rim ? '#9fe7ff' : '#d7ccc8';
    ctx.lineWidth = L * 0.03;
    ctx.beginPath();
    ctx.moveTo(hx + L * 0.07, hy + L * 0.02);
    ctx.lineTo(hx + L * 0.2, hy - L * 0.03 - open * L * 0.08);
    ctx.moveTo(hx + L * 0.07, hy + L * 0.05);
    ctx.lineTo(hx + L * 0.2, hy + L * 0.08 + open * L * 0.08);
    ctx.stroke();
    // antenas
    ctx.strokeStyle = P.dark;
    ctx.lineWidth = L * 0.02;
    ctx.beginPath();
    ctx.moveTo(hx, hy - L * 0.08);
    ctx.quadraticCurveTo(hx + L * 0.05, hy - L * 0.3, hx + L * 0.22, hy - L * 0.28 + Math.sin(pose.time * 5) * 2);
    ctx.stroke();
    if (a.queen) {
      ctx.fillStyle = '#ffb300';
      ctx.beginPath(); ctx.arc(hx - L * 0.02, hy - L * 0.12, L * 0.035, 0, Math.PI * 2); ctx.fill();
    }
    const ex = hx + L * 0.04, ey = hy - L * 0.02;
    ctx.fillStyle = P.eye;
    ctx.beginPath(); ctx.arc(ex, ey, L * 0.025, 0, Math.PI * 2); ctx.fill();
    glow(ctx, ex, ey, L * 0.12, P.eye, P.rim ? 0.9 : 0.6);
    ctx.restore();
  }

  /* ============================================================
     Jinwoo: dibujo propio, más detallado que el muñeco genérico.
     Pelo negro en punta con flequillo, abrigo largo de cuello alto,
     dos dagas con filo azul, ojo que deja estela y aura de sombra.
     `mono` = dibuja solo la silueta de un color (luz de contorno y
     estelas de la Embestida).
     ============================================================ */
  const JW = { hair: '#0b0c14', shirt: '#2a3048', blade: '#1c2436', edge: '#62d3ff', aura: '#5b3fd9' };

  function drawJinwoo(ctx, a, P, pose, mono) {
    const H = 44 * (a.height || 1);
    const st = pose.moving ? 1 : 0.12;
    const sw = Math.sin(pose.walk);
    const bob = pose.moving ? Math.abs(Math.sin(pose.walk)) * H * 0.025 : Math.sin(pose.time * 2 + 1) * H * 0.01;
    const hipY = -H * 0.47 - bob, waistY = -H * 0.57 - bob, shY = -H * 0.79 - bob;
    const hr = H * 0.095, hx = H * 0.025, headY = -H * 0.88 - bob;
    const attacking = pose.atk > 0, p = 1 - pose.atk;
    const hurt = pose.hurt;
    // Aspecto según la clase: rango E (chaqueta), Nigromante (abrigo) o Monarca (abrigo con armadura)
    const look = a.look || 'nigro', E = look === 'e', MON = look === 'monarca';
    const edge = E && a.blade === 'daga' ? '#b8c4d6' : a.edge || JW.edge;
    const C = mono
      ? { skin: mono, coat: mono, coat2: mono, dark: mono, shirt: mono, hair: mono, blade: mono, legF: mono, legB: mono, edge: mono, arm: mono }
      : {
        skin: P.skin, coat: P.cloth, coat2: P.cloth2, dark: P.dark, blade: JW.blade, edge: edge,
        shirt: hurt ? '#d6d9e6' : E ? '#d5d9e2' : JW.shirt, hair: hurt ? '#c9cbe0' : JW.hair,
        legF: hurt ? P.cloth2 : E ? '#33435f' : '#262b3d', legB: hurt ? P.dark : E ? '#222d44' : '#161a28',
        arm: MON && !hurt ? '#1d1830' : P.cloth2
      };
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Aura de sombra a los pies (humo morado que sube). En rango E todavía no tiene.
    if (!mono && !E) {
      const n = MON ? 5 : 3;
      glow(ctx, 0, -H * (MON ? 0.42 : 0.3), H * (MON ? 1.0 : 0.6), MON ? '#7a2cff' : JW.aura, (MON ? 0.3 : 0.2) + Math.sin(pose.time * 3) * 0.04);
      ctx.fillStyle = MON ? 'rgba(84, 24, 170, 0.42)' : 'rgba(52, 24, 128, 0.38)';
      for (let i = 0; i < n; i++) {
        const ph = pose.time * (MON ? 2.1 : 1.6) + i * 2.1 + pose.seed;
        const x = (i - (n - 1) / 2) * H * (MON ? 0.11 : 0.13) + Math.sin(ph) * H * 0.03;
        const top = -H * (MON ? 0.42 + 0.18 * Math.sin(ph * 0.7) : 0.22 + 0.1 * Math.sin(ph * 0.7));
        ctx.beginPath();
        ctx.moveTo(x - H * 0.05, 0);
        ctx.quadraticCurveTo(x - H * 0.06, top * 0.5, x + Math.sin(ph * 1.3) * H * 0.06, top);
        ctx.quadraticCurveTo(x + H * 0.05, top * 0.5, x + H * 0.05, 0);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Brazos según el arma: puños (guardia y directos), una daga (tajo con la derecha y
    // directo con la izquierda) o dos dagas (tajos alternos). En reposo, listos.
    // Los brazos sin daga van doblados en guardia (puños a la altura de la cara)
    // y se estiran al soltar el directo: bentF / bentB = [brazo, antebrazo].
    const blades = a.blades == null ? 2 : a.blades;
    let back = -sw * 0.5 * st + 0.1;
    let front = sw * 0.5 * st + 0.25;
    let bentF = null, bentB = null;
    const g = Math.sin(pose.time * 2.4) * 0.05 + (pose.moving ? sw * 0.08 : 0);
    const guard = function (u, f, k) { return [U.lerp(u, 1.52, k), U.lerp(f, 1.58, k)]; };
    if (blades < 2) bentB = guard(0.25 - g, 2.45, attacking && pose.alt ? punchK(p) : 0);
    if (!blades) bentF = guard(0.42 + g, 2.7, attacking && !pose.alt ? punchK(p) : 0);
    if (attacking) {
      if (pose.alt && blades === 2) back = swingAngle(p);
      else if (!pose.alt && blades) front = swingAngle(p);
    } else if (!pose.moving) { front = 0.4 + Math.sin(pose.time * 2) * 0.03; back = 0.05; }
    const armW = H * 0.068, L = H * 0.33;
    const shB = { x: -H * 0.04, y: shY + H * 0.04 }, shF = { x: H * 0.04, y: shY + H * 0.04 };

    // Faldón trasero del abrigo: ondea más al correr (la chaqueta de rango E no tiene)
    const f = st * (0.65 + 0.35 * Math.sin(pose.walk * 2)) + Math.sin(pose.time * 3 + 1) * 0.08;
    const tail = H * (MON ? 0.07 + 0.18 * f : 0.04 + 0.14 * f);
    if (!E) {
      const low = MON ? -H * 0.09 : -H * 0.15;
      ctx.fillStyle = C.coat2;
      ctx.beginPath();
      ctx.moveTo(-H * 0.09, shY + H * 0.06);
      ctx.lineTo(-H * 0.12, waistY);
      ctx.lineTo(-H * 0.15 - tail, low - f * H * 0.05);
      ctx.lineTo(-H * 0.06 - tail * 0.5, low - H * 0.04);
      ctx.lineTo(H * 0.02, low - H * 0.02);
      ctx.lineTo(H * 0.06, waistY);
      ctx.closePath();
      ctx.fill();
    }

    // Brazo trasero: daga del revés si lleva dos; si no, el puño
    const hB = bentB ? jArm2(ctx, shB, bentB[0], bentB[1], L, C.dark, armW) : jArm(ctx, shB, back, L, C.dark, armW);
    if (blades === 2) jDagger(ctx, hB, back, H, C, true, mono, attacking && pose.alt, p);
    jHand(ctx, hB, armW * (blades === 2 ? 1 : 1.25), C.skin);

    // Pierna trasera
    leg(ctx, -1, pose, H, 0.82, st, hipY, C.legB);

    // Cuello
    ctx.fillStyle = C.skin;
    ctx.fillRect(hx - H * 0.02, headY + hr * 0.5, H * 0.04, shY - headY - hr * 0.2);

    // Torso del abrigo (hombros anchos, cintura estrecha)
    ctx.fillStyle = C.coat;
    ctx.beginPath();
    ctx.moveTo(-H * 0.09, hipY + H * 0.02);
    ctx.lineTo(-H * 0.125, shY + H * 0.01);
    ctx.lineTo(-H * 0.03, shY - H * 0.025);
    ctx.lineTo(H * 0.06, shY - H * 0.015);
    ctx.lineTo(H * 0.125, shY + H * 0.02);
    ctx.lineTo(H * 0.1, waistY);
    ctx.lineTo(H * 0.09, hipY + H * 0.02);
    ctx.closePath();
    ctx.fill();
    // Camiseta oscura que asoma por el abrigo abierto
    ctx.fillStyle = C.shirt;
    ctx.beginPath();
    ctx.moveTo(H * 0.035, shY - H * 0.005);
    ctx.lineTo(H * 0.08, shY + H * 0.01);
    ctx.lineTo(H * 0.085, waistY + H * 0.03);
    ctx.lineTo(H * 0.055, waistY + H * 0.03);
    ctx.closePath();
    ctx.fill();
    if (E) {
      // Capucha de la chaqueta caída sobre la espalda
      ctx.fillStyle = C.coat2;
      ctx.beginPath();
      ctx.ellipse(-H * 0.07, shY - H * 0.01, H * 0.06, H * 0.035, -0.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Cuello alto del abrigo
      ctx.fillStyle = C.coat2;
      ctx.beginPath();
      ctx.moveTo(-H * 0.07, shY + H * 0.01);
      ctx.lineTo(-H * 0.05, shY - H * 0.085);
      ctx.lineTo(H * 0.005, shY - H * 0.035);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = C.coat;
      ctx.beginPath();
      ctx.moveTo(H * 0.04, shY - H * 0.01);
      ctx.lineTo(H * 0.075, shY - H * 0.07);
      ctx.lineTo(H * 0.1, shY + H * 0.06);
      ctx.closePath();
      ctx.fill();
    }
    if (MON && !mono) {
      // Peto de armadura negra con filos morados
      ctx.fillStyle = '#1a1528';
      ctx.beginPath();
      ctx.moveTo(-H * 0.07, shY + H * 0.03);
      ctx.lineTo(H * 0.06, shY + H * 0.02);
      ctx.lineTo(H * 0.075, waistY);
      ctx.lineTo(-H * 0.075, waistY + H * 0.01);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(176, 100, 255, 0.75)';
      ctx.lineWidth = H * 0.01;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-H * 0.06, shY + H * 0.1); ctx.lineTo(H * 0.06, shY + H * 0.09);
      ctx.moveTo(-H * 0.065, shY + H * 0.16); ctx.lineTo(H * 0.068, shY + H * 0.15);
      ctx.stroke();
    }

    // Pierna delantera
    leg(ctx, 1, pose, H, 0.82, st, hipY, C.legF);

    // Faldón delantero (tapa el muslo, como un abrigo largo)
    const flap = Math.sin(pose.walk * 2 + 1) * H * 0.03 * st;
    if (!E) {
      ctx.fillStyle = C.coat;
      ctx.beginPath();
      ctx.moveTo(H * 0.1, waistY);
      ctx.lineTo(H * 0.12 + flap, MON ? -H * 0.15 : -H * 0.21);
      ctx.lineTo(H * 0.01 + flap * 0.5, MON ? -H * 0.12 : -H * 0.18);
      ctx.lineTo(-H * 0.05, hipY);
      ctx.closePath();
      ctx.fill();
    }
    if (E && !mono) {
      // Cremallera de la chaqueta y bajo recto a la cintura
      ctx.strokeStyle = 'rgba(200, 210, 230, 0.55)';
      ctx.lineWidth = H * 0.01;
      ctx.beginPath();
      ctx.moveTo(H * 0.06, shY + H * 0.01);
      ctx.lineTo(H * 0.075, hipY + H * 0.01);
      ctx.stroke();
      ctx.fillStyle = C.coat2;
      ctx.fillRect(-H * 0.1, hipY - H * 0.005, H * 0.2, H * 0.03);
    } else if (!mono) {
      // Cinturón y borde de la solapa (dan forma al abrigo negro)
      ctx.fillStyle = '#0a0b12';
      ctx.fillRect(-H * 0.1, waistY + H * 0.035, H * 0.2, H * 0.03);
      ctx.fillStyle = '#8f9bc4';
      ctx.fillRect(H * 0.055, waistY + H * 0.037, H * 0.025, H * 0.026);
      ctx.strokeStyle = 'rgba(96, 110, 170, 0.7)';
      ctx.lineWidth = H * 0.012;
      ctx.beginPath();
      ctx.moveTo(H * 0.075, shY - H * 0.07);
      ctx.lineTo(H * 0.1, shY + H * 0.06);
      ctx.lineTo(H * 0.095, waistY + H * 0.03);
      ctx.lineTo(H * 0.12 + flap, -H * 0.21);
      ctx.stroke();
    }

    // Cabeza: cráneo y mandíbula afilada hacia delante
    ctx.fillStyle = C.skin;
    ctx.beginPath();
    ctx.arc(hx, headY, hr, Math.PI * 0.55, Math.PI * 2.05);
    ctx.lineTo(hx + hr * 0.95, headY + hr * 0.35);
    ctx.lineTo(hx + hr * 0.62, headY + hr * 1.08);
    ctx.lineTo(hx + hr * 0.1, headY + hr * 1.0);
    ctx.closePath();
    ctx.fill();

    // Pelo negro en punta con flequillo
    ctx.fillStyle = C.hair;
    ctx.beginPath();
    // Flequillo que cae sobre la frente, mechones hacia la nuca y volumen arriba (sin «corona» de pinchos)
    const HP = [[1.14, 0.06], [0.92, -0.34], [0.8, 0.2], [0.58, -0.3], [0.38, 0.24], [0.16, -0.14], [-0.08, 0.58],
      [-0.3, 0.06], [-0.62, 0.9], [-0.8, 0.32], [-1.24, 0.66], [-1.08, 0.02], [-1.38, -0.24], [-1.06, -0.6],
      [-1.06, -1.0], [-0.58, -1.14], [-0.34, -1.36], [0.06, -1.2], [0.46, -1.32], [0.72, -1.04], [1.18, -0.98],
      [1.02, -0.64], [1.34, -0.44]];
    for (let i = 0; i < HP.length; i++) {
      const x = hx + HP[i][0] * hr, y = headY + HP[i][1] * hr;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    if (mono) {
      jArmFront();
      return;
    }
    // Brillo azulado del pelo
    ctx.strokeStyle = 'rgba(120, 150, 255, 0.35)';
    ctx.lineWidth = hr * 0.16;
    ctx.beginPath();
    ctx.moveTo(hx - hr * 0.7, headY - hr * 0.75);
    ctx.quadraticCurveTo(hx - hr * 0.1, headY - hr * 1.15, hx + hr * 0.5, headY - hr * 0.85);
    ctx.stroke();

    // Ojo azul brillante con estela (la marca del Monarca)
    const ex = hx + hr * 0.62, ey = headY + hr * 0.22;
    ctx.strokeStyle = C.hair;                       // ceja afilada
    ctx.lineWidth = hr * 0.13;
    ctx.beginPath();
    ctx.moveTo(ex - hr * 0.28, ey - hr * 0.2);
    ctx.lineTo(ex + hr * 0.26, ey - hr * 0.3);
    ctx.stroke();
    // En rango E el ojo todavía no brilla ni deja estela
    const trail = E ? 0 : attacking ? 1 : pose.moving ? 0.75 : 0.3;
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i < 7 && trail > 0; i++) {
      const k = 1 - i / 7;
      ctx.strokeStyle = U.rgba(P.eye, 0.65 * k * trail);
      ctx.lineWidth = hr * 0.24 * k;
      ctx.beginPath();
      ctx.moveTo(ex - (i - 1) * hr * 0.42, ey + Math.sin(pose.time * 10 - (i - 1) * 0.9) * hr * 0.06 * (i - 1));
      ctx.lineTo(ex - i * hr * 0.42, ey + Math.sin(pose.time * 10 - i * 0.9) * hr * 0.06 * i);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = op;
    ctx.fillStyle = E ? '#2a2f3d' : MON ? '#f4e6ff' : '#eafcff';
    ctx.beginPath();
    ctx.moveTo(ex - hr * 0.22, ey);
    ctx.lineTo(ex + hr * 0.2, ey - hr * 0.09);
    ctx.lineTo(ex + hr * 0.12, ey + hr * 0.07);
    ctx.closePath();
    ctx.fill();
    glow(ctx, ex, ey, hr * (MON ? 1.1 : 0.85), P.eye, E ? 0.15 : MON ? 0.8 : 0.6);

    jArmFront();

    // Brazo delantero con daga (se dibuja el último: queda por delante de todo)
    function jArmFront() {
      const hF = bentF ? jArm2(ctx, shF, bentF[0], bentF[1], L, C.arm, armW) : jArm(ctx, shF, front, L, C.arm, armW);
      if (MON && !mono) {
        // Hombrera y guantelete de la armadura del Monarca
        ctx.fillStyle = '#1a1528';
        ctx.beginPath();
        ctx.ellipse(shF.x + H * 0.01, shF.y - H * 0.005, H * 0.075, H * 0.05, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(176, 100, 255, 0.8)';
        ctx.lineWidth = H * 0.01;
        ctx.stroke();
        ctx.fillStyle = '#2a2240';
        ctx.beginPath(); ctx.arc(hF.x, hF.y, armW * 0.6, 0, Math.PI * 2); ctx.fill();
      }
      if (blades) jDagger(ctx, hF, front, H, C, false, mono, attacking && !pose.alt, p, shF, L);
      else if (!mono && attacking && !pose.alt && p > 0.16 && p < 0.42) {
        // estela corta del directo
        ctx.strokeStyle = 'rgba(220, 235, 255, 0.45)';
        ctx.lineWidth = armW * 0.9;
        ctx.beginPath();
        ctx.moveTo(hF.x - H * 0.14, hF.y + H * 0.01);
        ctx.lineTo(hF.x - H * 0.02, hF.y);
        ctx.stroke();
      }
      jHand(ctx, hF, armW * (blades ? 1 : 1.25), MON && !mono ? '#2a2240' : C.skin);
    }
  }

  function jArm(ctx, sh, ang, len, color, w) {
    const ex = sh.x + Math.sin(ang) * len * 0.5 - Math.cos(ang) * w * 0.35;
    const ey = sh.y + Math.cos(ang) * len * 0.5 + Math.sin(ang) * w * 0.35;
    const hx = sh.x + Math.sin(ang) * len, hy = sh.y + Math.cos(ang) * len;
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(sh.x, sh.y);
    ctx.lineTo(ex, ey);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    return { x: hx, y: hy };
  }

  /** Brazo con el codo doblado: a1 = ángulo del brazo, a2 = del antebrazo (0 = hacia abajo, π/2 = hacia delante). */
  function jArm2(ctx, sh, a1, a2, len, color, w) {
    const ex = sh.x + Math.sin(a1) * len * 0.5, ey = sh.y + Math.cos(a1) * len * 0.5;
    const hx = ex + Math.sin(a2) * len * 0.5, hy = ey + Math.cos(a2) * len * 0.5;
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(sh.x, sh.y);
    ctx.lineTo(ex, ey);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    return { x: hx, y: hy };
  }

  function jHand(ctx, h, w, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(h.x, h.y, w * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Daga de filo azul. `reverse` = agarrada del revés (hoja hacia abajo). */
  function jDagger(ctx, h, ang, H, C, reverse, mono, swinging, p, sh, armLen) {
    const len = H * 0.22, w = H * 0.04;
    // Estela del tajo (solo el brazo que golpea, en mitad del giro)
    if (!mono && swinging && sh && p > 0.25 && p < 0.8) {
      const a0 = swingAngle(Math.max(0, p - 0.18)), a1 = swingAngle(p);
      const R = armLen + len * 0.8;
      const op = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = U.rgba(C.edge, 0.55);
      ctx.lineWidth = H * 0.06;
      ctx.beginPath();
      ctx.arc(sh.x, sh.y, R, Math.PI / 2 - a1, Math.PI / 2 - a0);
      ctx.stroke();
      ctx.globalCompositeOperation = op;
    }
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(-(ang + 1.1) + (reverse ? Math.PI : 0));
    ctx.fillStyle = C.blade;
    ctx.beginPath();
    ctx.moveTo(-w / 2, 0);
    ctx.lineTo(w / 2, 0);
    ctx.lineTo(w * 0.35, len * 0.85);
    ctx.lineTo(0, len);
    ctx.lineTo(-w * 0.6, len * 0.7);
    ctx.closePath();
    ctx.fill();
    if (!mono) {
      ctx.strokeStyle = U.rgba(C.edge, 0.9);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w * 0.35, len * 0.85);
      ctx.lineTo(0, len);
      ctx.stroke();
      if (swinging) glow(ctx, 0, len * 0.8, H * 0.12, C.edge, 0.7);
    }
    ctx.strokeStyle = mono || '#3a3f55';          // guarda
    ctx.lineWidth = H * 0.03;
    ctx.beginPath();
    ctx.moveTo(-w * 1.3, 0);
    ctx.lineTo(w * 1.3, 0);
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- Guiverno (Kaisel y el jefe del castillo) ----------
     Volador: (0,0) queda bajo el vientre. Alas de membrana que baten,
     cuello largo, cola con punta de pica y mordisco en picado. */
  function bezPt(p0, p1, p2, t) {
    const u = 1 - t;
    return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
  }

  function drawWyvern(ctx, a, P, pose) {
    const L = 46;
    const shadow = !!P.rim;
    const atk = pose.atk > 0 ? Math.sin((1 - pose.atk) * Math.PI) : 0;     // 0 → 1 → 0 durante el mordisco
    const f = Math.sin(pose.time * (pose.moving ? 9 : 6.5) + pose.seed);
    const up = atk > 0 ? Math.max(0.8, (1 - f) / 2) : (1 - f) / 2;         // 1 = alas arriba
    const bodyY = -L * 0.42 + f * L * 0.025;
    const scale = P.skin;
    const wingNear = shadow ? 'rgba(46,32,110,0.8)' : U.rgba(P.cloth, 0.92);
    const wingFar = shadow ? 'rgba(22,15,60,0.9)' : U.rgba(P.dark, 0.95);
    const bone = shadow ? '#0a0716' : P.dark;
    const horn = shadow ? SHADOW.metal : U.mix(P.dark, '#000000', 0.25);
    const belly = shadow ? SHADOW.metal : U.mix(P.skin, P.accent || '#c08040', 0.45);
    const rimC = shadow ? U.rgba(P.rim, 0.7) : null;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    function wing(ox, oy, fill, near) {
      const sx = L * 0.06 + ox, sy = bodyY - L * 0.06 + oy;
      const ex = sx + U.lerp(-L * 0.14, -L * 0.1, up), ey = sy + U.lerp(L * 0.16, -L * 0.38, up);
      const tx = sx + U.lerp(-L * 0.5, -L * 0.44, up), ty = sy + U.lerp(L * 0.42, -L * 0.72, up);
      const rx = -L * 0.24 + ox, ry = bodyY + oy;
      const m1 = [U.lerp(tx, rx, 0.38), U.lerp(ty, ry, 0.38)];
      const m2 = [U.lerp(tx, rx, 0.72), U.lerp(ty, ry, 0.72)];
      // festones cóncavos entre dedo y dedo
      const cp = function (p, q) {
        const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
        return [U.lerp(mx, ex, 0.24), U.lerp(my, ey, 0.24)];
      };
      const c1 = cp([tx, ty], m1), c2 = cp(m1, m2), c3 = cp(m2, [rx, ry]);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.lineTo(tx, ty);
      ctx.quadraticCurveTo(c1[0], c1[1], m1[0], m1[1]);
      ctx.quadraticCurveTo(c2[0], c2[1], m2[0], m2[1]);
      ctx.quadraticCurveTo(c3[0], c3[1], rx, ry);
      ctx.closePath();
      ctx.fill();
      if (rimC && near) { ctx.strokeStyle = rimC; ctx.lineWidth = 1; ctx.stroke(); }
      ctx.strokeStyle = bone;
      ctx.lineWidth = L * 0.036;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.lineWidth = L * 0.018;
      ctx.beginPath();
      ctx.moveTo(ex, ey); ctx.lineTo(m1[0], m1[1]);
      ctx.moveTo(ex, ey); ctx.lineTo(m2[0], m2[1]);
      ctx.stroke();
      ctx.fillStyle = bone;
      ctx.beginPath(); ctx.arc(ex, ey, L * 0.026, 0, Math.PI * 2); ctx.fill();
      if (shadow && near) glow(ctx, tx, ty, L * 0.12, P.rim, 0.4);
    }

    function leg(ox, col) {
      const hx = -L * 0.1 + ox, hy = bodyY + L * 0.08;
      const fx = hx + U.lerp(-L * 0.08, L * 0.18, atk), fy = hy + U.lerp(L * 0.2, L * 0.3, atk);
      const kx = (hx + fx) / 2 + L * 0.08, ky = (hy + fy) / 2;
      ctx.strokeStyle = col;
      ctx.lineWidth = L * 0.06;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.strokeStyle = atk > 0.3 && shadow ? '#9fe7ff' : bone;
      ctx.lineWidth = L * 0.02;
      ctx.beginPath();
      for (let k = -1; k <= 1; k++) { ctx.moveTo(fx, fy); ctx.lineTo(fx + L * 0.05 + k * L * 0.016, fy + L * 0.05); }
      ctx.stroke();
    }

    // ala y pata del fondo
    wing(L * 0.05, -L * 0.03, wingFar, false);
    leg(L * 0.05, shadow ? '#0c0920' : U.mix(scale, '#000000', 0.35));

    // cola
    const sway = Math.sin(pose.time * 3 + pose.seed) * L * 0.06;
    const t0 = [-L * 0.26, bodyY - L * 0.01], t1 = [-L * 0.62, bodyY + L * 0.1 + sway], t2 = [-L * 0.98, bodyY - L * 0.06 + sway * 1.6];
    ctx.fillStyle = scale;
    for (let i = 0; i <= 24; i++) {
      const p = bezPt(t0, t1, t2, i / 24);
      ctx.beginPath(); ctx.arc(p[0], p[1], L * (0.085 - i * 0.00275), 0, Math.PI * 2); ctx.fill();
    }
    const tp = bezPt(t0, t1, t2, 1), tq = bezPt(t0, t1, t2, 0.9);
    ctx.save();
    ctx.translate(tp[0], tp[1]);
    ctx.rotate(Math.atan2(tp[1] - tq[1], tp[0] - tq[0]));
    ctx.fillStyle = horn;
    ctx.beginPath();
    ctx.moveTo(L * 0.11, 0); ctx.lineTo(-L * 0.02, -L * 0.055); ctx.lineTo(L * 0.01, 0); ctx.lineTo(-L * 0.02, L * 0.055);
    ctx.closePath(); ctx.fill();
    ctx.restore();

    // cuerpo, vientre y púas del lomo
    ctx.fillStyle = scale;
    ctx.beginPath(); ctx.ellipse(0, bodyY, L * 0.32, L * 0.15, -0.1, 0, Math.PI * 2); ctx.fill();
    if (rimC) { ctx.strokeStyle = rimC; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.strokeStyle = belly;
    ctx.lineWidth = L * 0.04;
    ctx.beginPath(); ctx.ellipse(0, bodyY + L * 0.02, L * 0.25, L * 0.1, -0.1, 0.35, Math.PI - 0.5); ctx.stroke();
    ctx.fillStyle = horn;
    for (let k = 0; k < 5; k++) {
      const x = -L * 0.2 + k * L * 0.1, y = bodyY - L * 0.13 + k * L * 0.01 - (k === 4 ? L * 0.01 : 0);
      ctx.beginPath(); ctx.moveTo(x - L * 0.035, y + L * 0.02); ctx.lineTo(x - L * 0.045, y - L * 0.06); ctx.lineTo(x + L * 0.03, y + L * 0.02); ctx.closePath(); ctx.fill();
    }

    // cuello y cabeza (se estira hacia delante y abajo al morder)
    const hx = L * 0.5 + atk * L * 0.16;
    const hy = bodyY - L * 0.3 + atk * L * 0.24 + Math.sin(pose.time * 2 + pose.seed) * L * 0.015;
    const n0 = [L * 0.24, bodyY - L * 0.04], n1 = [L * 0.42, bodyY - L * 0.02], n2 = [hx - L * 0.04, hy + L * 0.02];
    ctx.fillStyle = scale;
    for (let i = 0; i <= 16; i++) {
      const p = bezPt(n0, n1, n2, i / 16);
      ctx.beginPath(); ctx.arc(p[0], p[1], L * (0.085 - i * 0.0019), 0, Math.PI * 2); ctx.fill();
    }
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(atk * 0.35);
    ctx.fillStyle = horn;
    ctx.beginPath(); ctx.moveTo(-L * 0.02, -L * 0.05); ctx.lineTo(-L * 0.21, -L * 0.15); ctx.lineTo(-L * 0.05, -L * 0.01); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(L * 0.02, -L * 0.06); ctx.lineTo(-L * 0.13, -L * 0.21); ctx.lineTo(-L * 0.0, -L * 0.03); ctx.closePath(); ctx.fill();
    const open = atk * 0.9;
    ctx.fillStyle = scale;
    ctx.save();
    ctx.rotate(open * 0.5);
    ctx.beginPath();
    ctx.moveTo(-L * 0.04, L * 0.02); ctx.lineTo(L * 0.2, L * 0.035); ctx.lineTo(L * 0.17, L * 0.065); ctx.lineTo(-L * 0.02, L * 0.06);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(-L * 0.07, -L * 0.02);
    ctx.quadraticCurveTo(-L * 0.02, -L * 0.085, L * 0.08, -L * 0.055);
    ctx.lineTo(L * 0.25, 0);
    ctx.lineTo(L * 0.24, L * 0.03);
    ctx.lineTo(-L * 0.03, L * 0.04);
    ctx.closePath();
    ctx.fill();
    if (rimC) { ctx.strokeStyle = rimC; ctx.lineWidth = 1; ctx.stroke(); }
    if (open > 0.1) {
      ctx.fillStyle = shadow ? '#9fe7ff' : '#f2e6d8';
      for (let k = 0; k < 3; k++) {
        const x = L * (0.08 + k * 0.05);
        ctx.beginPath(); ctx.moveTo(x, L * 0.035); ctx.lineTo(x + L * 0.012, L * 0.062); ctx.lineTo(x + L * 0.024, L * 0.035); ctx.fill();
      }
    }
    const ex = L * 0.075, ey = -L * 0.022;
    ctx.fillStyle = P.eye;
    ctx.beginPath(); ctx.ellipse(ex, ey, L * 0.03, L * 0.015, -0.25, 0, Math.PI * 2); ctx.fill();
    glow(ctx, ex, ey, L * 0.16, P.eye, shadow ? 0.85 : 0.6);
    ctx.restore();

    // pata y ala de delante
    leg(0, scale);
    wing(0, 0, wingNear, true);
  }

  // Luz de contorno de Jinwoo según su aspecto: gris azulado en rango E, morado y azul después
  const RIM = { e: ['#6f7c99', '#9fb0cc'], nigro: ['#6b4dff', '#3f7bff'], monarca: ['#8a3dff', '#c060ff'] };

  /** Dibuja una figura en (0,0) = sus pies, mirando a +x. */
  function drawFigure(ctx, art, shadow, hurt, pose, mono) {
    const P = palette(art, shadow, hurt);
    if (art.body === 'jinwoo') {
      pose.hurt = hurt;
      if (mono) { drawJinwoo(ctx, art, P, pose, mono); return; }
      // Luz de contorno: silueta de color detrás y arriba, para que el negro se lea en fondos oscuros
      const rim = RIM[art.look] || RIM.nigro;
      ctx.save(); ctx.translate(-0.9, -0.5); drawJinwoo(ctx, art, P, pose, rim[0]); ctx.restore();
      ctx.save(); ctx.globalAlpha *= 0.55; ctx.translate(0.5, -0.7); drawJinwoo(ctx, art, P, pose, rim[1]); ctx.restore();
      drawJinwoo(ctx, art, P, pose, null);
      return;
    }
    if (art.body === 'beast') drawBeast(ctx, art, P, pose);
    else if (art.body === 'ant') drawAnt(ctx, art, P, pose);
    else if (art.body === 'wyvern') drawWyvern(ctx, art, P, pose);
    else if (art.body === 'serpent') drawSerpent(ctx, art, P, pose);
    else if (art.body === 'centipede') drawCentipede(ctx, art, P, pose);
    else if (art.body === 'statue') drawStatue(ctx, art, P, pose);
    else drawHuman(ctx, art, P, pose);
  }

  function drawEntity(ctx, e, B, time) {
    const fy = B.LANE_Y + e.z * B.DEPTH;
    let alpha = 1, rot = 0;
    if (e.dead) {
      const k = Math.min(1, e.deadT / 0.4);
      // la serpiente, el ciempiés y la estatua no se tumban: se quedan donde caen
      rot = e.art.body === 'serpent' || e.art.body === 'statue' || e.art.body === 'centipede' ? 0 : -k * 1.4;
      if (e.side === 'A') alpha = Math.max(0, 1 - e.deadT / 0.9);
      else if (e.corpseT > 0) alpha = Math.min(0.85, e.corpseT / 1.5);
      else alpha = Math.max(0, 1 - (e.deadT - 0.4) / 0.8);
      if (alpha <= 0.01) return;
    }
    const s = e.size;
    // Voladores: el cuerpo va a su altura (con un leve vaivén) y la sombra se queda en el suelo, más pequeña
    const lift = e.lift || 0;
    const by = fy - lift + (e.fly && !e.dead ? Math.sin(time * 3 + e.id) * 2.5 : 0);
    const sk = e.fly ? Math.max(0.45, 1 - lift / 90) : 1;
    // sombra en el suelo
    ctx.globalAlpha = alpha * (e.fly ? 0.75 : 1);
    ctx.fillStyle = e.shadow ? 'rgba(110,70,255,0.28)' : 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(e.x, fy + 1, e.r * 1.25 * sk * (e.fly ? 1.8 : 1), 3.2 * s * sk, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha;
    if (e.shadow && !e.dead) glow(ctx, e.x, by - 18 * s, 26 * s, '#5b3fd9', 0.18);
    if (e.ally && !e.dead) glow(ctx, e.x, by - 16 * s, 28 * s, '#ffd54f', 0.22 + Math.sin(time * 5) * 0.05);
    if (e.boss && !e.dead) glow(ctx, e.x, by - 26 * s, 46 * s, e.frenzy ? '#ff1744' : '#ff5252', 0.16 + Math.sin(time * 4) * 0.05);
    if (e.vulnT > 0 && !e.dead) glow(ctx, e.x, by - 18 * s, 22 * s, '#ff1744', 0.25);
    if (e.poison > 1 && !e.dead) glow(ctx, e.x, by - 16 * s, 20 * s, '#3dffb5', 0.3);

    ctx.save();
    let rising = 0;
    if (e.riseT > 0) {
      rising = Math.min(1, e.riseT / 0.5);
      ctx.beginPath();
      ctx.rect(e.x - 80, fy - 200, 160, 202);
      ctx.clip();
    }
    ctx.translate(e.x, by + rising * 46 * s);
    ctx.scale(e.dir * s, s);
    if (rot) ctx.rotate(rot);
    const pose = { walk: e.walk, moving: e.moving && !e.dead, atk: e.dead ? 0 : e.atkAnim, alt: e.alt, time: time, seed: e.id };
    // Embestida de Jinwoo: siluetas moradas que se quedan atrás
    if (e.hero && e.dashT > 0 && !e.dead) {
      for (let k = 3; k >= 1; k--) {
        ctx.save();
        ctx.globalAlpha = alpha * 0.4 * (1 - k / 4);
        ctx.translate(-k * 9, 0);
        drawFigure(ctx, e.art, false, false, pose, '#6b4dff');
        ctx.restore();
      }
    }
    drawFigure(ctx, e.art, e.shadow, e.hurt > 0.5 && !e.dead, pose);
    ctx.restore();

    // cadáver que se puede alzar: unas volutas moradas
    if (e.dead && e.side === 'E' && e.corpseT > 0 && !e.boss && B.skills.indexOf('levantate') >= 0) {
      glow(ctx, e.x - e.dir * 10 * s, fy - 6, 14 + Math.sin(time * 5 + e.id) * 3, '#7c4dff', 0.45 * alpha);
    }
    ctx.globalAlpha = 1;

    // nombre del cazador aliado y el tiempo que le queda
    if (e.ally && !e.dead) {
      const y = by - (e.art.body === 'human' ? 56 : 44) * s;
      ctx.font = '700 8px system-ui, "Segoe UI", Roboto, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 2.5;
      ctx.strokeText(e.def.name, e.x, y);
      ctx.fillStyle = '#ffe082';
      ctx.fillText(e.def.name, e.x, y);
      const w = 24, k = Math.max(0, e.allyT / ((ES.data.HUNTERS[e.ally] || {}).dur || 10));
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(e.x - w / 2, y + 6, w, 2);
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(e.x - w / 2, y + 6, w * k, 2);
    }

    // barra de vida
    if (!e.dead && !e.hero && !e.ally && e.hp < e.maxHp && !e.boss) {
      const w = 22 * Math.min(1.6, s), y = by - 52 * s - (e.art.body === 'human' ? 0 : -10 * s);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(e.x - w / 2, y, w, 3);
      ctx.fillStyle = e.side === 'A' ? '#9b6bff' : '#ff4d5e';
      ctx.fillRect(e.x - w / 2, y, w * Math.max(0, e.hp / e.maxHp), 3);
    }
  }

  /* ============================================================
     Escenario
     ============================================================ */

  let scene = null;

  function buildScene(B) {
    const th = B.theme, rnd = U.seeded(B.L.id * 31 + 7);
    const far = [], mid = [], near = [];
    const span = B.W + 1400;
    // cordillera / fondo lejano
    const ridge = [[0, 400]];
    for (let x = 0; x <= span * 0.35 + 1500; x += 40 + rnd() * 50) ridge.push([x, 150 + rnd() * 80]);
    ridge.push([span * 0.35 + 1500, 400]);
    far.push({ t: 'poly', pts: ridge, c: th.far });
    const d = th.deco;
    if (d === 'cave' || d === 'hive') {
      for (let x = 0; x < span * 0.35 + 1500; x += 30 + rnd() * 60) {
        const w = 14 + rnd() * 30, h = 30 + rnd() * 90;
        far.push({ t: 'poly', pts: [[x, 0], [x + w, 0], [x + w / 2 + rnd() * 6, h]], c: th.far });
      }
    }
    for (let x = 0; x < span * 0.65 + 1500; x += 90 + rnd() * 140) {
      const h = 90 + rnd() * 120;
      if (d === 'cave') {
        const w = 30 + rnd() * 40;
        mid.push({ t: 'poly', pts: [[x - w, 300], [x - w * 0.6, 300 - h * 0.6], [x - w * 0.2, 300 - h], [x + w * 0.4, 300 - h * 0.7], [x + w, 300]], c: th.mid });
        if (rnd() < 0.6) mid.push({ t: 'crystal', x: x + rnd() * 30, y: 296 - rnd() * 30, s: 6 + rnd() * 10, c: th.accent });
      } else if (d === 'forest') {
        mid.push({ t: 'tree', x: x, h: h + 40, w: 8 + rnd() * 8, c: th.mid });
        if (rnd() < 0.5) far.push({ t: 'pine', x: x * 0.55 + rnd() * 40, h: 120 + rnd() * 80, c: th.far });
      } else if (d === 'temple') {
        if (rnd() < 0.45) mid.push({ t: 'statue', x: x, h: 150 + rnd() * 60, c: th.mid, eye: th.accent });
        else mid.push({ t: 'pillar', x: x, h: h + 60, c: th.mid });
      } else if (d === 'camp') {
        if (rnd() < 0.5) mid.push({ t: 'tent', x: x, h: 60 + rnd() * 40, c: th.mid, s: th.edge });
        else mid.push({ t: 'torch', x: x, h: 70 + rnd() * 20, c: th.mid, f: th.accent });
      } else if (d === 'ice') {
        const w = 10 + rnd() * 18;
        mid.push({ t: 'poly', pts: [[x - w, 300], [x + rnd() * 10, 300 - h], [x + w, 300]], c: 'rgba(160,210,255,0.22)', s: 'rgba(220,240,255,0.5)' });
        if (rnd() < 0.5) far.push({ t: 'poly', pts: [[x * 0.5 - 60, 260], [x * 0.5, 120 + rnd() * 40], [x * 0.5 + 60, 260]], c: '#2f5577', cap: true });
      } else if (d === 'hive') {
        mid.push({ t: 'mound', x: x, h: h * 0.7, w: 50 + rnd() * 40, c: th.mid });
        if (rnd() < 0.6) mid.push({ t: 'egg', x: x + 20 + rnd() * 30, y: 292 - rnd() * 10, c: th.accent });
      } else if (d === 'desert') {
        // mesetas, madrigueras de ciempiés y huesos medio enterrados
        const r = rnd();
        if (r < 0.35) {
          const w = 60 + rnd() * 70, hh = h * 0.55;
          mid.push({ t: 'poly', pts: [[x - w, 300], [x - w * 0.7, 300 - hh], [x + w * 0.65, 300 - hh], [x + w, 300]], c: th.mid });
        } else if (r < 0.65) {
          mid.push({ t: 'mound', x: x, h: h * 0.35, w: 60 + rnd() * 50, c: th.mid });
        } else {
          mid.push({ t: 'ribs', x: x, h: 40 + rnd() * 40, c: 'rgba(235, 205, 160, 0.28)' });
        }
        if (rnd() < 0.5) far.push({ t: 'poly', pts: [[x * 0.5 - 140, 300], [x * 0.5, 200 + rnd() * 50], [x * 0.5 + 160, 300]], c: th.far });
      } else if (d === 'castle') {
        if (rnd() < 0.55) mid.push({ t: 'tower', x: x, h: h + 40, w: 24 + rnd() * 18, c: th.mid, win: th.accent, roof: rnd() < 0.45 });
        else mid.push({ t: 'wall', x: x, h: 55 + rnd() * 25, w: 80 + rnd() * 60, c: th.mid });
        if (rnd() < 0.45) far.push({ t: 'tower', x: x * 0.5 + rnd() * 40, h: 140 + rnd() * 80, w: 28 + rnd() * 22, c: th.far, roof: true });
      }
    }
    for (let x = 0; x < B.W; x += 12 + rnd() * 40) {
      near.push({ x: x, z: rnd(), w: 2 + rnd() * 5, h: 1 + rnd() * 2.5 });
    }
    const motes = [];
    for (let i = 0; i < 26; i++) motes.push({ x: rnd(), y: rnd(), s: 0.5 + rnd() * 1.5, v: 0.2 + rnd() * 0.8, p: rnd() * 6 });
    scene = { key: B.L.id, far: far, mid: mid, near: near, motes: motes };
  }

  function drawShapes(ctx, list, time) {
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (s.t === 'poly') {
        ctx.fillStyle = s.c;
        ctx.beginPath();
        ctx.moveTo(s.pts[0][0], s.pts[0][1]);
        for (let k = 1; k < s.pts.length; k++) ctx.lineTo(s.pts[k][0], s.pts[k][1]);
        ctx.closePath();
        ctx.fill();
        if (s.s) { ctx.strokeStyle = s.s; ctx.lineWidth = 1; ctx.stroke(); }
        if (s.cap) {
          ctx.fillStyle = 'rgba(230,245,255,0.6)';
          const p = s.pts[1];
          ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] - 18, p[1] + 26); ctx.lineTo(p[0] + 18, p[1] + 26); ctx.fill();
        }
      } else if (s.t === 'crystal') {
        ctx.fillStyle = U.rgba(s.c, 0.55);
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - s.s * 2.2); ctx.lineTo(s.x + s.s * 0.6, s.y); ctx.lineTo(s.x - s.s * 0.6, s.y);
        ctx.closePath(); ctx.fill();
        glow(ctx, s.x, s.y - s.s, s.s * 2.4, s.c, 0.35 + Math.sin(time * 2 + s.x) * 0.1);
      } else if (s.t === 'tree') {
        ctx.fillStyle = s.c;
        ctx.fillRect(s.x - s.w / 2, 300 - s.h, s.w, s.h);
        ctx.beginPath();
        ctx.arc(s.x, 300 - s.h, s.h * 0.28, 0, Math.PI * 2);
        ctx.arc(s.x - s.h * 0.2, 300 - s.h * 0.85, s.h * 0.2, 0, Math.PI * 2);
        ctx.arc(s.x + s.h * 0.22, 300 - s.h * 0.82, s.h * 0.18, 0, Math.PI * 2);
        ctx.fill();
      } else if (s.t === 'pine') {
        ctx.fillStyle = s.c;
        ctx.beginPath(); ctx.moveTo(s.x - s.h * 0.22, 290); ctx.lineTo(s.x, 290 - s.h); ctx.lineTo(s.x + s.h * 0.22, 290); ctx.fill();
      } else if (s.t === 'pillar') {
        ctx.fillStyle = s.c;
        ctx.fillRect(s.x - 12, 300 - s.h, 24, s.h);
        ctx.fillRect(s.x - 18, 300 - s.h - 10, 36, 12);
        ctx.fillRect(s.x - 16, 290, 32, 10);
      } else if (s.t === 'statue') {
        const h = s.h, x = s.x;
        ctx.fillStyle = s.c;
        ctx.fillRect(x - 26, 300 - h * 0.12, 52, h * 0.12);
        ctx.beginPath();
        ctx.moveTo(x - 22, 300 - h * 0.12); ctx.lineTo(x - 28, 300 - h * 0.7); ctx.lineTo(x + 28, 300 - h * 0.7); ctx.lineTo(x + 22, 300 - h * 0.12);
        ctx.fill();
        ctx.beginPath(); ctx.arc(x, 300 - h * 0.8, h * 0.1, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(x - 40, 300 - h * 0.68, 14, h * 0.32);
        ctx.fillRect(x + 26, 300 - h * 0.68, 14, h * 0.32);
        const on = 0.4 + Math.max(0, Math.sin(time * 0.8 + x)) * 0.6;
        glow(ctx, x - 5, 300 - h * 0.81, 6, s.eye, on);
        glow(ctx, x + 5, 300 - h * 0.81, 6, s.eye, on);
      } else if (s.t === 'ribs') {
        // costillar de una bestia enorme
        const h = s.h;
        ctx.strokeStyle = s.c; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s.x - h * 0.95, 300 - h * 0.4); ctx.quadraticCurveTo(s.x, 300 - h * 0.8, s.x + h * 0.95, 300 - h * 0.45);
        for (let k = -3; k <= 3; k++) {
          const rx = s.x + k * h * 0.24, top = 300 - h * (0.66 - Math.abs(k) * 0.05);
          ctx.moveTo(rx, top); ctx.quadraticCurveTo(rx + h * 0.22, top + h * 0.3, rx + h * 0.06, 300);
        }
        ctx.stroke();
      } else if (s.t === 'tent') {
        ctx.fillStyle = s.c;
        ctx.beginPath(); ctx.moveTo(s.x - s.h, 300); ctx.lineTo(s.x, 300 - s.h); ctx.lineTo(s.x + s.h, 300); ctx.fill();
        ctx.strokeStyle = s.s; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(s.x, 300 - s.h); ctx.lineTo(s.x, 300); ctx.stroke();
      } else if (s.t === 'torch') {
        ctx.fillStyle = s.c;
        ctx.fillRect(s.x - 2, 300 - s.h, 4, s.h);
        const fl = 1 + Math.sin(time * 13 + s.x) * 0.15;
        glow(ctx, s.x, 300 - s.h - 4, 22 * fl, s.f, 0.7);
        glow(ctx, s.x, 300 - s.h - 4, 6 * fl, '#fff3e0', 0.9);
      } else if (s.t === 'mound') {
        ctx.fillStyle = s.c;
        ctx.beginPath(); ctx.ellipse(s.x, 300, s.w, s.h, 0, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath(); ctx.ellipse(s.x + 4, 300 - s.h * 0.35, s.w * 0.25, s.h * 0.2, 0, 0, Math.PI * 2); ctx.fill();
      } else if (s.t === 'tower') {
        const x0 = s.x - s.w / 2, top = 300 - s.h;
        ctx.fillStyle = s.c;
        ctx.fillRect(x0, top, s.w, s.h);
        if (s.roof) {
          ctx.beginPath(); ctx.moveTo(x0 - 4, top); ctx.lineTo(s.x, top - s.w * 1.3); ctx.lineTo(x0 + s.w + 4, top); ctx.fill();
        } else {
          const cw = s.w / 5;
          for (let k = 0; k < 3; k++) ctx.fillRect(x0 + k * cw * 2, top - 8, cw, 8);
        }
        if (s.win) {
          const on = 0.5 + Math.max(0, Math.sin(time * 0.7 + s.x)) * 0.5;
          ctx.fillStyle = U.rgba(s.win, 0.55 * on);
          ctx.beginPath();
          ctx.moveTo(s.x - 3, top + s.h * 0.25 + 12); ctx.lineTo(s.x - 3, top + s.h * 0.25 + 3);
          ctx.lineTo(s.x, top + s.h * 0.25); ctx.lineTo(s.x + 3, top + s.h * 0.25 + 3); ctx.lineTo(s.x + 3, top + s.h * 0.25 + 12);
          ctx.fill();
          glow(ctx, s.x, top + s.h * 0.25 + 6, 16, s.win, 0.35 * on);
        }
      } else if (s.t === 'wall') {
        ctx.fillStyle = s.c;
        ctx.fillRect(s.x - s.w / 2, 300 - s.h, s.w, s.h);
        for (let k = s.x - s.w / 2; k < s.x + s.w / 2 - 6; k += 14) ctx.fillRect(k, 300 - s.h - 7, 7, 7);
      } else if (s.t === 'egg') {
        ctx.fillStyle = U.rgba(s.c, 0.5);
        ctx.beginPath(); ctx.ellipse(s.x, s.y, 5, 7, 0, 0, Math.PI * 2); ctx.fill();
        glow(ctx, s.x, s.y, 14, s.c, 0.3 + Math.sin(time * 3 + s.x) * 0.1);
      }
    }
  }

  function drawLayer(ctx, list, pf, camX, viewW, time) {
    ctx.save();
    ctx.translate(camX * (1 - pf), 0);
    drawShapes(ctx, list, time);
    ctx.restore();
  }

  function drawGround(ctx, B, camX, viewW) {
    const th = B.theme;
    const top = B.LANE_Y - 4, bottom = B.LANE_Y + VIEW_H * (1 - GROUND_AT) + 20;
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, th.ground[0]);
    g.addColorStop(1, th.ground[1]);
    ctx.fillStyle = g;
    ctx.fillRect(camX - 20, top, viewW + 40, bottom - top);
    ctx.fillStyle = th.edge;
    ctx.fillRect(camX - 20, top, viewW + 40, 2);
    ctx.fillStyle = U.rgba(th.edge, 0.5);
    const near = scene.near;
    for (let i = 0; i < near.length; i++) {
      const n = near[i];
      if (n.x < camX - 10 || n.x > camX + viewW + 10) continue;
      ctx.fillRect(n.x, B.LANE_Y + 4 + n.z * (B.DEPTH + 40), n.w, n.h);
    }
  }

  function drawBase(ctx, B, time) {
    const x = B.BASE_X, gy = B.LANE_Y + B.DEPTH;
    const ratio = B.base.hp / B.base.maxHp;
    const col = ratio > 0.5 ? '#3fa9ff' : ratio > 0.25 ? '#ffab40' : '#ff4d5e';
    const top = B.LANE_Y - 168;
    // pedestal
    ctx.fillStyle = '#151a2c';
    ctx.beginPath();
    ctx.moveTo(x - 40, gy + 6); ctx.lineTo(x - 30, gy - 16); ctx.lineTo(x + 30, gy - 16); ctx.lineTo(x + 40, gy + 6);
    ctx.fill();
    // obelisco de cristal
    const g = ctx.createLinearGradient(x - 22, 0, x + 22, 0);
    g.addColorStop(0, U.rgba(col, 0.25));
    g.addColorStop(0.5, U.rgba(col, 0.75));
    g.addColorStop(1, U.rgba(col, 0.2));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 16, gy - 14); ctx.lineTo(x - 22, top + 60); ctx.lineTo(x, top); ctx.lineTo(x + 22, top + 60); ctx.lineTo(x + 16, gy - 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = U.rgba('#e3f2ff', 0.6);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, top + 4); ctx.lineTo(x - 4, gy - 18); ctx.stroke();
    const pulse = 0.35 + Math.sin(time * 2.5) * 0.08 + B.base.hitT;
    glow(ctx, x, top + 58, 70, col, pulse);
    // muro de energía
    const fx = x + 24, fh = gy - top - 20;
    ctx.fillStyle = U.rgba(col, 0.08 + B.base.hitT * 0.4);
    ctx.fillRect(fx, top + 20, 12, fh);
    ctx.strokeStyle = U.rgba(col, 0.55);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const y = top + 20 + ((time * 40 + i * (fh / 7)) % fh);
      ctx.moveTo(fx, y); ctx.lineTo(fx + 12, y);
    }
    ctx.moveTo(fx + 12, top + 20); ctx.lineTo(fx + 12, gy);
    ctx.stroke();
    // Escudo dorado de Yoo Jinho mientras protege la Barrera
    if (B.guard) {
      const a = 0.35 + Math.sin(time * 4) * 0.08 + (B.base.shieldT > 0 ? 0.35 : 0);
      ctx.strokeStyle = U.rgba('#ffd54f', a);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x + 8, gy - 4, 58, 150, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = U.rgba('#ffd54f', a * 0.18);
      ctx.fill();
    }
    // centinelas
    if (B.sentLvl > 0) {
      ctx.save();
      ctx.translate(x + 4, top + 66);
      ctx.scale(0.55, 0.55);
      drawFigure(ctx, SENTINEL_ART, true, false, { walk: 0, moving: false, atk: 0, time: time, seed: 1 });
      ctx.restore();
    }
  }
  const SENTINEL_ART = { body: 'human', weapon: 'bow', helm: 'hood', bulk: 0.9 };

  function drawGate(ctx, B, time) {
    const k = B.gate.closing > 0 ? 1 - U.easeOut(B.gate.closing) : 1;
    if (k <= 0.02) return;
    const x = B.GATE_X + 22, cy = B.LANE_Y - 74, rx = 46, ry = 110;
    const red = !!B.L.red;
    const c1 = red ? '#ff3b3b' : '#3fa9ff', c2 = red ? '#5a0000' : '#0b2a66';
    ctx.save();
    ctx.translate(x, cy);
    ctx.scale(k, k);
    glow(ctx, 0, 0, ry * 1.5, c1, 0.3 + B.gate.pulse * 0.4);
    const grd = ctx.createRadialGradient(0, 0, 4, 0, 0, ry);
    grd.addColorStop(0, 'rgba(255,255,255,0.95)');
    grd.addColorStop(0.18, U.rgba(c1, 0.95));
    grd.addColorStop(0.65, U.rgba(c2, 0.95));
    grd.addColorStop(1, 'rgba(0,0,0,0.9)');
    ctx.save();
    ctx.scale(rx / ry, 1);
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.arc(0, 0, ry, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate(time * (0.5 + i * 0.3) * (i % 2 ? -1 : 1));
      ctx.setLineDash([10 + i * 5, 9 + i * 3]);
      ctx.strokeStyle = U.rgba(i % 2 ? '#ffffff' : c1, 0.55);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * (0.35 + i * 0.16), ry * (0.35 + i * 0.16), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.setLineDash([]);
    ctx.strokeStyle = U.rgba(c1, 0.9);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  /* ---------- Botín, proyectiles y efectos ---------- */

  function drawDrops(ctx, B, time) {
    for (let i = 0; i < B.drops.length; i++) {
      const d = B.drops[i];
      if (d.life < 3 && Math.floor(time * 8) % 2 === 0) continue;   // parpadea antes de desaparecer
      const y = B.LANE_Y + d.z * B.DEPTH - 5 + d.y + (d.y >= 0 ? Math.sin(time * 4 + d.x) * 1.5 : 0);
      if (d.kind === 'gold') {
        glow(ctx, d.x, y, 10, '#ffca28', 0.5);
        ctx.fillStyle = '#ffd54f';
        ctx.strokeStyle = '#b8860b';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(d.x, y, 3.6, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else {
        glow(ctx, d.x, y, 13, '#40c4ff', 0.7);
        ctx.fillStyle = '#b3ecff';
        ctx.beginPath(); ctx.moveTo(d.x, y - 6); ctx.lineTo(d.x + 3.5, y); ctx.lineTo(d.x, y + 5); ctx.lineTo(d.x - 3.5, y); ctx.closePath(); ctx.fill();
      }
    }
  }

  function drawProjs(ctx, B) {
    for (let i = 0; i < B.projs.length; i++) {
      const p = B.projs[i];
      const y = B.LANE_Y + (p.zz != null ? p.zz : p.z) * B.DEPTH + p.y;
      const k = Math.min(1, p.t / p.T);
      const dx = p.tx - p.x0, dy = (p.ty - p.y0) - p.arc * 4 * (1 - 2 * k);
      const ang = Math.atan2(dy, dx);
      if (p.kind === 'arrow' || p.kind === 'dagger') {
        ctx.save();
        ctx.translate(p.x, y);
        ctx.rotate(ang);
        ctx.strokeStyle = p.kind === 'dagger' ? '#dff3ff' : p.side === 'A' ? '#c3b0ff' : '#e0d0c0';
        ctx.lineWidth = p.kind === 'dagger' ? 2 : 1.4;
        ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(2, 0); ctx.stroke();
        ctx.restore();
        if (p.kind === 'dagger') glow(ctx, p.x, y, 8, '#5ad1ff', 0.5);
      } else if (p.kind === 'fireball') {
        const c = p.side === 'A' ? '#9b6bff' : '#ff6d00';
        glow(ctx, p.x, y, 16, c, 0.9);
        ctx.fillStyle = '#fff3e0';
        ctx.beginPath(); ctx.arc(p.x, y, 3, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'meteor') {
        glow(ctx, p.x, y, 28, p.color || '#ff6d00', 0.95);
        ctx.fillStyle = '#ffe0b2';
        ctx.beginPath(); ctx.arc(p.x, y, 5, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'icebolt') {
        glow(ctx, p.x, y, 12, '#40c4ff', 0.9);
        ctx.save(); ctx.translate(p.x, y); ctx.rotate(ang);
        ctx.fillStyle = '#e1f5fe';
        ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-6, -2.5); ctx.lineTo(-6, 2.5); ctx.fill();
        ctx.restore();
      } else if (p.kind === 'acid') {
        glow(ctx, p.x, y, 14, '#aeea00', 0.8);
        ctx.fillStyle = '#eeff41';
        ctx.beginPath(); ctx.arc(p.x, y, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawParts(ctx, B) {
    for (let i = 0; i < B.parts.length; i++) {
      const p = B.parts[i];
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = p.kind === 'smoke' ? a * 0.55 : a;
      ctx.fillStyle = p.color;
      if (p.kind === 'spark') ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }

  function drawFx(ctx, B, time) {
    for (let i = 0; i < B.fx.length; i++) {
      const f = B.fx[i];
      const k = 1 - f.life / f.max;      // 0 → 1
      const a = Math.max(0, f.life / f.max);
      if (f.kind === 'slash') {
        ctx.strokeStyle = U.rgba(f.color, a);
        ctx.lineWidth = 3 * a + 1;
        ctx.beginPath();
        const s = f.dir > 0 ? -1.3 : Math.PI - 1.0, e = f.dir > 0 ? 1.0 : Math.PI + 1.3;
        ctx.arc(f.x, f.y, f.r * (0.8 + k * 0.3), s, e);
        ctx.stroke();
      } else if (f.kind === 'punch') {
        // impacto de puño: destello, aro que se abre y rayitas hacia fuera
        const r = f.r * (0.5 + U.easeOut(k) * 0.9);
        glow(ctx, f.x, f.y, f.r * 1.3, f.color, a * 0.7);
        ctx.strokeStyle = U.rgba(f.color, a);
        ctx.lineWidth = 1 + 2 * a;
        ctx.beginPath();
        ctx.arc(f.x, f.y, r * 0.6, 0, Math.PI * 2);
        for (let j = 0; j < 6; j++) {
          const an = j * Math.PI / 3 + 0.3;
          ctx.moveTo(f.x + Math.cos(an) * r * 0.8, f.y + Math.sin(an) * r * 0.8);
          ctx.lineTo(f.x + Math.cos(an) * r * 1.3, f.y + Math.sin(an) * r * 1.3);
        }
        ctx.stroke();
      } else if (f.kind === 'ring') {
        ctx.strokeStyle = U.rgba(f.color, a * 0.8);
        ctx.lineWidth = 2 + a * 3;
        ctx.beginPath();
        ctx.ellipse(f.x, f.y, f.r * U.easeOut(k), f.r * U.easeOut(k) * 0.35, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (f.kind === 'shock') {
        ctx.strokeStyle = U.rgba(f.color, a);
        ctx.lineWidth = 4 * a + 1;
        ctx.beginPath();
        ctx.ellipse(f.x, f.y, f.r * U.easeOut(k), 10 * U.easeOut(k) + 2, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (f.kind === 'pillar') {
        const h = 120 * (k < 0.2 ? k / 0.2 : 1);
        const g = ctx.createLinearGradient(0, f.y - h, 0, f.y);
        g.addColorStop(0, U.rgba(f.color, 0));
        g.addColorStop(1, U.rgba(f.color, 0.55 * a));
        ctx.fillStyle = g;
        ctx.fillRect(f.x - f.r, f.y - h, f.r * 2, h);
        glow(ctx, f.x, f.y - 4, f.r * 2.5, f.color, a * 0.8);
      } else if (f.kind === 'boom') {
        glow(ctx, f.x, f.y, f.r * (0.6 + k * 0.6), f.color, a);
        ctx.strokeStyle = U.rgba(f.color, a);
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * k, f.r * k * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (f.kind === 'ghost') {
        ctx.fillStyle = U.rgba('#7c4dff', a * 0.35);
        ctx.beginPath(); ctx.ellipse(f.x, f.y - 22, 9, 22, 0, 0, Math.PI * 2); ctx.fill();
      } else if (f.kind === 'wave') {
        const x = f.x + f.dir * f.r * U.easeOut(k);
        ctx.strokeStyle = U.rgba(f.color, a * 0.8);
        ctx.lineWidth = 6 * a + 1;
        ctx.beginPath();
        ctx.ellipse(x, f.y, 18, 70, 0, f.dir > 0 ? -1.3 : Math.PI - 1.3, f.dir > 0 ? 1.3 : Math.PI + 1.3);
        ctx.stroke();
        glow(ctx, x, f.y, 50, f.color, a * 0.4);
      } else if (f.kind === 'bolt') {
        // Rayo en zigzag de (x0,y0) a (x,y)
        const segs = 7, dx = f.x - f.x0, dy = f.y - f.y0;
        const len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
        ctx.strokeStyle = U.rgba(f.color, a);
        ctx.lineWidth = (f.w || 2) * a + 0.6;
        ctx.beginPath();
        ctx.moveTo(f.x0, f.y0);
        for (let s = 1; s < segs; s++) {
          const t = s / segs, j = (Math.sin(s * 12.9898 + f.max * 78.233 + Math.floor(time * 30)) * 0.5) * Math.min(18, len * 0.15);
          ctx.lineTo(f.x0 + dx * t + nx * j, f.y0 + dy * t + ny * j);
        }
        ctx.lineTo(f.x, f.y);
        ctx.stroke();
        ctx.strokeStyle = U.rgba('#ffffff', a * 0.8);
        ctx.lineWidth = 0.8;
        ctx.stroke();
        glow(ctx, f.x, f.y, 18, f.color, a * 0.8);
      } else if (f.kind === 'beam') {
        // Mirada de la Estatua: haz grueso de los ojos al suelo
        ctx.strokeStyle = U.rgba(f.color, a * 0.85);
        ctx.lineWidth = 9 * a + 2;
        ctx.beginPath(); ctx.moveTo(f.x0, f.y0); ctx.lineTo(f.x, f.y); ctx.stroke();
        ctx.strokeStyle = U.rgba('#ffffff', a);
        ctx.lineWidth = 2.5 * a + 0.5;
        ctx.stroke();
        glow(ctx, f.x0, f.y0, 26, f.color, a);
        glow(ctx, f.x, f.y, 34, f.color, a);
      }
    }
  }

  /** Avisos de los golpes de jefe: círculo en el suelo que se llena, y lo que va a caer. */
  function drawStrikes(ctx, B, time) {
    for (let i = 0; i < B.strikes.length; i++) {
      const s = B.strikes[i];
      const k = 1 - Math.max(0, s.t) / s.max;               // 0 → 1 al caer
      const blink = 0.55 + Math.sin(time * (10 + k * 20)) * 0.25;
      ctx.fillStyle = U.rgba(s.color, 0.12 + k * 0.2);
      ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r, s.r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = U.rgba(s.color, blink);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = U.rgba(s.color, 0.25 + k * 0.3);
      ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * k, s.r * 0.32 * k, 0, 0, Math.PI * 2); ctx.fill();
      if (s.kind === 'beam') {
        // línea de puntería desde los ojos
        ctx.strokeStyle = U.rgba(s.color, 0.25 + k * 0.45);
        ctx.lineWidth = 0.8 + k * 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(s.bx, s.by); ctx.lineTo(s.x, s.y); ctx.stroke();
        ctx.setLineDash([]);
      } else if (s.kind === 'meteor') {
        // bola de magma que cae
        const my = s.y - 280 * (1 - k), mx = s.x - 60 * (1 - k);
        glow(ctx, mx, my, 22, '#ff6d00', 0.9);
        ctx.fillStyle = '#ffd180';
        ctx.beginPath(); ctx.arc(mx, my, 5, 0, Math.PI * 2); ctx.fill();
      } else if (s.kind === 'bolt' && k > 0.5) {
        glow(ctx, s.x, s.y - 4, s.r * 0.8, s.color, (k - 0.5) * 1.2);
      }
    }
  }

  function drawTexts(ctx, B) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (let i = 0; i < B.texts.length; i++) {
      const t = B.texts[i];
      const a = Math.min(1, t.life / t.max * 1.6);
      ctx.globalAlpha = a;
      ctx.font = '700 ' + t.size + 'px system-ui, "Segoe UI", Roboto, sans-serif';
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 3;
      ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  /* ============================================================
     Fotograma completo
     ============================================================ */

  let vignette = null, vigKey = '';

  /**
   * Dibuja la batalla. `cw`/`ch` en píxeles reales del canvas.
   * Devuelve viewW (ancho visible en unidades del mundo) para la app.
   */
  function draw(ctx, B, cw, ch, dt, time) {
    if (!scene || scene.key !== B.L.id) buildScene(B);
    const scale = ch / VIEW_H;
    const viewW = cw / scale;

    // Cámara: sigue al cazador dejando más sitio delante (los enemigos vienen por la derecha)
    let target;
    if (viewW >= B.W) target = (B.W - viewW) / 2;
    else target = U.clamp(B.hero.x - viewW * 0.38, 0, B.W - viewW);
    if (B.camHold <= 0) B.camX += (target - B.camX) * Math.min(1, dt * 5);
    if (viewW < B.W) B.camX = U.clamp(B.camX, 0, B.W - viewW);
    const camX = B.camX;
    const sh = B.shake > 0 ? B.shake * 10 : 0;
    const sx = sh ? U.rand(-sh, sh) : 0, sy = sh ? U.rand(-sh, sh) : 0;

    // Cielo
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const th = B.theme;
    const sky = ctx.createLinearGradient(0, 0, 0, ch);
    sky.addColorStop(0, th.sky[0]);
    sky.addColorStop(1, th.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, cw, ch);
    if (th.deco === 'desert') {
      // sol rojo y bajo de la Zona de penalización
      const sx0 = cw * 0.7 - camX * scale * 0.05, sy0 = ch * 0.32;
      glow(ctx, sx0, sy0, ch * 0.4, '#ff6d00', 0.32);
      ctx.fillStyle = 'rgba(255, 170, 100, 0.6)';
      ctx.beginPath(); ctx.arc(sx0, sy0, ch * 0.085, 0, Math.PI * 2); ctx.fill();
    }
    // motas en el aire
    const motes = scene.motes;
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      const mx = ((m.x * cw - camX * scale * 0.2 + time * 8 * m.v) % cw + cw) % cw;
      const my = (m.y * ch * 0.75 + Math.sin(time * m.v + m.p) * 12);
      ctx.fillStyle = U.rgba(th.accent, 0.25 + Math.sin(time * 2 + m.p) * 0.15);
      ctx.fillRect(mx, my, m.s * scale, m.s * scale);
    }

    const y0 = B.LANE_Y - VIEW_H * GROUND_AT;           // fila del mundo que queda arriba del todo
    ctx.setTransform(scale, 0, 0, scale, -camX * scale + sx * scale, (sy - y0) * scale);
    drawLayer(ctx, scene.far, 0.3, camX, viewW, time);
    drawLayer(ctx, scene.mid, 0.6, camX, viewW, time);
    drawGround(ctx, B, camX, viewW);
    drawGate(ctx, B, time);
    drawBase(ctx, B, time);
    drawDrops(ctx, B, time);
    drawStrikes(ctx, B, time);

    // Orden: caídos, luego por profundidad; los voladores, por encima de todo
    const layer = function (e) { return e.dead ? 0 : e.lift > 1 ? 2 : 1; };
    const list = B.ents.slice().sort(function (a, b) { return layer(a) - layer(b) || a.z - b.z; });
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.x < camX - 120 || e.x > camX + viewW + 120) continue;
      drawEntity(ctx, e, B, time);
    }
    drawProjs(ctx, B);
    drawParts(ctx, B);
    drawFx(ctx, B, time);
    drawTexts(ctx, B);

    // Viñeta y avisos de peligro (espacio de pantalla)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const key = cw + 'x' + ch;
    if (vigKey !== key) {
      vignette = ctx.createRadialGradient(cw / 2, ch / 2, ch * 0.35, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
      vignette.addColorStop(0, 'rgba(0,0,0,0)');
      vignette.addColorStop(1, 'rgba(0,0,0,0.55)');
      vigKey = key;
    }
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, cw, ch);
    const h = B.hero;
    const danger = Math.max(B.base.hitT * 0.6, h && !h.dead && h.hp / h.maxHp < 0.3 ? 0.18 + Math.sin(time * 6) * 0.08 : 0);
    if (danger > 0.01) {
      const g = ctx.createLinearGradient(0, 0, cw * 0.12, 0);
      g.addColorStop(0, 'rgba(255,40,60,' + danger + ')');
      g.addColorStop(1, 'rgba(255,40,60,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, cw * 0.12, ch);
      const g2 = ctx.createLinearGradient(cw, 0, cw * 0.88, 0);
      g2.addColorStop(0, 'rgba(255,40,60,' + danger * 0.7 + ')');
      g2.addColorStop(1, 'rgba(255,40,60,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(cw * 0.88, 0, cw * 0.12, ch);
    }
    return viewW;
  }

  /** Minimapa del carril: base, Puerta, cazador, aliados y enemigos. */
  function drawMinimap(ctx, B, w, h, viewW) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(6,12,28,0.75)';
    ctx.fillRect(0, 0, w, h);
    const k = w / B.W;
    ctx.fillStyle = 'rgba(63,169,255,0.18)';
    ctx.fillRect(B.camX * k, 0, Math.min(w, viewW * k), h);
    ctx.fillStyle = '#3fa9ff';
    ctx.fillRect(B.BASE_X * k - 2, 1, 4, h - 2);
    ctx.fillStyle = B.L.red ? '#ff3b3b' : '#6fc3ff';
    ctx.fillRect(B.GATE_X * k - 1, 1, 4, h - 2);
    for (let i = 0; i < B.ents.length; i++) {
      const e = B.ents[i];
      if (e.dead || e.hero) continue;
      ctx.fillStyle = e.ally ? '#ffd54f' : e.side === 'A' ? '#a98bff' : e.boss ? '#ff1744' : '#ff7b7b';
      const s = e.boss ? 5 : 3;
      ctx.fillRect(e.x * k - s / 2, h / 2 - s / 2 + (e.z - 0.5) * 4, s, s);
    }
    const hero = B.hero;
    if (hero) {
      ctx.fillStyle = hero.dead ? '#555' : '#ffffff';
      ctx.fillRect(hero.x * k - 2, 1, 4, h - 2);
    }
  }

  /** Retrato estático para menús y botones. */
  function portrait(canvas, art, shadow, opts) {
    const o = opts || {};
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const big = (art.body === 'beast' ? 1.15 : art.body === 'ant' && art.kind !== 'king' ? 1.05 : art.body === 'statue' ? 1.15 :
      (art.height || 1) * 1.08) * (art.helm === 'hat' ? 1.25 : art.helm === 'demonking' ? 1.15 : 1);   // que quepa lo de la cabeza
    let s = (h * dpr * 0.94) / (46 * big);
    if (art.body === 'serpent') {
      // Larga y baja: se ajusta al ancho
      s = Math.min((h * dpr * 0.9) / (40 * 0.72), (w * dpr * 0.96) / (40 * 1.5));
      ctx.translate(canvas.width / 2 + 40 * 0.14 * s, h * dpr * 0.5 + 40 * 0.3 * s);
    } else if (art.body === 'centipede') {
      // Muy largo y bajo: se ajusta al ancho y se centra
      const x0 = 14 - (centSegs(art.kind === 'giant') - 1) * CENT_SEG - 7, x1 = 21;
      s = Math.min((h * dpr * 0.9) / 22, (w * dpr * 0.96) / (x1 - x0));
      ctx.translate(canvas.width / 2 - (x0 + x1) / 2 * s, h * dpr * 0.5 + 10 * s);
    } else if (art.body === 'wyvern') {
      // Es más ancho que alto: se ajusta al ancho y se centra en vertical
      s = Math.min((h * dpr * 0.94) / (46 * 1.08), (w * dpr * 0.98) / (46 * 1.86));
      ctx.translate(canvas.width / 2 + 8 * s, h * dpr * 0.5 + 46 * 0.6 * s);
    } else {
      const nudge = art.body === 'jinwoo' ? 3 * s : art.body === 'human' || art.kind === 'king' ? -2 * s : -4 * s;
      ctx.translate(canvas.width / 2 + nudge, h * dpr * 0.96);
    }
    if (shadow) glow(ctx, 0, -20 * s, 34 * s, '#5b3fd9', 0.35);
    ctx.scale(s, s);
    if (o.locked) ctx.globalAlpha = 0.35;
    // opts.pose permite ver otra postura (p. ej. a mitad de golpe) al revisar dibujos
    drawFigure(ctx, art, shadow, false, o.pose || { walk: 0.6, moving: false, atk: 0, time: 0.3, seed: 2 });
    ctx.globalAlpha = 1;
  }

  return { VIEW_H: VIEW_H, draw: draw, drawMinimap: drawMinimap, portrait: portrait, resetScene: function () { scene = null; } };
})();
