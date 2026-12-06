"use strict";
/* Reglas del historial: guardar la alineación como partido, el resultado y los goles.
   Cada partido se guarda con la fecha como id:
     { date, mode, formation: { W, D }, W: [jugador], D: [jugador], score: { W, D }, goals: { W: { id: n }, D: {…} }, fixedAt }
   y cada jugador del partido como { id, name, role: POR|DEF|MED|ATQ|SUP, x, y } (x e y vacíos en el banquillo).
   Los partidos antiguos pueden traer las medias (ovr, por): se ignoran y se borran al subir los datos. */

/** Foto de un equipo tal como está en la pizarra. */
function teamSnap(team) {
  return idsOf(team).map(id => {
    const L = layout[id];
    return { id, name: nameOf(id),
      role: L.zone === "bench" ? "SUP" : roleAt(team, L.y),
      x: L.zone === "pitch" ? Math.round(L.x * 10) / 10 : null, y: L.zone === "pitch" ? Math.round(L.y * 10) / 10 : null };
  });
}

const matchById = id => matches.find(m => m.id === id);
/** Partido ya guardado para el día del partido, si lo hay. */
const matchOfDay = () => matchById(isoDate(matchDay()));

/** Guarda la pizarra como el partido del día (sustituye al que hubiera, conservando su resultado). */
function saveLineup() {
  const id = isoDate(matchDay()), prev = matchById(id);
  return db.doc("matches/" + id).set({
    date: id, mode: st.mode, formation: { W: FORMS[st.mode], D: FORMS[st.mode] },
    W: teamSnap("W"), D: teamSnap("D"), score: prev && prev.score ? prev.score : { W: null, D: null }, fixedAt: new Date().toISOString()
  });
}

const matchQueues = {};
/** Los cambios de un mismo partido van en fila, uno detrás de otro. */
function queueMatch(id, fn) {
  const p = (matchQueues[id] || Promise.resolve()).then(fn);
  matchQueues[id] = p.catch(() => {});
  return p;
}

/** Goles de un equipo (null para dejarlo sin apuntar). */
const setScore = (id, team, v) => queueMatch(id, () => db.doc("matches/" + id).update({ score: { [team]: v } }));


/** Suma o quita un gol a un jugador; el marcador de su equipo cambia con él. */
function changeGoal(mid, team, pid, delta) {
  return queueMatch(mid, () => {
    const m = matchById(mid); if (!m) return;
    const cur = ((m.goals && m.goals[team]) || {})[pid] || 0;
    if (delta < 0 && cur <= 0) return;
    const sc = m.score && typeof m.score[team] === "number" ? m.score[team] : 0;
    return db.doc("matches/" + mid).update({ goals: { [team]: { [pid]: cur + delta } }, score: { [team]: Math.max(0, sc + delta) } });
  });
}

/** Quita a un jugador de un equipo de un partido ya guardado (por si al final no vino). Sus goles, si tenía, se restan del marcador. */
function removeFromMatch(mid, team, pid) {
  return queueMatch(mid, () => {
    const m = matchById(mid); if (!m) return;
    const upd = { [team]: (m[team] || []).filter(p => p.id !== pid) };
    const g = ((m.goals && m.goals[team]) || {})[pid] || 0;
    if (g) { const sc = m.score && typeof m.score[team] === "number" ? m.score[team] : 0; upd.goals = { [team]: { [pid]: 0 } }; upd.score = { [team]: Math.max(0, sc - g) }; }
    return db.doc("matches/" + mid).update(upd);
  });
}

/** Añade a un jugador de la plantilla a un equipo de un partido ya guardado (en su primera posición). */
function addToMatch(mid, team, pid) {
  return queueMatch(mid, () => {
    const m = matchById(mid), p = P.find(x => x.id === pid); if (!m || !p) return;
    if (["W", "D"].some(t => (m[t] || []).some(x => x.id === pid))) return;
    const role = ROLE_ORDER.includes((p.pos || [])[0]) ? p.pos[0] : "MED";
    return db.doc("matches/" + mid).update({ [team]: (m[team] || []).concat({ id: p.id, name: p.n, role, x: 50, y: 50 }) });
  });
}

/** Borra el partido y, si los hay, sus pagos. */
const deleteMatch = id => db.doc("matches/" + id).delete().then(() => canEdit() ? db.doc("payments/" + id).delete() : null);

/** Resultado de un partido: "W", "D", "draw" o null si falta algún marcador. */
function matchResult(m) {
  const sc = m.score || {}, w = sc.W, d = sc.D;
  if (typeof w !== "number" || typeof d !== "number") return null;
  return w > d ? "W" : d > w ? "D" : "draw";
}
