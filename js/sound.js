/* =====================================================================
   SONS — tout est synthétisé en direct par le navigateur (Web Audio),
   aucun fichier audio à télécharger. Désactivé par défaut.
   ===================================================================== */
window.SFX = (() => {
  let ctx = null, master = null, enabled = false, crowd = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  function noiseBuffer(seconds = 2) {
    const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  const on = () => enabled && ensure();

  /* coup de sifflet : "court" ou "final" (trois coups) */
  function whistle(type = "court") {
    if (!on()) return;
    const pattern = type === "final" ? [[0, .22], [.32, .22], [.64, .9]] : [[0, .45]];
    pattern.forEach(([start, len]) => {
      const t = ctx.currentTime + start;
      const o = ctx.createOscillator(), o2 = ctx.createOscillator(), lfo = ctx.createOscillator();
      const lg = ctx.createGain(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = 2800; o2.type = "sine"; o2.frequency.value = 2860;
      lfo.frequency.value = 32; lg.gain.value = 90; lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
      o.connect(g); o2.connect(g); g.connect(master);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      g.gain.setValueAtTime(0.12, t + len - 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      [o, o2, lfo].forEach(n => { n.start(t); n.stop(t + len + 0.05); });
    });
  }

  /* clameur de la foule (but !) */
  function cheer(power = 1) {
    if (!on()) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(3);
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 900; bp.Q.value = 0.6;
    const g = ctx.createGain();
    src.connect(bp); bp.connect(g); g.connect(master);
    env(g, t, 0.15, 0.45 * power, 2.4);
    bp.frequency.linearRampToValueAtTime(1300, t + 0.4);
    src.start(t); src.stop(t + 2.8);
  }

  /* « ooooh » déçu (arrêt du gardien) */
  function ooh() {
    if (!on()) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(2);
    const lp = ctx.createBiquadFilter(); lp.type = "bandpass"; lp.frequency.value = 420; lp.Q.value = 1.4;
    const g = ctx.createGain();
    src.connect(lp); lp.connect(g); g.connect(master);
    env(g, t, 0.25, 0.35, 1.3);
    lp.frequency.linearRampToValueAtTime(300, t + 1.4);
    src.start(t); src.stop(t + 1.7);
  }

  /* frappe de balle */
  function kick(pitch = 1) {
    if (!on()) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(160 * pitch, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    o.connect(g); g.connect(master); env(g, t, 0.004, 0.6, 0.14);
    o.start(t); o.stop(t + 0.2);
  }

  /* petit « pop » (bougie, bouton) */
  function pop(f = 520) {
    if (!on()) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "triangle"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f / 3, t + 0.12);
    o.connect(g); g.connect(master); env(g, t, 0.005, 0.18, 0.14);
    o.start(t); o.stop(t + 0.2);
  }

  /* jingle de victoire */
  function fanfare() {
    if (!on()) return;
    [523, 659, 784, 1047].forEach((f, i) => {
      const t = ctx.currentTime + i * 0.12;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "square"; o.frequency.value = f;
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2400;
      o.connect(lp); lp.connect(g); g.connect(master); env(g, t, 0.01, 0.08, i === 3 ? 0.7 : 0.18);
      o.start(t); o.stop(t + 1);
    });
  }

  /* explosion de feu d'artifice */
  function boom() {
    if (!on()) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(1.5);
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 600 + Math.random() * 500;
    const g = ctx.createGain();
    src.connect(lp); lp.connect(g); g.connect(master);
    env(g, t, 0.01, 0.4, 1.1);
    src.start(t); src.stop(t + 1.3);
  }

  /* aboiement de bulldog (« wouf wouf ») */
  function bark() {
    if (!on()) return;
    [0, 0.2].forEach((d, i) => {
      const t = ctx.currentTime + d;
      const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      o.type = "sawtooth"; o.frequency.setValueAtTime(i ? 400 : 470, t); o.frequency.exponentialRampToValueAtTime(170, t + 0.13);
      f.type = "bandpass"; f.frequency.value = 850; f.Q.value = 1.1;
      o.connect(f); f.connect(g); g.connect(master); env(g, t, 0.008, 0.35, 0.13);
      o.start(t); o.stop(t + 0.18);
      const n = ctx.createBufferSource(), ng = ctx.createGain(), nf = ctx.createBiquadFilter();
      n.buffer = noiseBuffer(0.2); nf.type = "bandpass"; nf.frequency.value = 1400;
      n.connect(nf); nf.connect(ng); ng.connect(master); env(ng, t, 0.005, 0.14, 0.08);
      n.start(t); n.stop(t + 0.12);
    });
  }

  /* ambiance de stade en fond (boucle douce) */
  function crowdStart() {
    if (!on() || crowd) return;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(4); src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 650; bp.Q.value = 0.5;
    const g = ctx.createGain(); g.gain.value = 0;
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 0.15; lg.gain.value = 0.012; lfo.connect(lg); lg.connect(g.gain);
    src.connect(bp); bp.connect(g); g.connect(master);
    g.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 2);
    src.start(); lfo.start();
    crowd = { src, lfo, g };
  }
  function crowdStop() {
    if (!crowd) return;
    const c = crowd; crowd = null;
    c.g.gain.cancelScheduledValues(ctx.currentTime);
    c.g.gain.setValueAtTime(c.g.gain.value, ctx.currentTime);
    c.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
    setTimeout(() => { try { c.src.stop(); c.lfo.stop(); } catch (e) {} }, 700);
  }

  /* ---------- sons du jeu de tirs au but ---------- */
  // niveau de l'ambiance de stade (0 = silence tendu, 1 = normal, 2.5 = grondement)
  function crowdLevel(level = 1, secs = 0.8) {
    if (!on() || !crowd) return;
    const g = crowd.g.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0.035 * level, t + secs);
  }
  // souffle du ballon qui fend l'air
  function whoosh(power = 1) {
    if (!on()) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.8);
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 1.8;
    bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(2600, t + 0.35);
    const g = ctx.createGain();
    src.connect(bp); bp.connect(g); g.connect(master);
    env(g, t, 0.06, 0.22 * power, 0.45);
    src.start(t); src.stop(t + 0.6);
  }
  // le ballon fait trembler les mailles
  function net() {
    if (!on()) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.6);
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 2200;
    const g = ctx.createGain();
    src.connect(hp); hp.connect(g); g.connect(master);
    env(g, t, 0.005, 0.28, 0.42);
    src.start(t); src.stop(t + 0.5);
    kick(0.55);
  }
  // claquement sourd du gant
  function glove() {
    if (!on()) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.3);
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900;
    const g = ctx.createGain();
    src.connect(lp); lp.connect(g); g.connect(master);
    env(g, t, 0.003, 0.7, 0.16);
    src.start(t); src.stop(t + 0.25);
    kick(0.8);
  }
  // « tooong » métallique du poteau : partiels inharmoniques
  function clang() {
    if (!on()) return;
    const t = ctx.currentTime;
    [[523, .22, 1.6], [1307, .14, 1.1], [2141, .09, .8], [3177, .06, .55], [4410, .04, .4]].forEach(([f, a, d]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f * (1 + (Math.random() - .5) * .01);
      o.connect(g); g.connect(master); env(g, t, 0.002, a, d);
      o.start(t); o.stop(t + d + 0.05);
    });
  }
  // battement de cœur (tir décisif)
  function heartbeat() {
    if (!on()) return;
    [0, 0.22].forEach((d, i) => {
      const t = ctx.currentTime + d;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(i ? 52 : 60, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.16);
      o.connect(g); g.connect(master); env(g, t, 0.01, i ? 0.4 : 0.55, 0.2);
      o.start(t); o.stop(t + 0.3);
    });
  }
  // corne de stade après un but
  function horn() {
    if (!on()) return;
    const t = ctx.currentTime;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1500; lp.connect(master);
    [233, 277, 349].forEach(f => {
      const o = ctx.createOscillator(), g = ctx.createGain(), v = ctx.createOscillator(), vg = ctx.createGain();
      o.type = "sawtooth"; o.frequency.value = f; v.frequency.value = 5.5; vg.gain.value = 3; v.connect(vg); vg.connect(o.frequency);
      o.connect(g); g.connect(lp);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.08);
      g.gain.setValueAtTime(0.06, t + 0.85); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
      [o, v].forEach(n => { n.start(t); n.stop(t + 1.25); });
    });
  }
  // tambours des supporters : boum · boum · boum-boum-boum
  function drums(vol = 1) {
    if (!on()) return;
    [0, .42, .84, 1.05, 1.26].forEach(d => {
      const t = ctx.currentTime + d;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.18);
      o.connect(g); g.connect(master); env(g, t, 0.004, 0.32 * vol, 0.24);
      o.start(t); o.stop(t + 0.3);
    });
  }
  // grosse clameur de but : plusieurs voix (formants « aaah ») + souffle
  function roar(power = 1) {
    if (!on()) return;
    const t = ctx.currentTime;
    [[700, .9, .34], [1150, 1.1, .26], [2500, 1.3, .14]].forEach(([f, q, a]) => {
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer(4.5);
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f; bp.Q.value = q;
      const g = ctx.createGain();
      src.connect(bp); bp.connect(g); g.connect(master);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a * power, t + 0.18);
      g.gain.setValueAtTime(a * power, t + 1.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.2);
      bp.frequency.linearRampToValueAtTime(f * 1.15, t + 0.6);
      src.start(t); src.stop(t + 4.4);
    });
  }

  function setEnabled(v) {
    enabled = v;
    if (v) { ensure(); crowdStart(); } else crowdStop();
  }

  return { setEnabled, get enabled() { return enabled; }, whistle, cheer, ooh, kick, pop, fanfare, boom, bark,
    crowdLevel, whoosh, net, glove, clang, heartbeat, horn, drums, roar };
})();
