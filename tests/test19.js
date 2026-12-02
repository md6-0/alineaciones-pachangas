/* Fichas de jugador (Stats): ventana para marcar jugadores y una imagen con sus estadísticas para cada uno. */
const { open, checker, tab } = require('./helpers');
const { ok, done } = checker();

(async () => {
  const app = await open({ mode: null }), { page } = app;
  await page.evaluate(async () => {
    const mk = (d, ps, sc, g) => ({ date: d, mode: '7', formation: { W: '3-2-1', D: '3-2-1' }, W: ps.slice(0, 4).map(p => ({ id: p.id, name: p.n, role: 'MED' })), D: ps.slice(4, 8).map(p => ({ id: p.id, name: p.n, role: 'MED' })), score: sc, goals: g });
    for (let i = 0; i < 3; i++) { const ps = P.slice(i, i + 8), d = '2026-10-0' + (i + 1); await db.doc('matches/' + d).set(mk(d, ps, { W: 3, D: 1 }, { W: { [ps[0].id]: 3 }, D: { [ps[5].id]: 1 } })); }
  });
  await tab(page, 'stats'); await page.waitForTimeout(300);
  await page.click('#fichabtn');
  ok('se abre la ventana con todos los jugadores', await page.isVisible('#fichadlg') && (await page.locator('.fichaopt').count()) === await page.evaluate(() => P.length));
  ok('sin marcar, no se puede crear', await page.isDisabled('#fichago'));
  await page.locator('.fichaopt input').nth(0).check(); await page.locator('.fichaopt input').nth(1).check();
  ok('con 2 marcados, "Crear 2 fichas"', /2 fichas/.test(await page.innerText('#fichago')));
  const { s, dim } = await page.evaluate(async () => { const id = P[0].id, cv = await drawPlayerSheet(id); return { s: playerSheet(id), dim: [cv.width, cv.height] }; });
  ok('estadísticas de la ficha', s.apps === 1 && s.g === 3 && s.hat === 1 && s.rank === 1 && s.w === 1, JSON.stringify(s));
  ok('imagen de 1080 de ancho y proporción de cartel', dim[0] === 1080 && dim[1] > 1100 && dim[1] < 1400, dim.join('x'));
  const names = []; page.on('download', d => names.push(d.suggestedFilename()));
  await page.click('#fichago'); await page.waitForTimeout(1200);
  ok('se descargan 2 fichas distintas', names.length === 2 && names.every(n => /^pachanga-ficha-.*\.png$/.test(n)) && names[0] !== names[1], names.join(' '));
  ok('la ventana se cierra', await page.isHidden('#fichadlg'));
  await page.waitForTimeout(500);
  await page.click('#fichabtn'); await page.click('#fichaall'); ok('marcar todos', (await page.locator('.fichaopt input:checked').count()) === await page.evaluate(() => P.length));
  await page.click('#fichacancel'); ok('cancelar cierra', await page.isHidden('#fichadlg'));
  const png = await page.evaluate(async () => (await drawPlayerSheet(P[0].id)).toDataURL('image/png'));
  require('fs').writeFileSync('/tmp/ficha.png', Buffer.from(png.split(',')[1], 'base64'));
  ok('sin errores', !app.errors.length, app.errors.join(' | '));
  await app.close();
  done();
})().catch(e => { console.log('CRASH', e); process.exit(1); });
