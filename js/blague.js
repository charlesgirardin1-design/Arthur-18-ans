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
    var st = document.createElement("style");
    st.textContent = "@keyframes b4g{0%,86%,100%{transform:none;text-shadow:none}88%{transform:translate(-4px,2px) skewX(-8deg);text-shadow:4px 0 #e30613,-4px 0 #1a73e8}91%{transform:translate(5px,-2px) skewX(6deg);text-shadow:-5px 0 #e30613,5px 0 #1a73e8}94%{transform:translate(-2px,0);text-shadow:2px 0 #e30613}}" +
      "@keyframes b4r{0%{left:-80px;transform:rotate(0)}100%{left:calc(100% + 80px);transform:rotate(1080deg)}}" +
      "@keyframes b4b{0%,100%{bottom:12%}50%{bottom:34%}}" +
      "@keyframes b4f{0%{opacity:0;transform:translateY(14px)}100%{opacity:1;transform:none}}" +
      ".b4n{animation:b4g 2.6s infinite}.b4w{position:absolute;bottom:12%;font-size:46px;animation:b4r 4.5s linear infinite,b4b .75s ease-in-out infinite}.b4i>*{animation:b4f .6s both}.b4i>*:nth-child(3){animation-delay:.15s}.b4i>*:nth-child(4){animation-delay:.3s}.b4i>*:nth-child(5){animation-delay:.45s}";
    document.head.appendChild(st);
    d.className = "b4i";
    d.style.overflow = "hidden";
    d.innerHTML = '<div class="b4n" style="font-size:clamp(72px,22vw,140px);font-weight:700;color:#5f6368;line-height:1">404</div>' +
      '<div style="font-size:22px;margin:18px 0 8px;font-weight:700">Page introuvable</div>' +
      '<div style="font-size:15px;color:#5f6368;max-width:420px;line-height:1.5">La page demandée n’existe pas ou a été supprimée.<br>Erreur 404 – NOT_FOUND</div>' +
      '<button type="button" style="margin-top:28px;font-size:16px;padding:12px 28px;border:0;border-radius:6px;background:#1a73e8;color:#fff;cursor:pointer">Rafraîchir</button>';
    var bal = document.createElement("span"); bal.className = "b4w"; bal.textContent = "⚽"; bal.setAttribute("aria-hidden", "true"); d.appendChild(bal);
    d.querySelector("button").addEventListener("click", function () { location.reload(); });
    document.body.appendChild(d);
  }, true);
})();
