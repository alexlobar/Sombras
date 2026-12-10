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
      ctx.fillStyle = '#12141d';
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
      ctx.strokeStyle = P.wood;
      ctx.lineWidth = H * 0.04;
      ctx.beginPath();
      ctx.arc(h.x - r * 0.65, h.y, r, -1.05, 1.05);
      ctx.stroke();
      const tx = h.x - r * 0.65 + Math.cos(-1.05) * r, ty = h.y + Math.sin(-1.05) * r;
      const bx = h.x - r * 0.65 + Math.cos(1.05) * r, by = h.y + Math.sin(1.05) * r;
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
    // cabeza
    const hx = L * (bear ? 0.42 : 0.42), hy = by - L * (bear ? 0.08 : 0.12) + (pose.atk > 0 ? L * 0.05 : 0);
    const hr = L * (bear ? 0.17 : 0.13);
    ctx.fillStyle = P.fur;
    if (bear) {
      ctx.beginPath(); ctx.arc(hx - hr * 0.4, hy - hr * 0.85, hr * 0.32, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(hx + hr * 0.85, hy + hr * 0.25, hr * 0.6, hr * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(hx - hr * 0.5, hy - hr * 0.7);
      ctx.lineTo(hx - hr * 0.1, hy - hr * 2.0);
      ctx.lineTo(hx + hr * 0.4, hy - hr * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(hx + hr * 0.4, hy - hr * 0.45);
      ctx.lineTo(hx + hr * 2.1, hy + hr * 0.15);
      ctx.lineTo(hx + hr * 0.4, hy + hr * 0.7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
    if (P.rim) { ctx.strokeStyle = U.rgba('#8f6bff', 0.6); ctx.lineWidth = 1; ctx.stroke(); }
    if (pose.atk > 0) {
      ctx.fillStyle = P.rim ? '#9fe7ff' : '#f5f5f5';
      ctx.beginPath();
      ctx.moveTo(hx + hr * (bear ? 0.9 : 1.2), hy + hr * 0.25);
      ctx.lineTo(hx + hr * (bear ? 1.05 : 1.4), hy + hr * 0.6);
      ctx.lineTo(hx + hr * (bear ? 1.2 : 1.6), hy + hr * 0.25);
      ctx.fill();
    }
    const ex = hx + hr * 0.45, ey = hy - hr * 0.25;
    ctx.fillStyle = P.eye;
    ctx.beginPath(); ctx.arc(ex, ey, Math.max(0.9, hr * 0.16), 0, Math.PI * 2); ctx.fill();
    glow(ctx, ex, ey, hr * 1.2, P.eye, P.rim ? 0.9 : 0.6);
    ctx.restore();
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

  /** Dibuja una figura en (0,0) = sus pies, mirando a +x. */
  function drawFigure(ctx, art, shadow, hurt, pose) {
    const P = palette(art, shadow, hurt);
    if (art.body === 'beast') drawBeast(ctx, art, P, pose);
    else if (art.body === 'ant') drawAnt(ctx, art, P, pose);
    else drawHuman(ctx, art, P, pose);
  }

  function drawEntity(ctx, e, B, time) {
    const fy = B.LANE_Y + e.z * B.DEPTH;
    let alpha = 1, rot = 0;
    if (e.dead) {
      const k = Math.min(1, e.deadT / 0.4);
      rot = -k * 1.4;
      if (e.side === 'A') alpha = Math.max(0, 1 - e.deadT / 0.9);
      else if (e.corpseT > 0) alpha = Math.min(0.85, e.corpseT / 1.5);
      else alpha = Math.max(0, 1 - (e.deadT - 0.4) / 0.8);
      if (alpha <= 0.01) return;
    }
    const s = e.size;
    // sombra en el suelo
    ctx.globalAlpha = alpha;
    ctx.fillStyle = e.shadow ? 'rgba(110,70,255,0.28)' : 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(e.x, fy + 1, e.r * 1.25, 3.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    if (e.shadow && !e.dead) glow(ctx, e.x, fy - 18 * s, 26 * s, '#5b3fd9', 0.18);
    if (e.boss && !e.dead) glow(ctx, e.x, fy - 26 * s, 46 * s, e.frenzy ? '#ff1744' : '#ff5252', 0.16 + Math.sin(time * 4) * 0.05);
    if (e.vulnT > 0 && !e.dead) glow(ctx, e.x, fy - 18 * s, 22 * s, '#ff1744', 0.25);

    ctx.save();
    let rising = 0;
    if (e.riseT > 0) {
      rising = Math.min(1, e.riseT / 0.5);
      ctx.beginPath();
      ctx.rect(e.x - 80, fy - 200, 160, 202);
      ctx.clip();
    }
    ctx.translate(e.x, fy + rising * 46 * s);
    ctx.scale(e.dir * s, s);
    if (rot) ctx.rotate(rot);
    const pose = { walk: e.walk, moving: e.moving && !e.dead, atk: e.dead ? 0 : e.atkAnim, alt: e.alt, time: time, seed: e.id };
    drawFigure(ctx, e.art, e.shadow, e.hurt > 0.5 && !e.dead, pose);
    ctx.restore();

    // cadáver que se puede alzar: unas volutas moradas
    if (e.dead && e.side === 'E' && e.corpseT > 0 && !e.boss && B.skills.indexOf('levantate') >= 0) {
      glow(ctx, e.x - e.dir * 10 * s, fy - 6, 14 + Math.sin(time * 5 + e.id) * 3, '#7c4dff', 0.45 * alpha);
    }
    ctx.globalAlpha = 1;

    // barra de vida
    if (!e.dead && !e.hero && e.hp < e.maxHp && !e.boss) {
      const w = 22 * Math.min(1.6, s), y = fy - 52 * s - (e.art.body === 'human' ? 0 : -10 * s);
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

    const list = B.ents.slice().sort(function (a, b) { return (a.dead === b.dead ? a.z - b.z : a.dead ? -1 : 1); });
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
      ctx.fillStyle = e.side === 'A' ? '#a98bff' : e.boss ? '#ff1744' : '#ff7b7b';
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
    const big = art.body === 'beast' ? 1.15 : art.body === 'ant' && art.kind !== 'king' ? 1.05 : (art.height || 1) * 1.08;
    const s = (h * dpr * 0.94) / (46 * big);
    ctx.translate(canvas.width / 2 - (art.body === 'human' || art.kind === 'king' ? 2 * s : 4 * s), h * dpr * 0.96);
    if (shadow) glow(ctx, 0, -20 * s, 34 * s, '#5b3fd9', 0.35);
    ctx.scale(s, s);
    if (o.locked) ctx.globalAlpha = 0.35;
    drawFigure(ctx, art, shadow, false, { walk: 0.6, moving: false, atk: 0, time: 0.3, seed: 2 });
    ctx.globalAlpha = 1;
  }

  return { VIEW_H: VIEW_H, draw: draw, drawMinimap: drawMinimap, portrait: portrait, resetScene: function () { scene = null; } };
})();
