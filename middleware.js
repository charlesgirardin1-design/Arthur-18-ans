/* =====================================================================
   VERROU DU SITE (exécuté par Vercel, côté serveur, avant chaque requête)

   Tant que l'heure d'ouverture n'est pas atteinte (heure du serveur) :
   - l'accueil affiche uniquement la page d'attente (« Le match n'a pas
     encore commencé ») avec un compte à rebours synchronisé sur le serveur ;
   - tout le reste du site (photos, textes, scripts) est inaccessible ;
   - un lien d'aperçu secret (?apercu=CLÉ) permet aux parents de voir le
     site. Seule l'empreinte SHA-256 de la clé figure ici, pas la clé.

   À l'heure d'ouverture, le site s'ouvre tout seul, pour tout le monde.
   ===================================================================== */

// ⬇️ RÉGLAGES
const VERROU_ACTIF = true; // true = verrouiller dès maintenant (sans attendre VERROU_DEBUT)
const VERROU_DEBUT = "2026-12-19T00:00:00+01:00"; // le verrou s'active tout seul à cette date
const OUVERTURE = "2026-12-20T19:34:00+01:00"; // heure de Paris — 19h34, heure de naissance d’Arthur
// ⬆️ RÉGLAGES

const APERCU_SHA256 = "abb2df2d6038f0b0998f17ffd6b480265cb0e78b55819e77a8d4e01d61b8776a";

const T_OUVERTURE = Date.parse(OUVERTURE);
const T_DEBUT = Date.parse(VERROU_DEBUT);
const COOKIE = "apercu";

export const config = { matcher: "/:path*" };

const continuer = (headers = {}) => new Response(null, { headers: { "x-middleware-next": "1", ...headers } });

async function sha256(texte) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texte));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

export default async function middleware(request) {
  const url = new URL(request.url);
  const maintenant = Date.now();
  const verrouille = VERROU_ACTIF || maintenant >= T_DEBUT;
  const ouvert = !verrouille || maintenant >= T_OUVERTURE;

  // horloge du serveur, pour synchroniser le compte à rebours
  if (url.pathname === "/__heure") {
    return new Response(JSON.stringify({ maintenant, ouverture: T_OUVERTURE, ouvert }), {
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  }
  if (ouvert) return continuer();
  // le logo reste visible (page d'attente, aperçu du lien)
  if (url.pathname.startsWith("/images/logo/")) return continuer();
  // les photos de l'écran géant défilent sur la page d'attente
  if (url.pathname.startsWith("/images/galerie/")) return continuer();

  // accès aperçu pour les parents
  const essai = url.searchParams.get("apercu");
  if (essai && (await sha256(essai)) === APERCU_SHA256) {
    url.searchParams.delete("apercu");
    return new Response(null, {
      status: 302,
      headers: {
        location: url.pathname + (url.search || ""),
        "set-cookie": `${COOKIE}=${essai}; Path=/; Max-Age=${60 * 60 * 24 * 120}; HttpOnly; Secure; SameSite=Lax`,
        "cache-control": "no-store",
      },
    });
  }
  const cookie = (request.headers.get("cookie") || "").split(/;\s*/).find(c => c.startsWith(COOKIE + "="));
  if (cookie && (await sha256(cookie.slice(COOKIE.length + 1))) === APERCU_SHA256) return continuer({ "cache-control": "no-store" });

  // tout le monde d'autre : page d'attente uniquement
  if (url.pathname === "/" || url.pathname === "/index.html") {
    return new Response(PAGE_ATTENTE, {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" },
    });
  }
  return new Response("Le match n'a pas encore commencé.", {
    status: 403,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}

const PAGE_ATTENTE = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>Arthur · 18 ans</title>
<meta name="robots" content="noindex" />
<meta name="theme-color" content="#050a22" />
<meta property="og:type" content="website" />
<meta property="og:url" content="https://arthur18ans.vercel.app/" />
<meta property="og:image" content="https://arthur18ans.vercel.app/images/logo/apercu.jpg" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="icon" type="image/png" href="/images/logo/favicon.png" />
<link rel="apple-touch-icon" href="/images/logo/apple-touch-icon.png" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@400;600;800&display=swap" rel="stylesheet" />
<style>
  :root { --red: #e30613; --navy: #0b1640; --muted: #9aa3c7; --gold: #ffdf5a; --display: "Bebas Neue", Impact, sans-serif; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { height: 100%; }
  body { font-family: Inter, system-ui, sans-serif; color: #fff; background: #000; overflow: hidden; -webkit-font-smoothing: antialiased; }
  .scene { position: fixed; inset: 0; display: flex; flex-direction: column; text-align: center; padding: 1.5rem 1rem;
    overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain;
    background: radial-gradient(ellipse at 50% 50%, #1a2a6e 0%, #050a22 45%, #000 100%); }
  .tunnel { position: fixed; inset: 0; overflow: hidden; pointer-events: none; }
  .tunnel::after { content: ""; position: absolute; left: 50%; top: 50%; width: 40vmin; height: 26vmin; translate: -50% -50%;
    background: radial-gradient(ellipse, rgba(255,255,255,.9), rgba(160,200,255,.35) 40%, transparent 70%); filter: blur(10px); animation: glow 3s ease-in-out infinite alternate; }
  .tunnel i { position: absolute; left: 50%; top: 50%; width: 60vmin; height: 40vmin; translate: -50% -50%; opacity: 0;
    border: 2px solid rgba(255,255,255,.14); border-radius: 30% 30% 4px 4px / 40% 40% 4px 4px; animation: tunnel 4.8s linear infinite; }
  .tunnel i:nth-child(2) { animation-delay: -.8s; } .tunnel i:nth-child(3) { animation-delay: -1.6s; } .tunnel i:nth-child(4) { animation-delay: -2.4s; }
  .tunnel i:nth-child(5) { animation-delay: -3.2s; } .tunnel i:nth-child(6) { animation-delay: -4s; }
  @keyframes tunnel { 0% { transform: scale(.15); opacity: 0; } 20% { opacity: 1; } 100% { transform: scale(3.2); opacity: 0; } }
  @keyframes glow { to { opacity: .6; transform: scale(1.15); } }
  .logo { width: min(230px, 48vw, 30svh); height: auto; aspect-ratio: 1; border-radius: 50%; object-fit: cover; margin-bottom: .4rem;
    box-shadow: 0 0 0 4px rgba(255,255,255,.85), 0 0 0 9px rgba(227,6,19,.8), 0 0 60px rgba(120,160,255,.55), 0 20px 50px rgba(0,0,0,.6);
    opacity: 0; transform: scale(.6) rotate(-8deg); animation: logoIn 1s cubic-bezier(.3,1.5,.5,1) .1s forwards; }
  @keyframes logoIn { to { opacity: 1; transform: none; } }
  .content { position: relative; z-index: 2; display: grid; gap: .8rem; justify-items: center; margin: auto; width: 100%; max-width: 760px; }
  .line { font-family: var(--display); letter-spacing: .32em; color: var(--muted); font-size: clamp(1rem, 3vw, 1.3rem); opacity: 0; transform: translateY(16px); animation: up .9s cubic-bezier(.16,1,.3,1) var(--d, 0s) forwards; }
  .big { font-size: clamp(3rem, 12vw, 7.5rem); letter-spacing: .03em; color: #fff; line-height: .95; text-shadow: 0 0 40px rgba(120,160,255,.5); }
  @keyframes up { to { opacity: 1; transform: none; } }
  .btn { margin-top: 1.4rem; display: inline-flex; align-items: center; gap: .5rem; background: var(--red); color: #fff; border: 0; padding: 1.05rem 2rem; border-radius: 999px;
    font: 800 1.15rem Inter, system-ui, sans-serif; cursor: pointer; box-shadow: 0 6px 0 #9c0410, 0 12px 24px rgba(227,6,19,.25); transition: transform .12s, box-shadow .12s; }
  .btn:active { transform: translateY(4px); box-shadow: 0 2px 0 #9c0410; }
  .btn.shake { animation: shake .45s; }
  @keyframes shake { 20% { transform: translateX(-8px); } 40% { transform: translateX(8px); } 60% { transform: translateX(-5px); } 80% { transform: translateX(4px); } }
  .wait { margin-top: 1.2rem; display: grid; gap: .9rem; justify-items: center; max-height: 0; opacity: 0; overflow: hidden; transition: max-height .8s cubic-bezier(.16,1,.3,1), opacity .6s; }
  .wait.show { max-height: 2400px; opacity: 1; }
  .wait h2 { font-family: var(--display); font-weight: 400; font-size: clamp(1.8rem, 6vw, 2.8rem); letter-spacing: .04em; line-height: 1; }
  .wait h2 b { font-weight: 400; color: var(--red); }
  .board { display: flex; gap: .5rem; justify-content: center; }
  .board div { background: #070707; border: 1px solid #2c2c2c; border-radius: 10px; padding: .55rem .3rem .45rem; min-width: 70px; box-shadow: inset 0 0 22px rgba(0,0,0,.9), 0 10px 30px rgba(0,0,0,.4); }
  .board b { display: block; font-family: var(--display); font-weight: 400; font-size: clamp(2rem, 8vw, 2.7rem); line-height: 1; color: var(--gold); text-shadow: 0 0 14px rgba(255,223,90,.55); font-variant-numeric: tabular-nums; }
  .board small { color: var(--muted); font-size: .64rem; text-transform: uppercase; letter-spacing: .14em; }
  .ms { font-family: var(--display); letter-spacing: .2em; color: var(--muted); min-height: 1.3em; }
  .note { color: #c9d0ef; max-width: 34ch; font-size: .95rem; }
  .flash { position: fixed; inset: 0; background: #fff; opacity: 0; pointer-events: none; z-index: 5; }
  .flash.go { animation: flash 1.2s ease-out forwards; }
  @keyframes flash { 15% { opacity: 1; } 100% { opacity: 1; } }

  /* ---------- ÉCRAN GÉANT DU STADE ---------- */
  .jumbo { width: 100%; margin-top: 1.4rem; display: grid; gap: .7rem; justify-items: center; }
  .jumbo__mast { display: flex; align-items: center; gap: .6rem; font-family: var(--display); letter-spacing: .28em; color: var(--muted); font-size: 1rem; }
  .jumbo__live { display: inline-flex; align-items: center; gap: .35rem; background: var(--red); color: #fff; padding: .15rem .55rem .1rem; border-radius: 4px; letter-spacing: .14em; font-size: .85rem; }
  .jumbo__live::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: #fff; animation: blink 1.2s steps(2) infinite; }
  @keyframes blink { 50% { opacity: .15; } }
  .jumbo__frame { position: relative; width: 100%; padding: 12px; border-radius: 14px;
    background: linear-gradient(180deg, #2a2f3d, #0d1018 40%, #1a1e29); box-shadow: 0 0 0 1px #3a4152, 0 30px 70px rgba(0,0,0,.7), 0 0 90px rgba(80,120,255,.25); }
  .jumbo__frame::before, .jumbo__frame::after { content: ""; position: absolute; bottom: -38px; width: 14px; height: 38px; background: linear-gradient(90deg, #11141c, #2b3040, #11141c); }
  .jumbo__frame::before { left: 18%; } .jumbo__frame::after { right: 18%; }
  .jumbo__screen { position: relative; aspect-ratio: 16 / 10; overflow: hidden; border-radius: 6px; background: #000; cursor: zoom-in; touch-action: pan-y;
    box-shadow: inset 0 0 0 2px #000, inset 0 0 40px rgba(0,0,0,.9); }
  .jumbo__slide { position: absolute; inset: 0; opacity: 0; transition: opacity 1s ease; }
  .jumbo__slide.on { opacity: 1; }
  .jumbo__slide .bg { position: absolute; inset: -10%; background-size: cover; background-position: center; filter: blur(22px) brightness(.45) saturate(1.3); }
  .jumbo__slide img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; transform: scale(1); }
  .jumbo__slide.on img { animation: kb 7s ease-out forwards; }
  @keyframes kb { from { transform: scale(1.0); } to { transform: scale(1.08); } }
  .jumbo__pix { position: absolute; inset: 0; pointer-events: none; z-index: 2;
    background: radial-gradient(circle at 50% 50%, transparent 55%, rgba(0,0,0,.35) 100%) 0 0 / 3px 3px,
                linear-gradient(rgba(255,255,255,.04), transparent 30%, transparent 70%, rgba(0,0,0,.25)); mix-blend-mode: multiply; }
  .jumbo__glare { position: absolute; inset: 0; pointer-events: none; z-index: 3; background: linear-gradient(115deg, rgba(255,255,255,.10), transparent 35%); }
  .jumbo__cap { position: absolute; left: 0; right: 0; bottom: 0; z-index: 4; display: flex; align-items: flex-end; gap: .6rem; padding: 2.2rem .9rem .7rem; text-align: left;
    background: linear-gradient(transparent, rgba(5,10,34,.92)); }
  .jumbo__age { flex: none; font-family: var(--display); background: var(--red); color: #fff; padding: .2rem .5rem .1rem; border-radius: 4px; font-size: 1.05rem; letter-spacing: .06em; }
  .jumbo__txt { font-weight: 600; font-size: .95rem; line-height: 1.25; text-shadow: 0 1px 4px #000; }
  .jumbo__zoom { position: absolute; top: .6rem; right: .6rem; z-index: 4; width: 36px; height: 36px; display: grid; place-items: center; border-radius: 50%;
    background: rgba(0,0,0,.5); border: 1px solid rgba(255,255,255,.3); color: #fff; font-size: 1.05rem; pointer-events: none; }
  .jumbo__bar { position: absolute; left: 0; top: 0; z-index: 4; height: 3px; width: 0; background: var(--gold); box-shadow: 0 0 10px var(--gold); }
  .jumbo__bar.run { animation: bar var(--t, 4.5s) linear forwards; }
  @keyframes bar { to { width: 100%; } }
  .jumbo__ctrl { display: flex; align-items: center; gap: .8rem; margin-top: 2.6rem; }
  .jbtn { width: 44px; height: 44px; border-radius: 50%; border: 1px solid rgba(255,255,255,.25); background: rgba(255,255,255,.08); color: #fff; font-size: 1.1rem; cursor: pointer; display: grid; place-items: center; }
  .jbtn:active { transform: scale(.92); }
  .jumbo__count { font-family: var(--display); letter-spacing: .14em; color: var(--gold); min-width: 6.5ch; font-size: 1.2rem; }
  /* plein écran */
  .lb { position: fixed; inset: 0; z-index: 10; display: none; background: rgba(0,0,0,.94); touch-action: none; }
  .lb.open { display: block; animation: lbIn .25s ease; }
  @keyframes lbIn { from { opacity: 0; } }
  .lb img { position: absolute; inset: 0; margin: auto; max-width: 100%; max-height: 100%; object-fit: contain; transform-origin: center; transition: transform .2s; user-select: none; -webkit-user-drag: none; }
  .lb__cap { position: absolute; left: 0; right: 0; bottom: 0; padding: 1rem 1rem calc(1rem + env(safe-area-inset-bottom)); background: linear-gradient(transparent, rgba(0,0,0,.85)); font-weight: 600; }
  .lb__cap b { font-family: var(--display); font-weight: 400; color: var(--gold); letter-spacing: .1em; margin-right: .5rem; }
  .lb .jbtn { position: absolute; z-index: 2; background: rgba(0,0,0,.5); }
  .lb__x { top: calc(.8rem + env(safe-area-inset-top)); right: .8rem; }
  .lb__p { left: .6rem; top: 50%; translate: 0 -50%; } .lb__n { right: .6rem; top: 50%; translate: 0 -50%; }
  @media (max-width: 420px) { .board div { min-width: 62px; } .jumbo__frame { padding: 7px; } .jumbo__txt { font-size: .85rem; } }
  @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; } }
</style>
</head>
<body>
  <main class="scene">
    <div class="tunnel" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <div class="content">
      <img class="logo" src="/images/logo/logo.jpg" alt="Logo des 18 ans d'Arthur" width="900" height="900" />
      <p class="line" style="--d:.3s">20 décembre 2026</p>
      <h1 class="line big" style="--d:1.1s">Le match de ta vie</h1>
      <p class="line" style="--d:1.9s">Les joueurs entrent sur le terrain…</p>
      <div class="line" style="--d:2.6s; letter-spacing: normal">
        <button class="btn" id="enter" type="button">Entrer sur le terrain</button>
      </div>
      <section class="wait" id="wait" aria-live="polite">
        <h2>Le match n'a <b>pas encore commencé</b></h2>
        <div class="board">
          <div><b id="d">--</b><small>jours</small></div>
          <div><b id="h">--</b><small>heures</small></div>
          <div><b id="m">--</b><small>min</small></div>
          <div><b id="s">--</b><small>sec</small></div>
        </div>
        <p class="ms" id="ms"></p>
        <p class="note">Patience, champion. Le terrain s'ouvrira tout seul à la seconde près : laisse cette page ouverte.</p>
        <div class="jumbo" id="jumbo" hidden>
          <div class="jumbo__mast"><span class="jumbo__live">LIVE</span> Écran géant · 18 saisons</div>
          <div class="jumbo__frame">
            <div class="jumbo__screen" id="jScreen" role="button" tabindex="0" aria-label="Agrandir la photo">
              <div class="jumbo__bar" id="jBar"></div>
              <div class="jumbo__pix"></div><div class="jumbo__glare"></div>
              <span class="jumbo__zoom" aria-hidden="true">⤢</span>
              <div class="jumbo__cap"><span class="jumbo__age" id="jAge"></span><span class="jumbo__txt" id="jTxt"></span></div>
            </div>
          </div>
          <div class="jumbo__ctrl">
            <button class="jbtn" id="jPrev" type="button" aria-label="Photo précédente">◀</button>
            <button class="jbtn" id="jPlay" type="button" aria-label="Pause">❚❚</button>
            <span class="jumbo__count" id="jCount"></span>
            <button class="jbtn" id="jNext" type="button" aria-label="Photo suivante">▶</button>
          </div>
        </div>
      </section>
    </div>
  </main>
  <div class="lb" id="lb" role="dialog" aria-modal="true" aria-label="Photo en grand">
    <img id="lbImg" alt="" />
    <button class="jbtn lb__x" id="lbX" type="button" aria-label="Fermer">✕</button>
    <button class="jbtn lb__p" id="lbP" type="button" aria-label="Photo précédente">◀</button>
    <button class="jbtn lb__n" id="lbN" type="button" aria-label="Photo suivante">▶</button>
    <p class="lb__cap" id="lbCap"></p>
  </div>
  <div class="flash" id="flash"></div>
<script>
(function () {
  "use strict";
  var ouverture = ${T_OUVERTURE};
  var decalage = 0;            // heure serveur - heure de l'appareil (ms)
  var ouvertureLancee = false;
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function maintenant() { return Date.now() + decalage; }

  // synchronisation sur l'horloge du serveur (meilleur de 4 mesures)
  function mesurer() {
    var t0 = performance.now(), d0 = Date.now();
    return fetch("/__heure", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
      var rtt = performance.now() - t0;
      return { rtt: rtt, decalage: j.maintenant + rtt / 2 - (d0 + rtt), ouverture: j.ouverture, ouvert: j.ouvert };
    });
  }
  function synchroniser() {
    var mesures = [];
    var chaine = Promise.resolve();
    for (var i = 0; i < 4; i++) chaine = chaine.then(function () { return mesurer().then(function (m) { mesures.push(m); }); });
    return chaine.then(function () {
      mesures.sort(function (a, b) { return a.rtt - b.rtt; });
      decalage = mesures[0].decalage; ouverture = mesures[0].ouverture;
      if (mesures[0].ouvert) ouvrir();
    }).catch(function () {});
  }

  function ouvrir() {
    if (ouvertureLancee) return; ouvertureLancee = true;
    document.getElementById("flash").classList.add("go");
    // le serveur confirme l'ouverture, puis on entre sur le terrain
    (function essai(n) {
      fetch("/__heure", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
        if (j.ouvert) location.replace("/?coup-d-envoi=" + j.maintenant);
        else setTimeout(function () { essai(n + 1); }, 40);
      }).catch(function () { setTimeout(function () { essai(n + 1); }, 200); });
    })(0);
  }

  function tic() {
    var reste = ouverture - maintenant();
    if (reste <= 0) { ouvrir(); return; }
    var s = Math.floor(reste / 1000);
    document.getElementById("d").textContent = pad(Math.floor(s / 86400));
    document.getElementById("h").textContent = pad(Math.floor(s / 3600) % 24);
    document.getElementById("m").textContent = pad(Math.floor(s / 60) % 60);
    document.getElementById("s").textContent = pad(s % 60);
    document.getElementById("ms").textContent = reste < 60000 ? (reste / 1000).toFixed(3).replace(".", ",") + " s" : "";
    if (reste < 1500) setTimeout(tic, Math.max(0, Math.min(16, reste)));
    else requestAnimationFrame(tic);
  }


  // ---------- ÉCRAN GÉANT : les photos défilent en attendant le coup d'envoi ----------
  var photos = [], idx = 0, slides = [], timer = 0, lecture = true, DUREE = 4500, lbOuvert = false;
  var $ = function (id) { return document.getElementById(id); };
  var ecran = $("jScreen");
  function ageTxt(p) { return p.age == null ? "" : p.age + " an" + (p.age > 1 ? "s" : ""); }
  function slide(p) {
    var d = document.createElement("div"); d.className = "jumbo__slide";
    d.innerHTML = '<div class="bg"></div><img alt="" decoding="async" />';
    d.firstChild.style.backgroundImage = "url('" + p.mini + "')";
    d.lastChild.src = p.mini; d.lastChild.alt = p.legende || "Photo d'Arthur";
    return d;
  }
  function montrer(i, sens) {
    if (!photos.length) return;
    idx = (i + photos.length) % photos.length;
    var p = photos[idx], s = slide(p);
    ecran.insertBefore(s, $("jBar"));
    requestAnimationFrame(function () { requestAnimationFrame(function () { s.classList.add("on"); }); });
    slides.push(s);
    while (slides.length > 2) { var vieux = slides.shift(); (function (v) { setTimeout(function () { v.remove(); }, 1100); })(vieux); vieux.classList.remove("on"); }
    if (slides.length === 2) slides[0].classList.remove("on");
    $("jAge").textContent = ageTxt(p) || "18";
    $("jAge").style.display = p.age == null ? "none" : "";
    $("jTxt").textContent = p.legende || "";
    $("jCount").textContent = (idx + 1) + " / " + photos.length;
    // précharge la suivante
    var n = photos[(idx + 1) % photos.length]; (new Image()).src = n.mini;
    if (lbOuvert) lbMaj();
    relancer();
  }
  function relancer() {
    clearTimeout(timer);
    var bar = $("jBar"); bar.classList.remove("run"); void bar.offsetWidth;
    if (!lecture || lbOuvert) return;
    bar.style.setProperty("--t", DUREE + "ms"); bar.classList.add("run");
    timer = setTimeout(function () { montrer(idx + 1); }, DUREE);
  }
  function basculer() { lecture = !lecture; $("jPlay").textContent = lecture ? "❚❚" : "▶"; $("jPlay").setAttribute("aria-label", lecture ? "Pause" : "Lecture"); relancer(); }
  $("jPrev").addEventListener("click", function () { montrer(idx - 1); });
  $("jNext").addEventListener("click", function () { montrer(idx + 1); });
  $("jPlay").addEventListener("click", basculer);

  // glisser sur l'écran = photo suivante / précédente ; toucher = agrandir
  function glisse(el, gauche, droite, tap) {
    var x0 = null, y0 = 0, t0 = 0;
    el.addEventListener("pointerdown", function (e) { x0 = e.clientX; y0 = e.clientY; t0 = Date.now(); });
    el.addEventListener("pointerup", function (e) {
      if (x0 == null) return; var dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { (dx < 0 ? gauche : droite)(); }
      else if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && Date.now() - t0 < 500 && tap) tap(e);
    });
    el.addEventListener("pointercancel", function () { x0 = null; });
  }
  glisse(ecran, function () { montrer(idx + 1); }, function () { montrer(idx - 1); }, function () { lbOuvrir(); });
  ecran.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); lbOuvrir(); } });

  // plein écran (photo originale)
  var lb = $("lb"), lbImg = $("lbImg");
  function lbMaj() {
    var p = photos[idx];
    lbImg.src = p.mini; // affichage immédiat, puis l'original net
    var hd = new Image(); hd.onload = function () { if (photos[idx] === p) lbImg.src = p.src; }; hd.src = p.src;
    lbImg.alt = p.legende || "Photo d'Arthur"; lbImg.style.transform = "";
    $("lbCap").innerHTML = ""; if (p.age != null) { var b = document.createElement("b"); b.textContent = ageTxt(p); $("lbCap").appendChild(b); }
    $("lbCap").appendChild(document.createTextNode(p.legende || ""));
  }
  function lbOuvrir() { lbOuvert = true; lb.classList.add("open"); lbMaj(); relancer(); $("lbX").focus(); }
  function lbFermer() { lbOuvert = false; lb.classList.remove("open"); relancer(); ecran.focus({ preventScroll: true }); }
  $("lbX").addEventListener("click", lbFermer);
  $("lbP").addEventListener("click", function () { montrer(idx - 1); });
  $("lbN").addEventListener("click", function () { montrer(idx + 1); });
  glisse(lbImg, function () { montrer(idx + 1); }, function () { montrer(idx - 1); }, function () {
    lbImg.style.transform = lbImg.style.transform ? "" : "scale(2)"; // toucher = zoom ×2
  });
  lb.addEventListener("click", function (e) { if (e.target === lb) lbFermer(); });
  document.addEventListener("keydown", function (e) {
    if (!lbOuvert) return;
    if (e.key === "Escape") lbFermer(); else if (e.key === "ArrowLeft") montrer(idx - 1); else if (e.key === "ArrowRight") montrer(idx + 1);
  });
  document.addEventListener("visibilitychange", function () { if (document.hidden) clearTimeout(timer); else relancer(); });

  function chargerEcran() {
    if (photos.length) return;
    fetch("/images/galerie/ecran.json").then(function (r) { return r.json(); }).then(function (l) {
      photos = l; if (!photos.length) return;
      $("jumbo").hidden = false;
      montrer(0);
    }).catch(function () {});
  }

  document.getElementById("enter").addEventListener("click", function () {
    var b = this;
    b.classList.remove("shake"); void b.offsetWidth; b.classList.add("shake");
    document.getElementById("wait").classList.add("show");
    chargerEcran();
  });

  synchroniser().then(tic);
  setInterval(synchroniser, 5 * 60 * 1000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) synchroniser(); });
})();
</script>
</body>
</html>`;
