/* Estilo nuevo (prueba): interruptor en Opciones, se recuerda y la app se sigue viendo bien. */
const { open, checker, tab } = require('./helpers');
const { ok, done } = checker();

(async () => {
  const app = await open({ mode: null }), { page } = app;
  const has = () => page.evaluate(() => document.documentElement.classList.contains('nuevo'));
  ok(!(await has()), 'sin activar, la app se ve como siempre');
  await tab(page, 'opc');
  ok((await page.textContent('#tema')).trim() === 'Probar', 'el botón ofrece probar');
  await page.click('#tema');
  ok(await has(), 'al pulsar, se aplica el estilo nuevo');
  ok((await page.textContent('#tema')).trim() === 'Quitar', 'el botón pasa a quitar');
  ok(await page.evaluate(() => localStorage.getItem('pach-tema')) === 'nuevo', 'se guarda en el dispositivo');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  ok(bg === 'rgb(12, 58, 36)', 'fondo verde oscuro: ' + bg);
  await page.waitForTimeout(700); await page.screenshot({ path: '/tmp/tema-opc.png' });
  await tab(page, 'alin'); await page.waitForTimeout(700); await page.screenshot({ path: '/tmp/tema-alin.png' });
  await page.reload({ waitUntil: 'load' });
  ok(await has(), 'tras recargar sigue activo');
  await tab(page, 'opc'); await page.click('#tema');
  ok(!(await has()) && await page.evaluate(() => localStorage.getItem('pach-tema')) === null, 'al quitarlo vuelve todo');
  await app.close();
  done();
})();
