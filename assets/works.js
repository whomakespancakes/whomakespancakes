// Works: the row you point at shows its work on the table. On a phone the row follows the scroll.
(function () {
  var rows = [].slice.call(document.querySelectorAll(".menu-row")), views = document.querySelectorAll(".menu-view");
  var table = document.querySelector(".menu-table"), narrow = matchMedia("(max-width: 900px)"), noHover = matchMedia("(hover: none)");
  var dark = /w-(brickzone|paradox-of-change|urban-reflections|be-the-creator)\b/;
  function show(at) {
    rows.forEach(function (r, i) { r.classList.toggle("on", i === at); views[i].classList.toggle("on", i === at); });
    document.body.classList.toggle("on-dark", dark.test(rows[at].className));
  }
  rows.forEach(function (r, i) {
    r.addEventListener("mouseenter", function () { if (!narrow.matches && !noHover.matches) show(i); });
    r.addEventListener("focus", function () { if (r.matches(":focus-visible")) show(i); });
    // a wide touch screen has no hover: the first tap shows the work, the second opens it
    r.addEventListener("click", function (e) {
      if (narrow.matches || !noHover.matches || r.classList.contains("on")) return;
      e.preventDefault(); e.stopImmediatePropagation(); show(i);
    }, true);
  });
  // the reading line starts under the picture and reaches the bottom of the screen with the end of the page
  function follow() {
    if (!narrow.matches) return;
    var top = table.getBoundingClientRect().bottom, end = document.documentElement.scrollHeight - innerHeight;
    var line = top + 40 + (end > 0 ? Math.min(1, scrollY / end) : 0) * (innerHeight - top - 40), at = 0;
    rows.forEach(function (r, i) { if (r.getBoundingClientRect().top < line) at = i; });
    show(at);
  }
  addEventListener("scroll", follow, { passive: true });
  addEventListener("resize", follow);
  follow();
})();
