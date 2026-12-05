/* Historial plegado: cada partido muestra fecha y resultado; al tocarlo se despliega y se queda así al repintar. */
const { open, checker } = require('./helpers');
const { ok, done } = checker();
const pl = (ids, y) => ids.map(i => ({ id: 'jugador-' + (i + 1), name: 'Jugador ' + (i + 1), role: 'MED', x: 50, y }));
const match = (date, score) => ({ date, mode: '7', formation: { W: '3-2-1', D: '3-2-1' }, W: pl([0, 1, 2, 3, 4, 5, 6], 70), D: pl([7, 8, 9, 10, 11, 12, 13], 30), score, goals: {} });

(async () => {
  const app = await open(), { page } = app;
  await page.evaluate(async ms => { for (const m of ms) await db.doc('matches/' + m.date).set(m); },
    [match('2026-10-04', { W: 3, D: 1 }), match('2026-11-08', {})]);
  await page.waitForTimeout(300);
  await page.click('#t-hist'); await page.waitForTimeout(200);
  const card = id => page.locator(`#hlist .match[data-id="${id}"]`);
  ok('con resultado, plegada', !(await card('2026-10-04').evaluate(d => d.open)));
  ok('plegada se ve la fecha y el resultado', /3 – 1/.test(await card('2026-10-04').locator('summary').innerText()) && /gana blanco/i.test(await card('2026-10-04').locator('summary').innerText()));
  ok('sin resultado, abierta para apuntarlo', await card('2026-11-08').evaluate(d => d.open));
  await card('2026-10-04').locator('summary').click();
  ok('al tocarla se despliega', await card('2026-10-04').locator('[data-mload]').isVisible());
  await page.evaluate(() => renderHistory());
  ok('sigue abierta al repintar', await card('2026-10-04').evaluate(d => d.open));
  ok('sin errores', !app.errors.length, app.errors.join(' | '));
  await app.close();
  done();
})().catch(e => { console.log('CRASH', e); process.exit(1); });
