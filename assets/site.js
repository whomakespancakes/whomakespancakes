// Halftone backdrop on the about page + click-to-zoom images.
(function () {
  // ── Halftone ──
  var canvas = document.querySelector("canvas.halftone");
  if (canvas) {
    var src = new Image();
    src.src = canvas.getAttribute("data-src");
    var cell = parseFloat(canvas.getAttribute("data-cell")) || 7;
    var ink = canvas.getAttribute("data-ink") || "rgba(0,0,0,0.72)";

    var draw = function () {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h || !src.naturalWidth) return;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      var ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // sample the photo at one pixel per cell, "cover" fit
      var cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
      var s = document.createElement("canvas");
      s.width = cols; s.height = rows;
      var sc = s.getContext("2d");
      var r = Math.max(cols / src.naturalWidth, rows / src.naturalHeight);
      var dw = src.naturalWidth * r, dh = src.naturalHeight * r;
      sc.drawImage(src, (cols - dw) / 2, (rows - dh) / 2, dw, dh);
      var px = sc.getImageData(0, 0, cols, rows).data;

      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = ink;
      var maxR = cell * 0.6;
      for (var y = 0; y < rows; y++) {
        for (var x = 0; x < cols; x++) {
          var i = (y * cols + x) * 4;
          var lum = (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / 255;
          var dark = Math.max(0, (0.82 - lum) / 0.82);
          dark = Math.pow(dark, 0.9);
          var rad = maxR * Math.sqrt(dark);
          if (rad < 0.35) continue;
          ctx.beginPath();
          ctx.arc(x * cell + cell / 2, y * cell + cell / 2, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    src.onload = draw;
    var t;
    window.addEventListener("resize", function () {
      clearTimeout(t);
      t = setTimeout(draw, 120);
    });
  }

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
