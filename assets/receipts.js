// Follow Receipt: the kiosk prints the visitor's name and the date, and the receipt can be pinned to the wall.
// Names stay in this browser (localStorage); nothing is sent.
(function () {
  "use strict";
  var k = document.querySelector("[data-kiosk=wall]"), wall = document.querySelector("[data-wall]"); if (!k || !wall) return;
  var out = k.querySelector(".kiosk-out"), pin = k.querySelector(".kiosk-pin"), clear = document.querySelector("[data-unpin]"), KEY = "wmp-receipts", MOST = 12, list = [], shown = null;
  try { list = JSON.parse(localStorage.getItem(KEY)) || []; if (!Array.isArray(list)) list = []; } catch (e) { list = []; }
  list = list.filter(function (r) { return r && blank(r.kind) && isFinite(r.x) && isFinite(r.y); }).slice(-MOST);
  function save() { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* kept for this visit only */ } clear.hidden = !list.length; }
  function blank(kind) { return kind === "follow" || kind === "refund" ? k.querySelector('[data-print="' + kind + '"]') : null; }
  var plain = {}; ["follow", "refund"].forEach(function (n) { plain[n] = blank(n).src; });
  var font = document.fonts ? document.fonts.load("700 22px Montserrat") .catch(function () {}) : Promise.resolve();

  // The original receipt with its date and follower lines written anew
  function write(r) {
    return Promise.all([font, new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = plain[r.kind]; })]).then(function (a) {
      var c = document.createElement("canvas"), g = c.getContext("2d"), y = r.kind === "follow" ? 0 : -2; c.width = a[1].naturalWidth; c.height = a[1].naturalHeight;
      g.drawImage(a[1], 0, 0); g.fillStyle = "#fff"; g.fillRect(30, 138 + y, 540, 136); g.fillStyle = "#000"; g.font = "700 21.5px Montserrat, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";
      ["DATE: " + r.date, "FOLLOWER: " + (r.name || "YOU").toUpperCase(), "ORDER #0123"].forEach(function (t, i) { g.fillText(t, 41, 172 + y + i * 42, 510); });
      return c.toDataURL("image/png");
    });
  }
  function today() { var d = new Date(); function two(n) { return String(n).padStart(2, "0"); } return two(d.getMonth() + 1) + "/" + two(d.getDate()) + "/" + d.getFullYear(); }

  // ── On the wall ──
  function hang(r, src, fresh) {
    var b = document.createElement("button"), i = document.createElement("img"); b.type = "button"; b.className = "pinned" + (fresh ? " fresh" : ""); i.alt = (r.kind === "follow" ? "Follow" : "Refund") + " receipt, " + (r.name || "you") + ", " + r.date; i.src = src; i.draggable = false; b.appendChild(i);
    function place() { b.style.left = r.x * 100 + "%"; b.style.top = r.y * 100 + "%"; b.style.setProperty("--turn", r.turn + "deg"); }
    place(); wall.appendChild(b);
    drag(b, function (e, from) {
      var w = wall.getBoundingClientRect(); r.x = Math.max(.02, Math.min(.98, from.x + (e.clientX - from.cx) / w.width)); r.y = Math.max(0, Math.min(.9, from.y + (e.clientY - from.cy) / w.height)); place();
    }, function () { return { x: r.x, y: r.y }; }, function () { wall.appendChild(b); save(); }, function () {           // a tap brings it closer
      var on = !b.classList.contains("near-by"); wall.querySelectorAll(".near-by").forEach(function (x) { x.classList.remove("near-by"); }); b.classList.toggle("near-by", on); if (on) wall.appendChild(b);
      b.focus({ preventScroll: true });
    });
  }
  function drag(el, move, start, end, tap) {
    var from = null, far = false;
    el.addEventListener("pointerdown", function (e) { if (e.button) return; from = start(e) || {}; from.cx = e.clientX; from.cy = e.clientY; far = false; el.setPointerCapture(e.pointerId); });
    el.addEventListener("pointermove", function (e) { if (!from) return; if (!far && Math.hypot(e.clientX - from.cx, e.clientY - from.cy) < 6) return; if (!far) { far = true; el.classList.remove("near-by"); el.classList.add("held"); } move(e, from); });
    function stop(e) { if (!from) return; var was = far; from = null; el.classList.remove("held"); if (was) end(e); }
    el.addEventListener("pointerup", stop); el.addEventListener("pointercancel", stop);
    el.addEventListener("click", function (e) { if (far && e.detail) { far = false; return; } tap(e); });
  }

  // ── Out of the slot ──
  k.addEventListener("kiosk-screen", function (e) {
    shown = e.detail ? { kind: e.detail, name: (k.dataset.name || "").slice(0, 18), date: today() } : null; pin.hidden = !shown; if (!shown) return;
    var now = shown, i = blank(shown.kind); write(now).then(function (src) { now.src = src; if (shown === now) i.src = src; }).catch(function (x) { console.error(x); });
  });
  function put(x, y) {
    if (!shown) return; var r = { kind: shown.kind, name: shown.name, date: shown.date, x: x, y: y, turn: Math.round((Math.random() * 14 - 7) * 10) / 10 }, src = shown.src || plain[r.kind];
    list.push(r); while (list.length > MOST) { list.shift(); var o = wall.querySelector(".pinned"); if (o) o.remove(); }
    hang(r, src, true); save(); blank(r.kind).hidden = true; shown = null; pin.hidden = true;
  }
  pin.addEventListener("click", function () { put(.3 + Math.random() * .4, .12 + Math.random() * .4); var w = wall.getBoundingClientRect(); if (w.top < 0 || w.top + w.height * .6 > innerHeight) wall.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }); });
  var ghost = null;
  out.querySelectorAll("img").forEach(function (i) {
    i.draggable = false;
    drag(i, function (e) {
      if (!shown) return;
      if (!ghost) { ghost = document.createElement("img"); ghost.src = i.src; ghost.alt = ""; ghost.className = "receipt-held"; ghost.style.width = wall.clientWidth * .3 + "px"; document.body.appendChild(ghost); i.style.opacity = 0; }
      ghost.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px) translate(-50%,-12%) rotate(-3deg)"; wall.classList.toggle("ready", over(e));
    }, function () { return {}; }, function (e) {
      if (ghost) ghost.remove(); ghost = null; i.style.opacity = ""; wall.classList.remove("ready"); if (e.type === "pointerup" && over(e)) { var w = wall.getBoundingClientRect(); put((e.clientX - w.left) / w.width, Math.max(0, (e.clientY - w.top) / w.height - .05)); }
    }, function () {});
  });
  function over(e) { var w = wall.getBoundingClientRect(); return e.clientX > w.left && e.clientX < w.right && e.clientY > w.top && e.clientY < w.bottom; }
  clear.addEventListener("click", function () { list = []; wall.querySelectorAll(".pinned").forEach(function (b) { b.remove(); }); save(); });
  list.reduce(function (p, r) { return p.then(function () { return write(r).then(function (src) { hang(r, src); }); }); }, Promise.resolve()).catch(function (e) { console.error(e); });
  save();
})();
