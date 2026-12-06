"use strict";
/* Asistencia (solo quien organiza, al pie de la pestaña Jugadores; quien solo ve tiene ahí una tabla con sus números): a cuántos partidos del historial ha ido cada jugador,
   en qué porcentaje, y si ha venido a los últimos. Cuenta cualquier partido guardado, tenga o no resultado. */

let attRange = "all";   // "all": todo el historial; "10": los últimos 10 partidos
const ATT_DOTS = 6;

/** Asistencia de cada jugador de la plantilla (más a menos), sobre los partidos del rango. */
function computeAttendance(list, range) {
  const ms = (range === "10" ? list.slice(0, 10) : list);   // list viene del más reciente al más antiguo
  const played = ms.map(m => new Set([...(Array.isArray(m.W) ? m.W : []), ...(Array.isArray(m.D) ? m.D : [])].map(p => p.id)));
  const rows = P.map(p => {
    const n = played.filter(s => s.has(p.id)).length;
    const lastIdx = played.findIndex(s => s.has(p.id));
    return { id: p.id, name: p.n, wild: p.wild, n, pct: ms.length ? n / ms.length : 0,
      last: lastIdx >= 0 ? String(ms[lastIdx].date || ms[lastIdx].id).slice(0, 10) : null,
      dots: played.slice(0, ATT_DOTS).map(s => s.has(p.id)).reverse() };   // de más antiguo a más reciente
  });
  rows.sort((a, b) => b.n - a.n || (a.last && b.last ? b.last.localeCompare(a.last) : 0) || a.name.localeCompare(b.name, "es"));
  return { total: ms.length, rows };
}

/** Quien solo ve: la plantilla con partidos jugados, goles y G/E/P, de quien más partidos lleva a quien menos
   (a igualdad, más goles; luego el nombre). Las mismas cuentas que la pestaña Stats. */
function squadStatsHTML() {
  const { all, withResult } = computeStats(matches), by = Object.fromEntries(all.map(r => [r.id, r]));
  const rows = P.filter(p => !statsSkipOnce() || by[p.id]).map(p => Object.assign({ g: 0, pj: 0, w: 0, d: 0, l: 0 }, by[p.id], { name: p.n }))
    .sort((a, b) => b.pj - a.pj || b.g - a.g || a.name.localeCompare(b.name, "es"));
  return statCard(`Plantilla · ${cnt(matches.length, "partido", "partidos")}`, rows, r => r.pj, [["PJ", "big c", r => r.pj], ["Goles", "c", r => r.g], ["G", "win c", r => r.w], ["E", "c", r => r.d], ["P", "c", r => r.l]], "", "asis")
    + `<p class="hint stats-note">PJ y G/E/P cuentan los partidos con resultado apuntado (${withResult} de ${matches.length}). Los goles cuentan siempre.${statsSkipOnce() ? " No sale quien solo ha venido a un partido." : ""}</p>`;
}

function renderAttendance() {
  const box = $("#attend");
  if (!box) return;
  if (!loaded || !histLoaded || !P.length) { box.innerHTML = ""; return; }
  if (!matches.length) { box.innerHTML = canEdit() ? emptyHTML("La asistencia sale cuando haya partidos en el historial.", "alin", "Ir a Partido") : emptyHTML("La asistencia sale cuando haya partidos en el historial."); return; }
  const admin = canEdit();
  if (!admin) { box.innerHTML = squadStatsHTML(); return; }
  const range = attRange;
  const { total, rows } = computeAttendance(matches, range);
  const seg = `<div class="seg" id="attseg" role="group" aria-label="Periodo de la asistencia">
    <button type="button" data-att="all" aria-pressed="${attRange === "all"}">Todo</button><button type="button" data-att="10" aria-pressed="${attRange === "10"}">Últimos 10</button></div>`;
  box.innerHTML = `<section class="plgroup ftab"><h2>Asistencia · ${cnt(total, "partido", "partidos")}</h2>
    <div class="attbar">${seg}<span class="hint">Los puntos son los últimos ${Math.min(ATT_DOTS, total)} partidos (el más reciente, a la derecha).</span></div>
    <div class="attrows">${rows.map(r => `<div class="attrow">
      <span class="attname">${esc(r.name)}${r.wild ? '<small>wildcard</small>' : ""}</span>
      <span class="attmeter" aria-hidden="true"><i style="width:${Math.round(r.pct * 100)}%"></i></span>
      <span class="attnum"><b>${r.n}</b>/${total} · ${Math.round(r.pct * 100)}%</span>
      <span class="attdots" aria-label="Últimos partidos">${r.dots.map(d => `<i class="${d ? "y" : "n"}"></i>`).join("")}</span>
      <span class="attlast">${r.last ? esc(fmtDate(r.last).replace(/^\S+\s/, "")) : "nunca"}</span></div>`).join("")}</div></section>`;
}

$("#attend").addEventListener("click", e => {
  const b = e.target.closest("[data-att]"); if (!b || b.dataset.att === attRange) return;
  attRange = b.dataset.att; renderAttendance();
});
