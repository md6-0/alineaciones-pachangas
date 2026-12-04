"use strict";
/* Rewind en pantalla: el recuadro de Estadísticas (quien organiza lo ve y lo publica; los demás, cuando está publicado)
   y las historias a pantalla completa (tocar a la derecha avanza, a la izquierda vuelve). Cada historia se puede
   compartir como imagen vertical (1080 × 1920). Las historias las escribe rewind.js. */

/** Un fondo plano y un color vivo por historia, como las equipaciones: césped, negro estadio, naranja balón, azul noche, papel de programa y rojo derbi.
    fg: texto (RGB); acc: color vivo; on: texto sobre el color vivo. */
const RW_STYLES = [
  { bg: "#0d5c33", fg: [244, 241, 232], acc: "#e6ff4d", on: "#0b0d0c" },
  { bg: "#0b0d0c", fg: [244, 241, 232], acc: "#e6ff4d", on: "#0b0d0c" },
  { bg: "#ff5a1f", fg: [11, 13, 12], acc: "#f4f1e8", on: "#0b0d0c" },
  { bg: "#0b2a6b", fg: [244, 241, 232], acc: "#ffd23f", on: "#0b0d0c" },
  { bg: "#f1ecdf", fg: [11, 13, 12], acc: "#0d5c33", on: "#f4f1e8" },
  { bg: "#d4152e", fg: [244, 241, 232], acc: "#ffd23f", on: "#0b0d0c" }];
const rwStyle = i => RW_STYLES[i % RW_STYLES.length];
const rwAl = (st, a) => `rgba(${st.fg[0]},${st.fg[1]},${st.fg[2]},${a})`;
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
const rwMs = c => c.kind === "race" ? c.frames.length * raceMs(c) + 3500 : ["squad", "stats", "summary"].includes(c.kind) ? 9000 : 6000;
let rwWipeT = 0, rwPending = null, rwWheelT = 0;
let rwTimer = 0, rwStart = 0, rwLeft = 0, rwHeld = false, rwRaceT = 0, rwNoClick = 0;

function openRewind(year) {
  const cards = rewindCards(year);
  if (!cards) { toast("Ese año no hay partidos."); return; }
  rw = { year, cards, i: 0, k: 0 };
  $("#rw").hidden = false; document.body.classList.add("rw-on");
  paintRewind();
}
function closeRewind() { clearTimeout(rwWipeT); rwPending = null; $("#rw").classList.remove("painted"); $("#rwwipe").classList.remove("on", "back"); clearTimeout(rwTimer); clearInterval(rwRaceT); rwHeld = false; rw = null; $("#rw").hidden = true; $("#rw").classList.remove("paused"); document.body.classList.remove("rw-on"); }
function stepRewind(d) {
  if (!rw) return;
  const i = rw.i + d;
  if (i >= rw.cards.length) { closeRewind(); return; }
  rw.dir = d; rw.i = Math.max(0, i); paintRewind();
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
/** Cada letra sube desde detrás de una máscara, una tras otra. */
function kin(text) {
  let n = 0;
  return String(text).split(" ").map(w => `<span class="w">${[...w].map(ch => `<span class="l" style="--i:${Math.min(n++, 30)}">${esc(ch)}</span>`).join("")}</span>`).join(" ");
}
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
  if (c.kind === "summary") return `<p class="rwk">${esc(c.kicker)}</p><h2 class="rwt sum kin">${kin(c.title)}</h2><div class="rwtiles">${c.tiles.map(t =>
    `<div class="tile"><span class="te">${t.emoji}</span><small>${esc(t.label)}</small><b>${esc(t.value)}</b>${t.sub ? `<em>${esc(t.sub)}</em>` : ""}</div>`).join("")}</div>`;
  return `<div class="rwe"><span>${c.emoji}</span></div><p class="rwk">${esc(c.kicker)}</p><h2 class="rwt${c.title.length > 28 ? " long" : ""}${c.kind === "numbers" ? "" : " kin"}">${c.kind === "numbers" ? countHTML(c.title) : kin(c.title)}</h2>`
    + (c.big ? `<p class="rwb">${/^\d/.test(c.big) ? countHTML(c.big) : esc(c.big)}</p>` : "")
    + (c.lines.length ? `<ul class="rwl">${c.lines.map(l => `<li>${c.kind === "numbers" ? countHTML(l) : esc(l)}</li>`).join("")}</ul>` : "");
}

/** Los colores del texto cambian al momento; los del fondo (la «escena»), cuando termina el relevo, para que no se vean mezclados. */
function rwApplyContent(el, st) {
  el.style.setProperty("--rbg", st.bg); el.style.setProperty("--rfgc", st.fg.join(" ")); el.style.setProperty("--racc", st.acc); el.style.setProperty("--ron", st.on);
}
function rwApplyScene(el, st) { el.style.setProperty("--sbg", st.bg); el.style.setProperty("--sfgc", st.fg.join(" ")); }
function paintRewind() {
  const c = rw.cards[rw.i], st = rwStyle(rw.i), el = $("#rw"), wipe = $("#rwwipe"), dir = rw.dir || 0, anim = dir && !rwReduced() && el.classList.contains("painted");
  if (rwPending) { clearTimeout(rwWipeT); rwApplyScene(el, rwPending); rwPending = null; wipe.classList.remove("on", "back"); }   // acaba el relevo anterior
  if (anim) {   // el color nuevo sube desde abajo (o baja desde arriba si se vuelve atrás) y tapa al anterior
    rwApplyScene(wipe, st); wipe.classList.remove("on", "back"); void wipe.offsetWidth; wipe.classList.add("on"); wipe.classList.toggle("back", dir < 0);
    rwApplyContent(el, st);
    rwPending = st; rwWipeT = setTimeout(() => { rwApplyScene(el, st); rwPending = null; wipe.classList.remove("on", "back"); }, 600);
  } else { rwApplyContent(el, st); rwApplyScene(el, st); }
  el.classList.add("painted"); el.dataset.kind = c.kind;
  const card = $("#rwcard"); card.style.setProperty("--base", anim ? ".32s" : ".02s"); card.style.setProperty("--from", dir < 0 ? "-70px" : "70px");
  $("#rwnum").textContent = String(rw.i + 1).padStart(2, "0");
  const tape = `${c.kicker} ★ PACHANGA REWIND ${rw.year} ★ `.toUpperCase(), big = `${c.kicker} `.toUpperCase();
  $("#rwmarq").innerHTML = `<div class="tape"><div class="tt"><span>${esc(tape.repeat(5))}</span><span>${esc(tape.repeat(5))}</span></div></div><div class="giant"><div class="tt"><span>${esc(big.repeat(4))}</span><span>${esc(big.repeat(4))}</span></div></div>`;
  $("#rwhint").hidden = rw.i > 1 || rwReduced();
  ["#rwnum", "#rwmarq"].forEach(q => { const e = $(q); e.style.animation = "none"; void e.offsetWidth; e.style.animation = ""; });   // vuelven a aparecer con cada historia
  const colors = [st.acc, `rgb(${st.fg.join(",")})`, st.acc, `rgb(${st.fg.join(",")})`];
  $("#rwfx").innerHTML = rwFiesta(c) ? Array.from({ length: 26 }, (_, k) => `<span style="left:${Math.round(Math.random() * 100)}%;background:${colors[k % 4]};width:${7 + k % 4 * 3}px;height:${7 + k % 3 * 3}px;animation-duration:${(3.2 + Math.random() * 3).toFixed(1)}s;animation-delay:${(-Math.random() * 5).toFixed(1)}s"></span>`).join("") : "";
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
  if (e.key === "Escape") closeRewind();
  else if (["ArrowRight", "ArrowDown", "PageDown"].includes(e.key)) stepRewind(1);
  else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) stepRewind(-1);
});
/* Deslizar hacia arriba pasa a la siguiente (como en las stories de móvil); hacia abajo, a la anterior. También la rueda. */
let rwSwipe = null;
$("#rw").addEventListener("pointerdown", e => { rwSwipe = e.target.closest("#rwshare, #rwclose") ? null : { x: e.clientX, y: e.clientY }; });
$("#rw").addEventListener("pointerup", e => {
  const s0 = rwSwipe; rwSwipe = null;
  if (!s0 || !rw) return;
  const dy = e.clientY - s0.y, dx = e.clientX - s0.x;
  if (Math.abs(dy) > 70 && Math.abs(dy) > Math.abs(dx) * 1.5) { rwNoClick = Date.now() + 350; stepRewind(dy < 0 ? 1 : -1); }
});
$("#rw").addEventListener("wheel", e => {
  if (!rw || Math.abs(e.deltaY) < 20 || Date.now() < rwWheelT) return;
  rwWheelT = Date.now() + 700; stepRewind(e.deltaY > 0 ? 1 : -1);
}, { passive: true });
$("#rwshare").addEventListener("click", async e => {
  e.stopPropagation();
  if (!rw) return;
  const blob = await imageBlob(drawRewindCard(rw.cards[rw.i], rw.i)), file = `pachanga-rewind-${rw.year}-${rw.i + 1}.png`;
  if (!canShareFiles) { saveFile(file, blob); toast("Imagen guardada."); return; }
  try { await navigator.share({ files: [new File([blob], file, { type: "image/png" })], title: `Pachanga Rewind ${rw.year}` }); }
  catch (err) { if (err && err.name !== "AbortError") toast("No se pudo compartir la imagen."); }
});

/* ---------- Imagen de una historia (1080 × 1920) ---------- */

/** Parte un texto en líneas que quepan en max (con la fuente ya puesta). */
function wrapLines(c, text, max) {
  const out = []; let line = "";
  String(text).split(" ").forEach(w => { const t = line ? line + " " + w : w; if (c.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; });
  if (line) out.push(line);
  return out;
}

/** Texto en varias líneas pegado a la izquierda; devuelve la y donde acaba (con la fuente ya puesta). */
function wrapLeft(c, text, x, y, max, lh) {
  wrapLines(c, text, max).forEach(l => { c.fillText(l, x, y); y += lh; });
  return y;
}
/** Fuente de la imagen: cond la hace estrecha, como los títulos de la app. */
function rwFont(c, spec, cond) { c.font = `${spec} Archivo, system-ui, sans-serif`; if ("fontStretch" in c) c.fontStretch = cond ? "condensed" : "normal"; }
/** Tamaño de letra más grande (hasta from) con el que el texto cabe en max; pone la fuente y devuelve el tamaño. */
function rwFit(c, text, weight, from, min, max, cond) {
  let z = from; rwFont(c, `${weight} ${z}px`, cond);
  while (z > min && c.measureText(text).width > max) { z -= 2; rwFont(c, `${weight} ${z}px`, cond); }
  return z;
}
/** Etiqueta inclinada, como los rótulos de las retransmisiones; devuelve su ancho. */
function rwTag(c, st, text, x, y, size = 34) {
  rwFont(c, `800 ${size}px`, true); if ("letterSpacing" in c) c.letterSpacing = `${Math.round(size * .14)}px`;
  const t = text.toUpperCase(), w = Math.min(920, c.measureText(t).width + 56), h = Math.round(size * 1.7);
  c.save(); c.translate(x, y); c.transform(1, 0, -.2, 1, 0, 0);
  c.fillStyle = st.acc; c.fillRect(0, -h, w, h);
  c.fillStyle = st.on; c.textAlign = "left"; c.fillText(fitText(c, t, w - 44), 24, -h * .3); c.restore();
  if ("letterSpacing" in c) c.letterSpacing = "0px";
  return w;
}

/** Fondo de las imágenes: color plano, franjas de césped, grano, líneas de campo, el número de camiseta gigante y, en las de fiesta, confeti. */
function rwBackdrop(c, W, H, i, fiesta) {
  const st = rwStyle(i), al = a => rwAl(st, a);
  let n = 11 + i * 17; const rnd = () => (n = n * 16807 % 2147483647) / 2147483647;
  c.fillStyle = st.bg; c.fillRect(0, 0, W, H);
  c.fillStyle = al(.05); for (let x = 0; x < W; x += 208) c.fillRect(x, 0, 104, H);   // franjas de césped
  c.fillStyle = "rgba(0,0,0,.07)"; for (let k = 0; k < 5200; k++) c.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 2, 2 + rnd() * 2);   // grano
  c.save(); c.textAlign = "right"; c.strokeStyle = al(.14); c.lineWidth = 7; rwFont(c, "800 1250px", true);
  c.strokeText(String(i + 1).padStart(2, "0"), W + 30, H - 140); c.restore();   // número de camiseta
  c.strokeStyle = al(.16); c.lineWidth = 6;   // el campo
  c.strokeRect(50, 50, W - 100, H - 100);
  c.beginPath(); c.moveTo(50, H / 2); c.lineTo(W - 50, H / 2); c.stroke();
  c.beginPath(); c.arc(W / 2, H / 2, 260, 0, Math.PI * 2); c.stroke();
  c.strokeRect(W / 2 - 330, 50, 660, 250); c.strokeRect(W / 2 - 330, H - 300, 660, 250);
  if (fiesta) {
    for (let k = 0; k < 40; k++) {
      c.save(); c.translate(rnd() * W, rnd() * H * .9); c.rotate(rnd() * 6.28); c.fillStyle = k % 2 ? st.acc : al(.9);
      const z = 14 + rnd() * 14; c.fillRect(-z / 2, -z / 2, z, z); c.restore();
    }
  }
  return st;
}

function drawRewindCard(card, i) {
  const W = 1080, H = 1920, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d"), st = rwBackdrop(c, W, H, i, rwFiesta(card) && card.kind !== "summary"), al = a => rwAl(st, a), fg = al(1), acc = st.acc;
  c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillStyle = fg;
  const X = 90;
  let y;
  const panel = (x, py, w, h, r = 8, hot = false) => {   // cajas planas con borde, como las de un marcador
    c.fillStyle = hot ? acc : al(.1); roundRect(c, x, py, w, h, r); c.fill();
    c.strokeStyle = hot ? acc : al(.38); c.lineWidth = 3; c.stroke(); c.fillStyle = hot ? st.on : fg;
  };
  if (card.kind === "squad") {
    rwTag(c, st, card.kicker, X, 270); y = 360;
    card.cromos.forEach(k => {
      panel(X, y, W - 180, 300);
      c.fillStyle = acc; c.fillRect(X, y, 16, 300);
      c.fillStyle = fg; rwFont(c, "800 78px", true); c.fillText(fitText(c, k.name.toUpperCase(), W - 300), X + 56, y + 108);
      c.fillStyle = acc; rwFont(c, "700 42px", false); c.fillText(fitText(c, k.nick, W - 300), X + 56, y + 175);
      c.fillStyle = al(.8); rwFont(c, "500 34px", false); c.fillText(fitText(c, k.stats, W - 300), X + 56, y + 240);
      y += 340;
    });
  } else if (card.kind === "stats") {
    rwTag(c, st, card.kicker, X, 270);
    // Los nombres salen todos: si son muchos, la letra se achica hasta que la historia entre en la imagen
    const nameW = 520, plan = f => {
      rwFont(c, `700 ${f}px`, false); const lh = Math.round(f * 1.15); let h = 0;
      const blocks = card.blocks.map(b => { const rows = b.rows.map(r => { const lines = wrapLines(c, r.name, nameW); return { r, lines, h: Math.max(80, 28 + lines.length * lh) }; });
        h += 58 + rows.reduce((t, x) => t + x.h + 12, 0) + 44; return { b, rows }; });
      return { blocks, h, lh };
    };
    let fs = 44, p = plan(fs);
    for (const f of [44, 38, 32, 28, 24, 20]) { fs = f; p = plan(f); if (p.h <= 1400) break; }
    y = 350;
    p.blocks.forEach(({ b, rows }) => {
      c.textAlign = "left"; c.fillStyle = al(.75); rwFont(c, "800 38px", true); c.fillText(b.title.toUpperCase(), 100, y); y += 22;
      rows.forEach(({ r, lines, h }, ri) => {
        panel(X, y, W - 180, h, 8, ri === 0);
        c.textBaseline = "middle"; const mid = y + h / 2;
        c.textAlign = "left"; rwFont(c, "400 44px", false); c.fillText(r.medal, 120, mid + 2);
        rwFont(c, `700 ${fs}px`, false); lines.forEach((l, k) => c.fillText(l, 200, mid + 2 + (k - (lines.length - 1) / 2) * p.lh));
        c.textAlign = "right"; rwFont(c, "500 38px", false); c.fillText(r.v, W - 120, mid + 2);
        c.textBaseline = "alphabetic"; y += h + 12;
      });
      y += 44;
    });
    c.textAlign = "left";
  } else if (card.kind === "race") {
    rwTag(c, st, card.kicker, X, 270);
    const last = card.frames[card.frames.length - 1], max = Math.max(1, last.rows[0].g), bx = 400, bwMax = W - 100 - bx - 130;
    const rh = Math.max(44, Math.min(120, Math.floor(980 / last.rows.length))), fz = Math.round(Math.min(44, rh * .5)), bh = Math.round(rh * .56);
    y = 350;
    last.rows.forEach((r, k) => {
      c.textAlign = "left"; c.fillStyle = fg; rwFont(c, `800 ${fz}px`, true); c.fillText(fitText(c, r.name.toUpperCase(), 270), 100, y + rh / 2 + fz * .35);
      c.fillStyle = al(.12); c.fillRect(bx, y + (rh - bh) / 2, bwMax, bh);
      c.fillStyle = k === 0 ? acc : al(.85); c.fillRect(bx, y + (rh - bh) / 2, Math.max(40, bwMax * r.g / max), bh);
      c.fillStyle = fg; c.textAlign = "right"; rwFont(c, `800 ${Math.round(fz * 1.15)}px`, true); c.fillText(String(r.g), W - 100, y + rh / 2 + fz * .4);
      y += rh;
    });
    c.textAlign = "left"; c.fillStyle = al(.75); rwFont(c, "800 38px", true); c.fillText("CUÁNDO CAMBIÓ EL LÍDER", 100, y + 90); c.fillStyle = fg;
    y += 150;
    const stints = [];   // tramos seguidos con el mismo líder (o los mismos empatados)
    card.frames.forEach(f => {
      const lead = f.rows.filter(r => r.g === f.rows[0].g).map(r => r.name).join(" y ");
      if (!stints.length || stints[stints.length - 1].lead !== lead) stints.push({ lead, from: f.label.split(" · ")[1] });
    });
    const rowsMax = Math.max(0, Math.floor((1690 - y) / 64));
    if (stints.length === 1) { c.fillStyle = fg; rwFont(c, "700 46px", false); wrapLeft(c, `${stints[0].lead} ${stints[0].lead.includes(" y ") ? "lideraron" : "lideró"} de principio a fin`, 100, y + 10, W - 200, 60); stints.length = 0; }
    const shown = stints.slice(-rowsMax * 2), colW = (W - 200) / 2, rows = Math.ceil(shown.length / 2);
    shown.forEach((t, k) => {
      const x = 100 + (k < rows ? 0 : colW), yy = y + (k % rows) * 64;
      c.fillStyle = acc; rwFont(c, "800 34px", true); c.fillText(t.from.toUpperCase(), x, yy);
      c.fillStyle = fg; rwFont(c, "700 38px", false); c.fillText(fitText(c, t.lead, colW - 190), x + 170, yy);
    });
  } else if (card.kind === "summary") {
    rwTag(c, st, card.kicker, X, 270);
    c.fillStyle = fg; rwFit(c, card.title.toUpperCase(), 800, 170, 60, W - 180, true); c.fillText(fitText(c, card.title.toUpperCase(), W - 180), X, 440);
    const gap = 22, tw = (W - 180 - gap) / 2, th = 220, n = card.tiles.length;
    card.tiles.forEach((t, k) => {
      const wide = n % 2 && k === n - 1, w = wide ? W - 180 : tw, x = X + (wide ? 0 : (k % 2) * (tw + gap)), ty = 500 + Math.floor(k / 2) * (th + gap);
      panel(x, ty, w, th);
      c.textAlign = "left"; c.fillStyle = fg; rwFont(c, "50px", false); c.fillText(t.emoji, x + 26, ty + 66); const lx = x + 26 + c.measureText(t.emoji).width + 16;
      c.fillStyle = al(.8); rwFit(c, t.label.toUpperCase(), 800, 27, 18, x + w - lx - 20, true); c.fillText(fitText(c, t.label.toUpperCase(), x + w - lx - 20), lx, ty + 60);
      c.fillStyle = k < 3 ? fg : acc; rwFont(c, "800 78px", true);
      if (c.measureText(t.value.toUpperCase()).width <= w - 52) { c.fillText(t.value.toUpperCase(), x + 26, ty + 148); if (t.sub) { c.fillStyle = al(.8); rwFont(c, "500 30px", false); c.fillText(fitText(c, t.sub, w - 52), x + 26, ty + 196); c.fillStyle = fg; } }
      else { rwFont(c, "800 48px", true); wrapLines(c, t.value.toUpperCase(), w - 52).slice(0, 3).forEach((l, q) => c.fillText(l, x + 26, ty + 126 + q * 48)); }
    });
  } else {
    // Historia de premio: pegatina con el emoji, rótulo, título gigante y el dato en una caja de color
    const cy = 640;
    c.save(); c.translate(X + 120, cy); c.rotate(-.14);
    c.fillStyle = acc; c.beginPath(); c.arc(0, 0, 120, 0, Math.PI * 2); c.fill();
    c.strokeStyle = st.bg; c.lineWidth = 8; c.beginPath(); c.arc(0, 0, 136, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = acc; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, 144, 0, Math.PI * 2); c.stroke();
    c.textAlign = "center"; c.fillStyle = fg; rwFont(c, "150px", false); c.fillText(card.emoji, 0, 52); c.restore();
    const tapeT = `${card.kicker} ★ PACHANGA REWIND ${rw ? rw.year : ""} ★ `.toUpperCase();
    c.save(); c.translate(W / 2, 250); c.rotate(-.07); c.fillStyle = acc; c.fillRect(-W, -36, W * 2, 72);   // cinta
    c.fillStyle = st.on; c.textAlign = "left"; rwFont(c, "800 30px", true); if ("letterSpacing" in c) c.letterSpacing = "6px"; c.fillText(tapeT.repeat(6), -W / 2 - 40, 11);
    if ("letterSpacing" in c) c.letterSpacing = "0px"; c.restore();
    c.save(); c.translate(0, 470); c.rotate(.0); c.strokeStyle = al(.3); c.lineWidth = 3; rwFont(c, "800 190px", true); c.textAlign = "left";
    c.strokeText(`${card.kicker.toUpperCase()} `.repeat(4), -60, 0); c.restore();   // rótulo gigante hueco
    c.textAlign = "left"; rwTag(c, st, card.kicker, X, 920);
    const len = card.title.length, ts = len <= 10 ? 300 : len <= 18 ? 220 : len <= 28 ? 160 : len <= 56 ? 118 : 90;
    c.fillStyle = fg; rwFont(c, `800 ${ts}px`, true); y = wrapLeft(c, card.title.toUpperCase(), X, 1010 + ts * .8, W - 180, Math.round(ts * .9));
    if (card.big) {
      const t = card.big.toUpperCase(); rwFont(c, "800 100px", true);
      if (c.measureText(t).width <= W - 300) {
        const bh = 130, bw = c.measureText(t).width + 70, by = y + 20;
        c.save(); c.translate(X, by); c.transform(1, 0, -.18, 1, 0, 0);
        c.fillStyle = al(.28); c.fillRect(12, 12, bw, bh); c.fillStyle = acc; c.fillRect(0, 0, bw, bh);
        c.fillStyle = st.on; c.fillText(t, 36, 102); c.restore();
        y = by + bh;
      } else { c.fillStyle = acc; rwFont(c, "800 76px", true); y = wrapLeft(c, t, X, y + 90, W - 180, 84); c.fillStyle = fg; }
    }
    if (card.lines.length) { rwFont(c, "700 44px", false); y += 50; card.lines.forEach(l => { c.fillStyle = acc; c.fillRect(X, y - 36, 10, 46); c.fillStyle = fg; y = wrapLeft(c, l, X + 30, y, W - 220, 56) + 10; }); }
  }
  c.fillStyle = acc; c.fillRect(0, H - 64, W, 14);
  c.fillStyle = al(.85); c.textAlign = "left"; rwFont(c, "800 32px", true); if ("letterSpacing" in c) c.letterSpacing = "4px";
  c.fillText(fitText(c, `PACHANGA REWIND ${rw ? rw.year : ""} · ${groupName().toUpperCase()}`, W - 180), X, H - 100);
  if ("letterSpacing" in c) c.letterSpacing = "0px";
  return cv;
}
