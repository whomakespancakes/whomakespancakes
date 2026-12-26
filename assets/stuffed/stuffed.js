// OVERSTUFFED, one round: opens the full-screen game. The 3D parts load only when someone wants to play.
(function () {
  var dialog = document.getElementById("stuffed");
  if (!dialog) return;
  var base = new URL(".", document.currentScript.src).href, game = null;
  var say = dialog.querySelector(".stuffed-say");
  document.querySelectorAll("[data-stuffed]").forEach(function (b) {
    b.addEventListener("click", function () {
      dialog.showModal(); say.textContent = "Setting the table…"; say.hidden = false;
      (game || (game = import(base + "round.js").then(function (m) { return m.setUp(dialog, base); })))
        .then(function (g) { if (dialog.open) g.start(); })
        .catch(function (e) { console.error(e); game = null; say.textContent = "The game couldn’t open in this browser."; });
    });
  });
  dialog.querySelector(".stuffed-close").addEventListener("click", function () { dialog.close(); });
})();
