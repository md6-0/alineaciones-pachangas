/* Jugadores: añadir, cambiar nombre y posiciones, y quitar. Los cambios llegan a la pizarra. */
const { confirma, open, checker, tab, toastText, showAllPartido } = require('./helpers');
const { ok, done } = checker();

(async () => {
  const app = await open(), { page } = app;
  await tab(page, 'jug');
  ok('título', (await page.textContent('#h1')) === 'Jugadores');
  const fijos = () => page.locator('.plgroup[data-subsec=fijos] h2').textContent();
  ok('24 fijos', (await fijos()) === 'Fijos 24');
  ok('lista con 24 jugadores', (await page.locator('#plist .plrow').count()) === 24);

  // Añadir
  ok('sin recuento arriba ni formulario a la vista', !(await page.locator('#pcount').count()) && !(await page.isVisible('#newname')));
  await page.click('#addopen');
  ok('Añadir jugador abre la ventana', await page.isVisible('#adddlg') && await page.evaluate(() => document.activeElement.id === 'newname'));
  await page.fill('#newname', '  Íñigo Pérez ');
  await page.click('#addform button[type=submit]');
  await page.waitForTimeout(100);
  ok('añadido y se cierra la ventana', (await fijos()) === 'Fijos 25' && !(await page.isVisible('#adddlg')));
  ok('aviso de añadido', (await toastText(page)) === 'Íñigo Pérez añadido a fijos.', await toastText(page));
  ok('campo vacío', (await page.inputValue('#newname')) === '');
  const row = page.locator('#plist .plrow').last();
  const id = await row.getAttribute('data-id');
  ok('id a partir del nombre', /^inigo-perez-[a-z0-9]{1,4}$/.test(id), id);
  ok('vacío no añade', await (async () => { await page.click('#addopen'); await page.fill('#newname', '   '); await page.click('#addform button[type=submit]'); const r = (await fijos()) === 'Fijos 25' && await page.isVisible('#adddlg'); await page.click('#addcancel'); return r && !(await page.isVisible('#adddlg')); })());

  // Posiciones
  await row.locator('[data-pos=DEF]').click(); await page.waitForTimeout(100);
  const row2 = page.locator(`#plist .plrow[data-id="${id}"]`);
  ok('DEF marcada', (await row2.locator('[data-pos=DEF]').getAttribute('aria-pressed')) === 'true');
  await row2.locator('[data-pos=ATQ]').click(); await page.waitForTimeout(100);
  ok('DEF y ATQ marcadas', (await page.locator(`#plist .plrow[data-id="${id}"] [aria-pressed=true]`).count()) === 2);
  const nameIn = page.locator(`#plist .plrow[data-id="${id}"] input[data-f=name]`);
  await nameIn.fill(''); await nameIn.press('Tab'); await page.waitForTimeout(100);
  ok('nombre vacío vuelve al anterior', (await nameIn.inputValue()) === 'Íñigo Pérez');
  await nameIn.fill('Íñigo'); await nameIn.press('Tab'); await page.waitForTimeout(150);
  ok('nombre cambiado', (await page.locator(`#plist .plrow[data-id="${id}"] input[data-f=name]`).inputValue()) === 'Íñigo');

  // Se puede apuntar y llega a la pizarra
  await tab(page, 'alin');
  ok('se puede apuntar', (await page.locator(`#saddsel option[value="${id}"]`).innerText()) === 'Íñigo');
  await page.selectOption('#saddsel', id); await page.click('#saddform button'); await page.waitForTimeout(100);
  ok('apuntado: aparece su imán', (await page.locator(`.mag[data-n="${id}"]`).count()) === 1);

  // Orden de lista
  await tab(page, 'jug');
  ok('orden de lista: el nuevo al final', (await page.locator('#plist .plrow').last().getAttribute('data-id')) === id);

  // Quitar (pide confirmación)
  await page.locator(`#plist .plrow[data-id="${id}"] [data-more]`).click();   // Quitar está tras ⋯
  const del = page.locator(`#plist .plrow[data-id="${id}"] [data-del]`);
  await del.click();
  ok('pide confirmación en una ventana', /¿quitar a .+\?/i.test(await confirma(page, false)) && (await fijos()) === 'Fijos 25');
  await page.waitForTimeout(150); ok('al cancelar, el ⋯ sigue abierto', await del.isVisible());
  await del.click(); await confirma(page); await page.waitForTimeout(100);
  ok('quitado', (await fijos()) === 'Fijos 24');
  await tab(page, 'alin');
  ok('desaparece de la pizarra', (await page.locator(`.mag[data-n="${id}"]`).count()) === 0 && (await page.locator('#board .mag').count()) === 14);

  // Persistencia
  await page.reload(); await showAllPartido(page); await page.waitForSelector('#board .mag');
  await tab(page, 'jug');
  ok('persiste tras recargar', (await fijos()) === 'Fijos 24');

  ok('sin errores', !app.errors.length, app.errors.join(' | '));
  await app.close(); done();
})().catch(e => { console.log('CRASH ' + e.stack); process.exit(1); });
