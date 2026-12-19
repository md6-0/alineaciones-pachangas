"use strict";
/* Piezas de interfaz reutilizables: avisos y ventana para confirmar. */

const LOAD_ERROR = "No se pudieron leer los datos guardados en este navegador.";

/** Aviso breve arriba; se cierra solo a los 3,5 s o al tocarlo. */
function toast(msg) {
  const t = $("#toast");
  t.hidden = true; void t.offsetWidth;   // reinicia la animación si ya había uno
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.h); toast.h = setTimeout(() => t.hidden = true, 3500);
}

/** Pregunta en una ventana aparte, encima de lo que haya. Devuelve true solo si se pulsa el botón de la acción
    (Cancelar, Escape o cerrar dan false). peligro: lo que se borra no vuelve, y el botón va en rojo. */
function confirmar(titulo, texto, accion, peligro = false) {
  return new Promise(listo => {
    const d = $("#okdlg"), si = $("#oksi"); let acepta = false;
    $("#oktitle").textContent = titulo; $("#oktext").textContent = texto; $("#oktext").hidden = !texto;
    si.textContent = accion; si.classList.toggle("peligro", peligro);
    si.onclick = () => { acepta = true; d.close(); }; $("#okno").onclick = () => d.close();
    d.onclose = () => listo(acepta);
    d.showModal();
  });
}
/** Antes de deshacer los cambios a mano de la alineación, si los hay. */
const confirmarRetoques = accion => !savedLayout || confirmar("¿Perder los retoques?", "Se deshacen los cambios hechos a mano en la alineación.", accion);

$("#toast").addEventListener("click", () => { $("#toast").hidden = true; });
