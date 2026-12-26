// The score board at the end: three letters and a score, the five best on show.
// Shared through the same Cloud Firestore as the pancake table (firestore.rules limits what may be written). When it can't be reached, the board holds this browser's own scores.
const STORE = window.WMP_STUFFED || { project: "whomakespancakes-1ab56", key: "AIzaSyAkygCqsM9BHyllaqap1ZjmJhj0nNqKLJc" };
const ROOM = "overstuffed", TOP = 5, KEPT = "wmp-overstuffed";
const RUDE = "ASS FUK FUC FCK FUX KKK FAG CUM TIT SEX DIK DIC COK COC CUK NIG NGR NGA JAP GUK KYS WTF STD VAG PIS PUS HOE SLT RAP JEW NAZ JIZ POO PEE".split(" ");
const path = "projects/" + STORE.project + "/databases/(default)/documents";

async function call(verb, body) {
  if (!STORE.project) throw new Error("no store");
  const r = await fetch((STORE.host || "https://firestore.googleapis.com") + "/v1/" + path + ":" + verb + "?key=" + encodeURIComponent(STORE.key), { method: "POST", body: JSON.stringify(body) });
  if (!r.ok) throw new Error("scores " + r.status);
  return r.json();
}
const best = async () => (await call("runQuery", { structuredQuery: { from: [{ collectionId: ROOM }], orderBy: [{ field: { fieldPath: "score" }, direction: "DESCENDING" }], limit: TOP } }))
  .filter((r) => r.document).map(({ document: { fields: f } }) => ({ name: String(f.name.stringValue).slice(0, 3), score: Number(f.score.integerValue) }));
const above = async (score) => Number((await call("runAggregationQuery", { structuredAggregationQuery: { aggregations: [{ alias: "n", count: {} }], structuredQuery: { from: [{ collectionId: ROOM }], where: { fieldFilter: { field: { fieldPath: "score" }, op: "GREATER_THAN", value: { integerValue: score } } } } } }))[0].result.aggregateFields.n.integerValue);
function save(name, score) {
  const id = Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => (b % 36).toString(36)).join("");
  return call("commit", { writes: [{ update: { name: path + "/" + ROOM + "/" + id, fields: { name: { stringValue: name }, score: { integerValue: score } } }, updateTransforms: [{ fieldPath: "at", setToServerValue: "REQUEST_TIME" }], currentDocument: { exists: false } }] });
}
let own = [];
try { own = JSON.parse(localStorage.getItem(KEPT)) || []; } catch (_) {}
function keep(row) { own = own.concat(row).sort((a, b) => b.score - a.score).slice(0, 50); try { localStorage.setItem(KEPT, JSON.stringify(own)); } catch (_) {} }

export function scoreBoard(form, board, saved) {
  const input = form.querySelector("input"), list = board.querySelector("ol"), head = board.querySelector("h4");
  let turn = 0, mine = 0, rows = [], shared = false, busy = false;
  function line(r, place) {
    const li = document.createElement("li"), n = document.createElement("i"), b = document.createElement("b"), s = document.createElement("span");
    n.textContent = place; b.textContent = r ? r.name : "···"; s.textContent = r ? r.score.toLocaleString("en") : "0"; li.className = !r ? "empty" : r.mine ? "mine" : ""; li.append(n, b, s); list.append(li);
  }
  function draw(late, place) { // Always five lines, and yours below them if it didn't make the five.
    head.textContent = shared ? "Top 5" : "Your top 5"; list.textContent = "";
    for (let i = 0; i < TOP; i++) line(rows[i], i + 1);
    if (late) line(late, place);
  }
  input.addEventListener("input", () => { input.value = input.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3); });
  input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); record(); } });
  form.querySelector("button").addEventListener("click", record);
  async function record() { // Not a <form>: a sandboxed frame may forbid those.
    if (busy) return;
    const name = input.value, me = turn;
    if (!/^[A-Z]{3}$/.test(name) || RUDE.includes(name)) { form.classList.remove("nudge"); void form.offsetWidth; form.classList.add("nudge"); input.select(); return; }
    busy = true; const before = own.slice(), row = { name, score: mine, mine: true }; keep({ name, score: mine });
    if (shared) try { await save(name, mine); } catch (_) { shared = false; rows = before.slice(0, TOP); }
    let place = 1 + (shared ? await above(mine).catch(() => NaN) : before.filter((r) => r.score > mine).length);
    if (me !== turn) return;
    const at = rows.filter((r) => r.score >= mine).length, late = at >= TOP;
    if (!late) rows = rows.slice(0, at).concat(row, rows.slice(at)).slice(0, TOP);
    form.hidden = true; draw(late && row, place > TOP ? place : ""); saved();
  }
  return {
    async open(score) {
      const me = ++turn; mine = score; busy = false; shared = false; rows = own.slice(0, TOP); input.value = ""; form.hidden = !(score > 0); draw();
      try { const a = await best(); if (me === turn && !busy) { rows = a; shared = true; draw(); } } catch (_) {}
    },
    cancel() { turn++; },
  };
}
