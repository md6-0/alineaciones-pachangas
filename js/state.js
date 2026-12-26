"use strict";
/* Estado de la app en memoria y preferencias guardadas en este dispositivo. */

/* ---------- Preferencias (localStorage, clave pach-v4) ---------- */
const PREFS_KEY = "pach-v4";
let st = {
  // Lo siguiente es del próximo partido y llega del servidor (next/current, ver next-match.js); aquí queda lo último que llegó
  date: null,         // día del partido (2026-11-05) o null para hoy
  time: null,         // hora del partido ("12:00") o null
  mode: "8",          // formato: "7", "8" u "11" (por defecto, 8 vs 8)
  tab: "alin",        // pestaña abierta
  img: "lineup",      // qué se comparte (texto e imagen): "lineup" (la alineación) o "teams" (solo los jugadores de cada equipo)
  simg: "scorers"     // qué se comparte de Estadísticas: "scorers" (los goleadores) o "all" (las 3 clasificaciones)
};
try { const s = JSON.parse(localStorage.getItem(PREFS_KEY) || "null"); if (s && typeof s === "object") st = Object.assign(st, s); } catch {}
["ratings", "psort", "sort", "sel", "myName", "datePast", "form", "me"].forEach(k => delete st[k]);   // preferencias de versiones anteriores
if (!FORMS[st.mode]) st.mode = "8";
if (st.simg !== "all") st.simg = "scorers";
// Las direcciones #jugadores, #historial… abren esa pestaña
const HASH_TABS = { "#jugadores": "jug", "#historial": "hist", "#estadisticas": "stats", "#pagos": "adm:pag", "#opciones": "adm:opc", "#admin": "adm" };
// El enlace del Rewind publicado (?rewind, o #rewind en los de antes) abre Estadísticas con el botón del Rewind destacado
let rewindLink = false;
function readLink() {
  if (/^\?rewind\b/.test(location.search) || location.hash === "#rewind") {
    rewindLink = true; st.tab = "stats"; st.sub = Object.assign({}, st.sub, { stats: "rw" });
    try { history.replaceState(null, "", location.pathname); } catch {}   // que al recargar no vuelva a forzarlo
    return true;
  }
  if (HASH_TABS[location.hash]) { st.tab = HASH_TABS[location.hash]; return true; }
  return false;
}
readLink();
// Pagos y Opciones son ahora subsecciones de Admin (también si venían de una versión anterior)
if (/^(pag|opc)$/.test(st.tab)) st.tab = "adm:" + st.tab;
if (st.tab.startsWith("adm:")) { st.sub = Object.assign({}, st.sub, { adm: st.tab.slice(4) }); st.tab = "adm"; }

const save = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(st)); } catch {} };

/* ---------- Datos (llegan de db.js) ---------- */
let loaded = false;      // ya han llegado los jugadores
let histLoaded = false;  // ya ha llegado el historial
let failed = false;      // no se pudieron leer los datos
let rawPlayers = {};     // jugadores tal como están guardados (para la copia de seguridad y el borrado)
let P = [];              // jugadores ya calculados (ver players.js), en el orden de la lista
let BY = {};             // los mismos, por id
let matches = [];        // partidos del historial, del más reciente al más antiguo
let settings = {};       // ajustes compartidos con los datos (nombre del grupo)

/* ---------- Pizarra ---------- */
// Dónde está cada apuntado: { id: { team: "W"|"D", zone: "pitch", x, y } } o { team, zone: "bench" }. x e y en % del campo.
let layout = {};

const nameOf = id => BY[id] ? BY[id].n : id;
