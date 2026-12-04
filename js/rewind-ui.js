"use strict";
/* Rewind en pantalla: el recuadro de Estadísticas (quien organiza lo ve y lo publica; los demás, cuando está publicado)
   y las historias a pantalla completa (tocar a la derecha avanza, a la izquierda vuelve). Cada historia se puede
   compartir como imagen vertical (1080 × 1920). Las historias las escribe rewind.js. */

const RW_COLORS = [["#06251a", "#1f8f5a", "#9bf0bf"], ["#2a0f46", "#9b3fd1", "#e9b6ff"], ["#3d1405", "#d65f1c", "#ffcf8a"], ["#07263f", "#2b8ee0", "#a6dcff"],
  ["#3a2a04", "#c4901a", "#ffe27a"], ["#3d0b16", "#d83a58", "#ffa9b8"], ["#06312f", "#1fb5a4", "#8ff0e0"]];
const RW_GOLD = "#ffd76a";
/** Las historias con fiesta: intro, pichichi y cierre llevan confeti. */
const rwFiesta = c => c.kind === "intro" || c.kind === "outro" || c.kind === "summary" || c.emoji === "🥇";
let rw = null;   // { year, cards, i }

/* ---------- Recuadro en Estadísticas ---------- */

function renderRewindBox() {
  const box = $("#rwbox"), years = histLoaded ? rewindYears() : [], pub = publishedRewind();
  if (!canEdit()) {
    box.innerHTML = pub && years.includes(pub) ? `<button class="rwopen" type="button" data-rw="${pub}"><span>🎬</span><b>Pachanga Rewind ${pub}</b><small>El año de la pachanga, en historias</small></button>` : "";
    return;
  }
  if (!years.length) { box.innerHTML = ""; return; }
  const sel = years.includes(rwBoxYear) ? rwBoxYear : years[0];
  box.innerHTML = `<section class="rwadmin"><h2>🎬 Rewind del año</h2>
    <div class="btns"><select id="rwyear" aria-label="Año">${years.map(y => `<option${y === sel ? " selected" : ""}>${y}</option>`).join("")}</select>
      <button class="btn ghost" type="button" data-rw="${sel}">Ver</button>
      ${pub === sel ? `<button class="btn ghost" type="button" id="rwpub" data-pub="">Retirar</button>` : `<button class="btn" type="button" id="rwpub" data-pub="${sel}">Publicar para todos</button>`}</div>
    <p class="hint">${pub ? `Publicado: el de ${pub}. Todos lo ven en Estadísticas.` : "Sin publicar: solo lo ves tú. Revísalo y publícalo cuando quieras."}</p></section>`;
}
let rwBoxYear = null;

$("#rwbox").addEventListener("change", e => { if (e.target.id === "rwyear") { rwBoxYear = e.target.value; renderRewindBox(); } });
$("#rwbox").addEventListener("click", e => {
  const open = e.target.closest("[data-rw]");
  if (open) { openRewind(open.dataset.rw); return; }
  const pub = e.target.closest("#rwpub");
  if (pub) setRewind(pub.dataset.pub || null)
    .then(() => { toast(pub.dataset.pub ? `Rewind ${pub.dataset.pub} publicado: ya lo ven todos.` : "Rewind retirado."); renderRewindBox(); })
    .catch(() => toast("No se pudo guardar."));
});

/* ---------- Historias ---------- */

const rwReduced = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Lo que dura cada historia en pantalla (las de mucho contenido, más). */
/** Cada cuadro de la carrera dura menos cuantos más partidos haya, para que la carrera entera no pase de ~40 s. */
const raceMs = c => Math.round(Math.max(500, Math.min(2000, 40000 / c.frames.length)));
const rwMs = c => c.kind === "race" ? c.frames.length * raceMs(c) + 3500 : ["squad", "stats", "clubs", "summary"].includes(c.kind) ? 9000 : 6000;
let rwTimer = 0, rwStart = 0, rwLeft = 0, rwHeld = false, rwRaceT = 0, rwNoClick = 0;

function openRewind(year) {
  const cards = rewindCards(year);
  if (!cards) { toast("Ese año no hay partidos."); return; }
  rw = { year, cards, i: 0, k: 0 };
  $("#rw").hidden = false; document.body.classList.add("rw-on");
  paintRewind();
}
function closeRewind() { clearTimeout(rwTimer); clearInterval(rwRaceT); rwHeld = false; rw = null; $("#rw").hidden = true; $("#rw").classList.remove("paused"); document.body.classList.remove("rw-on"); }
function stepRewind(d) {
  if (!rw) return;
  const i = rw.i + d;
  if (i >= rw.cards.length) { closeRewind(); return; }
  rw.i = Math.max(0, i); paintRewind();
}

/** Pasa sola a la siguiente historia (la última se queda); no lo hace con «reducir movimiento». */
function rwPlay() {
  clearTimeout(rwTimer);
  if (!rw || rwHeld || rwReduced() || rw.i >= rw.cards.length - 1) return;
  rwStart = Date.now(); rwTimer = setTimeout(() => stepRewind(1), rwLeft);
}
/** Mantener pulsado (o salir de la pestaña) congela la historia: el tiempo, la barra y la carrera. */
function rwHold() {
  if (!rw || rwHeld) return;
  rwHeld = true; clearInterval(rwRaceT);
  if (rwTimer) { clearTimeout(rwTimer); rwTimer = 0; rwLeft = Math.max(0, rwLeft - (Date.now() - rwStart)); }
  $("#rw").classList.add("paused");
}
function rwRelease() {
  if (!rw || !rwHeld) return;
  rwHeld = false; $("#rw").classList.remove("paused");
  rwPlay(); raceRun();
}

/* La carrera del pichichi: las barras suben y se ordenan cuadro a cuadro */
function raceRender(k, instant) {
  const c = rw.cards[rw.i], f = c.frames[k], max = Math.max(1, ...c.frames.map(x => x.rows[0] ? x.rows[0].g : 0));
  $$("#rwcard .rrow").forEach(el => {
    const rank = f.rows.findIndex(r => r.id === el.dataset.id), row = f.rows[rank], was = +el.dataset.g || 0;
    el.style.transition = instant ? "none" : "";
    el.style.setProperty("--rank", rank < 0 ? $$("#rwcard .rrow").length : rank);
    el.classList.remove("up"); if (!instant && row && row.g > was) { void el.offsetWidth; el.classList.add("up"); }   // se ilumina el que acaba de marcar
    el.dataset.g = row ? row.g : 0; el.style.setProperty("--w", row ? Math.round(row.g / max * 100) + "%" : "0%");
    el.classList.toggle("out", rank < 0); el.classList.toggle("lead", rank === 0);
    el.querySelector("em").textContent = row ? row.g : 0;
  });
  const m = $("#rwcard .racemonth"); if (m) m.textContent = f.label;
}
function raceRun() {
  clearInterval(rwRaceT);
  if (!rw || rw.cards[rw.i].kind !== "race") return;
  const last = rw.cards[rw.i].frames.length - 1;
  if (rw.k >= last) return;
  rwRaceT = setInterval(() => { rw.k++; raceRender(rw.k); if (rw.k >= last) clearInterval(rwRaceT); }, raceMs(rw.cards[rw.i]));
}

/* Las cifras suben desde 0 hasta su valor */
function rwCount() {
  if (rwReduced()) return;
  $$("#rwcard [data-n]").forEach(el => {
    const n = +el.dataset.n, t0 = performance.now() + 350;
    el.textContent = "0";
    const tick = now => {
      if (!el.isConnected) return;
      const p = Math.max(0, Math.min(1, (now - t0) / 900));
      el.textContent = Math.round(n * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
/** «8 goles» → el 8 es una cifra que sube. */
const countHTML = text => { const m = /^(\D*)(\d+)([\s\S]*)$/.exec(String(text)); return m ? `${esc(m[1])}<span data-n="${m[2]}">${m[2]}</span>${esc(m[3])}` : esc(text); };

function cardHTML(c) {
  if (c.kind === "stats") return `<p class="rwk">${esc(c.kicker)}</p><div class="rwstats">${c.blocks.map(b =>
    `<section class="rwblock"><h3>${esc(b.title)}</h3><ol>${b.rows.map(r => `<li><span>${r.medal}</span><b>${esc(r.name)}</b><em>${esc(r.v)}</em></li>`).join("")}</ol></section>`).join("")}</div>`;
  if (c.kind === "squad") return `<p class="rwk">${esc(c.kicker)}</p><div class="rwsquad">${c.cromos.map(k =>
    `<div class="cromo"><i aria-hidden="true">${esc([...k.name][0] || "?").toUpperCase()}</i><div><b>${esc(k.name)}</b><span class="nick">${esc(k.nick)}</span><small>${esc(k.stats)}</small></div></div>`).join("")}</div>`;
  if (c.kind === "race") {
    const ids = [...new Set(c.frames.flatMap(f => f.rows.map(r => r.id)))], name = {};
    c.frames.forEach(f => f.rows.forEach(r => { name[r.id] = r.name; }));
    const rh = Math.max(26, Math.min(44, Math.floor(520 / ids.length)));   // con muchos goleadores, filas más bajas
    return `<p class="rwk">${esc(c.kicker)}</p><div class="race" style="--n:${ids.length};--rh:${rh}px;--fs:${Math.max(.7, Math.min(1, rh / 44)).toFixed(2)}rem;--rt:${Math.round(raceMs(c) * .9)}ms">${ids.map(id => `<div class="rrow out" data-id="${esc(id)}"><b>${esc(name[id])}</b><span class="rbar"><i></i></span><em>0</em></div>`).join("")}</div><p class="racemonth"></p>`;
  }
  if (c.kind === "clubs") return `<p class="rwk">${esc(c.kicker)}</p><div class="rwclubs">${c.clubs.map(cl =>
    `<section class="club"><h3><span>${cl.emoji}</span>${esc(cl.name)}</h3><p>${esc(cl.sub)}</p><b>${esc(joinNames(cl.members))}</b></section>`).join("")}</div>`;
  if (c.kind === "summary") return `<p class="rwk">${esc(c.kicker)}</p><h2 class="rwt sum">${esc(c.title)}</h2><div class="rwtiles">${c.tiles.map(t =>
    `<div class="tile"><span class="te">${t.emoji}</span><small>${esc(t.label)}</small><b>${esc(t.value)}</b>${t.sub ? `<em>${esc(t.sub)}</em>` : ""}</div>`).join("")}</div>`;
  return `<div class="rwe"><span>${c.emoji}</span></div><p class="rwk">${esc(c.kicker)}</p><h2 class="rwt${c.title.length > 28 ? " long" : ""}">${c.kind === "numbers" ? countHTML(c.title) : esc(c.title)}</h2>`
    + (c.big ? `<p class="rwb">${/^\d/.test(c.big) ? countHTML(c.big) : esc(c.big)}</p>` : "") + (c.sub ? `<p class="rws">${esc(c.sub)}</p>` : "")
    + (c.lines.length ? `<ul class="rwl">${c.lines.map(l => `<li>${c.kind === "numbers" ? countHTML(l) : esc(l)}</li>`).join("")}</ul>` : "");
}

function paintRewind() {
  const c = rw.cards[rw.i], [a, b, acc] = RW_COLORS[rw.i % RW_COLORS.length];
  $("#rw").style.background = `linear-gradient(160deg,${a},${b})`; $("#rw").style.setProperty("--rwacc", acc);
  const colors = [acc, "#fff", RW_GOLD, b];
  $("#rwfx").innerHTML = rwFiesta(c) ? Array.from({ length: 28 }, (_, k) => `<span style="left:${Math.round(Math.random() * 100)}%;background:${colors[k % 4]};width:${6 + k % 5 * 2}px;height:${10 + k % 4 * 3}px;animation-duration:${(3.2 + Math.random() * 3).toFixed(1)}s;animation-delay:${(-Math.random() * 5).toFixed(1)}s"></span>`).join("") : "";
  $("#rwbars").innerHTML = rw.cards.map((_, i) => `<i class="${i < rw.i ? "done" : i === rw.i ? "now" : ""}"></i>`).join("");
  $("#rwcard").innerHTML = cardHTML(c);
  clearInterval(rwRaceT); clearTimeout(rwTimer); rwTimer = 0; rwHeld = false; $("#rw").classList.remove("paused");
  rwLeft = rwMs(c); rw.k = 0; $("#rwbars").style.setProperty("--rwdur", rwLeft + "ms");
  if (c.kind === "race") { if (rwReduced()) { rw.k = c.frames.length - 1; raceRender(rw.k, true); } else { raceRender(0, true); void $("#rwcard").offsetWidth; raceRun(); } }
  rwCount(); rwPlay();
}

$("#rwprev").addEventListener("click", () => { if (Date.now() > rwNoClick) stepRewind(-1); });
$("#rwnext").addEventListener("click", () => { if (Date.now() > rwNoClick) stepRewind(1); });
let rwHoldT = 0;
$("#rw").addEventListener("pointerdown", e => {
  if (e.target.closest("#rwshare, #rwclose")) return;
  clearTimeout(rwHoldT); rwHoldT = setTimeout(rwHold, 220);
});
["pointerup", "pointercancel", "pointerleave"].forEach(ev => $("#rw").addEventListener(ev, () => {
  clearTimeout(rwHoldT);
  if (rwHeld) { rwNoClick = Date.now() + 350; rwRelease(); }
}));
document.addEventListener("visibilitychange", () => { if (rw) { if (document.hidden) rwHold(); else rwRelease(); } });
$("#rwclose").addEventListener("click", closeRewind);
document.addEventListener("keydown", e => {
  if (!rw) return;
  if (e.key === "Escape") closeRewind(); else if (e.key === "ArrowRight") stepRewind(1); else if (e.key === "ArrowLeft") stepRewind(-1);
});
$("#rwshare").addEventListener("click", async e => {
  e.stopPropagation();
  if (!rw) return;
  const blob = await imageBlob(drawRewindCard(rw.cards[rw.i], rw.i)), file = `pachanga-rewind-${rw.year}-${rw.i + 1}.png`;
  if (!canShareFiles) { saveFile(file, blob); toast("Imagen guardada."); return; }
  try { await navigator.share({ files: [new File([blob], file, { type: "image/png" })], title: `Pachanga Rewind ${rw.year}` }); }
  catch (err) { if (err && err.name !== "AbortError") toast("No se pudo compartir la imagen."); }
});

/* ---------- Imagen de una historia (1080 × 1920) ---------- */

/** Escribe un texto centrado en varias líneas si no cabe; devuelve dónde acaba. */
function wrapCenter(c, text, x, y, max, lh) {
  const words = String(text).split(" "); let line = "";
  words.forEach(w => {
    const t = line ? line + " " + w : w;
    if (c.measureText(t).width > max && line) { c.fillText(line, x, y); y += lh; line = w; } else line = t;
  });
  if (line) { c.fillText(line, x, y); y += lh; }
  return y;
}

/** Parte un texto en líneas que quepan en max (con la fuente ya puesta). */
function wrapLines(c, text, max) {
  const out = []; let line = "";
  String(text).split(" ").forEach(w => { const t = line ? line + " " + w : w; if (c.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; });
  if (line) out.push(line);
  return out;
}

/** Fondo de las imágenes: degradado, luces de color, líneas de campo, franjas de césped y confeti en las historias de fiesta. */
function rwBackdrop(c, W, H, i, fiesta) {
  const [a, b, acc] = RW_COLORS[i % RW_COLORS.length];
  const g = c.createLinearGradient(0, 0, W * .6, H); g.addColorStop(0, a); g.addColorStop(1, b);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = "rgba(255,255,255,.035)"; for (let y = 0; y < H; y += 240) c.fillRect(0, y, W, 120);   // franjas de césped
  [[W * .15, H * .12, 700, .5], [W * .92, H * .82, 780, .38]].forEach(([x, y, r, al]) => {
    const rg = c.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, acc); rg.addColorStop(1, "rgba(0,0,0,0)");
    c.globalAlpha = al; c.fillStyle = rg; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
  });
  c.strokeStyle = "rgba(255,255,255,.1)"; c.lineWidth = 6;   // el campo
  c.strokeRect(50, 50, W - 100, H - 100);
  c.beginPath(); c.moveTo(50, H / 2); c.lineTo(W - 50, H / 2); c.stroke();
  c.beginPath(); c.arc(W / 2, H / 2, 260, 0, Math.PI * 2); c.stroke();
  c.strokeRect(W / 2 - 330, 50, 660, 250); c.strokeRect(W / 2 - 330, H - 300, 660, 250);
  if (fiesta) {
    let n = 7 + i * 13; const rnd = () => (n = n * 16807 % 2147483647) / 2147483647, cols = [acc, "#fff", RW_GOLD, b];
    for (let k = 0; k < 46; k++) {
      c.save(); c.translate(rnd() * W, rnd() * H * .9); c.rotate(rnd() * 6.28); c.globalAlpha = .55 + rnd() * .4;
      c.fillStyle = cols[k % 4]; c.fillRect(-8, -14, 16 + rnd() * 8, 28 + rnd() * 14); c.restore();
    }
  }
  const vg = c.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, H * .75); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.4)");
  c.fillStyle = vg; c.fillRect(0, 0, W, H);   // viñeta
  return acc;
}

function drawRewindCard(card, i) {
  const W = 1080, H = 1920, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d"), F = "Archivo, system-ui, sans-serif", acc = rwBackdrop(c, W, H, i, rwFiesta(card) && card.kind !== "summary");
  c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillStyle = "#fff";
  let y;
  if (card.kind === "squad") {
    c.globalAlpha = .75; c.font = `700 40px ${F}`; c.fillText(card.kicker.toUpperCase(), W / 2, 300); c.globalAlpha = 1;
    y = 400;
    card.cromos.forEach(k => {
      const cg = c.createLinearGradient(90, y, W - 90, y + 300); cg.addColorStop(0, "rgba(255,255,255,.28)"); cg.addColorStop(1, "rgba(255,255,255,.06)");
      c.fillStyle = cg; roundRect(c, 90, y, W - 180, 300, 28); c.fill();
      c.strokeStyle = "rgba(255,255,255,.4)"; c.lineWidth = 3; c.stroke();
      c.fillStyle = acc; roundRect(c, 90, y + 40, 12, 220, 6); c.fill();
      c.fillStyle = "#fff"; c.font = `800 62px ${F}`; c.fillText(fitText(c, k.name, W - 260), W / 2, y + 100);
      c.fillStyle = RW_GOLD; c.font = `700 38px ${F}`; c.fillText(fitText(c, k.nick, W - 260), W / 2, y + 170); c.fillStyle = "#fff";
      c.globalAlpha = .75; c.font = `500 34px ${F}`; c.fillText(fitText(c, k.stats, W - 260), W / 2, y + 235); c.globalAlpha = 1;
      y += 340;
    });
  } else if (card.kind === "stats") {
    c.globalAlpha = .75; c.font = `700 40px ${F}`; c.fillText(card.kicker.toUpperCase(), W / 2, 230); c.globalAlpha = 1;
    // Los nombres salen todos: si son muchos, la letra se achica hasta que la historia entre en la imagen
    const nameW = 520, plan = f => {
      c.font = `700 ${f}px ${F}`; const lh = Math.round(f * 1.15); let h = 0;
      const blocks = card.blocks.map(b => { const rows = b.rows.map(r => { const lines = wrapLines(c, r.name, nameW); return { r, lines, h: Math.max(80, 28 + lines.length * lh) }; });
        h += 58 + rows.reduce((t, x) => t + x.h + 12, 0) + 44; return { b, rows }; });
      return { blocks, h, lh };
    };
    let fs = 44, p = plan(fs);
    for (const f of [44, 38, 32, 28, 24, 20]) { fs = f; p = plan(f); if (p.h <= 1400) break; }
    y = 320;
    p.blocks.forEach(({ b, rows }) => {
      c.textAlign = "left"; c.globalAlpha = .75; c.font = `700 36px ${F}`; c.fillText(b.title.toUpperCase(), 100, y); c.globalAlpha = 1;
      y += 22;
      rows.forEach(({ r, lines, h }, ri) => {
        c.fillStyle = ri === 0 ? "rgba(255,215,106,.3)" : "rgba(255,255,255,.12)"; roundRect(c, 90, y, W - 180, h, 22); c.fill();
        if (ri === 0) { c.strokeStyle = "rgba(255,215,106,.7)"; c.lineWidth = 3; c.stroke(); }
        c.fillStyle = "#fff"; c.textBaseline = "middle"; const mid = y + h / 2;
        c.textAlign = "left"; c.font = `400 44px ${F}`; c.fillText(r.medal, 120, mid + 2);
        c.font = `700 ${fs}px ${F}`; lines.forEach((l, k) => c.fillText(l, 200, mid + 2 + (k - (lines.length - 1) / 2) * p.lh));
        c.textAlign = "right"; c.font = `500 38px ${F}`; c.globalAlpha = .85; c.fillText(r.v, W - 120, mid + 2); c.globalAlpha = 1;
        c.textBaseline = "alphabetic"; y += h + 12;
      });
      y += 44;
    });
    c.textAlign = "center";
  } else if (card.kind === "race") {
    c.globalAlpha = .75; c.font = `700 40px ${F}`; c.fillText(card.kicker.toUpperCase(), W / 2, 230); c.globalAlpha = 1;
    const last = card.frames[card.frames.length - 1], max = Math.max(1, last.rows[0].g), bx = 400, bwMax = W - 100 - bx - 130;
    const rh = Math.max(44, Math.min(120, Math.floor(980 / last.rows.length))), fz = Math.round(Math.min(44, rh * .5)), bh = Math.round(rh * .56);
    y = 330;
    last.rows.forEach((r, k) => {
      c.textAlign = "left"; c.fillStyle = "#fff"; c.font = `700 ${fz}px ${F}`; c.fillText(fitText(c, r.name, 270), 100, y + rh / 2 + fz * .35);
      c.fillStyle = k === 0 ? RW_GOLD : "rgba(255,255,255,.8)"; roundRect(c, bx, y + (rh - bh) / 2, Math.max(40, bwMax * r.g / max), bh, Math.min(22, bh / 3)); c.fill();
      c.fillStyle = "#fff"; c.textAlign = "right"; c.font = `800 ${Math.round(fz * 1.15)}px ${F}`; c.fillText(String(r.g), W - 100, y + rh / 2 + fz * .4);
      y += rh;
    });
    c.textAlign = "center"; c.globalAlpha = .75; c.font = `700 36px ${F}`; c.fillText("CUÁNDO CAMBIÓ EL LÍDER", W / 2, y + 90); c.globalAlpha = 1;
    y += 150;
    const stints = [];   // tramos seguidos con el mismo líder (o los mismos empatados)
    card.frames.forEach(f => {
      const lead = f.rows.filter(r => r.g === f.rows[0].g).map(r => r.name).join(" y ");
      if (!stints.length || stints[stints.length - 1].lead !== lead) stints.push({ lead, from: f.label.split(" · ")[1] });
    });
    const rowsMax = Math.max(0, Math.floor((1690 - (y + 150)) / 64));
    if (stints.length === 1) { c.textAlign = "center"; c.fillStyle = "#fff"; c.font = `600 46px ${F}`; wrapCenter(c, `${stints[0].lead} ${stints[0].lead.includes(" y ") ? "lideraron" : "lideró"} de principio a fin`, W / 2, y + 10, W - 200, 60); stints.length = 0; }
    const shown = stints.slice(-rowsMax * 2), colW = (W - 200) / 2, rows = Math.ceil(shown.length / 2);
    shown.forEach((st, k) => {
      const x = 100 + (k < rows ? 0 : colW), yy = y + (k % rows) * 64;
      c.textAlign = "left"; c.fillStyle = RW_GOLD; c.font = `700 32px ${F}`; c.fillText(st.from.toUpperCase(), x, yy);
      c.fillStyle = "#fff"; c.font = `600 36px ${F}`; c.fillText(fitText(c, st.lead, colW - 190), x + 170, yy);
    });
    c.textAlign = "center";
  } else if (card.kind === "clubs") {
    c.globalAlpha = .75; c.font = `700 40px ${F}`; c.fillText(card.kicker.toUpperCase(), W / 2, 230); c.globalAlpha = 1;
    const mw = W - 260, plan = f => {
      c.font = `600 ${f}px ${F}`; const lh = Math.round(f * 1.25);
      const rows = card.clubs.map(cl => { const lines = wrapLines(c, joinNames(cl.members), mw); return { cl, lines, h: 150 + lines.length * lh }; });
      return { rows, lh, h: rows.reduce((t, x) => t + x.h + 22, 0) };
    };
    let fs = 40, p = plan(fs);
    for (const f of [40, 34, 30, 27, 24, 21]) { fs = f; p = plan(f); if (p.h <= 1380) break; }
    y = 310;
    p.rows.forEach(({ cl, lines, h }) => {
      const cg = c.createLinearGradient(90, y, W - 90, y + h); cg.addColorStop(0, "rgba(255,255,255,.26)"); cg.addColorStop(1, "rgba(255,255,255,.06)");
      c.fillStyle = cg; roundRect(c, 90, y, W - 180, h, 28); c.fill(); c.strokeStyle = "rgba(255,255,255,.38)"; c.lineWidth = 3; c.stroke();
      c.fillStyle = acc; roundRect(c, 90, y + 30, 12, h - 60, 6); c.fill();
      c.textAlign = "left"; c.fillStyle = "#fff"; c.font = `800 46px ${F}`; c.fillText(fitText(c, `${cl.emoji} ${cl.name}`, W - 260), 130, y + 66);
      c.fillStyle = RW_GOLD; c.font = `600 32px ${F}`; c.fillText(fitText(c, cl.sub, W - 260), 130, y + 110);
      c.fillStyle = "#fff"; c.font = `600 ${fs}px ${F}`; lines.forEach((l, k) => c.fillText(l, 130, y + 160 + k * p.lh));
      y += h + 22;
    });
    c.textAlign = "center";
  } else if (card.kind === "summary") {
    c.globalAlpha = .75; c.font = `700 40px ${F}`; c.fillText(card.kicker.toUpperCase(), W / 2, 230); c.globalAlpha = 1;
    c.shadowColor = "rgba(0,0,0,.4)"; c.shadowBlur = 30; c.shadowOffsetY = 10;
    c.font = `800 88px ${F}`; c.fillText(fitText(c, card.title.toUpperCase(), W - 160), W / 2, 340);
    c.shadowColor = "transparent"; c.shadowBlur = 0; c.shadowOffsetY = 0;
    const gap = 22, tw = (W - 180 - gap) / 2, th = 230, n = card.tiles.length;
    card.tiles.forEach((t, k) => {
      const wide = n % 2 && k === n - 1, w = wide ? W - 180 : tw, x = 90 + (wide ? 0 : (k % 2) * (tw + gap)), ty = 430 + Math.floor(k / 2) * (th + gap);
      const cg = c.createLinearGradient(x, ty, x + w, ty + th); cg.addColorStop(0, "rgba(255,255,255,.28)"); cg.addColorStop(1, "rgba(255,255,255,.06)");
      c.fillStyle = cg; roundRect(c, x, ty, w, th, 26); c.fill(); c.strokeStyle = "rgba(255,255,255,.4)"; c.lineWidth = 3; c.stroke();
      c.textAlign = "left"; c.fillStyle = "#fff"; c.font = `50px ${F}`; c.fillText(t.emoji, x + 28, ty + 68); const lx = x + 28 + c.measureText(t.emoji).width + 18;
      c.globalAlpha = .8; c.font = `700 27px ${F}`; c.fillText(fitText(c, t.label.toUpperCase(), x + w - lx - 20), lx, ty + 62); c.globalAlpha = 1;
      c.fillStyle = k === 0 || k === 1 || k === 2 ? "#fff" : RW_GOLD; c.font = `800 62px ${F}`;
      if (c.measureText(t.value).width <= w - 56) { c.fillText(t.value, x + 28, ty + 150); if (t.sub) { c.fillStyle = "#fff"; c.globalAlpha = .8; c.font = `500 30px ${F}`; c.fillText(fitText(c, t.sub, w - 56), x + 28, ty + 200); c.globalAlpha = 1; } }
      else { c.font = `800 40px ${F}`; wrapLines(c, t.value, w - 56).slice(0, 3).forEach((l, q) => c.fillText(l, x + 28, ty + 128 + q * 44)); }
    });
    c.textAlign = "center";
  } else {
    const hg = c.createRadialGradient(W / 2, 540, 0, W / 2, 540, 360); hg.addColorStop(0, acc); hg.addColorStop(1, "rgba(0,0,0,0)");
    c.globalAlpha = .55; c.fillStyle = hg; c.fillRect(0, 150, W, 800); c.globalAlpha = 1; c.fillStyle = "#fff";   // halo del emoji
    c.shadowColor = "rgba(0,0,0,.4)"; c.shadowBlur = 40; c.shadowOffsetY = 14;
    c.font = `220px ${F}`; c.fillText(card.emoji, W / 2, 620);
    c.shadowColor = "transparent"; c.shadowBlur = 0; c.shadowOffsetY = 0;
    c.font = `700 40px ${F}`; const kt = card.kicker.toUpperCase(), kw = Math.min(W - 160, c.measureText(kt).width + 90);
    c.fillStyle = "rgba(255,255,255,.16)"; roundRect(c, (W - kw) / 2, 735, kw, 84, 42); c.fill();
    c.fillStyle = "#fff"; c.fillText(fitText(c, kt, W - 250), W / 2, 790);
    const ts = card.title.length <= 28 ? 116 : card.title.length <= 56 ? 90 : 70;
    c.shadowColor = "rgba(0,0,0,.4)"; c.shadowBlur = 30; c.shadowOffsetY = 10;
    c.font = `800 ${ts}px ${F}`; y = wrapCenter(c, card.title.toUpperCase(), W / 2, 960, W - 160, Math.round(ts * 1.08));
    c.shadowColor = "transparent"; c.shadowBlur = 0; c.shadowOffsetY = 0;
    if (card.big) {
      c.font = `800 70px ${F}`; const bw = c.measureText(card.big).width;
      if (bw <= W - 260) {
        const py = y + 10;
        c.fillStyle = "rgba(0,0,0,.28)"; roundRect(c, (W - bw) / 2 - 50, py, bw + 100, 120, 60); c.fill();
        c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 3; c.stroke();
        c.fillStyle = RW_GOLD; c.fillText(card.big, W / 2, py + 82); c.fillStyle = "#fff"; y = py + 120;
      } else { c.fillStyle = RW_GOLD; c.font = `800 60px ${F}`; y = wrapCenter(c, card.big, W / 2, y + 60, W - 160, 72); c.fillStyle = "#fff"; }
    }
    if (card.sub) { c.globalAlpha = .9; c.font = `500 46px ${F}`; y = wrapCenter(c, card.sub, W / 2, y + 70, W - 200, 60); c.globalAlpha = 1; }
    if (card.lines.length) { c.font = `600 42px ${F}`; y += 30; card.lines.forEach(l => { y = wrapCenter(c, l, W / 2, y + 20, W - 200, 54); }); }
  }
  c.fillStyle = acc; roundRect(c, W / 2 - 60, H - 190, 120, 8, 4); c.fill(); c.fillStyle = "#fff";
  c.globalAlpha = .75; c.font = `700 34px ${F}`; c.fillText(`PACHANGA REWIND ${rw ? rw.year : ""} · ${groupName().toUpperCase()}`, W / 2, H - 120); c.globalAlpha = 1;
  return cv;
}
