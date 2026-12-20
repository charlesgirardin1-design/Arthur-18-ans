/* Messages vidéo : gros bouton lecture ; une seule vidéo joue à la fois ; pause si on quitte la section */
(function () {
  "use strict";
  var figs = Array.prototype.slice.call(document.querySelectorAll(".vmsg"));
  var videos = [];
  figs.forEach(function (fig) {
    var v = fig.querySelector("video"), b = fig.querySelector(".vmsg__play");
    if (!v) return;
    videos.push(v);
    if (b) b.addEventListener("click", function () { v.play().catch(function () {}); });
    v.addEventListener("play", function () {
      fig.classList.add("playing");
      videos.forEach(function (o) { if (o !== v && !o.paused) o.pause(); });
    });
    v.addEventListener("pause", function () { fig.classList.remove("playing"); });
    v.addEventListener("ended", function () { fig.classList.remove("playing"); });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { if (!es[0].isIntersecting && !v.paused) v.pause(); }).observe(v);
  });
})();
