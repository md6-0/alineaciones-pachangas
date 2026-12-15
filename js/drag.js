"use strict";
/* Arrastrar imanes con el dedo o el ratón: al campo (salta al hueco más cercano) o a un banquillo.
   Un toque sin mover (menos de 4 px) no hace nada. Con el imán cerca del borde de arriba o del de abajo (encima del menú),
   la página se desplaza sola, más rápido cuanto más cerca del borde, para llegar al otro equipo. */

let drag = null;

function startDrag(e) {
  const c = e.target.closest(".mag"); if (!c || e.button > 0 || !canEdit()) return;
  e.preventDefault();
  drag = { el: c, n: c.dataset.n, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, moved: false };
  try { c.setPointerCapture(e.pointerId); } catch {}
}

/** Campo o banquillo bajo el dedo. */
function dropTarget(e) {
  const el = document.elementFromPoint(e.clientX, e.clientY);
  return el ? el.closest(".board,.bench") : null;
}
const clearOver = () => $$(".over").forEach(x => x.classList.remove("over"));
function markOver(x, y) { clearOver(); const t = dropTarget({ clientX: x, clientY: y }); if (t) t.classList.add("over"); }

/* Desplazamiento solo mientras se arrastra cerca de un borde */
const EDGE = 90, MAX_SPEED = 16;   // px desde el borde en los que empieza a moverse; px por fotograma como mucho
let autoScroll = 0;
function edgeSpeed(y) {
  const nav = $(".tabs"), r = nav && getComputedStyle(nav).position === "fixed" ? nav.getBoundingClientRect() : null;
  const bottom = r ? Math.min(innerHeight, r.top) : innerHeight;   // en móvil, el borde de abajo es el menú flotante
  if (y < EDGE) return -MAX_SPEED * Math.min(1, (EDGE - y) / EDGE);
  if (y > bottom - EDGE) return MAX_SPEED * Math.min(1, (y - (bottom - EDGE)) / EDGE);
  return 0;
}
function scrollStep() {
  autoScroll = 0;
  if (!drag || !drag.moved) return;
  const v = edgeSpeed(drag.y); if (!v) return;
  const before = scrollY; scrollBy(0, v);
  if (scrollY !== before) markOver(drag.x, drag.y);   // lo que queda bajo el dedo cambia al desplazarse
  autoScroll = requestAnimationFrame(scrollStep);
}

function moveDrag(e) {
  if (!drag) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return;
  if (!drag.moved) { drag.moved = true; drag.el.classList.add("dragging"); }
  drag.x = e.clientX; drag.y = e.clientY;
  drag.el.style.left = e.clientX + "px"; drag.el.style.top = e.clientY + "px";
  markOver(e.clientX, e.clientY);
  if (!autoScroll && edgeSpeed(e.clientY)) autoScroll = requestAnimationFrame(scrollStep);
}

function endDrag(e) {
  if (!drag) return;
  const d = drag; drag = null;
  cancelAnimationFrame(autoScroll); autoScroll = 0;
  clearOver();
  if (d.moved && layout[d.n]) {
    const t = dropTarget(e);
    if (t && t.classList.contains("board")) {
      const r = t.getBoundingClientRect();
      dropOnPitch(d.n, (e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100, pitch().h / pitch().w);
    } else if (t) dropOnBench(d.n, t.dataset.team);
    if (t) keepBoard().catch(() => toast("No se pudo guardar la alineación."));   // la ven todos
  }
  render();
}

$("#board").addEventListener("pointerdown", startDrag);
$("#teams").addEventListener("pointerdown", startDrag);
document.addEventListener("pointermove", moveDrag);
document.addEventListener("pointerup", endDrag);
document.addEventListener("pointercancel", endDrag);
