// Click-to-zoom images.
(function () {
  // ── Silent loops: hold still for people who prefer reduced motion ──
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.querySelectorAll("video.loop").forEach(function (v) { v.autoplay = false; v.pause(); v.controls = !v.closest("a"); });
  }

  // ── Lightbox ──
  var zoomables = document.querySelectorAll("img.zoomable");
  if (zoomables.length) {
    var box = document.createElement("div");
    box.className = "lightbox";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Image");
    var big = document.createElement("img");
    box.appendChild(big);
    document.body.appendChild(box);
    var close = function () { box.classList.remove("open"); big.removeAttribute("src"); };
    box.addEventListener("click", close);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    zoomables.forEach(function (img) {
      img.tabIndex = 0;
      var open = function () {
        big.src = img.currentSrc || img.src;
        big.alt = img.alt;
        box.classList.add("open");
      };
      img.addEventListener("click", open);
      img.addEventListener("keydown", function (e) { if (e.key === "Enter") open(); });
    });
  }
})();
