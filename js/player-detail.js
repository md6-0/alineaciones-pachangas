"use strict";
/* Detalle de un jugador (al tocar su nombre en las tablas de Stats o de Jugadores): sus números de la temporada elegida
   y cada partido que ha jugado, del más reciente al más antiguo, con su equipo, el resultado y sus goles. */

/** Partidos de la temporada en los que jugó, con lo que hizo en cada uno. */
function playerMatches(id) {
  return statsMatches().map(m => {
    const team = SIDES.find(t => (Array.isArray(m[t]) ? m[t] : []).some(p => p.id === id)); if (!team) return null;
    const sc = m.score || {}, has = matchResult(m) !== null, mine = sc[team], theirs = sc[other(team)];
    const res = !has ? null : mine > theirs ? "G" : mine < theirs ? "P" : "E";
    const me = m[team].find(p => p.id === id);
    return { m, team, res, mine, theirs, g: ((m.goals && m.goals[team]) || {})[id] || 0, bench: me && me.role === "SUP" };
  }).filter(Boolean).sort((a, b) => String(b.m.date || b.m.id).localeCompare(String(a.m.date || a.m.id)));
}

function openPlayerDetail(id) {
  const list = playerMatches(id), name = (BY[id] && BY[id].n) || (list[0] && list[0].m[list[0].team].find(p => p.id === id).name) || id;
  const n = k => list.filter(x => x.res === k).length, goals = list.reduce((t, x) => t + x.g, 0), withRes = list.filter(x => x.res).length;
  const RES = { G: "Ganado", E: "Empate", P: "Perdido" };
  $("#pdtitle").textContent = name;
  $("#pdsub").textContent = `${statsPeriod()} · ${cnt(list.length, "partido", "partidos")}`;
  $("#pdnums").innerHTML = [["Goles", goals], ["G", n("G")], ["E", n("E")], ["P", n("P")]]
    .map(([k, v]) => `<div><b>${v}</b><small>${k}</small></div>`).join("")
    + (list.length && withRes < list.length ? `<p class="hint">${cnt(list.length - withRes, "partido", "partidos")} sin resultado.</p>` : "");
  $("#pdlist").innerHTML = list.length ? list.map(x => `<li>
      <span class="pdd">${esc(fmtDateShort(x.m.date || x.m.id).replace(/ \d{4}$/, ""))}</span>
      <span class="pdt"><span class="sw ${x.team}"></span>${x.team === "W" ? "Blanco" : "Oscuro"}${x.bench ? " · banquillo" : ""}</span>
      <span class="pds">${x.res ? `${x.mine}–${x.theirs} <i class="pdr ${x.res}" title="${RES[x.res]}">${x.res}</i>` : '<i class="pdr">—</i>'}</span>
      <span class="pdg">${x.g ? `${ico("ball")}${x.g > 1 ? `×${x.g}` : ""}` : ""}</span></li>`).join("")
    : '<li class="hint">No ha jugado ningún partido esta temporada.</li>';
  $("#pddlg").showModal();
}

document.addEventListener("click", e => {
  const b = e.target.closest("[data-pdet]"); if (b) openPlayerDetail(b.dataset.pdet);
});
