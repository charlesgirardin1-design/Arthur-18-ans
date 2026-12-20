/* La blague : au premier clic sur « Entrer », fausse erreur 404 ; après « Rafraîchir », le site marche. */
(function () {
  "use strict";
  var K = "blague404";
  function fait() { try { return sessionStorage.getItem(K) === "1"; } catch (e) { return true; } }
  window.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("#enterSound, #enterMute");
    if (!b || fait()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    try { sessionStorage.setItem(K, "1"); } catch (_) {}
    var d = document.createElement("div");
    d.setAttribute("role", "alert");
    d.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#fff;color:#202124;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;font-family:Arial,Helvetica,sans-serif";
    d.innerHTML = '<div style="font-size:clamp(72px,22vw,140px);font-weight:700;color:#5f6368;line-height:1">404</div>' +
      '<div style="font-size:22px;margin:18px 0 8px;font-weight:700">Page introuvable</div>' +
      '<div style="font-size:15px;color:#5f6368;max-width:420px;line-height:1.5">La page demandée n’existe pas ou a été supprimée.<br>Erreur 404 – NOT_FOUND</div>' +
      '<button type="button" style="margin-top:28px;font-size:16px;padding:12px 28px;border:0;border-radius:6px;background:#1a73e8;color:#fff;cursor:pointer">Rafraîchir</button>';
    d.querySelector("button").addEventListener("click", function () { location.reload(); });
    document.body.appendChild(d);
  }, true);
})();
