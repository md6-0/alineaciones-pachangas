"use strict";
/* Rewind: la imagen de cada historia (1080 × 1920) para compartir, con el mismo aspecto que en pantalla.
   Usa los colores de rewind-ui.js (RW_STYLES, rwStyle, rwAl) y las ayudas de dibujo de share-image.js. */

/** Parte un texto en líneas que quepan en max (con la fuente ya puesta). */
function wrapLines(c, text, max) {
  const out = []; let line = "";
  String(text).split(" ").forEach(w => { const t = line ? line + " " + w : w; if (c.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; });
  if (line) out.push(line);
  return out;
}

/** Texto en varias líneas pegado a la izquierda; devuelve la y donde acaba (con la fuente ya puesta). */
function wrapLeft(c, text, x, y, max, lh) {
  wrapLines(c, text, max).forEach(l => { c.fillText(l, x, y); y += lh; });
  return y;
}
/** Fuente de la imagen: cond la hace estrecha, como los títulos de la app. */
function rwFont(c, spec, cond) { c.font = `${spec} Archivo, system-ui, sans-serif`; if ("fontStretch" in c) c.fontStretch = cond ? "condensed" : "normal"; }
/** Tamaño de letra más grande (hasta from) con el que el texto cabe en max; pone la fuente y devuelve el tamaño. */
function rwFit(c, text, weight, from, min, max, cond) {
  let z = from; rwFont(c, `${weight} ${z}px`, cond);
  while (z > min && c.measureText(text).width > max) { z -= 2; rwFont(c, `${weight} ${z}px`, cond); }
  return z;
}
/** Etiqueta menta como las pestañas de las tarjetas de la app; devuelve su ancho. */
function rwTag(c, st, text, x, y, size = 34) {
  rwFont(c, `700 ${size}px`, false); if ("letterSpacing" in c) c.letterSpacing = `${Math.round(size * .1)}px`;
  const t = text.toUpperCase(), w = Math.min(920, c.measureText(t).width + 56), h = Math.round(size * 1.7);
  c.save(); c.translate(x, y);
  c.fillStyle = st.acc; roundRect(c, 0, -h, w, h, 22); c.fill();
  c.fillStyle = st.on; c.textAlign = "left"; c.fillText(fitText(c, t, w - 44), 24, -h * .3); c.restore();
  if ("letterSpacing" in c) c.letterSpacing = "0px";
  return w;
}

/** Fondo de las imágenes: color plano, las franjas diagonales de arriba (como en la app), líneas de campo y, en las de fiesta, confeti. */
function rwBackdrop(c, W, H, i, fiesta) {
  const st = rwStyle(i), al = a => rwAl(st, a);
  let n = 11 + i * 17; const rnd = () => (n = n * 16807 % 2147483647) / 2147483647;
  c.fillStyle = st.bg; c.fillRect(0, 0, W, H);
  c.save(); const fade = c.createLinearGradient(0, 0, 0, 640); fade.addColorStop(0, al(.06)); fade.addColorStop(1, al(0));
  c.fillStyle = fade; c.beginPath();   // franjas diagonales que se desvanecen hacia abajo
  for (let x = -700; x < W + 700; x += 150) { c.moveTo(x, 0); c.lineTo(x + 72, 0); c.lineTo(x + 72 - 640, 640); c.lineTo(x - 640, 640); }
  c.fill(); c.restore();
  c.strokeStyle = al(.1); c.lineWidth = 6;   // el campo
  c.strokeRect(50, 50, W - 100, H - 100);
  c.beginPath(); c.moveTo(50, H / 2); c.lineTo(W - 50, H / 2); c.stroke();
  c.beginPath(); c.arc(W / 2, H / 2, 260, 0, Math.PI * 2); c.stroke();
  c.strokeRect(W / 2 - 330, 50, 660, 250); c.strokeRect(W / 2 - 330, H - 300, 660, 250);
  if (fiesta) {
    for (let k = 0; k < 40; k++) {
      c.save(); c.translate(rnd() * W, rnd() * H * .9); c.rotate(rnd() * 6.28); c.fillStyle = [st.acc, al(.9), "#eef3ef"][k % 3];
      const z = 14 + rnd() * 14; c.fillRect(-z / 2, -z / 2, z, z); c.restore();
    }
  }
  return st;
}

function drawRewindCard(card, i) {
  const W = 1080, H = 1920, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d"), st = rwBackdrop(c, W, H, i, rwFiesta(card) && card.kind !== "summary"), al = a => rwAl(st, a), fg = al(1), acc = st.acc;
  c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillStyle = fg;
  const X = 90;
  let y;
  const panel = (x, py, w, h, r = 8, hot = false) => {   // cajas planas con borde, como las de un marcador
    c.fillStyle = hot ? acc : "rgba(0,0,0,.2)"; roundRect(c, x, py, w, h, Math.max(r, 28)); c.fill(); c.fillStyle = hot ? st.on : fg;
  };
  if (card.kind === "squad") {
    rwTag(c, st, card.kicker, X, 270); y = 330;
    // Cada cromo crece con sus líneas (nombre, motes con su porqué y números); el hueco que sobra se reparte entre ellos
    const LH = { nick: 52, why: 46 }, hOf = k => 96 + k.nicks.reduce((t, n) => t + LH.nick + (n.why ? LH.why : 0), 0) + 74;
    const hs = card.cromos.map(hOf), gap = Math.min(36, Math.max(18, (1780 - y - hs.reduce((a, b) => a + b, 0)) / Math.max(1, hs.length - 1)));
    card.cromos.forEach((k, j) => {
      panel(X, y, W - 180, hs[j]);
      c.fillStyle = fg; rwFont(c, "800 78px", true); c.fillText(fitText(c, k.name.toUpperCase(), W - 300), X + 56, y + 96);
      let ly = y + 96;
      k.nicks.forEach(n => {
        ly += LH.nick; c.fillStyle = acc; rwFont(c, "700 42px", false); c.fillText(fitText(c, n.nick, W - 300), X + 56, ly);
        if (n.why) { ly += LH.why; c.fillStyle = fg; rwFont(c, "italic 500 34px", false); c.fillText(fitText(c, n.why, W - 300), X + 56, ly); }
      });
      c.fillStyle = al(.7); rwFont(c, "500 32px", false); c.fillText(fitText(c, k.stats, W - 300), X + 56, ly + 54);
      y += hs[j] + gap;
    });
  } else if (card.kind === "stats") {
    rwTag(c, st, card.kicker, X, 270);
    // Los nombres salen todos: si son muchos, la letra se achica hasta que la historia entre en la imagen
    const nameW = 520, plan = f => {
      rwFont(c, `700 ${f}px`, false); const lh = Math.round(f * 1.15); let h = 0;
      const blocks = card.blocks.map(b => { const rows = b.rows.map(r => { const lines = wrapLines(c, r.name, nameW); return { r, lines, h: Math.max(80, 28 + lines.length * lh) }; });
        h += 58 + rows.reduce((t, x) => t + x.h + 12, 0) + 44; return { b, rows }; });
      return { blocks, h, lh };
    };
    let fs = 44, p = plan(fs);
    for (const f of [44, 38, 32, 28, 24, 20]) { fs = f; p = plan(f); if (p.h <= 1400) break; }
    y = 350;
    p.blocks.forEach(({ b, rows }) => {
      c.textAlign = "left"; c.fillStyle = al(.75); rwFont(c, "800 38px", true); c.fillText(b.title.toUpperCase(), 100, y); y += 22;
      rows.forEach(({ r, lines, h }, ri) => {
        panel(X, y, W - 180, h, 8, ri === 0);
        c.textBaseline = "middle"; const mid = y + h / 2;
        c.save(); c.fillStyle = MEDAL_COLORS[r.medal - 1]; c.beginPath(); c.arc(140, mid, 30, 0, Math.PI * 2); c.fill(); c.fillStyle = "#16221b"; c.textAlign = "center"; rwFont(c, "800 34px", true); c.fillText(String(r.medal), 140, mid + 2); c.restore(); c.textAlign = "left";
        rwFont(c, `700 ${fs}px`, false); lines.forEach((l, k) => c.fillText(l, 200, mid + 2 + (k - (lines.length - 1) / 2) * p.lh));
        c.textAlign = "right"; rwFont(c, "500 38px", false); c.fillText(r.v, W - 120, mid + 2);
        c.textBaseline = "alphabetic"; y += h + 12;
      });
      y += 44;
    });
    c.textAlign = "left";
  } else if (card.kind === "race") {
    rwTag(c, st, card.kicker, X, 270);
    const last = card.frames[card.frames.length - 1], max = Math.max(1, last.rows[0].g), bx = 400, bwMax = W - 100 - bx - 130;
    const rh = Math.max(44, Math.min(120, Math.floor(980 / last.rows.length))), fz = Math.round(Math.min(44, rh * .5)), bh = Math.round(rh * .56);
    y = 350;
    last.rows.forEach((r, k) => {
      c.textAlign = "left"; c.fillStyle = fg; rwFont(c, `800 ${fz}px`, true); c.fillText(fitText(c, r.name.toUpperCase(), 270), 100, y + rh / 2 + fz * .35);
      c.fillStyle = al(.12); c.fillRect(bx, y + (rh - bh) / 2, bwMax, bh);
      c.fillStyle = r.g === last.rows[0].g ? "#f2c75c" : al(.85); c.fillRect(bx, y + (rh - bh) / 2, Math.max(40, bwMax * r.g / max), bh);
      c.fillStyle = fg; c.textAlign = "right"; rwFont(c, `800 ${Math.round(fz * 1.15)}px`, true); c.fillText(String(r.g), W - 100, y + rh / 2 + fz * .4);
      y += rh;
    });
    c.textAlign = "left"; c.fillStyle = al(.75); rwFont(c, "800 38px", true); c.fillText("CUÁNDO CAMBIÓ EL LÍDER", 100, y + 90); c.fillStyle = fg;
    y += 150;
    const stints = [];   // tramos seguidos con el mismo líder (o los mismos empatados)
    card.frames.forEach(f => {
      const lead = f.rows.filter(r => r.g === f.rows[0].g).map(r => r.name).join(" y ");
      if (!stints.length || stints[stints.length - 1].lead !== lead) stints.push({ lead, from: f.label.split(" · ")[1] });
    });
    const rowsMax = Math.max(0, Math.floor((1690 - y) / 64));
    if (stints.length === 1) { c.fillStyle = fg; rwFont(c, "700 46px", false); wrapLeft(c, `${stints[0].lead} ${stints[0].lead.includes(" y ") ? "lideraron" : "lideró"} de principio a fin`, 100, y + 10, W - 200, 60); stints.length = 0; }
    const shown = stints.slice(-rowsMax * 2), colW = (W - 200) / 2, rows = Math.ceil(shown.length / 2);
    shown.forEach((t, k) => {
      const x = 100 + (k < rows ? 0 : colW), yy = y + (k % rows) * 64;
      c.fillStyle = acc; rwFont(c, "800 34px", true); c.fillText(t.from.toUpperCase(), x, yy);
      c.fillStyle = fg; rwFont(c, "700 38px", false); c.fillText(fitText(c, t.lead, colW - 190), x + 170, yy);
    });
  } else if (card.kind === "summary") {
    rwTag(c, st, card.kicker, X, 270);
    c.fillStyle = fg; rwFit(c, card.title.toUpperCase(), 800, 170, 60, W - 180, true); c.fillText(fitText(c, card.title.toUpperCase(), W - 180), X, 440);
    const gap = 22, tw = (W - 180 - gap) / 2, th = 220, n = card.tiles.length;
    card.tiles.forEach((t, k) => {
      const wide = n % 2 && k === n - 1, w = wide ? W - 180 : tw, x = X + (wide ? 0 : (k % 2) * (tw + gap)), ty = 500 + Math.floor(k / 2) * (th + gap);
      panel(x, ty, w, th);
      c.textAlign = "left"; drawIco(c, t.icon, x + 26 + 24, ty + 50, 48, fg); const lx = x + 26 + 48 + 16;
      c.fillStyle = al(.8); rwFit(c, t.label.toUpperCase(), 800, 27, 18, x + w - lx - 20, true); c.fillText(fitText(c, t.label.toUpperCase(), x + w - lx - 20), lx, ty + 60);
      c.fillStyle = k < 3 ? fg : acc; rwFont(c, "800 78px", true);
      if (c.measureText(t.value.toUpperCase()).width <= w - 52) { c.fillText(t.value.toUpperCase(), x + 26, ty + 148); if (t.sub) { c.fillStyle = al(.8); rwFont(c, "500 30px", false); c.fillText(fitText(c, t.sub, w - 52), x + 26, ty + 196); c.fillStyle = fg; } }
      else { rwFont(c, "800 48px", true); wrapLines(c, t.value.toUpperCase(), w - 52).slice(0, 3).forEach((l, q) => c.fillText(l, x + 26, ty + 126 + q * 48)); }
    });
  } else {
    // Historia de premio: pegatina con el icono, rótulo, título gigante y el dato en una caja de color
    const cy = 640;
    c.save(); c.translate(X + 120, cy);
    c.fillStyle = "rgba(0,0,0,.2)"; c.beginPath(); c.arc(0, 0, 130, 0, Math.PI * 2); c.fill();
    c.strokeStyle = acc; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, 130, 0, Math.PI * 2); c.stroke();
    drawIco(c, card.icon, 0, 0, 150, fg); c.restore();
    c.textAlign = "left"; rwTag(c, st, card.kicker, X, 920);
    const len = card.title.length; let ts = len <= 10 ? 300 : len <= 18 ? 220 : len <= 28 ? 160 : len <= 56 ? 118 : 90;
    const words = card.title.toUpperCase().split(" ");   // que la palabra más larga quepa en una línea
    rwFont(c, `800 ${ts}px`, true);
    while (ts > 70 && Math.max(...words.map(w => c.measureText(w).width)) > W - 180) { ts -= 10; rwFont(c, `800 ${ts}px`, true); }
    c.fillStyle = fg; y = wrapLeft(c, card.title.toUpperCase(), X, 1010 + ts * .8, W - 180, Math.round(ts * .9));
    if (card.big) {
      const t = card.big.toUpperCase(); rwFont(c, "800 100px", true);
      if (c.measureText(t).width <= W - 300) {
        const bh = 130, bw = c.measureText(t).width + 70, by = y + 20;
        c.save(); c.translate(X, by);
        c.fillStyle = acc; roundRect(c, 0, 0, bw, bh, 30); c.fill();
        c.fillStyle = st.on; c.fillText(t, 36, 102); c.restore();
        y = by + bh;
      } else { c.fillStyle = acc; rwFont(c, "800 76px", true); y = wrapLeft(c, t, X, y + 90, W - 180, 84); c.fillStyle = fg; }
    }
    if (card.lines.length) { rwFont(c, "700 44px", false); y += 50; card.lines.forEach(l => { c.fillStyle = acc; roundRect(c, X, y - 36, 10, 46, 5); c.fill(); c.fillStyle = fg; y = wrapLeft(c, l, X + 30, y, W - 220, 56) + 10; }); }
  }
  c.fillStyle = al(.85); c.textAlign = "left"; rwFont(c, "800 32px", true); if ("letterSpacing" in c) c.letterSpacing = "4px";
  c.fillText(fitText(c, `PACHANGA REWIND ${rw ? rw.year : ""} · ${groupName().toUpperCase()}`, W - 180), X, H - 100);
  if ("letterSpacing" in c) c.letterSpacing = "0px";
  return cv;
}
