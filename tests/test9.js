/* Rewind del año: los premios y los cromos salen de los partidos guardados; se ve en historias; solo quien organiza
   lo ve antes de publicarlo; al publicarlo, lo ven todos (con el Firebase simulado). */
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
  // ---------- Quien organiza (sin servidor, edita) ----------
  const app = await open({ mode: null }), { page } = app;
  await page.emulateMedia({ reducedMotion: 'reduce' });   // sin avance automático ni animaciones: las pruebas van a su ritmo
  await page.evaluate(async d => {
    for (const id of Object.keys(rawPlayers)) await db.doc('players/' + id).delete();
    for (const id of Object.keys(d.players)) await db.doc('players/' + id).set(d.players[id]);
    for (const id of Object.keys(d.matches)) await db.doc('matches/' + id).set(d.matches[id]);
  }, { players, matches });
  await tab(page, 'stats'); await page.click('#p-stats [data-sub=rw]'); await page.waitForTimeout(150);
  ok('recuadro del Rewind con los años', (await page.locator('#rwyear option').allInnerTexts()).join() === '2026,2025');
  ok('sin publicar', /Sin publicar/.test(await page.innerText('#rwbox')));

  const cards = await page.evaluate(() => rewindCards('2025'));
  const by = k => cards.find(c => c.kicker === k) || {};
  ok('números del año', by('El año en números').title === '5 partidos' && by('El año en números').lines[0].startsWith('⚽ 15 goles'), JSON.stringify(by('El año en números')));
  ok('Blanco contra Oscuro', by('Blanco contra Oscuro').title === '4 – 0');
  ok('pichichi', by('Pichichi').title === 'Bea' && by('Pichichi').big === '8 goles');
  ok('los fijos, en plural si son varios', by('Los fijos').title === 'Ana, Bea, Carla y Dani' && by('Los fijos').big === '5 de 5 partidos' && !by('El fijo').title);
  ok('las rachas, en plural si son varios', by('Las rachas').title === 'Ana y Bea' && by('Las rachas').big === '2 victorias seguidas', JSON.stringify(by('Las rachas')));
  ok('noches mágicas (hat-tricks)', by('Noches mágicas').title === '2 hat-tricks');
  const fin = cards.find(c => c.kind === 'stats');
  const rowsOf = t => fin.blocks.find(b => b.title === t).rows.map(r => r.name + ' ' + r.v).join(', ');
  ok('historia final de estadísticas, antes del cierre', fin && cards.indexOf(fin) === cards.length - 3 && cards[cards.length - 2].kind === 'summary' && cards[cards.length - 1].kind === 'outro');
  ok('más partidos: los empatados, juntos en el mismo puesto', fin.blocks[0].title === 'Más partidos' && rowsOf('Más partidos') === 'Ana, Bea, Carla y Dani 5 partidos, Edu 4 partidos, Fran 1 partido' && fin.blocks[0].rows.map(r => r.medal).join('') === '🥇🥈🥉', rowsOf('Más partidos'));
  ok('más goles y más victorias', rowsOf('Más goles') === 'Bea 8 goles, Carla 4 goles, Dani 2 goles' && rowsOf('Más victorias').startsWith('Ana y Bea 4 victorias, Carla 2 victorias'), [rowsOf('Más goles'), rowsOf('Más victorias')].join(' / '));
  const many = await page.evaluate(() => {
    const nm = Array.from({ length: 12 }, (_, i) => 'Jugador ' + (i + 1));
    const sq = nm.map((n, i) => ({ id: 'z' + i, name: n }));
    const card = { kind: 'stats', emoji: '📈', kicker: 'Las estadísticas del año', title: '', blocks: ['Más partidos', 'Más goles', 'Más victorias'].map(t => ({ title: t, rows: [{ medal: '🥇', name: joinNames(nm), v: '9 partidos' }, { medal: '🥈', name: joinNames(nm.slice(0, 5)), v: '8' }, { medal: '🥉', name: 'Ana', v: '7' }] })) };
    const c = drawRewindCard(card, 3);
    return { joined: joinNames(nm), size: c.width + 'x' + c.height };
  });
  ok('con 12 empatados salen los 12 nombres, sin «y N más»', !/más/.test(many.joined) && many.joined.split(',').length === 11 && many.joined.endsWith('y Jugador 12'), many.joined);
  ok('la imagen de estadísticas con muchos empatados se dibuja', many.size === '1080x1920');
  ok('mayor goleada', by('La mayor goleada').title === '4 – 0');
  const squad = cards.filter(c => c.kind === 'squad').flatMap(c => c.cromos);
  ok('un cromo para cada uno con 4 o más partidos', squad.map(k => k.name).sort().join() === 'Ana,Bea,Carla,Dani,Edu', squad.map(k => k.name).join());
  ok('cada cromo con dos motes y números', squad.every(k => k.nicks.length === 2 && k.nicks.every(n => n.nick) && /^\d+ partidos · \d+ gol(es)?/.test(k.stats)), JSON.stringify(squad));
  const fam = await page.evaluate(() => Object.fromEntries(MOTES.map(m => [m[0], m[1]])));
  ok('todos los motes salen de sus números, con su porqué', squad.every(k => k.nicks.every(n => fam[n.nick] && n.why)), JSON.stringify(squad));
  ok('uno de goles y otro de lo demás', squad.every(k => k.nicks.filter(n => fam[n.nick] === 'gol').length === 1));
  const other = squad.map(k => k.nicks.find(n => fam[n.nick] !== 'gol').nick);
  ok('los que no son de goles no se repiten', new Set(other).size === other.length, other.join(' | '));
  const big = await page.evaluate(() => {
    const sq = Array.from({ length: 40 }, (_, i) => ({ id: 'x' + i, name: 'X' + i, pos: i % 4 ? [['POR', 'DEF', 'MED', 'ATQ'][i % 4]] : [], apps: 4 + i % 7, pj: 4 + i % 7, w: i % 5, d: i % 3, l: i % 4, g: i % 6, hat: i % 9 === 0 ? 1 : 0, cur: 0, best: i % 5 }));
    const n = assignNicks(sq, { ms: Array(12) }); return Object.values(n);
  });
  ok('con 40 jugadores, ningún mote se repite', big.length === 40 && new Set(big).size === 40, big.length + ' / ' + new Set(big).size);
  ok('Fran (1 partido) no tiene cromo y ya no hay historia de «Se le echó de menos»', !squad.some(k => k.name === 'Fran') && !cards.some(c => c.kicker === 'Se le echó de menos'));

  // Historias
  await page.selectOption('#rwyear', '2025'); await page.click('#rwbox [data-rw]');
  ok('abre las historias', await page.isVisible('#rw') && /Pachanga Rewind 2025/i.test(await page.innerText('#rwcard')));
  ok('una barra por historia', (await page.locator('#rwbars i').count()) === cards.length);
  await page.click('#rwnext');
  ok('tocar a la derecha avanza', /El año en números/i.test(await page.innerText('#rwcard')));
  await page.click('#rwprev');
  ok('tocar a la izquierda vuelve', /Pachanga Rewind/i.test(await page.innerText('#rwcard')));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#rwshare')]);
  ok('compartir esta (en el ordenador, se descarga)', dl.suggestedFilename() === 'pachanga-rewind-2025-1.png');
  ok('imagen de la historia de estadísticas', (await page.evaluate(() => { const i = rw.cards.findIndex(c => c.kind === 'stats'); const c = drawRewindCard(rw.cards[i], i); return [c.width, c.height].join('x'); })) === '1080x1920');
  ok('suena la grada al abrir', await page.evaluate(() => !rwSound.muted && document.querySelector('#rwsound').getAttribute('aria-pressed') === 'false'));
  ok('los audios de la grada y del morse se sirven', await page.evaluate(async () => (await Promise.all(['audio/grada.mp3', 'audio/gol-morse.mp3', 'audio/gol-grito.mp3'].map(u => fetch(u).then(r => r.ok && r.headers.get('content-length') !== '0')))).every(Boolean)));
  await page.click('#rwsound');
  ok('el altavoz lo silencia y se recuerda', await page.evaluate(() => rwSound.muted && JSON.parse(localStorage.getItem(PREFS_KEY)).rwMute === true && document.querySelector('#rwsound').getAttribute('aria-pressed') === 'true'));
  ok('silenciar no pasa de historia', await page.evaluate(() => rw && rw.i === 0));
  await page.click('#rwsound');
  ok('imagen vertical', (await page.evaluate(() => { const c = drawRewindCard(rw.cards[3], 3); return [c.width, c.height].join('x'); })) === '1080x1920');
  await page.keyboard.press('Escape');
  ok('Escape cierra', await page.isHidden('#rw'));

  // Publicar
  await page.click('#rwpub'); await page.waitForTimeout(100);
  ok('publicado', (await toastText(page)) === 'Rewind 2025 publicado: ya lo ven todos.' && (await page.evaluate(() => publishedRewind())) === '2025');
  await page.evaluate(() => { navigator.share = d => { window.__shared = d; return Promise.resolve(); }; });
  await page.click('#rwlink'); await page.waitForTimeout(100);
  ok('compartir el enlace del Rewind', await page.evaluate(() => window.__shared && /\?rewind$/.test(window.__shared.url) && /Rewind 2025/.test(window.__shared.text)));
  ok('sin errores', !app.errors.length, app.errors.join(' | '));
  await app.close();

  // ---------- Quien solo ve (servidor) ----------
  const view = async rewind => {
    const a = await open({ cloud: { players, matches, settings: { general: { groupName: 'Los del domingo', rewind } } }, mode: null, waitFor: '#t-stats' });
    await tab(a.page, 'stats'); await a.page.waitForTimeout(200); return a;
  };
  const v1 = await view(null);
  ok('sin publicar, los demás no lo ven', (await v1.page.locator('#rwbox *').count()) === 0);
  await v1.close();
  const v2 = await view('2025');
  ok('publicado, los demás ven el botón', /Pachanga Rewind 2025/i.test(await v2.page.innerText('#rwbox')) && (await v2.page.locator('#rwyear, #rwpub').count()) === 0);
  ok('con el enlace (?rewind), el botón destaca', await v2.page.evaluate(() => { history.replaceState(null, '', '?rewind'); readLink(); rwLinkShown = false; renderRewindBox(); return new Promise(r => requestAnimationFrame(() => r(!!document.querySelector('#rwbox .rwopen.hi')))); }));
  ok('con la app abierta, el enlace #rewind la lleva a Estadísticas', await v2.page.evaluate(async () => { st.tab = 'alin'; showTab(); location.hash = 'rewind'; await new Promise(r => setTimeout(r, 100)); return st.tab === 'stats' && !location.hash && !!document.querySelector('#rwbox .rwopen.hi'); }));
  await v2.page.click('.rwopen');
  ok('y las historias', await v2.page.isVisible('#rw'));
  ok('sin errores (solo ver)', !v2.errors.length, v2.errors.join(' | '));
  await v2.close(); done();
})().catch(e => { console.log('CRASH ' + e.stack); process.exit(1); });
