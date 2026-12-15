"use strict";
/* Clasificaciones para compartir desde la pestaña Estadísticas, en texto (WhatsApp) o en imagen (1080 px de ancho):
   solo los goleadores, o las tres (goleadores, partidos jugados y ganados/empatados/perdidos).
   Usa computeStats y scoreRanks (stats.js) y la cabecera, la carpeta y fitText (share-image.js). */

const MEDALS = ["🥇", "🥈", "🥉"];
const MEDAL_COLORS = ["#c9a24a", "#b9c0c4", "#b0774a"];
const scorers = () => computeStats(statsMatches()).scorers;
/** Subtítulo: el grupo y cuántos partidos hay en el historial. */
const scorersSub = () => `${groupName()} · ${statsPeriod()} · ${cnt(statsMatches().length, "partido", "partidos")}`;

/** Goleadores en texto: puesto (medalla para los tres primeros puestos), goles y partidos jugados. */
function scorersText() {
  const rows = scorers(), rk = scoreRanks(rows);
  return [`⚽ Goleadores · ${scorersSub()}`, "",
    ...rows.map((r, i) => `${rk[i] <= 3 ? MEDALS[rk[i] - 1] : rk[i] + "."} ${r.name}: ${cnt(r.g, "gol", "goles")} (${r.pj} PJ)`)].join("\n");
}

/** Dibuja la imagen de los goleadores y devuelve el canvas, como un cartel: la tabla va en una carpeta con una pestaña verde.
    Los goles, destacados; los partidos jugados, más pequeños y apagados. La cabecera y la carpeta son las de share-image.js. */
async function drawScorersImage() {
  try { await document.fonts.ready; } catch {}
  const rows = scorers(), rk = scoreRanks(rows);
  const W = 1080, M = 48, top = 250, tabH = 62, body = top + tabH, headH = 62, rowH = 78, bodyH = headH + rows.length * rowH + 22, H = body + bodyH + 64;
  const x0 = M + 28, nameX = x0 + 76, pjC = W - M - 90, golC = pjC - 160;   // centro de cada columna de números
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d"), font = posterFont(c);
  posterHead(c, "GOLEADORES", 84, false);

  // Carpeta verde; en la pestaña, los partidos del historial
  const label = `${statsPeriod()} · ${cnt(statsMatches().length, "partido", "partidos")}`.toUpperCase();
  font("700 28px", true); c.letterSpacing = "2px";
  const tw = c.measureText(label).width + 56;
  folder(c, M, body, W - 2 * M, bodyH, { top: [tw, tabH, POSTER_ACC] });
  c.fillStyle = "#16221b"; c.textBaseline = "middle"; c.fillText(label, M + 28, top + tabH / 2 + 2);
  c.letterSpacing = "0px";

  // Cabecera de la tabla
  c.fillStyle = POSTER_ACC; c.font = `600 18px ${POSTER_F}`; c.letterSpacing = "3px";
  const hy = body + headH / 2 + 4;
  c.textAlign = "left"; c.fillText("JUGADOR", nameX, hy);
  c.textAlign = "center"; c.fillText("GOLES", golC, hy); c.fillText("PJ", pjC, hy);
  c.letterSpacing = "0px";

  rows.forEach((r, i) => {
    const y = body + headH + i * rowH, mid = y + rowH / 2, podium = rk[i] <= 3;
    c.fillStyle = "rgba(255,255,255,.07)"; c.fillRect(x0, y, W - 2 * x0, 2);
    // Puesto: disco de color para los tres primeros, número suelto para el resto
    c.textBaseline = "middle"; c.textAlign = "center";
    if (podium) {
      c.beginPath(); c.arc(x0 + 24, mid, 24, 0, 7); c.fillStyle = MEDAL_COLORS[rk[i] - 1]; c.fill();
      c.fillStyle = "#16191a"; c.font = `700 24px ${POSTER_F}`;
    } else { c.fillStyle = "#a9c3b3"; c.font = `600 24px ${POSTER_F}`; }
    c.fillText(String(rk[i]), x0 + 24, mid + 1);
    // Goles en grande; partidos jugados, pequeños y apagados
    font("700 46px", true); c.fillStyle = "#eef3ef"; c.fillText(String(r.g), golC, mid + 1);
    c.fillStyle = "#b9cdc0"; c.font = `500 26px ${POSTER_F}`; c.fillText(String(r.pj), pjC, mid + 1);
    // Nombre en el espacio que queda hasta los goles
    c.textAlign = "left"; c.fillStyle = "#eef3ef"; c.font = `${podium ? 600 : 500} 30px ${POSTER_F}`;
    c.fillText(fitText(c, r.name, golC - 70 - nameX), nameX, mid + 1);
  });
  c.textBaseline = "alphabetic"; c.textAlign = "left";
  return cv;
}

/** Puesto de cada fila (lista ya ordenada): los empatados según key comparten puesto (1, 2, 2, 4…). */
const ranksBy = (rows, key) => rows.map(r => rows.findIndex(x => key(x) === key(r)) + 1);
const medal = n => n <= 3 ? MEDALS[n - 1] : n + ".";

/** Las tres clasificaciones, con lo necesario para pintarlas: título, filas, puesto, y las columnas de números. */
function rankings() {
  const { scorers: sc, played, record } = computeStats(statsMatches());
  return [
    { title: "Goleadores", rows: sc, rank: scoreRanks(sc), cols: [["GOLES", r => r.g, "big"], ["PJ", r => r.pj, "soft"]], text: r => `${cnt(r.g, "gol", "goles")} (${r.pj} PJ)` },
    { title: "Partidos jugados", rows: played, rank: ranksBy(played, r => r.pj), cols: [["PJ", r => r.pj, "big"]], text: r => cnt(r.pj, "partido", "partidos") },
    { title: "Ganados, empatados y perdidos", rows: record, rank: ranksBy(record, r => r.w + "/" + r.l + "/" + r.d), cols: [["G", r => r.w, "win"], ["E", r => r.d, "plain"], ["P", r => r.l, "plain"]], text: r => `${r.w}G ${r.d}E ${r.l}P` }
  ].filter(t => t.rows.length);
}

/** Las tres clasificaciones en texto: un bloque por clasificación. */
function rankingsText() {
  const icons = { "Goleadores": "⚽", "Partidos jugados": "🏃", "Ganados, empatados y perdidos": "✅" };
  return [`📊 Clasificaciones · ${scorersSub()}`, ...rankings().map(t => ["", `${icons[t.title]} ${t.title}`, ...t.rows.map((r, i) => `${medal(t.rank[i])} ${r.name}: ${t.text(r)}`)].join("\n"))].join("\n");
}

/** Dibuja la imagen con las tres clasificaciones: una carpeta con su pestaña verde por cada una, una debajo de otra. */
async function drawRankingsImage() {
  try { await document.fonts.ready; } catch {}
  const tabs = rankings(), W = 1080, M = 48, top = 250, tabH = 62, headH = 56, rowH = 62, gap = 74;
  let H = top + 40;
  tabs.forEach(t => { H += tabH + headH + t.rows.length * rowH + 24 + gap - 40; });
  H += 70;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d"), font = posterFont(c);
  posterHead(c, "CLASIFICACIONES", 76, false);
  const x0 = M + 28, nameX = x0 + 70;
  let y = top;
  tabs.forEach(t => {
    const body = y + tabH, bodyH = headH + t.rows.length * rowH + 24;
    const label = t.title.toUpperCase();
    font("700 28px", true); c.letterSpacing = "2px";
    folder(c, M, body, W - 2 * M, bodyH, { top: [c.measureText(label).width + 56, tabH, POSTER_ACC] });
    c.fillStyle = "#16221b"; c.textBaseline = "middle"; c.textAlign = "left"; c.fillText(label, M + 28, y + tabH / 2 + 2);
    // Columnas de números, de derecha a izquierda
    const colW = t.cols.length > 2 ? 100 : 150, cx = i => W - M - 60 - (t.cols.length - 1 - i) * colW;
    c.fillStyle = POSTER_ACC; c.font = `600 18px ${POSTER_F}`; c.letterSpacing = "3px";
    const hy = body + headH / 2 + 4;
    c.textAlign = "left"; c.fillText("JUGADOR", nameX, hy);
    c.textAlign = "center"; t.cols.forEach(([h], i) => c.fillText(h, cx(i), hy));
    c.letterSpacing = "0px";
    t.rows.forEach((r, i) => {
      const ry = body + headH + i * rowH, mid = ry + rowH / 2, n = t.rank[i];
      c.fillStyle = "rgba(255,255,255,.07)"; c.fillRect(x0, ry, W - 2 * x0, 2);
      c.textBaseline = "middle"; c.textAlign = "center";
      if (n <= 3) { c.beginPath(); c.arc(x0 + 22, mid, 21, 0, 7); c.fillStyle = MEDAL_COLORS[n - 1]; c.fill(); c.fillStyle = "#16191a"; c.font = `700 22px ${POSTER_F}`; }
      else { c.fillStyle = "#a9c3b3"; c.font = `600 22px ${POSTER_F}`; }
      c.fillText(String(n), x0 + 22, mid + 1);
      t.cols.forEach(([, v, kind], k) => {
        if (kind === "big") { font("700 40px", true); c.fillStyle = "#eef3ef"; }
        else if (kind === "win") { font("700 36px", true); c.fillStyle = POSTER_ACC; }
        else if (kind === "soft") { c.font = `500 24px ${POSTER_F}`; c.fillStyle = "#b9cdc0"; }
        else { c.font = `500 30px ${POSTER_F}`; c.fillStyle = "#c9d6ce"; }
        c.fillText(String(v(r)), cx(k), mid + 1);
      });
      c.textAlign = "left"; c.fillStyle = "#eef3ef"; c.font = `${n <= 3 ? 600 : 500} 28px ${POSTER_F}`;
      c.fillText(fitText(c, r.name, cx(0) - colW / 2 - 16 - nameX), nameX, mid + 1);
    });
    y += tabH + bodyH + gap - 40;
  });
  c.textBaseline = "alphabetic"; c.textAlign = "left";
  return cv;
}

/* ---------- Menú «Compartir» de Estadísticas ---------- */
const scmenu = $("#scmenu");
const SWHAT = {
  scorers: { sub: "Goleadores en texto", text: scorersText, draw: drawScorersImage, file: "pachanga-goleadores.png", title: "Goleadores" },
  all: { sub: "Las 3 clasificaciones en texto", text: rankingsText, draw: drawRankingsImage, file: "pachanga-clasificaciones.png", title: "Clasificaciones" }
};
const swhat = () => SWHAT[st.simg] || SWHAT.scorers;
/** Avisa y devuelve false si todavía no hay nada que compartir de lo elegido. */
function needStats() {
  const ok = histLoaded && (st.simg === "all" ? rankings().length : scorers().length);
  if (!ok) toast(st.simg === "all" ? "Todavía no hay estadísticas." : "Todavía no hay goles apuntados.");
  return !!ok;
}
/** Marca la opción elegida y prepara el enlace de WhatsApp con su texto. */
function paintSWhat() {
  const w = swhat();
  $$("#swhatseg button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.swhat === st.simg)));
  $$("#scmenu .swtxt").forEach(s => { s.textContent = w.sub; });
  if (histLoaded && needStatsQuiet()) setTextLinks(scmenu, w.text());
}
const needStatsQuiet = () => st.simg === "all" ? rankings().length > 0 : scorers().length > 0;
$("#swhatseg").addEventListener("click", e => {
  const b = e.target.closest("button[data-swhat]"); if (!b) return;
  st.simg = b.dataset.swhat; save(); paintSWhat();
});
dropMenu($("#scbtn"), scmenu, { open: () => { if (!needStats()) return false; paintSWhat(); }, keep: "#swhatseg" });
imageButtons(scmenu, swhat, needStats);
