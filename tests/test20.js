/* Rewind: carrera del pichichi, resumen, avance automático con pausa y cifras que suben. */
const { open, checker, tab, toastText } = require('./helpers');
const { ok, done } = checker();

// 6 jugadores; 5 partidos en 2025 con resultados y goles pensados para saber quién gana cada premio
const players = {};
['Ana', 'Bea', 'Carla', 'Dani', 'Edu', 'Fran'].forEach((n, i) => { players['p' + i] = { name: n, pos: i === 0 ? ['POR'] : ['MED'], order: i }; });
const pl = (ids, y) => ids.map(i => ({ id: 'p' + i, name: players['p' + i].name, role: 'MED', x: 50, y }));
const match = (date, w, d, sW, sD, goals) => ({ date, mode: '7', formation: { W: '3-2-1', D: '3-2-1' }, W: pl(w, 70), D: pl(d, 30), score: { W: sW, D: sD }, goals });
const matches = {
  '2025-01-05': match('2025-01-05', [0, 1, 2], [3, 4], 3, 1, { W: { p1: 3 }, D: { p3: 1 } }),
  '2025-02-05': match('2025-02-05', [0, 1, 3], [2, 4], 2, 0, { W: { p1: 2 }, D: {} }),
  '2025-03-05': match('2025-03-05', [0, 1, 4], [2, 3], 1, 1, { W: { p1: 1 }, D: { p2: 1 } }),
  '2025-04-05': match('2025-04-05', [0, 1, 2], [3, 4], 4, 0, { W: { p0: 1, p2: 3 }, D: {} }),
  '2025-05-05': match('2025-05-05', [0, 1, 5], [2, 3], 2, 1, { W: { p1: 2 }, D: { p3: 1 } }),
  '2026-01-05': match('2026-01-05', [0, 1], [2, 3], 1, 0, { W: { p1: 1 }, D: {} })
};

(async () => {
  const app = await open({ mode: null }), { page } = app;
  await page.evaluate(async d => {
    for (const id of Object.keys(rawPlayers)) await db.doc('players/' + id).delete();
    for (const id of Object.keys(d.players)) await db.doc('players/' + id).set(d.players[id]);
    for (const id of Object.keys(d.matches)) await db.doc('matches/' + id).set(d.matches[id]);
  }, { players, matches });
  await page.waitForTimeout(200);
  const cards = await page.evaluate(() => rewindCards('2025'));
  const race = cards.find(c => c.kind === 'race');
  ok('carrera del pichichi tras el pichichi', race && cards.indexOf(race) === cards.findIndex(c => c.kicker === 'Pichichi') + 1);
  ok('un cuadro por partido', race.frames.length === 5 && race.frames[0].label === 'Partido 1 · 5 ene' && race.frames[4].label === 'Partido 5 · 5 may', race.frames.map(f => f.label).join());
  ok('acumulado: Bea 8 goles al final, primera', race.frames[4].rows[0].name === 'Bea' && race.frames[4].rows[0].g === 8 && race.frames[4].rows.length === 4, JSON.stringify(race.frames[4].rows));
  ok('tras el primer partido: Bea 3 y Dani 1', race.frames[0].rows.map(r => r.name + r.g).join() === 'Bea3,Dani1', JSON.stringify(race.frames[0].rows));
  // Fran solo vino a un partido: con el interruptor de Estadísticas no entra en la carrera aunque marque
  const fran = await page.evaluate(() => {
    const m = matches.find(x => x.id === '2025-05-05'), keep = m.goals; m.goals = { W: { p1: 2, p5: 1 }, D: { p3: 1 } };
    const has = () => rewindCards('2025').find(c => c.kind === 'race').frames[4].rows.some(r => r.name === 'Fran');
    const off = has(); settings.statsSkipOnce = true; const on = has(); settings.statsSkipOnce = false; m.goals = keep;
    return [off, on];
  });
  ok('carrera: quien vino a un partido sale, salvo con el interruptor', fran[0] === true && fran[1] === false, JSON.stringify(fran));
  const fran2 = await page.evaluate(() => {
    const m = matches.find(x => x.id === '2025-05-05'), keep = m.goals; m.goals = { W: { p1: 2, p5: 9 }, D: { p3: 1 } };
    const has = () => rewindCards('2025').find(c => c.kind === 'stats').blocks.find(b => b.title === 'Más goles').rows.some(r => r.name.includes('Fran'));
    const off = has(); settings.statsSkipOnce = true; const on = has(); settings.statsSkipOnce = false; m.goals = keep;
    return [off, on];
  });
  ok('estadísticas del año: igual con el interruptor', fran2[0] === true && fran2[1] === false, JSON.stringify(fran2));
  const fran3 = await page.evaluate(() => {
    const m = matches.find(x => x.id === '2025-05-05'), keep = m.goals; m.goals = { W: { p1: 2, p5: 3 }, D: { p3: 1 } };
    const has = () => { const c = rewindCards('2025').find(c => c.kicker === 'Noches mágicas'); return !!c && c.lines.some(l => l.startsWith('Fran')); };
    const off = has(); settings.statsSkipOnce = true; const on = has(); settings.statsSkipOnce = false; m.goals = keep;
    return [off, on];
  });
  ok('hat-tricks: igual con el interruptor', fran3[0] === true && fran3[1] === false, JSON.stringify(fran3));
  const sum = cards.find(c => c.kind === 'summary');
  ok('resumen con partidos, goles y jugadores', sum.tiles.slice(0, 3).map(t => t.value).join() === '5,15,6', JSON.stringify(sum.tiles.slice(0, 3)));
  ok('resumen con pichichi y goleada', sum.tiles.some(t => t.label === 'Pichichi' && t.value === 'Bea') && sum.tiles.some(t => t.label === 'La mayor goleada'));
  ok('las imágenes de las historias nuevas se dibujan', (await page.evaluate(() => rewindCards('2025').filter(c => ['race', 'summary'].includes(c.kind)).map((c, i) => { const v = drawRewindCard(c, i); return v.width + 'x' + v.height; }).join())) === '1080x1920,1080x1920');

  // ---------- En pantalla ----------
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await tab(page, 'stats'); await page.click('#p-stats [data-sub=rw]'); await page.waitForTimeout(150);
  await page.selectOption('#rwyear', '2025'); await page.click('#rwbox [data-rw]');
  ok('barra de la historia actual que se llena', await page.isVisible('#rwbars i.now'));
  await page.evaluate(() => { rwLeft = 400; rwPlay(); });
  await page.waitForTimeout(700);
  ok('avanza sola a la siguiente', /El año en números/i.test(await page.innerText('#rwcard')));
  // cifras que suben
  const cnt = await page.evaluate(() => [...document.querySelectorAll('#rwcard [data-n]')].map(e => e.dataset.n).join());
  ok('la cifra del año en números sube (data-n)', cnt === '5,15,6', cnt);
  await page.waitForTimeout(1500);
  ok('y acaba en su valor', /5 partidos/i.test(await page.innerText('#rwcard')), await page.innerText('#rwcard'));
  // mantener pulsado = pausa
  await page.evaluate(() => { rwLeft = 800; rwPlay(); });
  const box = await page.locator('#rwnext').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down();
  await page.waitForTimeout(400);
  ok('al mantener pulsado se pausa', await page.evaluate(() => rwHeld && document.getElementById('rw').classList.contains('paused')));
  await page.waitForTimeout(900);
  const still = await page.evaluate(() => rw.i);
  await page.mouse.up();
  ok('en pausa no avanza', still === 1, still);
  ok('al soltar no cuenta como toque (no salta de historia)', (await page.evaluate(() => rw.i)) === 1);
  await page.waitForTimeout(1200);
  ok('al soltar sigue solo', (await page.evaluate(() => rw.i)) === 2);
  // la carrera
  const ri = await page.evaluate(() => rw.cards.findIndex(c => c.kind === 'race'));
  await page.evaluate(i => { rw.i = i; paintRewind(); }, ri);
  await page.waitForTimeout(300);
  ok('salen todos los que han marcado (no solo 5)', await page.evaluate(() => { const c = rewindCards('2025').find(x => x.kind === 'race'); return c.frames[4].rows.length === 4 && document.querySelectorAll('#rwcard .rrow').length === 4; }));
  ok('la carrera arranca en el primer partido', /partido 1/i.test(await page.innerText('#rwcard .racenow')));
  ok('empieza con la lista vacía', await page.evaluate(() => [...document.querySelectorAll('#rwcard .rrow')].every(r => r.classList.contains('out'))));
  await page.waitForTimeout(6000);   // 3 s por partido (tras 1,5 s vacía): a mitad del tercero solo han sumado los que ya estaban
  const mid = await page.evaluate(() => ({ label: document.querySelector('#rwcard .racenow').textContent,
    rows: [...document.querySelectorAll('#rwcard .rrow')].map(r => r.querySelector('b').textContent + ':' + r.querySelector('em').textContent + (r.classList.contains('out') ? ':fuera' : '')) }));
  ok('primero suman los que estaban; los nuevos entran después', /partido 3/i.test(mid.label) && mid.rows.some(x => /^carla:\d+:fuera$/i.test(x)) && mid.rows.some(x => /^bea:6$/i.test(x)), JSON.stringify(mid));
  await page.waitForTimeout(7600);
  ok('y acaba en el último con Bea líder y 8', /partido 5/i.test(await page.innerText('#rwcard .racenow')) && await page.evaluate(() => { const r = document.querySelector('#rwcard .rrow.lead'); return r && r.dataset.id === 'p1' && r.querySelector('em').textContent === '8'; }));
  ok('el líder, en dorado, y el partido en una tarjeta junto al título', await page.evaluate(() => getComputedStyle(document.querySelector('#rwcard .rrow.lead em')).color === 'rgb(242, 199, 92)'
    && document.querySelector('#rwcard .racehead .rwk + .racenow') !== null));
  ok('los cromos van rectos', !(await page.evaluate(() => { const i = rw.cards.findIndex(c => c.kind === 'squad'); rw.i = i; paintRewind(); return [...document.querySelectorAll('.cromo')].some(e => getComputedStyle(e).transform !== 'none'); })));
  await page.keyboard.press('Escape');
  // con «reducir movimiento» no avanza solo
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.click('#rwbox [data-rw]'); await page.evaluate(() => { rwLeft = 200; rwPlay(); }); await page.waitForTimeout(600);
  ok('con reducir movimiento no avanza solo', (await page.evaluate(() => rw.i)) === 0);
  done();
})();
