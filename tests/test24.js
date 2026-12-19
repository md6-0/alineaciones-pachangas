/* Partidos parecidos: con la gente apuntada, qué partidos con resultado se parecen más y equipos como los de uno de ellos. */
const { confirma, open, checker, tab, showAllPartido } = require('./helpers');
const { ok, done } = checker();
const pl = (ids, y) => ids.map(i => ({ id: 'jugador-' + (i + 1), name: 'Jugador ' + (i + 1), role: 'MED', x: 50, y }));
const match = (date, W, D, score) => ({ date, mode: '7', formation: { W: '3-2-1', D: '3-2-1' }, W: pl(W, 70), D: pl(D, 30), score, goals: {} });
const r = (a, b) => [...Array(b - a + 1).keys()].map(i => a + i);

(async () => {
  const app = await open(), { page } = app;
  await page.evaluate(async ms => { for (const m of ms) await db.doc('matches/' + m.date).set(m); }, [
    match('2026-10-04', r(0, 6), r(7, 13), { W: 3, D: 3 }),             // casi la misma gente: el más parecido
    match('2026-11-08', r(0, 2).concat(r(14, 17)), r(3, 5).concat(r(18, 21)), { W: 6, D: 1 }),   // la mitad: sale, pero después
    match('2026-11-15', r(14, 20), r(21, 27), { W: 2, D: 1 }),          // nadie en común: no sale
    match('2026-11-22', r(0, 6), r(7, 13), {})                          // sin resultado: no cuenta
  ]);
  await page.evaluate(async () => { await clearSignups(); for (let i = 1; i <= 12; i++) await signUp('jugador-' + i); });
  await page.waitForTimeout(300);
  await tab(page, 'alin'); await showAllPartido(page);
  await page.click('#simteams'); await page.waitForTimeout(150);
  const items = page.locator('#simlist .simm');
  ok('dos partidos parecidos, del más al menos', (await items.count()) === 2 && /4 oct/.test(await items.nth(0).innerText()) && /8 nov/.test(await items.nth(1).innerText()));
  ok('cuántos coinciden y el resultado', /12 de 14 están apuntados/.test(await items.nth(0).innerText()) && /Empate/.test(await items.nth(0).innerText()) && /Desequilibrado/.test(await items.nth(1).innerText()));
  ok('en verde quien está apuntado; el resto, apagado y detrás', (await items.nth(0).locator('.here').count()) === 12 && (await items.nth(0).locator('.gone').count()) === 2 && await items.nth(0).locator('.simteam').first().evaluate(p => !p.querySelector('.gone + .here')));
  ok('apuntados que no jugaron, en naranja', (await items.nth(1).locator('.miss').count()) === 6);
  await items.nth(0).locator('[data-simuse]').click(); await page.waitForTimeout(300);
  const t = await page.evaluate(() => ({ W: idsOf('W'), D: idsOf('D'), saved: !!savedLayout, open: document.querySelector('#simdlg').open }));
  ok('equipos 6 y 6, guardados como retocados', t.W.length === 6 && t.D.length === 6 && t.saved && !t.open, JSON.stringify(t));
  ok('cada uno donde jugó aquel día (salvo uno que pasa para igualar)', t.D.filter(id => +id.split('-')[1] >= 8).length === 5 && t.W.every(id => +id.split('-')[1] <= 7));
  // Quien no jugó aquel día empieza en el banquillo
  await page.click('#simteams'); await page.waitForTimeout(150);
  const use2 = page.locator('#simlist .simm').nth(1).locator('[data-simuse]'); await use2.click(); if (await page.evaluate(() => !!savedLayout)) await confirma(page); await page.waitForTimeout(300);
  const b = await page.evaluate(() => ({ bench: Object.keys(layout).filter(id => layout[id].zone === 'bench').sort(), n: Object.keys(layout).length }));
  ok('quien no jugó aquel día, al banquillo', b.n === 12 && b.bench.join() === ['jugador-11', 'jugador-12', 'jugador-7', 'jugador-8', 'jugador-9', 'jugador-10'].sort().join(), JSON.stringify(b));
  ok('sin errores', !app.errors.length, app.errors.join(' | '));
  await app.close(); done();
})();
