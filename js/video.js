/* Message vidéo : gros bouton lecture, et l'ambiance sonore du site se coupe pendant la vidéo */
(function () {
  "use strict";
  var v = document.getElementById("vmsgVideo"), b = document.getElementById("vmsgPlay");
  if (!v || !b) return;
  var fig = v.closest(".vmsg");
  b.addEventListener("click", function () { v.play().catch(function () {}); });
  v.addEventListener("play", function () { fig.classList.add("playing"); });
  v.addEventListener("pause", function () { fig.classList.remove("playing"); });
  v.addEventListener("ended", function () { fig.classList.remove("playing"); });
  // met la vidéo en pause si on quitte la section
  if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { if (!es[0].isIntersecting && !v.paused) v.pause(); }).observe(v);
})();
