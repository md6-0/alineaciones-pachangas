"use strict";
/* Partidos parecidos: compara a los apuntados con los partidos ya jugados (con resultado) y propone equipos como los de uno de ellos.
   No toca la pantalla (el diálogo está en tab-lineup.js). */

/** Partidos con resultado ordenados de más a menos parecidos a la lista de apuntados: cuántos coinciden sobre el total de gente
    entre los dos (si coinciden todos y no sobra ni falta nadie, 100 %). A igualdad, el más reciente. Al menos la mitad de la lista tiene que coincidir. */
function similarMatches(ids, limit = 3) {
  const now = new Set(ids);
  return matches.filter(m => m.score && typeof m.score.W === "number" && typeof m.score.D === "number")
    .map(m => {
      const W = (m.W || []).map(p => p.id), D = (m.D || []).map(p => p.id), all = new Set([...W, ...D]);
      const both = ids.filter(id => all.has(id)).length;
      return { m, both, total: all.size, sim: both / new Set([...ids, ...all]).size, missing: ids.filter(id => !all.has(id)) };
    })
    .filter(x => x.both >= 2 && x.both * 2 >= ids.length)
    .sort((a, b) => b.sim - a.sim || String(b.m.date || b.m.id).localeCompare(String(a.m.date || a.m.id)))
    .slice(0, limit);
}

/** Equipos para la lista de ahora parecidos a los de un partido: cada uno al equipo en el que jugó entonces; si un lado queda con
    dos o más de diferencia, pasan al otro los que menos desequilibran las posiciones; y quien no estuvo en ese partido va al equipo
    con menos gente (a igualdad, donde mejor cuadren las posiciones). Devuelve { A: Blanco, B: Oscuro }. */
function teamsLike(m, list) {
  const inW = new Set((m.W || []).map(p => p.id)), inD = new Set((m.D || []).map(p => p.id));
  const A = list.filter(p => inW.has(p.id)), B = list.filter(p => inD.has(p.id) && !inW.has(p.id)), rest = list.filter(p => !inW.has(p.id) && !inD.has(p.id));
  const total = list.length, cap = Math.ceil(total / 2);
  const move = (from, to) => {   // pasa de un lado al otro a quien menos desequilibra
    let best = 0, bestC = Infinity;
    from.forEach((p, i) => { const c = splitCost(from.filter((_, j) => j !== i), to.concat(p)); if (c < bestC) { bestC = c; best = i; } });
    to.push(from.splice(best, 1)[0]);
  };
  while (A.length > cap) move(A, B);
  while (B.length > cap) move(B, A);
  rest.forEach(p => {
    if (A.length !== B.length) { (A.length < B.length ? A : B).push(p); return; }
    (splitCost(A.concat(p), B) <= splitCost(A, B.concat(p)) ? A : B).push(p);
  });
  return { A, B };
}

/** Coloca en la pizarra los equipos parecidos a los de un partido (quien no jugó aquel día, en el banquillo) y los guarda como alineación retocada. */
function useTeamsLike(m) {
  const res = teamsLike(m, P.filter(p => isSignedUp(p.id)));
  // Quien no jugó aquel día empieza en el banquillo del equipo que le toca, para moverlo a mano al equilibrar
  const was = new Set(["W", "D"].flatMap(t => (m[t] || []).map(p => p.id))), played = p => was.has(p.id);
  layout = {};
  place("W", res.A.filter(played)); place("D", res.B.filter(played));
  res.A.filter(p => !played(p)).forEach(p => { layout[p.id] = { team: "W", zone: "bench" }; });
  res.B.filter(p => !played(p)).forEach(p => { layout[p.id] = { team: "D", zone: "bench" }; });
  shuffleSeed = 0;
  return keepBoard();
}
