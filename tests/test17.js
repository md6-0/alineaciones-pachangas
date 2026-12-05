/* Asistencia (solo organizador, pestaña Jugadores): partidos de cada jugador, porcentaje y últimos partidos. */
const { open, checker, tab } = require('./helpers');
const { ok, done } = checker();

(async () => {
  const app = await open({ mode: null }), { page } = app;
  const names = await page.evaluate(async () => {
    const [a, b, c] = P.slice(0, 3), mk = (date, W, D) => ({ date, mode: '7', formation: { W: '3-2-1', D: '3-2-1' },
      W: W.map(p => ({ id: p.id, name: p.n, role: 'MED', x: 50, y: 50 })), D: D.map(p => ({ id: p.id, name: p.n, role: 'MED', x: 50, y: 50 })), score: {} });
    await db.doc('matches/2026-10-04').set(mk('2026-10-04', [a], [b]));
    await db.doc('matches/2026-10-11').set(mk('2026-10-11', [a], [c]));
    await db.doc('matches/2026-10-18').set(mk('2026-10-18', [a], []));
    return [a.n, b.n, c.n];
  });
  await tab(page, 'jug'); await page.click('#p-jug [data-sub=asis]'); await page.waitForTimeout(300);
  ok('hay sección de asistencia', await page.isVisible('#attend .attrow'));
  const first = await page.locator('.attrow').first().innerText();
  ok('el primero es quien más ha ido (3 de 3, 100%)', first.includes(names[0]) && /3\/3/.test(first) && /100%/.test(first), first);
  const rowB = await page.locator('.attrow', { hasText: names[1] }).first().innerText();
  ok('otro con 1 de 3 (33%)', /1\/3/.test(rowB) && /33%/.test(rowB), rowB);
  ok('puntos de los últimos partidos', (await page.locator('.attrow').first().locator('.attdots i.y').count()) === 3);
  await page.click('[data-att="10"]');
  ok('el rango de 10 se puede elegir', await page.evaluate(() => attRange === '10'));
  // Quien solo ve la tiene con todos los partidos, sin elegir periodo
  await page.evaluate(() => { db.cloud = true; db.user = null; renderAttendance(); });
  ok('quien solo ve la ve, de todos los partidos y sin selector', (await page.locator('#attend .attrow').count()) > 0 && !(await page.locator('#attseg').count())
    && await page.evaluate(() => /Quién ha venido/.test(document.querySelector('#attend .attbar').textContent))
    && !(await page.locator('#attend .attname small').count()));
  ok('sin errores', !app.errors.length, app.errors.join(' | '));
  await app.close();
  done();
})().catch(e => { console.log('CRASH', e); process.exit(1); });
