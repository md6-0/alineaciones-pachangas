"use strict";
/* Iconos de la app en SVG (en lugar de emojis), dibujados en una rejilla de 24 con trazo de 2. Cada icono es una lista de trazados;
   los que empiezan por «F:» van rellenos. ico() los pinta en HTML; drawIco() en un canvas (imágenes del Rewind). En el HTML fijo,
   <span data-ico="nombre"></span> se rellena al cargar. Los mensajes de texto (WhatsApp) siguen con emojis: ahí no hay SVG. */

const ICONS = {
  ball: ["M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z", "F:M12 8.4l3.4 2.5-1.3 4h-4.2l-1.3-4z", "M12 8.4V3.4M15.4 10.9l4.6-1.5M14.1 14.9l2.9 4M9.9 14.9l-2.9 4M8.6 10.9L4 9.4"],
  shuffle: ["M16 3h5v5", "M4 20L21 3", "M21 16v5h-5", "M15 15l6 6", "M4 4l5 5"],
  search: ["M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14z", "M20 20l-4-4"],
  film: ["M4 10h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z", "M4 10l-.6-3.4 15.8-2.8.6 3.4L4 10", "M8.5 6l1.8 3M13.5 5.1l1.8 3"],
  close: ["M6 6l12 12M18 6L6 18"],
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  chevron: ["M6 9l6 6 6-6"],
  external: ["M14 4h6v6", "M20 4l-9 9", "M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"],
  arrowRight: ["M5 12h14M13 6l6 6-6 6"],
  arrowUp: ["M12 19V5M6 11l6-6 6 6"],
  chart: ["M4 20h16", "M7 16v-5M12 16V6M17 16v-8"],
  trend: ["M3 17l6-6 4 4 8-8", "M15 7h6v6"],
  duel: ["M8 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10z", "F:M16 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10z"],
  trophy: ["M8 4h8v5a4 4 0 0 1-8 0z", "M8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3", "M12 13v4M8 20h8M10 17h4"],
  flag: ["M5 21V4", "M5 4h12l-2.5 4 2.5 4H5"],
  calendar: ["M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z", "M4 10h16M8 3v4M16 3v4"],
  clover: ["M12 4.5a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 1 0 0-6.4z", "M16.3 8.8a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 1 0 0-6.4z", "M12 13.1a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 1 0 0-6.4z", "M7.7 8.8a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 1 0 0-6.4z", "M13.5 18l3 3.5"],
  flame: ["M12 21c-4 0-6.5-2.7-6.5-6.2 0-3.6 3-5.6 3-9.3 2.2 1.1 3.6 3.1 3.6 5.2 1-.5 1.9-1.6 2.1-3.1 2.2 1.9 3.8 4.5 3.8 7.2 0 3.5-2 6.2-6 6.2z"],
  users: ["M9 11a3.5 3.5 0 1 0 0-7a3.5 3.5 0 1 0 0 7z", "M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6", "M16 4.5a3.5 3.5 0 0 1 0 6.5", "M18 14c1.9.8 3 2.9 3 6"],
  swords: ["M4 4l9.5 9.5M4 4v4M4 4h4", "M20 4l-9.5 9.5M20 4v4M20 4h-4", "M7.5 13.5l3 3M13.5 16.5l3-3", "M9 15l-4.5 4.5M15 15l4.5 4.5"],
  zap: ["M13 2L4 14h7l-1 8 9-12h-7z"],
  wave: ["M3 12h4l3-8 4 16 3-8h4"],
  hat: ["M7 15V7a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v8", "M3 15h18v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z", "M7 11h10"],
  receipt: ["M6 3h12v18l-3-2-3 2-3-2-3 2z", "M9 8h6M9 12h6M9 16h3"],
  sparkles: ["F:M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z", "F:M18.5 14l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"],
  pitch: ["M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z", "M5 12h14", "M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z"]
};

/** El icono en SVG para meterlo en HTML (toma el color del texto). */
function ico(name, cls = "") {
  const ps = ICONS[name] || [];
  return `<svg class="ico${cls ? " " + cls : ""}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ps.map(d => d.startsWith("F:")
    ? `<path d="${d.slice(2)}" fill="currentColor" stroke="none"/>` : `<path d="${d}"/>`).join("")}</svg>`;
}

/** El icono en un canvas, centrado en (x, y) y de size px de lado. */
function drawIco(c, name, x, y, size, color) {
  c.save(); c.translate(x - size / 2, y - size / 2); c.scale(size / 24, size / 24);
  c.strokeStyle = c.fillStyle = color; c.lineWidth = 2; c.lineCap = "round"; c.lineJoin = "round";
  (ICONS[name] || []).forEach(d => { if (d.startsWith("F:")) c.fill(new Path2D(d.slice(2))); else c.stroke(new Path2D(d)); });
  c.restore();
}

/** Medalla de los tres primeros puestos (círculo de oro, plata o bronce con el número), en HTML; en canvas, con MEDAL_COLORS (share-scorers.js). */
const medalHTML = n => `<span class="medal m${n}" aria-label="Puesto ${n}">${n}</span>`;

document.querySelectorAll("[data-ico]").forEach(el => { el.innerHTML = ico(el.dataset.ico); });
