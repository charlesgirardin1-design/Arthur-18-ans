/* =====================================================================
   LIVRE D'OR EN DIRECT
   On écrit, on valide : le mot s'enregistre (api/livre.js) et apparaît
   aussitôt dans le livre. La liste se rafraîchit toute seule (toutes les
   12 s quand la section est visible) pour suivre les nouveaux mots en direct.
   ===================================================================== */
(function () {
  "use strict";
  var form = document.getElementById("bookForm");
  if (!form) return;
  var $ = function (id) { return document.getElementById(id); };
  var liste = $("bookList"), vide = $("bookEmpty"), statut = $("bookStatus"), btn = $("bookSend"), msg = $("bookMsg"), nom = $("bookNom");
  var connus = {}, premierChargement = true, parent = false, visible = false, timer = 0;

  try { nom.value = localStorage.getItem("livreNom") || ""; } catch (e) {}
  function compter() { $("bookCount").textContent = msg.value.length + " / 500"; }
  msg.addEventListener("input", compter); compter();

  function dire(t, cls) { statut.textContent = t || ""; statut.className = "book__status" + (cls ? " " + cls : ""); }
  function quand(iso) {
    var d = new Date(iso);
    try { return d.toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; }
  }
  function element(m, neuf) {
    var li = document.createElement("li"); li.className = "book__mot" + (neuf ? " new" : ""); li.dataset.id = m.id;
    var p = document.createElement("p"); p.textContent = m.message;
    var f = document.createElement("footer");
    var b = document.createElement("b"); b.textContent = "— " + m.nom;
    var t = document.createElement("time"); t.dateTime = m.date; t.textContent = quand(m.date);
    f.appendChild(b); f.appendChild(t);
    if (parent) {
      var x = document.createElement("button"); x.type = "button"; x.className = "book__del"; x.textContent = "Supprimer";
      x.addEventListener("click", function () { supprimer(m.id, li); }); f.appendChild(x);
    }
    li.appendChild(p); li.appendChild(f);
    return li;
  }
  function afficher(mots) {
    var ids = {};
    // ajoute les nouveaux mots en haut (du plus ancien au plus récent pour garder l'ordre)
    for (var i = mots.length - 1; i >= 0; i--) {
      var m = mots[i]; ids[m.id] = 1;
      if (!connus[m.id]) { connus[m.id] = 1; liste.insertBefore(element(m, !premierChargement), liste.firstChild); }
    }
    // retire ceux qui ont été supprimés
    Array.prototype.slice.call(liste.children).forEach(function (li) { if (!ids[li.dataset.id]) { delete connus[li.dataset.id]; li.remove(); } });
    var n = mots.length;
    $("bookTotal").textContent = n; $("bookPlural").textContent = n > 1 ? "s" : "";
    vide.hidden = n > 0;
    premierChargement = false;
  }
  function charger() {
    return fetch("/api/livre", { cache: "no-store", credentials: "same-origin" }).then(function (r) { return r.json(); }).then(function (j) {
      if (j.pret === false) { vide.textContent = "Le livre d'or ouvre très bientôt…"; return; }
      if (j.parent && !parent) { parent = true; liste.innerHTML = ""; connus = {}; premierChargement = true; }
      afficher(j.mots || []);
    }).catch(function () {});
  }
  function boucle() {
    clearTimeout(timer);
    if (visible && !document.hidden) timer = setTimeout(function () { charger().then(boucle); }, 12000);
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) charger().then(boucle); }, { rootMargin: "200px" }).observe($("livre"));
  } else { visible = true; charger().then(boucle); }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && visible) charger().then(boucle); });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var donnees = { nom: nom.value.trim(), message: msg.value.trim(), site: form.elements.site.value };
    if (!donnees.nom) { dire("Écris ton prénom 😉", "err"); nom.focus(); return; }
    if (donnees.message.length < 2) { dire("Écris ton message 😉", "err"); msg.focus(); return; }
    btn.disabled = true; dire("Envoi en cours…");
    fetch("/api/livre", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(donnees) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok) { dire(res.j.erreur || "Oups, réessaie dans un instant.", "err"); return; }
        try { localStorage.setItem("livreNom", donnees.nom); } catch (e2) {}
        msg.value = ""; compter();
        dire("Merci ! Ton mot est dans le livre d'or ✨", "ok");
        if (res.j.mot && !connus[res.j.mot.id]) {
          connus[res.j.mot.id] = 1;
          liste.insertBefore(element(res.j.mot, true), liste.firstChild);
          var n = liste.children.length; $("bookTotal").textContent = n; $("bookPlural").textContent = n > 1 ? "s" : ""; vide.hidden = true;
        }
        if (window.CONFETTI && window.CONFETTI.burst) window.CONFETTI.burst();
      })
      .catch(function () { dire("Pas de connexion, réessaie.", "err"); })
      .then(function () { btn.disabled = false; });
  });

  function supprimer(id, li) {
    if (!confirm("Supprimer ce mot du livre d'or ?")) return;
    fetch("/api/livre?id=" + encodeURIComponent(id), { method: "DELETE", credentials: "same-origin" }).then(function (r) {
      if (r.ok) { delete connus[id]; li.remove(); var n = liste.children.length; $("bookTotal").textContent = n; vide.hidden = n > 0; }
    });
  }
})();
