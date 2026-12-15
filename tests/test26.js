/* Detalle de jugador: al tocar su nombre en Stats, sus números y sus partidos de la temporada con equipo, resultado y goles. */
const { open, checker, tab } = require('./helpers');
const { ok, done } = checker();
(async () => {
  const app = await open(), { page } = app;
  await page.evaluate(async () => {
    const mk = (date, W, D, score, goals) => db.doc('matches/' + date).set({ date, mode: '7', W, D, score, goals });
    const pl = ids => ids.map(i => ({ id: 'jugador-' + i, name: 'Jugador ' + i, role: 'MED', x: 50, y: 50 }));
    await mk('2026-11-01', pl([1, 2]), pl([3, 4]), { W: 3, D: 1 }, { W: { 'jugador-1': 2 }, D: {} });
    await mk('2026-11-08', pl([3, 4]), pl([1, 2]), { W: 2, D: 2 }, { W: {}, D: { 'jugador-1': 1 } });
    await mk('2026-11-15', pl([1, 3]), pl([2, 4]), {}, { W: {}, D: {} });
    await mk('2025-12-01', pl([1, 3]), pl([2, 4]), { W: 0, D: 1 }, { W: {}, D: {} });
  });
  await page.waitForTimeout(300);
  await tab(page, 'stats'); await page.waitForTimeout(200);
  await page.locator('#stats [data-pdet="jugador-1"]').first().click(); await page.waitForTimeout(200);
  ok('se abre con su nombre y la temporada', await page.evaluate(() => $('#pddlg').open && $('#pdtitle').textContent === 'Jugador 1' && $('#pdsub').textContent === '2026 · 3 partidos'));
  ok('sus números', (await page.locator('#pdnums b').allInnerTexts()).join() === '3,1,1,0');
  const rows = await page.locator('#pdlist li').allInnerTexts();
  ok('sus partidos, del más reciente', rows.length === 3 && /15 nov/.test(rows[0]) && /—/.test(rows[0]) && /8 nov/.test(rows[1]) && /Oscuro/.test(rows[1]) && /2–2/.test(rows[1]) && /1 nov/.test(rows[2]) && /3–1/.test(rows[2]) && /×2/.test(rows[2]), rows.join(' | '));
  ok('el año anterior no cuenta', !rows.some(r => /dic/.test(r)));
  ok('sin errores', !app.errors.length, app.errors.join(' | '));
  await app.close(); done();
})();
