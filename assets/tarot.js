// The 22 readings. The words follow Esther's own table of meanings (upright and reversed), the harshest ones said more softly; every line ends on something hopeful: [number, name, upright words, upright line, reversed words, reversed line]
window.TAROT_READINGS = [
["0","The Fool","Adventure, not knowing","Go before you know the way. Not knowing is part of today.","Haste, a small slip","Look once before you jump. A small check saves the day."],
["I","The Magician","Creation, skill","Your hands know what to do. Make the thing today.","Shyness, hiding","You don't need a trick today. Say it plainly. A shaky voice is still a brave one."],
["II","The High Priestess","Knowledge, wisdom","You already know the answer. Sit quietly until you hear it.","Sharp words, coolness","A sharp word may slip out today. One soft sentence can mend it."],
["III","The Empress","Abundance, motherhood","Things grow around you today. Feed someone, and yourself.","Too much, showing off","You already have plenty. Leave one thing off, and enjoy the rest more."],
["IV","The Emperor","Responsibility, fatherhood","Someone is leaning on you today. Stand steady.","Pride, a heavy crown","Step down from the chair for a while. The view is lovely from the floor."],
["V","The Hierophant","Teaching, generosity","Share what you know today. It costs you nothing.","One-sidedness, a lazy day","You have heard only one side. The better half of the story may be on the other."],
["VI","The Lovers","Romance, pleasure","Let today be sweet. Say yes to the good company.","Jealousy, doubt","A jealous heart is one that cares. Ask kindly before you imagine the worst."],
["VII","The Chariot","Moving forward, victory","The road is open. Keep going and you will win this one.","Rushing, impatience","You have more than enough speed. Slow down a little, and you will still get there."],
["VIII","Strength","Strength, courage","You are braver than you feel. Look today straight in the eye.","Showing off, wild energy","The tiger in you wants to show off. Let it nap today. It will still be a tiger tomorrow."],
["IX","The Hermit","Searching, thoughtfulness","Go slowly and look closely. What you are searching for is near.","Loneliness, holding on","You have been in your shell a while. Someone will be glad to see you come out."],
["X","Wheel of Fortune","A chance, passing luck","Luck is stopping by, but not for long. Take the chance today.","Bad timing, a wrong guess","Today's luck is not ripe yet. Leave the gourd on the vine. The wheel turns again."],
["XI","Justice","Balance, fairness","Weigh both sides. The fair choice will feel light.","Bias, a hasty judgement","Even haetae looks twice. Hear both sides again, and you can still set it right."],
["XII","The Hanged Man","Self-sacrifice, patience","Stay still a little longer. What you give up today comes to mean something.","Giving too much, not seeing it","You have given enough. Open your eyes and come out of the cave. It is bright out here."],
["XIII","Death","Sudden change, parting","Something ends today. Thank it, and step out lighter, like a snake from its old skin.","Change put off, being stuck","You are not too late. The change is still waiting for you. Take one small step today."],
["XIV","Temperance","Harmony, steadiness","Two sides make one tune today. Keep an even breath.","Off balance, scattered","You are a little out of tune today. Take a breath and play it again. The song is still yours."],
["XV","The Devil","Temptation, attachment","Something has a hold on you today. Once you notice it, you are already freer.","Waking up from a vicious circle","You can see the loop now. Seeing it is how you step out."],
["XVI","The Tower","A shake-up, letting go","Something may fall today. Hold on to what matters. The rest makes room.","A necessary ending","It had to come down. Now there is room to build."],
["XVII","The Star","Hope, longing","Look up. The thing you long for is still shining.","Disappointment, sadness","The light looks dim tonight. It is fine to be sad. The star has not gone anywhere."],
["XVIII","The Moon","Uncertainty, mixed feelings","It is fine not to know yet. The moon always comes back, so wait for the light.","Worry lifting, clarity, the end of confusion","The dog lets go of the moon. You can see clearly again."],
["XIX","The Sun","A bright future, contentment","It is bright ahead. Enjoy today exactly as it is.","Delay, a setback","The sun is late today, but it always comes up. Try again when it does."],
["XX","Judgement","Revival, improvement","Something you gave up on wakes up today. Make it better this time.","Regret, looking back","That door is closed. Be sorry for a moment, then turn around. The road is open on this side."],
["XXI","The World","Completion, wholeness","You have come full circle. Stop and see how whole it is.","Unfinished, halfway","You are halfway up the mountain, and that is already high. Finish one thing today."]];
// Pick a card for today: 22 cards lie face down, and the one that is picked is the one that turns over.
(function () {
  // Art, back to front: [layer, how far it floats above the card].
  var AGAIN = "The 2024 card, drawn again with AI, 2026", NEW = "New card, 2026, drawn with AI after the 2024 originals";
  var CARDS = [
    { name: "The World", key: "world2", about: "Sun, mountains and water. A world with nothing missing.", source: "Korean court painting", from: AGAIN, layers: [["0sky", 0], ["1disc", 14], ["2far", 28], ["3sea", 44], ["4cloud", 56], ["5birds", 66], ["5rock", 74], ["5wave", 86], ["6hero", 100], ["7near", 120], ["8title", 142]] },
    { name: "The Star", key: "star2", about: "The white tiger, who watches over the stars of the western sky.", source: "East Asian myth", from: AGAIN, layers: [["0sky", 0], ["1moon", 10], ["2cloud", 24], ["3disc", 36], ["4far", 50], ["4birds", 60], ["7near", 80], ["7hero", 106], ["8title", 142]] },
    { name: "Strength", key: "strength", about: "The white tiger, guardian of the west, and the magpie with good news.", source: "East Asian myth, Korean folk painting", layers: [["0sky", 0], ["1disc", 14], ["2far", 30], ["3cloud", 46], ["4birds", 56], ["5pine", 60], ["6hero", 86], ["6magpie", 98], ["7near", 118], ["8title", 140]] },
    { name: "The Moon", key: "moon", about: "Bulgae, the fire dog that bites the moon and makes the eclipse.", source: "Korean folktale", layers: [["0sky", 0], ["1disc", 14], ["2far", 30], ["3cloud", 46], ["4birds", 56], ["5dog", 64], ["6hero", 86], ["7near", 118], ["8title", 140]] },
    { name: "The Hermit", key: "hermit", about: "Hyeonmu, guardian of the north, tortoise and snake together, finding its way by lantern.", source: "East Asian myth", layers: [["0sky", 0], ["1disc", 14], ["2far", 30], ["3cloud", 46], ["4birds", 56], ["5peaks", 64], ["6hero", 86], ["6lantern", 110], ["6snake", 98], ["7near", 118], ["8title", 140]] },
    { name: "Justice", key: "justice", about: "Haetae, who tells right from wrong.", source: "East Asian myth", layers: [["0sky", 0], ["1disc", 14], ["2far", 30], ["3cloud", 46], ["4birds", 56], ["6hero", 86], ["7near", 118], ["8title", 140]] },
    { name: "The Emperor", key: "emperor", about: "The blue dragon, guardian of the east. The dragon stands for the king.", source: "East Asian myth", layers: [["0sky", 0], ["1disc", 14], ["2far", 30], ["3cloud", 48], ["4birds", 58], ["6hero", 86], ["6pearl", 110], ["7near", 118], ["8title", 140]] },
    { name: "The Sun", key: "sun", about: "The red bird of the south, wearing the three-legged crow that lives in the sun.", source: "East Asian myth", layers: [["0sky", 0], ["1disc", 14], ["2far", 30], ["3cloud", 46], ["4birds", 56], ["6crow", 102], ["6hero", 86], ["7near", 118], ["8title", 140]] },
    { name: "The Empress", key: "empress", about: "A mother dog and her pups under the peony, flower of plenty.", source: "Korean painting", layers: [["0sky", 0], ["1disc", 14], ["2far", 30], ["4birds", 56], ["5leaf", 60], ["5rock", 46], ["6dog", 108], ["6flower", 100], ["6hero", 86], ["6wing", 122], ["7near", 118], ["8title", 140]] },
    { name: "The Lovers", key: "lovers", about: "Mandarin ducks, painted for weddings.", source: "Korean folk painting", layers: [["0sky", 0], ["1disc", 14], ["2far", 26], ["3cloud", 40], ["4birds", 48], ["5water", 54], ["5leaf", 66], ["6hero", 88], ["7near", 116], ["8title", 140]] },
    { name: "Wheel of Fortune", key: "wheel", about: "The swallow that brought kind Heungbu a gourd seed full of treasure.", source: "Korean folktale", layers: [["0sky", 0], ["1disc", 14], ["2far", 30], ["3cloud", 46], ["4birds", 56], ["4vine", 54], ["5gourd", 68], ["6gold", 84], ["6hero", 86], ["7near", 118], ["8title", 140]] },
    { name: "The Fool", key: "fool", about: "A day-old pup does not fear the tiger.", source: "Korean proverb", layers: [["0sky", 0], ["1disc", 14], ["2far", 30], ["3cloud", 46], ["4birds", 56], ["4tiger", 48], ["5hill", 64], ["5ground", 74], ["6hero", 86], ["6wing", 112], ["7near", 118], ["8title", 140]] },
    { name: "The Magician", key: "magician", about: "Dokkaebi, the goblin whose club can make anything appear.", source: "Korean folktale", layers: [["0sky", 0], ["1disc", 14], ["2far", 30], ["3cloud", 46], ["4birds", 56], ["6hero", 86], ["6club", 100], ["6tools", 108], ["7near", 118], ["8title", 140]] },
    { name: "The High Priestess", key: "priestess", about: "Baektaek, the white beast that knows everything in the world.", source: "Chinese myth", layers: [["0sky", 0], ["1disc", 14], ["3cloud", 46], ["4birds", 56], ["4book", 56], ["6hero", 86], ["7near", 118], ["8title", 140]] },
    { name: "The Hierophant", key: "hierophant", about: "A crane, the scholar's bird, by the ginkgo planted at Confucian schools.", source: "Confucian tradition", layers: [["0sky", 0], ["1disc", 14], ["2far", 30], ["3cloud", 46], ["4birds", 56], ["4tree", 60], ["5rock", 70], ["6small", 80], ["6hero", 86], ["7near", 118], ["8title", 140]] },
    { name: "The Chariot", key: "chariot", about: "Cheonma, the heavenly horse that announced Silla's first king.", source: "Korean founding myth", layers: [["0sky", 0], ["1disc", 14], ["2far", 30], ["3cloud", 46], ["4birds", 56], ["6hero", 86], ["6saddle", 100], ["7near", 118], ["8title", 140]] },
    { name: "The Hanged Man", key: "hanged", about: "The bear that lived on garlic and mugwort in a dark cave, and became human.", source: "Korean founding myth", layers: [["0sky", 0], ["1disc", 14], ["2far", 30], ["4birds", 56], ["4cave", 44], ["6hero", 86], ["6garlic", 106], ["5string", 112], ["7near", 118], ["8title", 140]] },
    { name: "Death", key: "death", about: "Imugi, the great serpent, leaving its old skin to become a dragon.", source: "Korean legend", layers: [["0sky", 0], ["1disc", 14], ["2far", 30], ["4birds", 56], ["4skin", 54], ["6hero", 86], ["6wing", 112], ["7near", 118], ["8title", 140]] },
    { name: "Temperance", key: "temperance", about: "Two bamboos by day, one by night. Their flute calms every wave.", source: "Korean legend", layers: [["0sky", 0], ["1disc", 14], ["2far", 30], ["3cloud", 46], ["4birds", 56], ["5rock", 70], ["6hero", 86], ["6flute", 106], ["7near", 118], ["8title", 140]] },
    { name: "The Devil", key: "devil", about: "Gumiho, the white fox with nine tails and a bead that bewitches.", source: "East Asian legend", layers: [["0sky", 0], ["1disc", 14], ["2far", 30], ["4birds", 56], ["5tails", 62], ["6hero", 86], ["6fire", 108], ["7near", 118], ["8title", 140]] },
    { name: "The Tower", key: "tower", about: "Bulgasari, the monster that ate all the iron in the land.", source: "Korean legend", layers: [["0sky", 0], ["1cloud", 14], ["2far", 30], ["4birds", 56], ["4pagoda", 50], ["6hero", 86], ["6iron", 106], ["7near", 118], ["8title", 140]] },
    { name: "Judgement", key: "judgement", about: "Simcheong, who came back to the world in a lotus.", source: "Korean folktale", layers: [["0sky", 0], ["1disc", 14], ["2far", 30], ["3cloud", 46], ["4birds", 56], ["5petal", 66], ["6hero", 86], ["6front", 106], ["7near", 118], ["8title", 140]] }
  ];
  // Picture, left, top and width in percent of the card, height above it, and how it moves.
  var AIR = [["air-cloud", -20, 7, 40, 96, "t-cloud"], ["air-puff", 80, 26, 32, 118, "t-cloud t-late"], ["air-birds", 82, 52, 30, 112, "t-birds"], ["air-puff", -17, 66, 28, 124, "t-cloud t-late"]];
  function part(k) { var n = k.slice(1); return n === "sky" ? "t-sky" : n === "title" ? "t-title" : n === "near" ? "t-near" : /cloud/.test(n) ? "t-cloud" : n === "birds" ? "t-birds" : k[0] === "6" || n === "hero" ? "t-hero" : ""; }
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function told(c) { return c.about + " (" + c.source + ")"; }   // what the picture shows, and where it comes from
  // Below the draw: all 22 cards in order, each with where its picture comes from.
  document.querySelectorAll("[data-deck]").forEach(function (ul) {
    window.TAROT_READINGS.forEach(function (r) {
      var c = CARDS.filter(function (x) { return x.name === r[1]; })[0], li = document.createElement("li"), im = new Image(), b = document.createElement("b"), t = document.createElement("span");
      im.loading = "lazy"; im.alt = ""; im.width = 560; im.height = 730; im.src = ul.dataset.deck + c.key + ".webp"; b.textContent = c.name; t.textContent = told(c);
      li.append(im, b, t); ul.appendChild(li);
    });
  });

  document.querySelectorAll("[data-draw]").forEach(function (box) {
    var q = function (s) { return box.querySelector(s); }, fan = q(".draw-fan"), card = q(".draw-card"), turn = q(".draw-turn"), stage = q(".draw-stage");
    var base = box.dataset.draw, open = false, run = 0, seen = false, aim = { x: 0, y: 0 }, now = { x: 0, y: 0 }, held = false, raf = 0, since = 0, lean = null;
    var two = matchMedia("(max-width: 760px)");   // a phone lays the cards in two rows, so each one is wide enough to tap
    // Shuffles all 22. Each back holds its own card, upright or reversed, before anyone picks.
    function shuffle() {
      var a = CARDS.map(function (_, i) { return i; });
      for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
      fan.textContent = "";
      a.forEach(function (n) {
        var li = document.createElement("li"), b = document.createElement("button"), im = new Image();
        b.type = "button"; im.alt = ""; im.draggable = false; im.width = 800; im.height = 1043; im.src = base + "back.webp"; b.appendChild(im);
        li.card = n; li.turned = Math.random() < .35; b.addEventListener("click", function () { pick(li); }); li.appendChild(b); fan.appendChild(li);
      });
      spread();
    }
    function cards() { return [].slice.call(fan.children); }
    function spread(at) {
      var all = cards(), row = two.matches && all.length > 11 ? Math.ceil(all.length / 2) : all.length; at = Math.min(at || 0, all.length - 1);
      all.forEach(function (li, i) {
        var r = i < row ? 0 : 1, n = r ? all.length - row : row;
        li.style.setProperty("--i", i - r * row - (n - 1) / 2); li.classList.toggle("low", r === 1); li.classList.toggle("only", row === all.length);
        li.firstChild.setAttribute("aria-label", "Card " + (i + 1) + " of " + all.length + ", face down"); li.firstChild.tabIndex = i === at ? 0 : -1;
      });
    }
    fan.addEventListener("keydown", function (e) {
      var all = cards(), i = all.indexOf(e.target.parentNode), to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
      if (to == null || !all[to]) return; e.preventDefault(); all[i].firstChild.tabIndex = -1; all[to].firstChild.tabIndex = 0; all[to].firstChild.focus();
    });
    two.addEventListener("change", function () { spread(); });
    function wait(ms) { return new Promise(function (r) { setTimeout(r, still ? 0 : ms); }); }
    function pick(li) {
      if (open) return; open = true; var id = ++run;
      var c = CARDS[li.card], r = window.TAROT_READINGS.filter(function (x) { return x[1] === c.name; })[0];
      var reversed = li.turned;
      turn.textContent = "";
      var loads = c.layers.map(function (k) {
        var im = new Image(); im.alt = ""; im.draggable = false; im.src = base + c.key + "-" + k[0] + ".webp"; im.style.setProperty("--z", k[1]); im.className = part(k[0]); turn.appendChild(im);
        return im.decode ? im.decode().catch(function () {}) : null;
      });
      // Clouds and birds of their own hang around the card, past its edges.
      AIR.forEach(function (a) {
        var im = new Image(); im.alt = ""; im.draggable = false; im.src = base + a[0] + ".webp"; im.className = "t-air " + a[5];
        im.style.cssText = "--z:" + a[4] + ";left:" + a[1] + "%;top:" + a[2] + "%;width:" + a[3] + "%"; turn.appendChild(im);
      });
      card.setAttribute("aria-label", c.name + (reversed ? ", reversed" : ""));
      q(".draw-date").textContent = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
      q(".draw-text h2").textContent = c.name + (reversed ? ", reversed" : "");
      q(".draw-words").textContent = r[reversed ? 4 : 2]; q(".draw-line").textContent = r[reversed ? 5 : 3];
      q(".draw-about").textContent = told(c); q(".draw-from").textContent = c.from || NEW;
      box.classList.toggle("reversed", reversed); li.classList.add("chosen"); box.classList.add("picked");
      fan.inert = true;
      Promise.all([wait(850)].concat(loads)).then(function () {
        if (id !== run) return;
        shade(); box.classList.add("flip"); return wait(260);
      }).then(function () {
        if (id !== run) return;
        box.classList.add("risen"); since = 0; now = { x: still ? 0 : -86, y: 0 }; aim = { x: 0, y: 0 }; tick();
        wait(900).then(function () { if (id === run && open) q(".draw-again").focus({ preventScroll: true }); });
        box.dispatchEvent(new CustomEvent("tarot-drawn", { bubbles: true, detail: { card: c.name, reversed: reversed } }));
      });
    }
    // A drawn card stays out until all 22 have come up, then the deck is shuffled again.
    function again() {
      run++; open = false; box.classList.remove("risen", "picked", "flip"); fan.inert = false; cancelAnimationFrame(raf); raf = 0;
      var was = fan.querySelector(".chosen"), at = 0; if (was) { at = cards().indexOf(was); was.remove(); }
      if (fan.children.length) spread(at); else shuffle();
      fan.querySelector("[tabindex='0']").focus({ preventScroll: true });
    }
    q(".draw-again").addEventListener("click", again);
    if (q(".draw-down")) q(".draw-down").addEventListener("click", function () { box.nextElementSibling.querySelector(".deck-head").scrollIntoView({ behavior: still ? "auto" : "smooth" }); });
    // One soft shadow of everything that stands in front, cast on the card. Drawn very small, so it is blurred when it is shown large.
    function shade() {
      var c = document.createElement("canvas"), g = c.getContext("2d"), s = document.createElement("canvas"), k = s.getContext("2d"); c.width = 46; c.height = 60; s.width = 23; s.height = 30;
      [].forEach.call(turn.querySelectorAll(".t-hero, .t-title, .t-cloud:not(.t-air)"), function (im) { if (im.naturalWidth) g.drawImage(im, 3, 3, 40, 54); });
      g.globalCompositeOperation = "source-in"; g.fillStyle = "#5a1a4e"; g.fillRect(0, 0, 46, 60);
      k.imageSmoothingQuality = "high"; k.drawImage(c, 0, 0, 23, 30); s.className = "t-shade"; turn.insertBefore(s, turn.children[3]);
    }
    // The card turns with the pointer or a finger, or with the phone itself; left alone, it sways slowly so its depth shows.
    function tick(t) {
      cancelAnimationFrame(raf); raf = 0; t = t || performance.now(); if (!since) since = t; var sway = still || held || lean ? 0 : 1, to = !held && lean || aim;
      now.x += (to.x + sway * Math.sin((t - since) / 1500) * 24 - now.x) * .06; now.y += (to.y + sway * Math.cos((t - since) / 2100) * 5 - now.y) * .06;
      card.style.setProperty("--rx", now.x.toFixed(2)); card.style.setProperty("--ry", now.y.toFixed(2));
      if (open && seen && !document.hidden) raf = requestAnimationFrame(tick);
    }
    stage.addEventListener("pointermove", function (e) {
      if (!box.classList.contains("risen")) return; var b = card.getBoundingClientRect(); held = true;
      aim.x = Math.max(-1, Math.min(1, (e.clientX - b.left - b.width / 2) / b.width)) * 46; aim.y = Math.max(-1, Math.min(1, (e.clientY - b.top - b.height / 2) / b.height)) * -20;
    });
    ["pointerleave", "pointerup", "pointercancel"].forEach(function (n) { stage.addEventListener(n, function (e) { if (n === "pointerup" && e.pointerType === "mouse") return; held = false; aim.x = aim.y = 0; }); });
    // Phones that share their tilt without asking. An iPhone would show a permission box here, so there a finger does it.
    if (!still && window.DeviceOrientationEvent && !DeviceOrientationEvent.requestPermission && matchMedia("(pointer: coarse)").matches) {
      var rest = null, lim = function (v, m) { return Math.max(-m, Math.min(m, v)); };
      addEventListener("deviceorientation", function (e) {
        if (!open) { rest = lean = null; return; } if (e.gamma == null || !seen) return;
        if (!rest) rest = { x: e.gamma, y: e.beta }; rest.x += (e.gamma - rest.x) * .004; rest.y += (e.beta - rest.y) * .004;
        var x = e.gamma - rest.x, y = e.beta - rest.y; if (lean || Math.abs(x) + Math.abs(y) > 5) lean = { x: lim(x * 1.7, 46), y: lim(y * -1, 20) };
      });
    }
    new IntersectionObserver(function (e) { seen = e[0].isIntersecting; if (seen) { box.classList.remove("start"); if (open && !raf) tick(performance.now()); } }).observe(stage);
    document.addEventListener("visibilitychange", function () { if (!document.hidden && open && seen && !raf) tick(performance.now()); });
    shuffle();
    box.tarot = { show: function (i, rev) { if (open) again(); var li = cards().filter(function (x) { return x.card === i; })[0]; li.turned = rev; pick(li); } };
  });
})();
