"use strict";
/* Pestaña Jugadores, para quien organiza: dos listas, fijos y wildcards, con tabla editable (nombre y posiciones), añadir (en una ventana), quitar y pasar de una lista a otra. Quien solo ve tiene una tabla con partidos, goles y G/E/P de cada uno (attendance.js).
   Cada cambio se guarda al salir de la casilla y llega a la pizarra con el aviso de db. */

function playerRowHTML(p) {
  return `<div class="plrow" data-id="${esc(p.id)}">
      <input type="text" data-f="name" value="${esc(p.n)}" maxlength="25" aria-label="Nombre">
      <button type="button" class="del" data-del aria-label="Quitar a ${esc(p.n)}">Quitar</button>
      <div class="prow2"><div class="posb">${POSITIONS.map(r => `<button type="button" data-pos="${r}" aria-pressed="${p.pos.includes(r)}">${r}</button>`).join("")}</div>
        <button type="button" class="pmore" data-more aria-expanded="false" aria-label="Más opciones de ${esc(p.n)}">⋯</button>
        <button type="button" class="pmove" data-kind>${p.wild ? "A fijos" : "A wildcards"}</button></div>
    </div>`;
}

/** Una lista (fijos o wildcards) como carpeta con pestaña verde. */
function groupHTML(title, list, empty, sub) {
  return `<section class="plgroup ftab" data-subsec="${sub}"><h2>${title} <small>${list.length}</small></h2>${list.length ? `<div class="plrows">${list.map(playerRowHTML).join("")}</div>` : `<p class="hint">${empty}</p>`}</section>`;
}

function renderPlayers() {
  const box = $("#plist");
  renderAttendance();
  if (!canEdit()) { box.innerHTML = ""; return; }   // solo para quien organiza
  if (!loaded) { box.innerHTML = `<p class="hint">${failed ? LOAD_ERROR : "Cargando jugadores…"}</p>`; return; }
  // Mientras se escribe en una casilla no se repinta la tabla (perdería el foco)
  const ae = document.activeElement;
  if (box.contains(ae) && ae.tagName === "INPUT") return;
  if (!P.length) { box.innerHTML = emptyHTML("Todavía no hay jugadores."); return; }
  const all = P, abiertas = new Set([...box.querySelectorAll(".plrow.open")].map(x => x.dataset.id));   // el ⋯ que estuviera abierto sigue abierto
  box.innerHTML = groupHTML("Fijos", all.filter(p => !p.wild), "Sin fijos.", "fijos")
    + groupHTML("Wildcards", all.filter(p => p.wild), "Sin wildcards.", "wild");
  box.querySelectorAll(".plrow").forEach(x => { if (abiertas.has(x.dataset.id)) { x.classList.add("open"); x.querySelector("[data-more]").setAttribute("aria-expanded", "true"); } });
}

/** Guarda un cambio y, si falla, avisa y vuelve a pintar la tabla con lo guardado. */
function savePlayer(id, patch) {
  updatePlayer(id, patch).catch(e => {
    toast(e && e.code === "invalid_argument" ? "No tienes permiso para editar jugadores." : "No se pudo guardar el cambio. Vuelve a intentarlo.");
    renderPlayers();
  });
}

const plist = $("#plist");
plist.addEventListener("change", e => {
  const inp = e.target.closest("input"); if (!inp) return;
  const id = inp.closest(".plrow").dataset.id, p = BY[id], f = inp.dataset.f; if (!p) return;
  if (f === "name") {
    const v = inp.value.trim(); if (!v) { inp.value = p.n; return; }
    if (v !== p.n) savePlayer(id, { name: v });
  }
});
// Al salir de la tabla, se repinta (por si cambió el orden)
plist.addEventListener("focusout", () => {
  setTimeout(() => { if (!plist.contains(document.activeElement)) renderPlayers(); }, 50);
});
plist.addEventListener("click", async e => {
  const tr = e.target.closest(".plrow"); if (!tr) return;
  const p = BY[tr.dataset.id]; if (!p) return;
  const more = e.target.closest("[data-more]");
  if (more) { more.setAttribute("aria-expanded", tr.classList.toggle("open")); return; }
  const pb = e.target.closest("[data-pos]");
  if (pb) { savePlayer(p.id, { pos: toggledPositions(p, pb.dataset.pos) }); return; }
  const mv = e.target.closest("[data-kind]");
  if (mv) { tr.classList.remove("open"); savePlayer(p.id, { kind: p.wild ? "fijo" : "wild" }); toast(`${p.n} pasa a ${p.wild ? "fijos" : "wildcards"}.`); return; }
  const del = e.target.closest("[data-del]");
  if (del && await confirmar(`¿Quitar a ${p.n}?`, "Deja de estar en la plantilla.", "Quitar", true)) removePlayer(p.id).catch(() => toast("No se pudo quitar al jugador."));
});

/* Añadir jugador: en una ventana, para que la pestaña quede limpia (la lista propuesta es la que se está viendo) */
$("#addopen").addEventListener("click", () => { $("#adddlg").showModal(); $("#newname").focus(); });
$("#addcancel").addEventListener("click", () => $("#adddlg").close());
$("#adddlg").addEventListener("close", () => { $("#newname").value = ""; });
$("#addform").addEventListener("submit", e => {
  e.preventDefault();
  const inp = $("#newname"), name = inp.value.trim();
  if (!name) { inp.focus(); return; }
  const wild = $("#newkind").value === "wild";
  addPlayer(name, wild)
    .then(() => { $("#adddlg").close(); toast(`${name} añadido a ${wild ? "wildcards" : "fijos"}.`); })
    .catch(e => toast(e && e.code === "quota_exceeded" ? "No caben más jugadores." : "No se pudo añadir el jugador."));
});

