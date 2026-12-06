"use strict";
/* Sonido del Rewind: ambiente de estadio de fondo, en bucle (audio/grada.mp3), y en la historia del Pichichi el clásico morse de gol
   de la radio (audio/gol-morse.mp3) a la vez que el grito de gol (audio/gol-grito.mp3). Con Web Audio, para que el bucle no tenga corte y la grada baje mientras suena el morse.
   La grada sube un poco en las historias de fiesta y cuando alguien marca en la carrera. Se silencia con el altavoz (se recuerda en
   este dispositivo). Los audios se piden al abrir el Rewind por primera vez y luego quedan en la caché. Lo usa rewind-ui.js. */

const rwSound = (() => {
  const FILES = { grada: "audio/grada.mp3", morse: "audio/gol-morse.mp3", grito: "audio/gol-grito.mp3" };
  const BASE = .75;   // volumen normal de la grada
  let ctx = null, master = null, bed = null, loop = null, wanted = null;
  const buffers = {}, loading = {};

  const on = () => !st.rwMute;

  /** Descarga y descodifica un audio una sola vez (se reutiliza aunque se cierre y se vuelva a abrir el Rewind). */
  function load(name) {
    if (buffers[name]) return Promise.resolve(buffers[name]);
    return loading[name] || (loading[name] = fetch(FILES[name]).then(r => r.arrayBuffer())
      .then(ab => new Promise((ok, ko) => ctx.decodeAudioData(ab, ok, ko)))
      .then(b => (buffers[name] = b), e => { delete loading[name]; throw e; }));
  }

  function startBed() {
    load("grada").then(b => {
      if (!ctx || loop) return;
      loop = ctx.createBufferSource(); loop.buffer = b; loop.loop = true;
      loop.connect(bed); loop.start();
      bed.gain.setValueAtTime(0, ctx.currentTime); bed.gain.linearRampToValueAtTime(BASE, ctx.currentTime + 1.2);
      if (wanted) { const w = wanted; wanted = null; w(); }   // la historia que tocaba mientras cargaba
    }).catch(() => {});
  }

  /** La grada sube (level > 1) o baja (< 1) un rato y vuelve a su volumen. */
  function swell(level, hold) {
    const t = ctx.currentTime, g = bed.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(BASE * level, t + .25); g.setValueAtTime(BASE * level, t + .25 + hold); g.linearRampToValueAtTime(BASE, t + 1.4 + hold);
  }

  /** Suena un audio ya cargado en el instante at (del reloj del audio). */
  function play(b, vol, at) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g).connect(master); s.start(at); }

  /** El gol del Pichichi: los pitidos del morse de la radio y el grito de la grada, a la vez. La grada de fondo se aparta mientras tanto. */
  function morse() {
    Promise.all([load("morse"), load("grito").catch(() => null)]).then(([m, g]) => {
      if (!ctx || !on()) return;
      const t = ctx.currentTime + .05;
      play(m, .6, t); if (g) play(g, 1, t);   // más bajos que por separado, para que juntos no saturen
      swell(.35, Math.max(m.duration, g ? g.duration - .8 : 0) - .4);
    }).catch(() => {});
  }

  function ensure() {
    if (ctx) return true;
    if (!on()) return false;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ctx = new AC(); master = ctx.createGain(); master.connect(ctx.destination);
    bed = ctx.createGain(); bed.gain.value = 0; bed.connect(master);
    startBed(); load("morse").catch(() => {}); load("grito").catch(() => {});
    return true;
  }

  return {
    /** Al abrir el Rewind (viene de un toque, así que el navegador deja sonar). */
    open() { ensure(); },
    close() { wanted = null; loop = null; if (ctx) { ctx.close().catch(() => {}); ctx = null; } },
    /** Cada historia: el morse en la del Pichichi; la grada sube en la portada, el resumen y el cierre. */
    card(c) {
      if (!ensure()) return;
      const go = () => {
        if (!ctx) return;
        if (c.kicker === "Pichichi") morse();
        else if (c.kind === "intro" || c.kind === "outro" || c.kind === "summary") swell(1.35, 2);
      };
      if (loop) go(); else wanted = go;
    },
    /** Alguien marca en la carrera del pichichi: la grada se viene arriba un momento. */
    goal() { if (ctx && loop) swell(1.3, .3); },
    pause() { if (ctx && ctx.state === "running") ctx.suspend().catch(() => {}); },
    resume() { if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {}); },
    get muted() { return !on(); },
    /** Botón del altavoz: silencia o vuelve a sonar (y lo recuerda). */
    toggle() {
      st.rwMute = !st.rwMute; save();
      if (st.rwMute) this.close(); else ensure();
      return !st.rwMute;
    }
  };
})();
