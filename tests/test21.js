/* Acabado: Partido jugado y Compartir encima de la pizarra, menú inferior, fila compacta de Jugadores, estados vacíos con salida y fuente propia. */
const { open, checker, tab } = require('./helpers');
const { ok, done } = checker();

(async () => {
  const app = await open({ mode: null }), { page } = app;
  // Partido jugado y Compartir dentro de Partido, encima de la pizarra (sección Alineación en el móvil)
  ok(await page.evaluate(() => { const h = document.querySelector('#hctl'), b = document.querySelector('#board');
    return !!h.closest('#p-alin .main') && h.getBoundingClientRect().bottom <= b.getBoundingClientRect().top; }), 'Partido jugado y Compartir van encima de la pizarra');
  const hh = async () => page.evaluate(() => Math.round(document.querySelector('header').getBoundingClientRect().height));
  const h1 = await hh(); await tab(page, 'hist'); const h2 = await hh();
  ok(h1 === h2, `la cabecera mide lo mismo en todas las pestañas (${h1} y ${h2})`);
  // Menú inferior fijo en el móvil
  ok(await page.evaluate(() => { const n = document.querySelector('.tabs'), r = n.getBoundingClientRect();
    return getComputedStyle(n).position === 'fixed' && r.bottom < innerHeight - 4 && r.left > 4 && parseFloat(getComputedStyle(n).borderRadius) >= 20; }), 'el menú es una píldora flotante abajo');
  ok(await page.evaluate(() => [...document.querySelectorAll('.tabs .tab')].every(t => t.querySelector('svg') && t.innerText.trim())), 'cada pestaña con icono y nombre');
  ok(await page.evaluate(() => { const n = document.querySelector('.tabs').getBoundingClientRect(), b = document.querySelector('#t-alin .tico').getBoundingClientRect();
    return Math.abs((b.left + b.right) / 2 - (n.left + n.right) / 2) < 2 && b.top < n.top; }), 'Partido, en el centro y sobresaliendo del menú');
  // Jugadores: las acciones secundarias se abren con ⋯
  await tab(page, 'jug');
  const row = page.locator('.plrow').first();
  ok(!(await row.locator('[data-del]').isVisible()), 'Quitar queda plegado');
  await row.locator('[data-more]').click();
  ok(await row.locator('[data-del]').isVisible() && await row.locator('[data-kind]').isVisible(), '⋯ muestra Quitar y Mover');
  ok(await row.locator('[data-more]').getAttribute('aria-expanded') === 'true', '⋯ marca que está abierto');
  await row.locator('[data-more]').click();
  const h = await row.evaluate(r => r.getBoundingClientRect().height);
  ok(h < 70, 'cerrada, la fila es compacta: ' + Math.round(h) + ' px');
  // Estados vacíos: Estadísticas sin partidos lleva a Historial
  await tab(page, 'stats');
  const cta = page.locator('#stats [data-goto=hist]');
  ok(await cta.isVisible(), 'Estadísticas vacía ofrece ir a Historial');
  await cta.click();
  ok(await page.evaluate(() => !document.querySelector('#p-hist').hidden), 'y lleva a Historial');
  // Fuente propia
  ok(await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('700 16px Archivo'); }), 'la fuente Archivo se carga desde la app');
  await app.close();
  done();
})();
