"use strict";
/* Ajustes que viajan con los datos (y con la copia de seguridad): el nombre del grupo y si las estadísticas cuentan a quien solo vino a un partido.
   Las preferencias de este dispositivo (quién eres, pestaña abierta…) están en state.js. */

const groupName = () => (settings.groupName || "").trim() || DEFAULT_GROUP;

/** true: las estadísticas dejan fuera a quien solo ha venido a un partido (gente de paso). Lo ve igual todo el mundo. */
const statsSkipOnce = () => settings.statsSkipOnce === true;

function setStatsSkipOnce(on) {
  settings = Object.assign({}, settings, { statsSkipOnce: !!on });
  return db.doc("settings/general").set(Object.assign({}, settings));
}

/** Guarda el nombre del grupo (vacío para el de por defecto). */
function setGroupName(v) {
  settings = Object.assign({}, settings, { groupName: v.trim().slice(0, 40) });
  return db.doc("settings/general").set(Object.assign({}, settings));
}
