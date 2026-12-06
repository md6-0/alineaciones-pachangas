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
  // Quien solo ve tiene una tabla: PJ, goles y G/E/P de cada uno, de más a menos partidos
  await page.evaluate(async ([a, b, c]) => {
    await db.doc('matches/2026-10-04').update({ score: { W: 2, D: 1 }, goals: { W: { [a]: 2 }, D: { [b]: 1 } } });
    await db.doc('matches/2026-10-11').update({ score: { W: 0, D: 1 } });
  }, await page.evaluate(() => P.slice(0, 3).map(p => p.id)));
  await page.waitForTimeout(200);
  await page.evaluate(() => { db.cloud = true; db.user = null; renderAttendance(); });
  const heads = await page.locator('#attend table.st th').allInnerTexts();
  // Ajuste: dejar fuera a quien solo vino a un partido (b y c fueron a uno; a, a tres)
  await page.evaluate(() => { db.cloud = false; applyRole && applyRole(); });
  await tab(page, 'opc'); await page.locator('label.switch').click(); await page.waitForTimeout(200);
  ok('el interruptor se guarda en los ajustes del grupo', await page.evaluate(() => settings.statsSkipOnce === true && $('#statsval').textContent === 'Desde 2 partidos'));
  const st1 = await page.evaluate(() => computeStats(matches).all.map(r => r.name));
  ok('stats sin quien vino a uno', st1.length === 1 && st1[0] === names[0], st1.join(','));
  await page.evaluate(() => { db.cloud = true; db.user = null; renderAttendance(); });
  ok('la tabla de Jugadores tampoco los enseña', (await page.locator('#attend tbody tr').count()) === 1);
  await page.evaluate(() => { settings.statsSkipOnce = false; renderAttendance(); });

  ok('quien solo ve: tabla con PJ, goles y G/E/P, sin asistencia', heads.slice(2).join(' ') === 'PJ Goles G E P' && !(await page.locator('#attend .attrow, #attseg').count()), heads.join('|'));
  const rows = await page.locator('#attend tbody tr').evaluateAll(trs => trs.map(tr => [...tr.cells].map(td => td.textContent.trim())));
  ok('toda la plantilla', rows.length === await page.evaluate(() => P.length));
  ok('primero quien más partidos lleva', rows[0][1] === names[0] && rows[0].slice(2).join(' ') === '2 2 1 0 1', rows[0].join('|'));
  ok('luego por goles', rows[1][1] === names[1] && rows[1].slice(2).join(' ') === '1 1 0 0 1' && rows[2][1] === names[2] && rows[2].slice(2).join(' ') === '1 0 1 0 0', rows.slice(1, 3).join(' / '));
  ok('sin errores', !app.errors.length, app.errors.join(' | '));
  await app.close();
  done();
})().catch(e => { console.log('CRASH', e); process.exit(1); });
