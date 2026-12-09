"use strict";
/* Pantalla de entrada (index.html + css/intro.css): sale solo al abrir la app instalada, una vez por sesión y sin «reducir movimiento».
   Dura unos 3,5 s y no se puede saltar; se quita al acabar la animación (o, por si acaso, a los 4,5 s). */
(() => {
  const el = document.getElementById("intro"); if (!el) return;
  const bye = () => el.remove();
  el.addEventListener("animationend", e => { if (e.target === el) bye(); });
  setTimeout(bye, 4500);
})();
