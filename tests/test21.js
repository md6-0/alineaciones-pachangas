/* Estilo renovado (prueba): interruptor en Opciones, fila compacta de Jugadores y estados vacíos con salida. */
const { open, checker, tab } = require('./helpers');
const { ok, done } = checker();

(async () => {
  const app = await open({ mode: null }), { page } = app;
  const has = () => page.evaluate(() => document.documentElement.classList.contains('chapa'));
  ok(!(await has()), 'sin activar, la app se ve como siempre');
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('.pmore') || document.body).display) !== 'inline-flex', 'sin activar, no hay botón ⋯ visible');
  await tab(page, 'opc');
  ok((await page.textContent('#estilo')).trim() === 'Probar', 'el botón ofrece probar');
  await page.click('#estilo');
  ok(await has(), 'al pulsar, se aplica el estilo renovado');
  ok((await page.textContent('#estilo')).trim() === 'Quitar', 'el botón pasa a quitar');
  ok(await page.evaluate(() => localStorage.getItem('pach-estilo')) === 'chapa', 'se guarda en el dispositivo');
  // Jugadores: las acciones secundarias se abren con ⋯
  await tab(page, 'jug');
  const row = page.locator('.plrow').first();
  ok(!(await row.locator('[data-del]').isVisible()), 'Quitar queda plegado');
  await row.locator('[data-more]').click();
  ok(await row.locator('[data-del]').isVisible() && await row.locator('[data-kind]').isVisible(), '⋯ muestra Quitar y Mover');
  ok(await row.locator('[data-more]').getAttribute('aria-expanded') === 'true', '⋯ marca que está abierto');
  const h = await row.evaluate(r => r.getBoundingClientRect().height);
  await row.locator('[data-more]').click();
  const h2 = await row.evaluate(r => r.getBoundingClientRect().height);
  ok(h2 < 70 && h2 < h, 'cerrada, la fila es compacta: ' + Math.round(h2) + ' px');
  // Estados vacíos: Estadísticas sin partidos lleva a Historial
  await tab(page, 'stats');
  const cta = page.locator('#stats [data-goto=hist]');
  ok(await cta.isVisible(), 'Estadísticas vacía ofrece ir a Historial');
  await cta.click();
  ok(await page.evaluate(() => !document.querySelector('#p-hist').hidden), 'y lleva a Historial');
  // Fuente propia
  ok(await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('700 16px Archivo'); }), 'la fuente Archivo se carga desde la app');
  await page.reload({ waitUntil: 'load' });
  ok(await has(), 'tras recargar sigue activo');
  await tab(page, 'opc'); await page.click('#estilo');
  ok(!(await has()) && await page.evaluate(() => localStorage.getItem('pach-estilo')) === null, 'al quitarlo vuelve todo');
  await tab(page, 'stats');
  ok(!(await page.locator('#stats [data-goto]').isVisible()), 'sin el estilo, el botón del estado vacío no aparece');
  await app.close();
  done();
})();
