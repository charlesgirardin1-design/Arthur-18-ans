/* =====================================================================
   « BALLE DE MATCH » — mini-jeu de tennis de la page d'attente
   Arthur contre le Bulldog, sur un central en terre battue (décor généré via Figma).
   Physique en mètres (court réel 23,77 × 8,23 m), projection perspective
   calée sur la photo du court.
   ===================================================================== */
(function () {
  "use strict";
  var cv = document.getElementById("tn");
  if (!cv) return;
  var ctx = cv.getContext("2d");
  var stage = cv.parentNode;
  var $ = function (id) { return document.getElementById(id); };

  // ---------- géométrie (coordonnées de l'image 1024 × 1416) ----------
  var W = 1024, H = 1416;
  var CX = 511, YF = 508, YN = 1070, HN = 414.5;   // centre, ligne de fond loin / près, demi-largeur près
  var R = HN / 164.5;                               // rapport de profondeur loin / près
  var L = 23.77, NET = 11.885, HW = 4.115, PPM = HN / HW;
  var G = 9.8;
  function Z(d) { return 1 + d / L * (R - 1); }
  function P(x, d, h) {
    var z = Z(d), t = (1 / z - 1 / R) / (1 - 1 / R);
    return { x: CX + x * PPM / z, y: YF + t * (YN - YF) - (h || 0) * PPM / z, s: PPM / z };
  }
  var PD = -1.3, DD = L + 1.1;                      // profondeur du joueur et du bulldog

  // ---------- décor ----------
  var bg = new Image(), bgOk = false;
  bg.onload = function () { bgOk = true; dessiner(); };
  bg.src = "/attente/court.webp";

  // ---------- personnages : rendus 3D générés via Figma (4 poses chacun) ----------
  // w,h = taille du sprite, ax = position des pieds (0..1), m = hauteur réelle en mètres
  var META = {"pl-pret":{"ax":0.498,"m":1.72},"pl-coup-droit":{"ax":0.234,"m":1.914},"pl-revers":{"ax":0.605,"m":1.832},"pl-service":{"ax":0.52,"m":2.618},
    "dg-pret":{"ax":0.499,"m":2.5},"dg-coup-droit":{"ax":0.418,"m":2.58},"dg-revers":{"ax":0.467,"m":2.54},"dg-joie":{"ax":0.509,"m":2.784}};
  var SPR = {};
  Object.keys(META).forEach(function (n) {
    var im = new Image(); im.onload = function () { im.ok = true; }; im.src = "/attente/" + n + ".webp"; SPR[n] = im;
  });
  function sprite(n, x, y, s, flip, rot, sq) {
    var im = SPR[n]; if (!im || !im.ok) return false;
    var m = META[n], h = m.m * s, w = h * im.naturalWidth / im.naturalHeight;
    ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
    ctx.scale(flip ? -1 : 1, sq || 1);
    ctx.drawImage(im, -m.ax * w, -h, w, h);
    ctx.restore();
    return true;
  }
  var joie = { qui: "", t: 0 };

  // ---------- état ----------
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var etat = "menu", tps = 0, pause = 0, slow = 1, shake = 0;
  var balle = { x: 0, d: 0, h: 0, vx: 0, vd: 0, vh: 0, rebonds: 0, frappe: "", vivante: false, bonne: true, trail: [] };
  var joueur = { x: 0, cx: 0, vx: 0, swing: 0, cote: 1, pas: 0 };
  var dog = { x: 0, cx: 0, swing: 0, cote: 1, pas: 0, err: 0, vit: 4.6 };
  var sc = { a: 0, b: 0, ja: 0, jb: 0, sa: 0, sb: 0 };
  var serveur = "A", echange = 0, record = 0, service = null;
  var effets = [], textes = [], flashs = [];
  try { record = +localStorage.getItem("tennisRecord") || 0; } catch (e) {}

  // ---------- son (synthétisé, aucun fichier) ----------
  var ac = null, muet = false;
  function audio() {
    if (ac) return;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; }
  }
  function bip(f0, f1, dur, vol, type) {
    if (!ac || muet) return;
    var t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type || "triangle"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function bruit(dur, vol, freq, q) {
    if (!ac || muet) return;
    var t = ac.currentTime, n = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), c = buf.getChannelData(0);
    for (var i = 0; i < n; i++) c[i] = Math.random() * 2 - 1;
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = buf; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q || 0.8;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.25, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(ac.destination); s.start(t);
  }
  var sons = {
    frappe: function (fort) { bip(fort ? 1300 : 1000, 260, 0.09, fort ? 0.5 : 0.35); bruit(0.05, 0.25, 2500, 1.5); },
    rebond: function () { bip(420, 140, 0.07, 0.18, "sine"); },
    foule: function (fort) { bruit(fort ? 2.4 : 1.4, fort ? 0.28 : 0.16, 1100, 0.6); },
    ooh: function () { bip(240, 170, 0.6, 0.08, "sawtooth"); },
    filet: function () { bruit(0.15, 0.2, 600, 1); }
  };

  // ---------- coups ----------
  function frapper(tx, td, T, qui) {
    var b = balle;
    for (var k = 0; k < 40; k++) {
      b.vx = (tx - b.x) / T; b.vd = (td - b.d) / T; b.vh = (0 - b.h + 0.5 * G * T * T) / T;
      var tn = (NET - b.d) / b.vd, hn = b.h + b.vh * tn - 0.5 * G * tn * tn;
      if (tn < 0 || hn > 1.2) break;
      T += 0.05;
    }
    b.rebonds = 0; b.frappe = qui; b.vivante = true; b.bonne = true;
    b.dest = { x: tx, d: td };
  }
  function popup(txt, coul, gros) { textes.push({ t: 0, txt: txt, c: coul || "#fff", gros: !!gros }); }
  function anneau(x, d, coul) { effets.push({ x: x, d: d, t: 0, c: coul || "rgba(255,255,255,.8)" }); }
  var traces = [], poussiere = [];
  function impact(x, d) {
    traces.push({ x: x, d: d, t: 0 }); if (traces.length > 14) traces.shift();
    for (var i = 0; i < 10; i++) poussiere.push({ x: x, d: d, h: 0, vx: rnd(-0.9, 0.9), vd: rnd(-0.9, 0.9), vh: rnd(0.4, 1.4), t: 0, r: rnd(0.05, 0.12) });
  }

  function nouveauPoint() {
    var b = balle;
    b.vivante = false; b.trail = []; echange = 0; slow = 1;
    joueur.cx = 0; dog.cx = 0;
    service = { qui: serveur, t: 0 };
    if (serveur === "A") { b.x = joueur.x + 0.35; b.d = PD + 0.2; b.h = 1.0; }
    else { b.x = dog.x - 0.3; b.d = DD - 0.2; b.h = 1.0; }
    b.vx = b.vd = 0; b.vh = 0;
    majHud();
  }
  function servir() {
    var b = balle;
    if (service.qui === "A") {
      joueur.swing = 1; joueur.cote = 1;
      frapper(rnd(-3.2, 3.2), rnd(14.5, 17.8), 1.05, "A");
      sons.frappe(true);
    } else {
      dog.swing = 1; dog.cote = -1;
      frapper(clamp(joueur.x + rnd(-2.6, 2.6), -3.6, 3.6), rnd(5.5, 9.5), 1.15, "B");
      sons.frappe(true);
    }
    service = null;
  }

  function point(gagnant, raison) {
    if (etat !== "jeu" || pause > 0) return;
    balle.vivante = false;
    var A = gagnant === "A";
    if (A) sc.a++; else sc.b++;
    if (raison) popup(raison, A ? "#d7ff3a" : "#ff5a5a", true);
    if (A) { sons.foule(echange > 6); for (var i = 0; i < 14; i++) flashs.push({ x: rnd(0, W), y: rnd(40, 440), t: rnd(-0.6, 0) }); }
    else sons.ooh();
    if (echange > record) { record = echange; try { localStorage.setItem("tennisRecord", record); } catch (e) {} if (record >= 5) popup("Record : " + record + " échanges !", "#ffdf5a"); }
    // jeu ?
    var jeu = null;
    if (sc.a >= 4 && sc.a - sc.b >= 2) jeu = "A";
    if (sc.b >= 4 && sc.b - sc.a >= 2) jeu = "B";
    if (jeu) {
      if (jeu === "A") sc.ja++; else sc.jb++;
      sc.a = sc.b = 0;
      serveur = serveur === "A" ? "B" : "A";
      var set = (sc.ja >= 6 && sc.ja - sc.jb >= 2) ? "A" : (sc.jb >= 6 && sc.jb - sc.ja >= 2) ? "B" : null;
      if (set) {
        popup(set === "A" ? "SET ARTHUR ! 🏆" : "SET BULLDOG…", set === "A" ? "#ffdf5a" : "#ff5a5a", true);
        if (set === "A") { sc.sa++; sons.foule(true); } else sc.sb++;
        sc.ja = sc.jb = 0;
      } else setTimeout(function () { popup(jeu === "A" ? "JEU ARTHUR !" : "JEU BULLDOG", jeu === "A" ? "#ffdf5a" : "#9fb4ff", true); }, 700);
    }
    pause = 1.9; joie = { qui: gagnant, t: 0 };
    majHud();
  }
  var LBL = ["0", "15", "30", "40"];
  function libelle(a, b) {
    if (a >= 3 && b >= 3) return a === b ? "40" : a > b ? "AV" : "–";
    return LBL[Math.min(a, 3)];
  }
  function majHud() {
    var pa = libelle(sc.a, sc.b), pb = libelle(sc.b, sc.a);
    if (sc.a >= 3 && sc.b >= 3 && sc.a === sc.b) { pa = pb = "ÉG"; }
    $("tnPA").textContent = pa; $("tnPB").textContent = pb;
    $("tnGA").textContent = sc.ja + (sc.sa ? " · " + sc.sa + "S" : ""); $("tnGB").textContent = sc.jb + (sc.sb ? " · " + sc.sb + "S" : "");
    $("tnRA").classList.toggle("srv", serveur === "A"); $("tnRB").classList.toggle("srv", serveur === "B");
    $("tnEch").textContent = "Échange " + echange; $("tnRec").textContent = "Record " + record;
  }

  // ---------- boucle ----------
  function maj(dt) {
    tps += dt;
    var b = balle;
    // joueur : suit le doigt
    var vmax = 8.5, ox = joueur.x;
    joueur.x += clamp(joueur.cx - joueur.x, -vmax * dt, vmax * dt);
    joueur.vx = (joueur.x - ox) / Math.max(dt, 1e-4);
    joueur.pas += Math.abs(joueur.vx) * dt * 2.2;
    if (Math.abs(joueur.vx) > 6 && Math.random() < 0.35) poussiere.push({ x: joueur.x, d: PD, h: 0, vx: -joueur.vx * 0.08, vd: rnd(-0.3, 0.3), vh: rnd(0.2, 0.8), t: 0, r: rnd(0.08, 0.16) });
    joueur.swing = Math.max(0, joueur.swing - dt * 3.2);
    dog.swing = Math.max(0, dog.swing - dt * 3);

    if (etat !== "jeu") { dog.cx = Math.sin(tps * 0.9) * 1.2; }
    // bulldog : anticipe la balle
    if (etat === "jeu" && b.vivante && b.frappe === "A" && b.vd > 0) {
      var t = (DD - 0.4 - b.d) / b.vd;
      dog.cx = clamp(b.x + b.vx * t + dog.err, -6, 6);
    } else if (etat === "jeu" && b.vivante) dog.cx = clamp(-joueur.x * 0.15, -1.5, 1.5);
    var dv = dog.vit * dt, dox = dog.x;
    dog.x += clamp(dog.cx - dog.x, -dv, dv);
    dog.pas += Math.abs(dog.x - dox) * 2.4;

    if (etat !== "jeu") return;
    if (pause > 0) { pause -= dt; if (pause <= 0) nouveauPoint(); return; }
    if (service) {
      service.t += dt;
      var srvX = service.qui === "A" ? joueur.x + 0.35 : dog.x - 0.3;
      b.x = srvX; b.h = 1.0 + Math.max(0, Math.sin(Math.min(service.t / 0.9, 1) * Math.PI)) * 1.6;
      if (service.t > 0.9) { b.h = 2.4; servir(); }
      return;
    }
    if (!b.vivante) return;

    // physique de la balle
    var st = dt * slow;
    b.x += b.vx * st; b.d += b.vd * st;
    b.vh -= G * st; b.h += b.vh * st;
    b.trail.push({ x: b.x, d: b.d, h: b.h }); if (b.trail.length > 8) b.trail.shift();
    // filet
    var prevD = b.d - b.vd * st;
    if ((prevD - NET) * (b.d - NET) <= 0 && b.h < 0.95 && Math.abs(b.x) < HW + 0.9) {
      sons.filet(); b.vd *= -0.15; b.vx *= 0.3; b.d = NET + (b.frappe === "A" ? -0.05 : 0.05);
      anneau(b.x, NET, "rgba(255,90,90,.9)");
      point(b.frappe === "A" ? "B" : "A", "FILET !");
      return;
    }
    // rebond
    if (b.h <= 0 && b.vh < 0) {
      b.h = 0; b.vh = -b.vh * 0.66; b.vx *= 0.88; b.vd *= 0.88; b.rebonds++;
      sons.rebond(); impact(b.x, b.d); anneau(b.x, b.d, "rgba(255,226,190,.6)");
      if (b.rebonds === 1) {
        var dedans = Math.abs(b.x) <= HW + 0.06 && (b.frappe === "A" ? (b.d > NET && b.d <= L + 0.06) : (b.d >= -0.06 && b.d < NET));
        if (!dedans) { anneau(b.x, b.d, "rgba(255,80,80,.95)"); point(b.frappe === "A" ? "B" : "A", "OUT !"); return; }
      } else if (b.rebonds >= 2) {
        point(b.frappe, b.frappe === "A" ? (echange <= 1 ? "ACE !" : "GAGNANT !") : "POINT BULLDOG");
        return;
      }
    }
    // sortie du terrain sans retour
    if (b.d < -6 || b.d > L + 6 || Math.abs(b.x) > 9) { point(b.frappe, b.frappe === "A" ? "GAGNANT !" : "POINT BULLDOG"); return; }

    // retour d'Arthur (automatique quand la balle est à portée)
    var REACH = 1.45;
    if (b.frappe === "B" && b.vd < 0 && b.d < 1.4 && b.d > -3.2 && b.h < 2.7 && b.rebonds <= 1) {
      var dx = b.x - joueur.x;
      if (Math.abs(dx) < REACH) {
        var off = dx / REACH;
        echange++;
        var smash = b.h > 1.7;
        var T = Math.max(0.68, 1.22 - echange * 0.03) * (smash ? 0.72 : 1);
        var tx = off * 4.9 + clamp(joueur.vx * 0.12, -0.8, 0.8);
        frapper(tx, rnd(17, 22.6), T, "A");
        joueur.swing = 1; joueur.cote = dx >= 0 ? 1 : -1;
        sons.frappe(smash);
        slow = 0.35; setTimeout(function () { slow = 1; }, 70);
        if (smash) { popup("SMASH !", "#d7ff3a"); shake = 0.35; }
        else if (Math.abs(off) > 0.72) popup(Math.abs(tx) > HW ? "Trop croisé…" : "Croisé !", "#fff");
        if (echange === 10 || echange === 20 || echange === 30) popup(echange + " échanges !", "#ffdf5a");
        dog.err = Math.random() < Math.min(0.5, 0.12 + echange * 0.012) ? rnd(1.3, 2.4) * (Math.random() < 0.5 ? -1 : 1) : rnd(-0.45, 0.45);
        dog.vit = 4.4 + Math.min(echange * 0.07, 1.6);
        majHud();
      }
    }
    // retour du bulldog
    if (b.frappe === "A" && b.vd > 0 && b.d > L - 1.6 && b.d < L + 3 && b.h < 2.8 && b.rebonds <= 1 && Math.abs(b.x - dog.x) < 1.3) {
      var faute = Math.random() < 0.05;
      var vise = joueur.x > 0 ? -rnd(1.4, 3.7) : rnd(1.4, 3.7);
      if (Math.random() < 0.3) vise = rnd(-2.5, 2.5);
      if (faute) vise = (Math.random() < 0.5 ? -1 : 1) * rnd(4.5, 5.5);
      frapper(vise, rnd(2.2, 7.5), Math.max(0.74, 1.3 - echange * 0.025), "B");
      dog.swing = 1; dog.cote = b.x >= dog.x ? 1 : -1;
      sons.frappe(false);
      majHud();
    }
  }

  // ---------- dessin ----------
  function ombre(x, d, rx, a) {
    var p = P(x, d, 0);
    ctx.fillStyle = "rgba(0,0,0," + a + ")";
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx * p.s, rx * p.s * 0.32, 0, 0, Math.PI * 2); ctx.fill();
  }
  function raquette(x, y, ang, len, k) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.strokeStyle = "#1a1a1a"; ctx.lineWidth = 0.05 * k; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -len * 0.42); ctx.stroke();
    ctx.translate(0, -len * 0.7);
    ctx.fillStyle = "rgba(240,240,240,.22)"; ctx.strokeStyle = "#e30613"; ctx.lineWidth = 0.045 * k;
    ctx.beginPath(); ctx.ellipse(0, 0, len * 0.21, len * 0.3, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 0.008 * k;
    for (var i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(i * len * 0.07, -len * 0.27); ctx.lineTo(i * len * 0.07, len * 0.27); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-len * 0.19, i * len * 0.1); ctx.lineTo(len * 0.19, i * len * 0.1); ctx.stroke();
    }
    ctx.restore();
  }
  function dessinerJoueur() {
    var j = joueur, p = P(j.x, PD, 0), k = p.s;
    ombre(j.x, PD, 0.62, 0.45);
    var poseJ = "pl-pret";
    if (service && service.qui === "A") poseJ = "pl-service";
    else if (joie.qui === "A" && joie.t < 1.4) poseJ = "pl-service";
    else if (j.swing > 0.12) poseJ = j.cote > 0 ? "pl-coup-droit" : "pl-revers";
    var bougeJ = clamp(j.vx / 9, -1, 1);
    var hop = Math.abs(Math.sin(j.pas * 3)) * 0.04 * Math.min(1, Math.abs(j.vx) / 3) + (poseJ === "pl-pret" ? Math.sin(tps * 4.2) * 0.008 : 0);
    if (sprite(poseJ, p.x, p.y - hop * k, k * 1.08, false, bougeJ * 0.09, 1 - hop * 0.6)) return;
    var bouge = Math.min(1, Math.abs(j.vx) / 4), ph = j.pas * 3;
    var x = p.x, y = p.y, M = function (m) { return m * k; };
    ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
    // jambes
    var j1 = Math.sin(ph) * 0.12 * bouge, j2 = -j1;
    ctx.strokeStyle = "#e8b48f"; ctx.lineWidth = M(0.13);
    ctx.beginPath(); ctx.moveTo(x - M(0.12), y - M(0.82)); ctx.lineTo(x - M(0.16) + M(j1), y - M(0.08)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + M(0.12), y - M(0.82)); ctx.lineTo(x + M(0.16) + M(j2), y - M(0.08)); ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.ellipse(x - M(0.16) + M(j1), y - M(0.04), M(0.1), M(0.06), 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + M(0.16) + M(j2), y - M(0.04), M(0.1), M(0.06), 0, 0, 7); ctx.fill();
    // short
    ctx.fillStyle = "#0b1640";
    ctx.beginPath(); ctx.roundRect(x - M(0.27), y - M(1.02), M(0.54), M(0.34), M(0.05)); ctx.fill();
    // maillot (de dos)
    var tg = ctx.createLinearGradient(x - M(0.3), 0, x + M(0.3), 0);
    tg.addColorStop(0, "#14245e"); tg.addColorStop(0.5, "#1d3584"); tg.addColorStop(1, "#101c4a");
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.roundRect(x - M(0.3), y - M(1.55), M(0.6), M(0.6), M(0.1)); ctx.fill();
    ctx.fillStyle = "#e30613"; ctx.fillRect(x - M(0.07), y - M(1.55), M(0.14), M(0.6));
    ctx.fillStyle = "#fff"; ctx.textAlign = "center";
    ctx.font = "800 " + M(0.07).toFixed(1) + "px Inter, sans-serif"; ctx.fillText("ARTHUR", x, y - M(1.38));
    ctx.font = M(0.3).toFixed(1) + "px 'Bebas Neue', Impact, sans-serif"; ctx.fillText("18", x, y - M(1.08));
    // bras + raquette
    var sw = j.swing, cote = j.cote;
    var ang = cote * (0.5 + (1 - Math.pow(1 - sw, 2)) * -2.6 * (sw > 0 ? 1 : 0)) + (sw > 0 ? 0 : Math.sin(tps * 2) * 0.05);
    var epx = x + cote * M(0.3), epy = y - M(1.45);
    var mx = epx + Math.sin(ang) * M(0.42), my = epy + Math.cos(ang) * -M(0.1) + M(0.18);
    ctx.strokeStyle = "#e8b48f"; ctx.lineWidth = M(0.1);
    ctx.beginPath(); ctx.moveTo(epx, epy); ctx.lineTo(mx, my); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - cote * M(0.3), epy); ctx.lineTo(x - cote * M(0.4), y - M(1.05)); ctx.stroke();
    raquette(mx, my, ang + cote * 0.6, M(0.72), k);
    // tête : cheveux + bonnet du PSG
    ctx.fillStyle = "#e8b48f"; ctx.beginPath(); ctx.arc(x, y - M(1.62), M(0.07), 0, 7); ctx.fill();
    ctx.fillStyle = "#3b2618"; ctx.beginPath(); ctx.arc(x, y - M(1.74), M(0.15), 0, 7); ctx.fill();
    ctx.fillStyle = "#0b1640"; ctx.beginPath(); ctx.arc(x, y - M(1.8), M(0.155), Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#e30613"; ctx.fillRect(x - M(0.155), y - M(1.82), M(0.31), M(0.05));
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y - M(1.97), M(0.05), 0, 7); ctx.fill();
    ctx.restore();
  }
  function dessinerDog() {
    var g0 = dog, p0 = P(g0.x, DD, 0);
    var poseD = "dg-pret", flipD = false;
    if (joie.qui === "B" && joie.t < 1.6) poseD = "dg-joie";
    else if (g0.swing > 0.12) { poseD = "dg-coup-droit"; flipD = g0.cote < 0; }
    var hopD = Math.abs(Math.sin(g0.pas * 2.2)) * 0.06 + (poseD === "dg-pret" ? Math.abs(Math.sin(tps * 3.2)) * 0.03 : 0) + (poseD === "dg-joie" ? Math.abs(Math.sin(joie.t * 9)) * 0.25 : 0);
    if (SPR[poseD] && SPR[poseD].ok) {
      ombre(g0.x, DD, 0.85, 0.4);
      sprite(poseD, p0.x, p0.y - hopD * p0.s, p0.s * 1.35, flipD, clamp((g0.cx - g0.x) * 0.04, -0.12, 0.12));
      var lyS = p0.y - (META[poseD].m * 1.35 + 0.25) * p0.s - hopD * p0.s;
      ctx.fillStyle = "rgba(5,10,34,.72)"; ctx.font = "800 15px Inter, sans-serif"; ctx.textAlign = "center";
      ctx.beginPath(); ctx.roundRect(p0.x - 42, lyS - 16, 84, 22, 11); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.fillText("BULLDOG", p0.x, lyS);
      return;
    }
    var g = dog, p = P(g.x, DD, 0), K = p.s * 2.7, x = p.x;
    var bob = Math.abs(Math.sin(g.pas * 2.2)) * 0.05 + Math.sin(tps * 3) * 0.01;
    var y = p.y - bob * K, M = function (m) { return m * K; };
    ombre(g.x, DD, 0.55 * 2.7, 0.4);
    ctx.save(); ctx.lineCap = "round";
    // pattes
    ctx.fillStyle = "#c99a62";
    ctx.fillRect(x - M(0.2), y - M(0.22), M(0.11), M(0.22)); ctx.fillRect(x + M(0.09), y - M(0.22), M(0.11), M(0.22));
    // corps
    var bg2 = ctx.createRadialGradient(x - M(0.08), y - M(0.5), M(0.05), x, y - M(0.42), M(0.4));
    bg2.addColorStop(0, "#e8c08a"); bg2.addColorStop(1, "#b9874f");
    ctx.fillStyle = bg2; ctx.beginPath(); ctx.ellipse(x, y - M(0.42), M(0.3), M(0.3), 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#f4e6d0"; ctx.beginPath(); ctx.ellipse(x, y - M(0.38), M(0.15), M(0.2), 0, 0, 7); ctx.fill();
    // maillot bleu
    ctx.fillStyle = "#1d3584"; ctx.beginPath(); ctx.ellipse(x, y - M(0.5), M(0.3), M(0.17), 0, Math.PI, 0); ctx.fill();
    // tête
    var hy = y - M(0.86);
    ctx.fillStyle = "#c18c52";
    ctx.beginPath(); ctx.ellipse(x - M(0.2), hy - M(0.15), M(0.09), M(0.11), -0.5, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + M(0.2), hy - M(0.15), M(0.09), M(0.11), 0.5, 0, 7); ctx.fill();
    var hg = ctx.createRadialGradient(x - M(0.06), hy - M(0.06), M(0.04), x, hy, M(0.3));
    hg.addColorStop(0, "#efc993"); hg.addColorStop(1, "#bf8a52");
    ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(x, hy, M(0.26), M(0.23), 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#f6ead7"; ctx.beginPath(); ctx.ellipse(x, hy + M(0.08), M(0.15), M(0.11), 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#222"; ctx.beginPath(); ctx.ellipse(x, hy + M(0.02), M(0.06), M(0.04), 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x - M(0.1), hy - M(0.05), M(0.035), 0, 7); ctx.arc(x + M(0.1), hy - M(0.05), M(0.035), 0, 7); ctx.fill();
    ctx.fillStyle = "#e30613"; ctx.fillRect(x - M(0.25), hy - M(0.17), M(0.5), M(0.06)); // bandeau
    // raquette
    var sw = g.swing, cote = g.cote;
    var ang = cote * (-0.4 + (sw > 0 ? (1 - Math.pow(1 - sw, 2)) * 2.4 : 0));
    raquette(x + cote * M(0.3), y - M(0.5), ang, M(0.55), K);
    ctx.restore();
    // étiquette
    ctx.fillStyle = "rgba(5,10,34,.7)"; ctx.font = "800 14px Inter, sans-serif"; ctx.textAlign = "center";
    var ly = hy - M(0.36);
    ctx.beginPath(); ctx.roundRect(x - 40, ly - 15, 80, 20, 10); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillText("BULLDOG", x, ly);
  }
  function dessinerBalle() {
    var b = balle;
    if (!b.vivante && !service && !(etat === "jeu" && pause > 0)) return;
    // ombre
    var ps = P(b.x, b.d, 0);
    ctx.fillStyle = "rgba(0,0,0," + Math.max(0.12, 0.45 - b.h * 0.08) + ")";
    var rs = Math.max(5, 0.12 * ps.s);
    ctx.beginPath(); ctx.ellipse(ps.x, ps.y, rs, rs * 0.4, 0, 0, 7); ctx.fill();
    // traînée
    for (var i = 0; i < b.trail.length; i++) {
      var t = b.trail[i], q = P(t.x, t.d, t.h), a = (i + 1) / b.trail.length;
      ctx.fillStyle = "rgba(215,255,58," + (a * 0.28).toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(4, 0.11 * q.s) * a, 0, 7); ctx.fill();
    }
    var p = P(b.x, b.d, b.h), r = Math.max(6.5, 0.13 * p.s);
    var gl = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3);
    gl.addColorStop(0, "rgba(215,255,58,.45)"); gl.addColorStop(1, "rgba(215,255,58,0)");
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3, 0, 7); ctx.fill();
    var bgr = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
    bgr.addColorStop(0, "#f7ffb8"); bgr.addColorStop(1, "#b9e021");
    ctx.fillStyle = bgr; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
  }
  function dessiner() {
    ctx.save();
    var sx = cv.width / W, sy = cv.height / H;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    if (shake > 0) ctx.translate(rnd(-1, 1) * shake * 14, rnd(-1, 1) * shake * 14);
    if (bgOk) ctx.drawImage(bg, 0, 0, W, H); else { ctx.fillStyle = "#0b1a4a"; ctx.fillRect(0, 0, W, H); }
    // flashs dans les tribunes
    if (Math.random() < 0.08) flashs.push({ x: rnd(0, W), y: rnd(40, 440), t: 0 });
    for (var i = flashs.length - 1; i >= 0; i--) {
      var f = flashs[i];
      if (f.t >= 0) {
        var a = 1 - f.t / 0.25;
        var fg = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 12);
        fg.addColorStop(0, "rgba(255,255,255," + a + ")"); fg.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(f.x, f.y, 12, 0, 7); ctx.fill();
      }
      if (f.t > 0.25) flashs.splice(i, 1);
    }
    // traces de balle dans la terre battue
    for (i = 0; i < traces.length; i++) {
      var tr = traces[i], tp = P(tr.x, tr.d, 0), al = Math.max(0, 0.5 - tr.t / 40);
      ctx.fillStyle = "rgba(120,40,10," + al.toFixed(3) + ")";
      ctx.beginPath(); ctx.ellipse(tp.x, tp.y, 0.16 * tp.s, 0.05 * tp.s, 0, 0, 7); ctx.fill();
    }
    var b = balle, loin = b.d > NET;
    dessinerDog();
    if (loin) dessinerBalle();
    // filet redessiné par-dessus ce qui est derrière lui
    if (bgOk) { ctx.globalAlpha = loin ? 0.7 : 0; if (loin) ctx.drawImage(bg, 138, 606, 750, 76, 138, 606, 750, 76); ctx.globalAlpha = 1; }
    // anneaux de rebond
    for (i = effets.length - 1; i >= 0; i--) {
      var e = effets[i], p = P(e.x, e.d, 0), rr = (0.2 + e.t * 1.6) * p.s;
      ctx.strokeStyle = e.c.replace(/[\d.]+\)$/, (Math.max(0, 1 - e.t / 0.45)).toFixed(2) + ")");
      ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(p.x, p.y, rr, rr * 0.34, 0, 0, 7); ctx.stroke();
      if (e.t > 0.45) effets.splice(i, 1);
    }
    // poussière de terre battue
    for (i = poussiere.length - 1; i >= 0; i--) {
      var q = poussiere[i], qp = P(q.x, q.d, q.h), qa = Math.max(0, 0.55 * (1 - q.t / 0.7));
      ctx.fillStyle = "rgba(214,110,55," + qa.toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(qp.x, qp.y, (q.r + q.t * 0.25) * qp.s, 0, 7); ctx.fill();
      if (q.t > 0.7) poussiere.splice(i, 1);
    }
    if (!loin) dessinerBalle();
    dessinerJoueur();
    // textes
    for (i = textes.length - 1; i >= 0; i--) {
      var tx = textes[i], k = Math.min(1, tx.t / 0.18), out = Math.max(0, (tx.t - 1.1) / 0.35);
      ctx.save();
      ctx.globalAlpha = 1 - out;
      ctx.translate(W / 2, H * 0.43 - out * 30 - i * 4);
      ctx.scale(0.6 + 0.4 * (1 - Math.pow(1 - k, 3)) + (1 - k) * 0.5, 0.6 + 0.4 * (1 - Math.pow(1 - k, 3)) + (1 - k) * 0.5);
      ctx.font = (tx.gros ? 118 : 72) + "px 'Bebas Neue', Impact, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = 10; ctx.strokeStyle = "rgba(5,10,34,.85)"; ctx.strokeText(tx.txt, 0, 0);
      ctx.shadowColor = tx.c; ctx.shadowBlur = 30; ctx.fillStyle = tx.c; ctx.fillText(tx.txt, 0, 0);
      ctx.restore();
      if (tx.t > 1.45) textes.splice(i, 1);
    }
    ctx.restore();
  }

  // ---------- pilotage ----------
  var visible = true, enCours = false, last = 0;
  function frame(now) {
    if (!visible || document.hidden) { enCours = false; return; }
    var dt = Math.min(0.033, (now - last) / 1000 || 0.016); last = now;
    maj(dt);
    for (var i = 0; i < effets.length; i++) effets[i].t += dt;
    for (i = 0; i < textes.length; i++) textes[i].t += dt;
    for (i = 0; i < flashs.length; i++) flashs[i].t += dt;
    for (i = 0; i < traces.length; i++) traces[i].t += dt;
    for (i = 0; i < poussiere.length; i++) { var q = poussiere[i]; q.t += dt; q.x += q.vx * dt; q.d += q.vd * dt; q.vh -= 3 * dt; q.h = Math.max(0, q.h + q.vh * dt); }
    shake = Math.max(0, shake - dt); joie.t += dt;
    dessiner();
    requestAnimationFrame(frame);
  }
  function lancer() { if (enCours) return; enCours = true; last = performance.now(); requestAnimationFrame(frame); }
  if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) lancer(); }).observe(cv);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) lancer(); });

  function taille() {
    var r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!r.width) return;
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    dessiner();
  }
  window.addEventListener("resize", taille);
  if ("ResizeObserver" in window) new ResizeObserver(taille).observe(stage);

  // commandes : glisser le doigt / la souris, ou flèches du clavier
  function viser(e) {
    var r = cv.getBoundingClientRect();
    var ix = (e.clientX - r.left) / r.width * W;
    joueur.cx = clamp((ix - CX) * Z(PD) / PPM, -6, 6);
  }
  cv.addEventListener("pointerdown", function (e) { if (etat === "jeu") { viser(e); try { cv.setPointerCapture(e.pointerId); } catch (x) {} } });
  cv.addEventListener("pointermove", function (e) { if (etat === "jeu" && (e.pointerType === "mouse" || e.buttons)) viser(e); });
  var touches = {};
  document.addEventListener("keydown", function (e) {
    if (etat !== "jeu") return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { touches[e.key] = 1; e.preventDefault(); }
  });
  document.addEventListener("keyup", function (e) { delete touches[e.key]; });
  setInterval(function () {
    if (touches.ArrowLeft) joueur.cx = clamp(joueur.x - 1.2, -6, 6);
    if (touches.ArrowRight) joueur.cx = clamp(joueur.x + 1.2, -6, 6);
  }, 50);

  $("tnPlay").addEventListener("click", function () {
    audio(); if (ac && ac.state === "suspended") ac.resume();
    $("tnMenu").classList.add("hide"); stage.classList.add("playing");
    if (etat !== "jeu") {
      etat = "jeu"; sc = { a: 0, b: 0, ja: 0, jb: 0, sa: 0, sb: 0 }; serveur = "A";
      popup("JEU, SET… ET MATCH ?", "#fff", false);
      pause = 0; nouveauPoint();
    }
    lancer();
  });
  $("tnMute").addEventListener("click", function () { muet = !muet; this.textContent = muet ? "🔇" : "🔊"; this.setAttribute("aria-label", muet ? "Activer le son" : "Couper le son"); });

  window.TENNIS = { demarrer: function () { taille(); lancer(); }, etat: function () { return { balle: balle, joueur: joueur, sc: sc, echange: echange }; } };
  majHud();
  taille();
})();
