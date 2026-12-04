"use strict";
/* Rewind del año: los números, los premios, un cromo para cada uno que haya jugado al menos REWIND_MIN partidos.
   No toca la pantalla: rewindCards(año) devuelve las historias ya escritas y rewind-ui.js las enseña.
   Victorias, derrotas y rachas cuentan solo partidos con resultado; los goles y la asistencia, todos los del año. */

const REWIND_MIN = 4;   // partidos para tener cromo y optar a los premios de porcentaje

/** Años con partidos en el historial, del más reciente al más antiguo. */
const rewindYears = () => [...new Set(matches.map(m => String(m.date || m.id).slice(0, 4)).filter(y => /^\d{4}$/.test(y)))].sort().reverse();

/** Todo lo que se cuenta de un año. null si ese año no hay partidos. */
function rewindData(year) {
  const ms = matches.filter(m => String(m.date || m.id).startsWith(year + "-"))
    .sort((a, b) => String(a.date || a.id).localeCompare(String(b.date || b.id)));
  if (!ms.length) return null;
  const R = {}, pairs = {}, rivals = {};
  const get = pl => R[pl.id] || (R[pl.id] = { id: pl.id, name: BY[pl.id] ? BY[pl.id].n : pl.name, pos: BY[pl.id] ? BY[pl.id].pos : [],
    apps: 0, pj: 0, w: 0, d: 0, l: 0, g: 0, hat: 0, cur: 0, best: 0 });
  const key = (a, b) => [a, b].sort().join("|");
  let goals = 0, withResult = 0, winsW = 0, winsD = 0, draws = 0, biggest = null, crazy = null;
  const hattricks = [];

  ms.forEach(m => {
    const res = matchResult(m), sc = m.score || {};
    const side = t => (Array.isArray(m[t]) ? m[t] : []).filter(pl => pl && pl.id);
    if (res) {
      withResult++;
      if (res === "W") winsW++; else if (res === "D") winsD++; else draws++;
      const tot = sc.W + sc.D, diff = Math.abs(sc.W - sc.D);
      if (!biggest || diff > biggest.diff) biggest = { m, diff };
      if (!crazy || tot > crazy.tot) crazy = { m, tot };
      goals += tot;
    }
    SIDES.forEach(t => {
      const team = side(t);
      team.forEach(pl => {
        const r = get(pl); r.apps++;
        if (!res) return;
        r.pj++;
        if (res === t) { r.w++; r.cur++; r.best = Math.max(r.best, r.cur); }
        else { if (res === "draw") r.d++; else r.l++; r.cur = 0; }
      });
      // Parejas del mismo equipo y rivales del otro
      for (let i = 0; i < team.length; i++) for (let j = i + 1; j < team.length; j++) {
        const k = key(team[i].id, team[j].id), p = pairs[k] || (pairs[k] = { a: team[i], b: team[j], n: 0, w: 0 });
        if (res) { p.n++; if (res === t) p.w++; }
      }
      if (t === "W") team.forEach(a => side("D").forEach(b => { const k = key(a.id, b.id); (rivals[k] = rivals[k] || { a, b, n: 0 }).n++; }));
      const g = (m.goals && m.goals[t]) || {};
      Object.keys(g).forEach(id => {
        if (!(g[id] > 0)) return;
        const pl = team.find(p => p.id === id) || { id, name: nameOf(id) };
        get(pl).g += g[id];
        if (g[id] >= 3) get(pl).hat++;
        if (g[id] >= 3) hattricks.push({ name: get(pl).name, n: g[id], date: m.date || m.id });
      });
    });
  });
  const people = Object.values(R);
  return { year, ms, people, goals, withResult, winsW, winsD, draws, biggest, crazy, hattricks,
    pairs: Object.values(pairs), rivals: Object.values(rivals) };
}

/* ---------- Premios ---------- */

/** Los mejores según una cuenta (todos los empatados), o [] si el mejor no pasa de min. */
function best(list, score, min = 1) {
  const top = Math.max(-Infinity, ...list.map(score));
  return top >= min ? list.filter(x => score(x) === top) : [];
}
const names = list => list.map(x => x.name);
/** «Ana», «Ana y Luis», «Ana, Luis y Pepe»: salen todos, aunque haya muchos empatados. */
function joinNames(l) {
  return l.length <= 1 ? (l[0] || "") : l.slice(0, -1).join(", ") + " y " + l[l.length - 1];
}
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

/** Motes con su encaje: devuelve 0 si no le va a ese jugador y, si le va, un número mayor cuanto mejor le queda.
    c: sus proporciones (asistencia, victorias, empates, derrotas y goles por partido). */
const MOTES = [
  ["Delantero centro de los de antes", (r, c) => c.gpm >= 1 ? 4 + c.gpm : 0],
  ["Hat-trick en el bolsillo", r => r.hat ? 3.5 + r.hat / 10 : 0],
  ["Olfato de gol", (r, c) => c.gpm >= .5 ? 3 + c.gpm : 0],
  ["Talismán: si viene, se gana", (r, c) => r.pj >= 3 && c.wr >= .65 ? 3 + c.wr : 0],
  ["No falla ni con fiebre", (r, c) => c.share >= .85 ? 3 + c.share : 0],
  ["Rey del empate", (r, c) => r.pj >= 3 && c.draw >= .3 ? 3 + c.draw : 0],
  ["Imparable mientras duró", r => r.best >= 3 ? 2.5 + r.best / 10 : 0],
  ["Defensa con alma de delantero", r => r.pos.includes("DEF") && r.g >= 2 ? 3.5 : 0],
  ["Corazón de equipo, aunque el marcador no acompañe", (r, c) => r.pj >= 3 && c.wr <= .3 ? 2 + (.3 - c.wr) : 0],
  ["De los de siempre", (r, c) => c.share >= .7 ? 2 + c.share : 0],
  ["Manos seguras", r => r.pos.includes("POR") ? 4.2 : 0],
  ["Muro: lo suyo es que no pase nadie", r => r.pos.includes("DEF") && !r.g ? 3.2 : 0],
  ["Nunca da un balón por perdido", (r, c) => r.pj >= 3 && c.loss >= .5 ? 1.8 : 0],
  ["Sabe lo que es ganar", (r, c) => r.pj >= 3 && c.wr >= .5 ? 1.6 : 0],
  ["Va y viene, pero siempre suma", (r, c) => c.share <= .45 ? 1.6 : 0],
  ["Nueve de área", r => r.pos.includes("ATQ") ? 1.5 : 0],
  ["Gol de vez en cuando, pero qué gol", (r, c) => r.g >= 1 && c.gpm < .3 ? 1.4 : 0],
  ["Generoso: los goles, para los demás", r => r.g ? 0 : 1.3],
  ["El que piensa por todos desde el medio", r => r.pos.includes("MED") ? 1.2 : 0]
];
/** Motes para cualquiera, por si ya no queda uno que le vaya mejor. */
const MOTES_GENERALES = ["Pieza clave del vestuario", "El alma del tercer tiempo", "Siempre llega justo", "Compañero de los buenos", "Cumple y no se queja",
  "Corre por dos", "Pone la tranquilidad", "Se entrega hasta el final", "Siempre suma, aunque no lo parezca", "El que trae el buen rollo",
  "Trabajador incansable", "Fiel escudero del equipo", "Más listo de lo que parece", "Una apuesta segura", "Discreto pero imprescindible",
  "Siempre dispuesto", "Pierna fuerte, corazón mayor", "Entra y cambia el ritmo", "Capitán sin brazalete", "El que ordena el desorden",
  "Veterano del barro", "Aparece y se nota", "Vestuario feliz", "El que nunca se queja del césped", "Sin él no es lo mismo"];

/** Un mote distinto para cada cromo: se reparten de mayor a menor encaje, y quien se queda sin uno propio recibe un mote general.
    Si hubiera más jugadores que motes, los últimos repiten el primero de los generales. Devuelve { id: mote }. */
function assignNicks(squad, d) {
  const texts = [...MOTES.map(m => m[0]), ...MOTES_GENERALES], jitter = str => { let h = 0; for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) | 0; return (Math.abs(h) % 1000) / 25000; };
  const pairs = [];
  squad.forEach((r, i) => {
    const c = { share: r.apps / d.ms.length, wr: r.pj ? r.w / r.pj : 0, draw: r.pj ? r.d / r.pj : 0, loss: r.pj ? r.l / r.pj : 0, gpm: r.g / Math.max(r.apps, 1) };
    MOTES.forEach(([, fit], k) => { const f = fit(r, c); if (f > 0) pairs.push([f, i, k]); });
    MOTES_GENERALES.forEach((t, k) => pairs.push([.05 + jitter(r.id + t), i, MOTES.length + k]));   // el repartido «al azar» siempre sale igual
  });
  pairs.sort((a, b) => b[0] - a[0] || a[1] - b[1] || a[2] - b[2]);
  const mine = {}, used = new Set();
  pairs.forEach(([, i, k]) => { if (mine[squad[i].id] === undefined && !used.has(k)) { mine[squad[i].id] = texts[k]; used.add(k); } });
  squad.forEach(r => { if (mine[r.id] === undefined) mine[r.id] = MOTES_GENERALES[0]; });
  return mine;
}

/** Historias del Rewind de un año: [{ kind, emoji, kicker, title, big, sub, lines }]. null si no hay partidos. */
function rewindCards(year) {
  const d = rewindData(year);
  if (!d) return null;
  const P = d.people, regular = P.filter(r => r.apps >= REWIND_MIN), cards = [];
  const add = c => cards.push(Object.assign({ kind: "award", lines: [] }, c));
  const date = m => fmtDate(m.date || m.id);

  add({ kind: "intro", emoji: "🎬", kicker: groupName(), title: `Pachanga Rewind ${year}`, sub: "Lo que dio de sí el año, por las risas. Toca para seguir." });
  add({ kind: "numbers", emoji: "📊", kicker: "El año en números", title: `${cnt(d.ms.length, "partido", "partidos")}`,
    lines: [`⚽ ${cnt(d.goals, "gol", "goles")}${d.withResult ? ` (${(d.goals / d.withResult).toFixed(1).replace(".", ",")} por partido)` : ""}`, `👟 ${cnt(P.length, "jugador distinto", "jugadores distintos")}`] });
  if (d.withResult) add({ kind: "duel", emoji: "⚪⚫", kicker: "Blanco contra Oscuro", title: `${d.winsW} – ${d.winsD}`,
    sub: d.winsW === d.winsD ? "Empate técnico entre colores. Nadie manda aquí." : `El ${d.winsW > d.winsD ? "Blanco" : "Oscuro"} se lleva el año.`, lines: [`${cnt(d.draws, "empate", "empates")}`] });

  const pich = best(P, r => r.g);
  if (pich.length) add({ emoji: "🥇", kicker: "Pichichi", title: joinNames(names(pich)), big: cnt(pich[0].g, "gol", "goles"), sub: pich.length > 1 ? "Empatados arriba. Que lo decidan a penaltis." : "La red tiembla cuando la ve venir." });
  const race = rewindRace(d, P);
  if (race.length >= 3 && race[race.length - 1].rows.length >= 2) add({ kind: "race", emoji: "🏁", kicker: "La carrera del pichichi", title: "", frames: race });
  const fijo = best(P, r => r.apps, 2);
  if (fijo.length) add({ emoji: "📅", kicker: "El fijo", title: joinNames(names(fijo)), big: `${fijo[0].apps} de ${d.ms.length} partidos`, sub: "Llueva, truene o haya boda." });
  const minPj = Math.max(REWIND_MIN, Math.ceil(d.withResult * .3));
  const amu = best(P.filter(r => r.pj >= minPj), r => r.w / r.pj, 1e-9);
  if (amu.length && amu[0].w) add({ emoji: "🍀", kicker: "El amuleto", title: joinNames(names(amu)), big: `${pct(amu[0].w, amu[0].pj)}% de victorias`, sub: `Con al menos ${minPj} partidos con resultado. Fichaje obligatorio.` });
  const racha = best(P, r => r.best, 2);
  if (racha.length) add({ emoji: "🔥", kicker: "La racha", title: joinNames(names(racha)), big: `${racha[0].best} victorias seguidas`, sub: "Imparable. Hasta que paró." });
  const pareja = best(d.pairs.filter(p => p.n >= 3), p => p.w * 1000 + pct(p.w, p.n), 1000);
  if (pareja.length) { const p = pareja[0]; add({ emoji: "🤝", kicker: "La pareja letal", title: `${BY[p.a.id] ? BY[p.a.id].n : p.a.name} y ${BY[p.b.id] ? BY[p.b.id].n : p.b.name}`, big: `${cnt(p.w, "victoria", "victorias")} juntos`, sub: `En ${cnt(p.n, "partido", "partidos")} en el mismo equipo. Separadlos por el bien de la liga.` }); }
  const riv = best(d.rivals, r => r.n, 3);
  if (riv.length) { const r = riv[0]; add({ emoji: "⚔️", kicker: "Enemigos íntimos", title: `${BY[r.a.id] ? BY[r.a.id].n : r.a.name} contra ${BY[r.b.id] ? BY[r.b.id].n : r.b.name}`, big: `${r.n} veces frente a frente`, sub: "El reparto lo quiso así. Fuera del campo, todo bien." }); }
  if (d.biggest && d.biggest.diff >= 3) { const m = d.biggest.m; add({ emoji: "💥", kicker: "La mayor goleada", title: `${m.score.W} – ${m.score.D}`, big: date(m), sub: `Ganó el ${m.score.W > m.score.D ? "Blanco" : "Oscuro"}. Mejor no recordárselo al otro.` }); }
  if (d.crazy && d.crazy.tot >= 8 && d.crazy.m !== (d.biggest && d.biggest.m)) { const m = d.crazy.m; add({ emoji: "🎢", kicker: "El partido más loco", title: `${m.score.W} – ${m.score.D}`, big: date(m), sub: `${cnt(d.crazy.tot, "gol", "goles")} en un solo día. Los porteros aún lo sueñan.` }); }
  if (d.hattricks.length) add({ emoji: "🎩", kicker: "Noches mágicas", title: cnt(d.hattricks.length, "hat-trick", "hat-tricks"), lines: d.hattricks.map(h => `${h.name}: ${h.n} goles · ${fmtDate(h.date)}`) });

  // La plantilla: un cromo para cada uno con al menos REWIND_MIN partidos, hasta 4 por historia (repartidos a partes iguales)
  const squad = regular.sort((a, b) => b.apps - a.apps || b.g - a.g || a.name.localeCompare(b.name, "es"));
  const nicks = assignNicks(squad, d);
  const pages = Math.ceil(squad.length / 4), cut = p => Math.round(p * squad.length / pages);
  for (let p = 0; p < pages; p++) {
    add({ kind: "squad", emoji: "🃏", kicker: `La plantilla del año${pages > 1 ? ` · ${p + 1}/${pages}` : ""}`, title: "",
      cromos: squad.slice(cut(p), cut(p + 1)).map(r => ({ name: r.name, nick: nicks[r.id],
        stats: `${cnt(r.apps, "partido", "partidos")} · ${cnt(r.g, "gol", "goles")}${r.pj ? ` · ${r.w}V ${r.d}E ${r.l}D` : ""}` })) });
  }

  const clubs = assignClubs(squad, d);
  if (clubs.length >= 2) add({ kind: "clubs", emoji: "🏟️", kicker: "Los clubs de la pachanga", title: "", clubs });

  // Las estadísticas del año: los tres primeros puestos de cada cuenta; en cada puesto salen todos los empatados
  const top = (title, score, unit) => {
    const vals = [...new Set(P.map(score).filter(v => v > 0))].sort((a, b) => b - a).slice(0, 3);
    return vals.length ? { title, rows: vals.map((v, i) => ({ medal: ["🥇", "🥈", "🥉"][i],
      name: joinNames(P.filter(r => score(r) === v).map(r => r.name).sort((a, b) => a.localeCompare(b, "es"))), v: unit(v) })) } : null;
  };
  const blocks = [top("Más partidos", r => r.apps, n => cnt(n, "partido", "partidos")), top("Más goles", r => r.g, n => cnt(n, "gol", "goles")),
    top("Más victorias", r => r.w, n => cnt(n, "victoria", "victorias"))].filter(Boolean);
  if (blocks.length) add({ kind: "stats", emoji: "📈", kicker: "Las estadísticas del año", title: "", blocks });

  // El resumen del año: una sola imagen con lo esencial, para compartirla
  const tiles = [{ emoji: "🏟️", label: "Partidos", value: String(d.ms.length) }, { emoji: "⚽", label: "Goles", value: String(d.goals) },
    { emoji: "👟", label: "Jugadores", value: String(P.length) }];
  if (d.withResult) tiles.push({ emoji: "⚪⚫", label: "Blanco – Oscuro", value: `${d.winsW} – ${d.winsD}`, sub: d.draws ? cnt(d.draws, "empate", "empates") : "" });
  if (pich.length) tiles.push({ emoji: "🥇", label: "Pichichi", value: joinNames(names(pich)), sub: cnt(pich[0].g, "gol", "goles") });
  if (fijo.length) tiles.push({ emoji: "📅", label: "El fijo", value: joinNames(names(fijo)), sub: `${fijo[0].apps} de ${d.ms.length} partidos` });
  if (amu.length && amu[0].w) tiles.push({ emoji: "🍀", label: "El amuleto", value: joinNames(names(amu)), sub: `${pct(amu[0].w, amu[0].pj)}% de victorias` });
  if (racha.length) tiles.push({ emoji: "🔥", label: "La racha", value: joinNames(names(racha)), sub: `${racha[0].best} victorias seguidas` });
  if (d.biggest && d.biggest.diff >= 3) tiles.push({ emoji: "💥", label: "La mayor goleada", value: `${d.biggest.m.score.W} – ${d.biggest.m.score.D}`, sub: date(d.biggest.m) });
  add({ kind: "summary", emoji: "🧾", kicker: `Resumen ${year}`, title: groupName(), tiles });

  add({ kind: "outro", emoji: "🙌", kicker: groupName(), title: `Gracias por ${year}`, sub: `Nos vemos en el campo en ${+year + 1}.` });
  return cards;
}

/* ---------- La carrera del pichichi y los clubs ---------- */

const RW_MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

/** Goles acumulados mes a mes: un cuadro por cada mes con partidos, con los 5 primeros en ese momento. */
function rewindRace(d, P) {
  const nm = {}; P.forEach(r => { nm[r.id] = r.name; });
  const acc = {}, frames = []; let cur = null;
  const snap = () => frames.push({ month: RW_MESES[+cur - 1], rows: Object.keys(acc).filter(id => acc[id] > 0)
    .map(id => ({ id, name: nm[id] || nameOf(id), g: acc[id] })).sort((a, b) => b.g - a.g || a.name.localeCompare(b.name, "es")).slice(0, 5) });
  d.ms.forEach(m => {
    const mo = String(m.date || m.id).slice(5, 7);
    if (cur !== null && mo !== cur) snap();
    cur = mo;
    SIDES.forEach(t => { const g = (m.goals && m.goals[t]) || {}; Object.keys(g).forEach(id => { if (g[id] > 0) acc[id] = (acc[id] || 0) + g[id]; }); });
  });
  if (cur !== null) snap();
  return frames;
}

/** Cada uno, en un solo club: el primero de esta lista al que encaja. */
const CLUBS = [
  { emoji: "🎯", name: "Club del Gol", sub: "Donde hay gol, están ellos", has: (r, c) => c.gpm >= .5 },
  { emoji: "🍀", name: "Club de los Ganadores", sub: "Con ellos en el campo, se gana", has: (r, c) => r.pj >= 3 && c.wr >= .65 },
  { emoji: "🧱", name: "Club de los Fijos", sub: "Llueva o truene, aquí están", has: (r, c) => c.share >= .8 },
  { emoji: "🤝", name: "Club del Empate", sub: "Ni para ti ni para mí", has: (r, c) => r.pj >= 3 && c.draw >= .34 },
  { emoji: "🎈", name: "Club de los Intermitentes", sub: "Van y vienen, pero siempre suman", has: (r, c) => c.share <= .5 },
  { emoji: "🍻", name: "Club del Buen Rollo", sub: "Lo importante es el tercer tiempo", has: () => true }
];
/** Los clubs que tienen socios: [{ emoji, name, sub, members: [nombres por orden alfabético] }]. */
function assignClubs(squad, d) {
  const out = CLUBS.map(cl => ({ cl, members: [] }));
  squad.forEach(r => {
    const c = { share: r.apps / d.ms.length, wr: r.pj ? r.w / r.pj : 0, draw: r.pj ? r.d / r.pj : 0, gpm: r.g / Math.max(r.apps, 1) };
    out.find(o => o.cl.has(r, c)).members.push(r.name);
  });
  return out.filter(o => o.members.length).map(o => ({ emoji: o.cl.emoji, name: o.cl.name, sub: o.cl.sub, members: o.members.sort((a, b) => a.localeCompare(b, "es")) }));
}

/* ---------- Publicar (para que lo vean todos) ---------- */

/** Año del Rewind publicado (en los ajustes del grupo), o null. */
const publishedRewind = () => /^\d{4}$/.test(String(settings.rewind || "")) ? String(settings.rewind) : null;

/** Publica el Rewind de un año (null para retirarlo). */
function setRewind(year) {
  settings = Object.assign({}, settings, { rewind: year || null });
  return db.doc("settings/general").set(Object.assign({}, settings));
}
