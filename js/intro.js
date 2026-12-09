"use strict";
/* Pantalla de entrada (index.html + css/intro.css): sale solo al abrir la app instalada, una vez por sesión y sin «reducir movimiento».
   Se quita al acabar la animación, al tocarla o, por si acaso, a los 3 s. */
(() => {
  const el = document.getElementById("intro"); if (!el) return;
  const bye = () => el.remove();
  el.addEventListener("animationend", e => { if (e.target === el) bye(); });
  el.addEventListener("pointerdown", bye);
  setTimeout(bye, 3000);
})();
