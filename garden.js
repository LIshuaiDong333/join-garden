"use strict";

const examples = {
  allotment: {
    plants: [["Basil", "A1"], ["Dill", "B2"], ["Thyme", "A1"], ["Sorrel", "C3"]],
    beds: [["Kitchen bed", "A1"], ["Courtyard", "B2"], ["North border", "D4"]]
  },
  duplicates: {
    plants: [["Iris", "C1"], ["Rose", "C1"], ["Mint", "H2"]],
    beds: [["Sunny strip", "C1"], ["Rain border", "C1"], ["Herb box", "H2"]]
  },
  nulls: {
    plants: [["Moss", null], ["Lily", "P1"], ["Reed", null]],
    beds: [["Pond edge", "P1"], ["Unmarked bed", null]]
  },
  empty: {plants: [["Tulip", "B1"], ["Crocus", "B2"]], beds: []}
};
const hints = {
  inner: "Only pairs with matching keys appear.",
  left: "Keep every plant, including those without a matching bed.",
  right: "Keep every bed, including those without a matching plant.",
  full: "Keep all matches and every unmatched row from either table."
};
const get = id => document.getElementById(id);
let data = examples.allotment;
let mode = "inner";
let joined = [];
let active = -1;

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function rowCount(n) { return n + (n === 1 ? " row" : " rows"); }

function valueCell(value, isKey) {
  const cell = el("td");
  if (value === null) cell.append(el("span", "NULL", "null-value"));
  else if (isKey) cell.append(el("code", JSON.stringify(value), "key"));
  else cell.textContent = value;
  return cell;
}

function emptyRow(message) {
  const row = el("tr");
  const cell = el("td", message, "empty");
  cell.colSpan = 3;
  row.append(cell);
  return row;
}

function source(name, prefix) {
  const body = get(name);
  body.replaceChildren();
  data[name].forEach(([label, key], i) => {
    const row = el("tr");
    row.append(el("td", prefix + (i + 1), "idx"), valueCell(label), valueCell(key, true));
    body.append(row);
  });
  if (!data[name].length) body.append(emptyRow("This table is empty."));
  get(name + "-size").textContent = rowCount(data[name].length);
}

function trace(index) {
  const old = active;
  active = index;
  const body = get("results");
  if (old >= 0) {
    body.rows[old].classList.remove("selected");
    body.rows[old].querySelector("button").setAttribute("aria-pressed", "false");
  }
  if (active >= 0) {
    body.rows[active].classList.add("selected");
    body.rows[active].querySelector("button").setAttribute("aria-pressed", "true");
  }
  const pair = joined[index];
  const left = pair?.left ?? null;
  const right = pair?.right ?? null;
  for (const [name, row] of [["plants", left], ["beds", right]]) {
    const table = get(name);
    table.querySelector(".picked")?.classList.remove("picked");
    if (row !== null) table.rows[row].classList.add("picked");
  }
  const trail = get("trail");
  trail.replaceChildren();
  if (!pair) {
    get("trace-text").textContent = "Choose another join or edit the tables to see a result.";
    return;
  }
  const lTag = left === null ? "NULL" : "P" + (left + 1);
  const rTag = right === null ? "NULL" : "B" + (right + 1);
  trail.append(el("span", lTag, left === null ? "token muted" : "token plant-token"),
               el("span", "×", "connector"),
               el("span", rTag, right === null ? "token muted" : "token bed-token"),
               el("span", "→", "connector"), el("span", "R" + (index + 1), "token result-token"));
  let description;
  if (left !== null && right !== null) {
    description = lTag + " and " + rTag + " share bed_id " + JSON.stringify(data.plants[left][1]) + ".";
  } else {
    const key = left !== null ? data.plants[left][1] : data.beds[right][1];
    const reason = key === null ? "Its NULL key cannot match any row." :
      "The other table has no row with bed_id " + JSON.stringify(key) + ".";
    description = (left !== null ? lTag : rTag) + " is preserved. " + reason + " The missing side is filled with NULL.";
  }
  get("trace-text").textContent = "R" + (index + 1) + " · " + description;
}

function render() {
  source("plants", "P");
  source("beds", "B");
  const plan = JoinGarden.comparePlans(data.plants, data.beds, mode);
  joined = plan.nested.rows;
  get("pair-checks").textContent = plan.nested.counts.pairChecks;
  get("nested-matches").textContent = plan.nested.counts.matches;
  get("build-entries").textContent = plan.hash.counts.buildEntries;
  get("probes").textContent = plan.hash.counts.probes;
  get("hash-matches").textContent = plan.hash.counts.matches;
  get("agreement").textContent = plan.equivalent ? rowCount(joined.length) + " · source pairs agree" : "Source pairs differ";
  get("scale-controls").hidden = get("dataset").value !== "nursery";
  get("explanation").textContent = hints[mode];
  get("sql-type").textContent = mode.toUpperCase() + " JOIN";
  get("count").textContent = rowCount(joined.length);
  const body = get("results");
  body.replaceChildren();
  joined.forEach(({left, right}, i) => {
    const row = el("tr");
    row.dataset.index = String(i);
    const first = el("td");
    const button = el("button", "R" + (i + 1), "row-ref");
    button.type = "button";
    button.setAttribute("aria-label", "Trace result row " + (i + 1));
    button.setAttribute("aria-pressed", "false");
    first.append(button);
    row.append(first, valueCell(left === null ? null : data.plants[left][0]),
      valueCell(right === null ? null : data.beds[right][0]));
    body.append(row);
  });
  if (!joined.length) body.append(emptyRow("No rows satisfy this join."));
  active = -1;
  trace(joined.length ? 0 : -1);
  configureWithdrawal();
}

function configureWithdrawal() {
  const picker = get("omit-row"), previous = picker.value;
  picker.replaceChildren();
  for (const [side, rows, prefix] of [["left", data.plants, "P"], ["right", data.beds, "B"]]) {
    rows.forEach(([label], i) => picker.add(new Option(prefix + (i + 1) + " · " + label, side + ":" + i)));
  }
  picker.disabled = !picker.length;
  const valid = Array.from(picker.options).some(option => option.value === previous);
  if (valid) picker.value = previous;
  else if (data.beds.length) picker.value = "right:0";
  renderWithdrawal();
}

function renderWithdrawal() {
  const picker = get("omit-row");
  const lost = get("omit-lost"), gained = get("omit-gained");
  if (!picker.length) {
    get("omit-summary").textContent = "Both source tables are empty.";
    lost.textContent = gained.textContent = "None";
    return;
  }
  const [side, raw] = picker.value.split(":");
  const result = JoinGarden.withdrawRow(data.plants, data.beds, mode, side, Number(raw));
  function pairs(rows) {
    return rows.map(pair => (pair.left === null ? "NULL" : "P" + (pair.left + 1)) + " × " +
      (pair.right === null ? "NULL" : "B" + (pair.right + 1))).join(" · ") || "None";
  }
  lost.textContent = pairs(result.lost);
  gained.textContent = pairs(result.gained);
  get("omit-summary").textContent = result.before + " → " + rowCount(result.after) + " · " +
    result.lost.length + " lost · " + result.gained.length + " gained · " +
    (result.before - result.lost.length) + " retained.";
}

get("omit-row").addEventListener("change", renderWithdrawal);
get("results").addEventListener("click", event => {
  const row = event.target.closest("tr[data-index]");
  if (row) trace(Number(row.dataset.index));
});
get("modes").addEventListener("change", event => {
  mode = event.target.value;
  render();
});
function chooseDataset() {
  const choice = get("dataset").value;
  data = choice === "nursery"
    ? JoinGarden.nursery(Number(get("scale").value), get("skew").value === "hot")
    : examples[choice];
  render();
}
for (const control of ["dataset", "scale", "skew"]) get(control).addEventListener("change", chooseDataset);

function formatted(rows) {
  return "[\n" + rows.map(row => "  " + JSON.stringify(row)).join(",\n") + "\n]";
}
get("edit").addEventListener("click", () => {
  get("left-data").value = formatted(data.plants);
  get("right-data").value = formatted(data.beds);
  get("error").textContent = "";
  get("editor").showModal();
});
get("cancel").addEventListener("click", () => get("editor").close());
get("edit-form").addEventListener("submit", event => {
  event.preventDefault();
  try {
    data = {
      plants: JoinGarden.parseRows(get("left-data").value, "plants"),
      beds: JoinGarden.parseRows(get("right-data").value, "beds")
    };
  } catch (error) {
    get("error").textContent = error.message;
    return;
  }
  examples.custom = data;
  const select = get("dataset");
  if (!select.querySelector('[value="custom"]')) select.add(new Option("Custom tables", "custom"));
  select.value = "custom";
  get("editor").close();
  render();
});
render();
