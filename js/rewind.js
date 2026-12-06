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

/** Motes con su encaje y su porqué: encaje devuelve 0 si no le va a ese jugador y, si le va, un número mayor cuanto mejor le queda;
    porqué es la frase corta que sale en el cromo. c: sus proporciones (asistencia, victorias, empates, derrotas y goles por partido) y n, los partidos del año. */
const goles = n => cnt(n, "gol", "goles"), parts = n => cnt(n, "partido", "partidos");
const MOTES = [
  ["Delantero centro de los de antes", (r, c) => c.gpm >= 1 ? 4 + c.gpm : 0, r => `${goles(r.g)} en ${parts(r.apps)}`],
  ["Hat-trick en el bolsillo", r => r.hat ? 3.5 + r.hat / 10 : 0, r => r.hat > 1 ? `${r.hat} hat-tricks este año` : "Un hat-trick este año"],
  ["Olfato de gol", (r, c) => c.gpm >= .5 ? 3 + c.gpm : 0, r => `${goles(r.g)} en ${parts(r.apps)}`],
  ["Talismán: si viene, se gana", (r, c) => r.pj >= 3 && c.wr >= .65 ? 3 + c.wr : 0, (r, c) => `Gana el ${pct(r.w, r.pj)} % de sus partidos`],
  ["No falla ni con fiebre", (r, c) => c.share >= .85 ? 3 + c.share : 0, (r, c) => `Ha venido a ${r.apps} de ${parts(c.n)}`],
  ["Rey del empate", (r, c) => r.pj >= 3 && c.draw >= .3 ? 3 + c.draw : 0, r => `Empata el ${pct(r.d, r.pj)} % de sus partidos`],
  ["Imparable mientras duró", r => r.best >= 3 ? 2.5 + r.best / 10 : 0, r => `${r.best} victorias seguidas`],
  ["Defensa con alma de delantero", r => r.pos.includes("DEF") && r.g >= 2 ? 3.5 : 0, r => `Defensa y aun así, ${goles(r.g)}`],
  ["Corazón de equipo, aunque el marcador no acompañe", (r, c) => r.pj >= 3 && c.wr <= .3 ? 2 + (.3 - c.wr) : 0, r => r.w ? `Gana el ${pct(r.w, r.pj)} %, pero no falta` : "Aún sin ganar, pero no falta"],
  ["De los de siempre", (r, c) => c.share >= .7 ? 2 + c.share : 0, (r, c) => `Ha venido a ${r.apps} de ${parts(c.n)}`],
  ["Manos seguras", r => r.pos.includes("POR") ? 4.2 : 0, () => "Portero de la plantilla"],
  ["Muro: lo suyo es que no pase nadie", r => r.pos.includes("DEF") && !r.g ? 3.2 : 0, () => "Defensa, sin goles: lo suyo es otra cosa"],
  ["Nunca da un balón por perdido", (r, c) => r.pj >= 3 && c.loss >= .5 ? 1.8 : 0, r => `Pierde el ${pct(r.l, r.pj)} % y vuelve cada semana`],
  ["Sabe lo que es ganar", (r, c) => r.pj >= 3 && c.wr >= .5 ? 1.6 : 0, r => `Gana el ${pct(r.w, r.pj)} % de sus partidos`],
  ["Va y viene, pero siempre suma", (r, c) => c.share <= .45 ? 1.6 : 0, (r, c) => `Ha venido a ${r.apps} de ${parts(c.n)}`],
  ["Nueve de área", r => r.pos.includes("ATQ") ? 1.5 : 0, () => "Delantero de la plantilla"],
  ["Gol de vez en cuando, pero qué gol", (r, c) => r.g >= 1 && c.gpm < .3 ? 1.4 : 0, r => `${goles(r.g)} en ${parts(r.apps)}`],
  ["Generoso: los goles, para los demás", r => r.g ? 0 : 1.3, r => `Ningún gol en ${parts(r.apps)}`],
  ["El que piensa por todos desde el medio", r => r.pos.includes("MED") ? 1.2 : 0, () => "Centrocampista de la plantilla"]
];
/** Motes para cualquiera, por si ya no queda uno que le vaya mejor. */
const MOTES_GENERALES = ["Pieza clave del vestuario", "El alma del tercer tiempo", "Siempre llega justo", "Compañero de los buenos", "Cumple y no se queja",
  "Corre por dos", "Pone la tranquilidad", "Se entrega hasta el final", "Siempre suma, aunque no lo parezca", "El que trae el buen rollo",
  "Trabajador incansable", "Fiel escudero del equipo", "Más listo de lo que parece", "Una apuesta segura", "Discreto pero imprescindible",
  "Siempre dispuesto", "Pierna fuerte, corazón mayor", "Entra y cambia el ritmo", "Capitán sin brazalete", "El que ordena el desorden",
  "Veterano del barro", "Aparece y se nota", "Vestuario feliz", "El que nunca se queja del césped", "Sin él no es lo mismo"];
/** Motes que dicen lo mismo con otras palabras (goles, victorias, asistencia, derrotas, posición): nadie se lleva dos de la misma familia. */
const MOTE_FAMILIA = { 0: "gol", 2: "gol", 16: "gol", 3: "gana", 13: "gana", 4: "viene", 9: "viene", 14: "viene", 8: "pierde", 12: "pierde", 10: "pos", 15: "pos", 18: "pos" };
const NICKS_PER_CROMO = 2;

/** Dos motes distintos para cada cromo, con su porqué. Se reparten por rondas (primero uno para cada uno, luego el segundo),
    de mayor a menor encaje, sin repetir mote entre cromos ni familia en el mismo cromo. Si ya no queda uno que le vaya,
    recibe un mote general, que no lleva porqué (no sale de sus números). Devuelve { id: [{ nick, why }] }. */
function assignNicks(squad, d) {
  const texts = [...MOTES.map(m => m[0]), ...MOTES_GENERALES], jitter = str => { let h = 0; for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) | 0; return (Math.abs(h) % 1000) / 25000; };
  const pairs = [], props = {};
  squad.forEach((r, i) => {
    const c = props[r.id] = { n: d.ms.length, share: r.apps / d.ms.length, wr: r.pj ? r.w / r.pj : 0, draw: r.pj ? r.d / r.pj : 0, loss: r.pj ? r.l / r.pj : 0, gpm: r.g / Math.max(r.apps, 1) };
    MOTES.forEach(([, fit], k) => { const f = fit(r, c); if (f > 0) pairs.push([f, i, k]); });
    MOTES_GENERALES.forEach((t, k) => pairs.push([.05 + jitter(r.id + t), i, MOTES.length + k]));   // el repartido «al azar» siempre sale igual
  });
  pairs.sort((a, b) => b[0] - a[0] || a[1] - b[1] || a[2] - b[2]);
  const mine = Object.fromEntries(squad.map(r => [r.id, []])), fams = Object.fromEntries(squad.map(r => [r.id, new Set()])), used = new Set();
  const why = (r, k) => k < MOTES.length ? MOTES[k][2](r, props[r.id]) : "";
  for (let round = 1; round <= NICKS_PER_CROMO; round++) {
    pairs.forEach(([, i, k]) => {
      const r = squad[i], fam = MOTE_FAMILIA[k];
      if (mine[r.id].length >= round || used.has(k) || (fam && fams[r.id].has(fam))) return;
      mine[r.id].push({ nick: texts[k], why: why(r, k) }); used.add(k); if (fam) fams[r.id].add(fam);
    });
    // Más cromos que motes: se repite un general que ese no tenga
    squad.forEach(r => { if (mine[r.id].length < round) mine[r.id].push({ nick: MOTES_GENERALES.find(t => !mine[r.id].some(x => x.nick === t)), why: "" }); });
  }
  return mine;
}

/** Historias del Rewind de un año: [{ kind, emoji, kicker, title, big, sub, lines }]. null si no hay partidos. */
function rewindCards(year) {
  const d = rewindData(year);
  if (!d) return null;
  const P = d.people, regular = P.filter(r => r.apps >= REWIND_MIN), cards = [];
  const add = c => cards.push(Object.assign({ kind: "award", lines: [] }, c));
  const date = m => fmtDate(m.date || m.id);

  add({ kind: "intro", emoji: "🎬", kicker: groupName(), title: `Pachanga Rewind ${year}` });
  add({ kind: "numbers", emoji: "📊", kicker: "El año en números", title: `${cnt(d.ms.length, "partido", "partidos")}`,
    lines: [`⚽ ${cnt(d.goals, "gol", "goles")}${d.withResult ? ` (${(d.goals / d.withResult).toFixed(1).replace(".", ",")} por partido)` : ""}`, `👟 ${cnt(P.length, "jugador distinto", "jugadores distintos")}`] });
  if (d.withResult) add({ kind: "duel", emoji: "⚪⚫", kicker: "Blanco contra Oscuro", title: `${d.winsW} – ${d.winsD}`,
    lines: [`${cnt(d.draws, "empate", "empates")}`] });

  const pich = best(P, r => r.g);
  if (pich.length) add({ emoji: "🥇", kicker: "Pichichi", title: joinNames(names(pich)), big: cnt(pich[0].g, "gol", "goles") });
  const race = rewindRace(d, P);
  if (race.length >= 3 && race[race.length - 1].rows.length >= 2) add({ kind: "race", emoji: "🏁", kicker: "La carrera del pichichi", title: "", frames: race });
  const fijo = best(P, r => r.apps, 2);
  if (fijo.length) add({ emoji: "📅", kicker: "El fijo", title: joinNames(names(fijo)), big: `${fijo[0].apps} de ${d.ms.length} partidos` });
  const minPj = Math.max(REWIND_MIN, Math.ceil(d.withResult * .3));
  const amu = best(P.filter(r => r.pj >= minPj), r => r.w / r.pj, 1e-9);
  if (amu.length && amu[0].w) add({ emoji: "🍀", kicker: "El amuleto", title: joinNames(names(amu)), big: `${pct(amu[0].w, amu[0].pj)}% de victorias` });
  const racha = best(P, r => r.best, 2);
  if (racha.length) add({ emoji: "🔥", kicker: "La racha", title: joinNames(names(racha)), big: `${racha[0].best} victorias seguidas` });
  const pareja = best(d.pairs.filter(p => p.n >= 3), p => p.w * 1000 + pct(p.w, p.n), 1000);
  if (pareja.length) { const p = pareja[0]; add({ emoji: "🤝", kicker: "La pareja letal", title: `${BY[p.a.id] ? BY[p.a.id].n : p.a.name} y ${BY[p.b.id] ? BY[p.b.id].n : p.b.name}`, big: `${cnt(p.w, "victoria", "victorias")} juntos` }); }
  const riv = best(d.rivals, r => r.n, 3);
  if (riv.length) { const r = riv[0]; add({ emoji: "⚔️", kicker: "Enemigos íntimos", title: `${BY[r.a.id] ? BY[r.a.id].n : r.a.name} contra ${BY[r.b.id] ? BY[r.b.id].n : r.b.name}`, big: `${r.n} veces frente a frente` }); }
  if (d.biggest && d.biggest.diff >= 3) { const m = d.biggest.m; add({ emoji: "💥", kicker: "La mayor goleada", title: `${m.score.W} – ${m.score.D}`, big: date(m) }); }
  if (d.crazy && d.crazy.tot >= 8 && d.crazy.m !== (d.biggest && d.biggest.m)) { const m = d.crazy.m; add({ emoji: "🎢", kicker: "El partido más loco", title: `${m.score.W} – ${m.score.D}`, big: date(m) }); }
  if (d.hattricks.length) add({ emoji: "🎩", kicker: "Noches mágicas", title: cnt(d.hattricks.length, "hat-trick", "hat-tricks"), lines: d.hattricks.map(h => `${h.name}: ${h.n} goles · ${fmtDate(h.date)}`) });

  // La plantilla: un cromo para cada uno con al menos REWIND_MIN partidos, hasta 3 por historia (repartidos a partes iguales)
  const squad = regular.sort((a, b) => b.apps - a.apps || b.g - a.g || a.name.localeCompare(b.name, "es"));
  const nicks = assignNicks(squad, d);
  const pages = Math.ceil(squad.length / 3), cut = p => Math.round(p * squad.length / pages);
  for (let p = 0; p < pages; p++) {
    add({ kind: "squad", emoji: "🃏", kicker: `La plantilla del año${pages > 1 ? ` · ${p + 1}/${pages}` : ""}`, title: "",
      cromos: squad.slice(cut(p), cut(p + 1)).map(r => ({ name: r.name, nicks: nicks[r.id],
        stats: `${cnt(r.apps, "partido", "partidos")} · ${cnt(r.g, "gol", "goles")}${r.pj ? ` · ${r.w}V ${r.d}E ${r.l}D` : ""}` })) });
  }


  // Las estadísticas del año: los tres primeros puestos de cada cuenta; en cada puesto salen todos los empatados.
  // Con el interruptor de Estadísticas, quien solo vino a un partido ese año no entra.
  const SP = P.filter(r => !statsSkipOnce() || r.apps > 1);
  const top = (title, score, unit) => {
    const vals = [...new Set(SP.map(score).filter(v => v > 0))].sort((a, b) => b - a).slice(0, 3);
    return vals.length ? { title, rows: vals.map((v, i) => ({ medal: ["🥇", "🥈", "🥉"][i],
      name: joinNames(SP.filter(r => score(r) === v).map(r => r.name).sort((a, b) => a.localeCompare(b, "es"))), v: unit(v) })) } : null;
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

  add({ kind: "outro", emoji: "🙌", kicker: groupName(), title: `Gracias por ${year}` });
  return cards;
}

/* ---------- La carrera del pichichi ---------- */

const RW_MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

/** Goles acumulados partido a partido: un cuadro por cada partido, con todos los que han marcado hasta ese momento.
   Si el ajuste de Estadísticas lo pide, no entra quien solo vino a un partido ese año. */
function rewindRace(d, P) {
  const nm = {}, apps = {}; P.forEach(r => { nm[r.id] = r.name; apps[r.id] = r.apps; });
  const counts = id => !statsSkipOnce() || (apps[id] || 0) > 1;
  const acc = {}, frames = [];
  d.ms.forEach((m, n) => {
    SIDES.forEach(t => { const g = (m.goals && m.goals[t]) || {}; Object.keys(g).forEach(id => { if (g[id] > 0) acc[id] = (acc[id] || 0) + g[id]; }); });
    const iso = String(m.date || m.id);
    frames.push({ label: `Partido ${n + 1} · ${+iso.slice(8, 10) || ""} ${RW_MESES[+iso.slice(5, 7) - 1].slice(0, 3).toLowerCase()}`.replace("  ", " "),
      rows: Object.keys(acc).filter(id => acc[id] > 0 && counts(id)).map(id => ({ id, name: nm[id] || nameOf(id), g: acc[id] }))
        .sort((x, y) => y.g - x.g || x.name.localeCompare(y.name, "es")) });
  });
  return frames;
}

/* ---------- Publicar (para que lo vean todos) ---------- */

/** Año del Rewind publicado (en los ajustes del grupo), o null. */
const publishedRewind = () => /^\d{4}$/.test(String(settings.rewind || "")) ? String(settings.rewind) : null;

/** Publica el Rewind de un año (null para retirarlo). */
function setRewind(year) {
  settings = Object.assign({}, settings, { rewind: year || null });
  return db.doc("settings/general").set(Object.assign({}, settings));
}
