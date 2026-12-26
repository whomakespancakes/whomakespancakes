// Brickzone, played two ways: run from the zombies, or move the figure with your own body.
// Everything opens full screen; the 3D parts load only when someone wants to play, and the camera only for the second one.
(function () {
  var base = new URL(".", document.currentScript.src).href, games = {};
  ["run", "body"].forEach(function (kind) {
    var dialog = document.getElementById("brick-" + kind);
    if (!dialog) return;
    var say = dialog.querySelector(".into-say");
    document.querySelectorAll('[data-brick="' + kind + '"]').forEach(function (b) {
      b.addEventListener("click", function () {
        dialog.showModal(); say.textContent = "Building the set…"; say.hidden = false;
        (games[kind] || (games[kind] = import(base + kind + ".js").then(function (m) { return m.setUp(dialog); })))
          .then(function (g) { if (dialog.open) { g.start(); dialog.classList.add("in"); } })
          .catch(function (e) { console.error(e); games[kind] = null; say.textContent = "The set couldn’t open in this browser."; });
      });
    });
    dialog.addEventListener("close", function () { dialog.classList.remove("in"); if (games[kind]) games[kind].then(function (g) { if (!dialog.open) g.stop(); }); });
    dialog.querySelector(".into-close").addEventListener("click", function () { dialog.close(); });
  });
})();
