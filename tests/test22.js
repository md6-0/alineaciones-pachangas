/* Subsecciones en el móvil: Jugadores, Historial y Estadísticas enseñan una parte cada vez; en pantalla ancha, todo. */
const { open, checker, tab } = require('./helpers');
const { ok, done } = checker();
const vis = (page, q) => page.locator(q).first().isVisible();

(async () => {
  let app = await open({ mode: null }), { page } = app;
  await page.evaluate(() => { SUBS.alin = SUBS.alin.filter(x => x !== 'todo'); setSub('alin', 'apunt'); });
  ok(await vis(page, '#p-alin .subseg') && await vis(page, '#slist') && !(await vis(page, '#board')) && !(await vis(page, '#hctl')), 'Partido: Lista con los apuntados, sin pizarra');
  await page.click('#p-alin [data-sub=ali]');
  ok(await vis(page, '#board') && await vis(page, '#hctl') && !(await vis(page, '#slist')), 'Alineación: pizarra, equipos, Partido jugado y Compartir');
  await page.evaluate(() => toast('Todavía no hay goles apuntados.'));
  ok(await page.evaluate(() => document.querySelector('.toast').getBoundingClientRect().height < 46), 'los avisos cortos caben en una línea');
  await tab(page, 'jug');
  ok(await vis(page, '#p-jug .subseg'), 'Jugadores tiene selector arriba');
  ok(await vis(page, '.plgroup[data-subsec=fijos]') && !(await vis(page, '.plgroup[data-subsec=wild]')), 'empieza en Fijos');
  await page.click('#p-jug [data-sub=wild]');
  ok(await vis(page, '.plgroup[data-subsec=wild]') && !(await vis(page, '.plgroup[data-subsec=fijos]')), 'Wildcards enseña solo esa lista');
  ok(await page.inputValue('#newkind') === 'wild', 'y Añadir va a wildcards');
  await page.click('#p-jug [data-sub=asis]');
  ok(await vis(page, '#attend') && !(await vis(page, '#p-jug .ptools')), 'Asistencia sin el formulario de añadir');
  await tab(page, 'stats');
  ok(await vis(page, '#p-stats .subseg') && await page.getAttribute('#p-stats [data-sub=goles]', 'aria-pressed') === 'true', 'Estadísticas empieza en Goles');
  ok(await vis(page, '#p-stats [data-sub=rw]'), 'quien organiza tiene la subsección Rewind');
  await page.click('#p-stats [data-sub=rw]');
  ok(await vis(page, '#rwbox') && !(await vis(page, '#p-stats .sbar')), 'Rewind va solo, sin Fichas ni Compartir');
  await page.click('#p-stats [data-sub=goles]');
  ok(!(await vis(page, '#rwbox')), 'y no sale en Goles');
  await page.click('#t-adm'); await page.click('#p-adm [data-sub=opc]');
  const fmt = page.locator('#p-opc details', { has: page.locator('#modeseg') });
  ok(!(await fmt.evaluate(d => d.open)) && (await page.textContent('#modeval')) === '7 vs 7' && !(await vis(page, '#modeseg')), 'Ajustes plegados: se ve el nombre y el valor');
  await fmt.locator('summary').click();
  ok(await vis(page, '#modeseg'), 'al tocar, se despliega');
  await tab(page, 'hist');
  ok(await vis(page, '#hlist') && !(await vis(page, '#cal')), 'Historial empieza en la lista de partidos');
  await page.click('#p-hist [data-sub=cal]');
  ok(await vis(page, '#cal') && !(await vis(page, '#hlist')), 'Calendario enseña solo el calendario');
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(600);
  await tab(page, 'hist');
  ok(await vis(page, '#cal'), 'recuerda la subsección elegida');
  ok(app.errors.length === 0, 'sin errores', app.errors.join('; '));
  await app.close();
  // En pantalla ancha no hay selector y se ve todo
  app = await open({ mode: null, viewport: { width: 1100, height: 900 } }); page = app.page;
  await tab(page, 'jug');
  ok(!(await vis(page, '#p-jug .subseg')) && await vis(page, '.plgroup[data-subsec=fijos]') && await vis(page, '.plgroup[data-subsec=wild]'), 'en pantalla ancha, todo a la vez');
  await app.close();
  done();
})();
