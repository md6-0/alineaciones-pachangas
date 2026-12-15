"use strict";
/* Ficha de jugador (pestaña Estadísticas): se marca a quien se quiera en una ventana y se crea una imagen (1080 px de ancho) con las
   estadísticas de cada uno, en el estilo cartel de la app. Solo lleva datos públicos: nunca la media ni la asistencia.
   Usa computeStats y scoreRanks (stats.js) y la cabecera, la carpeta y fitText (share-image.js). */

/** Lo que cuenta la ficha de un jugador: partidos, goles, G/E/P (de los partidos con resultado), puesto de goleador, hat-tricks. */
function playerSheet(id) {
  const ms = statsMatches(), { all, scorers: sc } = computeStats(ms), r = all.find(x => x.id === id) || { g: 0, pj: 0, w: 0, d: 0, l: 0 };
  let apps = 0, hat = 0;
  ms.forEach(m => {
    if (SIDES.some(t => (Array.isArray(m[t]) ? m[t] : []).some(p => p.id === id))) apps++;
    if (SIDES.some(t => ((m.goals && m.goals[t]) || {})[id] >= 3)) hat++;
  });
  const i = sc.findIndex(x => x.id === id), rank = i >= 0 ? scoreRanks(sc)[i] : null;
  return { id, name: (BY[id] && BY[id].n) || r.name || "", pos: BY[id] ? BY[id].pos : [], apps, g: r.g, pj: r.pj, w: r.w, d: r.d, l: r.l, hat, rank,
    gpm: apps ? r.g / apps : 0, winPct: r.pj ? Math.round(r.w / r.pj * 100) : null };
}

const dec1 = n => n.toFixed(1).replace(".", ",");

/** Dibuja la ficha de un jugador y devuelve el canvas. */
async function drawPlayerSheet(id) {
  try { await document.fonts.ready; } catch {}
  const s = playerSheet(id), W = 1080, M = 48, top = 330, tabH = 62, bodyY = top + tabH, th = 250, bodyH = 28 + 2 * (th + 24) + 6 + 150 + 28, H = bodyY + bodyH + 64;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d"), font = posterFont(c);
  // Título: el nombre, de un tamaño que quepa
  const name = s.name.toUpperCase(); let size = 104;
  for (; size > 44; size -= 6) { font(`700 ${size}px`, true); if (c.measureText(name).width <= W - 2 * M) break; }
  posterHead(c, name, size, false);

  // Posiciones y partidos, debajo del título
  c.textBaseline = "middle"; c.textAlign = "left";
  let px = M;
  (s.pos.length ? s.pos : []).forEach(p => {
    c.font = `700 24px ${POSTER_F}`; c.letterSpacing = "3px";
    const w = c.measureText(p).width + 40;
    c.fillStyle = "rgba(154,214,176,.16)"; c.beginPath(); c.roundRect(px, 232, w, 46, 23); c.fill();
    c.strokeStyle = "rgba(154,214,176,.5)"; c.lineWidth = 2; c.stroke();
    c.fillStyle = POSTER_ACC; c.fillText(p, px + 20, 256); px += w + 12;
  });
  c.letterSpacing = "0px";

  // Carpeta con las cifras
  const label = `FICHA ${statsPeriod().toUpperCase()}`;
  font("700 28px", true); c.letterSpacing = "2px";
  folder(c, M, bodyY, W - 2 * M, bodyH, { top: [c.measureText(label).width + 56, tabH, POSTER_ACC] });
  c.fillStyle = "#16221b"; c.textBaseline = "middle"; c.fillText(label, M + 28, top + tabH / 2 + 2); c.letterSpacing = "0px";

  // 2×2 cifras grandes
  const gx = M + 28, gw = W - 2 * M - 56, tw = (gw - 24) / 2, gy = bodyY + 28;
  const tiles = [["PARTIDOS", String(s.apps), s.pj < s.apps ? `${s.pj} con resultado` : ""],
    ["GOLES", String(s.g), s.apps ? `${dec1(s.gpm)} por partido` : ""],
    ["VICTORIAS", String(s.w), s.winPct === null ? "Sin resultados aún" : `${s.winPct} % de los partidos`],
    ["PUESTO GOLEADOR", s.rank ? "#" + s.rank : "—", s.hat ? cnt(s.hat, "hat-trick", "hat-tricks") : (s.g ? "" : "Aún sin goles")]];
  tiles.forEach(([k, v, sub], i) => {
    const x = gx + (i % 2) * (tw + 24), y = gy + Math.floor(i / 2) * (th + 24);
    c.fillStyle = "rgba(0,0,0,.2)"; c.beginPath(); c.roundRect(x, y, tw, th, 14); c.fill();
    c.textAlign = "center"; c.textBaseline = "middle";
    font("700 118px", true); c.fillStyle = i === 1 ? POSTER_ACC : "#eef3ef"; c.fillText(v, x + tw / 2, y + 100);
    c.fillStyle = POSTER_ACC; c.font = `600 20px ${POSTER_F}`; c.letterSpacing = "3px"; c.fillText(k, x + tw / 2, y + 180); c.letterSpacing = "0px";
    c.fillStyle = "#b9cdc0"; c.font = `500 24px ${POSTER_F}`; c.fillText(sub, x + tw / 2, y + 217);
  });

  // G / E / P
  const ry = gy + 2 * (th + 24) + 6, rh = 150, cw = (gw - 2 * 24) / 3;
  [["GANADOS", s.w, POSTER_ACC], ["EMPATADOS", s.d, "#c9a24a"], ["PERDIDOS", s.l, "#d98a7a"]].forEach(([k, v, col], i) => {
    const x = gx + i * (cw + 24);
    c.fillStyle = "rgba(0,0,0,.2)"; c.beginPath(); c.roundRect(x, ry, cw, rh, 14); c.fill();
    c.fillStyle = col; c.fillRect(x + 22, ry + 22, 36, 5);
    c.textAlign = "center"; c.textBaseline = "middle";
    font("700 70px", true); c.fillStyle = "#eef3ef"; c.fillText(String(v), x + cw / 2, ry + 78);
    c.fillStyle = "#b9cdc0"; c.font = `600 18px ${POSTER_F}`; c.letterSpacing = "3px"; c.fillText(k, x + cw / 2, ry + 125); c.letterSpacing = "0px";
  });
  c.textBaseline = "alphabetic"; c.textAlign = "left";
  return cv;
}

/* ---------- La ventana para elegir jugadores ---------- */
const fichadlg = $("#fichadlg"), fichalist = $("#fichalist"), fichago = $("#fichago");
const fichaChecks = () => Array.from($$("#fichalist input[type=checkbox]"));
function paintFichaGo() {
  const n = fichaChecks().filter(i => i.checked).length;
  fichago.disabled = !n; fichago.textContent = n > 1 ? `Crear ${n} fichas` : "Crear ficha";
}

$("#fichabtn").addEventListener("click", () => {
  if (!histLoaded || !matches.length) { toast("Todavía no hay partidos."); return; }
  const rows = P.map(p => ({ id: p.id, name: p.n, apps: playerSheet(p.id).apps })).sort((a, b) => b.apps - a.apps || a.name.localeCompare(b.name, "es"));
  fichalist.innerHTML = rows.map(r => `<label class="fichaopt"><input type="checkbox" value="${esc(r.id)}"><span>${esc(r.name)}</span><small>${cnt(r.apps, "partido", "partidos")}</small></label>`).join("");
  paintFichaGo(); fichadlg.showModal();
});
fichalist.addEventListener("change", paintFichaGo);
$("#fichaall").addEventListener("click", () => { fichaChecks().forEach(i => { i.checked = true; }); paintFichaGo(); });
$("#fichanone").addEventListener("click", () => { fichaChecks().forEach(i => { i.checked = false; }); paintFichaGo(); });
$("#fichacancel").addEventListener("click", () => fichadlg.close());
fichadlg.addEventListener("click", e => { if (e.target === fichadlg) fichadlg.close(); });   // un clic fuera la cierra

const slug = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "jugador";

fichago.addEventListener("click", async () => {
  const ids = fichaChecks().filter(i => i.checked).map(i => i.value);
  if (!ids.length) return;
  fichago.disabled = true; fichago.textContent = "Creando…";
  try {
    const files = [];
    for (const id of ids) files.push({ name: `pachanga-ficha-${slug(playerSheet(id).name)}.png`, blob: await imageBlob(await drawPlayerSheet(id)) });
    fichadlg.close();
    const asFiles = files.map(f => new File([f.blob], f.name, { type: "image/png" }));
    if (canShareFiles && navigator.canShare({ files: asFiles })) {
      try { await navigator.share({ files: asFiles, title: files.length > 1 ? "Fichas" : "Ficha" }); }
      catch (e) { if (e && e.name !== "AbortError") toast("No se pudieron compartir las fichas."); }
    } else {
      for (const f of files) { saveFile(f.name, f.blob); await new Promise(r => setTimeout(r, 350)); }
      toast(files.length > 1 ? `${files.length} fichas guardadas.` : "Ficha guardada.");
    }
  } catch { toast("No se pudieron crear las fichas."); }
  finally { paintFichaGo(); }
});
