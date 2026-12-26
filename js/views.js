"use strict";
/* Navegación entre pestañas y repintado.
   El flujo es siempre el mismo: una acción cambia los datos o la pizarra y se llama a render() (o a la función
   de la pestaña afectada), que vuelve a pintar a partir del estado. */

const TABS = ["alin", "jug", "hist", "stats", "adm"];
const TITLES = { jug: "Jugadores", hist: "Historial", stats: "Estadísticas", adm: "Admin" };

/** Muestra la pestaña de st.tab y pone su título. */
function showTab() {
  // Quien solo ve tiene Partido, Historial y Estadísticas; a Admin (para entrar con su cuenta) llega con «Entrar», arriba
  if (!TABS.includes(st.tab) || (st.tab === "jug" && !canEdit())) st.tab = "alin";
  TABS.forEach(t => {
    $("#t-" + t).setAttribute("aria-selected", st.tab === t);
    $("#p-" + t).hidden = st.tab !== t;
  });
  paintTitle(); paintSubs();
}
/** Título de la pestaña (el de Partido es el día y la hora del partido, que puede cambiar al llegar los datos). */
const paintTitle = () => { $("#h1").textContent = st.tab === "alin" ? matchWhen() : TITLES[st.tab]; };

/** Repinta la pizarra y lo que depende de ella en Ajustes (formato y fecha). */
function render() { paintOptions(); paintTitle(); renderLineup(); }

/** Repinta todas las pestañas. */
function renderAll() { render(); renderPlayers(); renderHistory(); renderStats(); renderPayments(); }

const RENDER_TAB = { jug: () => renderPlayers(), hist: () => renderHistory(), stats: () => renderStats(), adm: () => renderPayments() };
// Con la app ya abierta, un enlace con #pestaña (o el del Rewind) solo cambia la dirección: también se atiende
addEventListener("hashchange", () => { if (readLink()) { rwLinkShown = false; save(); showTab(); renderRewindBox(); } });
$("#accbtn").addEventListener("click", () => { st.tab = "adm"; st.sub = Object.assign({}, st.sub, { adm: "opc" }); save(); showTab(); });
$(".tabs").addEventListener("click", e => {
  const b = e.target.closest(".tab"); if (!b) return;
  st.tab = b.dataset.tab; save(); showTab();
  if (RENDER_TAB[st.tab]) RENDER_TAB[st.tab]();
});

/* Subsecciones de Partido, Jugadores, Historial, Estadísticas y Admin. Un selector arriba de la pestaña enseña una parte cada vez
   (los elementos llevan data-subsec con las subsecciones en las que salen). En pantalla ancha se ve todo, salvo en Admin. */
const SUBS = { alin: ["apunt", "ali"], jug: ["fijos", "wild", "asis"], hist: ["lista", "cal"], stats: ["goles", "pj", "gep", "rw"], adm: ["opc", "pag"] };
const ADMIN_SUBS = ["rw", "pag", "fijos", "wild"];   // solo para quien organiza
const subOk = s => canEdit() || !ADMIN_SUBS.includes(s);
const subOf = tab => { const s = (st.sub || {})[tab]; return SUBS[tab].includes(s) && subOk(s) ? s : SUBS[tab].find(subOk); };
function paintSubs() {
  for (const t of Object.keys(SUBS)) {
    const sub = subOf(t);
    $("#p-" + t).dataset.sub = sub;
    document.querySelectorAll(`#p-${t} .subseg [data-sub]`).forEach(b => b.setAttribute("aria-pressed", b.dataset.sub === sub));
  }
}
function setSub(tab, sub) {
  st.sub = Object.assign({}, st.sub, { [tab]: sub }); save(); paintSubs();
  if (tab === "jug" && sub !== "asis") $("#newkind").value = sub === "wild" ? "wild" : "fijo";   // Añadir va a la lista que se ve
}
document.addEventListener("click", e => {
  const b = e.target.closest(".subseg [data-sub]"); if (!b) return;
  setSub(b.closest("[role=tabpanel]").id.slice(2), b.dataset.sub);
});
paintSubs();
