"use strict";
/* Pestaña Partido: arriba la lista de apuntados, debajo la pizarra con los imanes y los dos equipos con su banquillo.
   Todos la ven; solo quien organiza elige día y hora, apunta y quita jugadores, vacía la lista, retoca la alineación
   y, después de jugar, pulsa «Partido jugado». El arrastre está en drag.js y Compartir en share.js. */

/** Ancho que puede ocupar cada nombre sin pisar a los de su línea: los cortos dejan sitio a los largos.
    L: [{ x, y, w }] (centro, altura y ancho que pide); ancho: el del campo. Devuelve el máximo de cada uno. */
function anchosNombres(L, ancho, sep = 3) {
  return L.map(a => {
    let max = 2 * Math.min(a.x, ancho - a.x) + 2 * sep;   // puede llegar al borde del campo
    L.forEach(b => {
      const dx = Math.abs(a.x - b.x) - sep; if (b === a || Math.abs(a.y - b.y) > ancho * .03) return;
      max = Math.min(max, 2 * dx - Math.min(b.w, dx));
    });
    return max;
  });
}
const LETRA_MIN = .8;   // un nombre largo encoge la letra hasta aquí; si ni así cabe, acaba en «…»

/** Ajusta los nombres del campo al sitio que tienen. Con el campo escondido no hace nada: se repite al enseñarlo. */
function ajustarNombres() {
  const board = $("#board"), ancho = board.clientWidth; if (!ancho) return;
  const labs = [...board.querySelectorAll(".mag:not(.dragging) .lab")];
  labs.forEach(e => { e.style.maxWidth = "none"; e.style.fontSize = ""; });
  const L = labs.map(e => { const m = e.parentElement.style; return { x: parseFloat(m.left) / 100 * ancho, y: parseFloat(m.top) / 100 * board.clientHeight, w: e.offsetWidth + 1 }; });
  const max = anchosNombres(L, ancho), px = labs.map(e => parseFloat(getComputedStyle(e).fontSize));
  labs.forEach((e, i) => {
    if (L[i].w > max[i]) e.style.fontSize = px[i] * Math.max(LETRA_MIN, max[i] / L[i].w * .97) + "px";
    e.style.maxWidth = max[i] + "px";
  });
}
new ResizeObserver(ajustarNombres).observe($("#board"));
document.fonts.ready.then(ajustarNombres);

/** Lo que lleva el imán: el número si el nombre acaba en uno («Jugador 12» → 12), las iniciales de las dos
    primeras palabras («Juan Pérez» → JP) o las dos primeras letras («Mario» → MA). */
function initials(name) {
  const w = name.replace(/\([^)]*\)?/g, "").trim().split(/\s+/).filter(Boolean);
  if (!w.length) return "?";
  if (w.length > 1 && /^\d{1,2}$/.test(w[w.length - 1])) return w[w.length - 1];
  return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase();
}

const byName = (a, b) => a.n.localeCompare(b.n, "es", { sensitivity: "base" });
const posTags = p => POSITIONS.filter(r => p.pos.includes(r));

/* ---------- Lista de apuntados ---------- */

function renderSignups() {
  const need = NEED[st.mode] || 16, ids = signupIds();
  const c = $("#count");
  c.innerHTML = signupsLoaded ? `<b>${ids.length}</b> de ${need}` : "";
  c.classList.toggle("full", signupsLoaded && ids.length >= need);
  $("#slist").innerHTML = ids.map((id, i) => {
    const p = BY[id];   // sin las posiciones: ya salen en los imanes, y así caben los nombres en el móvil
    return `<li class="${i >= need ? "extra" : ""}"><span class="sn">${i + 1}.</span><span class="sname">${esc(p.n)}</span>`
      + `${canEdit() ? `<button type="button" class="sdel" data-sdel="${esc(id)}" aria-label="Quitar a ${esc(p.n)} de la lista">${ico("close")}</button>` : ""}</li>`;
  }).join("") || `<li class="sempty">${!signupsLoaded ? "Cargando la lista…" : "Todavía no se ha apuntado nadie."}</li>`;
  if (canEdit()) {
    const free = [...P].filter(p => !isSignedUp(p.id)).sort(byName);
    const opt = p => `<option value="${esc(p.id)}">${esc(p.n)}</option>`, wild = free.filter(p => p.wild);
    // Con wildcards, el desplegable los separa de los fijos
    $("#saddsel").innerHTML = `<option value="">${free.length ? "Apuntar a…" : "Están todos apuntados"}</option>`
      + (wild.length ? `<optgroup label="Fijos">${free.filter(p => !p.wild).map(opt).join("")}</optgroup><optgroup label="Wildcards">${wild.map(opt).join("")}</optgroup>` : free.map(opt).join(""));
  }
}

/* ---------- Pizarra y equipos ---------- */

function magHTML(id) {
  const L = layout[id], p = BY[id];
  const style = L.zone === "pitch" ? ` style="left:${L.x}%;top:${L.y}%"` : "";
  const tags = posTags(p);
  const tagHTML = tags.length ? `<span class="ptags">${tags.map(r => `<i class="pt-${r}" title="${r}">${r[0]}</i>`).join("")}</span>` : "";
  return `<div class="mag ${L.team}" data-n="${esc(id)}"${style}><span class="disc">${esc(initials(p.n))}${L.zone === "pitch" ? tagHTML : ""}</span><span class="lab">${esc(p.n)}</span>${L.zone === "pitch" ? "" : tagHTML}</div>`;
}

const slotsHTML = team => freeSlots(team).map(s => `<div class="slot" style="left:${s.x}%;top:${s.y}%">${s.role === "GK" ? "POR" : s.role}</div>`).join("");

/** Arriba de los equipos (solo quien organiza): cómo se han hecho y, si están retocados a mano o mezclados, rehacerlos. */
function teamToolsHTML() {
  if (!canEdit()) return "";
  const note = savedLayout ? "Retocada a mano" : shuffleSeed ? "Mezclados" : "";
  return `<div class="ttools edit-only">${note ? `<span>${note}</span>` : ""}<span class="tbtns"><button type="button" class="btn ghost" id="shuffleteams">${ico("shuffle")} Mezclar equipos</button>`
    + `${savedLayout || shuffleSeed ? '<button type="button" class="btn ghost" id="autoteams">Rehacer equipos</button>' : ""}</span>`
    + `<button type="button" class="btn ghost" id="simteams">${ico("search")} Comparar con partidos jugados</button></div>`;
}

function teamHTML(team) {
  const bench = benchIds(team);
  return `<section class="sec team ${team}">
    <div class="thead">
      <div class="tname"><span class="sw ${team}"></span>${TEAMS[team]}</div>
    </div>
    <p class="tsub">${pitchIds(team).length} en el campo</p>
    <div class="bench" data-team="${team}">${bench.length ? bench.map(magHTML).join("") : `<span class="empty">Banquillo vacío</span>`}</div>
  </section>`;
}

function renderLineup() {
  renderSignups();
  const board = $("#board");
  board.style.aspectRatio = `${pitch().w}/${pitch().h}`; board.classList.toggle("f11", st.mode === "11");
  if (!loaded || !signupsLoaded) {
    board.innerHTML = pitch().svg + `<div class="loading">${failed ? LOAD_ERROR : "Cargando jugadores…"}</div>`;
    $("#teams").innerHTML = "";
    return;
  }
  board.innerHTML = pitch().svg + `<span class="tag tag-top">Oscuro</span><span class="tag tag-bot">Blanco</span>`
    + slotsHTML("D") + slotsHTML("W") + pitchIds().map(magHTML).join("");
  ajustarNombres();
  const empty = !P.length ? (canEdit() ? "Todavía no hay jugadores. Añádelos en la pestaña Jugadores o restaura una copia en Admin → Ajustes." : "Todavía no hay jugadores.")
    : "La alineación aparecerá cuando se apunten al menos dos jugadores.";
  $("#teams").innerHTML = hasLineup() ? teamToolsHTML() + teamHTML("D") + teamHTML("W") : `<section class="sec"><p class="status">${empty}</p></section>`;
}

/* ---------- Acciones ---------- */

const listFail = e => toast(e && e.code === "invalid_argument" ? "No tienes permiso para cambiar la lista." : "No se pudo guardar el cambio en la lista.");

// Quien organiza: apuntar, quitar y vaciar la lista
$("#saddform").addEventListener("submit", e => {
  e.preventDefault();
  const id = $("#saddsel").value; if (!id) return;
  signUp(id).catch(listFail);
});
$("#slist").addEventListener("click", e => {
  const b = e.target.closest("[data-sdel]"); if (!b) return;
  signOff(b.dataset.sdel).catch(listFail);
});
$("#clearlist").addEventListener("click", async () => {
  const n = Object.keys(signups).length;
  if (!n) { toast("La lista ya está vacía."); return; }
  if (!await confirmar("¿Vaciar la lista?", n === 1 ? "Se quita al único apuntado." : `Se quitan los ${n} apuntados.`, "Vaciar", true)) return;
  clearSignups().then(() => toast("Lista vacía: lista para el próximo partido.")).catch(listFail);
});

// Rehacer los equipos (el mejor reparto por posiciones), o mezclarlos (los dos deshacen los retoques a mano, y piden confirmación si los hay)
$("#teams").addEventListener("click", async e => {
  const sh = e.target.closest("#shuffleteams");
  if (sh) {
    if (!await confirmarRetoques("Mezclar")) return;
    shuffleTeams().then(msg => { toast(msg); render(); }, () => toast("No se pudieron guardar los equipos."));
    return;
  }
  if (!e.target.closest("#autoteams") || !await confirmarRetoques("Rehacer")) return;
  autoTeams().then(() => toast("Equipos rehechos por posiciones."), () => toast("No se pudieron guardar los equipos."));
  render();
});

/* ---------- Partidos parecidos (similar.js): con esta gente, qué partidos se parecen más, cómo acabaron y equipos como los de uno ---------- */

const nameOfId = id => (BY[id] && BY[id].n) || id;
function closeness(m) {
  const w = m.score.W, d = m.score.D, diff = Math.abs(w - d);
  const tag = diff === 0 ? "Empate" : diff === 1 ? "Ajustado" : diff <= 3 ? `Por ${diff}` : `Desequilibrado: por ${diff}`;
  return `<span class="simtag${diff >= 4 ? " bad" : diff <= 1 ? " good" : ""}">${tag}</span>`;
}
function simHTML(x, now) {
  const m = x.m, side = t => (m[t] || []).slice().sort((a, b) => now.has(b.id) - now.has(a.id)).map(p => `<span class="${now.has(p.id) ? "here" : "gone"}">${esc(nameOfId(p.id) || p.name)}</span>`).join("");
  return `<article class="simm">
    <header><b>${esc(fmtDate(m.date || m.id))}</b><span>${x.both} de ${x.total} están apuntados</span></header>
    <p class="simres">Blanco ${m.score.W} – ${m.score.D} Oscuro ${closeness(m)}</p>
    <p class="simteam"><span class="sw W"></span><span class="simnames">${side("W")}</span></p>
    <p class="simteam"><span class="sw D"></span><span class="simnames">${side("D")}</span></p>
    ${x.missing.length ? `<p class="simteam simmiss"><span class="simlbl">Apuntados que no jugaron ese día (empiezan en el banquillo)</span><span class="simnames">${x.missing.map(id => `<span class="miss">${esc(nameOfId(id))}</span>`).join("")}</span></p>` : ""}
    <button type="button" class="btn" data-simuse="${esc(m.id)}">Hacer equipos así</button>
  </article>`;
}
function openSimilar() {
  const ids = signupIds(), now = new Set(ids), list = similarMatches(ids);
  $("#simintro").textContent = ids.length < 4 ? "Apunta al menos a 4 personas para comparar."
    : list.length ? "En verde, los que están apuntados. En naranja, los apuntados que no jugaron ese día."
    : "No hay partidos con resultado en los que coincida al menos la mitad de esta lista.";
  $("#simlist").innerHTML = ids.length < 4 ? "" : list.map(x => simHTML(x, now)).join("");
  $("#simdlg").showModal();
}
$("#teams").addEventListener("click", e => { if (e.target.closest("#simteams")) openSimilar(); });
$("#simlist").addEventListener("click", async e => {
  const b = e.target.closest("[data-simuse]"), m = b && matchById(b.dataset.simuse); if (!m) return;
  if (!await confirmarRetoques("Cambiar")) return;
  useTeamsLike(m).then(() => toast(`Equipos como los del ${fmtDateShort(m.date || m.id)}.`), () => toast("No se pudieron guardar los equipos."));
  $("#simdlg").close(); render();
});

// Partido jugado: guarda la alineación en el historial, vacía la lista y lleva al historial para apuntar el resultado.
// Pide confirmación (y avisa si ya había un partido guardado ese día, que se reemplaza).
$("#fix").addEventListener("click", async e => {
  const btn = e.currentTarget;
  if (!hasLineup()) { toast("Necesitas al menos dos apuntados para guardar el partido."); return; }
  const otro = matchOfDay();
  if (!await confirmar(otro ? "¿Reemplazar el partido?" : "¿Guardar el partido?", (otro ? "Ya hay uno guardado de ese día y se sustituye por este. " : "") + "La lista de apuntados se vacía.", otro ? "Reemplazar" : "Guardar", !!otro)) return;
  btn.disabled = true;
  try {
    await saveLineup();
    try { await clearSignups(); } catch { toast("Partido guardado, pero no se pudo vaciar la lista."); btn.disabled = false; return; }
    st.tab = "hist"; save(); showTab(); renderHistory();
    toast("Partido guardado: apunta el resultado y los goles. La lista ya está vacía para el próximo.");
  } catch (err) { toast(err && err.code === "quota_exceeded" ? "No caben más partidos en el historial." : "No se pudo guardar el partido."); }
  btn.disabled = false;
});
