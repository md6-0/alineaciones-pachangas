"use strict";
/* Sonido de grada para el Rewind, hecho al vuelo con Web Audio (sin archivos de audio): un murmullo de fondo que sube y baja,
   aplausos y un «¡uuuh!» de celebración en las historias de fiesta, y un pequeño grito cada vez que alguien marca en la carrera.
   Se puede silenciar con el botón del altavoz (se recuerda en este dispositivo). Lo usa rewind-ui.js. */

const rwSound = (() => {
  let ctx = null, master = null, crowd = null, swayT = 0, noise = null;

  const on = () => !st.rwMute;

  /** Ruido rosado (más grave que el blanco, suena más a gente que a interferencia), en estéreo y de unos segundos, para repetirlo en bucle. */
  function noiseBuffer(c) {
    const len = c.sampleRate * 4, buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965; b2 = .57 * b2 + w * 1.0526;
        d[i] = (b0 + b1 + b2 + w * .1848) * .2;
      }
    }
    return buf;
  }
  const src = () => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.loopStart = Math.random() * 3; return s; };
  const filter = (type, f, q = .7) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };

  /** El murmullo: ruido filtrado como voces lejanas, con el volumen que sube y baja despacio, como una grada. */
  function startCrowd() {
    const s = src(), bp = filter("bandpass", 520, .5), lp = filter("lowpass", 1800), g = ctx.createGain();
    g.gain.value = 0;
    s.connect(bp).connect(lp).connect(g).connect(master); s.start();
    crowd = g;
    const sway = () => { if (!ctx || !crowd) return; crowd.gain.setTargetAtTime(.16 + Math.random() * .12, ctx.currentTime, .8); swayT = setTimeout(sway, 1200 + Math.random() * 1600); };
    g.gain.setTargetAtTime(.2, ctx.currentTime, .6); swayT = setTimeout(sway, 1500);
  }

  /** «¡Uuuh!»: la grada sube de golpe (el filtro se abre, como cuando grita todo el mundo) y se apaga poco a poco. */
  function cheer(level = 1, dur = 2.6) {
    const t = ctx.currentTime, s = src(), bp = filter("bandpass", 600, .9), g = ctx.createGain();
    bp.frequency.setValueAtTime(600, t); bp.frequency.linearRampToValueAtTime(1300, t + .35); bp.frequency.exponentialRampToValueAtTime(800, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.55 * level, t + .3); g.gain.setTargetAtTime(0, t + .6, dur / 3.5);
    s.connect(bp).connect(g).connect(master); s.start(t); s.stop(t + dur + 1.5);
  }

  /** Aplausos: muchas palmadas cortas (ruido agudo de unos milisegundos) a destiempo, que empiezan fuertes y se van apagando. */
  function applause(level = 1, dur = 3) {
    const t0 = ctx.currentTime, n = Math.round(dur * 34 * level), hp = filter("highpass", 1100), bp = filter("peaking", 2400, 1);
    bp.gain.value = 5; hp.connect(bp).connect(master);
    for (let i = 0; i < n; i++) {
      const at = t0 + Math.pow(Math.random(), 1.6) * dur, fade = 1 - (at - t0) / (dur + .3);
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = noise; s.playbackRate.value = .8 + Math.random() * .6;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime((.18 + Math.random() * .14) * fade * level, at + .002); g.gain.exponentialRampToValueAtTime(.001, at + .05 + Math.random() * .04);
      s.connect(g).connect(hp); s.start(at, Math.random() * 3, .12);
    }
  }

  function ensure() {
    if (ctx || !on()) return !!ctx;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = 1.7; master.connect(ctx.destination);
    noise = noiseBuffer(ctx); startCrowd();
    return true;
  }

  return {
    /** Al abrir el Rewind (viene de un toque, así que el navegador deja sonar). */
    open() { if (on()) ensure(); },
    close() { clearTimeout(swayT); crowd = null; if (ctx) { ctx.close().catch(() => {}); ctx = null; } },
    /** Cada historia: las de fiesta con celebración y aplausos; los premios, con aplausos. */
    card(c) {
      if (!on() || !ensure()) return;
      if (c.kind === "intro" || c.kind === "outro" || c.kind === "summary") { cheer(1); applause(1, 3.2); }
      else if (c.emoji === "🥇") { cheer(1.1, 3); applause(.9, 3); }
      else if (c.kind === "award" || c.kind === "squad") applause(.45, 1.8);
    },
    /** Alguien marca en la carrera del pichichi. */
    goal() { if (on() && ensure()) cheer(.45, 1.4); },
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
