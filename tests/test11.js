/* Sin medias: ni cartas en Jugadores ni orden por media ni media por equipo; los equipos salen por posiciones y quien solo ve
   y quien organiza ven siempre los mismos (el reparto solo depende de los apuntados y de la mezcla). */
const { open, checker, tab, showAllPartido } = require('./helpers');
const { ok, done } = checker();

const names = ['Pepe', 'Paco', 'Ana', 'Bea', 'Carla', 'Dani', 'Edu', 'Fran'];
const players = {}, signups = {};
names.forEach((n, i) => { players['p' + i] = { name: n, pos: i < 2 ? ['POR'] : ['MED'], order: i }; signups['p' + i] = { at: '2026-11-01T10:00:0' + i + '.000Z' }; });
// Una media guardada de antes en el servidor no se lee ni se enseña
const ratings = { p0: { media: 75 }, p2: { media: 92 } };

(async () => {
  const app = await open({ mode: null }), { page } = app;
  await tab(page, 'jug'); await page.waitForTimeout(150);
  ok('Jugadores sin cartas de media ni selector de orden', !(await page.locator('.mcard').count()) && !(await page.locator('#psortseg').count()));
  ok('no queda código de medias', await page.evaluate(() => typeof mediaOf === 'undefined' && typeof setMedia === 'undefined' && typeof ratings === 'undefined'));
  ok('sin errores (sin servidor)', !app.errors.length, app.errors.join(' | '));
  await app.close();

  const cloud = { players, signups, ratings, next: { current: { mode: '7' } } };
  const v = await open({ cloud, mode: '7', waitFor: '#board .mag' });
  const teamsOf = pg => pg.evaluate(() => ({ W: idsOf('W').sort().join(), D: idsOf('D').sort().join() }));
  const viewer = await teamsOf(v.page);
  const adminPage = await v.ctx.newPage();
  await adminPage.goto(v.url); await showAllPartido(adminPage); await adminPage.waitForSelector('#board .mag');
  await tab(adminPage, 'opc');
  await adminPage.fill('#loginmail', 'mario@example.com'); await adminPage.fill('#loginpass', 'secreta'); await adminPage.click('#loginbtn');
  await adminPage.waitForTimeout(600);
  const admin = await teamsOf(adminPage);
  ok('un portero en cada equipo', admin.W.includes('p0') !== admin.D.includes('p0') && admin.W.includes('p1') !== admin.D.includes('p1'), JSON.stringify(admin));
  ok('quien solo ve y quien organiza, los mismos equipos', viewer.W === admin.W && viewer.D === admin.D, JSON.stringify({ viewer, admin }));
  ok('no se guarda ningún reparto con medias', await adminPage.evaluate(() => { const d = (JSON.parse(localStorage.getItem('fake-firestore')).next || {}).current || {}; return !('split' in d); }));
  ok('sin media por equipo', !(await adminPage.locator('.tavg').count()) && !(await v.page.locator('.tavg').count()));
  ok('sin errores (servidor)', !v.errors.length && !adminPage.isClosed(), v.errors.join(' | '));
  await v.close();
  done();
})().catch(e => { console.log('CRASH', e); process.exit(1); });
