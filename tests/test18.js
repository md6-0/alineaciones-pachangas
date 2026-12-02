/* Compartir desde Estadísticas: solo goleadores o las 3 clasificaciones (texto e imagen). */
const { open, checker, tab } = require('./helpers');
const { ok, done } = checker();

(async () => {
  const app = await open({ mode: null }), { page } = app;
  await page.evaluate(async () => {
    const mk = (d, ps, sc, g) => ({ date: d, mode: '7', formation: { W: '3-2-1', D: '3-2-1' }, W: ps.slice(0, 4).map(p => ({ id: p.id, name: p.n, role: 'MED' })), D: ps.slice(4, 8).map(p => ({ id: p.id, name: p.n, role: 'MED' })), score: sc, goals: g });
    for (let i = 0; i < 3; i++) { const ps = P.slice(i, i + 8), d = '2026-10-0' + (i + 1); await db.doc('matches/' + d).set(mk(d, ps, { W: 3, D: 1 }, { W: { [ps[0].id]: 2, [ps[1].id]: 1 }, D: { [ps[5].id]: 1 } })); }
  });
  await tab(page, 'stats'); await page.waitForTimeout(300);
  await page.click('#scbtn');
  ok('el menú ofrece elegir qué compartir', await page.isVisible('#swhatseg'));
  ok('por defecto, goleadores', /Goleadores en texto/.test(await page.locator('#scmenu .swtxt').innerText()));
  await page.click('[data-swhat="all"]');
  ok('la elección se guarda y el menú sigue abierto', await page.evaluate(() => st.simg === 'all') && await page.isVisible('#swhatseg'));
  ok('texto de las 3 clasificaciones', /3 clasificaciones/.test(await page.locator('#scmenu .swtxt').innerText()));
  const href = decodeURIComponent(await page.locator('#scmenu .s-wa').getAttribute('href'));
  ok('el texto lleva las tres', /Goleadores/.test(href) && /Partidos jugados/.test(href) && /Ganados, empatados y perdidos/.test(href) && /\dG \dE \dP/.test(href), href);
  const dim = await page.evaluate(async () => { const cv = await drawRankingsImage(); window.__png = cv.toDataURL('image/png'); return [cv.width, cv.height, rankings().length]; });
  ok('imagen de 1080 de ancho, más alta que ancha, con 3 tablas', dim[0] === 1080 && dim[1] > 1080 && dim[2] === 3, dim.join('x'));
  require('fs').writeFileSync('/tmp/clasif.png', Buffer.from((await page.evaluate(() => window.__png)).split(',')[1], 'base64'));
  await page.click('[data-swhat="scorers"]');
  ok('vuelve a solo goleadores', await page.evaluate(() => st.simg === 'scorers'));
  ok('sin errores', !app.errors.length, app.errors.join(' | '));
  await app.close();
  done();
})().catch(e => { console.log('CRASH', e); process.exit(1); });
