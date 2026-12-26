"use strict";
/* Rewind en pantalla: el recuadro de Estadísticas (quien organiza lo ve y lo publica; los demás, cuando está publicado)
   y las historias a pantalla completa (tocar a la derecha avanza, a la izquierda vuelve). Cada historia se puede
   compartir como imagen vertical (la dibuja rewind-image.js). Las historias las escribe rewind.js. */

/** Un fondo plano y un color vivo por historia, como las equipaciones: césped, negro estadio, naranja balón, azul noche, papel de programa y rojo derbi.
    fg: texto (RGB); acc: color vivo; on: texto sobre el color vivo. */
/* Colores de las historias: los verdes de la app (fondo, carpeta y pizarra), con texto crema y acento menta */
const RW_STYLES = [
  { bg: "#0f2017", fg: [238, 243, 239], acc: "#9ad6b0", on: "#16221b" },
  { bg: "#284e39", fg: [238, 243, 239], acc: "#9ad6b0", on: "#16221b" },
  { bg: "#1b3828", fg: [238, 243, 239], acc: "#9ad6b0", on: "#16221b" },
  { bg: "#0f2017", fg: [238, 243, 239], acc: "#9ad6b0", on: "#16221b" },
  { bg: "#2f5e44", fg: [238, 243, 239], acc: "#9ad6b0", on: "#16221b" },
  { bg: "#1d3327", fg: [238, 243, 239], acc: "#9ad6b0", on: "#16221b" }];
const rwStyle = i => RW_STYLES[i % RW_STYLES.length];
const rwAl = (st, a) => `rgba(${st.fg[0]},${st.fg[1]},${st.fg[2]},${a})`;
const rwFiesta = c => c.kind === "intro" || c.kind === "outro" || c.kind === "summary" || c.emoji === "🥇";
let rw = null;   // { year, cards, i }

/* ---------- Recuadro en Estadísticas ---------- */

function renderRewindBox() {
  const box = $("#rwbox"), years = histLoaded ? rewindYears() : [], pub = publishedRewind();
  // Quien organiza lo tiene en su propia subsección de Estadísticas; los demás ven el publicado arriba, en todas
  if (canEdit()) box.dataset.subsec = "rw"; else box.removeAttribute("data-subsec");
  paintSubs();
  if (!canEdit()) {
    // Si viene del enlace compartido (#rewind), el botón se ve y destaca; el Rewind se abre al tocarlo (así suena)
    if (location.hash === "#rewind" && !rwLinkShown && pub && years.includes(pub) && (rwLinkShown = true)) requestAnimationFrame(() => { const b = $("#rwbox .rwopen"); if (b) { b.classList.add("hi"); b.scrollIntoView({ block: "center" }); } });
    box.innerHTML = pub && years.includes(pub) ? `<button class="rwopen" type="button" data-rw="${pub}"><span>🎬</span><b>Pachanga Rewind ${pub}</b><small>El año de la pachanga, en historias</small></button>` : "";
    return;
  }
  if (!years.length) { box.innerHTML = histLoaded ? emptyHTML("El Rewind sale cuando haya partidos en el historial.", "alin", "Ir a Partido") : ""; return; }
  const sel = years.includes(rwBoxYear) ? rwBoxYear : years[0];
  box.innerHTML = `<section class="rwadmin"><h2>🎬 Rewind del año</h2>
    <div class="btns"><select id="rwyear" aria-label="Año">${years.map(y => `<option${y === sel ? " selected" : ""}>${y}</option>`).join("")}</select>
      <button class="btn ghost" type="button" data-rw="${sel}">Ver</button>
      ${pub === sel ? `<button class="btn ghost" type="button" id="rwpub" data-pub="">Retirar</button>` : `<button class="btn" type="button" id="rwpub" data-pub="${sel}">Publicar para todos</button>`}</div>
    ${pub === sel ? `<button class="btn" type="button" id="rwlink">${ico("external")} Compartir enlace</button>` : ""}
    <p class="hint">${pub ? `Publicado el de ${pub}.` : "Sin publicar: solo lo ves tú."}</p></section>`;
}
let rwBoxYear = null, rwLinkShown = false;

/** Enlace a la app que abre Estadísticas con el Rewind publicado a mano (#rewind), para mandarlo al grupo. */
async function shareRewindLink() {
  const pub = publishedRewind(), url = location.origin + location.pathname + "#rewind";
  const text = `🎬 Ya está el Pachanga Rewind ${pub}. Ábrelo con sonido:`;
  if (navigator.share) { try { await navigator.share({ title: `Pachanga Rewind ${pub}`, text, url }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast("Enlace copiado: pégalo en el grupo."); }
  catch (e) { toast(url); }
}

$("#rwbox").addEventListener("change", e => { if (e.target.id === "rwyear") { rwBoxYear = e.target.value; renderRewindBox(); } });
$("#rwbox").addEventListener("click", e => {
  const open = e.target.closest("[data-rw]");
  if (open) { openRewind(open.dataset.rw); return; }
  if (e.target.closest("#rwlink")) { shareRewindLink(); return; }
  const pub = e.target.closest("#rwpub");
  if (pub) setRewind(pub.dataset.pub || null)
    .then(() => { toast(pub.dataset.pub ? `Rewind ${pub.dataset.pub} publicado: ya lo ven todos.` : "Rewind retirado."); renderRewindBox(); })
    .catch(() => toast("No se pudo guardar."));
});

/* ---------- Historias ---------- */

const rwReduced = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Lo que dura cada historia en pantalla (las de mucho contenido, más). */
/** Cada cuadro de la carrera dura menos cuantos más partidos haya, para que la carrera entera no pase de ~40 s. */
const raceMs = () => 3000;   // por partido: primero suman los que ya estaban y, a mitad, entran los nuevos
const rwMs = c => c.kind === "race" ? c.frames.length * raceMs() + 2500 : ["squad", "stats", "summary"].includes(c.kind) ? 9000 : 6000;
let rwWipeT = 0, rwPending = null, rwWheelT = 0;
let rwTimer = 0, rwStart = 0, rwLeft = 0, rwHeld = false, rwRaceT = 0, rwNoClick = 0;

function openRewind(year) {
  const cards = rewindCards(year);
  if (!cards) { toast("Ese año no hay partidos."); return; }
  rw = { year, cards, i: 0, k: 0 };
  $("#rw").hidden = false; document.body.classList.add("rw-on");
  rwSound.open(); paintSoundBtn();
  paintRewind();
}
function closeRewind() { rwSound.close(); clearTimeout(rwWipeT); rwPending = null; $("#rw").classList.remove("painted"); $("#rwwipe").classList.remove("on", "back"); clearTimeout(rwTimer); clearInterval(rwRaceT); rwHeld = false; rw = null; $("#rw").hidden = true; $("#rw").classList.remove("paused"); document.body.classList.remove("rw-on"); }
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
  $("#rw").classList.add("paused"); rwSound.pause();
}
function rwRelease() {
  if (!rw || !rwHeld) return;
  rwHeld = false; $("#rw").classList.remove("paused");
  rwSound.resume(); rwPlay(); raceRun();
}

/* La carrera del pichichi: las barras suben y se ordenan cuadro a cuadro */
/** Pinta el partido k. partial: solo los goles de los que ya estaban en la lista (los nuevos entran después). */
function raceRender(k, instant, partial) {
  const c = rw.cards[rw.i], prev = partial ? new Set(k > 0 ? c.frames[k - 1].rows.map(r => r.id) : []) : null;
  const f = prev ? { label: c.frames[k].label, rows: c.frames[k].rows.filter(r => prev.has(r.id)) } : c.frames[k], max = Math.max(1, ...c.frames.map(x => x.rows[0] ? x.rows[0].g : 0));
  let scored = false;
  $$("#rwcard .rrow").forEach(el => {
    const rank = f.rows.findIndex(r => r.id === el.dataset.id), row = f.rows[rank], was = +el.dataset.g || 0;
    el.style.transition = instant ? "none" : "";
    el.style.setProperty("--rank", rank < 0 ? $$("#rwcard .rrow").length : rank);
    el.classList.remove("up"); if (!instant && row && row.g > was) { void el.offsetWidth; el.classList.add("up"); scored = true; }   // se ilumina el que acaba de marcar
    el.dataset.g = row ? row.g : 0; el.style.setProperty("--w", row ? Math.round(row.g / max * 100) + "%" : "0%");
    el.classList.toggle("out", rank < 0); el.classList.toggle("lead", !!row && row.g === f.rows[0].g);   // el pichichi de ese momento (o los empatados), en dorado
    el.querySelector("em").textContent = row ? row.g : 0;
  });
  // El partido en el que va la carrera, en una tarjeta junto al título que se ilumina al cambiar
  const now = $("#rwcard .racenow");
  if (now && now.textContent !== f.label) { now.textContent = f.label; if (!instant) { now.classList.remove("flash"); void now.offsetWidth; now.classList.add("flash"); } }
  if (scored) rwSound.goal();
}
function raceRun() {
  clearInterval(rwRaceT);
  if (!rw || rw.cards[rw.i].kind !== "race") return;
  const last = rw.cards[rw.i].frames.length - 1;
  if (rw.k >= last && !rw.ph) return;
  // Dos pasos por partido: rw.ph = 1 mientras solo han sumado los que ya estaban
  rwRaceT = setInterval(() => {
    if (rw.ph) { rw.ph = 0; raceRender(rw.k); } else { rw.k++; rw.ph = 1; raceRender(rw.k, false, true); }
    if (rw.k >= last && !rw.ph) clearInterval(rwRaceT);
  }, raceMs() / 2);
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
    `<div class="cromo"><i aria-hidden="true">${esc([...k.name][0] || "?").toUpperCase()}</i><div><b>${esc(k.name)}</b>${k.nicks.map(n => `<span class="nick">${esc(n.nick)}</span>${n.why ? `<span class="why">${esc(n.why)}</span>` : ""}`).join("")}<small>${esc(k.stats)}</small></div></div>`).join("")}</div>`;
  if (c.kind === "race") {
    const ids = [...new Set(c.frames.flatMap(f => f.rows.map(r => r.id)))], name = {};
    c.frames.forEach(f => f.rows.forEach(r => { name[r.id] = r.name; }));
    const rh = Math.max(26, Math.min(44, Math.floor(520 / ids.length)));   // con muchos goleadores, filas más bajas
    return `<div class="racehead"><p class="rwk">${esc(c.kicker)}</p><span class="racenow"></span></div><div class="race" style="--n:${ids.length};--rh:${rh}px;--fs:${Math.max(.7, Math.min(1, rh / 44)).toFixed(2)}rem;--rt:${Math.round(raceMs() / 2 * .9)}ms">${ids.map(id => `<div class="rrow out" data-id="${esc(id)}"><b>${esc(name[id])}</b><span class="rbar"><i></i></span><em>0</em></div>`).join("")}</div>`;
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
  $("#rwhint").hidden = rw.i > 1 || rwReduced();
  const colors = [st.acc, `rgb(${st.fg.join(",")})`, st.acc, `rgb(${st.fg.join(",")})`];
  $("#rwfx").innerHTML = rwFiesta(c) ? Array.from({ length: 26 }, (_, k) => `<span style="left:${Math.round(Math.random() * 100)}%;background:${colors[k % 4]};width:${7 + k % 4 * 3}px;height:${7 + k % 3 * 3}px;animation-duration:${(3.2 + Math.random() * 3).toFixed(1)}s;animation-delay:${(-Math.random() * 5).toFixed(1)}s"></span>`).join("") : "";
  $("#rwbars").innerHTML = rw.cards.map((_, i) => `<i class="${i < rw.i ? "done" : i === rw.i ? "now" : ""}"></i>`).join("");
  $("#rwcard").innerHTML = cardHTML(c);
  clearInterval(rwRaceT); clearTimeout(rwTimer); rwTimer = 0; rwHeld = false; $("#rw").classList.remove("paused");
  rwLeft = rwMs(c); rw.k = 0; $("#rwbars").style.setProperty("--rwdur", rwLeft + "ms");
  if (c.kind === "race") { if (rwReduced()) { rw.k = c.frames.length - 1; raceRender(rw.k, true); } else { rw.ph = 1; raceRender(0, true, true); void $("#rwcard").offsetWidth; raceRun(); } }   // empieza con la lista vacía
  rwCount(); rwPlay(); rwSound.card(c);
}

/* Sonido de grada (rewind-sound.js): botón para silenciarlo, que se recuerda en este dispositivo */
const SPK = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>';
function paintSoundBtn() {
  const b = $("#rwsound"), m = rwSound.muted;
  b.innerHTML = SPK + (m ? '<path d="M17 9l5 6M22 9l-5 6"/></svg>' : '<path d="M16.5 8.5a5 5 0 0 1 0 7M19.5 5.5a9 9 0 0 1 0 13"/></svg>');
  b.setAttribute("aria-pressed", String(m)); b.setAttribute("aria-label", m ? "Activar el sonido" : "Silenciar");
}
$("#rwsound").addEventListener("click", () => { rwSound.toggle(); paintSoundBtn(); });

$("#rwprev").addEventListener("click", () => { if (Date.now() > rwNoClick) stepRewind(-1); });
$("#rwnext").addEventListener("click", () => { if (Date.now() > rwNoClick) stepRewind(1); });
let rwHoldT = 0;
$("#rw").addEventListener("pointerdown", e => {
  if (e.target.closest("#rwshare, #rwclose, #rwsound")) return;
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
$("#rw").addEventListener("pointerdown", e => { rwSwipe = e.target.closest("#rwshare, #rwclose, #rwsound") ? null : { x: e.clientX, y: e.clientY }; });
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
