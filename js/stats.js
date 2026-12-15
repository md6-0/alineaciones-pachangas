"use strict";
/* Reglas de las estadísticas: goles, partidos jugados y ganados, empatados y perdidos de cada jugador. No tocan la pantalla.
   Partidos y G/E/P cuentan solo los partidos con el resultado de los dos equipos (los suplentes cuentan como jugadores);
   los goles cuentan siempre. Si el ajuste lo pide, quien solo ha venido a un partido (con resultado o sin él) no sale. */

/* Temporadas: las estadísticas van por año natural. Por defecto, el del último partido (así, al cambiar de año sigue
   mostrando el anterior hasta que se juegue el primero del nuevo); también se puede ver un año concreto o todos juntos. */
let statsYear = null;   // null: automático; "all": todos los años; "2026": ese año
const matchYear = m => String(m.date || m.id).slice(0, 4);
const statsYears = () => [...new Set(matches.map(matchYear))].sort().reverse();
function curStatsYear() {
  const ys = statsYears();
  if (statsYear === "all" || ys.includes(statsYear)) return statsYear;
  return ys[0] || String(new Date().getFullYear());
}
/** Los partidos de la temporada elegida. */
const statsMatches = () => { const y = curStatsYear(); return y === "all" ? matches : matches.filter(m => matchYear(m) === y); };
/** «2026» o «Todos los años», para títulos e imágenes. */
const statsPeriod = () => curStatsYear() === "all" ? "Todos los años" : curStatsYear();
/** Selector de temporada (solo si hay partidos de más de un año). */
function seasonSelectHTML() {
  const ys = statsYears(); if (ys.length < 2) return "";
  const cur = curStatsYear();
  return `<label class="season">Temporada <select data-season>${ys.map(y => `<option value="${y}"${y === cur ? " selected" : ""}>${y}</option>`).join("")}<option value="all"${cur === "all" ? " selected" : ""}>Todos los años</option></select></label>`;
}
document.addEventListener("change", e => {
  const s = e.target.closest("[data-season]"); if (!s) return;
  statsYear = s.value; renderStats(); renderAttendance();
});

function computeStats(list) {
  const S = {};
  const get = (id, name) => S[id] || (S[id] = { id, name, g: 0, pj: 0, w: 0, d: 0, l: 0, apps: 0 });
  let withResult = 0;
  list.forEach(m => {
    const sc = m.score || {}, has = matchResult(m) !== null;
    if (has) withResult++;
    SIDES.forEach(team => {
      (Array.isArray(m[team]) ? m[team] : []).forEach(pl => {
        const r = get(pl.id, pl.name);
        r.apps++;
        if (!has) return;
        r.pj++;
        const mine = sc[team], theirs = sc[other(team)];
        if (mine > theirs) r.w++; else if (mine < theirs) r.l++; else r.d++;
      });
      const g = (m.goals && m.goals[team]) || {};
      Object.keys(g).forEach(id => { if (g[id] > 0) get(id, id).g += g[id]; });
    });
  });
  // El nombre actual si el jugador sigue en la lista; si no, el del partido
  const rows = Object.values(S).map(r => Object.assign(r, { name: BY[r.id] ? BY[r.id].n : r.name }))
    .filter(r => !statsSkipOnce() || r.apps > 1);
  const byName = (a, b) => a.name.localeCompare(b.name);
  return {
    withResult,
    all: rows,
    // Goleadores: por goles; a igualdad de goles, gana quien ha jugado menos partidos; luego el nombre
    scorers: rows.filter(r => r.g > 0).sort((a, b) => b.g - a.g || a.pj - b.pj || byName(a, b)),
    played: rows.filter(r => r.pj > 0).sort((a, b) => b.pj - a.pj || byName(a, b)),
    record: rows.filter(r => r.pj > 0).sort((a, b) => b.w - a.w || a.l - b.l || b.d - a.d || byName(a, b))
  };
}

/** Puesto de cada goleador (lista ya ordenada): los empatados en goles y partidos comparten puesto (1, 2, 2, 4…). */
const scoreRanks = rows => rows.map(r => rows.findIndex(x => x.g === r.g && x.pj === r.pj) + 1);
