/* The same small SQL model powers the browser and the Node regression suite. */
(function () {
  "use strict";

  const types = ["inner", "left", "right", "full"];

  function execute(left, right, type, plan) {
    if (!types.includes(type)) throw new RangeError("Unknown join type.");
    const counts = {pairChecks: 0, buildEntries: 0, probes: 0, buckets: 0, matches: 0};
    const byKey = new Map();
    if (plan === "hash") {
      right.forEach(([, key], index) => {
        if (key === null) return;
        let bucket = byKey.get(key);
        if (!bucket) {
          bucket = [];
          byKey.set(key, bucket);
        }
        bucket.push(index);
        counts.buildEntries++;
      });
      counts.buckets = byKey.size;
    }

    const rows = [];
    const matchedRight = new Set();
    left.forEach(([, key], leftIndex) => {
      const before = rows.length;
      function emit(rightIndex) {
        matchedRight.add(rightIndex);
        counts.matches++;
        rows.push({left: leftIndex, right: rightIndex});
      }
      if (plan === "nested") {
        right.forEach(([, candidate], rightIndex) => {
          counts.pairChecks++;
          if (key !== null && key === candidate) emit(rightIndex);
        });
      } else if (key !== null) {
        counts.probes++;
        const bucket = byKey.get(key);
        if (bucket) bucket.forEach(emit);
      }
      if (rows.length === before && (type === "left" || type === "full")) {
        rows.push({left: leftIndex, right: null});
      }
    });
    if (type === "right" || type === "full") {
      right.forEach((_, rightIndex) => {
        if (!matchedRight.has(rightIndex)) rows.push({left: null, right: rightIndex});
      });
    }
    return {rows, counts};
  }

  function join(left, right, type) {
    return execute(left, right, type, "nested").rows;
  }

  function comparePlans(left, right, type) {
    const nested = execute(left, right, type, "nested");
    const hash = execute(left, right, type, "hash");
    const equivalent = nested.rows.length === hash.rows.length &&
      nested.rows.every((row, i) => row.left === hash.rows[i].left && row.right === hash.rows[i].right);
    return {nested, hash, equivalent};
  }

  function nursery(size, skewed) {
    if (!Number.isInteger(size) || size < 4 || size > 40) throw new RangeError("Choose 4 to 40 rows per table.");
    const key = i => skewed && i < Math.floor(size / 2) ? "Shared" : "N" + (i + 1);
    return {
      plants: Array.from({length: size}, (_, i) => ["Plant " + (i + 1), key(i)]),
      beds: Array.from({length: size}, (_, i) => ["Bed " + (i + 1), key(size - 1 - i)])
    };
  }

  function parseRows(text, table) {
    let rows;
    try { rows = JSON.parse(text); }
    catch { throw new Error(table + " must contain valid JSON."); }
    if (!Array.isArray(rows) || rows.length > 40) {
      throw new Error(table + " must be an array of up to 40 rows.");
    }
    rows.forEach((row, index) => {
      if (!Array.isArray(row) || row.length !== 2 || typeof row[0] !== "string" ||
          !row[0].trim() || !(row[1] === null || typeof row[1] === "string")) {
        throw new Error(table + " row " + (index + 1) + " needs [name, bed_id], with a text name and a text or null key.");
      }
    });
    return rows;
  }

  const api = {join, parseRows, comparePlans, nursery};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else globalThis.JoinGarden = api;
})();
