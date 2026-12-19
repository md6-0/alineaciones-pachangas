/* Historial plegado: cada partido muestra fecha y resultado; al tocarlo se despliega y se queda así al repintar. */
const { confirma, open, checker } = require('./helpers');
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
  ok('plegada se ve la fecha y el resultado', /3 – 1/.test(await card('2026-10-04').locator('summary').innerText()) && /blanco/i.test(await card('2026-10-04').locator('summary').innerText()));
  ok('sin resultado, abierta para apuntarlo', await card('2026-11-08').evaluate(d => d.open));
  await card('2026-10-04').locator('summary').click();
  ok('al tocarla se despliega', await card('2026-10-04').locator('[data-mload]').isVisible());
  await page.evaluate(() => renderHistory());
  ok('sigue abierta al repintar', await card('2026-10-04').evaluate(d => d.open));
  // Corregir el equipo de un partido ya guardado: quitar a quien no vino (con sus goles) y añadir a quien faltaba
  await page.evaluate(() => changeGoal('2026-10-04', 'W', 'jugador-2', 1)); await page.waitForTimeout(150);
  const c = card('2026-10-04'), sc = () => page.evaluate(() => matchById('2026-10-04').score.W);
  ok('marca un gol: 4', (await sc()) === 4);
  const x = c.locator('.mteam.W [data-mrem="jugador-2"]');
  await x.click();
  ok('primero pide confirmar', /¿quitar a .*goles/i.test(await confirma(page, false)) && (await page.evaluate(() => matchById('2026-10-04').W.length)) === 7);
  await x.click(); await confirma(page); await page.waitForTimeout(200);
  ok('quitado del equipo y su gol fuera del marcador', await page.evaluate(() => { const m = matchById('2026-10-04'); return m.W.length === 6 && !m.W.some(p => p.id === 'jugador-2') && m.score.W === 3; }));
  const free = await c.locator('.mteam.D [data-msel] option').evaluateAll(os => os.map(o => o.value).filter(Boolean));
  ok('se puede añadir a quien no está en el partido', free.includes('jugador-2') && !free.includes('jugador-1'));
  await c.locator('.mteam.D [data-msel]').selectOption('jugador-2'); await c.locator('.mteam.D [data-madd]').click(); await page.waitForTimeout(200);
  ok('añadido al Oscuro', await page.evaluate(() => matchById('2026-10-04').D.some(p => p.id === 'jugador-2')));
  ok('sin errores', !app.errors.length, app.errors.join(' | '));
  await app.close();
  done();
})().catch(e => { console.log('CRASH', e); process.exit(1); });
