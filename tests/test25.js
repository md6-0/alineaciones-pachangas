/* Estadísticas por temporada: por defecto el año del último partido; selector con cada año y «Todos los años». */
const { open, checker, tab } = require('./helpers');
const { ok, done } = checker();
const pl = ids => ids.map(i => ({ id: 'jugador-' + i, name: 'Jugador ' + i, role: 'MED', x: 50, y: 50 }));
const match = (date, g) => ({ date, mode: '7', W: pl([1, 2, 3]), D: pl([4, 5, 6]), score: { W: g, D: 0 }, goals: { W: { 'jugador-1': g }, D: {} } });

(async () => {
  const app = await open(), { page } = app;
  await page.evaluate(async ms => { for (const m of ms) await db.doc('matches/' + m.date).set(m); },
    [match('2025-11-02', 2), match('2025-12-14', 3), match('2026-01-11', 1)]);
  await page.waitForTimeout(300);
  await tab(page, 'stats'); await page.waitForTimeout(200);
  const goals = () => page.evaluate(() => computeStats(statsMatches()).scorers.map(r => r.name + ':' + r.g).join());
  ok('por defecto, el año del último partido', (await goals()) === 'Jugador 1:1' && (await page.inputValue('#stats [data-season]')) === '2026');
  ok('el selector tiene cada año y todos', (await page.locator('#stats [data-season] option').allInnerTexts()).join('|') === '2026|2025|Todos los años');
  await page.selectOption('#stats [data-season]', '2025'); await page.waitForTimeout(150);
  ok('2025', (await goals()) === 'Jugador 1:5' && /partidos con resultado \(2 de 2\)/.test(await page.textContent('#stats')), (await goals()) + ' / ' + (await page.textContent('#stats')).slice(-80));
  await page.selectOption('#stats [data-season]', 'all'); await page.waitForTimeout(150);
  ok('todos los años', (await goals()) === 'Jugador 1:6');
  ok('los mensajes dicen la temporada', await page.evaluate(() => /, Todos los años \(3 partidos\)$/.test(scorersSub())));
  ok('sin selector si solo hay un año', await page.evaluate(async () => { for (const d of ['2025-11-02', '2025-12-14']) await db.doc('matches/' + d).delete(); await new Promise(r => setTimeout(r, 200)); return !document.querySelector('#stats [data-season]'); }), await page.evaluate(() => statsYears().join() + ' ' + statsYear + ' ' + !!document.querySelector('#stats [data-season]')));
  ok('sin errores', !app.errors.length, app.errors.join(' | '));
  await app.close(); done();
})();
