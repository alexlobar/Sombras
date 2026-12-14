/* ============================================================
   utils.js — Utilidades puras y LA VERSIÓN del juego.
   No conoce el estado ni toca localStorage.
   ============================================================ */
window.ES = window.ES || {};
ES.utils = (function () {
  'use strict';

  // Fuente de verdad de la versión. Tiene que coincidir con CACHE en sw.js
  // y con data-build en index.html (si no, el móvil puede mezclar archivos).
  const VERSION = '0.2.0';
  const BUILD_DATE = '2026-12-14';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function easeOut(t) { return 1 - (1 - t) * (1 - t); }

  // Generador con semilla (mulberry32): cada Puerta genera siempre las mismas
  // oleadas, así se puede repetir un nivel y comparar mejoras.
  function seeded(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Elige de una lista [[valor, peso], …] usando rnd() en [0,1). */
  function weighted(list, rnd) {
    let total = 0;
    for (let i = 0; i < list.length; i++) total += list[i][1];
    let r = rnd() * total;
    for (let i = 0; i < list.length; i++) {
      r -= list[i][1];
      if (r <= 0) return list[i][0];
    }
    return list[list.length - 1][0];
  }

  function fmt(n) { return Math.floor(n).toLocaleString('es-ES'); }

  /** "#rrggbb" + "#rrggbb" mezclados al t (0..1) → "rgb(…)". */
  function mix(c1, c2, t) {
    const a = hex(c1), b = hex(c2);
    return 'rgb(' + Math.round(lerp(a[0], b[0], t)) + ',' + Math.round(lerp(a[1], b[1], t)) + ',' +
      Math.round(lerp(a[2], b[2], t)) + ')';
  }
  const hexCache = {};
  function hex(c) {
    if (hexCache[c]) return hexCache[c];
    const s = c.replace('#', '');
    const v = [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
    hexCache[c] = v;
    return v;
  }
  function rgba(c, a) { const v = hex(c); return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + a + ')'; }

  /**
   * Crea un nodo del DOM. Los textos van siempre con textContent, nunca con
   * innerHTML, para que ningún dato pueda inyectar HTML.
   */
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k === 'style') node.style.cssText = v;
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else if (v === true) node.setAttribute(k, '');
        else node.setAttribute(k, v);
      }
    }
    if (children != null) {
      (Array.isArray(children) ? children : [children]).forEach(function (c) {
        if (c == null || c === false) return;
        node.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
      });
    }
    return node;
  }

  /** Icono SVG de línea (las rutas son nuestras, no vienen de datos del usuario). */
  function icon(name, size) {
    const s = size || 22;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', s);
    svg.setAttribute('height', s);
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    (ICONS[name] || ICONS.dot).forEach(function (d) {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    });
    return svg;
  }
  const ICONS = {
    dot: ['M12 12h.01'],
    back: ['M15 18l-6-6 6-6'],
    left: ['M15 5l-8 7 8 7z'],
    right: ['M9 5l8 7-8 7z'],
    pause: ['M8 5v14', 'M16 5v14'],
    play: ['M7 4l13 8-13 8z'],
    gear: ['M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'],
    fast: ['M4 5l8 7-8 7z', 'M12 5l8 7-8 7z'],
    gate: ['M12 2c4 0 6 4.5 6 10s-2 10-6 10-6-4.5-6-10 2-10 6-10z', 'M12 6c2 0 3 2.7 3 6s-1 6-3 6-3-2.7-3-6 1-6 3-6z'],
    user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 21c1-4 4-6 8-6s7 2 8 6'],
    army: ['M7 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M17 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M2 20c.6-3 2.5-5 5-5s4.4 2 5 5', 'M12 20c.6-3 2.5-5 5-5s4.4 2 5 5'],
    lock: ['M6 11h12v10H6z', 'M8 11V7a4 4 0 1 1 8 0v4'],
    star: ['M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z'],
    plus: ['M12 5v14', 'M5 12h14'],
    install: ['M12 3v12', 'M7 10l5 5 5-5', 'M5 21h14'],
    dash: ['M3 12h11', 'M10 7l5 5-5 5', 'M17 5v14', 'M21 8v8'],
    daggers: ['M5 19L16 8', 'M16 8l3-4-4 3', 'M8 22l-3-3', 'M11 19l-8-8', 'M11 19l3 1-1-3'],
    arise: ['M12 3v9', 'M8 7l4-4 4 4', 'M5 21c0-4 3-7 7-7s7 3 7 7', 'M9 17h.01', 'M15 17h.01'],
    eye: ['M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
    swap: ['M4 7h13', 'M14 3l4 4-4 4', 'M20 17H7', 'M10 13l-4 4 4 4'],
    throw: ['M10 14L20 4', 'M20 4l-.7 3.7-3-3z', 'M7.5 11.5l5 5', 'M10 14l-3.5 3.5', 'M2.5 11h3', 'M3.5 15.5h2', 'M5.5 20h2'],
    orb: ['M12 18a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z', 'M8.8 10.5a3.4 3.4 0 0 1 3.2-2.6', 'M7.5 21h9', 'M9.5 18.2l-.8 2.8', 'M14.5 18.2l.8 2.8'],
    hand: ['M7 11V5a1.5 1.5 0 0 1 3 0v5', 'M10 10V3.5a1.5 1.5 0 0 1 3 0V10', 'M13 10V5a1.5 1.5 0 0 1 3 0v6', 'M16 11V8a1.5 1.5 0 0 1 3 0v6c0 4-3 7-7 7s-6-2-7.5-5L3 12.5a1.5 1.5 0 0 1 2.5-1.5L7 13'],
    sound: ['M11 5L6 9H2v6h4l5 4z', 'M15.5 8.5a5 5 0 0 1 0 7', 'M19 5a10 10 0 0 1 0 14'],
    close: ['M6 6l12 12', 'M18 6L6 18'],
    check: ['M5 12l5 5 9-10'],
    crown: ['M3 18h18', 'M3 18l2-11 5 5 2-7 2 7 5-5 2 11'],
    fist: ['M6 10.5a2 2 0 0 1 2-2h8.5a2 2 0 0 1 2 2V15a5.5 5.5 0 0 1-5.5 5.5H11A5 5 0 0 1 6 15.5z', 'M10 8.5v3.5', 'M13.5 8.5v3.5', 'M6 13.5h3.5a1.8 1.8 0 0 0 0-3.6H8'],
    slashes: ['M5 20L20 5', 'M4 13l9-9', 'M11 20l9-9'],
    flask: ['M9 3h6', 'M10 3v5.5L5 18.5A2 2 0 0 0 6.8 21.5h10.4a2 2 0 0 0 1.8-3L14 8.5V3', 'M7.5 15h9'],
    bag: ['M5 8h14l-1.2 13H6.2z', 'M9 8V6.5a3 3 0 0 1 6 0V8'],
    auto: ['M4.5 12a7.5 7.5 0 0 1 13-5.1', 'M18 3.5v4h-4', 'M19.5 12a7.5 7.5 0 0 1-13 5.1', 'M6 20.5v-4h4'],
    medal: ['M8 3l4 6 4-6', 'M12 21a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11z', 'M12 13.5v4'],
    music: ['M9 18V5.5l11-2V16', 'M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', 'M20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'],
    armor: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', 'M12 7v10'],
    ring: ['M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12z', 'M9.5 9.5L12 4l2.5 5.5'],
    amulet: ['M6 3c0 5 2.7 8 6 8s6-3 6-8', 'M12 11v2', 'M12 21l-3-4 3-4 3 4z'],
    book: ['M12 6.5C9.5 4.6 6 4.2 2.5 5v14c3.5-.8 7-.4 9.5 1.5 2.5-1.9 6-2.3 9.5-1.5V5c-3.5-.8-7-.4-9.5 1.5z', 'M12 6.5v14']
  };

  function $(id) { return document.getElementById(id); }
  function isTouch() { try { return matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } }

  return {
    VERSION: VERSION, BUILD_DATE: BUILD_DATE,
    clamp: clamp, lerp: lerp, rand: rand, easeOut: easeOut, seeded: seeded, weighted: weighted,
    fmt: fmt, mix: mix, rgba: rgba, el: el, icon: icon, $: $, isTouch: isTouch
  };
})();
