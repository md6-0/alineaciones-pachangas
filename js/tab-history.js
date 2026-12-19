"use strict";
/* Pestaña Historial: los partidos guardados, con el resultado, los goles de cada jugador.
   Quien organiza apunta resultados y goles, corrige los equipos (quitar a quien no vino, añadir a quien faltaba) y borra partidos;
   los demás solo los ven. */

/** Etiqueta del resultado: el color del que gana (el calendario y su detalle siguen diciendo «Gana Blanco»). */
const RESULT = { W: '<span class="res W" title="Gana Blanco">Blanco</span>', D: '<span class="res D" title="Gana Oscuro">Oscuro</span>', draw: '<span class="res">Empate</span>' };

function goalsHTML(m, team, list) {
  const g = (m.goals && m.goals[team]) || {};
  const scorers = Object.keys(g).filter(k => g[k] > 0).sort((a, b) => g[b] - g[a]);
  const nm = id => { const pl = list.find(p => p.id === id); return pl ? pl.name : nameOf(id); };
  const ed = canEdit();
  const chips = scorers.map(id => `<span class="gchip">${ico("ball")} ${esc(nm(id))}${g[id] > 1 ? ` <b>×${g[id]}</b>` : ""}${ed ? `<button type="button" data-gdel="${esc(id)}" aria-label="Quitar un gol de ${esc(nm(id))}">−</button><button type="button" data-ginc="${esc(id)}" aria-label="Otro gol de ${esc(nm(id))}">+</button>` : ""}</span>`).join("");
  if (!ed && !scorers.length) return "";
  return `<div class="goals" data-team="${team}"><span class="gl">GOLES</span>
    ${scorers.length ? `<div class="gchips">${chips}</div>` : ""}
    ${ed ? `<div class="gadd"><select data-gsel aria-label="Goleador del ${TEAMS[team]}"><option value="">Elige jugador…</option>${list.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("")}</select><button type="button" data-gadd>+ Gol</button></div>` : ""}
  </div>`;
}

function mteamHTML(m, team) {
  const list = Array.isArray(m[team]) ? m[team] : [], ed = canEdit();
  // Quien organiza puede quitar a alguien que al final no vino (×) o añadir a quien faltaba
  const who = p => ed ? `<span class="mp">${esc(p.name)}<button type="button" data-mrem="${esc(p.id)}" aria-label="Quitar a ${esc(p.name)} de este partido">×</button></span>` : esc(p.name);
  const lines = ROLE_ORDER.map(r => {
    const ps = list.filter(p => p.role === r);
    return ps.length ? `<div class="mline"><span class="r">${r}</span><span class="mps">${ps.map(who).join(ed ? "" : ", ")}</span></div>` : "";
  }).join("");
  const inMatch = new Set(["W", "D"].flatMap(t => (m[t] || []).map(p => p.id)));
  const free = ed ? P.filter(p => !inMatch.has(p.id)).sort((a, b) => a.n.localeCompare(b.n, "es")) : [];
  const add = ed && free.length ? `<div class="gadd madd"><select data-msel aria-label="Añadir al ${TEAMS[team]}"><option value="">Añadir jugador…</option>${free.map(p => `<option value="${esc(p.id)}">${esc(p.n)}</option>`).join("")}</select><button type="button" data-madd>Añadir</button></div>` : "";
  return `<div class="mteam ${team}" data-team="${team}"><h3><span class="l"><span class="sw ${team}"></span>${TEAMS[team]}</span></h3>${lines || '<p class="hint">Sin jugadores</p>'}${add}${goalsHTML(m, team, list)}</div>`;
}

/** Tarjetas abiertas o cerradas a mano (id → true/false), para que no cambien al repintar. */
const histOpen = {};

function matchHTML(m) {
  const sc = m.score || {}, w = sc.W, d = sc.D, res = matchResult(m);
  // Quien solo ve, el marcador como texto
  const goalsInput = (team, v, label) => canEdit()
    ? `<input type="number" inputmode="numeric" min="0" max="99" data-s="${team}" value="${typeof v === "number" ? v : ""}" aria-label="Goles del ${label}">`
    : `<b class="sval">${typeof v === "number" ? v : "–"}</b>`;
  // Plegada: fecha y resultado. Abierta: marcador editable, equipos, goles y acciones
  if (!(m.id in histOpen)) histOpen[m.id] = !res;   // la primera vez: sin resultado (el recién jugado), abierta; luego, como se quedó
  const open = histOpen[m.id];
  const num = v => typeof v === "number" ? v : "–";
  return `<details class="match" data-id="${esc(m.id)}"${open ? " open" : ""}>
      <summary class="msum"><span class="mdate" title="${esc(fmtDate(m.date || m.id))}">${esc(fmtDateShort(m.date || m.id))}</span>
        <span class="mres"><b>${num(w)} – ${num(d)}</b>${res ? RESULT[res] : '<span class="res">Sin resultado</span>'}</span></summary>
      <div class="mbody">
      <div class="mhead">
        <div class="score">Blanco ${goalsInput("W", w, "Equipo Blanco")}<span class="dash">–</span>${goalsInput("D", d, "Equipo Oscuro")} Oscuro</div>
      </div>
      <div class="mteams">${mteamHTML(m, "W")}${mteamHTML(m, "D")}</div>
      <div class="mfoot edit-only"><button type="button" class="btn ghost" data-mload>Cargar en la pizarra</button><button type="button" class="del" data-mdel>Borrar partido</button></div>
      </div>
    </details>`;
}

/* ---------- Calendario: un mes con los días de partido marcados (toca uno para ir a su tarjeta) ---------- */

const MONTHS_FULL = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
let calMonth = null;
let calView = "year";   // "year": los 12 meses con su número de partidos; "month": los días de un mes   // "AAAA-MM" del mes que se ve; null = el del último partido (o el de hoy)
const matchDate = m => String(m.date || m.id).slice(0, 10);

function renderCalendar() {
  const box = $("#cal");
  if (failed || !histLoaded || !matches.length) { box.innerHTML = ""; return; }
  const byDay = {};
  matches.forEach(m => (byDay[matchDate(m)] = byDay[matchDate(m)] || []).push(m));
  const days = Object.keys(byDay).sort();
  if (!calMonth) calMonth = (days[days.length - 1] || todayIso()).slice(0, 7);
  const [y, mo] = calMonth.split("-").map(Number);
  if (calView === "year") {
    const perMonth = n => matches.filter(m => matchDate(m).startsWith(`${y}-${String(n).padStart(2, "0")}`)).length;
    const total = matches.filter(m => matchDate(m).startsWith(y + "-")).length;
    box.innerHTML = `<div class="calhead"><button type="button" class="cnav" data-cnavy="-1" aria-label="Año anterior">‹</button>
      <h2>${y}<small>${total ? cnt(total, "partido", "partidos") : "Sin partidos"}</small></h2>
      <button type="button" class="cnav" data-cnavy="1" aria-label="Año siguiente">›</button></div>
      <div class="cyear">${MONTHS_FULL.map((name, i) => { const n = perMonth(i + 1);
        return `<button type="button" class="cm${n ? " has" : ""}" data-cmonth="${y}-${String(i + 1).padStart(2, "0")}" aria-label="${name} ${y}: ${n ? cnt(n, "partido", "partidos") : "sin partidos"}"><span>${name.slice(0, 3)}</span><b>${n || "·"}</b><small>${n ? (n === 1 ? "partido" : "partidos") : ""}</small></button>`; }).join("")}</div>`;
    return;
  }
  const first = new Date(y, mo - 1, 1);
  const lead = (first.getDay() + 6) % 7, total = new Date(y, mo, 0).getDate(), today = todayIso();
  const key = n => `${calMonth}-${String(n).padStart(2, "0")}`;
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push('<span class="cd empty"></span>');
  for (let n = 1; n <= total; n++) {
    const ms = byDay[key(n)], cls = ["cd"];
    if (key(n) === today) cls.push("today");
    if (!ms) { cells.push(`<span class="${cls.join(" ")}">${n}</span>`); continue; }
    const r = matchResult(ms[0]);
    cls.push("has", r || "none");
    cells.push(`<button type="button" class="${cls.join(" ")}" data-cday="${key(n)}" aria-label="Partido del ${esc(fmtDate(key(n)))}${ms.length > 1 ? ` (${ms.length})` : ""}">${n}</button>`);
  }
  const inMonth = days.filter(d => d.startsWith(calMonth)).length;
  box.innerHTML = `<button type="button" class="cback" data-cyear>‹ ${y}</button>
    <div class="calhead"><button type="button" class="cnav" data-cnav="-1" aria-label="Mes anterior">‹</button>
    <h2>${MONTHS_FULL[mo - 1]} ${y}<small>${inMonth ? cnt(inMonth, "partido", "partidos") : "Sin partidos"}</small></h2>
    <button type="button" class="cnav" data-cnav="1" aria-label="Mes siguiente">›</button></div>
    <div class="cgrid">${["L", "M", "X", "J", "V", "S", "D"].map(d => `<span class="cw">${d}</span>`).join("")}${cells.join("")}</div>
    <p class="clegend"><i class="W"></i>Gana Blanco <i class="D"></i>Gana Oscuro <i class="draw"></i>Empate <i class="none"></i>Sin resultado</p>`;
}

/** Detalle de los partidos de un día (para el cuadro que sale al pasar el ratón o enfocar el día). */
function dayTipHTML(day) {
  return matches.filter(m => matchDate(m) === day).map(m => {
    const sc = m.score || {}, all = [...(Array.isArray(m.W) ? m.W : []), ...(Array.isArray(m.D) ? m.D : [])];
    const nm = id => { const pl = all.find(p => p.id === id); return pl ? pl.name : nameOf(id); };
    const g = {}; ["W", "D"].forEach(t => Object.entries((m.goals && m.goals[t]) || {}).forEach(([id, n]) => { if (n > 0) g[id] = (g[id] || 0) + n; }));
    const scorers = Object.keys(g).sort((a, b) => g[b] - g[a]).map(id => `${esc(nm(id))}${g[id] > 1 ? ` ×${g[id]}` : ""}`);
    const mode = esc(m.mode || "7");
    return `<div class="tip"><b>${esc(fmtDate(matchDate(m)))}</b>`
      + `<span>${typeof sc.W === "number" && typeof sc.D === "number" ? `Blanco ${sc.W} – ${sc.D} Oscuro` : "Sin resultado"}</span>`
      + `<span>${mode} vs ${mode}, ${all.length} jugadores</span>`
      + (scorers.length ? `<span>${ico("ball")} ${scorers.join(", ")}</span>` : "")
      + `</div>`;
  }).join("");
}

function showDayTip(btn) {
  const box = $("#cal"); let tip = $("#caltip");
  if (!tip) { tip = document.createElement("div"); tip.id = "caltip"; tip.setAttribute("role", "tooltip"); box.appendChild(tip); }
  tip.innerHTML = dayTipHTML(btn.dataset.cday); tip.hidden = false;
  const b = box.getBoundingClientRect(), r = btn.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = clamp(r.left - b.left + r.width / 2 - w / 2, 4, Math.max(4, b.width - w - 4)) + "px";
  tip.style.top = (r.top - b.top - h - 6 >= 0 ? r.top - b.top - h - 6 : r.bottom - b.top + 6) + "px";
}
const hideDayTip = () => { const t = $("#caltip"); if (t) t.hidden = true; };
$("#cal").addEventListener("mouseover", e => { const d = e.target.closest("[data-cday]"); d ? showDayTip(d) : hideDayTip(); });
$("#cal").addEventListener("mouseleave", hideDayTip);
$("#cal").addEventListener("focusin", e => { const d = e.target.closest("[data-cday]"); d ? showDayTip(d) : hideDayTip(); });
$("#cal").addEventListener("focusout", hideDayTip);

function renderHistory() {
  renderCalendar();
  const box = $("#hlist");
  if (failed) { box.innerHTML = `<p class="hint">${LOAD_ERROR}</p>`; return; }
  if (!histLoaded) { box.innerHTML = '<p class="hint">Cargando historial…</p>'; return; }
  const ae = document.activeElement;
  if (box.contains(ae) && ae.tagName === "INPUT") return;   // no repintar mientras se escribe un resultado
  if (!matches.length) { box.innerHTML = canEdit() ? emptyHTML('Aún no hay partidos.', "alin", "Ir a Partido") : emptyHTML("Aún no hay partidos."); return; }
  box.innerHTML = matches.map(matchHTML).join("");
}

/* ---------- Acciones ---------- */

const hlist = $("#hlist");
hlist.addEventListener("change", e => {
  const inp = e.target.closest("input[data-s]"); if (!inp) return;
  const id = inp.closest(".match").dataset.id;
  let v = inp.value === "" ? null : clamp(Math.round(+inp.value), 0, 99);
  if (v !== null && !isFinite(v)) v = null;
  inp.value = v === null ? "" : v;
  setScore(id, inp.dataset.s, v).catch(() => toast("No se pudo guardar el resultado."));
});
hlist.addEventListener("focusout", () => {
  setTimeout(() => { if (!hlist.contains(document.activeElement)) renderHistory(); }, 50);
});
$("#cal").addEventListener("click", e => {
  const ny = e.target.closest("[data-cnavy]");
  if (ny) { const [y] = calMonth.split("-").map(Number); calMonth = `${y + Number(ny.dataset.cnavy)}-${calMonth.slice(5)}`; renderCalendar(); return; }
  const cm = e.target.closest("[data-cmonth]");
  if (cm) { calMonth = cm.dataset.cmonth; calView = "month"; renderCalendar(); return; }
  if (e.target.closest("[data-cyear]")) { calView = "year"; hideDayTip(); renderCalendar(); return; }
  const nav = e.target.closest("[data-cnav]");
  if (nav) {
    const [y, mo] = calMonth.split("-").map(Number), d = new Date(y, mo - 1 + Number(nav.dataset.cnav), 1);
    calMonth = isoDate(d).slice(0, 7); renderCalendar(); return;
  }
  const day = e.target.closest("[data-cday]"); if (!day) return;
  const m = matches.find(x => matchDate(x) === day.dataset.cday); if (!m) return;
  const card = hlist.querySelector(`.match[data-id="${CSS.escape(m.id)}"]`); if (!card) return;
  setSub("hist", "lista");   // en el móvil, el calendario y la lista son subsecciones distintas
  card.open = histOpen[m.id] = true;
  card.scrollIntoView({ behavior: "smooth", block: "start" });
  card.classList.remove("flash"); void card.offsetWidth; card.classList.add("flash");
});
hlist.addEventListener("click", async e => {
  const sm = e.target.closest("summary.msum");
  if (sm) { const d = sm.parentElement; histOpen[d.dataset.id] = !d.open; return; }   // recordar lo que se abre o cierra a mano
  const ga = e.target.closest("[data-gadd]"), gd = e.target.closest("[data-gdel]"), gi = e.target.closest("[data-ginc]");
  if (gi) {
    const box = gi.closest(".goals");
    changeGoal(box.closest(".match").dataset.id, box.dataset.team, gi.dataset.ginc, 1).catch(() => toast("No se pudo guardar el gol."));
    return;
  }
  if (ga || gd) {
    const box = (ga || gd).closest(".goals"), team = box.dataset.team, mid = box.closest(".match").dataset.id;
    const pid = ga ? box.querySelector("[data-gsel]").value : gd.dataset.gdel;
    if (!pid) { toast("Elige quién marcó el gol."); return; }
    changeGoal(mid, team, pid, ga ? 1 : -1).catch(() => toast("No se pudo guardar el gol."));
    return;
  }
  const rem = e.target.closest("[data-mrem]");
  if (rem) {
    const mt = rem.closest(".mteam"), mid = mt.closest(".match").dataset.id, team = mt.dataset.team, pid = rem.dataset.mrem, name = rem.parentElement.firstChild.textContent;
    if (!await confirmar(`¿Quitar a ${name}?`, "Se quitan también sus goles en este partido.", "Quitar", true)) return;
    removeFromMatch(mid, team, pid).then(() => toast(`${name} quitado de este partido.`), () => toast("No se pudo quitar."));
    return;
  }
  const ma = e.target.closest("[data-madd]");
  if (ma) {
    const mt = ma.closest(".mteam"), pid = mt.querySelector("[data-msel]").value;
    if (!pid) { toast("Elige a quién añadir."); return; }
    addToMatch(mt.closest(".match").dataset.id, mt.dataset.team, pid).catch(() => toast("No se pudo añadir."));
    return;
  }
  const ld = e.target.closest("[data-mload]");
  if (ld) {
    const m = matchById(ld.closest(".match").dataset.id); if (!m) return;
    if (!await confirmar("¿Cargar esta alineación?", "Sustituye la lista de apuntados y los equipos de ahora.", "Cargar")) return;
    loadMatch(m).then(gone => {
      st.tab = "alin"; save(); showTab(); render();
      toast(`Alineación del ${fmtDate(m.date || m.id)} en la pizarra.` + (gone ? ` ${cnt(gone, "jugador ya no está", "jugadores ya no están")} en la plantilla.` : ""));
    }, () => toast("No se pudo cargar la alineación."));
    return;
  }
  const del = e.target.closest("[data-mdel]");
  if (!del) return;
  const id = del.closest(".match").dataset.id, m = matchById(id);
  if (await confirmar(`¿Borrar el partido del ${fmtDateShort((m && m.date) || id)}?`, "Se borran también el resultado y los goles. No se puede deshacer.", "Borrar", true)) deleteMatch(id).catch(() => toast("No se pudo borrar el partido."));
});
